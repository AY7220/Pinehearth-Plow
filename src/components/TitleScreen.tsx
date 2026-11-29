import type { DistrictConfig } from '../game/types';

interface TitleScreenProps {
  districts: DistrictConfig[];
  selectedDistrict: number;
  unlockedDistrict: number;
  gold: number;
  rankTitle: string;
  onSelectDistrict: (index: number) => void;
  onOpenQuestLog: () => void;
  onStart: () => void;
}

export function TitleScreen({
  districts,
  selectedDistrict,
  unlockedDistrict,
  gold,
  rankTitle,
  onSelectDistrict,
  onOpenQuestLog,
  onStart,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Upper calm negative-space lockup */}
      <div className="flex flex-col items-start max-w-xl pt-2 md:pt-6 pointer-events-auto">
        <svg
          viewBox="0 0 420 128"
          className="w-[300px] sm:w-[400px] h-auto drop-shadow-[0_6px_18px_rgba(8,14,26,0.85)]"
          aria-label="Pinehearth Plow"
          role="img"
        >
          {/* Alpine crest emblem */}
          <g transform="translate(8, 14)">
            <path
              d="M46 6 L84 70 L8 70 Z"
              fill="#1b314d"
              stroke="#d9a05b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M46 6 L61 32 L51 28 L46 35 L41 28 L31 32 Z"
              fill="#e8f1f8"
            />
            {/* Stylized V-Blade */}
            <path
              d="M16 74 L46 62 L76 74 L70 84 L46 75 L22 84 Z"
              fill="#d94e41"
              stroke="#f5efe6"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="46" cy="48" r="5" fill="#fbbf24" />
          </g>

          {/* Display title lettering */}
          <text
            x="108"
            y="62"
            fill="#f5efe6"
            fontFamily="Fraunces, Georgia, serif"
            fontSize="40"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            Pinehearth
          </text>
          <text
            x="110"
            y="100"
            fill="#fbbf24"
            fontFamily="Fraunces, Georgia, serif"
            fontSize="31"
            fontWeight="600"
            letterSpacing="1"
          >
            Plow
          </text>
        </svg>

        <p className="mt-2 text-sm sm:text-base text-[#dbe7f4] max-w-md leading-relaxed hud-text-stroke">
          Clear snowed-in alpine lanes, chain combo drifts, and keep village hearths glowing before dusk.
        </p>

        {/* District selector */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5 bg-[#0e1929]/90 border border-[#d9a05b]/35 rounded-lg p-1">
          {districts.map((d, idx) => {
            const locked = idx > unlockedDistrict;
            const active = idx === selectedDistrict;
            return (
              <button
                key={d.id}
                type="button"
                disabled={locked}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectDistrict(idx);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#d94e41] text-[#fff8f0]'
                    : locked
                      ? 'text-[#64748b] cursor-not-allowed'
                      : 'text-[#cbd5e1] hover:text-white hover:bg-white/5'
                }`}
              >
                {locked ? `${d.name} (Locked)` : d.name}
              </button>
            );
          })}
        </div>

        {/* Primary Start CTA + Quest Log */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3.5 text-base font-semibold tracking-wide bg-[#d94e41] hover:bg-[#c54135] active:scale-[0.98] text-[#fff8f0] rounded-lg border border-[#fca5a5]/40 shadow-[0_8px_24px_rgba(10,16,28,0.55)] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbbf24]"
          >
            Start Shift
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenQuestLog();
            }}
            className="px-4 py-3.5 text-sm font-semibold bg-[#0e1929]/90 hover:bg-[#192b45] text-[#e2e8f0] rounded-lg border border-[#d9a05b]/45 shadow-[0_6px_18px_rgba(10,16,28,0.45)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Quest Log
          </button>

          {gold > 0 && (
            <div className="text-xs text-[#e2e8f0] hud-text-stroke font-mono-tabular">
              <span>{rankTitle}</span>
              <span className="mx-1.5 text-[#94a3b8]">·</span>
              <span className="text-[#fbbf24] font-bold">{gold}g</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom single-line flat control hint */}
      <div className="flex justify-center pb-1">
        <p className="text-xs sm:text-sm text-[#cbd5e1] tracking-wide hud-text-stroke text-center">
          WASD / Arrows Drive · Space Salt Burst · Q Quests · U Upgrades · M Mute · Esc Pause
        </p>
      </div>
    </div>
  );
}
