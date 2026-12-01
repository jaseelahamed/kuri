import express from 'express';
import PrizeRequest from '../models/PrizeRequest.js';
import KuriGroup from '../models/KuriGroup.js';
import KuriMember from '../models/KuriMember.js';
import Draw from '../models/Draw.js';
import { protect } from '../middleware/auth.js';
import { sendWinnerNotificationEmail } from '../utils/mailer.js';

const router = express.Router();

// @route   POST /api/prize-request
// @desc    Member submits a prize request for a month (Admin-only visibility)
router.post('/', protect, async (req, res) => {
  try {
    const { groupId, month, reason } = req.body || {};

    if (!groupId) {
      return res.status(400).json({ message: 'ഗ്രൂപ്പ് ഐഡി ആവശ്യമാണ്' });
    }

    const group = await KuriGroup.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    const member = await KuriMember.findOne({
      groupId,
      $or: [{ user: req.user._id }, { email: req.user.email }],
    });

    if (!member) {
      return res.status(403).json({ message: 'നിങ്ങൾ ഈ ഗ്രൂപ്പിലെ മെമ്പർ അല്ല' });
    }

    if (member.hasWon) {
      return res.status(400).json({
        message: `നിങ്ങൾ ഇതിനകം മാസം #${member.wonMonth} ലെ കുറി വിജയിച്ചിട്ടുണ്ട്.`,
      });
    }

    const targetMonth = Number(month) || group.currentMonth;

    const existing = await PrizeRequest.findOne({
      groupId,
      memberId: member._id,
      month: targetMonth,
    });

    if (existing) {
      return res.status(400).json({
        message: `മാസം #${targetMonth} ലേക്ക് നിങ്ങൾ ഇതിനകം റിക്വസ്റ്റ് സമർപ്പിച്ചിട്ടുണ്ട് (${existing.status}).`,
      });
    }

    const prizeRequest = await PrizeRequest.create({
      groupId,
      memberId: member._id,
      month: targetMonth,
      reason: reason ? String(reason).trim() : '',
      status: 'PENDING',
    });

    res.status(201).json({
      message: `മാസം #${targetMonth} ലെ കുറി തുകയ്ക്കുള്ള റിക്വസ്റ്റ് അഡ്മിന് അയച്ചിരിക്കുന്നു.`,
      prizeRequest,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/prize-request/group/:groupId
// @desc    Admin sees all requests (sorted by priority/request time); Member sees only their own
router.get('/group/:groupId', protect, async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await KuriGroup.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    const isAdmin = group.admin.toString() === req.user._id.toString();

    if (isAdmin) {
      const requests = await PrizeRequest.find({ groupId })
        .populate('memberId', 'name email phone kuriNumber hasWon wonMonth')
        .sort({ month: -1, createdAt: 1 });
      return res.json(requests);
    }

    // Regular member: strictly see ONLY their own requests
    const member = await KuriMember.findOne({
      groupId,
      $or: [{ user: req.user._id }, { email: req.user.email }],
    });

    if (!member) {
      return res.status(403).json({ message: 'അനുമതിയില്ല' });
    }

    const myRequests = await PrizeRequest.find({
      groupId,
      memberId: member._id,
    }).sort({ month: -1, createdAt: -1 });

    res.json(myRequests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/prize-request/:id/approve
// @desc    Admin approves a prize request; if the month's draw already exists, reassigns the winner
router.put('/:id/approve', protect, async (req, res) => {
  try {
    const { adminNote } = req.body || {};
    const prizeRequest = await PrizeRequest.findById(req.params.id);
    if (!prizeRequest) {
      return res.status(404).json({ message: 'റിക്വസ്റ്റ് കണ്ടെത്താനായില്ല' });
    }

    const group = await KuriGroup.findById(prizeRequest.groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'അഡ്മിന് മാത്രമേ റിക്വസ്റ്റ് അപ്രൂവ് ചെയ്യാൻ അനുമതിയുള്ളൂ' });
    }

    const requestedMember = await KuriMember.findOne({
      _id: prizeRequest.memberId,
      groupId: prizeRequest.groupId,
    });

    if (!requestedMember) {
      return res.status(404).json({ message: 'മെമ്പറെ കണ്ടെത്താനായില്ല' });
    }

    if (requestedMember.hasWon && requestedMember.wonMonth !== prizeRequest.month) {
      return res.status(400).json({
        message: `${requestedMember.name} (#${requestedMember.kuriNumber}) ഇതിനകം മാസം #${requestedMember.wonMonth} ലെ കുറി വിജയിച്ചിട്ടുണ്ട്.`,
      });
    }

    // Check if a draw already exists for this month
    const draw = await Draw.findOne({
      groupId: prizeRequest.groupId,
      month: prizeRequest.month,
    });

    let winnerReassigned = false;
    let emailSent = false;
    let emailError = null;

    if (draw && draw.winnerMemberId.toString() !== requestedMember._id.toString()) {
      // Revert previous winner so they become eligible again
      const oldWinner = await KuriMember.findById(draw.winnerMemberId);
      if (oldWinner) {
        oldWinner.hasWon = false;
        oldWinner.wonMonth = null;
        await oldWinner.save();
      }

      // Mark requested member as winner
      requestedMember.hasWon = true;
      requestedMember.wonMonth = draw.month;
      await requestedMember.save();

      if (!draw.originalWinnerMemberId) {
        draw.originalWinnerMemberId = draw.winnerMemberId;
        draw.originalKuriNumber = draw.kuriNumber;
      }

      draw.winnerMemberId = requestedMember._id;
      draw.kuriNumber = requestedMember.kuriNumber;
      draw.winnerChangedAt = new Date();
      draw.winnerChangeNote =
        (adminNote && String(adminNote).trim()) ||
        prizeRequest.reason ||
        'Approved member prize request';
      await draw.save();

      winnerReassigned = true;

      const emailResult = await sendWinnerNotificationEmail({
        email: requestedMember.email,
        name: requestedMember.name,
        groupName: group.name,
        kuriNumber: requestedMember.kuriNumber,
        month: draw.month,
        prizeAmount: draw.prizeAmount,
      });
      emailSent = emailResult.success;
      emailError = emailResult.error || emailResult.reason || null;
    }

    prizeRequest.status = 'APPROVED';
    prizeRequest.reviewedBy = req.user._id;
    prizeRequest.reviewedAt = new Date();
    if (adminNote) prizeRequest.adminNote = String(adminNote).trim();
    await prizeRequest.save();

    res.json({
      message: winnerReassigned
        ? `റിക്വസ്റ്റ് അപ്രൂവ് ചെയ്തു. മാസം #${prizeRequest.month} ലെ വിജയിയെ ${requestedMember.name} (#${requestedMember.kuriNumber}) ആയി മാറ്റി.`
        : `മാസം #${prizeRequest.month} ലേക്കുള്ള റിക്വസ്റ്റ് അപ്രൂവ് ചെയ്തു.`,
      prizeRequest,
      winnerReassigned,
      emailSent,
      emailError,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/prize-request/:id/reject
// @desc    Admin rejects a prize request
router.put('/:id/reject', protect, async (req, res) => {
  try {
    const { adminNote } = req.body || {};
    const prizeRequest = await PrizeRequest.findById(req.params.id);
    if (!prizeRequest) {
      return res.status(404).json({ message: 'റിക്വസ്റ്റ് കണ്ടെത്താനായില്ല' });
    }

    const group = await KuriGroup.findById(prizeRequest.groupId);
    if (!group) {
      return res.status(404).json({ message: 'കുറി ഗ്രൂപ്പ് കണ്ടെത്താനായില്ല' });
    }

    if (group.admin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'അഡ്മിന് മാത്രമേ ഇത് ചെയ്യാൻ അനുമതിയുള്ളൂ' });
    }

    prizeRequest.status = 'REJECTED';
    prizeRequest.reviewedBy = req.user._id;
    prizeRequest.reviewedAt = new Date();
    prizeRequest.adminNote = adminNote ? String(adminNote).trim() : '';
    await prizeRequest.save();

    res.json({
      message: 'റിക്വസ്റ്റ് നിരസിച്ചു',
      prizeRequest,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
