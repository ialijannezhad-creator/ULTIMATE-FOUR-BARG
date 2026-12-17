import {getConfig} from './constants';
import {SpriteAnimationState, SpriteRenderer} from './SpriteRenderer';
import {GraphicsQuality} from './storage';

export interface GoldParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FxCanvasState {
  particles: GoldParticle[];
  soorTimer: number;
  soorMaxTimer: number;
  soorLabel: string;
  soorAnim: SpriteAnimationState;
}

export function createSoorRenderer(): SpriteRenderer {
  return new SpriteRenderer({
    other: {
      imageUrl: 'fx_soor_medallion_other',
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 10,
      loop: true,
      contentBox: {x: 40, y: 44, width: 430, height: 422},
      anchor: 'center',
    },
  });
}

export function createInitialFxState(): FxCanvasState {
  return {
    particles: [],
    soorTimer: 0,
    soorMaxTimer: 1.9,
    soorLabel: 'SOOR! +5',
    soorAnim: {currentAction: 'other', currentFrame: 0, timer: 0},
  };
}

export function hasActiveFx(fx: FxCanvasState): boolean {
  return fx.soorTimer > 0 || fx.particles.length > 0;
}

export function spawnGoldParticles(
  fx: FxCanvasState,
  x: number,
  y: number,
  count: number,
  quality: GraphicsQuality,
  reducedMotion: boolean,
): void {
  if (reducedMotion || quality === 'low') return;
  const actual = quality === 'medium' ? Math.ceil(count * 0.45) : count;
  const palette = ['#f6d884', '#e8b94c', '#fff4cc', '#34d399', '#d4a84b'];
  for (let i = 0; i < actual; i++) {
    const angle = (Math.PI * 2 * i) / actual + (Math.random() - 0.5) * 0.45;
    const speed = 70 + Math.random() * 170;
    fx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.45,
      size: 2.5 + Math.random() * 4,
      color: palette[i % palette.length],
    });
  }
}

export function stepFxState(
  fx: FxCanvasState,
  soorRenderer: SpriteRenderer,
  dt: number,
  reducedMotion: boolean,
): void {
  if (fx.soorTimer > 0) {
    fx.soorTimer = Math.max(0, fx.soorTimer - dt);
    if (!reducedMotion) {
      fx.soorAnim = soorRenderer.getNextState(fx.soorAnim, dt);
    }
  }

  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;
    if (p.life >= p.maxLife) {
      fx.particles.splice(i, 1);
    }
  }
}

/**
 * Lightweight on-demand VFX draw — runs ONLY while particles or Soor burst are active!
 */
export function drawFxOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  assets: Record<string, HTMLImageElement | null>,
  soorRenderer: SpriteRenderer,
  fx: FxCanvasState,
): void {
  ctx.clearRect(0, 0, w, h);

  // Gold particles
  for (const p of fx.particles) {
    const alpha = Math.max(0, 1 - p.life / Math.max(0.01, p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0, p.size * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Celebratory Soor Medallion Burst
  if (fx.soorTimer > 0) {
    const ratio = fx.soorTimer / Math.max(0.01, fx.soorMaxTimer);
    const alpha = Math.min(1, ratio * 2.4, (1 - ratio) * 6 + 0.15);
    const scale = 0.85 + Math.sin(Math.min(1, 1 - ratio) * Math.PI) * 0.22;
    const soorSize = Math.min(w * 0.52, getConfig('assetSoorSize')) * scale;
    const cx = w * 0.5;
    const cy = h * 0.48;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    soorRenderer.draw(
      ctx,
      fx.soorAnim,
      cx - soorSize / 2,
      cy - soorSize / 2,
      soorSize,
      soorSize,
      assets,
      false,
    );

    ctx.font = '900 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 16, 20, 0.92)';
    ctx.strokeText(fx.soorLabel, cx, cy + soorSize * 0.46);
    ctx.fillStyle = '#fde08d';
    ctx.fillText(fx.soorLabel, cx, cy + soorSize * 0.46);
    ctx.restore();
  }
}
