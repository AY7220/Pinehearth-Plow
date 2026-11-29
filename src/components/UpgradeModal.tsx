import { UPGRADE_DEFINITIONS, UPGRADE_ORDER } from '../game/constants';
import { getUpgradeCost } from '../game/logic';
import type { UpgradeKey, UpgradeLevels } from '../game/types';

interface UpgradeModalProps {
  gold: number;
  upgrades: UpgradeLevels;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onClose: () => void;
}

export function UpgradeModal({ gold, upgrades, onBuyUpgrade, onClose }: UpgradeModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060c16]/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="workshop-title"
        className="w-full max-w-2xl bg-[#111e32] border border-[#d9a05b]/55 rounded-xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 id="workshop-title" className="font-display text-2xl font-bold text-[#f5efe6]">
              Hearthstone Garage
            </h2>
            <p className="text-xs sm:text-sm text-[#cbd5e1]">
              Equip Frosty Mk.I for deeper drifts and bigger combo multipliers.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Available</div>
              <div className="font-mono-tabular text-xl font-bold text-[#fbbf24]">
                {Math.round(gold)}g
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Workshop"
              className="px-3.5 py-2 text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#f5efe6] rounded-lg border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
            >
              Close [Esc]
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {UPGRADE_ORDER.map((key) => {
            const def = UPGRADE_DEFINITIONS[key];
            const level = upgrades[key];
            const isMax = level >= def.maxLevel;
            const cost = getUpgradeCost(key, level);
            const canAfford = !isMax && gold >= cost;

            return (
              <div
                key={key}
                className="bg-[#0b1423] border border-white/10 rounded-lg p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#f5efe6]">{def.name}</h3>
                    <span className="font-mono-tabular text-xs font-semibold text-[#38bdf8] whitespace-nowrap">
                      Lv {level}/{def.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94a3b8] leading-snug">{def.role}</p>

                  {/* Socket Level Pips */}
                  <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2 flex-1 rounded-sm ${
                          i < level ? 'bg-[#fbbf24]' : 'bg-[#1e293b]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="font-mono-tabular text-[11px] text-[#cbd5e1]">
                    {def.statLabel(level)}
                  </span>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(key)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isMax
                        ? 'bg-[#1e293b] text-[#64748b] cursor-default'
                        : canAfford
                          ? 'bg-[#d94e41] hover:bg-[#c54135] text-[#fff8f0] cursor-pointer'
                          : 'bg-[#1e293b] text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Maxed' : `Upgrade · ${cost}g`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
