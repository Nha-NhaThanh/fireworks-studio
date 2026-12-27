import { FireworkEvent, FireworkPreset } from '../types/firework';
import { DEFAULT_FIREWORK_PRESETS } from './FireworkPresets';

export function computeLaunchTime(explosionTime: number, flightDuration: number): number {
  return Number((explosionTime - flightDuration).toFixed(4));
}

export class FireworkModel {
  static createFromPreset(
    preset: FireworkPreset,
    options: {
      id?: string;
      name?: string;
      explosionTime: number;
      explosionX: number;
      explosionY: number;
      launcherX?: number;
      launcherY?: number;
      curveOffset?: number;
    }
  ): FireworkEvent {
    const flightDuration = Math.max(0.2, preset.flightDuration);
    const explosionTime = Math.max(0, options.explosionTime);
    const launcherX =
      options.launcherX ??
      Math.max(8, Math.min(92, options.explosionX + (Math.random() - 0.5) * 14));
    const launcherY = options.launcherY ?? 96;

    return {
      id: options.id ?? `fw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: options.name ?? preset.name,
      presetId: preset.id,
      shape: preset.shape,
      explosionTime,
      flightDuration,
      launchTime: computeLaunchTime(explosionTime, flightDuration),
      effectDuration: preset.effectDuration,
      explosionRadius: preset.explosionRadius,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      brightness: preset.brightness,
      particleCount: preset.particleCount,
      gravity: preset.gravity,
      drag: preset.drag,
      trailLength: preset.trailLength,
      explosionX: Math.max(2, Math.min(98, options.explosionX)),
      explosionY: Math.max(4, Math.min(90, options.explosionY)),
      launcherX,
      launcherY,
      curveOffset: options.curveOffset ?? Number(((options.explosionX - launcherX) * 0.25).toFixed(2)),
      sounds: {
        launchSoundId: preset.defaultSounds.launchSoundId,
        explosionSoundId: preset.defaultSounds.explosionSoundId,
        cracklingSoundId: preset.defaultSounds.cracklingSoundId,
        launchVolume: preset.defaultSounds.launchVolume ?? 0.9,
        explosionVolume: preset.defaultSounds.explosionVolume ?? 1.0,
        cracklingVolume: preset.defaultSounds.cracklingVolume ?? 0.75,
      },
    };
  }

  /**
   * Ensures backward compatibility when loading older saved projects lacking sound fields.
   */
  static normalizeEvent(
    raw: Partial<FireworkEvent>,
    allPresets: FireworkPreset[] = DEFAULT_FIREWORK_PRESETS
  ): FireworkEvent {
    const fallbackPreset =
      allPresets.find((p) => p.id === raw.presetId) ??
      allPresets.find((p) => p.shape === raw.shape) ??
      allPresets[0];

    const explosionTime = typeof raw.explosionTime === 'number' ? raw.explosionTime : 2;
    const flightDuration =
      typeof raw.flightDuration === 'number' ? raw.flightDuration : fallbackPreset.flightDuration;

    return {
      id: raw.id ?? `fw_${Math.random().toString(36).slice(2, 9)}`,
      name: raw.name ?? fallbackPreset.name,
      presetId: raw.presetId ?? fallbackPreset.id,
      shape: raw.shape ?? fallbackPreset.shape,
      explosionTime,
      flightDuration,
      launchTime: computeLaunchTime(explosionTime, flightDuration),
      effectDuration: raw.effectDuration ?? fallbackPreset.effectDuration,
      explosionRadius: raw.explosionRadius ?? fallbackPreset.explosionRadius,
      primaryColor: raw.primaryColor ?? fallbackPreset.primaryColor,
      secondaryColor: raw.secondaryColor ?? fallbackPreset.secondaryColor,
      brightness: raw.brightness ?? fallbackPreset.brightness,
      particleCount: raw.particleCount ?? fallbackPreset.particleCount,
      gravity: raw.gravity ?? fallbackPreset.gravity,
      drag: raw.drag ?? fallbackPreset.drag,
      trailLength: raw.trailLength ?? fallbackPreset.trailLength,
      explosionX: raw.explosionX ?? 50,
      explosionY: raw.explosionY ?? 30,
      launcherX: raw.launcherX ?? 50,
      launcherY: raw.launcherY ?? 96,
      curveOffset: raw.curveOffset ?? 0,
      sounds: {
        launchSoundId: raw.sounds?.launchSoundId ?? fallbackPreset.defaultSounds.launchSoundId,
        explosionSoundId:
          raw.sounds?.explosionSoundId ?? fallbackPreset.defaultSounds.explosionSoundId,
        cracklingSoundId:
          raw.sounds?.cracklingSoundId ?? fallbackPreset.defaultSounds.cracklingSoundId,
        launchVolume: raw.sounds?.launchVolume ?? fallbackPreset.defaultSounds.launchVolume ?? 0.9,
        explosionVolume:
          raw.sounds?.explosionVolume ?? fallbackPreset.defaultSounds.explosionVolume ?? 1.0,
        cracklingVolume:
          raw.sounds?.cracklingVolume ?? fallbackPreset.defaultSounds.cracklingVolume ?? 0.75,
      },
    };
  }
}
