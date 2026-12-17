import { useEffect, useState } from 'react';
import { getSavedLastUsername } from '../../lib/residentService';

export type LoginTab = 'existing' | 'new_follower';

interface UsernameEntryProps {
  open: boolean;
  totalResidents: number;
  isSupabaseConnected: boolean;
  onLoginExisting: (username: string) => Promise<string | null>;
  onRegisterNewFollower: (username: string, inviteCode: string) => Promise<string | null>;
  onGuestPreview?: () => void;
  onClose?: () => void;
}

const SIDE_LIGHT_COLORS = ['#fde047', '#fb7185', '#4ade80', '#fde047', '#fbbf24', '#38bdf8'];

function FestiveSideLantern({ side }: { side: 'left' | 'right' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none hidden flex-col items-center sm:flex ${
        side === 'left' ? '-mr-2.5' : '-ml-2.5'
      } z-20 self-end pb-1`}
    >
      {/* Lantern Glow Cap */}
      <div className="h-2.5 w-6 rounded-t-full border border-[#eab354] bg-[#2a1810]" />
      <div className="flex h-9 w-7 items-center justify-center rounded-md border-2 border-[#eab354] bg-gradient-to-b from-[#fef08a] via-[#fbbf24] to-[#f59e0b] shadow-[0_0_18px_rgba(251,191,36,0.75)]">
        <div className="h-4 w-2 rounded-full bg-white/85" />
      </div>
      {/* Post + Mini Wreath */}
      <div className="relative flex h-24 w-2.5 flex-col items-center bg-gradient-to-b from-[#6b3416] to-[#3f1c09]">
        <div className="mt-2 flex h-7 w-7 items-center justify-center rounded-full border-4 border-[#15803d] bg-[#166534]/40 shadow">
          <span className="text-[10px] leading-none">🎀</span>
        </div>
      </div>
      {/* Small Gift Box Base */}
      <div className="-mt-2 flex items-end gap-1">
        <div
          className={`flex h-7 w-7 items-center justify-center rounded-md border border-white/40 text-xs shadow-md ${
            side === 'left' ? 'bg-[#dc2626]' : 'bg-[#16a34a]'
          }`}
        >
          🎁
        </div>
      </div>
    </div>
  );
}

/**
 * Handcrafted snow-capped wooden Christmas entry panel matching the festive village theme.
 * Uses pure CSS gradients & lightweight SVGs for zero mobile performance overhead.
 */
export function UsernameEntry({
  open,
  totalResidents,
  isSupabaseConnected,
  onLoginExisting,
  onRegisterNewFollower,
  onGuestPreview,
  onClose,
}: UsernameEntryProps) {
  const [tab, setTab] = useState<LoginTab>('existing');
  const [username, setUsername] = useState(() => getSavedLastUsername());
  const [inviteCode, setInviteCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const err =
        tab === 'existing'
          ? await onLoginExisting(username)
          : await onRegisterNewFollower(username, inviteCode);
      if (err) {
        setErrorMsg(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060d1f]/65 p-2.5 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="CHRIST STREET Virtual Village Login"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[calc(100dvh-1rem)] w-full max-w-[540px] flex-col items-center"
      >
        {/* Top Santa + Wooden Plaque Crest (compact on short mobile landscape, rich on taller screens) */}
        <div className="relative z-30 -mb-3 flex items-end justify-center gap-1.5 sm:-mb-4">
          <div
            aria-hidden="true"
            className="hidden select-none text-3xl drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)] sm:block sm:text-4xl"
          >
            🎅
          </div>

          <div className="cs-wood-crest relative flex flex-col items-center rounded-2xl px-4 py-1.5 text-center sm:px-6 sm:py-2">
            {/* Golden Star Topper */}
            <span
              aria-hidden="true"
              className="absolute -top-3 left-3 text-base drop-shadow sm:text-lg"
            >
              ⭐
            </span>
            <span
              aria-hidden="true"
              className="absolute -top-2.5 right-3 text-sm drop-shadow sm:text-base"
            >
              🎄
            </span>
            <h1 className="text-base font-black tracking-wider text-[#ffe27a] drop-shadow-[0_2px_2px_rgba(40,12,2,0.9)] sm:text-xl">
              CHRIST STREET
            </h1>
            <div className="text-[10px] font-bold tracking-[0.18em] text-[#fff1cc] uppercase sm:text-[11px]">
              — Virtual Village —
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden select-none text-2xl drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)] sm:block"
          >
            🎁
          </div>
        </div>

        {/* Main Board Row with Flanking Festive Lanterns */}
        <div className="flex min-h-0 w-full items-stretch justify-center">
          <FestiveSideLantern side="left" />

          {/* Handcrafted Wooden Board */}
          <div className="cs-wood-board relative flex min-h-0 w-full max-w-[465px] flex-col rounded-3xl px-4 pb-3.5 pt-5 text-[#fff7e6] sm:px-6 sm:pb-4 sm:pt-6">
            {/* Snow Drift Cap on Roof Edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 left-3 right-3 h-4 rounded-full bg-gradient-to-b from-white via-[#edf5ff] to-[#c4dbf7] shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
            />

            {/* Side String Fairy Lights */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 left-1.5 top-6 hidden flex-col justify-between sm:flex"
            >
              {SIDE_LIGHT_COLORS.map((c, idx) => (
                <span
                  key={idx}
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: c, boxShadow: `0 0 6px ${c}` }}
                />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 right-1.5 top-6 hidden flex-col justify-between sm:flex"
            >
              {SIDE_LIGHT_COLORS.map((c, idx) => (
                <span
                  key={idx}
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: c, boxShadow: `0 0 6px ${c}` }}
                />
              ))}
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close login panel"
                className="absolute right-2.5 top-2.5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-[#e6a852]/60 bg-[#2d1408]/90 text-xs font-extrabold text-[#ffe8b3] shadow hover:bg-[#dc2626] hover:text-white active:scale-95"
              >
                ✕
              </button>
            )}

            {/* Scrollable Inner Content so short landscape phones never clip */}
            <div className="min-h-0 flex-1 overflow-y-auto px-0.5 sm:px-2">
              <div className="text-center">
                <p className="text-xs font-extrabold text-[#ffe38f] drop-shadow sm:text-[13px]">
                  🏠 One World. One Christmas Street. Everyone Has a Home.
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#ffecc7]/90">
                  👥 {totalResidents} permanent follower homes in town.{' '}
                  {isSupabaseConnected
                    ? 'Live multiplayer active.'
                    : 'Local preview mode active.'}
                </p>
              </div>

              {/* Two Festive Pill Tabs */}
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-full border border-[#e6a852]/40 bg-[#2f1508]/85 p-1 sm:mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setTab('existing');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-extrabold transition ${
                    tab === 'existing'
                      ? 'border border-[#fde047]/65 bg-gradient-to-b from-[#ef233c] to-[#b91c1c] text-white shadow'
                      : 'text-[#ffecc7]/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>👥</span>
                  <span>Existing Follower</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('new_follower');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-extrabold transition ${
                    tab === 'new_follower'
                      ? 'border border-[#86efac]/65 bg-gradient-to-b from-[#16a34a] to-[#15803d] text-white shadow'
                      : 'bg-[#122646]/85 text-[#e2e8f0] hover:bg-[#1b3662] hover:text-white'
                  }`}
                >
                  <span>➕</span>
                  <span>New Follower</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-2.5 space-y-2.5 sm:mt-3">
                {/* Warm Cream Instagram Username Input */}
                <div className="cs-cream-input flex items-center gap-2.5 rounded-2xl px-3 py-1.5 sm:px-3.5 sm:py-2">
                  <span className="text-base text-[#7c3f1d]" aria-hidden="true">
                    👤
                  </span>
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="cs-insta-username"
                      className="block text-[10px] font-bold uppercase tracking-wider text-[#7c4a25]"
                    >
                      Instagram Username
                    </label>
                    <input
                      id="cs-insta-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. your_insta_id"
                      autoComplete="username"
                      className="w-full bg-transparent text-sm font-bold text-[#2b1507] placeholder-[#9c7a5b] focus:outline-none"
                    />
                  </div>
                </div>

                {tab === 'new_follower' && (
                  <div className="space-y-1.5">
                    <div className="cs-cream-input flex items-center gap-2.5 rounded-2xl px-3 py-1.5 sm:px-3.5 sm:py-2">
                      <span className="text-base text-[#15803d]" aria-hidden="true">
                        🎟️
                      </span>
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor="cs-invite-code"
                          className="block text-[10px] font-bold uppercase tracking-wider text-[#166534]"
                        >
                          Invite Code (from Instagram DM)
                        </label>
                        <input
                          id="cs-invite-code"
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value)}
                          placeholder="Enter invite code"
                          className="w-full bg-transparent text-sm font-bold uppercase tracking-wider text-[#2b1507] placeholder-[#9c7a5b] focus:outline-none"
                        />
                      </div>
                    </div>
                    <p className="rounded-xl bg-[#2a1207]/70 px-2.5 py-1.5 text-[10px] leading-snug text-[#ffebc2]">
                      Follow on Instagram, comment <strong className="text-[#fde047]">christstreet</strong>,
                      and DM for the invite code. Next time, log in with just your Instagram ID!
                    </p>
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-xl border border-red-300/70 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-100 shadow">
                    {errorMsg}
                  </div>
                )}

                {/* Glossy Candy-Cane Red Enter Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="cs-candy-btn relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-sm font-black tracking-wide text-white transition disabled:opacity-60 sm:py-3 sm:text-base"
                >
                  {/* Candy-cane decorative trim bar along bottom edge */}
                  <span
                    aria-hidden="true"
                    className="cs-candy-trim pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 opacity-90"
                  />
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  <span>
                    {submitting
                      ? 'Entering Village...'
                      : tab === 'existing'
                        ? 'Enter Christ Street'
                        : 'Create My House & Enter'}
                  </span>
                </button>
              </form>

              {onGuestPreview && (
                <div className="mt-2.5 flex justify-center">
                  <button
                    type="button"
                    onClick={onGuestPreview}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e6a852]/35 bg-[#231006]/85 px-3.5 py-1 text-[11px] font-bold text-[#ffe6b3] transition hover:border-[#fde047] hover:text-white active:scale-95"
                  >
                    <span>📍</span>
                    <span>Quick Local Explore (Skip Login)</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <FestiveSideLantern side="right" />
        </div>

        {/* Desktop Welcome & Control Hint Pills (hidden on compact mobile screens for speed & fit) */}
        <div className="mt-2.5 hidden flex-col items-center gap-1.5 md:flex">
          <div className="flex items-center gap-2 rounded-full border border-[#e6a852]/40 bg-[#0b162c]/90 px-4 py-1 text-xs font-semibold text-[#ffe8b3] shadow-lg">
            <span>ℹ️</span>
            <span>Welcome to Christ Street! 🎄 Enjoy the Christmas Season!</span>
          </div>
          <div className="flex items-center gap-3 rounded-full border border-white/15 bg-[#0b162c]/85 px-3.5 py-1 text-[11px] font-semibold text-slate-200 shadow">
            <span>
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] text-[#fde047]">WASD</kbd>{' '}
              Move
            </span>
            <span>·</span>
            <span>🖱️ Look</span>
            <span>·</span>
            <span>
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] text-[#fde047]">Space</kbd>{' '}
              Jump
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
