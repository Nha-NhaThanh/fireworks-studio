import { FireworkEvent } from '../types/firework';

export interface RocketRenderState {
  eventId: string;
  x: number;            // canvas px
  y: number;            // canvas px
  prevX: number;
  prevY: number;
  progress: number;     // 0..1
  color: string;
  secondaryColor: string;
  brightness: number;
  trail: Array<{ x: number; y: number }>;
}

export class FireworkRocket {
  readonly event: FireworkEvent;

  constructor(event: FireworkEvent) {
    this.event = event;
  }

  /**
   * Computes quadratic Bezier position at normalized flight progress t in [0, 1].
   * Applies ease-out velocity curve so rocket decelerates naturally near apex.
   */
  evaluateAt(tRaw: number, width: number, height: number): RocketRenderState {
    const clamped = Math.max(0, Math.min(1, tRaw));
    // Ease-out quadratic for realistic deceleration against gravity
    const ease = 1 - Math.pow(1 - clamped, 1.45);

    const startX = (this.event.launcherX / 100) * width;
    const startY = (this.event.launcherY / 100) * height;
    const endX = (this.event.explosionX / 100) * width;
    const endY = (this.event.explosionY / 100) * height;

    const midX = (startX + endX) * 0.5 + (this.event.curveOffset / 100) * width;
    const midY = Math.min(startY, endY) - Math.abs(endX - startX) * 0.12 - 25;

    const pointAt = (u: number) => {
      const inv = 1 - u;
      return {
        x: inv * inv * startX + 2 * inv * u * midX + u * u * endX,
        y: inv * inv * startY + 2 * inv * u * midY + u * u * endY,
      };
    };

    const current = pointAt(ease);
    const prev = pointAt(Math.max(0, ease - 0.04));

    const trail: Array<{ x: number; y: number }> = [];
    const steps = 10;
    for (let i = steps; i >= 0; i--) {
      const u = Math.max(0, ease - (i / steps) * 0.16);
      trail.push(pointAt(u));
    }

    return {
      eventId: this.event.id,
      x: current.x,
      y: current.y,
      prevX: prev.x,
      prevY: prev.y,
      progress: clamped,
      color: this.event.primaryColor,
      secondaryColor: this.event.secondaryColor,
      brightness: this.event.brightness,
      trail,
    };
  }
}
