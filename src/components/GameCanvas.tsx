import { useEffect, useRef } from 'react';
import { synth } from '../audio/synth';
import { DISTRICTS } from '../game/constants';
import {
  advanceCombo,
  applyPlowAt,
  checkDistrictOutcome,
  clamp,
  countClearedTargetTiles,
  generateDistrictMap,
  getPlayerStats,
  getRankForXp,
  isoToScreen,
  screenToIso,
  tickComboTimer,
} from '../game/logic';
import { IsometricRenderer } from '../game/renderer';
import type {
  ComboState,
  GameState,
  HudSnapshot,
  PlayerEntity,
  RunSummary,
  UpgradeLevels,
  VillagerQuest,
} from '../game/types';

export interface GameControllerHandle {
  startDistrict: (districtIndex: number) => void;
  setVirtualMove: (dx: number, dy: number) => void;
  triggerSaltBurst: () => void;
}

interface GameCanvasProps {
  gameState: GameState;
  workshopOpen: boolean;
  questLogOpen: boolean;
  districtIndex: number;
  upgrades: UpgradeLevels;
  gold: number;
  xp: number;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onEarnRewards: (deltaGold: number, deltaXp: number) => void;
  onPlowProgress: (
    tilesClearedDelta: number,
    comboMultiplier: number,
    districtQuests: VillagerQuest[],
    newlyCompletedQuests: VillagerQuest[]
  ) => void;
  onOutcome: (victory: boolean, summary: RunSummary) => void;
  onStartFromTitle: () => void;
  onTogglePause: () => void;
  onToggleWorkshop: () => void;
  onToggleQuestLog: () => void;
  onToggleMute: () => void;
}

export function GameCanvas({
  gameState,
  workshopOpen,
  questLogOpen,
  districtIndex,
  upgrades,
  gold,
  xp,
  controllerRef,
  onHudUpdate,
  onEarnRewards,
  onPlowProgress,
  onOutcome,
  onStartFromTitle,
  onTogglePause,
  onToggleWorkshop,
  onToggleQuestLog,
  onToggleMute,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wakeLoopRef = useRef<() => void>(() => {});

  // Synced refs so the 60fps RAF loop never tears down on React updates
  const gameStateRef = useRef(gameState);
  const workshopOpenRef = useRef(workshopOpen);
  const questLogOpenRef = useRef(questLogOpen);
  const districtIndexRef = useRef(districtIndex);
  const upgradesRef = useRef(upgrades);
  const goldRef = useRef(gold);
  const xpRef = useRef(xp);

  gameStateRef.current = gameState;
  workshopOpenRef.current = workshopOpen;
  questLogOpenRef.current = questLogOpen;
  districtIndexRef.current = districtIndex;
  upgradesRef.current = upgrades;
  goldRef.current = gold;
  xpRef.current = xp;

  useEffect(() => {
    wakeLoopRef.current();
  }, [gameState, workshopOpen, questLogOpen, upgrades, districtIndex]);

  const callbacksRef = useRef({
    onHudUpdate,
    onEarnRewards,
    onPlowProgress,
    onOutcome,
    onStartFromTitle,
    onTogglePause,
    onToggleWorkshop,
    onToggleQuestLog,
    onToggleMute,
  });
  callbacksRef.current = {
    onHudUpdate,
    onEarnRewards,
    onPlowProgress,
    onOutcome,
    onStartFromTitle,
    onTogglePause,
    onToggleWorkshop,
    onToggleQuestLog,
    onToggleMute,
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new IsometricRenderer();

    // Simulation state
    let map = generateDistrictMap(districtIndexRef.current);
    let player: PlayerEntity = {
      x: map.spawn.x,
      y: map.spawn.y,
      vx: 0,
      vy: 0,
      angle: map.spawn.angle,
      squashX: 1,
      squashY: 1,
      hitFlash: 0,
      boostTimer: 0,
      boostCooldown: 0,
      distMoved: 0,
      beaconPhase: 0,
    };

    let combo: ComboState = {
      count: 0,
      multiplier: 1,
      timer: 0,
      maxTimer: 3.2,
      bestCombo: 0,
      bestMultiplier: 1,
    };

    let timeRemaining = map.config.shiftDurationSeconds;
    let shiftElapsed = 0;
    let shiftGoldEarned = 0;
    let clearedCount = countClearedTargetTiles(map.tiles);
    let hitstopTimer = 0;
    let trauma = 0;

    // Camera in isometric screen space
    const spawnIso = isoToScreen(player.x, player.y);
    let camX = spawnIso.sx;
    let camY = spawnIso.sy;

    // Unified Input Hub
    const keysHeld = new Set<string>();
    let boostBufferTimer = 0;
    let pointerDown = false;
    let pointerClientX = 0;
    let pointerClientY = 0;
    let virtualDx = 0;
    let virtualDy = 0;

    let canvasCssWidth = container.clientWidth || window.innerWidth;
    let canvasCssHeight = container.clientHeight || window.innerHeight;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      canvasCssWidth = Math.max(300, rect.width);
      canvasCssHeight = Math.max(300, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvasCssWidth * dpr);
      canvas.height = Math.round(canvasCssHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wakeLoopRef.current();
    };

    resizeCanvas();
    const resizeObs = new ResizeObserver(resizeCanvas);
    resizeObs.observe(container);

    const screenToWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const worldSx = localX - rect.width * 0.5 + camX;
      const worldSy = localY - rect.height * 0.5 + camY;
      return screenToIso(worldSx, worldSy);
    };

    let lastHudSignature = '';
    const emitHud = (force = false) => {
      const stats = getPlayerStats(upgradesRef.current);
      const rank = getRankForXp(xpRef.current);
      const clearPercent =
        map.totalTargetTiles > 0 ? (clearedCount / map.totalTargetTiles) * 100 : 100;
      const activeQuest = map.quests.find((q) => !q.completed) ?? null;
      const completedQuests = map.quests.filter((q) => q.completed).length;
      const comboRatio =
        combo.maxTimer > 0 && combo.count > 0 ? clamp(combo.timer / combo.maxTimer, 0, 1) : 0;
      const boostReadyRatio =
        stats.saltCooldown > 0
          ? clamp(1 - player.boostCooldown / stats.saltCooldown, 0, 1)
          : 1;

      const sig = [
        map.config.id,
        Math.round(goldRef.current),
        Math.round(clearPercent),
        Math.ceil(timeRemaining),
        combo.multiplier,
        Math.round(comboRatio * 12),
        Math.round(boostReadyRatio * 12),
        activeQuest ? activeQuest.clearedTiles : -1,
        completedQuests,
        rank.rankIndex,
      ].join('|');

      if (!force && sig === lastHudSignature) return;
      lastHudSignature = sig;

      callbacksRef.current.onHudUpdate({
        districtIndex: map.config.id,
        districtName: map.config.name,
        districtSubtitle: map.config.subtitle,
        gold: goldRef.current,
        xp: xpRef.current,
        rankIndex: rank.rankIndex,
        rankTitle: rank.title,
        xpIntoRank: rank.xpIntoRank,
        xpForNextRank: rank.xpForNextRank,
        clearedCount,
        totalTargetCount: map.totalTargetTiles,
        clearPercent,
        targetPercent: map.config.targetClearPercent,
        timeRemaining,
        comboCount: combo.count,
        comboMultiplier: combo.multiplier,
        comboRatio,
        bestCombo: combo.bestCombo,
        boostReadyRatio,
        boostActive: player.boostTimer > 0,
        activeQuest: activeQuest ? { ...activeQuest } : null,
        completedQuests,
        totalQuests: map.quests.length,
        upgrades: upgradesRef.current,
        shiftGoldEarned,
        shiftElapsed,
      });
    };

    const resetDistrict = (newIdx: number) => {
      map = generateDistrictMap(newIdx);
      player = {
        x: map.spawn.x,
        y: map.spawn.y,
        vx: 0,
        vy: 0,
        angle: map.spawn.angle,
        squashX: 1,
        squashY: 1,
        hitFlash: 0,
        boostTimer: 0,
        boostCooldown: 0,
        distMoved: 0,
        beaconPhase: 0,
      };
      combo = {
        count: 0,
        multiplier: 1,
        timer: 0,
        maxTimer: getPlayerStats(upgradesRef.current).comboDuration,
        bestCombo: 0,
        bestMultiplier: 1,
      };
      timeRemaining = map.config.shiftDurationSeconds;
      shiftElapsed = 0;
      shiftGoldEarned = 0;
      clearedCount = countClearedTargetTiles(map.tiles);
      hitstopTimer = 0;
      trauma = 0;
      keysHeld.clear();
      pointerDown = false;
      boostBufferTimer = 0;
      renderer.resetEffects();

      const iso = isoToScreen(player.x, player.y);
      camX = iso.sx;
      camY = iso.sy;
      emitHud(true);
    };

    controllerRef.current = {
      startDistrict: (idx: number) => {
        synth.unlock();
        resetDistrict(idx);
      },
      setVirtualMove: (dx: number, dy: number) => {
        virtualDx = dx;
        virtualDy = dy;
      },
      triggerSaltBurst: () => {
        boostBufferTimer = 0.14;
      },
    };

    emitHud();

    // Keyboard & Pointer Listeners
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const st = gameStateRef.current;

      if (st === 'title') {
        if (questLogOpenRef.current) {
          if (code === 'Escape' && !e.repeat) {
            e.preventDefault();
            callbacksRef.current.onToggleQuestLog();
          }
          return;
        }
        if ((code === 'Enter' || code === 'Space') && !e.repeat) {
          e.preventDefault();
          synth.unlock();
          callbacksRef.current.onStartFromTitle();
        } else if (code === 'KeyQ' && !e.repeat) {
          e.preventDefault();
          callbacksRef.current.onToggleQuestLog();
        }
        return;
      }

      if (!e.repeat) {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          if (questLogOpenRef.current) {
            callbacksRef.current.onToggleQuestLog();
          } else if (workshopOpenRef.current) {
            callbacksRef.current.onToggleWorkshop();
          } else if (st === 'playing' || st === 'paused') {
            callbacksRef.current.onTogglePause();
          }
          return;
        }
        if (code === 'KeyQ') {
          e.preventDefault();
          callbacksRef.current.onToggleQuestLog();
          return;
        }
        if (code === 'KeyU' && (st === 'playing' || st === 'paused')) {
          e.preventDefault();
          callbacksRef.current.onToggleWorkshop();
          return;
        }
        if (code === 'KeyM') {
          e.preventDefault();
          callbacksRef.current.onToggleMute();
          return;
        }
        if (
          code === 'Space' &&
          st === 'playing' &&
          !workshopOpenRef.current &&
          !questLogOpenRef.current
        ) {
          e.preventDefault();
          synth.unlock();
          boostBufferTimer = 0.14;
        }
      }

      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        if (st === 'playing') {
          e.preventDefault();
          synth.unlock();
        }
        keysHeld.add(code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
    };

    const clearInputs = () => {
      keysHeld.clear();
      pointerDown = false;
      virtualDx = 0;
      virtualDy = 0;
      synth.silenceLoops();
    };

    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (
        gameStateRef.current !== 'playing' ||
        workshopOpenRef.current ||
        questLogOpenRef.current
      )
        return;
      synth.unlock();
      pointerDown = true;
      pointerClientX = e.clientX;
      pointerClientY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerClientX = e.clientX;
      pointerClientY = e.clientY;
    };

    const onPointerUp = () => {
      pointerDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let lastTime = performance.now();
    let hudTimer = 0;
    let totalTime = 0;
    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    let loopScheduled = false;

    const scheduleNext = (frameWorkMs: number) => {
      if (disposed || loopScheduled) return;
      loopScheduled = true;
      if (frameWorkMs >= 2.5) {
        timeoutId = setTimeout(() => {
          timeoutId = null;
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 18);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    wakeLoopRef.current = () => {
      if (disposed || loopScheduled) return;
      lastTime = performance.now();
      loopScheduled = true;
      rafId = requestAnimationFrame(tick);
    };

    const executeSaltBurst = (stats: ReturnType<typeof getPlayerStats>) => {
      player.boostCooldown = stats.saltCooldown;
      player.boostTimer = 0.45;
      player.squashX = 1.24;
      player.squashY = 0.78;
      player.hitFlash = 0.08;
      hitstopTimer = 0.045;
      trauma = Math.min(1, trauma + 0.55);

      const boostSpeed = stats.maxSpeed * 1.65;
      player.vx = Math.cos(player.angle) * boostSpeed;
      player.vy = Math.sin(player.angle) * boostSpeed;

      const res = applyPlowAt(
        map.tiles,
        map.quests,
        player.x,
        player.y,
        stats.saltRadius,
        3,
        combo.multiplier,
        stats.coinBonusMult,
        true
      );

      renderer.spawnSaltBurst(player.x - 0.5, player.y - 0.5, 22);
      synth.playSaltBurst();

      if (res.snowLayersRemoved > 0) {
        combo = advanceCombo(combo, Math.max(1, res.tilesCleared), stats.comboDuration);
        clearedCount = countClearedTargetTiles(map.tiles);
        callbacksRef.current.onPlowProgress(
          res.tilesCleared,
          combo.multiplier,
          map.quests.map((q) => ({ ...q })),
          res.completedQuests
        );
      }

      if (res.goldEarned > 0 || res.xpEarned > 0) {
        shiftGoldEarned += res.goldEarned;
        goldRef.current += res.goldEarned;
        xpRef.current += res.xpEarned;
        callbacksRef.current.onEarnRewards(res.goldEarned, res.xpEarned);
        renderer.spawnPopup(player.x - 0.5, player.y - 0.5, `+${res.goldEarned}g SALT!`, '#fbbf24');
      }

      for (const q of res.completedQuests) {
        synth.playQuestComplete();
        renderer.spawnPopup(q.gx, q.gy, `${q.villagerName} Cleared!`, '#34d399');
      }
      emitHud(true);
    };

    const tick = (now: number) => {
      loopScheduled = false;
      const frameStart = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      totalTime += dt;

      const state = gameStateRef.current;
      const paused = state !== 'playing' || workshopOpenRef.current || questLogOpenRef.current;

      // Damping visual squash, hitFlash, trauma, and tile flashes in real dt
      player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
      player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);
      player.hitFlash = Math.max(0, player.hitFlash - dt);
      trauma = Math.max(0, trauma - dt * 1.9);
      renderer.updateEffects(dt, totalTime);

      for (let y = 0; y < map.tiles.length; y++) {
        for (let x = 0; x < map.tiles[y].length; x++) {
          const t = map.tiles[y][x];
          if (t.clearedFlash > 0) t.clearedFlash = Math.max(0, t.clearedFlash - dt * 2.8);
          if (t.tireTrack > 0) t.tireTrack = Math.max(0, t.tireTrack - dt * 0.08);
        }
      }

      if (state === 'title') {
        // Live world gentle pan framing village in right/center calm space
        const center = isoToScreen(map.config.gridSize * 0.5, map.config.gridSize * 0.5);
        const targetCamX = center.sx - 175 + Math.cos(totalTime * 0.22) * 70;
        const targetCamY = center.sy - 15 + Math.sin(totalTime * 0.18) * 35;
        camX += (targetCamX - camX) * Math.min(1, dt * 3);
        camY += (targetCamY - camY) * Math.min(1, dt * 3);
        synth.silenceLoops();
      } else if (!paused) {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else {
          const stats = getPlayerStats(upgradesRef.current);

          timeRemaining = Math.max(0, timeRemaining - dt);
          shiftElapsed += dt;
          player.boostCooldown = Math.max(0, player.boostCooldown - dt);
          player.boostTimer = Math.max(0, player.boostTimer - dt);
          boostBufferTimer = Math.max(0, boostBufferTimer - dt);

          // Combo decay
          const prevMult = combo.multiplier;
          combo = tickComboTimer(combo, dt);
          if (prevMult !== combo.multiplier) {
            emitHud();
          }

          // Input vector in screen space -> mapped to isometric grid axes!
          // Pressing Right (+screenX) moves (+gx, -gy)
          // Pressing Down (+screenY) moves (+gx, +gy)
          let screenInX = 0;
          let screenInY = 0;
          if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) screenInX += 1;
          if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) screenInX -= 1;
          if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) screenInY += 1;
          if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) screenInY -= 1;

          if (virtualDx !== 0 || virtualDy !== 0) {
            screenInX += virtualDx;
            screenInY += virtualDy;
          }

          let moveGx = screenInX + screenInY;
          let moveGy = screenInY - screenInX;

          if (screenInX === 0 && screenInY === 0 && pointerDown) {
            const target = screenToWorld(pointerClientX, pointerClientY);
            const dx = target.gx + 0.5 - player.x;
            const dy = target.gy + 0.5 - player.y;
            if (Math.hypot(dx, dy) > 0.35) {
              moveGx = dx;
              moveGy = dy;
            }
          }

          const inLen = Math.hypot(moveGx, moveGy);
          if (inLen > 0.01) {
            moveGx /= inLen;
            moveGy /= inLen;
            const targetAngle = Math.atan2(moveGy, moveGx);
            let diff = targetAngle - player.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            player.angle += diff * Math.min(1, dt * 14);
          }

          // Current tile snow drag / black ice physics
          const curTx = clamp(Math.floor(player.x), 0, map.config.gridSize - 1);
          const curTy = clamp(Math.floor(player.y), 0, map.config.gridSize - 1);
          const curTile = map.tiles[curTy][curTx];

          let dragFactor = 1.0;
          if (curTile.snowDepth >= 3 && stats.bladePower < 3) {
            dragFactor = 0.58;
          } else if (curTile.snowDepth >= 2 && stats.bladePower < 2) {
            dragFactor = 0.78;
          }

          const speedCap = stats.maxSpeed * dragFactor * (player.boostTimer > 0 ? 1.45 : 1);
          const friction = curTile.isIcy ? 3.2 : 10.5;

          if (inLen > 0.01) {
            player.vx += moveGx * stats.accel * dt;
            player.vy += moveGy * stats.accel * dt;
          } else {
            const damp = Math.exp(-friction * dt);
            player.vx *= damp;
            player.vy *= damp;
          }

          const spd = Math.hypot(player.vx, player.vy);
          if (spd > speedCap) {
            player.vx = (player.vx / spd) * speedCap;
            player.vy = (player.vy / spd) * speedCap;
          }

          // Trigger Salt Burst if buffered and off cooldown
          if (boostBufferTimer > 0 && player.boostCooldown <= 0) {
            boostBufferTimer = 0;
            executeSaltBurst(stats);
          }

          // Axis-separated collision against solid cabins/trees/lanterns & bounds
          const halfR = 0.36;
          const N = map.config.gridSize;
          const isBlocked = (cx: number, cy: number): boolean => {
            if (cx < 0.45 || cy < 0.45 || cx > N - 0.45 || cy > N - 0.45) return true;
            const corners = [
              [cx - halfR, cy - halfR],
              [cx + halfR, cy - halfR],
              [cx - halfR, cy + halfR],
              [cx + halfR, cy + halfR],
            ];
            for (const [px, py] of corners) {
              const gx = clamp(Math.floor(px), 0, N - 1);
              const gy = clamp(Math.floor(py), 0, N - 1);
              if (map.tiles[gy][gx].solid) return true;
            }
            return false;
          };

          const prevX = player.x;
          const prevY = player.y;

          const nextX = player.x + player.vx * dt;
          if (!isBlocked(nextX, player.y)) {
            player.x = nextX;
          } else {
            player.vx = 0;
          }

          const nextY = player.y + player.vy * dt;
          if (!isBlocked(player.x, nextY)) {
            player.y = nextY;
          } else {
            player.vy = 0;
          }

          const stepDist = Math.hypot(player.x - prevX, player.y - prevY);
          player.distMoved += stepDist;

          // Plow position slightly ahead of tractor front blade
          const bladeX = player.x + Math.cos(player.angle) * 0.45;
          const bladeY = player.y + Math.sin(player.angle) * 0.45;

          const res = applyPlowAt(
            map.tiles,
            map.quests,
            bladeX,
            bladeY,
            stats.plowRadius,
            stats.bladePower,
            combo.multiplier,
            stats.coinBonusMult,
            false
          );

          const plowingSnow = res.snowLayersRemoved > 0;
          synth.updateMovement(spd / stats.maxSpeed, plowingSnow, player.boostTimer > 0);

          if (res.snowLayersRemoved > 0) {
            renderer.spawnSnowBurst(
              bladeX - 0.5,
              bladeY - 0.5,
              res.heavyBreak ? 14 : 6,
              res.heavyBreak
            );
            synth.playPlowChime(combo.multiplier, res.heavyBreak);

            if (res.heavyBreak) {
              hitstopTimer = 0.032;
              trauma = Math.min(1, trauma + 0.3);
              player.hitFlash = 0.05;
              player.squashX = 1.14;
              player.squashY = 0.88;
            }

            const prevMultAfter = combo.multiplier;
            combo = advanceCombo(
              combo,
              Math.max(1, res.tilesCleared + res.crystalsCollected * 2),
              stats.comboDuration
            );
            if (combo.multiplier > prevMultAfter) {
              renderer.spawnPopup(
                player.x - 0.5,
                player.y - 0.5,
                `x${combo.multiplier} COMBO!`,
                '#38bdf8'
              );
            }
            clearedCount = countClearedTargetTiles(map.tiles);
            callbacksRef.current.onPlowProgress(
              res.tilesCleared,
              combo.multiplier,
              map.quests.map((q) => ({ ...q })),
              res.completedQuests
            );
          }

          if (res.crystalsCollected > 0) {
            synth.playCrystalPickup();
            renderer.spawnCrystalBurst(bladeX - 0.5, bladeY - 0.5);
            renderer.spawnPopup(player.x - 0.5, player.y - 0.5, '+CRYSTAL!', '#38bdf8');
          }

          if (res.cocoaCollected > 0) {
            synth.playCocoaPickup();
            timeRemaining += 10;
            player.boostCooldown = 0;
            renderer.spawnPopup(player.x - 0.5, player.y - 0.5, '+10s HOT COCOA!', '#fb923c');
          }

          for (const q of res.completedQuests) {
            synth.playQuestComplete();
            renderer.spawnPopup(q.gx, q.gy, `${q.villagerName} +${q.rewardGold}g!`, '#34d399');
          }

          if (res.goldEarned > 0 || res.xpEarned > 0) {
            shiftGoldEarned += res.goldEarned;
            goldRef.current += res.goldEarned;
            xpRef.current += res.xpEarned;
            callbacksRef.current.onEarnRewards(res.goldEarned, res.xpEarned);
            if (res.tilesCleared > 0 && res.crystalsCollected === 0 && res.completedQuests.length === 0) {
              renderer.spawnPopup(player.x - 0.5, player.y - 0.5, `+${res.goldEarned}g`, '#fde68a');
            }
          }

          // Smooth camera follow
          const targetIso = isoToScreen(player.x - 0.5, player.y - 0.5);
          camX += (targetIso.sx - camX) * Math.min(1, dt * 7);
          camY += (targetIso.sy - camY) * Math.min(1, dt * 7);

          // Check shift outcome (Victory at 85% or Game Over on time expiry)
          const outcome = checkDistrictOutcome({
            clearedCount,
            totalTargetCount: map.totalTargetTiles,
            targetPercent: map.config.targetClearPercent,
            timeRemaining,
          });

          if (outcome !== 'playing') {
            synth.silenceLoops();
            synth.playShiftOutcome(outcome === 'victory');
            const rank = getRankForXp(xpRef.current);
            const clearPercent =
              map.totalTargetTiles > 0 ? (clearedCount / map.totalTargetTiles) * 100 : 100;

            emitHud();
            callbacksRef.current.onOutcome(outcome === 'victory', {
              victory: outcome === 'victory',
              districtName: map.config.name,
              districtIndex: map.config.id,
              clearPercent,
              timeElapsed: shiftElapsed,
              timeRemaining,
              goldEarned: shiftGoldEarned,
              bestCombo: combo.bestCombo,
              bestMultiplier: combo.bestMultiplier,
              questsCompleted: map.quests.filter((q) => q.completed).length,
              totalQuests: map.quests.length,
              rankTitle: rank.title,
              hasNextDistrict: map.config.id < DISTRICTS.length - 1,
            });
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          emitHud();
        }
      } else {
        synth.silenceLoops();
      }

      // Compute decaying trauma^2 camera shake
      const shakeMag = trauma * trauma * 11;
      const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
      const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

      renderer.render(
        ctx,
        canvasCssWidth,
        canvasCssHeight,
        map.config,
        map.tiles,
        map.quests,
        player,
        upgradesRef.current.blade,
        camX,
        camY,
        shakeX,
        shakeY,
        totalTime,
        state === 'title'
      );

      const shouldContinue = state === 'title' || !paused;
      if (shouldContinue) {
        scheduleNext(performance.now() - frameStart);
      }
    };

    loopScheduled = true;
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timeoutId !== null) clearTimeout(timeoutId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      synth.silenceLoops();
    };
  }, [controllerRef]);

  return (
    <div ref={containerRef} className="fixed inset-0 z-0 overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full touch-none"
      />
    </div>
  );
}
