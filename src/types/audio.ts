export type SoundCategory = 'launch' | 'explosion' | 'crackling' | 'whistle';

export type BuiltInSoundKey =
  | 'launch_thump'
  | 'launch_whoosh'
  | 'whistle_ascend'
  | 'whistle_shriek'
  | 'exp_deep_boom'
  | 'exp_crisp_bang'
  | 'exp_salvo_cluster'
  | 'exp_multi_tier'
  | 'crackling_sparkle'
  | 'crackling_heavy'
  | 'none';

export interface SoundAsset {
  id: string;
  name: string;
  category: SoundCategory;
  sourceType: 'builtin' | 'custom';
  builtinKey?: BuiltInSoundKey;
  fileName: string;
  mimeType?: string;
  duration: number;
  dataBase64?: string;        // stored in IndexedDB & exported JSON cleanly
}

export interface AudioMixerSettings {
  masterVolume: number;       // 0..1
  launchVolume: number;       // 0..1
  explosionVolume: number;    // 0..1
  cracklingVolume: number;    // 0..1
  masterEnabled: boolean;
  launchEnabled: boolean;
  explosionEnabled: boolean;
  cracklingEnabled: boolean;
  maxConcurrentSfx: number;   // default 24
}

export interface MusicTrackClip {
  id: string;
  name: string;
  fileName: string;
  mimeType: string;
  startTime: number;          // timeline position in seconds
  trimStart: number;          // offset inside audio file (s)
  duration: number;           // playable clip length (s)
  sourceDuration: number;     // full decoded file length (s)
  volume: number;             // 0..1.5
  fadeIn: number;             // seconds
  fadeOut: number;            // seconds
  waveform: number[];         // normalized peaks 0..1
  dataBase64?: string;
}
