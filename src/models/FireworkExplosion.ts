import { FireworkEvent } from '../types/firework';
import { FireworkParticle } from './FireworkParticle';

/**
 * Deterministic PRNG (Mulberry32) so scrubbing timeline produces identical burst shapes.
 */
function createSeededRandom(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FireworkExplosion {
  static createParticles(
    event: FireworkEvent,
    canvasWidth: number,
    canvasHeight: number
  ): FireworkParticle[] {
    const rng = createSeededRandom(`${event.id}_${event.shape}_${event.particleCount}`);
    const originX = (event.explosionX / 100) * canvasWidth;
    const originY = (event.explosionY / 100) * canvasHeight;
    const scaleFactor = Math.min(canvasWidth / 1280, canvasHeight / 720);
    const baseSpeed = (event.explosionRadius * 2.35) * Math.max(0.55, scaleFactor);
    const count = Math.max(16, Math.min(480, Math.round(event.particleCount)));
    const particles: FireworkParticle[] = [];

    const pickColor = (idx: number) =>
      idx % 3 === 0 ? event.secondaryColor : event.primaryColor;

    switch (event.shape) {
      case 'peony': {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.14;
          const speed = baseSpeed * (0.65 + rng() * 0.4);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: pickColor(i),
              secondaryColor: event.secondaryColor,
              size: 2.3 + rng() * 1.1,
              maxLife: event.effectDuration * (0.78 + rng() * 0.25),
              gravity: event.gravity,
              drag: event.drag,
              brightness: event.brightness,
              maxHistory: event.trailLength,
            })
          );
        }
        break;
      }

      case 'chrysanthemum': {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.05;
          const speed = baseSpeed * (0.85 + rng() * 0.25);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: i % 2 === 0 ? event.primaryColor : event.secondaryColor,
              secondaryColor: event.secondaryColor,
              size: 2.1,
              maxLife: event.effectDuration * (0.9 + rng() * 0.15),
              gravity: event.gravity * 0.85,
              drag: 0.975,
              brightness: event.brightness * 1.1,
              maxHistory: Math.max(10, event.trailLength + 4),
            })
          );
        }
        break;
      }

      case 'willow': {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.18;
          const speed = baseSpeed * (0.45 + rng() * 0.55);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed * 0.85,
              vy: Math.sin(angle) * speed * 0.75 - 20,
              color: event.primaryColor,
              secondaryColor: event.secondaryColor,
              size: 2.0,
              maxLife: event.effectDuration * (1.15 + rng() * 0.3),
              gravity: event.gravity * 1.35,
              drag: 0.945,
              brightness: event.brightness,
              twinkle: i % 4 === 0,
              maxHistory: Math.max(12, event.trailLength + 5),
            })
          );
        }
        break;
      }

      case 'ring': {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const speed = baseSpeed * (0.95 + (rng() - 0.5) * 0.06);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: i % 5 === 0 ? event.secondaryColor : event.primaryColor,
              size: 2.6,
              maxLife: event.effectDuration * (0.85 + rng() * 0.15),
              gravity: event.gravity * 0.7,
              drag: 0.97,
              brightness: event.brightness * 1.15,
              maxHistory: event.trailLength,
            })
          );
        }
        break;
      }

      case 'heart': {
        for (let i = 0; i < count; i++) {
          const t = (Math.PI * 2 * i) / count;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t)
          );
          const norm = baseSpeed / 17;
          const jitter = 0.94 + rng() * 0.12;
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: hx * norm * jitter,
              vy: hy * norm * jitter,
              color: i % 4 === 0 ? event.secondaryColor : event.primaryColor,
              size: 2.5,
              maxLife: event.effectDuration * (0.9 + rng() * 0.15),
              gravity: event.gravity * 0.55,
              drag: 0.968,
              brightness: event.brightness * 1.1,
              maxHistory: event.trailLength,
            })
          );
        }
        break;
      }

      case 'star': {
        const spikes = 5;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const starWave = Math.abs(Math.cos((spikes * angle) / 2));
          const rFactor = 0.42 + 0.65 * Math.pow(starWave, 1.6);
          const speed = baseSpeed * rFactor * (0.94 + rng() * 0.1);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: rFactor > 0.8 ? event.secondaryColor : event.primaryColor,
              size: 2.5,
              maxLife: event.effectDuration * (0.85 + rng() * 0.2),
              gravity: event.gravity * 0.75,
              drag: 0.968,
              brightness: event.brightness * 1.15,
              maxHistory: event.trailLength,
            })
          );
        }
        break;
      }

      case 'palm': {
        const fronds = 9;
        const perFrond = Math.max(4, Math.floor(count / fronds));
        for (let f = 0; f < fronds; f++) {
          const baseAngle = -Math.PI * 0.9 + (Math.PI * 0.8 * f) / (fronds - 1);
          for (let j = 0; j < perFrond; j++) {
            const frac = (j + 1) / perFrond;
            const angle = baseAngle + (rng() - 0.5) * 0.08;
            const speed = baseSpeed * (0.35 + frac * 0.8);
            particles.push(
              new FireworkParticle({
                x: originX,
                y: originY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: frac > 0.7 ? event.secondaryColor : event.primaryColor,
                size: 2.8 - frac * 0.8,
                maxLife: event.effectDuration * (0.95 + rng() * 0.2),
                gravity: event.gravity * 1.2,
                drag: 0.955,
                brightness: event.brightness * 1.1,
                maxHistory: Math.max(10, event.trailLength + 3),
              })
            );
          }
        }
        break;
      }

      case 'spiral': {
        const arms = 3;
        for (let i = 0; i < count; i++) {
          const frac = i / count;
          const angle = frac * Math.PI * 6 + (i % arms) * ((Math.PI * 2) / arms);
          const speed = baseSpeed * (0.25 + frac * 0.9);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: i % 2 === 0 ? event.primaryColor : event.secondaryColor,
              size: 2.3,
              maxLife: event.effectDuration * (0.85 + frac * 0.25),
              gravity: event.gravity * 0.65,
              drag: 0.972,
              brightness: event.brightness,
              maxHistory: event.trailLength,
            })
          );
        }
        break;
      }

      case 'brocade': {
        for (let i = 0; i < count; i++) {
          const tier = i % 3; // 3 concentric crown tiers
          const tierScale = tier === 0 ? 1.05 : tier === 1 ? 0.72 : 0.42;
          const angle = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.1;
          const speed = baseSpeed * tierScale * (0.9 + rng() * 0.18);
          particles.push(
            new FireworkParticle({
              x: originX,
              y: originY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: tier === 1 ? event.secondaryColor : event.primaryColor,
              size: tier === 0 ? 2.6 : 2.1,
              maxLife: event.effectDuration * (0.95 + rng() * 0.25),
              gravity: event.gravity * 1.05,
              drag: 0.96,
              brightness: event.brightness * 1.15,
              twinkle: true,
              maxHistory: Math.max(9, event.trailLength + 2),
            })
          );
        }
        break;
      }

      case 'comet': {
        const streams = 14;
        const perStream = Math.max(4, Math.floor(count / streams));
        for (let s = 0; s < streams; s++) {
          const angle = (Math.PI * 2 * s) / streams;
          for (let j = 0; j < perStream; j++) {
            const frac = (j + 1) / perStream;
            const speed = baseSpeed * (0.4 + frac * 0.75);
            particles.push(
              new FireworkParticle({
                x: originX,
                y: originY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: frac > 0.75 ? '#ffffff' : event.primaryColor,
                secondaryColor: event.secondaryColor,
                size: 1.8 + frac * 1.8,
                maxLife: event.effectDuration * (0.8 + frac * 0.25),
                gravity: event.gravity * 0.9,
                drag: 0.968,
                brightness: event.brightness * 1.2,
                maxHistory: Math.max(12, event.trailLength + 6),
              })
            );
          }
        }
        break;
      }
    }

    return particles;
  }
}
