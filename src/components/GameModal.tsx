import type { RunSummary } from '../game/types';

interface GameModalProps {
  mode: 'paused' | 'victory' | 'gameover';
  summary: RunSummary | null;
  onResume: () => void;
  onRestart: () => void;
  onNextDistrict: () => void;
  onOpenUpgrades: () => void;
  onOpenQuestLog: () => void;
  onBackToTitle: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function GameModal({
  mode,
  summary,
  onResume,
  onRestart,
  onNextDistrict,
  onOpenUpgrades,
  onOpenQuestLog,
  onBackToTitle,
}: GameModalProps) {
  if (mode === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060c16]/75">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="w-full max-w-sm bg-[#111e32] border border-[#d9a05b]/55 rounded-xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)] text-center"
        >
          <h2 id="pause-title" className="font-display text-2xl font-bold text-[#f5efe6]">
            Shift Paused
          </h2>
          <p className="mt-1 text-sm text-[#cbd5e1]">
            Take a breather by the hearth.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#d94e41] hover:bg-[#c54135] text-[#fff8f0] rounded-lg cursor-pointer"
            >
              Resume Shift
            </button>
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#fbbf24] rounded-lg border border-[#d9a05b]/35 cursor-pointer"
            >
              Hearthstone Garage
            </button>
            <button
              type="button"
              onClick={onOpenQuestLog}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#38bdf8] rounded-lg border border-[#38bdf8]/30 cursor-pointer"
            >
              Village Quest Log
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#f5efe6] rounded-lg cursor-pointer"
            >
              Restart Shift
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full py-2 px-4 text-xs font-medium text-[#94a3b8] hover:text-[#f5efe6] cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = mode === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060c16]/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="outcome-title"
        className="w-full max-w-md bg-[#111e32] border border-[#d9a05b]/55 rounded-xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
      >
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#fbbf24]">
            {summary?.districtName ?? 'Pinehearth'} · {summary?.rankTitle ?? 'Shoveler'}
          </div>
          <h2 id="outcome-title" className="mt-1 font-display text-3xl font-bold text-[#f5efe6]">
            {isVictory ? 'District Cleared!' : 'Daylight Faded'}
          </h2>
          <p className="mt-1.5 text-sm text-[#cbd5e1]">
            {isVictory
              ? 'Warm lanterns glow across freshly plowed lanes.'
              : 'Your shift gold and upgrades are saved—head back out!'}
          </p>
        </div>

        {summary && (
          <div className="mt-5 grid grid-cols-3 gap-2.5 bg-[#0b1423] border border-white/10 rounded-lg p-3.5 text-center">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">
                {isVictory ? 'Clear Time' : 'Cleared'}
              </div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#e0f2fe]">
                {isVictory ? formatClock(summary.timeElapsed) : `${Math.round(summary.clearPercent)}%`}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Best Combo</div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#38bdf8]">
                x{summary.bestMultiplier}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Gold Earned</div>
              <div className="mt-0.5 font-mono-tabular text-lg font-bold text-[#fbbf24]">
                +{Math.round(summary.goldEarned)}g
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          {isVictory && summary?.hasNextDistrict ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextDistrict}
              className="w-full py-3 px-4 text-sm font-semibold bg-[#d94e41] hover:bg-[#c54135] text-[#fff8f0] rounded-lg cursor-pointer"
            >
              Next District
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 px-4 text-sm font-semibold bg-[#d94e41] hover:bg-[#c54135] text-[#fff8f0] rounded-lg cursor-pointer"
            >
              {isVictory ? 'Play Again' : 'Try Again'}
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="py-2.5 px-2 text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#fbbf24] rounded-lg border border-[#d9a05b]/35 cursor-pointer"
            >
              Garage
            </button>
            <button
              type="button"
              onClick={onOpenQuestLog}
              className="py-2.5 px-2 text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#38bdf8] rounded-lg border border-[#38bdf8]/30 cursor-pointer"
            >
              Quest Log
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="py-2.5 px-2 text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#e2e8f0] rounded-lg cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
