import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SampleResidentHouse } from '../../types/game';
import { formatChristCoins, type HallOfFameEntry } from '../../features/leaderboard/hallOfFameService';
import { useHallOfFame } from '../../features/leaderboard/useHallOfFame';

interface HallOfFameProps {
  houses: SampleResidentHouse[];
  currentResidentId: string;
  coinsBalance: number;
  enabled: boolean;
}

const FULL_ROW_HEIGHT = 48;
const FULL_OVERSCAN = 8;

function TrophyIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-sm leading-none">🥇</span>;
  if (rank === 2) return <span className="text-sm leading-none">🥈</span>;
  if (rank === 3) return <span className="text-sm leading-none">🥉</span>;
  return (
    <span className="font-mono text-[11px] font-bold text-slate-300">
      #{rank}
    </span>
  );
}

function FullLeaderboardModal({
  entries,
  currentResidentId,
  currentRankIndex,
  currentEntry,
  loading,
  onClose,
}: {
  entries: HallOfFameEntry[];
  currentResidentId: string;
  currentRankIndex: number;
  currentEntry: HallOfFameEntry | null;
  loading: boolean;
  onClose: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const didInitialScrollRef = useRef(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(420);

  // Measure viewport & auto-scroll ONCE when opening so current player's rank sits in middle
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateHeight = () => {
      setViewportHeight(el.clientHeight || 420);
    };
    updateHeight();

    if (!didInitialScrollRef.current && currentRankIndex >= 0 && entries.length > 0) {
      const targetOffset =
        currentRankIndex * FULL_ROW_HEIGHT - el.clientHeight / 2 + FULL_ROW_HEIGHT / 2;
      const maxScroll = Math.max(0, entries.length * FULL_ROW_HEIGHT - el.clientHeight);
      const clampedTop = Math.max(0, Math.min(maxScroll, targetOffset));
      el.scrollTop = clampedTop;
      setScrollTop(clampedTop);
      didInitialScrollRef.current = true;
    }

    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [currentRankIndex, entries.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalHeight = entries.length * FULL_ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / FULL_ROW_HEIGHT) - FULL_OVERSCAN);
  const endIdx = Math.min(
    entries.length,
    Math.ceil((scrollTop + viewportHeight) / FULL_ROW_HEIGHT) + FULL_OVERSCAN
  );
  const visibleSlice = entries.slice(startIdx, endIdx);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#030816]/70 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hall of Fame Full Leaderboard"
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-300/65 bg-[#071024]/92 text-white shadow-[0_18px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-amber-300/25 bg-gradient-to-r from-red-950/50 via-[#0b1834]/85 to-emerald-950/45 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-300/55 bg-amber-400/15 text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.28)]">
              <TrophyIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-black tracking-wide text-amber-200 sm:text-base">
                CHRIST STREET HALL OF FAME
              </h2>
              <p className="text-[11px] font-medium text-slate-300">
                {entries.length} Residents
                {currentEntry
                  ? ` • Your Rank: #${currentEntry.rank} (${formatChristCoins(currentEntry.balance)})`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hall of Fame"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200/35 bg-white/10 text-sm font-bold text-slate-100 transition hover:bg-red-500/75 hover:text-white active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* Column Legend */}
        <div className="grid grid-cols-[56px_1fr_auto] items-center border-b border-white/10 bg-black/25 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
          <span>Rank</span>
          <span>Resident</span>
          <span>ChristCoins</span>
        </div>

        {/* Virtualized Scrollable List of all 420+ Residents */}
        <div
          ref={scrollRef}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          className="relative flex-1 overflow-y-auto overscroll-contain px-2.5 py-1"
          style={{ WebkitOverflowScrolling: 'touch', minHeight: '260px' }}
        >
          {loading && entries.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-300">
              Loading Hall of Fame...
            </div>
          ) : (
            <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
              <div
                className="absolute left-0 right-0 top-0"
                style={{ transform: `translateY(${startIdx * FULL_ROW_HEIGHT}px)` }}
              >
                {visibleSlice.map((entry) => {
                  const isMe = entry.residentId === currentResidentId;
                  return (
                    <div
                      key={entry.residentId}
                      style={{ height: `${FULL_ROW_HEIGHT - 4}px`, marginBottom: '4px' }}
                      className={`grid grid-cols-[52px_1fr_auto] items-center gap-2 rounded-xl px-3 transition ${
                        isMe
                          ? 'border border-amber-300/85 bg-gradient-to-r from-amber-500/25 via-amber-400/20 to-yellow-500/15 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                          : 'border border-white/5 bg-white/[0.03] hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <RankBadge rank={entry.rank} />
                      </div>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`truncate text-xs sm:text-sm ${
                            isMe ? 'font-extrabold text-amber-200' : 'font-semibold text-slate-100'
                          }`}
                        >
                          @{entry.username}
                        </span>
                        {isMe && (
                          <span className="shrink-0 rounded bg-amber-300/90 px-1.5 py-px text-[9px] font-black uppercase text-slate-950">
                            You
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 font-mono text-xs font-extrabold sm:text-sm ${
                          isMe ? 'text-amber-300' : 'text-amber-100/90'
                        }`}
                      >
                        {formatChristCoins(entry.balance)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Top-center Hall of Fame widget:
 * 1) Small translucent gold-rimmed "HALL OF FAME" pill button
 * 2) Transparent 3-row compact card (Above / Current Player / Below)
 * 3) Virtualized full 420+ resident leaderboard auto-scrolled to current rank
 */
export function HallOfFame({
  houses,
  currentResidentId,
  coinsBalance,
  enabled,
}: HallOfFameProps) {
  const {
    entries,
    compactRows,
    currentRankIndex,
    currentEntry,
    loading,
    compactOpen,
    fullOpen,
    openCompact,
    closeCompact,
    openFull,
    closeFull,
  } = useHallOfFame({
    houses,
    currentResidentId,
    coinsBalance,
    enabled,
  });

  if (!enabled) return null;

  return (
    <>
      {/* Top-Center Slot inside open header space */}
      <div className="pointer-events-auto flex flex-col items-center">
        {!compactOpen ? (
          <button
            type="button"
            onClick={openCompact}
            className="group flex items-center gap-1.5 rounded-full border border-amber-300/65 bg-[#060f22]/85 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.22)] backdrop-blur-md transition duration-200 hover:scale-[1.03] hover:border-amber-200 hover:shadow-[0_0_20px_rgba(251,191,36,0.42)] active:scale-95 sm:px-3.5 sm:text-xs"
          >
            <TrophyIcon className="h-3.5 w-3.5 text-amber-300 transition-transform group-hover:rotate-[-8deg]" />
            <span>HALL OF FAME</span>
          </button>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={openFull}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openFull();
              }
            }}
            aria-label="Open Full Hall of Fame Leaderboard"
            className="w-[224px] max-w-[calc(100vw-24px)] cursor-pointer rounded-2xl border border-amber-300/65 bg-[#060f22]/80 px-2.5 py-2 text-white shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur-md transition duration-200 hover:border-amber-200 sm:w-[266px]"
          >
            {/* Compact Card Header */}
            <div className="mb-1.5 flex items-center justify-between border-b border-amber-300/20 pb-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs leading-none">🏆</span>
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-200">
                  HALL OF FAME
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeCompact();
                }}
                aria-label="Close compact leaderboard"
                className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-slate-200 transition hover:bg-red-500/80 hover:text-white active:scale-90"
              >
                ✕
              </button>
            </div>

            {/* Compact Rows: Above / Current (Highlighted) / Below */}
            <div className="space-y-1">
              {compactRows.map((entry) => {
                const isMe = entry.residentId === currentResidentId;
                return (
                  <div
                    key={entry.residentId}
                    className={`grid grid-cols-[26px_1fr_auto] items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] ${
                      isMe
                        ? 'border border-amber-300/75 bg-amber-400/20 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                        : 'bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-center">
                      <RankBadge rank={entry.rank} />
                    </div>
                    <span
                      className={`truncate ${
                        isMe ? 'font-extrabold text-amber-200' : 'font-medium text-slate-100'
                      }`}
                    >
                      @{entry.username}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[10px] font-extrabold ${
                        isMe ? 'text-amber-300' : 'text-amber-100/85'
                      }`}
                    >
                      {formatChristCoins(entry.balance)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-1 text-center text-[9px] font-semibold tracking-wide text-amber-200/75">
              Tap card to view all {entries.length || houses.length} rankings
            </div>
          </div>
        )}
      </div>

      {fullOpen && (
        <FullLeaderboardModal
          entries={entries}
          currentResidentId={currentResidentId}
          currentRankIndex={currentRankIndex}
          currentEntry={currentEntry}
          loading={loading}
          onClose={closeFull}
        />
      )}
    </>
  );
}
