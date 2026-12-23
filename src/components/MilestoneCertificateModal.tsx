import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { EvaluatedMilestone, Tracker } from '../types/recovery';
import { formatShortDate } from '../utils/recoveryMath';

const EMBLEM_IMAGE = '/src/assets/images/milestone_glass_emblem_1797860092323.jpg';

interface MilestoneCertificateModalProps {
  milestone: EvaluatedMilestone | null;
  tracker: Tracker;
  displayName: string;
  onClose: () => void;
}

export function MilestoneCertificateModal({
  milestone,
  tracker,
  displayName,
  onClose,
}: MilestoneCertificateModalProps) {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!milestone) return;
    setCopied(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [milestone, onClose]);

  if (!milestone) return null;

  const reachedDate = formatShortDate(milestone.targetDateIso);
  const shareSummary = `${displayName} reached ${milestone.title} (${milestone.targetDays} ${
    milestone.targetDays === 1 ? 'day' : 'days'
  }) in ${tracker.name} on ${reachedDate}.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareSummary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSvg = () => {
    const safeTitle = milestone.title.replace(/[<>&"']/g, '');
    const safeName = displayName.replace(/[<>&"']/g, '');
    const safeTracker = tracker.name.replace(/[<>&"']/g, '');
    const safeDate = reachedDate.replace(/[<>&"']/g, '');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
  <rect width="960" height="600" fill="#F8FAFC"/>
  <rect x="36" y="36" width="888" height="528" rx="20" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="36" y="36" width="888" height="12" rx="6" fill="#0A192F"/>
  <circle cx="480" cy="180" r="56" fill="#0A192F"/>
  <circle cx="480" cy="180" r="42" fill="#2563EB" fill-opacity="0.25" stroke="#93C5FD" stroke-width="2"/>
  <text x="480" y="191" text-anchor="middle" font-family="system-ui, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF">${milestone.targetDays}d</text>
  <text x="480" y="286" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" letter-spacing="2" fill="#64748B">CLEARPATH RECOVERY MILESTONE</text>
  <text x="480" y="346" text-anchor="middle" font-family="system-ui, sans-serif" font-size="44" font-weight="700" fill="#0A192F">${safeTitle}</text>
  <text x="480" y="396" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" fill="#334155">${safeName} · ${safeTracker}</text>
  <line x1="310" y1="436" x2="650" y2="436" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="480" y="476" text-anchor="middle" font-family="ui-monospace, monospace" font-size="16" fill="#475569">${milestone.achieved ? 'Reached on' : 'Projected for'} ${safeDate}</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpath-${milestone.targetDays}-days.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-title"
    >
      <div className="animate-modal-in bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="relative h-48 bg-[#E2E8F0] overflow-hidden">
          {!imgFailed ? (
            <img
              src={EMBLEM_IMAGE}
              alt="Frosted blue glass recovery medallion resting on pale stone"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0A192F] to-[#2563EB]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/70 via-transparent to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close milestone keepsake"
            className="absolute top-3 right-3 p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/90 text-[#0A192F] hover:bg-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
          <p className="absolute bottom-3 left-6 font-mono tabular-nums text-xs text-white/95 tracking-wide">
            {milestone.targetDays} {milestone.targetDays === 1 ? 'Day' : 'Days'} · {tracker.name}
          </p>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="space-y-1.5">
            <h2 id="cert-title" className="font-display text-2xl font-bold text-[#0A192F]">
              {milestone.title}
            </h2>
            <p className="text-sm text-slate-500">
              {displayName}
              <span aria-hidden="true" className="mx-2">·</span>
              {milestone.achieved ? `Reached ${reachedDate}` : `Projected ${reachedDate}`}
            </p>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{milestone.description}</p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-slate-300 text-sm font-medium text-[#0A192F] hover:bg-slate-50 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy Summary'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Save Keepsake</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
