import { AudioMixerSettings, SoundAsset, SoundCategory } from '../types/audio';
import { FireworkEvent } from '../types/firework';
import { BUILTIN_SOUND_ASSETS, DEFAULT_AUDIO_MIXER } from './SoundPresets';
import { FireworkSoundEngine } from './FireworkSoundEngine';

interface ActiveVoice {
  id: string;
  category: SoundCategory;
  stop: () => void;
  expiresAt: number;
}

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private launchGain: GainNode | null = null;
  private explosionGain: GainNode | null = null;
  private cracklingGain: GainNode | null = null;

  private synth = new FireworkSoundEngine();
  private customAssets = new Map<string, SoundAsset>();
  private decodedBuffers = new Map<string, AudioBuffer>();
  private activeVoices: ActiveVoice[] = [];
  private mixer: AudioMixerSettings = { ...DEFAULT_AUDIO_MIXER };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.launchGain = this.ctx.createGain();
      this.explosionGain = this.ctx.createGain();
      this.cracklingGain = this.ctx.createGain();

      this.launchGain.connect(this.masterGain);
      this.explosionGain.connect(this.masterGain);
      this.cracklingGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyMixerGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getAudioContext(): AudioContext | null {
    return this.ensureContext();
  }

  updateMixer(next: AudioMixerSettings): void {
    this.mixer = { ...next };
    this.applyMixerGains();
  }

  getMixer(): AudioMixerSettings {
    return { ...this.mixer };
  }

  private applyMixerGains(): void {
    if (!this.ctx || !this.masterGain || !this.launchGain || !this.explosionGain || !this.cracklingGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(
      this.mixer.masterEnabled ? this.mixer.masterVolume : 0,
      now,
      0.015
    );
    this.launchGain.gain.setTargetAtTime(
      this.mixer.launchEnabled ? this.mixer.launchVolume : 0,
      now,
      0.015
    );
    this.explosionGain.gain.setTargetAtTime(
      this.mixer.explosionEnabled ? this.mixer.explosionVolume : 0,
      now,
      0.015
    );
    this.cracklingGain.gain.setTargetAtTime(
      this.mixer.cracklingEnabled ? this.mixer.cracklingVolume : 0,
      now,
      0.015
    );
  }

  async syncCustomAssets(assets: SoundAsset[]): Promise<void> {
    const incomingIds = new Set(assets.map((a) => a.id));
    for (const existingId of this.customAssets.keys()) {
      if (!incomingIds.has(existingId)) {
        this.customAssets.delete(existingId);
        this.decodedBuffers.delete(existingId);
      }
    }
    for (const asset of assets) {
      if (asset.sourceType === 'custom') {
        this.customAssets.set(asset.id, asset);
        if (asset.dataBase64 && !this.decodedBuffers.has(asset.id)) {
          await this.decodeBase64Asset(asset);
        }
      }
    }
  }

  getAllAssets(): SoundAsset[] {
    return [...BUILTIN_SOUND_ASSETS, ...Array.from(this.customAssets.values())];
  }

  getAssetById(id: string): SoundAsset | undefined {
    return (
      BUILTIN_SOUND_ASSETS.find((a) => a.id === id) ?? this.customAssets.get(id)
    );
  }

  async importCustomSoundFile(file: File, category: SoundCategory): Promise<SoundAsset> {
    const ctx = this.ensureContext();
    if (!ctx) {
      throw new Error('Web Audio API is not supported in this browser.');
    }
    const arrayBuf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
    const dataBase64 = await this.fileToBase64(file);

    const asset: SoundAsset = {
      id: `sfx_custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      category,
      sourceType: 'custom',
      fileName: file.name,
      mimeType: file.type || 'audio/mpeg',
      duration: Number(audioBuffer.duration.toFixed(2)),
      dataBase64,
    };

    this.customAssets.set(asset.id, asset);
    this.decodedBuffers.set(asset.id, audioBuffer);
    return asset;
  }

  removeCustomAsset(assetId: string): void {
    this.customAssets.delete(assetId);
    this.decodedBuffers.delete(assetId);
  }

  private async decodeBase64Asset(asset: SoundAsset): Promise<void> {
    if (!asset.dataBase64) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const res = await fetch(asset.dataBase64);
      const buf = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(buf);
      this.decodedBuffers.set(asset.id, decoded);
    } catch {
      // ignore corrupted custom buffer
    }
  }

  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  private cleanupExpiredVoices(now: number): void {
    this.activeVoices = this.activeVoices.filter((v) => v.expiresAt > now);
    while (this.activeVoices.length >= this.mixer.maxConcurrentSfx) {
      const oldest = this.activeVoices.shift();
      oldest?.stop();
    }
  }

  private getBusForCategory(category: SoundCategory): GainNode | null {
    if (category === 'launch' || category === 'whistle') return this.launchGain;
    if (category === 'explosion') return this.explosionGain;
    return this.cracklingGain;
  }

  playSoundAsset(
    assetId: string,
    busCategory: SoundCategory,
    options?: {
      volumeMultiplier?: number;
      flightDuration?: number;
      explosionRadius?: number;
      playbackRate?: number;
      panX?: number; // -1..1 stereo panning
    }
  ): void {
    if (!this.mixer.masterEnabled) return;
    if ((busCategory === 'launch' || busCategory === 'whistle') && !this.mixer.launchEnabled) return;
    if (busCategory === 'explosion' && !this.mixer.explosionEnabled) return;
    if (busCategory === 'crackling' && !this.mixer.cracklingEnabled) return;

    const asset = this.getAssetById(assetId);
    if (!asset || asset.builtinKey === 'none') return;

    const ctx = this.ensureContext();
    const bus = this.getBusForCategory(busCategory);
    if (!ctx || !bus) return;

    const now = ctx.currentTime;
    this.cleanupExpiredVoices(now);

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = Math.max(0, Math.min(1.5, options?.volumeMultiplier ?? 1));

    // Stereo pan based on horizontal X coordinate on stage
    if (typeof ctx.createStereoPanner === 'function' && typeof options?.panX === 'number') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, options.panX));
      voiceGain.connect(panner).connect(bus);
    } else {
      voiceGain.connect(bus);
    }

    if (asset.sourceType === 'custom') {
      const buffer = this.decodedBuffers.get(asset.id);
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = Math.max(0.25, options?.playbackRate ?? 1);
      src.connect(voiceGain);
      src.start(now);

      const dur = buffer.duration / src.playbackRate.value;
      this.activeVoices.push({
        id: `${asset.id}_${now}_${Math.random()}`,
        category: busCategory,
        stop: () => {
          try {
            src.stop();
            src.disconnect();
            voiceGain.disconnect();
          } catch {
            // ignore
          }
        },
        expiresAt: now + dur + 0.1,
      });
      return;
    }

    if (asset.builtinKey) {
      const handle = this.synth.triggerBuiltIn(ctx, voiceGain, asset.builtinKey, {
        flightDuration: options?.flightDuration,
        explosionRadius: options?.explosionRadius,
        playbackRate: options?.playbackRate,
      });

      this.activeVoices.push({
        id: `${asset.id}_${now}_${Math.random()}`,
        category: busCategory,
        stop: () => {
          handle.stop();
          try {
            voiceGain.disconnect();
          } catch {
            // ignore
          }
        },
        expiresAt: now + handle.duration + 0.1,
      });
    }
  }

  triggerEventLaunch(event: FireworkEvent, playbackRate = 1): void {
    const panX = (event.launcherX - 50) / 50;
    this.playSoundAsset(event.sounds.launchSoundId, 'launch', {
      volumeMultiplier: event.sounds.launchVolume ?? 0.9,
      flightDuration: event.flightDuration,
      playbackRate,
      panX,
    });
  }

  triggerEventExplosion(event: FireworkEvent, playbackRate = 1): void {
    const panX = (event.explosionX - 50) / 50;
    this.playSoundAsset(event.sounds.explosionSoundId, 'explosion', {
      volumeMultiplier: event.sounds.explosionVolume ?? 1.0,
      explosionRadius: event.explosionRadius,
      playbackRate,
      panX,
    });

    if (event.sounds.cracklingSoundId && event.sounds.cracklingSoundId !== 'builtin_none') {
      this.playSoundAsset(event.sounds.cracklingSoundId, 'crackling', {
        volumeMultiplier: event.sounds.cracklingVolume ?? 0.75,
        playbackRate,
        panX,
      });
    }
  }

  pauseAll(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeAll(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  stopAllSfx(): void {
    for (const v of this.activeVoices) {
      v.stop();
    }
    this.activeVoices = [];
  }
}

export const soundManager = new SoundManager();
