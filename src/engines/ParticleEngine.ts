import { FireworkEvent, SmokePuff } from '../types/firework';
import { FireworkParticle } from '../models/FireworkParticle';
import { FireworkExplosion } from '../models/FireworkExplosion';
import { FireworkPhysics } from './FireworkPhysics';

export class ParticleEngine {
  private particles: FireworkParticle[] = [];
  private smokePuffs: SmokePuff[] = [];
  private spawnedBurstIds = new Set<string>();
  private readonly maxParticles = 6500;

  reset(): void {
    this.particles = [];
    this.smokePuffs = [];
    this.spawnedBurstIds.clear();
  }

  getParticles(): readonly FireworkParticle[] {
    return this.particles;
  }

  getSmokePuffs(): readonly SmokePuff[] {
    return this.smokePuffs;
  }

  spawnExplosion(event: FireworkEvent, width: number, height: number): void {
    if (this.spawnedBurstIds.has(event.id)) return;
    this.spawnedBurstIds.add(event.id);

    const created = FireworkExplosion.createParticles(event, width, height);
    const available = Math.max(0, this.maxParticles - this.particles.length);
    if (available <= 0) return;

    const slice = created.length > available ? created.slice(0, available) : created;
    this.particles.push(...slice);

    const originX = (event.explosionX / 100) * width;
    const originY = (event.explosionY / 100) * height;
    for (let i = 0; i < 4; i++) {
      this.smokePuffs.push({
        x: originX + (Math.random() - 0.5) * 24,
        y: originY + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 10,
        radius: 18 + Math.random() * 16,
        alpha: 0.16,
        life: 0,
        maxLife: 1.8 + Math.random() * 0.9,
      });
    }
  }

  step(dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (safeDt <= 0) return;

    let writeIdx = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      FireworkPhysics.stepParticle(p, safeDt);
      if (p.isAlive) {
        this.particles[writeIdx++] = p;
      }
    }
    this.particles.length = writeIdx;

    let smokeIdx = 0;
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const s = this.smokePuffs[i];
      FireworkPhysics.stepSmoke(s, safeDt);
      if (s.life < s.maxLife) {
        this.smokePuffs[smokeIdx++] = s;
      }
    }
    this.smokePuffs.length = smokeIdx;
  }

  /**
   * Reconstructs exact particle snapshot when scrubbing / seeking while paused.
   */
  simulateSnapshotAt(
    time: number,
    events: FireworkEvent[],
    width: number,
    height: number
  ): void {
    this.reset();
    const stepSize = 1 / 45;

    for (const ev of events) {
      const elapsed = time - ev.explosionTime;
      if (elapsed >= 0 && elapsed <= ev.effectDuration + 0.5) {
        const created = FireworkExplosion.createParticles(ev, width, height);
        const steps = Math.min(180, Math.floor(elapsed / stepSize));
        for (const p of created) {
          for (let s = 0; s < steps; s++) {
            FireworkPhysics.stepParticle(p, stepSize);
            if (!p.isAlive) break;
          }
          if (p.isAlive && this.particles.length < this.maxParticles) {
            this.particles.push(p);
          }
        }
        this.spawnedBurstIds.add(ev.id);
      }
    }
  }
}
