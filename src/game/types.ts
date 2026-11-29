export type GameState = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type TileGround = 'road' | 'porch' | 'plaza' | 'meadow';

export type PropType = 'none' | 'cabin' | 'pine' | 'lantern' | 'snowman' | 'well';

export type PickupType = 'none' | 'crystal' | 'cocoa';

export type UpgradeKey = 'blade' | 'engine' | 'heater' | 'spreader';

export interface UpgradeLevels {
  blade: number;
  engine: number;
  heater: number;
  spreader: number;
}

export interface UpgradeDefinition {
  key: UpgradeKey;
  name: string;
  role: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  statLabel: (level: number) => string;
}

export interface TileData {
  gx: number;
  gy: number;
  ground: TileGround;
  prop: PropType;
  solid: boolean;
  snowDepth: number; // 0 (cleared) .. 3 (deep bank)
  maxSnowDepth: number;
  isIcy: boolean;
  pickup: PickupType;
  questId: string | null;
  cabinVariant: number;
  clearedFlash: number; // 0..1 visual flash timer
  tireTrack: number; // 0..1 subtle tire track opacity
}

export interface VillagerQuest {
  id: string;
  districtIndex: number;
  districtName: string;
  villagerName: string;
  villagerRole: string;
  title: string;
  description: string;
  gx: number;
  gy: number;
  totalTiles: number;
  clearedTiles: number;
  rewardGold: number;
  rewardXp: number;
  completed: boolean;
}

export interface PersistentQuestEntry {
  id: string;
  kind: 'villager' | 'milestone';
  districtIndex: number;
  districtName: string;
  villagerName: string;
  villagerRole: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardXp: number;
  completed: boolean;
  completedShift: number | null;
}

export interface SaveData {
  version: number;
  gold: number;
  xp: number;
  unlockedDistrict: number;
  shiftsPlayed: number;
  shiftsCleared: number;
  totalTilesCleared: number;
  totalPorchesCleared: number;
  bestComboEver: number;
  upgrades: UpgradeLevels;
  quests: Record<string, PersistentQuestEntry>;
}

export interface DistrictConfig {
  id: number;
  name: string;
  subtitle: string;
  timeOfDay: 'morning' | 'dusk' | 'aurora';
  gridSize: number;
  targetClearPercent: number;
  shiftDurationSeconds: number;
  deepSnowRatio: number;
  iceRatio: number;
  crystalCount: number;
  cocoaCount: number;
  skyTop: string;
  skyBottom: string;
  ambientLight: number;
  lanternGlow: number;
}

export interface PlayerStats {
  plowRadius: number;
  bladePower: number;
  maxSpeed: number;
  accel: number;
  comboDuration: number;
  coinBonusMult: number;
  saltCooldown: number;
  saltRadius: number;
}

export interface PlayerEntity {
  x: number; // grid coords (float)
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians in grid space
  squashX: number;
  squashY: number;
  hitFlash: number;
  boostTimer: number;
  boostCooldown: number;
  distMoved: number;
  beaconPhase: number;
}

export interface ComboState {
  count: number;
  multiplier: number;
  timer: number;
  maxTimer: number;
  bestCombo: number;
  bestMultiplier: number;
}

export interface HudSnapshot {
  districtIndex: number;
  districtName: string;
  districtSubtitle: string;
  gold: number;
  xp: number;
  rankIndex: number;
  rankTitle: string;
  xpIntoRank: number;
  xpForNextRank: number;
  clearedCount: number;
  totalTargetCount: number;
  clearPercent: number;
  targetPercent: number;
  timeRemaining: number;
  comboCount: number;
  comboMultiplier: number;
  comboRatio: number;
  bestCombo: number;
  boostReadyRatio: number;
  boostActive: boolean;
  activeQuest: VillagerQuest | null;
  completedQuests: number;
  totalQuests: number;
  upgrades: UpgradeLevels;
  shiftGoldEarned: number;
  shiftElapsed: number;
}

export interface RunSummary {
  victory: boolean;
  districtName: string;
  districtIndex: number;
  clearPercent: number;
  timeElapsed: number;
  timeRemaining: number;
  goldEarned: number;
  bestCombo: number;
  bestMultiplier: number;
  questsCompleted: number;
  totalQuests: number;
  rankTitle: string;
  hasNextDistrict: boolean;
}
