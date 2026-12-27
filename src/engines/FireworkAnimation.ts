import { FireworkEvent } from '../types/firework';
import { FireworkRocket, RocketRenderState } from '../models/FireworkRocket';
import { ParticleEngine } from './ParticleEngine';

export interface SimulationTickCallbacks {
  onRocketLaunch?: (event: FireworkEvent) => void;
  onRocketExplode?: (event: FireworkEvent) => void;
}

export class FireworkAnimation {
  private particleEngine = new ParticleEngine();
  private activeRockets: RocketRenderState[] = [];
  private activeFlashes: Array<{
    x: number;
    y: number;
    radius: number;
    color: string;
    alpha: number;
  }> = [];
  private triggeredLaunches = new Set<string>();
  private triggeredExplosions = new Set<string>();
  private lastTime = -1;

  reset(): void {
    this.particleEngine.reset();
    this.activeRockets = [];
    this.activeFlashes = [];
    this.triggeredLaunches.clear();
    this.triggeredExplosions.clear();
    this.lastTime = -1;
  }

  getParticles() {
    return this.particleEngine.getParticles();
  }

  getSmokePuffs() {
    return this.particleEngine.getSmokePuffs();
  }

  getActiveRockets(): readonly RocketRenderState[] {
    return this.activeRockets;
  }

  getActiveFlashes() {
    return this.activeFlashes;
  }

  update(
    currentTime: number,
    isPlaying: boolean,
    events: FireworkEvent[],
    width: number,
    height: number,
    callbacks?: SimulationTickCallbacks
  ): void {
    const jumped =
      this.lastTime < 0 ||
      currentTime < this.lastTime - 0.05 ||
      currentTime - this.lastTime > 0.35;

    if (jumped) {
      this.particleEngine.simulateSnapshotAt(currentTime, events, width, height);
      this.triggeredLaunches.clear();
      this.triggeredExplosions.clear();
      for (const ev of events) {
        if (currentTime >= ev.launchTime) this.triggeredLaunches.add(ev.id);
        if (currentTime >= ev.explosionTime) this.triggeredExplosions.add(ev.id);
      }
    } else if (isPlaying) {
      const dt = currentTime - this.lastTime;
      this.particleEngine.step(dt);
    }

    this.activeRockets = [];
    this.activeFlashes = [];

    for (const ev of events) {
      // Launch trigger check (only emit audio during forward playback)
      if (isPlaying && !jumped && currentTime >= ev.launchTime && currentTime < ev.explosionTime) {
        if (!this.triggeredLaunches.has(ev.id)) {
          this.triggeredLaunches.add(ev.id);
          callbacks?.onRocketLaunch?.(ev);
        }
      }

      // Active rocket in flight
      if (currentTime >= ev.launchTime && currentTime < ev.explosionTime && ev.flightDuration > 0) {
        const progress = (currentTime - ev.launchTime) / ev.flightDuration;
        const rocket = new FireworkRocket(ev);
        this.activeRockets.push(rocket.evaluateAt(progress, width, height));
      }

      // Explosion trigger check
      if (currentTime >= ev.explosionTime && currentTime <= ev.explosionTime + ev.effectDuration + 0.5) {
        if (!this.triggeredExplosions.has(ev.id)) {
          this.triggeredExplosions.add(ev.id);
          this.particleEngine.spawnExplosion(ev, width, height);
          if (isPlaying && !jumped) {
            callbacks?.onRocketExplode?.(ev);
          }
        }

        const sinceBurst = currentTime - ev.explosionTime;
        if (sinceBurst >= 0 && sinceBurst < 0.22) {
          const flashAlpha = (1 - sinceBurst / 0.22) * 0.75 * ev.brightness;
          this.activeFlashes.push({
            x: (ev.explosionX / 100) * width,
            y: (ev.explosionY / 100) * height,
            radius: ev.explosionRadius * (0.4 + sinceBurst * 2.5),
            color: ev.primaryColor,
            alpha: Math.min(1, flashAlpha),
          });
        }
      }
    }

    this.lastTime = currentTime;
  }
}
