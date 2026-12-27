import { FireworkParticle } from '../models/FireworkParticle';
import { SmokePuff } from '../types/firework';

export class FireworkPhysics {
  static stepParticle(p: FireworkParticle, dt: number): void {
    p.recordTrail();
    const dragFactor = Math.pow(p.drag, dt * 60);
    p.vx *= dragFactor;
    p.vy = p.vy * dragFactor + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life += dt;

    const remaining = Math.max(0, 1 - p.progress);
    const twinkleMod = p.twinkle ? 0.65 + 0.35 * Math.sin(p.life * 34) : 1;
    p.alpha = Math.pow(remaining, 1.35) * twinkleMod;
  }

  static stepSmoke(s: SmokePuff, dt: number): void {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.radius += 14 * dt;
    s.life += dt;
    const rem = Math.max(0, 1 - s.life / s.maxLife);
    s.alpha = rem * 0.16;
  }
}
