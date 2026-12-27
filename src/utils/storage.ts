import { ShowProject } from '../types/project';
import { FireworkModel } from '../models/FireworkModel';
import { DEFAULT_FIREWORK_PRESETS } from '../models/FireworkPresets';
import { DEFAULT_AUDIO_MIXER } from '../audio/SoundPresets';

const DB_NAME = 'FireworksShowEditorDB_v2';
const STORE_NAME = 'projects';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToDB(project: ShowProject): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ ...project, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllProjectsFromDB(): Promise<ShowProject[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const list = (req.result as ShowProject[]).map(migrateProjectSchema);
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function migrateProjectSchema(raw: Partial<ShowProject>): ShowProject {
  const customPresets = Array.isArray(raw.customPresets) ? raw.customPresets : [];
  const allPresets = [...DEFAULT_FIREWORK_PRESETS, ...customPresets];
  const events = Array.isArray(raw.events)
    ? raw.events.map((e) => FireworkModel.normalizeEvent(e, allPresets))
    : [];

  return {
    id: raw.id ?? `proj_${Date.now()}`,
    name: raw.name ?? 'Untitled Fireworks Show',
    version: '2.0.0',
    updatedAt: raw.updatedAt ?? Date.now(),
    duration: typeof raw.duration === 'number' && raw.duration >= 10 ? raw.duration : 45,
    backgroundImage: raw.backgroundImage,
    backgroundName: raw.backgroundName,
    showTrajectories: raw.showTrajectories ?? true,
    showLaunchers: raw.showLaunchers ?? true,
    events,
    customPresets,
    musicClips: Array.isArray(raw.musicClips) ? raw.musicClips : [],
    soundAssets: Array.isArray(raw.soundAssets) ? raw.soundAssets : [],
    audioMixer: {
      ...DEFAULT_AUDIO_MIXER,
      ...(raw.audioMixer ?? {}),
    },
  };
}

export function createDemoProject(): ShowProject {
  const p = DEFAULT_FIREWORK_PRESETS;
  const events = [
    FireworkModel.createFromPreset(p[0], {
      name: 'Opening Left Ruby',
      explosionTime: 2.2,
      explosionX: 25,
      explosionY: 34,
      launcherX: 22,
    }),
    FireworkModel.createFromPreset(p[0], {
      name: 'Opening Right Ruby',
      explosionTime: 2.2,
      explosionX: 75,
      explosionY: 34,
      launcherX: 78,
    }),
    FireworkModel.createFromPreset(p[1], {
      name: 'Center Imperial Chrysanthemum',
      explosionTime: 3.4,
      explosionX: 50,
      explosionY: 24,
      launcherX: 50,
    }),
    FireworkModel.createFromPreset(p[3], {
      name: 'Cyber Ring Wave L',
      explosionTime: 5.0,
      explosionX: 32,
      explosionY: 30,
      launcherX: 30,
    }),
    FireworkModel.createFromPreset(p[7], {
      name: 'Galaxy Spiral Center',
      explosionTime: 5.5,
      explosionX: 50,
      explosionY: 26,
      launcherX: 50,
    }),
    FireworkModel.createFromPreset(p[3], {
      name: 'Cyber Ring Wave R',
      explosionTime: 6.0,
      explosionX: 68,
      explosionY: 30,
      launcherX: 70,
    }),
    FireworkModel.createFromPreset(p[4], {
      name: 'Twin Crimson Heart L',
      explosionTime: 8.2,
      explosionX: 38,
      explosionY: 28,
      launcherX: 35,
    }),
    FireworkModel.createFromPreset(p[4], {
      name: 'Twin Crimson Heart R',
      explosionTime: 8.2,
      explosionX: 62,
      explosionY: 28,
      launcherX: 65,
    }),
    FireworkModel.createFromPreset(p[2], {
      name: 'Golden Weeping Willow',
      explosionTime: 10.5,
      explosionX: 50,
      explosionY: 22,
      launcherX: 50,
    }),
    FireworkModel.createFromPreset(p[8], {
      name: 'Finale Brocade Left',
      explosionTime: 13.0,
      explosionX: 28,
      explosionY: 26,
      launcherX: 25,
    }),
    FireworkModel.createFromPreset(p[8], {
      name: 'Finale Brocade Center',
      explosionTime: 13.2,
      explosionX: 50,
      explosionY: 18,
      launcherX: 50,
    }),
    FireworkModel.createFromPreset(p[8], {
      name: 'Finale Brocade Right',
      explosionTime: 13.0,
      explosionX: 72,
      explosionY: 26,
      launcherX: 75,
    }),
  ];

  return {
    id: 'demo_symphony_of_lights',
    name: 'Demo Show: Symphony of Lights',
    version: '2.0.0',
    updatedAt: Date.now(),
    duration: 24,
    showTrajectories: true,
    showLaunchers: true,
    events,
    customPresets: [],
    musicClips: [],
    soundAssets: [],
    audioMixer: { ...DEFAULT_AUDIO_MIXER },
  };
}
