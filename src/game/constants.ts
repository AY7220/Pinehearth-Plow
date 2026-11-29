import type { DistrictConfig, UpgradeDefinition, UpgradeKey, UpgradeLevels } from './types';

export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;

export const INITIAL_UPGRADES: UpgradeLevels = {
  blade: 1,
  engine: 1,
  heater: 1,
  spreader: 1,
};

export const UPGRADE_DEFINITIONS: Record<UpgradeKey, UpgradeDefinition> = {
  blade: {
    key: 'blade',
    name: 'Timber-Steel V-Blade',
    role: 'Widens clearing swath & slices deep snowbanks',
    maxLevel: 5,
    baseCost: 45,
    costMultiplier: 1.75,
    statLabel: (lvl) => `${(0.85 + (lvl - 1) * 0.35).toFixed(2)}t swath · Pwr ${lvl}`,
  },
  engine: {
    key: 'engine',
    name: 'Hearthstone Turbo Engine',
    role: 'Boosts top speed & heavy drift torque',
    maxLevel: 5,
    baseCost: 50,
    costMultiplier: 1.75,
    statLabel: (lvl) => `${(4.2 + (lvl - 1) * 0.65).toFixed(1)} m/s`,
  },
  heater: {
    key: 'heater',
    name: 'Copper Combo Hearth',
    role: 'Extends combo fuse timer & gold multiplier yield',
    maxLevel: 5,
    baseCost: 40,
    costMultiplier: 1.7,
    statLabel: (lvl) => `${(3.2 + (lvl - 1) * 0.65).toFixed(1)}s fuse · +${(lvl - 1) * 20}% gold`,
  },
  spreader: {
    key: 'spreader',
    name: 'Ember-Salt Burst',
    role: 'Enlarges [Space] Salt Burst radius & speeds recharge',
    maxLevel: 5,
    baseCost: 55,
    costMultiplier: 1.8,
    statLabel: (lvl) => `${(2.0 + (lvl - 1) * 0.45).toFixed(1)}t blast · ${(5.0 - (lvl - 1) * 0.55).toFixed(1)}s CD`,
  },
};

export const UPGRADE_ORDER: UpgradeKey[] = ['blade', 'engine', 'heater', 'spreader'];

export const RANKS = [
  { title: 'Apprentice Shoveler', xpRequired: 0 },
  { title: 'Lane Sweeper', xpRequired: 120 },
  { title: 'Hearth Warden', xpRequired: 320 },
  { title: 'Frostbreaker', xpRequired: 650 },
  { title: 'Aurora Pathfinder', xpRequired: 1150 },
  { title: 'Grand Snowmarshal', xpRequired: 1850 },
];

export const DISTRICTS: DistrictConfig[] = [
  {
    id: 0,
    name: 'Maple Lane',
    subtitle: 'First Frost Morning',
    timeOfDay: 'morning',
    gridSize: 20,
    targetClearPercent: 85,
    shiftDurationSeconds: 135,
    deepSnowRatio: 0.14,
    iceRatio: 0.05,
    crystalCount: 8,
    cocoaCount: 3,
    skyTop: '#162840',
    skyBottom: '#2b4768',
    ambientLight: 0.92,
    lanternGlow: 0.45,
  },
  {
    id: 1,
    name: 'Lantern Square',
    subtitle: 'Twilight Cobblestones',
    timeOfDay: 'dusk',
    gridSize: 22,
    targetClearPercent: 85,
    shiftDurationSeconds: 145,
    deepSnowRatio: 0.28,
    iceRatio: 0.12,
    crystalCount: 11,
    cocoaCount: 4,
    skyTop: '#0f1c30',
    skyBottom: '#213654',
    ambientLight: 0.78,
    lanternGlow: 0.85,
  },
  {
    id: 2,
    name: 'Summit Ridge',
    subtitle: 'Aurora Nightfall',
    timeOfDay: 'aurora',
    gridSize: 24,
    targetClearPercent: 85,
    shiftDurationSeconds: 155,
    deepSnowRatio: 0.4,
    iceRatio: 0.16,
    crystalCount: 14,
    cocoaCount: 4,
    skyTop: '#091322',
    skyBottom: '#172c47',
    ambientLight: 0.68,
    lanternGlow: 1.0,
  },
];

export const COMBO_THRESHOLDS = [
  { count: 0, multiplier: 1 },
  { count: 4, multiplier: 2 },
  { count: 10, multiplier: 3 },
  { count: 18, multiplier: 4 },
  { count: 28, multiplier: 5 },
  { count: 42, multiplier: 6 },
  { count: 60, multiplier: 8 },
];
