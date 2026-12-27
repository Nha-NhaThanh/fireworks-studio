import { FireworkEvent, FireworkPreset } from './firework';
import { AudioMixerSettings, MusicTrackClip, SoundAsset } from './audio';

export interface ShowProject {
  id: string;
  name: string;
  version: string;
  updatedAt: number;
  duration: number;           // total show duration in seconds
  backgroundImage?: string;   // DataURL or URL
  backgroundName?: string;
  showTrajectories: boolean;
  showLaunchers: boolean;
  events: FireworkEvent[];
  customPresets: FireworkPreset[];
  musicClips: MusicTrackClip[];
  soundAssets: SoundAsset[];  // user uploaded SFX assets linked by ID
  audioMixer: AudioMixerSettings;
}
