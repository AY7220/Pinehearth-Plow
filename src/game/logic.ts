import {
  COMBO_THRESHOLDS,
  DISTRICTS,
  RANKS,
  TILE_HEIGHT,
  TILE_WIDTH,
  UPGRADE_DEFINITIONS,
} from './constants';
import type {
  ComboState,
  DistrictConfig,
  PlayerStats,
  TileData,
  UpgradeKey,
  UpgradeLevels,
  VillagerQuest,
} from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Converts grid coordinates (gx, gy) to isometric screen space relative to map origin.
 */
export function isoToScreen(gx: number, gy: number): { sx: number; sy: number } {
  return {
    sx: (gx - gy) * (TILE_WIDTH * 0.5),
    sy: (gx + gy) * (TILE_HEIGHT * 0.5),
  };
}

/**
 * Converts isometric screen coordinates relative to map origin back into grid coordinates.
 */
export function screenToIso(sx: number, sy: number): { gx: number; gy: number } {
  const halfW = TILE_WIDTH * 0.5;
  const halfH = TILE_HEIGHT * 0.5;
  return {
    gx: (sx / halfW + sy / halfH) * 0.5,
    gy: (sy / halfH - sx / halfW) * 0.5,
  };
}

/**
 * Deterministic pseudo-random generator (Mulberry32) so districts stay reproducible & testable.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getPlayerStats(upgrades: UpgradeLevels): PlayerStats {
  const blade = clamp(upgrades.blade, 1, 5);
  const engine = clamp(upgrades.engine, 1, 5);
  const heater = clamp(upgrades.heater, 1, 5);
  const spreader = clamp(upgrades.spreader, 1, 5);

  return {
    plowRadius: 0.85 + (blade - 1) * 0.35,
    bladePower: blade,
    maxSpeed: 4.2 + (engine - 1) * 0.65,
    accel: 16 + (engine - 1) * 3.5,
    comboDuration: 3.2 + (heater - 1) * 0.65,
    coinBonusMult: 1 + (heater - 1) * 0.2,
    saltCooldown: 5.0 - (spreader - 1) * 0.55,
    saltRadius: 2.0 + (spreader - 1) * 0.45,
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const def = UPGRADE_DEFINITIONS[key];
  if (currentLevel >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentLevel - 1));
}

export function purchaseUpgrade(
  upgrades: UpgradeLevels,
  gold: number,
  key: UpgradeKey
): { success: boolean; upgrades: UpgradeLevels; gold: number; cost: number } {
  const def = UPGRADE_DEFINITIONS[key];
  const currentLevel = upgrades[key];
  if (currentLevel >= def.maxLevel) {
    return { success: false, upgrades, gold, cost: Infinity };
  }
  const cost = getUpgradeCost(key, currentLevel);
  if (gold < cost) {
    return { success: false, upgrades, gold, cost };
  }
  return {
    success: true,
    upgrades: {
      ...upgrades,
      [key]: currentLevel + 1,
    },
    gold: gold - cost,
    cost,
  };
}

export function getRankForXp(xp: number): {
  rankIndex: number;
  title: string;
  xpIntoRank: number;
  xpForNextRank: number;
} {
  let rankIndex = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].xpRequired) {
      rankIndex = i;
    }
  }
  const current = RANKS[rankIndex];
  const next = RANKS[rankIndex + 1];
  if (!next) {
    return {
      rankIndex,
      title: current.title,
      xpIntoRank: 1,
      xpForNextRank: 1,
    };
  }
  return {
    rankIndex,
    title: current.title,
    xpIntoRank: xp - current.xpRequired,
    xpForNextRank: next.xpRequired - current.xpRequired,
  };
}

export function getComboMultiplier(count: number): number {
  let mult = 1;
  for (const tier of COMBO_THRESHOLDS) {
    if (count >= tier.count) {
      mult = tier.multiplier;
    }
  }
  return mult;
}

export function advanceCombo(
  combo: ComboState,
  gainedSteps: number,
  comboDuration: number
): ComboState {
  if (gainedSteps <= 0) return combo;
  const count = combo.count + gainedSteps;
  const multiplier = getComboMultiplier(count);
  return {
    count,
    multiplier,
    timer: comboDuration,
    maxTimer: comboDuration,
    bestCombo: Math.max(combo.bestCombo, count),
    bestMultiplier: Math.max(combo.bestMultiplier, multiplier),
  };
}

export function tickComboTimer(combo: ComboState, dt: number): ComboState {
  if (combo.count <= 0) return combo;
  const nextTimer = combo.timer - dt;
  if (nextTimer <= 0) {
    return {
      ...combo,
      count: 0,
      multiplier: 1,
      timer: 0,
    };
  }
  return {
    ...combo,
    timer: nextTimer,
  };
}

export interface GeneratedDistrict {
  config: DistrictConfig;
  tiles: TileData[][];
  quests: VillagerQuest[];
  spawn: { x: number; y: number; angle: number };
  totalTargetTiles: number;
}

const VILLAGER_TEMPLATES = [
  {
    villagerName: 'Baker Maren',
    villagerRole: 'Hearthstone Bakery',
    title: 'Clear the Bakery Porch',
    description: 'Sweep the snowed-in front steps so fresh sourdough deliveries can leave at dawn.',
  },
  {
    villagerName: 'Lanternkeeper Tobi',
    villagerRole: 'Lamppost Shed',
    title: 'Uncover the Lantern Walk',
    description: 'Dig out Tobi’s doorstep so evening oil canisters can reach the plaza lamps.',
  },
  {
    villagerName: 'Mail-Runner Pip',
    villagerRole: 'Alpine Post',
    title: 'Free the Postbox Lane',
    description: 'Clear the drifts blocking Pip’s sled porch for winter festival letters.',
  },
  {
    villagerName: 'Mayor Bram',
    villagerRole: 'Town Hall',
    title: 'Sweep the Mayor’s Steps',
    description: 'Open the courtyard around Town Hall before the First Frost bell rings.',
  },
];

export function generateDistrictMap(districtIndex: number): GeneratedDistrict {
  const config = DISTRICTS[clamp(districtIndex, 0, DISTRICTS.length - 1)];
  const N = config.gridSize;
  const rng = createSeededRng(104729 + districtIndex * 7919);

  const tiles: TileData[][] = [];
  for (let y = 0; y < N; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < N; x++) {
      row.push({
        gx: x,
        gy: y,
        ground: 'meadow',
        prop: 'none',
        solid: false,
        snowDepth: 1,
        maxSnowDepth: 1,
        isIcy: false,
        pickup: 'none',
        questId: null,
        cabinVariant: 0,
        clearedFlash: 0,
        tireTrack: 0,
      });
    }
    tiles.push(row);
  }

  const mid = Math.floor(N / 2);

  // Carve main horizontal & vertical village roads (3 tiles wide) + ring loop
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const onMainH = Math.abs(y - mid) <= 1 && x >= 2 && x <= N - 3;
      const onMainV = Math.abs(x - mid) <= 1 && y >= 2 && y <= N - 3;
      const onPlaza = Math.abs(x - mid) <= 2 && Math.abs(y - mid) <= 2;
      const onOuterLoop =
        ((y === 3 || y === 4 || y === N - 4 || y === N - 5) && x >= 3 && x <= N - 4) ||
        ((x === 3 || x === 4 || x === N - 4 || x === N - 5) && y >= 3 && y <= N - 4);

      if (onPlaza) {
        tiles[y][x].ground = 'plaza';
      } else if (onMainH || onMainV || onOuterLoop) {
        tiles[y][x].ground = 'road';
      }
    }
  }

  // Place cozy cabins in the 4 quadrants with front porches connected to roads
  const cabinSpots = [
    { cx: 6, cy: 6, px: 6, py: 5, variant: 0 },
    { cx: N - 7, cy: 6, px: N - 7, py: 5, variant: 1 },
    { cx: 6, cy: N - 7, px: 6, py: N - 6, variant: 2 },
    { cx: N - 7, cy: N - 7, px: N - 7, py: N - 6, variant: 0 },
  ];

  const quests: VillagerQuest[] = [];

  cabinSpots.forEach((spot, idx) => {
    const qId = `quest-${districtIndex}-${idx}`;
    const tpl = VILLAGER_TEMPLATES[idx % VILLAGER_TEMPLATES.length];
    const cx = spot.cx;
    const cy = spot.cy;

    // 2x1 cabin footprint on solid tiles
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx >= 1 && tx < N - 1 && ty >= 1 && ty < N - 1) {
          tiles[ty][tx].prop = dx === 0 && dy === 0 ? 'cabin' : 'none';
          tiles[ty][tx].solid = true;
          tiles[ty][tx].snowDepth = 0;
          tiles[ty][tx].maxSnowDepth = 0;
          tiles[ty][tx].cabinVariant = spot.variant;
          tiles[ty][tx].ground = 'meadow';
        }
      }
    }

    // Porch tiles right around cabin entrance
    let porchCount = 0;
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -1; dx <= 2; dx++) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx < 1 || tx >= N - 1 || ty < 1 || ty >= N - 1) continue;
        const t = tiles[ty][tx];
        if (!t.solid && t.ground !== 'plaza') {
          t.ground = 'porch';
          t.questId = qId;
          porchCount++;
        }
      }
    }

    quests.push({
      id: qId,
      districtIndex,
      districtName: config.name,
      villagerName: tpl.villagerName,
      villagerRole: tpl.villagerRole,
      title: tpl.title,
      description: tpl.description,
      gx: cx,
      gy: cy,
      totalTiles: porchCount,
      clearedTiles: 0,
      rewardGold: 35 + districtIndex * 20,
      rewardXp: 45 + districtIndex * 20,
      completed: false,
    });
  });

  // Perimeter pines and lanterns along intersections
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tiles[y][x];
      if (t.solid || t.ground === 'road' || t.ground === 'porch' || t.ground === 'plaza') continue;

      const isBorder = x === 0 || y === 0 || x === N - 1 || y === N - 1;
      if (isBorder) {
        if (rng() < 0.65) {
          t.prop = 'pine';
          t.solid = true;
          t.snowDepth = 0;
          t.maxSnowDepth = 0;
        }
      } else if (rng() < 0.16) {
        t.prop = rng() < 0.85 ? 'pine' : 'snowman';
        t.solid = true;
        t.snowDepth = 0;
        t.maxSnowDepth = 0;
      }
    }
  }

  // Place glowing lanterns on the 4 corners of the central plaza
  const lanternCoords = [
    [mid - 2, mid - 2],
    [mid + 2, mid - 2],
    [mid - 2, mid + 2],
    [mid + 2, mid + 2],
  ];
  for (const [lx, ly] of lanternCoords) {
    if (lx >= 1 && lx < N - 1 && ly >= 1 && ly < N - 1) {
      tiles[ly][lx].prop = 'lantern';
      tiles[ly][lx].solid = true;
      tiles[ly][lx].snowDepth = 0;
      tiles[ly][lx].maxSnowDepth = 0;
      tiles[ly][lx].ground = 'meadow';
    }
  }

  // Populate snow depths & ice on passable target tiles
  const targetTiles: TileData[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tiles[y][x];
      if (!t.solid && (t.ground === 'road' || t.ground === 'porch' || t.ground === 'plaza')) {
        const roll = rng();
        let depth = 1;
        if (roll < config.deepSnowRatio * 0.45) {
          depth = 3;
        } else if (roll < config.deepSnowRatio) {
          depth = 2;
        }
        t.snowDepth = depth;
        t.maxSnowDepth = depth;
        t.isIcy = rng() < config.iceRatio;
        targetTiles.push(t);
      } else if (!t.solid) {
        t.snowDepth = 1;
        t.maxSnowDepth = 1;
      }
    }
  }

  // Clear a clean open starting pocket (>= 2x2) around player spawn on left main lane
  const spawnX = 3.5;
  const spawnY = mid;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sx = Math.floor(spawnX) + dx;
      const sy = Math.floor(spawnY) + dy;
      if (sx >= 0 && sx < N && sy >= 0 && sy < N && !tiles[sy][sx].solid) {
        tiles[sy][sx].snowDepth = 0;
        tiles[sy][sx].isIcy = false;
      }
    }
  }

  // Ensure tiles right ahead of spawn have crisp light powder so player immediately plows
  for (let dx = 2; dx <= 4; dx++) {
    const ax = Math.floor(spawnX) + dx;
    if (ax < N && !tiles[spawnY][ax].solid) {
      tiles[spawnY][ax].snowDepth = 1;
      tiles[spawnY][ax].maxSnowDepth = 1;
      tiles[spawnY][ax].isIcy = false;
    }
  }

  // Place Frost Crystals & Hot Cocoa pickups on non-spawn target tiles
  const candidates = targetTiles.filter(
    (t) => t.snowDepth > 0 && Math.hypot(t.gx - spawnX, t.gy - spawnY) > 3.5
  );
  // Shuffle candidates deterministically
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  let placedCrystals = 0;
  let placedCocoa = 0;
  for (const t of candidates) {
    if (placedCrystals < config.crystalCount) {
      t.pickup = 'crystal';
      placedCrystals++;
    } else if (placedCocoa < config.cocoaCount) {
      t.pickup = 'cocoa';
      placedCocoa++;
    } else {
      break;
    }
  }

  // Count target tiles that start with snow (or total road/porch/plaza tiles excluding spawn pad)
  let totalTargetTiles = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tiles[y][x];
      if (!t.solid && (t.ground === 'road' || t.ground === 'porch' || t.ground === 'plaza')) {
        totalTargetTiles++;
      }
    }
  }

  // Recalculate quest totalTiles excluding any pre-cleared spawn overlap
  for (const q of quests) {
    let total = 0;
    let cleared = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = tiles[y][x];
        if (t.questId === q.id) {
          total++;
          if (t.snowDepth === 0) cleared++;
        }
      }
    }
    q.totalTiles = Math.max(1, total);
    q.clearedTiles = cleared;
  }

  return {
    config,
    tiles,
    quests,
    spawn: { x: spawnX, y: spawnY, angle: 0 },
    totalTargetTiles,
  };
}

export interface PlowResult {
  tilesCleared: number;
  snowLayersRemoved: number;
  heavyBreak: boolean;
  goldEarned: number;
  xpEarned: number;
  crystalsCollected: number;
  cocoaCollected: number;
  completedQuests: VillagerQuest[];
}

export function applyPlowAt(
  tiles: TileData[][],
  quests: VillagerQuest[],
  px: number,
  py: number,
  radius: number,
  bladePower: number,
  comboMultiplier: number,
  coinBonusMult: number,
  isSaltBurst: boolean
): PlowResult {
  const N = tiles.length;
  const minX = clamp(Math.floor(px - radius - 0.5), 0, N - 1);
  const maxX = clamp(Math.ceil(px + radius + 0.5), 0, N - 1);
  const minY = clamp(Math.floor(py - radius - 0.5), 0, N - 1);
  const maxY = clamp(Math.ceil(py + radius + 0.5), 0, N - 1);

  let tilesCleared = 0;
  let snowLayersRemoved = 0;
  let heavyBreak = false;
  let goldEarned = 0;
  let xpEarned = 0;
  let crystalsCollected = 0;
  let cocoaCollected = 0;
  const completedQuests: VillagerQuest[] = [];

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = tiles[y][x];
      if (t.solid) continue;

      const dist = Math.hypot(x + 0.5 - px, y + 0.5 - py);
      if (dist > radius + 0.35) continue;

      t.tireTrack = 1;

      if (isSaltBurst && t.isIcy) {
        t.isIcy = false;
        t.clearedFlash = 1;
      }

      if (t.snowDepth > 0) {
        const before = t.snowDepth;
        const removeAmount = isSaltBurst ? 3 : bladePower;
        t.snowDepth = Math.max(0, t.snowDepth - removeAmount);
        const removed = before - t.snowDepth;

        if (removed > 0) {
          snowLayersRemoved += removed;
          t.clearedFlash = 1;
          if (before >= 3) {
            heavyBreak = true;
          }

          if (t.snowDepth === 0) {
            const isTarget = t.ground === 'road' || t.ground === 'porch' || t.ground === 'plaza';
            if (isTarget) {
              tilesCleared++;
            }
            const baseCoin = isTarget ? 2 + before : 1;
            goldEarned += Math.round(baseCoin * comboMultiplier * coinBonusMult);
            xpEarned += isTarget ? 3 * before : 1;

            if (t.pickup === 'crystal') {
              crystalsCollected++;
              goldEarned += Math.round(18 * comboMultiplier * coinBonusMult);
              xpEarned += 18;
              t.pickup = 'none';
            } else if (t.pickup === 'cocoa') {
              cocoaCollected++;
              xpEarned += 20;
              t.pickup = 'none';
            }

            if (t.questId) {
              const q = quests.find((item) => item.id === t.questId);
              if (q && !q.completed) {
                q.clearedTiles++;
                if (q.clearedTiles >= q.totalTiles) {
                  q.completed = true;
                  goldEarned += q.rewardGold;
                  xpEarned += q.rewardXp;
                  completedQuests.push(q);
                }
              }
            }
          }
        }
      } else if (t.pickup !== 'none') {
        if (t.pickup === 'crystal') {
          crystalsCollected++;
          goldEarned += Math.round(18 * comboMultiplier * coinBonusMult);
          xpEarned += 18;
        } else if (t.pickup === 'cocoa') {
          cocoaCollected++;
          xpEarned += 20;
        }
        t.pickup = 'none';
      }
    }
  }

  return {
    tilesCleared,
    snowLayersRemoved,
    heavyBreak,
    goldEarned,
    xpEarned,
    crystalsCollected,
    cocoaCollected,
    completedQuests,
  };
}

export function countClearedTargetTiles(tiles: TileData[][]): number {
  let cleared = 0;
  for (let y = 0; y < tiles.length; y++) {
    for (let x = 0; x < tiles[y].length; x++) {
      const t = tiles[y][x];
      if (!t.solid && (t.ground === 'road' || t.ground === 'porch' || t.ground === 'plaza')) {
        if (t.snowDepth === 0) cleared++;
      }
    }
  }
  return cleared;
}

export function checkDistrictOutcome(params: {
  clearedCount: number;
  totalTargetCount: number;
  targetPercent: number;
  timeRemaining: number;
}): 'playing' | 'victory' | 'gameover' {
  const pct =
    params.totalTargetCount > 0 ? (params.clearedCount / params.totalTargetCount) * 100 : 100;
  if (pct >= params.targetPercent) {
    return 'victory';
  }
  if (params.timeRemaining <= 0) {
    return 'gameover';
  }
  return 'playing';
}
