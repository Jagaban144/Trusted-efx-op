import React, { useEffect, useState } from 'react';
import { Pause, Phone, Play, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { CONTACT_ROLES, ContactRole, LIMITS, SupportContact } from '../types/recovery';
import { validateContactDraft } from '../utils/recoveryMath';

const SUPPORT_IMAGE = '/src/assets/images/support_morning_light_1797860094356.jpg';

const BREATH_PHASES = [
  { label: 'Inhale', seconds: 4, scale: 1.18 },
  { label: 'Hold', seconds: 7, scale: 1.18 },
  { label: 'Exhale', seconds: 8, scale: 0.88 },
] as const;

const GROUNDING_STEPS = [
  'Notice 5 calm objects you can see around you.',
  'Focus on 4 physical sensations you can feel right now.',
  'Listen for 3 distinct sounds in the distance or room.',
  'Identify 2 subtle scents in the air.',
  'Take 1 slow breath and name something steady you appreciate.',
];

const PUBLIC_HELPLINES = [
  {
    name: '988 Suicide & Crisis Lifeline',
    detail: '24/7 confidential support (US & Canada)',
    number: 'Call or text 988',
  },
  {
    name: 'SAMHSA National Helpline',
    detail: 'Free treatment referral & information service (US)',
    number: '1-800-662-4357',
  },
  {
    name: 'Alcoholics Anonymous',
    detail: 'Local & online peer recovery meetings worldwide',
    number: 'aa.org',
  },
  {
    name: 'SMART Recovery',
    detail: 'Science-based mutual support groups & tools',
    number: 'smartrecovery.org',
  },
];

interface SupportViewProps {
  contacts: SupportContact[];
  loadingContacts?: boolean;
  onCreateContact: (draft: {
    name: string;
    role: ContactRole;
    phone: string;
    note: string;
  }) => Promise<void> | void;
  onDeleteContact: (contactId: string) => Promise<void> | void;
}

export function SupportView({
  contacts,
  loadingContacts = false,
  onCreateContact,
  onDeleteContact,
}: SupportViewProps) {
  // 4-7-8 Breathing Pacer state
  const [breathRunning, setBreathRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseSecLeft, setPhaseSecLeft] = useState<number>(BREATH_PHASES[0].seconds);
  const [breathCycles, setBreathCycles] = useState(0);

  // 10-minute Urge Surfing Timer state
  const [surfRunning, setSurfRunning] = useState(false);
  const [surfSecondsLeft, setSurfSecondsLeft] = useState(600);
  const [groundStep, setGroundStep] = useState(0);

  // Support Circle modal
  const [showAddContact, setShowAddContact] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<ContactRole>('Sponsor');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!breathRunning) return;
    const timer = window.setInterval(() => {
      setPhaseSecLeft((prev) => {
        if (prev > 1) return prev - 1;
        const nextIdx = (phaseIdx + 1) % BREATH_PHASES.length;
        if (nextIdx === 0) setBreathCycles((c) => c + 1);
        setPhaseIdx(nextIdx);
        return BREATH_PHASES[nextIdx].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [breathRunning, phaseIdx]);

  useEffect(() => {
    if (!surfRunning) return;
    const timer = window.setInterval(() => {
      setSurfSecondsLeft((prev) => {
        if (prev <= 1) {
          setSurfRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [surfRunning]);

  const currentPhase = BREATH_PHASES[phaseIdx];
  const surfMinutes = String(Math.floor(surfSecondsLeft / 60)).padStart(2, '0');
  const surfSecs = String(surfSecondsLeft % 60).padStart(2, '0');

  const handleResetBreath = () => {
    setBreathRunning(false);
    setPhaseIdx(0);
    setPhaseSecLeft(BREATH_PHASES[0].seconds);
    setBreathCycles(0);
  };

  const handleResetSurf = () => {
    setSurfRunning(false);
    setSurfSecondsLeft(600);
    setGroundStep(0);
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateContactDraft({ name, phone, note });
    if (err) {
      setContactError(err);
      return;
    }
    setContactError(null);
    await onCreateContact({
      name: name.trim(),
      role,
      phone: phone.trim(),
      note: note.trim(),
    });
    setName('');
    setPhone('');
    setNote('');
    setRole('Sponsor');
    setShowAddContact(false);
  };

  return (
    <div className="space-y-8">
      {/* Calm editorial banner */}
      <section className="card-elevated rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch md:h-[260px]">
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-2.5">
          <p className="text-xs font-medium text-slate-500">Calm &amp; grounding tools</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A192F]">
            Support when you need it
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-xl">
            Most cravings peak and recede within minutes. Use the breathing pacer, ride out a wave with the grounding timer, or reach out to someone you trust.
          </p>
        </div>
        <div className="md:col-span-5 relative h-48 md:h-full bg-slate-200 overflow-hidden">
          {!imgFailed ? (
            <img
              src={SUPPORT_IMAGE}
              alt="Ceramic mug of herbal tea and linen journal in soft morning window light"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0A192F] to-[#2563EB]" />
          )}
        </div>
      </section>

      {/* Interactive Coping Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* 4-7-8 Breathing Pacer */}
        <section className="card-elevated rounded-2xl p-6 sm:p-7 flex flex-col items-center justify-between gap-6 text-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">4-7-8 Breathing Pacer</h2>
            <p className="text-xs text-slate-500">
              Completed cycles: <span className="font-mono tabular-nums text-[#0A192F]">{breathCycles}</span>
            </p>
          </div>

          <div className="h-44 flex items-center justify-center">
            <div
              className="breath-circle w-32 h-32 rounded-full bg-gradient-to-br from-[#0A192F] to-[#2563EB] flex flex-col items-center justify-center text-white shadow-lg transition-transform duration-1000 ease-in-out"
              style={{
                transform: `scale(${breathRunning ? currentPhase.scale : 1})`,
              }}
            >
              <span className="text-sm font-medium">{breathRunning ? currentPhase.label : 'Ready'}</span>
              <span className="font-mono tabular-nums text-2xl font-semibold mt-0.5">
                {breathRunning ? phaseSecLeft : '4-7-8'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setBreathRunning((r) => !r)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
            >
              {breathRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Start Breathing</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetBreath}
              aria-label="Reset breathing pacer"
              className="p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* 10-minute Urge Surfing Timer */}
        <section className="card-elevated rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">Urge Surfing Timer</h2>
              <p className="text-xs text-slate-500">Pause for ten minutes and let the wave pass</p>
            </div>
            <span className="font-mono tabular-nums text-3xl font-semibold text-[#0A192F]">
              {surfMinutes}:{surfSecs}
            </span>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs font-medium text-slate-500">
              5-4-3-2-1 Grounding · Step {groundStep + 1} of {GROUNDING_STEPS.length}
            </p>
            <p className="text-sm text-[#0A192F] leading-relaxed min-h-[44px]">
              {GROUNDING_STEPS[groundStep]}
            </p>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setGroundStep((s) => (s + 1) % GROUNDING_STEPS.length)}
                className="text-xs font-medium text-[#0066FF] hover:text-[#003580] transition-colors"
              >
                Next grounding prompt
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSurfRunning((r) => !r)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-medium transition-colors"
            >
              {surfRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause Timer</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{surfSecondsLeft === 600 ? 'Start 10-Min Timer' : 'Resume Timer'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetSurf}
              aria-label="Reset urge surfing timer"
              className="p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Private Support Circle & Public Resources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 card-elevated rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">Your support circle</h2>
              <p className="text-xs text-slate-500 mt-0.5">Private contacts visible only to your account</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setContactError(null);
                setShowAddContact(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-xs font-medium whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Contact</span>
            </button>
          </div>

          {loadingContacts && contacts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading your support circle...
            </div>
          ) : contacts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Add a sponsor, trusted friend, or therapist to keep their number within easy reach.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {contacts.map((ct) => (
                <li key={ct.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0A192F]">
                      {ct.name}
                      <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                      <span className="font-normal text-slate-500">{ct.role}</span>
                    </p>
                    {ct.phone && (
                      <p className="font-mono tabular-nums text-xs text-[#003580] flex items-center gap-1.5">
                        <Phone className="w-3 h-3" aria-hidden="true" />
                        <span>{ct.phone}</span>
                      </p>
                    )}
                    {ct.note && <p className="text-xs text-slate-600 leading-relaxed">{ct.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(ct.id)}
                    aria-label={`Remove contact ${ct.name}`}
                    className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 card-elevated rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">Free helplines</h2>
            <p className="text-xs text-slate-500 mt-0.5">Public confidential support directories</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {PUBLIC_HELPLINES.map((line) => (
              <li key={line.name} className="px-6 py-4 space-y-0.5">
                <p className="text-sm font-semibold text-[#0A192F]">{line.name}</p>
                <p className="text-xs text-slate-500">{line.detail}</p>
                <p className="font-mono text-xs text-[#0066FF] font-medium pt-0.5">{line.number}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Add Contact Modal */}
      {showAddContact && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-contact-title"
        >
          <div className="animate-modal-in bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 id="add-contact-title" className="font-display text-lg font-semibold text-[#0A192F]">
                Add support contact
              </h2>
              <button
                type="button"
                onClick={() => setShowAddContact(false)}
                aria-label="Close add contact modal"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSubmitContact} className="p-6 space-y-4">
              {contactError && (
                <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
                  {contactError}
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Name</span>
                <input
                  type="text"
                  maxLength={LIMITS.contactName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jordan Lee"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">Role</span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as ContactRole)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  >
                    {CONTACT_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">Phone or handle</span>
                  <input
                    type="text"
                    maxLength={LIMITS.contactPhone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 019-2834"
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm font-mono text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Note (optional)</span>
                <textarea
                  rows={2}
                  maxLength={LIMITS.contactNote}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Best times to reach out..."
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddContact(false)}
                  className="px-4 py-2 min-h-[42px] rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
