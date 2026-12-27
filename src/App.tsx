import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  SkipBack,
  SkipForward,
  Plus,
  FolderOpen,
  Save,
  Download,
  Upload,
  Music,
  Sparkles,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  X,
  Trash2,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from 'lucide-react';
import { FireworkEvent, FireworkPreset } from './types/firework';
import { AudioMixerSettings, MusicTrackClip, SoundAsset } from './types/audio';
import { ShowProject } from './types/project';
import { DEFAULT_FIREWORK_PRESETS } from './models/FireworkPresets';
import { FireworkModel, computeLaunchTime } from './models/FireworkModel';
import { BUILTIN_SOUND_ASSETS } from './audio/SoundPresets';
import { soundManager } from './audio/SoundManager';
import { MusicTrackPlayer } from './utils/musicSync';
import {
  createDemoProject,
  deleteProjectFromDB,
  getAllProjectsFromDB,
  migrateProjectSchema,
  saveProjectToDB,
} from './utils/storage';
import { FireworkCanvas } from './components/FireworkCanvas';
import { FireworkLibrary } from './components/FireworkLibrary';
import { FireworkEditor } from './components/FireworkEditor';

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export default function App() {
  const [project, setProject] = useState<ShowProject>(() => createDemoProject());
  const [savedProjects, setSavedProjects] = useState<ShowProject[]>([]);
  const [showProjectModal, setShowProjectModal] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [timelineZoom, setTimelineZoom] = useState(44); // px per second

  const [activePresetId, setActivePresetId] = useState(DEFAULT_FIREWORK_PRESETS[0].id);
  const [placementMode, setPlacementMode] = useState(true);
  const [selectedEventIds, setSelectedEventIds] = useState<Set<string>>(new Set());
  const [clipboardEvents, setClipboardEvents] = useState<FireworkEvent[]>([]);
  const [warningToast, setWarningToast] = useState<string | null>(null);

  // Fullscreen View Mode state
  const [isViewMode, setIsViewMode] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const viewContainerRef = useRef<HTMLDivElement | null>(null);
  const hudTimeoutRef = useRef<number | null>(null);

  const musicPlayerRef = useRef<MusicTrackPlayer>(new MusicTrackPlayer());
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const allPresets = useMemo(
    () => [...DEFAULT_FIREWORK_PRESETS, ...project.customPresets],
    [project.customPresets]
  );

  const allSoundAssets = useMemo(
    () => [...BUILTIN_SOUND_ASSETS, ...project.soundAssets],
    [project.soundAssets]
  );

  const activePreset = useMemo(
    () => allPresets.find((p) => p.id === activePresetId) ?? allPresets[0],
    [allPresets, activePresetId]
  );

  const showToast = (msg: string) => {
    setWarningToast(msg);
    window.setTimeout(() => setWarningToast(null), 3500);
  };

  // Initial load from IndexedDB
  useEffect(() => {
    (async () => {
      try {
        const list = await getAllProjectsFromDB();
        if (list.length > 0) {
          setSavedProjects(list);
          setProject(list[0]);
        } else {
          const demo = createDemoProject();
          await saveProjectToDB(demo);
          setSavedProjects([demo]);
          setProject(demo);
        }
      } catch {
        // fallback to in-memory demo
      }
    })();
  }, []);

  // Sync SoundManager mixer & custom SFX assets whenever project changes
  useEffect(() => {
    soundManager.updateMixer(project.audioMixer);
    soundManager.syncCustomAssets(project.soundAssets);
    const ctx = soundManager.getAudioContext();
    if (ctx && project.musicClips.length > 0) {
      musicPlayerRef.current.ensureAllDecoded(ctx, project.musicClips);
    }
  }, [project.audioMixer, project.soundAssets, project.musicClips]);

  // Auto-save debounced to IndexedDB
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProjectToDB(project)
        .then(() => getAllProjectsFromDB())
        .then(setSavedProjects)
        .catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Master requestAnimationFrame playback loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const deltaSec = ((now - lastFrameRef.current) / 1000) * playbackRate;
      lastFrameRef.current = now;

      setCurrentTime((prev) => {
        const next = prev + deltaSec;
        if (next >= project.duration) {
          setIsPlaying(false);
          musicPlayerRef.current.stopAll();
          soundManager.stopAllSfx();
          return project.duration;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, playbackRate, project.duration]);

  const handlePlay = useCallback(async () => {
    const ctx = soundManager.getAudioContext();
    soundManager.resumeAll();
    const startFrom = currentTime >= project.duration - 0.05 ? 0 : currentTime;
    if (startFrom === 0) setCurrentTime(0);

    if (ctx) {
      await musicPlayerRef.current.ensureAllDecoded(ctx, project.musicClips);
      musicPlayerRef.current.startAt(
        ctx,
        startFrom,
        project.musicClips,
        playbackRate,
        project.audioMixer.masterEnabled
      );
    }
    setIsPlaying(true);
  }, [currentTime, project.duration, project.musicClips, playbackRate, project.audioMixer.masterEnabled]);

  const handlePause = useCallback(() => {
    setIsPlaying(false);
    musicPlayerRef.current.stopAll();
    soundManager.pauseAll();
  }, []);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    musicPlayerRef.current.stopAll();
    soundManager.stopAllSfx();
  }, []);

  const handleRestart = useCallback(async () => {
    musicPlayerRef.current.stopAll();
    soundManager.stopAllSfx();
    setCurrentTime(0);
    const ctx = soundManager.getAudioContext();
    soundManager.resumeAll();
    if (ctx) {
      await musicPlayerRef.current.ensureAllDecoded(ctx, project.musicClips);
      musicPlayerRef.current.startAt(
        ctx,
        0,
        project.musicClips,
        playbackRate,
        project.audioMixer.masterEnabled
      );
    }
    setIsPlaying(true);
  }, [project.musicClips, playbackRate, project.audioMixer.masterEnabled]);

  const handleSeek = useCallback(
    (newTime: number) => {
      const clamped = Math.max(0, Math.min(project.duration, newTime));
      soundManager.stopAllSfx();
      setCurrentTime(clamped);

      if (isPlaying) {
        const ctx = soundManager.getAudioContext();
        if (ctx) {
          musicPlayerRef.current.startAt(
            ctx,
            clamped,
            project.musicClips,
            playbackRate,
            project.audioMixer.masterEnabled
          );
        }
      }
    },
    [project.duration, project.musicClips, isPlaying, playbackRate, project.audioMixer.masterEnabled]
  );

  // Place firework on Preview click
  const handlePlaceFirework = (xPct: number, yPct: number) => {
    if (!activePreset) return;
    const targetExpTime = Number(Math.max(activePreset.flightDuration, currentTime).toFixed(2));

    const sameTickCount = project.events.filter(
      (e) => Math.abs(e.explosionTime - targetExpTime) < 0.05
    ).length;
    if (sameTickCount >= 100) {
      showToast('Giới hạn tối đa 100 pháo hoa tại cùng một mốc thời gian!');
      return;
    }

    const created = FireworkModel.createFromPreset(activePreset, {
      explosionTime: targetExpTime,
      explosionX: xPct,
      explosionY: yPct,
    });

    setProject((prev) => ({
      ...prev,
      duration: Math.max(prev.duration, Math.ceil(targetExpTime + created.effectDuration + 3)),
      events: [...prev.events, created],
    }));
    setSelectedEventIds(new Set([created.id]));
  };

  const handleUpdateEvent = (id: string, patch: Partial<FireworkEvent>) => {
    setProject((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
    }));
  };

  const handleMoveEventPosition = (
    id: string,
    target: 'explosion' | 'launcher',
    xPct: number,
    yPct: number
  ) => {
    setProject((prev) => ({
      ...prev,
      events: prev.events.map((ev) => {
        if (ev.id !== id) return ev;
        if (target === 'explosion') {
          return { ...ev, explosionX: xPct, explosionY: yPct };
        }
        return { ...ev, launcherX: xPct, launcherY: yPct };
      }),
    }));
  };

  const handleDuplicateSelected = useCallback(() => {
    const selected = project.events.filter((e) => selectedEventIds.has(e.id));
    if (selected.length === 0) return;
    const clones = selected.map((ev) => {
      const exp = Number((ev.explosionTime + 0.5).toFixed(2));
      return {
        ...ev,
        id: `fw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${ev.name} (Copy)`,
        explosionTime: exp,
        launchTime: computeLaunchTime(exp, ev.flightDuration),
      };
    });
    setProject((prev) => ({
      ...prev,
      events: [...prev.events, ...clones],
    }));
    setSelectedEventIds(new Set(clones.map((c) => c.id)));
  }, [project.events, selectedEventIds]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedEventIds.size === 0) return;
    setProject((prev) => ({
      ...prev,
      events: prev.events.filter((ev) => !selectedEventIds.has(ev.id)),
    }));
    setSelectedEventIds(new Set());
  }, [selectedEventIds]);

  // Upload custom SFX asset
  const handleUploadSoundAsset = async (
    file: File,
    category: 'launch' | 'explosion' | 'crackling'
  ): Promise<SoundAsset> => {
    const asset = await soundManager.importCustomSoundFile(file, category);
    setProject((prev) => ({
      ...prev,
      soundAssets: [...prev.soundAssets, asset],
    }));
    return asset;
  };

  // Upload background music track
  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ctx = soundManager.getAudioContext();
    if (!ctx) return;

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const baseClip: MusicTrackClip = {
        id: `music_${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        startTime: Number(currentTime.toFixed(2)),
        trimStart: 0,
        duration: 0,
        sourceDuration: 0,
        volume: 0.9,
        fadeIn: 0.5,
        fadeOut: 1.0,
        waveform: [],
        dataBase64: reader.result,
      };
      try {
        const decodedClip = await musicPlayerRef.current.decodeClip(ctx, baseClip);
        setProject((prev) => ({
          ...prev,
          duration: Math.max(
            prev.duration,
            Math.ceil(decodedClip.startTime + decodedClip.duration + 2)
          ),
          musicClips: [...prev.musicClips, decodedClip],
        }));
      } catch {
        showToast('Không thể giải mã file nhạc này. Hãy thử MP3, WAV hoặc OGG.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Export / Import JSON
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const migrated = migrateProjectSchema(parsed);
        setProject(migrated);
        setCurrentTime(0);
        setIsPlaying(false);
      } catch {
        showToast('File JSON dự án không hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // View Mode & Fullscreen controls
  const enterViewMode = useCallback((targetProj?: ShowProject) => {
    if (targetProj) {
      setProject(targetProj);
      setCurrentTime(0);
    }
    setIsViewMode(true);
    setHudVisible(true);
    setShowProjectModal(false);
  }, []);

  const exitViewMode = useCallback(() => {
    setIsViewMode(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleBrowserFullscreen = () => {
    if (!document.fullscreenElement) {
      viewContainerRef.current?.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Auto-hide HUD in View Mode
  useEffect(() => {
    if (!isViewMode) return;
    const resetHudTimer = () => {
      setHudVisible(true);
      if (hudTimeoutRef.current) window.clearTimeout(hudTimeoutRef.current);
      if (isPlaying) {
        hudTimeoutRef.current = window.setTimeout(() => setHudVisible(false), 3000);
      }
    };
    resetHudTimer();
    window.addEventListener('mousemove', resetHudTimer);
    return () => {
      window.removeEventListener('mousemove', resetHudTimer);
      if (hudTimeoutRef.current) window.clearTimeout(hudTimeoutRef.current);
    };
  }, [isViewMode, isPlaying]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isPlaying) handlePause();
        else handlePlay();
      } else if (e.key === 'v' || e.key === 'V') {
        if (isViewMode) exitViewMode();
        else enterViewMode();
      } else if (e.key === 'Escape' && isViewMode) {
        exitViewMode();
      } else if (e.key === 'f' || e.key === 'F') {
        if (isViewMode) toggleBrowserFullscreen();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isViewMode) {
        handleDeleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && !isViewMode) {
        e.preventDefault();
        handleDuplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !isViewMode) {
        const sel = project.events.filter((ev) => selectedEventIds.has(ev.id));
        if (sel.length > 0) setClipboardEvents(sel);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !isViewMode) {
        if (clipboardEvents.length > 0) {
          const minExp = Math.min(...clipboardEvents.map((c) => c.explosionTime));
          const pasted = clipboardEvents.map((c) => {
            const offset = c.explosionTime - minExp;
            const newExp = Number(Math.max(c.flightDuration, currentTime + offset).toFixed(2));
            return {
              ...c,
              id: `fw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              explosionTime: newExp,
              launchTime: computeLaunchTime(newExp, c.flightDuration),
            };
          });
          setProject((prev) => ({ ...prev, events: [...prev.events, ...pasted] }));
          setSelectedEventIds(new Set(pasted.map((p) => p.id)));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlaying,
    handlePlay,
    handlePause,
    isViewMode,
    enterViewMode,
    exitViewMode,
    handleDeleteSelected,
    handleDuplicateSelected,
    project.events,
    selectedEventIds,
    clipboardEvents,
    currentTime,
  ]);

  const selectedEvents = useMemo(
    () => project.events.filter((e) => selectedEventIds.has(e.id)),
    [project.events, selectedEventIds]
  );

  // Timeline drag logic
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const [draggingItem, setDraggingItem] = useState<{
    type: 'firework' | 'music';
    id: string;
    startX: number;
    origTime: number;
  } | null>(null);

  useEffect(() => {
    if (!draggingItem) return;
    const onMove = (e: MouseEvent) => {
      const dt = (e.clientX - draggingItem.startX) / timelineZoom;
      if (draggingItem.type === 'firework') {
        setProject((prev) => ({
          ...prev,
          events: prev.events.map((ev) => {
            if (ev.id !== draggingItem.id) return ev;
            const nextExp = Number(Math.max(0.2, draggingItem.origTime + dt).toFixed(2));
            return {
              ...ev,
              explosionTime: nextExp,
              launchTime: computeLaunchTime(nextExp, ev.flightDuration),
            };
          }),
        }));
      } else {
        setProject((prev) => ({
          ...prev,
          musicClips: prev.musicClips.map((clip) =>
            clip.id === draggingItem.id
              ? { ...clip, startTime: Number(Math.max(0, draggingItem.origTime + dt).toFixed(2)) }
              : clip
          ),
        }));
      }
    };
    const onUp = () => setDraggingItem(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [draggingItem, timelineZoom]);

  const totalTimelineWidth = Math.max(960, Math.ceil((project.duration + 4) * timelineZoom));

  return (
    <div
      ref={viewContainerRef}
      className="h-screen w-screen flex flex-col bg-[#111318] text-slate-100 overflow-hidden"
    >
      {/* Warning Toast */}
      {warningToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-950/95 border border-amber-500 text-amber-200 text-xs shadow-xl">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>{warningToast}</span>
        </div>
      )}

      {/* TOP HEADER BAR (Hidden in View Mode) */}
      {!isViewMode && (
        <header className="h-11 px-3 bg-[#161920] border-b border-[#30343d] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 font-bold text-sm tracking-tight text-white">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#7c5cfc] to-rose-500 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <span>Fireworks Show Editor</span>
            </div>

            <input
              value={project.name}
              onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
              className="px-2.5 py-1 rounded bg-[#111318] border border-[#30343d] text-xs font-medium text-slate-200 w-56 focus:outline-none focus:border-[#7c5cfc]"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              onClick={() => setShowProjectModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#212530] hover:bg-[#2b303e] border border-[#30343d]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Dự án ({savedProjects.length})</span>
            </button>

            <button
              onClick={async () => {
                await saveProjectToDB(project);
                setSavedProjects(await getAllProjectsFromDB());
                showToast('Đã lưu dự án vào IndexedDB!');
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#212530] hover:bg-[#2b303e] border border-[#30343d]"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              <span>Lưu</span>
            </button>

            <button
              onClick={handleExportJson}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#212530] hover:bg-[#2b303e] border border-[#30343d]"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>Xuất JSON</span>
            </button>

            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#212530] hover:bg-[#2b303e] border border-[#30343d] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-purple-400" />
              <span>Nhập JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
          </div>
        </header>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!isViewMode && (
          <FireworkLibrary
            presets={allPresets}
            activePresetId={activePresetId}
            placementMode={placementMode}
            soundAssets={allSoundAssets}
            audioMixer={project.audioMixer}
            onSelectPreset={(preset) => {
              setActivePresetId(preset.id);
              setPlacementMode(true);
            }}
            onCreateCustomPreset={(preset) =>
              setProject((prev) => ({
                ...prev,
                customPresets: [...prev.customPresets, preset],
              }))
            }
            onUpdateMixer={(audioMixer: AudioMixerSettings) =>
              setProject((prev) => ({ ...prev, audioMixer }))
            }
            onUploadSoundAsset={handleUploadSoundAsset}
          />
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <FireworkCanvas
            events={project.events}
            selectedEventIds={selectedEventIds}
            activePreset={activePreset}
            placementMode={placementMode}
            currentTime={currentTime}
            isPlaying={isPlaying}
            playbackRate={playbackRate}
            backgroundImage={project.backgroundImage}
            showTrajectories={project.showTrajectories}
            showLaunchers={project.showLaunchers}
            isViewMode={isViewMode}
            onPlaceFirework={handlePlaceFirework}
            onSelectEvent={(id, multi) => {
              setSelectedEventIds((prev) => {
                const next = new Set(multi ? prev : []);
                if (next.has(id) && multi) next.delete(id);
                else next.add(id);
                return next;
              });
            }}
            onMoveEventPosition={handleMoveEventPosition}
            onUploadBackground={(backgroundImage, backgroundName) =>
              setProject((prev) => ({ ...prev, backgroundImage, backgroundName }))
            }
            onClearBackground={() =>
              setProject((prev) => ({
                ...prev,
                backgroundImage: undefined,
                backgroundName: undefined,
              }))
            }
            onToggleTrajectories={() =>
              setProject((prev) => ({ ...prev, showTrajectories: !prev.showTrajectories }))
            }
            onToggleLaunchers={() =>
              setProject((prev) => ({ ...prev, showLaunchers: !prev.showLaunchers }))
            }
            onEnterViewMode={() => enterViewMode()}
          />

          {/* LAUNCHER & PLAYBACK TRANSPORT BAR (Editor Mode) */}
          {!isViewMode && (
            <div className="px-3 py-2 bg-[#161920] border-t border-b border-[#30343d] flex flex-wrap items-center justify-between gap-2 text-xs">
              {/* Quick Firework Launcher Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-[52%]">
                <button
                  onClick={() => setPlacementMode((m) => !m)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded font-semibold shrink-0 transition ${
                    placementMode
                      ? 'bg-[#7c5cfc] text-white'
                      : 'bg-[#252934] text-slate-300 hover:bg-[#2f3442]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Firework</span>
                </button>
                {allPresets.slice(0, 6).map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => {
                      setActivePresetId(preset.id);
                      setPlacementMode(true);
                    }}
                    className={`px-2 py-1 rounded border text-[11px] shrink-0 flex items-center gap-1.5 ${
                      activePresetId === preset.id && placementMode
                        ? 'bg-[#2a2545] border-[#7c5cfc] text-white'
                        : 'bg-[#1c2029] border-[#2e333f] text-slate-300 hover:bg-[#252a36]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span>{preset.name.split(' ').slice(-1)[0]}</span>
                  </button>
                ))}
              </div>

              {/* Playback Transport Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleSeek(currentTime - 0.1)}
                  title="Lùi 0.1s"
                  className="p-1.5 rounded bg-[#212530] hover:bg-[#2c3140] border border-[#30343d]"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                {isPlaying ? (
                  <button
                    onClick={handlePause}
                    title="Pause (Space)"
                    className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold"
                  >
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    onClick={handlePlay}
                    title="Play (Space)"
                    className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-black font-bold"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </button>
                )}

                <button
                  onClick={handleStop}
                  title="Stop"
                  className="p-1.5 rounded bg-[#212530] hover:bg-[#2c3140] border border-[#30343d]"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleRestart}
                  title="Restart"
                  className="p-1.5 rounded bg-[#212530] hover:bg-[#2c3140] border border-[#30343d]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleSeek(currentTime + 0.1)}
                  title="Tiến 0.1s"
                  className="p-1.5 rounded bg-[#212530] hover:bg-[#2c3140] border border-[#30343d]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                <div className="px-2.5 py-1 rounded bg-[#111318] border border-[#30343d] font-mono text-xs text-purple-300">
                  {formatTime(currentTime)} / {formatTime(project.duration)}
                </div>

                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  className="px-2 py-1 rounded bg-[#212530] border border-[#30343d] text-xs"
                >
                  <option value={0.25}>0.25x</option>
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {!isViewMode && (
          <FireworkEditor
            selectedEvents={selectedEvents}
            soundAssets={allSoundAssets}
            onUpdateEvent={handleUpdateEvent}
            onDuplicateEvents={handleDuplicateSelected}
            onDeleteEvents={handleDeleteSelected}
            onUploadSoundAsset={handleUploadSoundAsset}
          />
        )}
      </div>

      {/* DUAL TIMELINE EDITOR (Hidden in View Mode) */}
      {!isViewMode && (
        <section className="h-60 bg-[#14171d] border-t border-[#30343d] flex flex-col shrink-0 select-none">
          {/* Timeline Header */}
          <div className="h-8 px-3 bg-[#1a1d24] border-b border-[#30343d] flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-slate-300">Timeline Composer</span>
              <label className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 cursor-pointer">
                <Music className="w-3 h-3" />
                <span>+ Thêm nhạc nền</span>
                <input
                  type="file"
                  accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/mp4"
                  onChange={handleUploadMusic}
                  className="hidden"
                />
              </label>

              <label className="flex items-center gap-1 text-slate-400">
                <span>Thời lượng (s):</span>
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={project.duration}
                  onChange={(e) =>
                    setProject((p) => ({
                      ...p,
                      duration: Math.max(10, Number(e.target.value)),
                    }))
                  }
                  className="w-14 px-1.5 py-0.5 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setTimelineZoom((z) => Math.max(20, z - 8))}
                className="p-1 rounded bg-[#222631] hover:bg-[#2d3240]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] text-slate-400">{timelineZoom}px/s</span>
              <button
                onClick={() => setTimelineZoom((z) => Math.min(120, z + 8))}
                className="p-1 rounded bg-[#222631] hover:bg-[#2d3240]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable Ruler + Tracks */}
          <div ref={timelineScrollRef} className="flex-1 overflow-auto relative">
            <div style={{ width: totalTimelineWidth }} className="min-h-full relative">
              {/* Time Ruler */}
              <div
                onMouseDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickSec = (e.clientX - rect.left) / timelineZoom;
                  handleSeek(clickSec);
                }}
                className="h-6 bg-[#181b22] border-b border-[#30343d] relative cursor-ew-resize"
              >
                {Array.from({ length: Math.ceil(project.duration) + 1 }).map((_, sec) => (
                  <div
                    key={sec}
                    style={{ left: sec * timelineZoom }}
                    className="absolute top-0 bottom-0 border-l border-[#30343d] pl-1 text-[10px] font-mono text-slate-400 flex items-center"
                  >
                    {sec % 5 === 0 || timelineZoom >= 60 ? `${sec}s` : ''}
                  </div>
                ))}
              </div>

              {/* Track 1: Fireworks Track */}
              <div className="h-28 border-b border-[#2a2e38] relative bg-[#12151b]">
                <div className="sticky left-2 top-1 z-10 inline-block px-2 py-0.5 rounded bg-purple-950/80 border border-purple-500/30 text-[10px] font-semibold text-purple-200">
                  FIREWORKS TRACK ({project.events.length})
                </div>

                {project.events.map((ev, idx) => {
                  const row = idx % 4;
                  const launchLeft = Math.max(0, ev.launchTime * timelineZoom);
                  const expLeft = ev.explosionTime * timelineZoom;
                  const flightWidth = Math.max(4, expLeft - launchLeft);
                  const isSel = selectedEventIds.has(ev.id);

                  return (
                    <div
                      key={ev.id}
                      style={{ top: 24 + row * 20 }}
                      className="absolute h-4 flex items-center"
                    >
                      {/* Flight duration phase bar */}
                      <div
                        style={{
                          left: launchLeft,
                          width: flightWidth,
                          backgroundColor: `${ev.primaryColor}35`,
                          borderColor: ev.primaryColor,
                        }}
                        className="absolute h-1.5 border-t border-b rounded-l pointer-events-none"
                      />

                      {/* Explosion event block */}
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setSelectedEventIds((prev) => {
                            const next = new Set(e.shiftKey || e.ctrlKey ? prev : []);
                            next.add(ev.id);
                            return next;
                          });
                          setDraggingItem({
                            type: 'firework',
                            id: ev.id,
                            startX: e.clientX,
                            origTime: ev.explosionTime,
                          });
                        }}
                        style={{
                          left: expLeft - 6,
                          borderColor: isSel ? '#ffffff' : ev.primaryColor,
                          backgroundColor: isSel ? '#7c5cfc' : '#1f2430',
                        }}
                        title={`${ev.name} | Launch: ${ev.launchTime.toFixed(2)}s → Burst: ${ev.explosionTime.toFixed(2)}s`}
                        className="absolute h-4 px-1.5 rounded border text-[10px] font-medium text-white whitespace-nowrap cursor-grab flex items-center gap-1 shadow"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ev.primaryColor }}
                        />
                        <span className="truncate max-w-[95px]">{ev.name}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Track 2: Audio Music Track */}
              <div className="h-20 relative bg-[#10141c]">
                <div className="sticky left-2 top-1 z-10 inline-block px-2 py-0.5 rounded bg-sky-950/80 border border-sky-500/30 text-[10px] font-semibold text-sky-200">
                  AUDIO MUSIC TRACK ({project.musicClips.length})
                </div>

                {project.musicClips.map((clip) => {
                  const left = clip.startTime * timelineZoom;
                  const width = Math.max(24, clip.duration * timelineZoom);

                  return (
                    <div
                      key={clip.id}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDraggingItem({
                          type: 'music',
                          id: clip.id,
                          startX: e.clientX,
                          origTime: clip.startTime,
                        });
                      }}
                      style={{ left, width }}
                      className="absolute top-6 h-11 rounded bg-sky-900/45 border border-sky-400/60 px-2 py-1 cursor-grab overflow-hidden flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[10px] text-sky-100 font-medium">
                        <span className="truncate">{clip.name}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setProject((p) => ({
                              ...p,
                              musicClips: p.musicClips.filter((c) => c.id !== clip.id),
                            }));
                          }}
                          className="text-rose-300 hover:text-rose-200 ml-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Waveform bars */}
                      <div className="flex items-end gap-[1px] h-5 opacity-80">
                        {(clip.waveform.length > 0 ? clip.waveform : Array(40).fill(0.4)).map(
                          (peak, i) => (
                            <div
                              key={i}
                              style={{ height: `${Math.max(15, peak * 100)}%` }}
                              className="flex-1 bg-sky-300 rounded-t-[1px]"
                            />
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Synchronized Playhead Needle */}
              <div
                style={{ left: currentTime * timelineZoom }}
                className="absolute top-0 bottom-0 w-[2px] bg-rose-500 z-20 pointer-events-none"
              >
                <div className="w-3 h-3 -ml-[5px] bg-rose-500 rotate-45 -mt-1" />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* VIEW MODE FLOATING HUD */}
      {isViewMode && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-4xl px-4 py-3 rounded-2xl bg-[#141720]/85 backdrop-blur-md border border-white/15 shadow-2xl transition-opacity duration-300 ${
            hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-3 text-xs">
            {/* Project Switcher */}
            <select
              value={project.id}
              onChange={(e) => {
                const found = savedProjects.find((p) => p.id === e.target.value);
                if (found) enterViewMode(found);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white font-medium max-w-[200px]"
            >
              {savedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {isPlaying ? (
              <button
                onClick={handlePause}
                className="p-2 rounded-full bg-amber-500 text-black hover:bg-amber-400"
              >
                <Pause className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                onClick={handlePlay}
                className="p-2 rounded-full bg-emerald-500 text-black hover:bg-emerald-400"
              >
                <Play className="w-4 h-4 fill-current" />
              </button>
            )}

            <button
              onClick={handleRestart}
              title="Phát lại từ đầu"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Scrubber */}
            <input
              type="range"
              min={0}
              max={project.duration}
              step={0.05}
              value={currentTime}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="flex-1 accent-[#7c5cfc]"
            />

            <span className="font-mono text-slate-200 shrink-0">
              {formatTime(currentTime)} / {formatTime(project.duration)}
            </span>

            <button
              onClick={() =>
                setProject((p) => ({
                  ...p,
                  audioMixer: {
                    ...p.audioMixer,
                    masterEnabled: !p.audioMixer.masterEnabled,
                  },
                }))
              }
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              {project.audioMixer.masterEnabled ? (
                <Volume2 className="w-4 h-4 text-sky-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
            </button>

            <button
              onClick={toggleBrowserFullscreen}
              title="Toàn màn hình trình duyệt (F)"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              onClick={exitViewMode}
              title="Thoát View Mode (ESC)"
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
          </div>
        </div>
      )}

      {/* SAVED PROJECTS MODAL */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#1a1d24] border border-[#30343d] rounded-xl w-full max-w-lg p-4 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#30343d] pb-2.5">
              <h3 className="text-sm font-bold text-white">Quản lý Dự án đã lưu (IndexedDB)</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    const fresh: ShowProject = {
                      ...createDemoProject(),
                      id: `proj_${Date.now()}`,
                      name: `New Show ${savedProjects.length + 1}`,
                      events: [],
                    };
                    await saveProjectToDB(fresh);
                    setSavedProjects(await getAllProjectsFromDB());
                    setProject(fresh);
                    setShowProjectModal(false);
                  }}
                  className="px-2.5 py-1 rounded bg-[#7c5cfc] text-white font-medium"
                >
                  + Dự án trống
                </button>
                <button
                  onClick={() => setShowProjectModal(false)}
                  className="p-1 rounded hover:bg-[#2a2e38]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2">
              {savedProjects.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#12151b] border border-[#2a2e38]"
                >
                  <div>
                    <div className="font-semibold text-white">{item.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {item.events.length} pháo hoa • {item.duration}s • Cập nhật:{' '}
                      {new Date(item.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setProject(item);
                        setCurrentTime(0);
                        setIsPlaying(false);
                        setShowProjectModal(false);
                      }}
                      className="px-2.5 py-1 rounded bg-[#252934] hover:bg-[#313644] text-slate-200"
                    >
                      Mở sửa
                    </button>
                    <button
                      onClick={() => enterViewMode(item)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                    >
                      Trình chiếu
                    </button>
                    {savedProjects.length > 1 && (
                      <button
                        onClick={async () => {
                          await deleteProjectFromDB(item.id);
                          setSavedProjects(await getAllProjectsFromDB());
                        }}
                        className="p-1.5 rounded bg-rose-950/60 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
