import { useState } from 'react';
import type { PersistentQuestEntry, SaveData } from '../game/types';

interface QuestLogModalProps {
  saveData: SaveData;
  onClose: () => void;
}

type QuestFilter = 'all' | 'active' | 'completed';

export function QuestLogModal({ saveData, onClose }: QuestLogModalProps) {
  const [filter, setFilter] = useState<QuestFilter>('all');

  const allEntries = Object.values(saveData.quests);
  const completedCount = allEntries.filter((q) => q.completed).length;

  const filtered = allEntries
    .filter((q) => {
      if (filter === 'active') return !q.completed;
      if (filter === 'completed') return q.completed;
      return true;
    })
    .sort((a, b) => {
      // Incomplete active quests first, then completed; milestones grouped neatly
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.kind !== b.kind) return a.kind === 'milestone' ? -1 : 1;
      return a.districtIndex - b.districtIndex;
    });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060c16]/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="questlog-title"
        className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-[#111e32] border border-[#d9a05b]/55 rounded-xl p-5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 id="questlog-title" className="font-display text-2xl font-bold text-[#f5efe6]">
              Village Quest Log
            </h2>
            <p className="text-xs sm:text-sm text-[#cbd5e1]">
              <span>Shifts Cleared: {saveData.shiftsCleared}</span>
              <span className="mx-1.5 text-[#64748b]" aria-hidden="true">·</span>
              <span>Tiles Plowed: {saveData.totalTilesCleared}</span>
              <span className="mx-1.5 text-[#64748b]" aria-hidden="true">·</span>
              <span className="text-[#fbbf24] font-medium">
                {completedCount}/{allEntries.length} Completed
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quest Log"
            className="px-3.5 py-2 text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#f5efe6] rounded-lg border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
          >
            Close [Esc]
          </button>
        </div>

        {/* Filter Segmented Tabs */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#0b1423] border border-white/10 rounded-lg">
            {(['all', 'active', 'completed'] as QuestFilter[]).map((tab) => {
              const count =
                tab === 'all'
                  ? allEntries.length
                  : tab === 'active'
                    ? allEntries.length - completedCount
                    : completedCount;
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#d94e41] text-[#fff8f0]'
                      : 'text-[#94a3b8] hover:text-[#f5efe6]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'active' ? 'Active' : 'Completed'} ({count})
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-[#94a3b8] hidden sm:inline">
            Progress saves automatically across shifts
          </span>
        </div>

        {/* Scrollable Quest List */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#94a3b8] bg-[#0b1423] border border-white/10 rounded-lg">
              {filter === 'completed'
                ? 'No quests completed yet—clear villager porches and milestones to earn rewards.'
                : 'Every villager request and milestone in Pinehearth is complete!'}
            </div>
          ) : (
            filtered.map((q: PersistentQuestEntry) => {
              const ratio = q.target > 0 ? Math.min(1, q.progress / q.target) : 1;
              return (
                <div
                  key={q.id}
                  className={`rounded-lg p-3.5 border ${
                    q.completed
                      ? 'bg-[#0b1824] border-[#34d399]/35'
                      : 'bg-[#0b1423] border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[#cbd5e1]">
                        <span className="font-semibold text-[#fbbf24]">{q.villagerName}</span>
                        <span className="mx-1.5 text-[#64748b]" aria-hidden="true">·</span>
                        <span>{q.villagerRole}</span>
                        <span className="mx-1.5 text-[#64748b]" aria-hidden="true">·</span>
                        <span>{q.kind === 'milestone' ? 'Multi-Shift Goal' : q.districtName}</span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-bold text-[#f5efe6]">{q.title}</h3>
                    </div>

                    <div className="text-right font-mono-tabular text-xs">
                      <div className={q.completed ? 'text-[#34d399] font-semibold' : 'text-[#38bdf8] font-semibold'}>
                        {q.completed
                          ? q.completedShift
                            ? `Done · Shift #${q.completedShift}`
                            : 'Completed'
                          : `Active · ${q.progress}/${q.target}`}
                      </div>
                      <div className="text-[11px] text-[#fbbf24] mt-0.5">
                        +{q.rewardGold}g · +{q.rewardXp} XP
                      </div>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs text-[#94a3b8] leading-relaxed">{q.description}</p>

                  <div className="mt-2.5 h-1.5 w-full bg-[#1e293b] rounded-full overflow-hidden">
                    <div
                      className={`h-full origin-left ${q.completed ? 'bg-[#34d399]' : 'bg-[#fbbf24]'}`}
                      style={{ transform: `scaleX(${ratio})` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
