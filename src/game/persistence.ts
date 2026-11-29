import { DISTRICTS, INITIAL_UPGRADES } from './constants';
import { generateDistrictMap } from './logic';
import type { PersistentQuestEntry, SaveData, VillagerQuest } from './types';

export const SAVE_STORAGE_KEY = 'pinehearth_plow_save_v1';

export interface MilestoneTemplate {
  id: string;
  villagerName: string;
  villagerRole: string;
  title: string;
  description: string;
  metric: 'tiles' | 'shifts' | 'porches' | 'combo';
  target: number;
  rewardGold: number;
  rewardXp: number;
}

export const MULTI_SHIFT_MILESTONES: MilestoneTemplate[] = [
  {
    id: 'milestone-tiles-120',
    villagerName: 'Mayor Bram',
    villagerRole: 'Village Council',
    title: 'Winter Lifeline',
    description: 'Clear 120 snowed-in road & plaza tiles across any number of shifts.',
    metric: 'tiles',
    target: 120,
    rewardGold: 60,
    rewardXp: 80,
  },
  {
    id: 'milestone-porches-4',
    villagerName: 'Baker Maren',
    villagerRole: 'Hearthstone Guild',
    title: 'Warm Doorsteps',
    description: 'Complete 4 villager porch requests across your plowing shifts.',
    metric: 'porches',
    target: 4,
    rewardGold: 85,
    rewardXp: 110,
  },
  {
    id: 'milestone-combo-5',
    villagerName: 'Mail-Runner Pip',
    villagerRole: 'Alpine Express',
    title: 'Drift Rhythms',
    description: 'Reach a x5 snow-clearing combo multiplier during a shift.',
    metric: 'combo',
    target: 5,
    rewardGold: 70,
    rewardXp: 90,
  },
  {
    id: 'milestone-shifts-3',
    villagerName: 'Lanternkeeper Tobi',
    villagerRole: 'Ridge Watch',
    title: 'Seasoned Snowmarshal',
    description: 'Successfully clear 3 village shifts before daylight fades.',
    metric: 'shifts',
    target: 3,
    rewardGold: 120,
    rewardXp: 160,
  },
];

export function createInitialSaveData(): SaveData {
  const quests: Record<string, PersistentQuestEntry> = {};

  // Pre-seed all villager requests across all districts so players can preview the full Quest Log
  for (let dIdx = 0; dIdx < DISTRICTS.length; dIdx++) {
    const generated = generateDistrictMap(dIdx);
    for (const q of generated.quests) {
      quests[q.id] = {
        id: q.id,
        kind: 'villager',
        districtIndex: q.districtIndex,
        districtName: q.districtName,
        villagerName: q.villagerName,
        villagerRole: q.villagerRole,
        title: q.title,
        description: q.description,
        progress: 0,
        target: q.totalTiles,
        rewardGold: q.rewardGold,
        rewardXp: q.rewardXp,
        completed: false,
        completedShift: null,
      };
    }
  }

  for (const m of MULTI_SHIFT_MILESTONES) {
    quests[m.id] = {
      id: m.id,
      kind: 'milestone',
      districtIndex: -1,
      districtName: 'All Shifts',
      villagerName: m.villagerName,
      villagerRole: m.villagerRole,
      title: m.title,
      description: m.description,
      progress: 0,
      target: m.target,
      rewardGold: m.rewardGold,
      rewardXp: m.rewardXp,
      completed: false,
      completedShift: null,
    };
  }

  return {
    version: 1,
    gold: 0,
    xp: 0,
    unlockedDistrict: 0,
    shiftsPlayed: 0,
    shiftsCleared: 0,
    totalTilesCleared: 0,
    totalPorchesCleared: 0,
    bestComboEver: 1,
    upgrades: { ...INITIAL_UPGRADES },
    quests,
  };
}

export function loadSaveData(): SaveData {
  const base = createInitialSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return base;
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return base;

    const mergedQuests: Record<string, PersistentQuestEntry> = { ...base.quests };
    if (parsed.quests && typeof parsed.quests === 'object') {
      for (const [id, entry] of Object.entries(parsed.quests)) {
        if (mergedQuests[id] && entry && typeof entry === 'object') {
          mergedQuests[id] = {
            ...mergedQuests[id],
            progress: typeof entry.progress === 'number' ? entry.progress : mergedQuests[id].progress,
            completed: Boolean(entry.completed),
            completedShift: typeof entry.completedShift === 'number' ? entry.completedShift : null,
          };
        }
      }
    }

    return {
      version: 1,
      gold: typeof parsed.gold === 'number' ? Math.max(0, parsed.gold) : 0,
      xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0,
      unlockedDistrict:
        typeof parsed.unlockedDistrict === 'number'
          ? Math.max(0, Math.min(DISTRICTS.length - 1, parsed.unlockedDistrict))
          : 0,
      shiftsPlayed: typeof parsed.shiftsPlayed === 'number' ? Math.max(0, parsed.shiftsPlayed) : 0,
      shiftsCleared: typeof parsed.shiftsCleared === 'number' ? Math.max(0, parsed.shiftsCleared) : 0,
      totalTilesCleared:
        typeof parsed.totalTilesCleared === 'number' ? Math.max(0, parsed.totalTilesCleared) : 0,
      totalPorchesCleared:
        typeof parsed.totalPorchesCleared === 'number' ? Math.max(0, parsed.totalPorchesCleared) : 0,
      bestComboEver:
        typeof parsed.bestComboEver === 'number' ? Math.max(1, parsed.bestComboEver) : 1,
      upgrades: {
        blade: parsed.upgrades?.blade ?? INITIAL_UPGRADES.blade,
        engine: parsed.upgrades?.engine ?? INITIAL_UPGRADES.engine,
        heater: parsed.upgrades?.heater ?? INITIAL_UPGRADES.heater,
        spreader: parsed.upgrades?.spreader ?? INITIAL_UPGRADES.spreader,
      },
      quests: mergedQuests,
    };
  } catch {
    return base;
  }
}

export function persistSaveData(save: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function syncPlowProgressToSave(
  save: SaveData,
  params: {
    tilesClearedDelta: number;
    comboMultiplier: number;
    districtQuests: VillagerQuest[];
    newlyCompletedQuests: VillagerQuest[];
    currentShiftNumber: number;
  }
): { save: SaveData; milestoneBonusGold: number; milestoneBonusXp: number; completedMilestones: PersistentQuestEntry[] } {
  const nextQuests: Record<string, PersistentQuestEntry> = { ...save.quests };
  let totalPorchesCleared = save.totalPorchesCleared;

  for (const q of params.districtQuests) {
    const existing = nextQuests[q.id];
    if (!existing) continue;
    const wasCompleted = existing.completed;
    const nowCompleted = wasCompleted || q.completed;
    if (!wasCompleted && q.completed) {
      totalPorchesCleared++;
    }
    nextQuests[q.id] = {
      ...existing,
      progress: nowCompleted ? existing.target : Math.max(existing.progress, q.clearedTiles),
      target: q.totalTiles,
      completed: nowCompleted,
      completedShift: existing.completedShift ?? (q.completed ? params.currentShiftNumber : null),
    };
  }

  const totalTilesCleared = save.totalTilesCleared + Math.max(0, params.tilesClearedDelta);
  const bestComboEver = Math.max(save.bestComboEver, params.comboMultiplier);

  let milestoneBonusGold = 0;
  let milestoneBonusXp = 0;
  const completedMilestones: PersistentQuestEntry[] = [];

  for (const m of MULTI_SHIFT_MILESTONES) {
    const existing = nextQuests[m.id];
    if (!existing) continue;
    let val = existing.progress;
    if (m.metric === 'tiles') val = totalTilesCleared;
    else if (m.metric === 'porches') val = totalPorchesCleared;
    else if (m.metric === 'combo') val = bestComboEver;
    else if (m.metric === 'shifts') val = save.shiftsCleared;

    const clamped = Math.min(m.target, val);
    const newlyDone = !existing.completed && clamped >= m.target;
    if (newlyDone) {
      milestoneBonusGold += m.rewardGold;
      milestoneBonusXp += m.rewardXp;
    }
    const updated: PersistentQuestEntry = {
      ...existing,
      progress: existing.completed ? m.target : clamped,
      completed: existing.completed || clamped >= m.target,
      completedShift: existing.completedShift ?? (newlyDone ? params.currentShiftNumber : null),
    };
    nextQuests[m.id] = updated;
    if (newlyDone) completedMilestones.push(updated);
  }

  return {
    save: {
      ...save,
      totalTilesCleared,
      totalPorchesCleared,
      bestComboEver,
      quests: nextQuests,
    },
    milestoneBonusGold,
    milestoneBonusXp,
    completedMilestones,
  };
}

export function recordShiftCompletionInSave(
  save: SaveData,
  victory: boolean,
  districtIndex: number
): { save: SaveData; milestoneBonusGold: number; milestoneBonusXp: number } {
  const shiftsPlayed = save.shiftsPlayed + 1;
  const shiftsCleared = victory ? save.shiftsCleared + 1 : save.shiftsCleared;
  const unlockedDistrict = victory
    ? Math.min(DISTRICTS.length - 1, Math.max(save.unlockedDistrict, districtIndex + 1))
    : save.unlockedDistrict;

  const nextQuests = { ...save.quests };
  let milestoneBonusGold = 0;
  let milestoneBonusXp = 0;

  for (const m of MULTI_SHIFT_MILESTONES) {
    if (m.metric !== 'shifts') continue;
    const existing = nextQuests[m.id];
    if (!existing) continue;
    const clamped = Math.min(m.target, shiftsCleared);
    const newlyDone = !existing.completed && clamped >= m.target;
    if (newlyDone) {
      milestoneBonusGold += m.rewardGold;
      milestoneBonusXp += m.rewardXp;
    }
    nextQuests[m.id] = {
      ...existing,
      progress: existing.completed ? m.target : clamped,
      completed: existing.completed || clamped >= m.target,
      completedShift: existing.completedShift ?? (newlyDone ? shiftsPlayed : null),
    };
  }

  return {
    save: {
      ...save,
      gold: save.gold + milestoneBonusGold,
      xp: save.xp + milestoneBonusXp,
      shiftsPlayed,
      shiftsCleared,
      unlockedDistrict,
      quests: nextQuests,
    },
    milestoneBonusGold,
    milestoneBonusXp,
  };
}
