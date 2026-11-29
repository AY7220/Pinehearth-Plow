import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onOpenQuestLog: () => void;
  onOpenUpgrades: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onVirtualMove: (dx: number, dy: number) => void;
  onVirtualBoost: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function GameHud({
  hud,
  muted,
  onOpenQuestLog,
  onOpenUpgrades,
  onToggleMute,
  onTogglePause,
  onVirtualMove,
  onVirtualBoost,
}: GameHudProps) {
  const lowTime = hud.timeRemaining <= 20;
  const boostReady = hud.boostReadyRatio >= 0.999;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row: Left Cluster & Right Cluster */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: District, Snow Progress & Shift Clock */}
        <div className="bg-[#0e1a2b]/90 border border-[#d9a05b]/40 rounded-lg px-3.5 py-2.5 shadow-[0_6px_18px_rgba(5,10,18,0.55)] min-w-[205px] sm:min-w-[245px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-sm sm:text-base font-bold text-[#f5efe6] whitespace-nowrap">
              {hud.districtName}
            </span>
            <span className="text-[11px] text-[#cbd5e1] whitespace-nowrap">
              {hud.rankTitle}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Snow Cleared</div>
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold leading-none text-[#e0f2fe]" data-testid="hud-clear-percent">
                {Math.round(hud.clearPercent)}%
                <span className="text-xs font-normal text-[#94a3b8] ml-1">/ {hud.targetPercent}%</span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Daylight</div>
              <div
                className={`font-mono-tabular text-xl sm:text-2xl font-bold leading-none ${
                  lowTime ? 'text-[#f87171]' : 'text-[#fde68a]'
                }`}
              >
                {formatTimer(hud.timeRemaining)}
              </div>
            </div>
          </div>

          <div className="mt-2 h-1.5 w-full bg-[#1e293b] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#38bdf8] origin-left"
              style={{
                transform: `scaleX(${Math.min(1, hud.clearPercent / hud.targetPercent)})`,
              }}
            />
          </div>
        </div>

        {/* Top-Right: Gold, Combo Multiplier & Utility Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {/* Gold & Combo Panel */}
            <div className="bg-[#0e1a2b]/90 border border-[#d9a05b]/40 rounded-lg px-3.5 py-2 shadow-[0_6px_18px_rgba(5,10,18,0.55)] flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="#f59e0b" stroke="#451a03" strokeWidth="2" />
                  <circle cx="12" cy="12" r="5" fill="#fde68a" />
                </svg>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#94a3b8] leading-none">Gold</div>
                  <div className="font-mono-tabular text-lg font-bold text-[#fbbf24] leading-tight" data-testid="hud-gold">
                    {Math.round(hud.gold)}
                  </div>
                </div>
              </div>

              <div className="h-7 w-px bg-[#334155]" />

              <div className="min-w-[68px]">
                <div className="text-[10px] uppercase tracking-wider text-[#94a3b8] leading-none">Combo</div>
                <div
                  className={`font-mono-tabular text-lg font-bold leading-tight ${
                    hud.comboMultiplier > 1 ? 'text-[#38bdf8]' : 'text-[#cbd5e1]'
                  }`}
                  data-testid="hud-combo"
                >
                  x{hud.comboMultiplier}
                </div>
                <div className="mt-1 h-1 w-full bg-[#1e293b] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#fbbf24] origin-left"
                    style={{ transform: `scaleX(${hud.comboRatio})` }}
                  />
                </div>
              </div>
            </div>

            {/* Utility Square Icon Buttons */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Quest Log (Q)"
                title="Quest Log (Q)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenQuestLog();
                }}
                className="w-10 h-10 flex items-center justify-center bg-[#0e1a2b]/90 hover:bg-[#1b2e47] border border-[#d9a05b]/45 rounded-lg text-[#38bdf8] transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                  <rect x="9" y="3" width="6" height="4" rx="1" />
                  <path d="M9 12h6" />
                  <path d="M9 16h4" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Upgrades Workshop (U)"
                title="Workshop (U)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenUpgrades();
                }}
                className="w-10 h-10 flex items-center justify-center bg-[#0e1a2b]/90 hover:bg-[#1b2e47] border border-[#d9a05b]/45 rounded-lg text-[#fbbf24] transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
                title={muted ? 'Unmute (M)' : 'Mute (M)'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-10 h-10 flex items-center justify-center bg-[#0e1a2b]/90 hover:bg-[#1b2e47] border border-[#d9a05b]/45 rounded-lg text-[#e2e8f0] transition-colors cursor-pointer"
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game (P)"
                title="Pause (Esc / P)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className="w-10 h-10 flex items-center justify-center bg-[#0e1a2b]/90 hover:bg-[#1b2e47] border border-[#d9a05b]/45 rounded-lg text-[#e2e8f0] transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter Row: Active Villager Request + Salt Burst Bar + Mobile Touch Pad */}
      <div className="flex items-end justify-between gap-3">
        <div className="bg-[#0e1a2b]/90 border border-[#d9a05b]/35 rounded-lg px-3.5 py-2 shadow-[0_6px_18px_rgba(5,10,18,0.55)] max-w-[260px] sm:max-w-xs">
          {hud.activeQuest ? (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#fbbf24]">
                Villager Request · {hud.completedQuests}/{hud.totalQuests}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#f5efe6] truncate">
                {hud.activeQuest.villagerName}: {hud.activeQuest.title}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#cbd5e1] font-mono-tabular">
                <span>
                  {hud.activeQuest.clearedTiles}/{hud.activeQuest.totalTiles} porch tiles
                </span>
                <span className="text-[#fbbf24]">+{hud.activeQuest.rewardGold}g</span>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#34d399]">
                All Porches Clear · {hud.completedQuests}/{hud.totalQuests}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#f5efe6]">
                Sweep remaining snow lanes to {hud.targetPercent}%
              </div>
            </div>
          )}

          {/* Salt Burst [Space] Meter */}
          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-[#e2e8f0] whitespace-nowrap">
              [Space] Salt Burst
            </span>
            <div className="w-24 h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
              <div
                className={`h-full origin-left ${boostReady ? 'bg-[#fbbf24]' : 'bg-[#64748b]'}`}
                style={{ transform: `scaleX(${hud.boostReadyRatio})` }}
              />
            </div>
          </div>
        </div>

        {/* Mobile Touch Controls (shown only on small touch screens) */}
        <div className="flex sm:hidden items-end gap-2 pointer-events-auto">
          <div className="grid grid-cols-3 gap-1 w-[124px]">
            <div />
            <button
              type="button"
              aria-label="Drive Up-Left"
              onTouchStart={() => onVirtualMove(0, -1)}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(0, -1)}
              onMouseUp={() => onVirtualMove(0, 0)}
              className="h-10 bg-[#0e1a2b]/90 border border-[#d9a05b]/45 rounded-md text-xs font-bold text-[#f5efe6]"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              aria-label="Drive Left"
              onTouchStart={() => onVirtualMove(-1, 0)}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(-1, 0)}
              onMouseUp={() => onVirtualMove(0, 0)}
              className="h-10 bg-[#0e1a2b]/90 border border-[#d9a05b]/45 rounded-md text-xs font-bold text-[#f5efe6]"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Drive Down"
              onTouchStart={() => onVirtualMove(0, 1)}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(0, 1)}
              onMouseUp={() => onVirtualMove(0, 0)}
              className="h-10 bg-[#0e1a2b]/90 border border-[#d9a05b]/45 rounded-md text-xs font-bold text-[#f5efe6]"
            >
              ▼
            </button>
            <button
              type="button"
              aria-label="Drive Right"
              onTouchStart={() => onVirtualMove(1, 0)}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(1, 0)}
              onMouseUp={() => onVirtualMove(0, 0)}
              className="h-10 bg-[#0e1a2b]/90 border border-[#d9a05b]/45 rounded-md text-xs font-bold text-[#f5efe6]"
            >
              ▶
            </button>
          </div>
          <button
            type="button"
            aria-label="Salt Burst"
            onClick={onVirtualBoost}
            className="h-12 px-3 bg-[#d94e41] border border-[#fca5a5]/45 rounded-lg text-xs font-bold text-[#fff8f0]"
          >
            Burst
          </button>
        </div>
      </div>
    </div>
  );
}
