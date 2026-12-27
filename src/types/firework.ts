export type FireworkShape =
  | 'peony'
  | 'chrysanthemum'
  | 'willow'
  | 'ring'
  | 'heart'
  | 'star'
  | 'palm'
  | 'spiral'
  | 'brocade'
  | 'comet';

export interface FireworkSoundAssignment {
  launchSoundId: string;
  explosionSoundId: string;
  cracklingSoundId: string;
  launchVolume?: number;      // 0..1 multiplier per firework
  explosionVolume?: number;   // 0..1 multiplier per firework
  cracklingVolume?: number;   // 0..1 multiplier per firework
}

export interface FireworkPreset {
  id: string;
  name: string;
  shape: FireworkShape;
  flightDuration: number;     // seconds
  effectDuration: number;     // seconds
  explosionRadius: number;    // 20..260 px (relative to 1280x720 base)
  primaryColor: string;
  secondaryColor: string;
  brightness: number;         // 0.3..1.5
  particleCount: number;      // 30..450
  gravity: number;            // px/s^2
  drag: number;               // air resistance coefficient
  trailLength: number;        // 1..16
  hasCrackling?: boolean;
  isCustom?: boolean;
  defaultSounds: FireworkSoundAssignment;
}

export interface FireworkEvent {
  id: string;
  name: string;
  presetId: string;
  shape: FireworkShape;
  explosionTime: number;      // seconds (primary timeline anchor)
  flightDuration: number;     // seconds
  launchTime: number;         // computed: explosionTime - flightDuration
  effectDuration: number;     // seconds
  explosionRadius: number;
  primaryColor: string;
  secondaryColor: string;
  brightness: number;
  particleCount: number;
  gravity: number;
  drag: number;
  trailLength: number;
  explosionX: number;         // 0..100 (%)
  explosionY: number;         // 0..100 (%)
  launcherX: number;          // 0..100 (%)
  launcherY: number;          // 0..100 (%)
  curveOffset: number;        // -30..30 (%) trajectory arc bend
  sounds: FireworkSoundAssignment;
}

export interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  secondaryColor: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  brightness: number;
  twinkle: boolean;
  history: Array<{ x: number; y: number }>;
}

export interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
}
