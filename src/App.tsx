import { useCallback, useEffect, useRef, useState } from 'react';
import { synth } from './audio/synth';
import { GameCanvas, type GameControllerHandle } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { GameModal } from './components/GameModal';
import { QuestLogModal } from './components/QuestLogModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';
import { DISTRICTS, INITIAL_UPGRADES } from './game/constants';
import { getRankForXp, purchaseUpgrade } from './game/logic';
import {
  loadSaveData,
  persistSaveData,
  recordShiftCompletionInSave,
  syncPlowProgressToSave,
} from './game/persistence';
import type {
  GameState,
  HudSnapshot,
  RunSummary,
  SaveData,
  UpgradeKey,
  VillagerQuest,
} from './game/types';

function createInitialHud(save: SaveData, districtIndex: number): HudSnapshot {
  const cfg = DISTRICTS[districtIndex];
  const rank = getRankForXp(save.xp);
  return {
    districtIndex,
    districtName: cfg.name,
    districtSubtitle: cfg.subtitle,
    gold: save.gold,
    xp: save.xp,
    rankIndex: rank.rankIndex,
    rankTitle: rank.title,
    xpIntoRank: rank.xpIntoRank,
    xpForNextRank: rank.xpForNextRank,
    clearedCount: 0,
    totalTargetCount: 100,
    clearPercent: 0,
    targetPercent: cfg.targetClearPercent,
    timeRemaining: cfg.shiftDurationSeconds,
    comboCount: 0,
    comboMultiplier: 1,
    comboRatio: 0,
    bestCombo: 0,
    boostReadyRatio: 1,
    boostActive: false,
    activeQuest: null,
    completedQuests: 0,
    totalQuests: 4,
    upgrades: save.upgrades,
    shiftGoldEarned: 0,
    shiftElapsed: 0,
  };
}

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());

  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });

  const [selectedDistrict, setSelectedDistrict] = useState(0);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [questLogOpen, setQuestLogOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(saveData, 0));
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const controllerRef = useRef<GameControllerHandle | null>(null);

  useEffect(() => {
    document.body.dataset.state = gameState === 'victory' ? 'gameover' : gameState;
  }, [gameState]);

  useEffect(() => {
    persistSaveData(saveData);
  }, [saveData]);

  const startShift = useCallback((districtIdx: number) => {
    setSelectedDistrict(districtIdx);
    setRunSummary(null);
    setWorkshopOpen(false);
    setQuestLogOpen(false);
    setGameState('playing');
    controllerRef.current?.startDistrict(districtIdx);
  }, []);

  const handleStartFromTitle = useCallback(() => {
    startShift(selectedDistrict);
  }, [selectedDistrict, startShift]);

  const handleEarnRewards = useCallback((deltaGold: number, deltaXp: number) => {
    if (deltaGold <= 0 && deltaXp <= 0) return;
    setSaveData((prev) => ({
      ...prev,
      gold: prev.gold + deltaGold,
      xp: prev.xp + deltaXp,
    }));
  }, []);

  const handlePlowProgress = useCallback(
    (
      tilesClearedDelta: number,
      comboMultiplier: number,
      districtQuests: VillagerQuest[],
      newlyCompletedQuests: VillagerQuest[]
    ) => {
      setSaveData((prev) => {
        const res = syncPlowProgressToSave(prev, {
          tilesClearedDelta,
          comboMultiplier,
          districtQuests,
          newlyCompletedQuests,
          currentShiftNumber: prev.shiftsPlayed + 1,
        });
        if (res.milestoneBonusGold > 0 || res.milestoneBonusXp > 0) {
          synth.playQuestComplete();
          return {
            ...res.save,
            gold: res.save.gold + res.milestoneBonusGold,
            xp: res.save.xp + res.milestoneBonusXp,
          };
        }
        return res.save;
      });
    },
    []
  );

  const handleOutcome = useCallback((victory: boolean, summary: RunSummary) => {
    setRunSummary(summary);
    setSaveData((prev) => {
      const res = recordShiftCompletionInSave(prev, victory, summary.districtIndex);
      return res.save;
    });
    setGameState(victory ? 'victory' : 'gameover');
  }, []);

  const handleTogglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'playing') return 'paused';
      if (prev === 'paused') return 'playing';
      return prev;
    });
  }, []);

  const handleToggleWorkshop = useCallback(() => {
    setQuestLogOpen(false);
    setWorkshopOpen((prev) => !prev);
  }, []);

  const handleToggleQuestLog = useCallback(() => {
    setWorkshopOpen(false);
    setQuestLogOpen((prev) => !prev);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = synth.toggleMute();
    setMuted(next);
  }, []);

  const handleBuyUpgrade = useCallback(
    (key: UpgradeKey) => {
      setSaveData((prev) => {
        const result = purchaseUpgrade(prev.upgrades, prev.gold, key);
        if (!result.success) return prev;
        synth.playUpgrade();
        return {
          ...prev,
          upgrades: result.upgrades,
          gold: result.gold,
        };
      });
    },
    []
  );

  const handleSelectDistrict = useCallback((index: number) => {
    setSelectedDistrict(index);
    controllerRef.current?.startDistrict(index);
  }, []);

  const handleVirtualMove = useCallback((dx: number, dy: number) => {
    controllerRef.current?.setVirtualMove(dx, dy);
  }, []);

  const handleVirtualBoost = useCallback(() => {
    controllerRef.current?.triggerSaltBurst();
  }, []);

  const rankTitle = getRankForXp(saveData.xp).title;

  return (
    <main className="relative w-full h-full overflow-hidden">
      <GameCanvas
        gameState={gameState}
        workshopOpen={workshopOpen}
        questLogOpen={questLogOpen}
        districtIndex={selectedDistrict}
        upgrades={saveData.upgrades ?? INITIAL_UPGRADES}
        gold={saveData.gold}
        xp={saveData.xp}
        controllerRef={controllerRef}
        onHudUpdate={setHud}
        onEarnRewards={handleEarnRewards}
        onPlowProgress={handlePlowProgress}
        onOutcome={handleOutcome}
        onStartFromTitle={handleStartFromTitle}
        onTogglePause={handleTogglePause}
        onToggleWorkshop={handleToggleWorkshop}
        onToggleQuestLog={handleToggleQuestLog}
        onToggleMute={handleToggleMute}
      />

      {gameState === 'title' && !questLogOpen && (
        <TitleScreen
          districts={DISTRICTS}
          selectedDistrict={selectedDistrict}
          unlockedDistrict={saveData.unlockedDistrict}
          gold={saveData.gold}
          rankTitle={rankTitle}
          onSelectDistrict={handleSelectDistrict}
          onOpenQuestLog={() => setQuestLogOpen(true)}
          onStart={handleStartFromTitle}
        />
      )}

      {(gameState === 'playing' || gameState === 'paused') && (
        <GameHud
          hud={{ ...hud, gold: saveData.gold }}
          muted={muted}
          onOpenQuestLog={() => {
            setWorkshopOpen(false);
            setQuestLogOpen(true);
          }}
          onOpenUpgrades={() => {
            setQuestLogOpen(false);
            setWorkshopOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onVirtualMove={handleVirtualMove}
          onVirtualBoost={handleVirtualBoost}
        />
      )}

      {(gameState === 'paused' || gameState === 'victory' || gameState === 'gameover') &&
        !workshopOpen &&
        !questLogOpen && (
          <GameModal
            mode={gameState}
            summary={runSummary}
            onResume={() => setGameState('playing')}
            onRestart={() => startShift(selectedDistrict)}
            onNextDistrict={() =>
              startShift(Math.min(DISTRICTS.length - 1, selectedDistrict + 1))
            }
            onOpenUpgrades={() => {
              setQuestLogOpen(false);
              setWorkshopOpen(true);
            }}
            onOpenQuestLog={() => {
              setWorkshopOpen(false);
              setQuestLogOpen(true);
            }}
            onBackToTitle={() => {
              setWorkshopOpen(false);
              setQuestLogOpen(false);
              setRunSummary(null);
              setGameState('title');
              controllerRef.current?.startDistrict(selectedDistrict);
            }}
          />
        )}

      {workshopOpen && (
        <UpgradeModal
          gold={saveData.gold}
          upgrades={saveData.upgrades}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={() => setWorkshopOpen(false)}
        />
      )}

      {questLogOpen && (
        <QuestLogModal
          saveData={saveData}
          onClose={() => setQuestLogOpen(false)}
        />
      )}
    </main>
  );
}
