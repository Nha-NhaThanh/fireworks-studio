import { FireworkEvent, SmokePuff } from '../types/firework';
import { FireworkParticle } from '../models/FireworkParticle';
import { RocketRenderState } from '../models/FireworkRocket';

export interface RenderOptions {
  width: number;
  height: number;
  backgroundImage: HTMLImageElement | null;
  events: FireworkEvent[];
  selectedEventIds: Set<string>;
  showTrajectories: boolean;
  showLaunchers: boolean;
  isViewMode: boolean;
  rockets: readonly RocketRenderState[];
  particles: readonly FireworkParticle[];
  smokePuffs: readonly SmokePuff[];
  flashes: ReadonlyArray<{
    x: number;
    y: number;
    radius: number;
    color: string;
    alpha: number;
  }>;
}

export class FireworkRenderer {
  static render(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
    const { width, height } = opts;
    ctx.save();

    // 1. Sky / Background
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, '#070913');
    skyGrad.addColorStop(0.65, '#0d1324');
    skyGrad.addColorStop(1, '#141a2e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    if (opts.backgroundImage && opts.backgroundImage.complete && opts.backgroundImage.naturalWidth > 0) {
      const img = opts.backgroundImage;
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const offsetX = (width - drawW) * 0.5;
      const offsetY = (height - drawH) * 0.5;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      // Slight night dimming overlay so fireworks pop clearly
      ctx.fillStyle = 'rgba(6, 9, 18, 0.32)';
      ctx.fillRect(0, 0, width, height);
    } else {
      // Subtle horizon silhouette & stars
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 45; i++) {
        const sx = ((i * 197) % 100) * (width / 100);
        const sy = ((i * 89) % 58) * (height / 100);
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      ctx.fillStyle = '#090c14';
      ctx.fillRect(0, height * 0.94, width, height * 0.06);
    }

    // 2. Smoke puffs
    for (const s of opts.smokePuffs) {
      if (s.alpha <= 0.005) continue;
      const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(180, 190, 210, ${s.alpha})`);
      grad.addColorStop(1, 'rgba(180, 190, 210, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Trajectory Guides & Launcher Pads (Editor overlay)
    if (opts.showTrajectories || opts.showLaunchers) {
      for (const ev of opts.events) {
        const isSelected = opts.selectedEventIds.has(ev.id);
        const lx = (ev.launcherX / 100) * width;
        const ly = (ev.launcherY / 100) * height;
        const ex = (ev.explosionX / 100) * width;
        const ey = (ev.explosionY / 100) * height;

        if (opts.showTrajectories) {
          const midX = (lx + ex) * 0.5 + (ev.curveOffset / 100) * width;
          const midY = Math.min(ly, ey) - Math.abs(ex - lx) * 0.12 - 25;

          ctx.save();
          ctx.setLineDash(isSelected ? [6, 4] : [3, 6]);
          ctx.strokeStyle = isSelected
            ? 'rgba(124, 92, 252, 0.85)'
            : 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.quadraticCurveTo(midX, midY, ex, ey);
          ctx.stroke();
          ctx.restore();

          // Target marker
          if (!opts.isViewMode || isSelected) {
            ctx.save();
            ctx.strokeStyle = isSelected ? '#a78bfa' : ev.primaryColor;
            ctx.globalAlpha = isSelected ? 0.95 : 0.45;
            ctx.lineWidth = isSelected ? 2 : 1.2;
            ctx.beginPath();
            ctx.arc(ex, ey, isSelected ? 9 : 5, 0, Math.PI * 2);
            ctx.stroke();

            if (isSelected) {
              ctx.beginPath();
              ctx.moveTo(ex - 14, ey);
              ctx.lineTo(ex + 14, ey);
              ctx.moveTo(ex, ey - 14);
              ctx.lineTo(ex, ey + 14);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        if (opts.showLaunchers && !opts.isViewMode) {
          ctx.save();
          ctx.fillStyle = isSelected ? '#7c5cfc' : '#334155';
          ctx.strokeStyle = isSelected ? '#ddd6fe' : '#64748b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(lx - 7, ly - 5, 14, 9, 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Additive glow layer for rockets, flashes & particles
    ctx.globalCompositeOperation = 'lighter';

    // Active rockets in flight
    for (const r of opts.rockets) {
      if (r.trail.length > 1) {
        for (let i = 1; i < r.trail.length; i++) {
          const frac = i / r.trail.length;
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = frac * 0.75;
          ctx.lineWidth = 1.5 + frac * 2.2;
          ctx.beginPath();
          ctx.moveTo(r.trail[i - 1].x, r.trail[i - 1].y);
          ctx.lineTo(r.trail[i].x, r.trail[i].y);
          ctx.stroke();
        }
      }

      // Glowing rocket head
      ctx.globalAlpha = 1;
      const headGrad = ctx.createRadialGradient(r.x, r.y, 0.5, r.x, r.y, 11);
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(0.4, r.color);
      headGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Explosion initial flash
    for (const f of opts.flashes) {
      const grad = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
      grad.addColorStop(0.35, f.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Explosion particles & spark trails
    for (const p of opts.particles) {
      if (p.alpha <= 0.01) continue;
      const effectiveAlpha = Math.min(1, p.alpha * p.brightness);

      if (p.history.length > 1) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = effectiveAlpha * 0.45;
        ctx.lineWidth = Math.max(1, p.size * 0.75);
        ctx.beginPath();
        ctx.moveTo(p.history[0].x, p.history[0].y);
        for (let i = 1; i < p.history.length; i++) {
          ctx.lineTo(p.history[i].x, p.history[i].y);
        }
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalAlpha = effectiveAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      // Hot white core
      if (effectiveAlpha > 0.45) {
        ctx.globalAlpha = effectiveAlpha * 0.8;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
