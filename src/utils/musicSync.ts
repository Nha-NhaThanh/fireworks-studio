import { MusicTrackClip } from '../types/audio';

interface ActiveAudioNode {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class MusicTrackPlayer {
  private buffers = new Map<string, AudioBuffer>();
  private activeNodes = new Map<string, ActiveAudioNode>();
  private playing = false;

  async decodeClip(ctx: AudioContext, clip: MusicTrackClip): Promise<MusicTrackClip> {
    if (!clip.dataBase64) return clip;
    const res = await fetch(clip.dataBase64);
    const arr = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arr);
    this.buffers.set(clip.id, audioBuf);

    const channel = audioBuf.getChannelData(0);
    const samples = 140;
    const blockSize = Math.max(1, Math.floor(channel.length / samples));
    const waveform: number[] = [];
    for (let i = 0; i < samples; i++) {
      let peak = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize && start + j < channel.length; j += 8) {
        const val = Math.abs(channel[start + j]);
        if (val > peak) peak = val;
      }
      waveform.push(Number(peak.toFixed(3)));
    }

    return {
      ...clip,
      sourceDuration: Number(audioBuf.duration.toFixed(3)),
      duration: clip.duration > 0 ? clip.duration : Number(audioBuf.duration.toFixed(3)),
      waveform,
    };
  }

  async ensureAllDecoded(ctx: AudioContext, clips: MusicTrackClip[]): Promise<void> {
    for (const clip of clips) {
      if (!this.buffers.has(clip.id) && clip.dataBase64) {
        try {
          await this.decodeClip(ctx, clip);
        } catch {
          // ignore
        }
      }
    }
  }

  startAt(
    ctx: AudioContext,
    timelineTime: number,
    clips: MusicTrackClip[],
    playbackRate: number,
    masterEnabled: boolean
  ): void {
    this.stopAll();
    if (!masterEnabled) return;
    this.playing = true;

    for (const clip of clips) {
      const buf = this.buffers.get(clip.id);
      if (!buf) continue;

      const clipEnd = clip.startTime + clip.duration;
      if (timelineTime >= clipEnd) continue;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackRate;

      const gain = ctx.createGain();
      src.connect(gain).connect(ctx.destination);

      if (timelineTime >= clip.startTime) {
        const offsetIntoClip = timelineTime - clip.startTime;
        const bufferOffset = clip.trimStart + offsetIntoClip;
        const remaining = Math.max(0.01, (clip.duration - offsetIntoClip) / playbackRate);
        gain.gain.setValueAtTime(clip.volume, ctx.currentTime);
        if (clip.fadeOut > 0 && remaining > clip.fadeOut / playbackRate) {
          gain.gain.setValueAtTime(
            clip.volume,
            ctx.currentTime + remaining - clip.fadeOut / playbackRate
          );
          gain.gain.linearRampToValueAtTime(0, ctx.currentTime + remaining);
        }
        src.start(ctx.currentTime, bufferOffset, clip.duration - offsetIntoClip);
      } else {
        const delay = (clip.startTime - timelineTime) / playbackRate;
        const playLen = clip.duration / playbackRate;
        if (clip.fadeIn > 0) {
          gain.gain.setValueAtTime(0, ctx.currentTime + delay);
          gain.gain.linearRampToValueAtTime(
            clip.volume,
            ctx.currentTime + delay + clip.fadeIn / playbackRate
          );
        } else {
          gain.gain.setValueAtTime(clip.volume, ctx.currentTime + delay);
        }
        if (clip.fadeOut > 0 && playLen > clip.fadeOut / playbackRate) {
          gain.gain.setValueAtTime(
            clip.volume,
            ctx.currentTime + delay + playLen - clip.fadeOut / playbackRate
          );
          gain.gain.linearRampToValueAtTime(0, ctx.currentTime + delay + playLen);
        }
        src.start(ctx.currentTime + delay, clip.trimStart, clip.duration);
      }

      this.activeNodes.set(clip.id, { source: src, gain });
    }
  }

  stopAll(): void {
    this.playing = false;
    for (const node of this.activeNodes.values()) {
      try {
        node.source.stop();
        node.source.disconnect();
        node.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes.clear();
  }

  isPlaying(): boolean {
    return this.playing;
  }
}
