import { TILE_HEIGHT, TILE_WIDTH } from './constants';
import { isoToScreen } from './logic';
import type { DistrictConfig, PlayerEntity, TileData, VillagerQuest } from './types';

export type ParticleKind = 'snow' | 'smoke' | 'ember' | 'crystal' | 'ambient';

export interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingPopup {
  active: boolean;
  sx: number;
  sy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const PARTICLE_POOL_SIZE = 440;
const AMBIENT_SNOW_COUNT = 95;
const POPUP_POOL_SIZE = 24;

export class IsometricRenderer {
  private particles: ParticleSlot[];
  private particleCursor = 0;
  private ambientSnow: { x: number; y: number; r: number; speed: number; drift: number }[];
  private popups: FloatingPopup[];
  private popupCursor = 0;

  private cachedSkyGrad: CanvasGradient | null = null;
  private cachedSkyKey = '';
  private amberGlowSprite: HTMLCanvasElement | null = null;
  private cyanGlowSprite: HTMLCanvasElement | null = null;
  private orangeGlowSprite: HTMLCanvasElement | null = null;

  private snowSprites: HTMLCanvasElement[] = [];
  private cabinSprites: HTMLCanvasElement[] = [];
  private pineSprites: HTMLCanvasElement[] = [];

  private terrainCache: HTMLCanvasElement | null = null;
  private terrainCacheKey = '';
  private terrainOriginX = 0;
  private terrainOriginY = 0;

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      kind: 'snow',
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: '#ffffff',
    }));

    this.ambientSnow = Array.from({ length: AMBIENT_SNOW_COUNT }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 313) % 1000) / 1000,
      r: 1.1 + (i % 4) * 0.65,
      speed: 0.042 + (i % 5) * 0.014,
      drift: (i % 7) * 0.9,
    }));

    this.popups = Array.from({ length: POPUP_POOL_SIZE }, () => ({
      active: false,
      sx: 0,
      sy: 0,
      text: '',
      color: '#fde68a',
      life: 0,
      maxLife: 1,
    }));
  }

  private createGlowSprite(radius: number, rgb: string, peakAlpha: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = radius * 2;
    c.height = radius * 2;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const grad = gctx.createRadialGradient(radius, radius, 2, radius, radius, radius);
    grad.addColorStop(0, `rgba(${rgb}, ${peakAlpha})`);
    grad.addColorStop(0.5, `rgba(${rgb}, ${peakAlpha * 0.45})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, radius * 2, radius * 2);
    return c;
  }

  private bakeSnowSprite(depth: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const w = 72;
    const h = 58;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;

    const halfW = TILE_WIDTH * 0.5;
    const halfH = TILE_HEIGHT * 0.5;
    const cx = w * 0.5;
    const baseTopY = 22;
    const lift = depth === 1 ? 5 : depth === 2 ? 12 : 20;

    // Soft ambient shadow beneath snowdrift
    g.fillStyle = 'rgba(12, 22, 38, 0.24)';
    g.beginPath();
    g.moveTo(cx, baseTopY + 1);
    g.lineTo(cx + halfW + 1, baseTopY + halfH + 2);
    g.lineTo(cx, baseTopY + halfH * 2 + 3);
    g.lineTo(cx - halfW - 1, baseTopY + halfH + 2);
    g.closePath();
    g.fill();

    // Sculpted lower snow skirt gradient (left-front & right-front soft slopes)
    const frontGrad = g.createLinearGradient(cx - halfW, baseTopY, cx + halfW, baseTopY + halfH * 2);
    frontGrad.addColorStop(0, '#c8ddf0');
    frontGrad.addColorStop(0.48, '#a6c2de');
    frontGrad.addColorStop(1, '#7f9fc2');

    g.fillStyle = frontGrad;
    g.beginPath();
    g.moveTo(cx - halfW + 1, baseTopY + halfH - lift * 0.65);
    g.quadraticCurveTo(cx - halfW * 0.45, baseTopY + halfH * 1.65, cx, baseTopY + halfH * 2);
    g.quadraticCurveTo(cx + halfW * 0.45, baseTopY + halfH * 1.65, cx + halfW - 1, baseTopY + halfH - lift * 0.65);
    g.lineTo(cx + halfW - 1, baseTopY + halfH);
    g.lineTo(cx, baseTopY + halfH * 2);
    g.lineTo(cx - halfW + 1, baseTopY + halfH);
    g.closePath();
    g.fill();

    // Organic pillowed top snow cap
    const topGrad = g.createLinearGradient(cx - 18, baseTopY - lift, cx + 18, baseTopY + halfH * 2 - lift);
    topGrad.addColorStop(0, '#ffffff');
    topGrad.addColorStop(0.55, depth >= 3 ? '#f4f9fe' : '#e7f2fc');
    topGrad.addColorStop(1, '#c3d9ee');

    g.fillStyle = topGrad;
    g.beginPath();
    g.moveTo(cx, baseTopY - lift);
    g.quadraticCurveTo(cx + halfW * 0.62, baseTopY + halfH * 0.35 - lift, cx + halfW - 1, baseTopY + halfH - lift * 0.65);
    g.quadraticCurveTo(cx + halfW * 0.5, baseTopY + halfH * 1.75 - lift * 0.4, cx, baseTopY + halfH * 2 - lift * 0.55);
    g.quadraticCurveTo(cx - halfW * 0.5, baseTopY + halfH * 1.75 - lift * 0.4, cx - halfW + 1, baseTopY + halfH - lift * 0.65);
    g.quadraticCurveTo(cx - halfW * 0.62, baseTopY + halfH * 0.35 - lift, cx, baseTopY - lift);
    g.closePath();
    g.fill();

    // Soft wind-sculpted ridge highlight
    g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    g.lineWidth = depth >= 3 ? 2 : 1.3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - 12, baseTopY + halfH * 0.65 - lift * 0.85);
    g.quadraticCurveTo(cx, baseTopY + halfH * 0.35 - lift, cx + 13, baseTopY + halfH * 0.7 - lift * 0.8);
    g.stroke();

    // Specular snow crystal flecks on deep snowbanks
    if (depth >= 2) {
      g.fillStyle = 'rgba(255, 255, 255, 0.9)';
      g.fillRect(cx - 8, baseTopY + halfH * 0.45 - lift * 0.8, 2, 2);
      g.fillRect(cx + 6, baseTopY + halfH * 0.9 - lift * 0.65, 2, 2);
      if (depth >= 3) {
        g.fillRect(cx + 1, baseTopY + halfH * 0.25 - lift * 0.9, 2.5, 2.5);
      }
    }

    return c;
  }

  private bakeCabinSprite(variant: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const w = 136;
    const h = 132;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;

    const cx = w * 0.5;
    const cy = 96;

    const roofPalettes = [
      { left: '#9e322a', right: '#6e211c', trim: '#521713' }, // Alpine Cedar Red
      { left: '#295d4a', right: '#1b4032', trim: '#143025' }, // Forest Spruce Slate
      { left: '#9b6424', right: '#6e4517', trim: '#4f300f' }, // Honey Oak Shingle
    ];
    const pal = roofPalettes[variant % roofPalettes.length];

    // Ground contact shadow
    g.fillStyle = 'rgba(8, 14, 26, 0.42)';
    g.beginPath();
    g.moveTo(cx - 46, cy + 2);
    g.lineTo(cx, cy + 24);
    g.lineTo(cx + 48, cy + 2);
    g.lineTo(cx, cy - 20);
    g.closePath();
    g.fill();

    // Stone foundation plinth (left & right)
    g.fillStyle = '#475569';
    g.beginPath();
    g.moveTo(cx - 42, cy - 1);
    g.lineTo(cx, cy + 20);
    g.lineTo(cx, cy + 13);
    g.lineTo(cx - 42, cy - 8);
    g.closePath();
    g.fill();

    g.fillStyle = '#334155';
    g.beginPath();
    g.moveTo(cx, cy + 20);
    g.lineTo(cx + 42, cy - 1);
    g.lineTo(cx + 42, cy - 8);
    g.lineTo(cx, cy + 13);
    g.closePath();
    g.fill();

    // Left timber log wall with gradient shading
    const leftWallGrad = g.createLinearGradient(cx - 42, cy - 38, cx, cy + 15);
    leftWallGrad.addColorStop(0, '#8a5d3f');
    leftWallGrad.addColorStop(1, '#6b452c');
    g.fillStyle = leftWallGrad;
    g.beginPath();
    g.moveTo(cx - 42, cy - 8);
    g.lineTo(cx, cy + 13);
    g.lineTo(cx, cy - 18);
    g.lineTo(cx - 42, cy - 39);
    g.closePath();
    g.fill();

    // Right timber log wall
    const rightWallGrad = g.createLinearGradient(cx, cy - 18, cx + 42, cy - 8);
    rightWallGrad.addColorStop(0, '#5a3a25');
    rightWallGrad.addColorStop(1, '#432919');
    g.fillStyle = rightWallGrad;
    g.beginPath();
    g.moveTo(cx, cy + 13);
    g.lineTo(cx + 42, cy - 8);
    g.lineTo(cx + 42, cy - 39);
    g.lineTo(cx, cy - 18);
    g.closePath();
    g.fill();

    // Horizontal log timber courses (groove lines)
    g.strokeStyle = 'rgba(34, 18, 10, 0.42)';
    g.lineWidth = 1.1;
    for (let row = 1; row <= 4; row++) {
      const yOff = row * 6.2;
      g.beginPath();
      g.moveTo(cx - 42, cy - 8 - yOff);
      g.lineTo(cx, cy + 13 - yOff);
      g.lineTo(cx + 42, cy - 8 - yOff);
      g.stroke();
    }

    // Stacked firewood pile by right foundation
    g.fillStyle = '#9a6b44';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(cx + 8 + i * 4.5, cy + 9 - i * 2.2, 2.3, 0, Math.PI * 2);
      g.fill();
    }

    // Recessed arched/timber Door
    g.fillStyle = '#2d1a10';
    g.beginPath();
    g.moveTo(cx - 10, cy + 8);
    g.lineTo(cx - 2, cy + 12);
    g.lineTo(cx - 2, cy - 7);
    g.lineTo(cx - 10, cy - 11);
    g.closePath();
    g.fill();
    g.fillStyle = '#fbbf24';
    g.fillRect(cx - 4, cy + 1, 1.5, 2); // brass doorknob

    // Warm multi-pane glowing windows (Left & Right)
    const drawWindow = (x1: number, y1: number, x2: number, y2: number) => {
      // Frame
      g.fillStyle = '#3b2416';
      g.beginPath();
      g.moveTo(x1 - 1, y1 + 1);
      g.lineTo(x2 + 1, y2 + 1);
      g.lineTo(x2 + 1, y2 - 13);
      g.lineTo(x1 - 1, y1 - 13);
      g.closePath();
      g.fill();

      // Warm interior glow gradient
      const wg = g.createLinearGradient(x1, y1 - 12, x2, y2);
      wg.addColorStop(0, '#fef08a');
      wg.addColorStop(1, '#f59e0b');
      g.fillStyle = wg;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.lineTo(x2, y2 - 11);
      g.lineTo(x1, y1 - 11);
      g.closePath();
      g.fill();

      // Mullion crossbars
      g.strokeStyle = '#4a2e1b';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5);
      g.lineTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 - 11);
      g.moveTo(x1, y1 - 5.5);
      g.lineTo(x2, y2 - 5.5);
      g.stroke();

      // Snow on windowsill
      g.strokeStyle = '#eef6fd';
      g.lineWidth = 2.2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x1 - 1, y1 + 1);
      g.lineTo(x2 + 1, y2 + 1);
      g.stroke();
    };

    drawWindow(cx - 31, cy - 11, cx - 17, cy - 4);
    drawWindow(cx + 17, cy - 4, cx + 31, cy - 11);

    // Pitched Shingle Roof (Left & Right)
    const roofLeftGrad = g.createLinearGradient(cx - 48, cy - 36, cx, cy - 58);
    roofLeftGrad.addColorStop(0, pal.left);
    roofLeftGrad.addColorStop(1, pal.trim);
    g.fillStyle = roofLeftGrad;
    g.beginPath();
    g.moveTo(cx - 49, cy - 36);
    g.lineTo(cx, cy - 12);
    g.lineTo(cx, cy - 55);
    g.lineTo(cx - 25, cy - 66);
    g.closePath();
    g.fill();

    g.fillStyle = pal.right;
    g.beginPath();
    g.moveTo(cx, cy - 12);
    g.lineTo(cx + 49, cy - 36);
    g.lineTo(cx + 25, cy - 66);
    g.lineTo(cx, cy - 55);
    g.closePath();
    g.fill();

    // Shingle course lines
    g.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    g.lineWidth = 1;
    for (let s = 1; s <= 3; s++) {
      const t = s * 0.25;
      g.beginPath();
      g.moveTo(cx - 48 + t * 24, cy - 36 - t * 30);
      g.lineTo(cx, cy - 12 - t * 43);
      g.lineTo(cx + 48 - t * 24, cy - 36 - t * 30);
      g.stroke();
    }

    // Thick organic snow pillowing over the upper roof & eaves
    const roofSnowGrad = g.createLinearGradient(cx - 40, cy - 65, cx + 40, cy - 25);
    roofSnowGrad.addColorStop(0, '#ffffff');
    roofSnowGrad.addColorStop(0.65, '#e2effa');
    roofSnowGrad.addColorStop(1, '#b6cde4');
    g.fillStyle = roofSnowGrad;
    g.beginPath();
    g.moveTo(cx - 49, cy - 37);
    g.quadraticCurveTo(cx - 25, cy - 26, cx, cy - 13);
    g.quadraticCurveTo(cx + 25, cy - 26, cx + 49, cy - 37);
    g.lineTo(cx + 44, cy - 42);
    g.quadraticCurveTo(cx + 25, cy - 66, cx, cy - 55);
    g.lineTo(cx - 25, cy - 66);
    g.quadraticCurveTo(cx - 38, cy - 50, cx - 49, cy - 37);
    g.closePath();
    g.fill();

    // Subtle hanging icicles under eaves
    g.fillStyle = 'rgba(219, 234, 254, 0.85)';
    for (let ix = -36; ix <= 36; ix += 9) {
      if (Math.abs(ix) < 5) continue;
      const iy = cy - 13 - Math.abs(ix) * 0.49;
      const icicleH = 4 + ((Math.abs(ix) * 3) % 4);
      g.beginPath();
      g.moveTo(cx + ix - 1.5, iy);
      g.lineTo(cx + ix + 1.5, iy);
      g.lineTo(cx + ix, iy + icicleH);
      g.closePath();
      g.fill();
    }

    // Stone brick chimney
    g.fillStyle = '#7c3f35';
    g.fillRect(cx + 9, cy - 72, 10, 22);
    g.fillStyle = '#5c2c24';
    g.fillRect(cx + 15, cy - 72, 4, 22);
    // Chimney mortar stones
    g.fillStyle = 'rgba(255, 255, 255, 0.16)';
    g.fillRect(cx + 10, cy - 67, 4, 3);
    g.fillRect(cx + 11, cy - 61, 5, 3);
    // Snow cap on chimney
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.roundRect(cx + 7.5, cy - 75, 13, 4.5, 2);
    g.fill();

    return c;
  }

  private bakePineSprite(variant: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const w = 68;
    const h = 84;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;

    const bx = w * 0.5;
    const by = h - 10;
    const scale = 0.92 + variant * 0.08;

    // Soft dappled shadow
    g.fillStyle = 'rgba(8, 15, 28, 0.34)';
    g.beginPath();
    g.ellipse(bx + 2, by + 3, 17 * scale, 8 * scale, 0, 0, Math.PI * 2);
    g.fill();

    // Furrowed pine bark trunk
    const trunkGrad = g.createLinearGradient(bx - 4, by - 14, bx + 4, by);
    trunkGrad.addColorStop(0, '#5a3a26');
    trunkGrad.addColorStop(1, '#362115');
    g.fillStyle = trunkGrad;
    g.fillRect(bx - 3.5, by - 12, 7, 13);

    // 4 Organic layered evergreen boughs (feathered needle clusters + snow caps)
    const tiers = [
      { y: by - 8, w: 22 * scale, h: 19 * scale },
      { y: by - 21 * scale, w: 18 * scale, h: 17 * scale },
      { y: by - 33 * scale, w: 14 * scale, h: 15 * scale },
      { y: by - 44 * scale, w: 9.5 * scale, h: 14 * scale },
    ];

    for (const tier of tiers) {
      const bGrad = g.createLinearGradient(bx - tier.w, tier.y, bx + tier.w, tier.y);
      bGrad.addColorStop(0, '#245c48');
      bGrad.addColorStop(0.55, '#194536');
      bGrad.addColorStop(1, '#102e24');
      g.fillStyle = bGrad;

      // Feathered irregular pine silhouette
      g.beginPath();
      g.moveTo(bx, tier.y - tier.h);
      g.lineTo(bx + tier.w * 0.55, tier.y - tier.h * 0.45);
      g.lineTo(bx + tier.w, tier.y);
      g.quadraticCurveTo(bx + tier.w * 0.45, tier.y + 3, bx + tier.w * 0.25, tier.y + 1);
      g.quadraticCurveTo(bx, tier.y + 4, bx - tier.w * 0.25, tier.y + 1);
      g.quadraticCurveTo(bx - tier.w * 0.55, tier.y + 3, bx - tier.w, tier.y);
      g.lineTo(bx - tier.w * 0.55, tier.y - tier.h * 0.45);
      g.closePath();
      g.fill();

      // Clumped snow resting on upper boughs
      const sGrad = g.createLinearGradient(bx - tier.w * 0.6, tier.y - tier.h, bx + tier.w * 0.5, tier.y - tier.h * 0.2);
      sGrad.addColorStop(0, '#ffffff');
      sGrad.addColorStop(1, '#c3d9ee');
      g.fillStyle = sGrad;
      g.beginPath();
      g.moveTo(bx, tier.y - tier.h);
      g.quadraticCurveTo(bx + tier.w * 0.42, tier.y - tier.h * 0.62, bx + tier.w * 0.68, tier.y - tier.h * 0.3);
      g.quadraticCurveTo(bx + tier.w * 0.25, tier.y - tier.h * 0.46, bx, tier.y - tier.h * 0.34);
      g.quadraticCurveTo(bx - tier.w * 0.25, tier.y - tier.h * 0.46, bx - tier.w * 0.68, tier.y - tier.h * 0.3);
      g.quadraticCurveTo(bx - tier.w * 0.42, tier.y - tier.h * 0.62, bx, tier.y - tier.h);
      g.closePath();
      g.fill();
    }

    return c;
  }

  private ensureSprites(): void {
    if (!this.amberGlowSprite) {
      this.amberGlowSprite = this.createGlowSprite(64, '251, 191, 36', 0.38);
      this.cyanGlowSprite = this.createGlowSprite(22, '56, 189, 248', 0.45);
      this.orangeGlowSprite = this.createGlowSprite(22, '251, 146, 60', 0.45);
    }
    if (this.snowSprites.length === 0) {
      for (let d = 1; d <= 3; d++) {
        const s = this.bakeSnowSprite(d);
        if (s) this.snowSprites.push(s);
      }
    }
    if (this.cabinSprites.length === 0) {
      for (let v = 0; v < 3; v++) {
        const c = this.bakeCabinSprite(v);
        if (c) this.cabinSprites.push(c);
      }
    }
    if (this.pineSprites.length === 0) {
      for (let v = 0; v < 3; v++) {
        const p = this.bakePineSprite(v);
        if (p) this.pineSprites.push(p);
      }
    }
  }

  public resetEffects(): void {
    for (const p of this.particles) p.active = false;
    for (const pop of this.popups) pop.active = false;
    this.terrainCacheKey = '';
  }

  private ensureTerrainCache(config: DistrictConfig, tiles: TileData[][]): void {
    const N = tiles.length;
    const key = `${config.id}|${N}|v2`;
    if (this.terrainCache && this.terrainCacheKey === key) return;
    if (typeof document === 'undefined') return;

    const halfW = TILE_WIDTH * 0.5;
    const halfH = TILE_HEIGHT * 0.5;
    const pad = 44;
    const w = N * TILE_WIDTH + pad * 2;
    const h = N * TILE_HEIGHT + pad * 2;
    const originX = N * halfW + pad;
    const originY = pad;

    const c = this.terrainCache ?? document.createElement('canvas');
    c.width = w;
    c.height = h;
    const tctx = c.getContext('2d');
    if (!tctx) return;

    for (let diag = 0; diag <= (N - 1) * 2; diag++) {
      for (let gx = 0; gx < N; gx++) {
        const gy = diag - gx;
        if (gy < 0 || gy >= N) continue;
        const t = tiles[gy][gx];
        const { sx, sy } = isoToScreen(gx, gy);
        const dx = sx + originX;
        const dy = sy + originY;

        this.drawDiamondPath(tctx, dx, dy, halfW, halfH);

        if (t.ground === 'road') {
          const baseGrad = tctx.createLinearGradient(dx - halfW, dy, dx + halfW, dy + halfH * 2);
          baseGrad.addColorStop(0, '#3a4659');
          baseGrad.addColorStop(1, '#2b3545');
          tctx.fillStyle = baseGrad;
        } else if (t.ground === 'plaza') {
          const pGrad = tctx.createLinearGradient(dx - halfW, dy, dx + halfW, dy + halfH * 2);
          pGrad.addColorStop(0, '#516075');
          pGrad.addColorStop(1, '#3e4a5c');
          tctx.fillStyle = pGrad;
        } else if (t.ground === 'porch') {
          const porchGrad = tctx.createLinearGradient(dx - halfW, dy, dx + halfW, dy + halfH * 2);
          porchGrad.addColorStop(0, '#785a47');
          porchGrad.addColorStop(1, '#5d4435');
          tctx.fillStyle = porchGrad;
        } else {
          const mGrad = tctx.createLinearGradient(dx - halfW, dy, dx + halfW, dy + halfH * 2);
          mGrad.addColorStop(0, '#22384e');
          mGrad.addColorStop(1, '#192b3d');
          tctx.fillStyle = mGrad;
        }
        tctx.fill();

        // Mortar seam & frost edge
        tctx.strokeStyle = 'rgba(10, 18, 30, 0.34)';
        tctx.lineWidth = 1;
        tctx.stroke();

        // Cobblestone pavers & natural stone variation on roads & plaza
        if (t.ground === 'road' || t.ground === 'plaza') {
          const stones = [
            [-11, 13, 7, 3.5, '#46546a'],
            [2, 11, 8, 4, '#3f4c61'],
            [-3, 19, 9, 4, '#4b5970'],
            [11, 17, 6.5, 3, '#384457'],
          ] as const;
          for (const [ox, oy, rx, ry, col] of stones) {
            tctx.fillStyle = col;
            tctx.beginPath();
            tctx.ellipse(dx + ox, dy + oy, rx, ry, 0, 0, Math.PI * 2);
            tctx.fill();
            tctx.strokeStyle = 'rgba(20, 28, 42, 0.35)';
            tctx.lineWidth = 0.7;
            tctx.stroke();
          }
        } else if (t.ground === 'porch') {
          // Warm dressed flagstone slabs
          tctx.strokeStyle = 'rgba(44, 28, 18, 0.4)';
          tctx.lineWidth = 1;
          tctx.beginPath();
          tctx.moveTo(dx - 15, dy + halfH * 0.55);
          tctx.lineTo(dx + 15, dy + halfH * 1.45);
          tctx.moveTo(dx + 15, dy + halfH * 0.55);
          tctx.lineTo(dx - 15, dy + halfH * 1.45);
          tctx.stroke();
        } else {
          // Frost-dusted evergreen ground needles
          tctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
          tctx.beginPath();
          tctx.ellipse(dx + ((gx * 7) % 9) - 4, dy + halfH, 6, 3, 0, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    }

    this.terrainCache = c;
    this.terrainCacheKey = key;
    this.terrainOriginX = originX;
    this.terrainOriginY = originY;
  }

  public spawnParticle(
    kind: ParticleKind,
    gx: number,
    gy: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    color: string
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    const { sx, sy } = isoToScreen(gx, gy);
    slot.active = true;
    slot.kind = kind;
    slot.x = sx;
    slot.y = sy;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = life;
    slot.maxLife = life;
    slot.size = size;
    slot.color = color;
  }

  public spawnSnowBurst(gx: number, gy: number, count: number, heavy: boolean): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (heavy ? 58 : 34) + Math.random() * 55;
      this.spawnParticle(
        'snow',
        gx + (Math.random() - 0.5) * 0.4,
        gy + (Math.random() - 0.5) * 0.4,
        4 + Math.random() * 5,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.55,
        55 + Math.random() * 65,
        0.42 + Math.random() * 0.35,
        heavy ? 3.5 + Math.random() * 2.5 : 2.2 + Math.random() * 2,
        Math.random() < 0.35 ? '#d8ecff' : '#ffffff'
      );
    }
  }

  public spawnSaltBurst(gx: number, gy: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 70 + Math.random() * 85;
      this.spawnParticle(
        'ember',
        gx,
        gy,
        6,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.55,
        45 + Math.random() * 50,
        0.5 + Math.random() * 0.3,
        3 + Math.random() * 2.5,
        i % 2 === 0 ? '#fbbf24' : '#fef08a'
      );
    }
  }

  public spawnCrystalBurst(gx: number, gy: number): void {
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 60;
      this.spawnParticle(
        'crystal',
        gx,
        gy,
        10,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.55,
        70 + Math.random() * 50,
        0.55 + Math.random() * 0.25,
        3 + Math.random() * 2,
        i % 2 === 0 ? '#38bdf8' : '#e0f2fe'
      );
    }
  }

  public spawnPopup(gx: number, gy: number, text: string, color: string): void {
    const slot = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % POPUP_POOL_SIZE;
    const { sx, sy } = isoToScreen(gx, gy);
    slot.active = true;
    slot.sx = sx;
    slot.sy = sy - 22;
    slot.text = text;
    slot.color = color;
    slot.life = 0.95;
    slot.maxLife = 0.95;
  }

  public updateEffects(dt: number, timeSec: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind === 'smoke') {
        p.vx += Math.sin(timeSec * 2 + i) * 6 * dt;
        p.size += 5 * dt;
      } else {
        p.vz -= 210 * dt;
        if (p.z < 0) {
          p.z = 0;
          p.vx *= 0.6;
          p.vy *= 0.6;
          p.vz = 0;
        }
      }
    }

    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.life -= dt;
      pop.sy -= 28 * dt;
      if (pop.life <= 0) {
        pop.active = false;
      }
    }

    for (let i = 0; i < AMBIENT_SNOW_COUNT; i++) {
      const s = this.ambientSnow[i];
      s.y += s.speed * dt;
      s.x += Math.sin(timeSec * 0.9 + s.drift) * 0.015 * dt;
      if (s.y > 1.02) {
        s.y = -0.02;
        s.x = (s.x + 0.37) % 1;
      }
      if (s.x > 1.02) s.x -= 1.04;
      if (s.x < -0.02) s.x += 1.04;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: DistrictConfig,
    tiles: TileData[][],
    quests: VillagerQuest[],
    player: PlayerEntity,
    bladeLevel: number,
    camX: number,
    camY: number,
    shakeX: number,
    shakeY: number,
    timeSec: number,
    isTitle: boolean
  ): void {
    this.ensureSprites();

    // 1. Cached Twilight sky backdrop
    const skyKey = `${height}|${config.skyTop}|${config.skyBottom}`;
    if (!this.cachedSkyGrad || this.cachedSkyKey !== skyKey) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, config.skyTop);
      grad.addColorStop(1, config.skyBottom);
      this.cachedSkyGrad = grad;
      this.cachedSkyKey = skyKey;
    }
    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(0, 0, width, height);

    if (config.timeOfDay === 'aurora') {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.07)';
      ctx.fillRect(0, height * 0.06, width, height * 0.28);
    }

    ctx.save();
    const offsetX = Math.round(width * 0.5 - camX + shakeX);
    const offsetY = Math.round(height * 0.5 - camY + shakeY);
    ctx.translate(offsetX, offsetY);

    const N = tiles.length;
    const halfW = TILE_WIDTH * 0.5;
    const halfH = TILE_HEIGHT * 0.5;

    // 2. Blit textured cobblestone/flagstone ground terrain + sculpted snowdrifts
    this.ensureTerrainCache(config, tiles);
    if (this.terrainCache) {
      ctx.drawImage(this.terrainCache, -this.terrainOriginX, -this.terrainOriginY);
    }

    for (let diag = 0; diag <= (N - 1) * 2; diag++) {
      for (let gx = 0; gx < N; gx++) {
        const gy = diag - gx;
        if (gy < 0 || gy >= N) continue;
        const t = tiles[gy][gx];
        const { sx, sy } = isoToScreen(gx, gy);

        if (
          sx + offsetX < -90 ||
          sx + offsetX > width + 90 ||
          sy + offsetY < -110 ||
          sy + offsetY > height + 90
        ) {
          continue;
        }

        this.drawDynamicTileOverlays(ctx, sx, sy, halfW, halfH, t, quests, timeSec);

        if (t.snowDepth > 0 && !t.solid) {
          const sprite = this.snowSprites[Math.min(2, t.snowDepth - 1)];
          if (sprite) {
            ctx.drawImage(sprite, sx - 36, sy - 22);
          }
        }
      }
    }

    // 3. Sorted Painterly Props, Pickups & Tractor
    const playerDiag = player.x + player.y;
    let playerDrawn = false;

    for (let diag = 0; diag <= (N - 1) * 2; diag++) {
      if (!playerDrawn && playerDiag <= diag + 0.5) {
        this.drawTractor(ctx, player, bladeLevel, config.lanternGlow, timeSec);
        playerDrawn = true;
      }

      for (let gx = 0; gx < N; gx++) {
        const gy = diag - gx;
        if (gy < 0 || gy >= N) continue;
        const t = tiles[gy][gx];
        const { sx, sy } = isoToScreen(gx, gy);

        if (
          sx + offsetX < -130 ||
          sx + offsetX > width + 130 ||
          sy + offsetY < -160 ||
          sy + offsetY > height + 140
        ) {
          continue;
        }

        if (t.prop === 'cabin') {
          const q = quests.find((item) => item.gx === gx && item.gy === gy);
          this.drawCabin(ctx, sx, sy, t.cabinVariant, q, timeSec);
        } else if (t.prop === 'pine') {
          const pSprite = this.pineSprites[(gx * 13 + gy * 7) % 3];
          if (pSprite) {
            ctx.drawImage(pSprite, sx - 34, sy + TILE_HEIGHT * 0.55 - 74);
          }
        } else if (t.prop === 'lantern') {
          this.drawLantern(ctx, sx, sy, config.lanternGlow, timeSec);
        } else if (t.prop === 'snowman') {
          this.drawSnowman(ctx, sx, sy);
        }

        if (t.pickup === 'crystal') {
          this.drawPickupCrystal(ctx, sx, sy, timeSec, gx + gy);
        } else if (t.pickup === 'cocoa') {
          this.drawPickupCocoa(ctx, sx, sy, timeSec, gx + gy);
        }
      }
    }

    if (!playerDrawn) {
      this.drawTractor(ctx, player, bladeLevel, config.lanternGlow, timeSec);
    }

    // 4. Pooled World Particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.4 : alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Floating score & combo popups
    if (!isTitle) {
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < POPUP_POOL_SIZE; i++) {
        const pop = this.popups[i];
        if (!pop.active) continue;
        const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(10, 18, 30, 0.9)';
        ctx.strokeText(pop.text, pop.sx, pop.sy);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.sx, pop.sy);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // 6. Batched ambient drifting snow
    ctx.fillStyle = 'rgba(240, 248, 255, 0.52)';
    ctx.beginPath();
    for (let i = 0; i < AMBIENT_SNOW_COUNT; i++) {
      const s = this.ambientSnow[i];
      const sx = s.x * width;
      const sy = s.y * height;
      ctx.moveTo(sx + s.r, sy);
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  private drawDiamondPath(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    halfW: number,
    halfH: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + halfW, sy + halfH);
    ctx.lineTo(sx, sy + halfH * 2);
    ctx.lineTo(sx - halfW, sy + halfH);
    ctx.closePath();
  }

  private drawDynamicTileOverlays(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    halfW: number,
    halfH: number,
    t: TileData,
    quests: VillagerQuest[],
    timeSec: number
  ): void {
    // Dual tire tracks on recently plowed pavement
    if (t.tireTrack > 0.05 && t.snowDepth === 0) {
      ctx.strokeStyle = `rgba(14, 21, 34, ${0.28 * t.tireTrack})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 11, sy + halfH - 4);
      ctx.lineTo(sx + 9, sy + halfH + 2);
      ctx.moveTo(sx - 6, sy + halfH + 2);
      ctx.lineTo(sx + 13, sy + halfH + 7);
      ctx.stroke();
    }

    // Black ice sheen
    if (t.isIcy && t.snowDepth <= 1) {
      this.drawDiamondPath(ctx, sx, sy, halfW - 3, halfH - 1.5);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Active quest porch outline
    if (t.questId && t.snowDepth > 0) {
      const q = quests.find((item) => item.id === t.questId);
      if (q && !q.completed) {
        const pulse = 0.42 + 0.3 * Math.sin(timeSec * 3.5);
        this.drawDiamondPath(ctx, sx, sy + 1, halfW - 2, halfH - 1);
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    if (t.clearedFlash > 0.02) {
      this.drawDiamondPath(ctx, sx, sy, halfW, halfH);
      ctx.fillStyle = `rgba(254, 243, 199, ${t.clearedFlash * 0.32})`;
      ctx.fill();
    }
  }

  private drawCabin(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    variant: number,
    quest: VillagerQuest | undefined,
    timeSec: number
  ): void {
    const cx = sx;
    const cy = sy + TILE_HEIGHT;

    if (this.amberGlowSprite) {
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.amberGlowSprite, cx - 72, cy - 62, 144, 144);
      ctx.globalAlpha = 1;
    }

    const cSprite = this.cabinSprites[variant % this.cabinSprites.length];
    if (cSprite) {
      ctx.drawImage(cSprite, cx - 68, cy - 96);
    }

    // Chimney smoke puff
    if (Math.sin(timeSec * 3.1 + sx) > 0.88 && Math.random() < 0.25) {
      this.particles[this.particleCursor] = {
        active: true,
        kind: 'smoke',
        x: cx + 14,
        y: cy - 76,
        z: 0,
        vx: 8 + Math.random() * 6,
        vy: -18 - Math.random() * 8,
        vz: 0,
        life: 1.4,
        maxLife: 1.4,
        size: 3.5,
        color: '#dbeafe',
      };
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    }

    if (quest?.completed) {
      const bob = Math.sin(timeSec * 4) * 2.5;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, cy - 82 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawLantern(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    lanternGlow: number,
    timeSec: number
  ): void {
    const bx = sx;
    const by = sy + TILE_HEIGHT * 0.55;
    const flicker = 0.92 + Math.sin(timeSec * 6 + sx) * 0.08;

    if (this.amberGlowSprite) {
      const rad = 58 * lanternGlow;
      ctx.globalAlpha = Math.min(1, lanternGlow * flicker);
      ctx.drawImage(this.amberGlowSprite, bx - rad, by - 20 - rad, rad * 2, rad * 2);
      ctx.globalAlpha = 1;
    }

    // Stone base + cast-iron fluted post
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx - 4, by - 4, 8, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 2, by - 30, 4, 27);

    // Lantern glass cage & glowing core
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx - 3.5, by - 36, 7, 7);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx - 3.5, by - 36, 7, 7);

    // Copper cap
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(bx - 6, by - 36);
    ctx.lineTo(bx + 6, by - 36);
    ctx.lineTo(bx, by - 42);
    ctx.closePath();
    ctx.fill();
  }

  private drawSnowman(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
    const bx = sx;
    const by = sy + TILE_HEIGHT * 0.52;

    ctx.fillStyle = 'rgba(8, 15, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(bx, by + 2, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shaded snowball torso
    ctx.fillStyle = '#d8e6f3';
    ctx.beginPath();
    ctx.arc(bx, by - 6, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx - 1.5, by - 7.5, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by - 17, 5.8, 0, Math.PI * 2);
    ctx.fill();

    // Twig arms
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by - 8);
    ctx.lineTo(bx - 13, by - 13);
    ctx.moveTo(bx + 7, by - 8);
    ctx.lineTo(bx + 13, by - 13);
    ctx.stroke();

    // Woven red scarf + wool beanie
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(bx - 5.5, by - 12);
    ctx.lineTo(bx + 5.5, by - 12);
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(bx, by - 21, 5, Math.PI, 0);
    ctx.fill();

    // Carrot nose
    ctx.fillStyle = '#f97316';
    ctx.fillRect(bx + 4, by - 18, 4.5, 2);
  }

  private drawPickupCrystal(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    timeSec: number,
    seed: number
  ): void {
    const bob = Math.sin(timeSec * 3.8 + seed) * 3.5;
    const cx = sx;
    const cy = sy + TILE_HEIGHT * 0.45 - 12 + bob;

    if (this.cyanGlowSprite) {
      ctx.drawImage(this.cyanGlowSprite, cx - 22, cy - 22);
    }

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 7.5, cy);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(cx - 7.5, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 7.5, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - 3, cy - 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx - 7.5, cy);
    ctx.lineTo(cx - 2, cy - 2);
    ctx.closePath();
    ctx.fill();
  }

  private drawPickupCocoa(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    timeSec: number,
    seed: number
  ): void {
    const bob = Math.sin(timeSec * 3.4 + seed) * 3;
    const cx = sx;
    const cy = sy + TILE_HEIGHT * 0.45 - 11 + bob;

    if (this.orangeGlowSprite) {
      ctx.drawImage(this.orangeGlowSprite, cx - 22, cy - 22);
    }

    ctx.fillStyle = '#d94e41';
    ctx.beginPath();
    ctx.roundRect(cx - 5.5, cy - 5.5, 11, 11.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(cx - 5.5, cy - 7.5, 11, 3.2, 1.5);
    ctx.fill();

    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 0.5, 3, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 10);
    ctx.quadraticCurveTo(cx + 2, cy - 14, cx - 1, cy - 18);
    ctx.stroke();
  }

  private drawTractor(
    ctx: CanvasRenderingContext2D,
    player: PlayerEntity,
    bladeLevel: number,
    lanternGlow: number,
    timeSec: number
  ): void {
    const { sx, sy } = isoToScreen(player.x - 0.5, player.y - 0.5);
    const cx = sx;
    const cy = sy + TILE_HEIGHT * 0.55;

    const dirGx = Math.cos(player.angle);
    const dirGy = Math.sin(player.angle);
    const screenDx = (dirGx - dirGy) * 0.86;
    const screenDy = (dirGx + dirGy) * 0.45;
    const len = Math.hypot(screenDx, screenDy) || 1;
    const nx = screenDx / len;
    const ny = screenDy / len;
    const px = -ny;
    const py = nx;

    if (lanternGlow > 0.35) {
      const coneLen = 88;
      ctx.fillStyle = `rgba(254, 240, 138, ${0.14 * lanternGlow})`;
      ctx.beginPath();
      ctx.moveTo(cx + nx * 10, cy - 6 + ny * 10);
      ctx.lineTo(cx + nx * coneLen + px * 28, cy - 6 + ny * coneLen + py * 15);
      ctx.lineTo(cx + nx * coneLen - px * 28, cy - 6 + ny * coneLen - py * 15);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(254, 240, 138, ${0.18 * lanternGlow})`;
      ctx.beginPath();
      ctx.moveTo(cx + nx * 10, cy - 6 + ny * 10);
      ctx.lineTo(cx + nx * (coneLen * 0.5) + px * 16, cy - 6 + ny * (coneLen * 0.5) + py * 9);
      ctx.lineTo(cx + nx * (coneLen * 0.5) - px * 16, cy - 6 + ny * (coneLen * 0.5) - py * 9);
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);
    const bob = Math.sin(player.distMoved * 7) * 1.3;
    ctx.scale(player.squashX, player.squashY);

    // Soft tire contact shadow
    ctx.fillStyle = 'rgba(8, 14, 26, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 21, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Heavy treaded rubber wheels with steel rims
    const wheelOffsets = [
      [px * 9 - nx * 5, py * 6 - ny * 4 - 2, 6],
      [-px * 9 - nx * 5, -py * 6 - ny * 4 - 2, 6],
      [px * 8 + nx * 7, py * 5 + ny * 4 - 2, 4.8],
      [-px * 8 + nx * 7, -py * 5 + ny * 4 - 2, 4.8],
    ] as const;
    for (const [wx, wy, wr] of wheelOffsets) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(wx, wy, wr * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curved steel fender & tractor engine hood
    const hoodColor =
      player.hitFlash > 0 ? '#ffffff' : player.boostTimer > 0 ? '#f59e0b' : '#c53d32';
    ctx.fillStyle = hoodColor;
    ctx.beginPath();
    ctx.ellipse(0, -8 + bob, 15, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Metallic hood stripe & grille
    ctx.fillStyle = '#f5efe6';
    ctx.beginPath();
    ctx.ellipse(nx * 5, -9 + ny * 3 + bob, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Exhaust stack
    ctx.fillStyle = '#334155';
    ctx.fillRect(-nx * 6 + px * 4 - 1.5, -23 + bob, 3, 12);

    // Glass cabin with sky reflection
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#93c5fd';
    ctx.beginPath();
    ctx.roundRect(-7 - nx * 2, -21 + bob, 14, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(-5 - nx * 2, -19 + bob, 5, 7);
    ctx.strokeStyle = '#f5efe6';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cab roof
    ctx.fillStyle = '#f5efe6';
    ctx.beginPath();
    ctx.roundRect(-8.5 - nx * 2, -24 + bob, 17, 4.2, 2);
    ctx.fill();

    // Rotating amber roof beacon
    const beaconPulse = 0.58 + 0.42 * Math.sin(timeSec * 12);
    ctx.fillStyle = `rgba(251, 191, 36, ${beaconPulse})`;
    ctx.beginPath();
    ctx.arc(-nx * 2, -26 + bob, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Hydraulic arms connecting chassis to V-blade
    const bx = nx * 16;
    const by = ny * 10 - 5 + bob;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(nx * 6 + px * 4, -5 + bob);
    ctx.lineTo(bx + px * 5, by);
    ctx.moveTo(nx * 6 - px * 4, -5 + bob);
    ctx.lineTo(bx - px * 5, by);
    ctx.stroke();

    // Curved Steel & Brass Moldboard V-Blade
    const bladeHalfSpan = 13.5 + (bladeLevel - 1) * 3.5;
    const b1x = bx + px * bladeHalfSpan - nx * 4;
    const b1y = by + py * bladeHalfSpan * 0.65 - ny * 4;
    const b2x = bx - px * bladeHalfSpan - nx * 4;
    const b2y = by - py * bladeHalfSpan * 0.65 - ny * 4;

    ctx.strokeStyle = bladeLevel >= 3 ? '#f59e0b' : '#cbd5e1';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.lineTo(bx + nx * 3.5, by + ny * 2.5);
    ctx.lineTo(b2x, b2y);
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}
