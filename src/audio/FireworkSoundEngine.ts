import { BuiltInSoundKey } from '../types/audio';

/**
 * Procedural Web Audio API synthesizer generating realistic firework launch thumps,
 * rising whistles, deep low-end shell booms, cluster bursts, and crackling sparks
 * with zero external network dependencies.
 */
export class FireworkSoundEngine {
  private noiseBufferCache: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBufferCache && this.noiseBufferCache.sampleRate === ctx.sampleRate) {
      return this.noiseBufferCache;
    }
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBufferCache = buffer;
    return buffer;
  }

  triggerBuiltIn(
    ctx: AudioContext,
    destination: AudioNode,
    key: BuiltInSoundKey,
    options?: {
      flightDuration?: number;
      explosionRadius?: number;
      playbackRate?: number;
    }
  ): { stop: () => void; duration: number } {
    if (key === 'none') {
      return { stop: () => {}, duration: 0 };
    }

    const now = ctx.currentTime;
    const rate = Math.max(0.25, options?.playbackRate ?? 1);
    const activeNodes: AudioNode[] = [];
    const activeSources: AudioScheduledSourceNode[] = [];

    const registerSource = <T extends AudioScheduledSourceNode>(src: T): T => {
      activeSources.push(src);
      return src;
    };

    const stopAll = () => {
      for (const s of activeSources) {
        try {
          s.stop();
          s.disconnect();
        } catch {
          // ignore already stopped
        }
      }
      for (const n of activeNodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    };

    switch (key) {
      case 'launch_thump': {
        const dur = 0.65 / rate;
        // Sub mortar punch
        const osc = registerSource(ctx.createOscillator());
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + dur * 0.7);
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain).connect(destination);
        osc.start(now);
        osc.stop(now + dur);

        // Filtered air blast
        const noise = registerSource(ctx.createBufferSource());
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(320, now);
        filter.frequency.exponentialRampToValueAtTime(950, now + dur);
        filter.Q.value = 1.6;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.45, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        noise.connect(filter).connect(nGain).connect(destination);
        noise.start(now);
        noise.stop(now + dur);
        return { stop: stopAll, duration: dur };
      }

      case 'launch_whoosh': {
        const dur = Math.min(2.4, (options?.flightDuration ?? 1.4)) / rate;
        const noise = registerSource(ctx.createBufferSource());
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(280, now);
        filter.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.85);
        filter.Q.value = 2.8;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0.55, now + dur * 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        noise.connect(filter).connect(gain).connect(destination);
        noise.start(now);
        noise.stop(now + dur);
        return { stop: stopAll, duration: dur };
      }

      case 'whistle_ascend':
      case 'whistle_shriek': {
        const dur = Math.min(2.5, (options?.flightDuration ?? 1.5)) / rate;
        const baseFreq = key === 'whistle_shriek' ? 1450 : 950;
        const peakFreq = key === 'whistle_shriek' ? 3900 : 2750;
        const osc = registerSource(ctx.createOscillator());
        const lfo = registerSource(ctx.createOscillator());
        const lfoGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, now + dur * 0.92);

        lfo.frequency.value = key === 'whistle_shriek' ? 28 : 16;
        lfoGain.gain.value = key === 'whistle_shriek' ? 140 : 65;
        lfo.connect(lfoGain).connect(osc.frequency);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.26, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        osc.connect(gain).connect(destination);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + dur);
        lfo.stop(now + dur);
        return { stop: stopAll, duration: dur };
      }

      case 'exp_deep_boom': {
        const sizeScale = Math.max(0.8, Math.min(1.4, (options?.explosionRadius ?? 130) / 130));
        const dur = (2.1 * sizeScale) / rate;

        // Low shockwave thud
        const sub = registerSource(ctx.createOscillator());
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(115, now);
        sub.frequency.exponentialRampToValueAtTime(24, now + dur * 0.65);
        subGain.gain.setValueAtTime(1.0, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
        sub.connect(subGain).connect(destination);
        sub.start(now);
        sub.stop(now + dur);

        // Low-pass rumble tail
        const noise = registerSource(ctx.createBufferSource());
        noise.buffer = this.getNoiseBuffer(ctx);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(980, now);
        lp.frequency.exponentialRampToValueAtTime(110, now + dur);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.95, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        noise.connect(lp).connect(nGain).connect(destination);
        noise.start(now);
        noise.stop(now + dur);
        return { stop: stopAll, duration: dur };
      }

      case 'exp_crisp_bang': {
        const dur = 1.35 / rate;
        const noise = registerSource(ctx.createBufferSource());
        noise.buffer = this.getNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1400, now);
        hp.frequency.exponentialRampToValueAtTime(260, now + dur);
        hp.Q.value = 0.75;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(1.0, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        noise.connect(hp).connect(gain).connect(destination);
        noise.start(now);
        noise.stop(now + dur);

        // Punch transient
        const osc = registerSource(ctx.createOscillator());
        const oGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.35 / rate);
        oGain.gain.setValueAtTime(0.85, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38 / rate);
        osc.connect(oGain).connect(destination);
        osc.start(now);
        osc.stop(now + 0.4 / rate);
        return { stop: stopAll, duration: dur };
      }

      case 'exp_salvo_cluster': {
        const dur = 1.8 / rate;
        const pops = 6;
        for (let i = 0; i < pops; i++) {
          const offset = (i * 0.14 + Math.random() * 0.06) / rate;
          const popDur = 0.48 / rate;
          const noise = registerSource(ctx.createBufferSource());
          noise.buffer = this.getNoiseBuffer(ctx);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1100 + Math.random() * 700, now + offset);
          bp.Q.value = 1.1;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.68, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + popDur);
          noise.connect(bp).connect(g).connect(destination);
          noise.start(now + offset);
          noise.stop(now + offset + popDur);
        }
        return { stop: stopAll, duration: dur };
      }

      case 'exp_multi_tier': {
        const dur = 2.6 / rate;
        const tiers = [0, 0.32 / rate, 0.68 / rate];
        tiers.forEach((offset, idx) => {
          const tierDur = (1.6 - idx * 0.2) / rate;
          const osc = registerSource(ctx.createOscillator());
          const oGain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(125 - idx * 15, now + offset);
          osc.frequency.exponentialRampToValueAtTime(24, now + offset + tierDur * 0.6);
          oGain.gain.setValueAtTime(0.95, now + offset);
          oGain.gain.exponentialRampToValueAtTime(0.001, now + offset + tierDur * 0.75);
          osc.connect(oGain).connect(destination);
          osc.start(now + offset);
          osc.stop(now + offset + tierDur);

          const noise = registerSource(ctx.createBufferSource());
          noise.buffer = this.getNoiseBuffer(ctx);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1350, now + offset);
          lp.frequency.exponentialRampToValueAtTime(140, now + offset + tierDur);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.85, now + offset);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + tierDur);
          noise.connect(lp).connect(nGain).connect(destination);
          noise.start(now + offset);
          noise.stop(now + offset + tierDur);
        });
        return { stop: stopAll, duration: dur };
      }

      case 'crackling_sparkle':
      case 'crackling_heavy': {
        const isHeavy = key === 'crackling_heavy';
        const dur = (isHeavy ? 2.3 : 1.9) / rate;
        const count = isHeavy ? 28 : 20;
        for (let i = 0; i < count; i++) {
          const offset = (0.18 + Math.random() * (dur - 0.25)) / rate;
          const snapDur = (isHeavy ? 0.075 : 0.045) / rate;
          const noise = registerSource(ctx.createBufferSource());
          noise.buffer = this.getNoiseBuffer(ctx);
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = isHeavy ? 1800 : 2800;
          const g = ctx.createGain();
          g.gain.setValueAtTime(isHeavy ? 0.52 : 0.38, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + snapDur);
          noise.connect(hp).connect(g).connect(destination);
          noise.start(now + offset);
          noise.stop(now + offset + snapDur);
        }
        return { stop: stopAll, duration: dur };
      }
    }
  }
}
