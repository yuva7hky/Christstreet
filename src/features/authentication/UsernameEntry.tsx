import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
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

/**
 * Main entry authentication screen with two flows:
 * 1. Existing Resident (Instagram ID only)
 * 2. New Follower (Instagram ID + DM Invite Code -> auto-creates permanent house)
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
    <Modal open={open} title="CHRIST STREET – Virtual Village" onClose={onClose}>
      <p className="text-sm font-medium text-amber-300">
        One World. One Christmas Street. Everyone Has a Home.
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-200">
        {totalResidents} permanent follower homes in town.{' '}
        {isSupabaseConnected
          ? 'Live multiplayer active.'
          : 'Running in local preview mode (configure Supabase in .env for live sync).'}
      </p>

      {/* Two Login Tabs */}
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/15 bg-[#071022] p-1">
        <button
          type="button"
          onClick={() => {
            setTab('existing');
            setErrorMsg(null);
          }}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            tab === 'existing'
              ? 'bg-red-600 text-white shadow'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          Existing Follower
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('new_follower');
            setErrorMsg(null);
          }}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            tab === 'new_follower'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          New Follower
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-200">
            Instagram Username
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. your_insta_id"
            autoComplete="username"
            className="w-full rounded-xl border border-white/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-amber-300 focus:outline-none"
          />
        </div>

        {tab === 'new_follower' && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-emerald-300">
              Invite Code (from Instagram DM)
            </label>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Enter invite code"
              className="w-full rounded-xl border border-emerald-300/35 bg-[#071022] px-3.5 py-2.5 text-sm uppercase tracking-wider text-white placeholder-slate-400 focus:border-emerald-300 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
              Follow on Instagram, comment <strong className="text-amber-300">christstreet</strong>,
              and DM for the invite code. Your permanent house will be created automatically! Next
              time, log in with just your Instagram ID.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-400/50 bg-red-950/80 px-3 py-2 text-xs font-medium text-red-100">
            {errorMsg}
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 text-sm"
        >
          {submitting
            ? 'Entering Village...'
            : tab === 'existing'
              ? 'Enter Christ Street'
              : 'Create My House & Enter'}
        </Button>
      </form>

      {onGuestPreview && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={onGuestPreview}
            className="text-xs font-medium text-slate-300 underline-offset-2 hover:text-amber-300 hover:underline"
          >
            Quick Local Explore (Skip Login)
          </button>
        </div>
      )}
    </Modal>
  );
}
