import React, { useState, useMemo } from 'react';
import {
  X,
  Trophy,
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  RotateCw,
  ArrowLeftRight,
} from 'lucide-react';
import { translations } from '../translations';
import { API_BASE_URL } from '../config';

export default function ChangeDrawWinnerModal({
  draw,
  members = [],
  groupName,
  lang = 'en',
  onClose,
  onWinnerChanged,
}) {
  const t = translations[lang] || translations.en;
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const token = localStorage.getItem('kuri_token');

  // Only members who have NOT won yet can be assigned the prize
  const eligibleMembers = useMemo(
    () =>
      (members || []).filter(
        (m) => !m.hasWon && m._id !== draw?.winnerMemberId?._id
      ),
    [members, draw]
  );

  const selectedNewWinner = useMemo(
    () => eligibleMembers.find((m) => m._id === selectedMemberId) || null,
    [eligibleMembers, selectedMemberId]
  );

  const currentWinnerName = draw?.winnerMemberId?.name || 'Winner';
  const currentWinnerNo = draw?.kuriNumber;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMemberId || loading) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/draw/${draw._id}/change-winner`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          newWinnerMemberId: selectedMemberId,
          note: note.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to change draw winner');
      }

      setResult(data);
      if (onWinnerChanged) onWinnerChanged(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppNewWinner = () => {
    const newW = result?.newWinner;
    if (!newW || !draw) return;
    const origin = window.location.origin;
    const text =
      lang === 'ml'
        ? `🎉 *വിജയി അറിയിപ്പ് - കുറി* 🏆\n\n` +
          `പ്രിയപ്പെട്ട *${newW.name}*,\n` +
          `*"${groupName}"* കുറി ഗ്രൂപ്പിന്റെ *മാസം #${draw.month}* ലെ സമ്മാന വിജയിയായി താങ്കളുടെ കുറി നമ്പർ *#${newW.kuriNumber}* തിരഞ്ഞെടുത്തിരിക്കുന്നു.\n\n` +
          `💰 *സമ്മാനത്തുക:* ₹${draw.prizeAmount?.toLocaleString('en-IN')}\n\n` +
          `തുക കൈപ്പറ്റുന്നതിനായി ഗ്രൂപ്പ് അഡ്മിനുമായി ബന്ധപ്പെടുക.\n📲 *കുറി പോർട്ടൽ:* ${origin}`
        : `🎉 *KURI PRIZE WINNER UPDATE* 🏆\n\n` +
          `Dear *${newW.name}*,\n` +
          `Your Kuri Number *#${newW.kuriNumber}* has been assigned as the prize winner for *"${groupName}"* (*Month #${draw.month}*).\n\n` +
          `💰 *Prize Amount:* ₹${draw.prizeAmount?.toLocaleString('en-IN')}\n\n` +
          `Please contact the group admin to collect your prize.\n📲 *Portal:* ${origin}`;

    const cleanPhone = (newW.phone || '').replace(/[^0-9]/g, '');
    const url =
      cleanPhone.length >= 10
        ? `https://wa.me/${cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md glass-modal rounded-3xl p-5 sm:p-6 text-slate-800 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-800 transition-colors max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t.changeWinnerTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {groupName} • {t.monthNum} #{draw?.month} • ₹{draw?.prizeAmount?.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-4 p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-300 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result ? (
          <div className="mt-5 space-y-4 text-center">
            <div className="inline-flex p-3.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.winnerChangedSuccess}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t.winnerChangedDesc}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-left space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{t.monthNum} #{draw?.month}</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                  #{result.newWinner?.kuriNumber} • {result.newWinner?.name}
                </span>
              </div>
              {result.oldWinner && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">
                    #{result.oldWinner.kuriNumber} {result.oldWinner.name}
                  </span>{' '}
                  — {t.changeWinnerImpactOld}
                </div>
              )}
            </div>

            {result.emailSent ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t.winnerEmailSent}</span>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-left">
                <div className="font-bold flex items-center gap-1.5 mb-0.5 text-amber-700 dark:text-amber-300">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                  <span>{t.winnerEmailFailedTitle}</span>
                </div>
                <p className="text-[11px] text-amber-700/90 dark:text-amber-300/80">
                  {result.emailError || t.winnerEmailFailedDesc}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleWhatsAppNewWinner}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.shareWinnerWhatsApp}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
              >
                {t.doneBtn}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.changeWinnerSubtitle}
            </p>

            {/* Current Winner Box */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {t.currentWinnerLabel}
                </span>
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  {currentWinnerName}
                </span>
              </div>
              <span className="px-3 py-1 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 font-black text-sm flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                <span>#{currentWinnerNo}</span>
              </span>
            </div>

            {eligibleMembers.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
                <span>{t.noEligibleForSwap}</span>
              </div>
            ) : (
              <>
                {/* Select Replacement Eligible Member */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.selectNewWinnerLabel}
                  </label>
                  <select
                    required
                    value={selectedMemberId}
                    onChange={(e) => setSelectedMemberId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t.selectNewWinnerPlaceholder}</option>
                    {eligibleMembers.map((m) => (
                      <option key={m._id} value={m._id}>
                        #{m.kuriNumber} — {m.name} {m.phone ? `(${m.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Optional Note */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.changeWinnerNoteLabel}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.changeWinnerNotePlaceholder}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Clear Impact Preview */}
                {selectedNewWinner && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-500/30 text-xs space-y-1.5">
                    <div className="font-bold text-indigo-800 dark:text-indigo-200">
                      {t.changeWinnerImpactTitle}
                    </div>
                    <p className="text-indigo-700 dark:text-indigo-300">
                      • <strong>#{currentWinnerNo} {currentWinnerName}</strong> {t.changeWinnerImpactOld}
                    </p>
                    <p className="text-indigo-700 dark:text-indigo-300">
                      • <strong>#{selectedNewWinner.kuriNumber} {selectedNewWinner.name}</strong> {t.changeWinnerImpactNew}
                    </p>
                  </div>
                )}
              </>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-sm transition"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={loading || eligibleMembers.length === 0 || !selectedMemberId}
                className="flex-1 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm shadow-lg shadow-amber-600/25 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <RotateCw className="w-4 h-4 animate-spin" />
                    <span>{t.changingWinner}</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>{t.confirmChangeWinner}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
