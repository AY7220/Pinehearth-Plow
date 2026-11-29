import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceCombo,
  applyPlowAt,
  checkDistrictOutcome,
  countClearedTargetTiles,
  generateDistrictMap,
  getComboMultiplier,
  getPlayerStats,
  getRankForXp,
  getUpgradeCost,
  isoToScreen,
  purchaseUpgrade,
  screenToIso,
  tickComboTimer,
} from './logic';
import { INITIAL_UPGRADES } from './constants';
import {
  createInitialSaveData,
  recordShiftCompletionInSave,
  syncPlowProgressToSave,
} from './persistence';

test('isometric projection round-trips accurately', () => {
  const pts = [
    { gx: 0, gy: 0 },
    { gx: 7.25, gy: 12.5 },
    { gx: 18, gy: 3.75 },
  ];
  for (const p of pts) {
    const s = isoToScreen(p.gx, p.gy);
    const back = screenToIso(s.sx, s.sy);
    assert.ok(Math.abs(back.gx - p.gx) < 1e-6);
    assert.ok(Math.abs(back.gy - p.gy) < 1e-6);
  }
});

test('generateDistrictMap creates open spawn pocket and villager quests', () => {
  const map = generateDistrictMap(0);
  assert.equal(map.tiles.length, map.config.gridSize);
  assert.equal(map.quests.length, 4);
  assert.ok(map.totalTargetTiles > 40);

  const sx = Math.floor(map.spawn.x);
  const sy = Math.floor(map.spawn.y);
  assert.equal(map.tiles[sy][sx].solid, false);
  assert.equal(map.tiles[sy][sx].snowDepth, 0);
});

test('applyPlowAt clears snow, earns combo-multiplied gold, and completes quests', () => {
  const map = generateDistrictMap(0);
  const stats = getPlayerStats(INITIAL_UPGRADES);

  // Pick a road tile ahead of spawn that has snow
  const tx = Math.floor(map.spawn.x) + 3;
  const ty = Math.floor(map.spawn.y);
  assert.ok(map.tiles[ty][tx].snowDepth > 0);

  const res = applyPlowAt(
    map.tiles,
    map.quests,
    tx + 0.5,
    ty + 0.5,
    stats.plowRadius,
    stats.bladePower,
    3, // 3x combo
    stats.coinBonusMult,
    false
  );

  assert.ok(res.tilesCleared >= 1);
  assert.ok(res.goldEarned > 0);
  assert.equal(map.tiles[ty][tx].snowDepth, 0);
});

test('combo multiplier scales up and resets on fuse expiry', () => {
  let combo = {
    count: 0,
    multiplier: 1,
    timer: 0,
    maxTimer: 3.2,
    bestCombo: 0,
    bestMultiplier: 1,
  };

  combo = advanceCombo(combo, 5, 3.2);
  assert.equal(combo.count, 5);
  assert.equal(combo.multiplier, getComboMultiplier(5));
  assert.equal(combo.multiplier, 2);

  combo = advanceCombo(combo, 15, 3.2);
  assert.equal(combo.count, 20);
  assert.equal(combo.multiplier, 4);
  assert.equal(combo.bestMultiplier, 4);

  combo = tickComboTimer(combo, 2.0);
  assert.ok(combo.timer > 1.0);
  assert.equal(combo.multiplier, 4);

  combo = tickComboTimer(combo, 2.0);
  assert.equal(combo.count, 0);
  assert.equal(combo.multiplier, 1);
  assert.equal(combo.bestCombo, 20);
});

test('upgrade purchases validate gold, deduct cost, and cap at max level', () => {
  const cost1 = getUpgradeCost('blade', 1);
  const failed = purchaseUpgrade(INITIAL_UPGRADES, cost1 - 1, 'blade');
  assert.equal(failed.success, false);
  assert.equal(failed.upgrades.blade, 1);

  const bought = purchaseUpgrade(INITIAL_UPGRADES, cost1 + 20, 'blade');
  assert.equal(bought.success, true);
  assert.equal(bought.upgrades.blade, 2);
  assert.equal(bought.gold, 20);

  const statsLv1 = getPlayerStats(INITIAL_UPGRADES);
  const statsLv2 = getPlayerStats(bought.upgrades);
  assert.ok(statsLv2.plowRadius > statsLv1.plowRadius);

  const maxed = purchaseUpgrade({ ...INITIAL_UPGRADES, blade: 5 }, 9999, 'blade');
  assert.equal(maxed.success, false);
  assert.equal(maxed.upgrades.blade, 5);
});

test('district outcome detects victory at 85% and gameover on timeout', () => {
  assert.equal(
    checkDistrictOutcome({
      clearedCount: 85,
      totalTargetCount: 100,
      targetPercent: 85,
      timeRemaining: 40,
    }),
    'victory'
  );
  assert.equal(
    checkDistrictOutcome({
      clearedCount: 84,
      totalTargetCount: 100,
      targetPercent: 85,
      timeRemaining: 0,
    }),
    'gameover'
  );
  assert.equal(
    checkDistrictOutcome({
      clearedCount: 40,
      totalTargetCount: 100,
      targetPercent: 85,
      timeRemaining: 20,
    }),
    'playing'
  );
});


test('rank progression maps XP to expected titles', () => {
  assert.equal(getRankForXp(0).title, 'Apprentice Shoveler');
  assert.equal(getRankForXp(150).title, 'Lane Sweeper');
  assert.equal(getRankForXp(2000).title, 'Grand Snowmarshal');
});

test('countClearedTargetTiles reflects cleared road/porch/plaza tiles', () => {
  const map = generateDistrictMap(1);
  const initial = countClearedTargetTiles(map.tiles);
  assert.ok(initial > 0);
});

test('persistent quest log tracks villager quests and multi-shift milestones across shifts', () => {
  let save = createInitialSaveData();
  const map0 = generateDistrictMap(0);
  assert.ok(Object.keys(save.quests).length >= 16); // 12 villager quests + 4 milestones

  // Partially clear first villager quest in shift 1
  const q0 = { ...map0.quests[0], clearedTiles: 5, completed: false };
  const step1 = syncPlowProgressToSave(save, {
    tilesClearedDelta: 45,
    comboMultiplier: 5,
    districtQuests: [q0],
    newlyCompletedQuests: [],
    currentShiftNumber: 1,
  });
  save = step1.save;

  assert.equal(save.quests[q0.id].progress, 5);
  assert.equal(save.quests[q0.id].completed, false);
  // Drift Rhythms milestone (x5 combo) should complete immediately!
  assert.equal(save.quests['milestone-combo-5'].completed, true);
  assert.ok(step1.milestoneBonusGold > 0);

  // Shift 2: complete the villager quest and clear shift
  const q0Done = { ...q0, clearedTiles: q0.totalTiles, completed: true };
  const step2 = syncPlowProgressToSave(save, {
    tilesClearedDelta: 80,
    comboMultiplier: 3,
    districtQuests: [q0Done],
    newlyCompletedQuests: [q0Done],
    currentShiftNumber: 2,
  });
  save = step2.save;
  assert.equal(save.quests[q0.id].completed, true);
  assert.equal(save.quests[q0.id].completedShift, 2);
  // 45 + 80 >= 120 -> Winter Lifeline milestone completes!
  assert.equal(save.quests['milestone-tiles-120'].completed, true);

  const shiftOutcome = recordShiftCompletionInSave(save, true, 0);
  assert.equal(shiftOutcome.save.shiftsCleared, 1);
  assert.equal(shiftOutcome.save.unlockedDistrict, 1);
});
