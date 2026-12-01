import express from 'express';
import KuriGroup from '../models/KuriGroup.js';
import KuriMember from '../models/KuriMember.js';
import Draw from '../models/Draw.js';
import Payment from '../models/Payment.js';
import { protect } from '../middleware/auth.js';
import { sendWinnerNotificationEmail } from '../utils/mailer.js';

const router = express.Router();

// @route   GET /api/draw/eligible/:groupId
// @desc    Get all eligible members for draw (who haven't won yet) & check all member payments approval status
router.get('/eligible/:groupId', protect, async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await KuriGroup.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    // Verify Admin rights - members should not see draw details
    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'അഡ്മിന് മാത്രമേ നറുക്കെടുപ്പ് വിവരങ്ങൾ കാണാൻ അനുമതിയുള്ളൂ' });
    }

    // All group members
    const allMembers = await KuriMember.find({ groupId }).select('name email phone kuriNumber hasWon');

    // Only members with hasWon: false
    const eligibleMembers = allMembers.filter((m) => !m.hasWon);

    // Verify payments for the current month
    const targetMonth = group.currentMonth;
    const approvedPayments = await Payment.find({
      groupId,
      month: targetMonth,
      status: 'APPROVED',
    });

    const approvedMemberIdSet = new Set(approvedPayments.map((p) => p.memberId.toString()));
    const unpaidMembers = allMembers.filter((m) => !approvedMemberIdSet.has(m._id.toString()));
    const allPaidAndApproved = allMembers.length > 0 && unpaidMembers.length === 0;

    res.json({
      totalMembers: allMembers.length,
      approvedCount: approvedPayments.length,
      unpaidCount: unpaidMembers.length,
      allPaidAndApproved,
      unpaidMembers: unpaidMembers.map((m) => ({
        _id: m._id,
        name: m.name,
        kuriNumber: m.kuriNumber,
        phone: m.phone,
      })),
      totalEligible: eligibleMembers.length,
      currentMonth: group.currentMonth,
      eligibleMembers,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/draw/execute
// @desc    Admin executes random draw -> selects winner -> records draw -> auto-sends winner email
router.post('/execute', protect, async (req, res) => {
  try {
    const { groupId, month } = req.body;

    if (!groupId || !month) {
      return res.status(400).json({ message: 'ഗ്രൂപ്പ് ഐഡിയും മാസവും ആവശ്യമാണ്' });
    }

    const group = await KuriGroup.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    // Verify Admin rights
    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'അഡ്മിന് മാത്രമേ നറുക്കെടുപ്പ് നടത്താൻ അനുമതിയുള്ളൂ' });
    }

    // Check if draw already performed for this month
    const existingDraw = await Draw.findOne({ groupId, month });
    if (existingDraw) {
      return res.status(400).json({ message: `മാസം #${month} ലെ നറുക്കെടുപ്പ് ഇതിനകം കഴിഞ്ഞിരിക്കുന്നു` });
    }

    // Strict validation: Verify that ALL members in the group have an APPROVED payment for this month!
    const allMembers = await KuriMember.find({ groupId });
    if (allMembers.length === 0) {
      return res.status(400).json({ message: 'ഈ ഗ്രൂപ്പിൽ മെമ്പർമാർ ആരുമില്ല' });
    }

    const approvedPayments = await Payment.find({
      groupId,
      month: Number(month),
      status: 'APPROVED',
    });

    const approvedMemberIdSet = new Set(approvedPayments.map((p) => p.memberId.toString()));
    const unpaidMembers = allMembers.filter((m) => !approvedMemberIdSet.has(m._id.toString()));

    if (unpaidMembers.length > 0) {
      const unpaidList = unpaidMembers.map((m) => `${m.name} (#${m.kuriNumber})`).join(', ');
      return res.status(400).json({
        message: `മാസം #${month} ലെ നറുക്കെടുപ്പ് നടത്താൻ സാധ്യമല്ല! എല്ലാ മെമ്പർമാരും ഈ മാസത്തെ തുക നൽകുകയും അഡ്മിൻ അത് അംഗീകരിക്കുകയും (Approved) ചെയ്യണം. പണം നൽകാത്ത / അപ്രൂവ് ചെയ്യാത്ത അംഗങ്ങൾ (${unpaidMembers.length}): ${unpaidList}`,
        allPaidAndApproved: false,
        unpaidCount: unpaidMembers.length,
        unpaidMembers: unpaidMembers.map((m) => ({
          _id: m._id,
          name: m.name,
          kuriNumber: m.kuriNumber,
          phone: m.phone,
        })),
      });
    }

    // Find all eligible members (hasWon === false)
    const eligibleMembers = allMembers.filter((m) => !m.hasWon);

    if (eligibleMembers.length === 0) {
      return res.status(400).json({ message: 'നറുക്കെടുപ്പിനായി യോഗ്യരായ മെമ്പർമാർ ആരുമില്ല' });
    }

    // Random winner selection algorithm
    const randomIndex = Math.floor(Math.random() * eligibleMembers.length);
    const winner = eligibleMembers[randomIndex];

    // Mark winner
    winner.hasWon = true;
    winner.wonMonth = month;
    await winner.save();

    // Calculate Prize Amount
    const prizeAmount = group.totalAmount;

    // Create Draw Record
    const draw = await Draw.create({
      groupId,
      month,
      winnerMemberId: winner._id,
      kuriNumber: winner.kuriNumber,
      prizeAmount,
      conductedBy: req.user._id,
    });

    // Advance current month if applicable
    if (group.currentMonth <= month && group.currentMonth < group.totalMonths) {
      group.currentMonth = Number(month) + 1;
      await group.save();
    } else if (group.currentMonth >= group.totalMonths) {
      group.status = 'COMPLETED';
      await group.save();
    }

    // Trigger Automated Email via Nodemailer
    const emailResult = await sendWinnerNotificationEmail({
      email: winner.email,
      name: winner.name,
      groupName: group.name,
      kuriNumber: winner.kuriNumber,
      month,
      prizeAmount,
    });

    const emailErrorMsg = emailResult.error || emailResult.reason || null;

    res.status(200).json({
      message: emailResult.success
        ? `അഭിനന്ദനങ്ങൾ! കുറി നമ്പർ #${winner.kuriNumber} വിജയിച്ചിരിക്കുന്നു. ഇമെയിൽ അയച്ചു.`
        : `അഭിനന്ദനങ്ങൾ! കുറി നമ്പർ #${winner.kuriNumber} വിജയിച്ചിരിക്കുന്നു. (ഇമെയിൽ അയക്കാൻ കഴിഞ്ഞില്ല - WhatsApp വഴി സന്ദേശം അയക്കുക).`,
      winner: {
        _id: winner._id,
        name: winner.name,
        email: winner.email,
        phone: winner.phone,
        kuriNumber: winner.kuriNumber,
      },
      draw,
      emailSent: emailResult.success,
      emailError: emailErrorMsg,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/draw/:drawId/change-winner
// @desc    Admin manually reassigns a completed draw's winner to another eligible member
//          - Previous winner becomes eligible again (hasWon: false, wonMonth: null)
//          - New winner is marked as won for that month (hasWon: true, wonMonth: draw.month)
router.put('/:drawId/change-winner', protect, async (req, res) => {
  try {
    const { drawId } = req.params;
    const { newWinnerMemberId, note } = req.body || {};

    if (!newWinnerMemberId) {
      return res.status(400).json({ message: 'പുതിയ വിജയിയെ തിരഞ്ഞെടുക്കുക' });
    }

    const draw = await Draw.findById(drawId);
    if (!draw) {
      return res.status(404).json({ message: 'നറുക്കെടുപ്പ് രേഖ കണ്ടെത്താനായില്ല' });
    }

    const group = await KuriGroup.findById(draw.groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    // Verify Admin rights
    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'അഡ്മിന് മാത്രമേ വിജയിയെ മാറ്റാൻ അനുമതിയുള്ളൂ' });
    }

    if (draw.winnerMemberId.toString() === String(newWinnerMemberId)) {
      return res.status(400).json({ message: 'തിരഞ്ഞെടുത്ത അംഗം തന്നെയാണ് നിലവിലെ വിജയി' });
    }

    const newWinner = await KuriMember.findOne({
      _id: newWinnerMemberId,
      groupId: draw.groupId,
    });

    if (!newWinner) {
      return res.status(404).json({ message: 'തിരഞ്ഞെടുത്ത മെമ്പറെ ഈ ഗ്രൂപ്പിൽ കണ്ടെത്താനായില്ല' });
    }

    // Prevent assigning to someone who already won another month's draw
    if (newWinner.hasWon) {
      return res.status(400).json({
        message: `${newWinner.name} (#${newWinner.kuriNumber}) ഇതിനകം മാസം #${newWinner.wonMonth} ലെ കുറി വിജയിച്ചിട്ടുണ്ട്. കുറി ലഭിക്കാത്ത മെമ്പറെ മാത്രം തിരഞ്ഞെടുക്കുക.`,
      });
    }

    // 1. Revert previous winner so they become eligible for future lucky draws again
    const oldWinner = await KuriMember.findById(draw.winnerMemberId);
    if (oldWinner) {
      oldWinner.hasWon = false;
      oldWinner.wonMonth = null;
      await oldWinner.save();
    }

    // 2. Mark new winner so they are excluded from future lucky draws
    newWinner.hasWon = true;
    newWinner.wonMonth = draw.month;
    await newWinner.save();

    // 3. Preserve original spinning-wheel winner audit info (only on first change)
    if (!draw.originalWinnerMemberId) {
      draw.originalWinnerMemberId = draw.winnerMemberId;
      draw.originalKuriNumber = draw.kuriNumber;
    }

    draw.winnerMemberId = newWinner._id;
    draw.kuriNumber = newWinner.kuriNumber;
    draw.winnerChangedAt = new Date();
    draw.winnerChangeNote = note ? String(note).trim() : '';
    await draw.save();

    const populatedDraw = await Draw.findById(draw._id)
      .populate('winnerMemberId', 'name email phone kuriNumber')
      .populate('originalWinnerMemberId', 'name email phone kuriNumber');

    // 4. Send winner notification email to the newly assigned winner
    const emailResult = await sendWinnerNotificationEmail({
      email: newWinner.email,
      name: newWinner.name,
      groupName: group.name,
      kuriNumber: newWinner.kuriNumber,
      month: draw.month,
      prizeAmount: draw.prizeAmount,
    });

    const emailErrorMsg = emailResult.error || emailResult.reason || null;

    res.status(200).json({
      message: `മാസം #${draw.month} ലെ വിജയിയെ ${newWinner.name} (#${newWinner.kuriNumber}) ആയി മാറ്റിയിരിക്കുന്നു.`,
      draw: populatedDraw,
      newWinner: {
        _id: newWinner._id,
        name: newWinner.name,
        email: newWinner.email,
        phone: newWinner.phone,
        kuriNumber: newWinner.kuriNumber,
      },
      oldWinner: oldWinner
        ? {
            _id: oldWinner._id,
            name: oldWinner.name,
            kuriNumber: oldWinner.kuriNumber,
          }
        : null,
      emailSent: emailResult.success,
      emailError: emailErrorMsg,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
