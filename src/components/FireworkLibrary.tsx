import React, { useState } from 'react';
import { Sparkles, Plus, Volume2, Play, Flame, Sliders } from 'lucide-react';
import { FireworkPreset, FireworkShape } from '../types/firework';
import { AudioMixerSettings, SoundAsset } from '../types/audio';
import { soundManager } from '../audio/SoundManager';

interface FireworkLibraryProps {
  presets: FireworkPreset[];
  activePresetId: string;
  placementMode: boolean;
  soundAssets: SoundAsset[];
  audioMixer: AudioMixerSettings;
  onSelectPreset: (preset: FireworkPreset) => void;
  onCreateCustomPreset: (preset: FireworkPreset) => void;
  onUpdateMixer: (next: AudioMixerSettings) => void;
  // onUploadSoundAsset: (file: File, category: 'launch' | 'explosion' | 'crackling') => Promise<void>;
  onUploadSoundAsset: (
    file: File,
    category: 'launch' | 'explosion' | 'crackling'
  ) => Promise<SoundAsset>;
}

const SHAPES: FireworkShape[] = [
  'peony',
  'chrysanthemum',
  'willow',
  'ring',
  'heart',
  'star',
  'palm',
  'spiral',
  'brocade',
  'comet',
];

export const FireworkLibrary: React.FC<FireworkLibraryProps> = ({
  presets,
  activePresetId,
  placementMode,
  soundAssets,
  audioMixer,
  onSelectPreset,
  onCreateCustomPreset,
  onUpdateMixer,
  onUploadSoundAsset,
}) => {
  const [tab, setTab] = useState<'presets' | 'audio'>('presets');
  const [showCustomModal, setShowCustomModal] = useState(false);

  const [customName, setCustomName] = useState('Custom Phoenix Burst');
  const [customShape, setCustomShape] = useState<FireworkShape>('chrysanthemum');
  const [customPrimary, setCustomPrimary] = useState('#ff4d6d');
  const [customSecondary, setCustomSecondary] = useState('#ffd166');
  const [customFlight, setCustomFlight] = useState(2.0);
  const [customEffect, setCustomEffect] = useState(2.6);
  const [customRadius, setCustomRadius] = useState(145);
  const [customParticles, setCustomParticles] = useState(160);
  const [customLaunchSfx, setCustomLaunchSfx] = useState('builtin_launch_thump');
  const [customExpSfx, setCustomExpSfx] = useState('builtin_exp_deep_boom');
  const [customCrackleSfx, setCustomCrackleSfx] = useState('builtin_crackling_sparkle');

  const handleCreatePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const created: FireworkPreset = {
      id: `preset_custom_${Date.now()}`,
      name: customName.trim() || 'Custom Firework',
      shape: customShape,
      flightDuration: customFlight,
      effectDuration: customEffect,
      explosionRadius: customRadius,
      primaryColor: customPrimary,
      secondaryColor: customSecondary,
      brightness: 1.15,
      particleCount: customParticles,
      gravity: 92,
      drag: 0.966,
      trailLength: 8,
      isCustom: true,
      defaultSounds: {
        launchSoundId: customLaunchSfx,
        explosionSoundId: customExpSfx,
        cracklingSoundId: customCrackleSfx,
        launchVolume: 0.9,
        explosionVolume: 1.0,
        cracklingVolume: 0.75,
      },
    };
    onCreateCustomPreset(created);
    onSelectPreset(created);
    setShowCustomModal(false);
  };

  const launchAssets = soundAssets.filter((a) => a.category === 'launch' || a.category === 'whistle');
  const expAssets = soundAssets.filter((a) => a.category === 'explosion');
  const crackleAssets = soundAssets.filter((a) => a.category === 'crackling');

  return (
    <aside className="w-64 bg-[#1a1d24] border-r border-[#30343d] flex flex-col h-full select-none">
      {/* Tab Switcher */}
      <div className="grid grid-cols-2 border-b border-[#30343d] bg-[#14171d] text-xs font-medium">
        <button
          onClick={() => setTab('presets')}
          className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${
            tab === 'presets'
              ? 'border-[#7c5cfc] text-white bg-[#1a1d24]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#7c5cfc]" />
          <span>Pháo Hoa</span>
        </button>
        <button
          onClick={() => setTab('audio')}
          className={`flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition ${
            tab === 'audio'
              ? 'border-sky-400 text-white bg-[#1a1d24]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5 text-sky-400" />
          <span>Audio SFX</span>
        </button>
      </div>

      {tab === 'presets' ? (
        <>
          <div className="p-2.5 border-b border-[#30343d] flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Thư viện mẫu ({presets.length})
            </span>
            <button
              onClick={() => setShowCustomModal(true)}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#7c5cfc] hover:bg-[#6a48f5] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo mới</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {presets.map((preset) => {
              const isSelected = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  onClick={() => onSelectPreset(preset)}
                  className={`w-full text-left p-2 rounded-lg border transition flex items-center gap-2.5 ${
                    isSelected && placementMode
                      ? 'bg-[#7c5cfc]/20 border-[#7c5cfc] text-white'
                      : isSelected
                      ? 'bg-[#252934] border-[#4b5262] text-white'
                      : 'bg-[#14171d] hover:bg-[#1f232d] border-[#2a2e38] text-slate-300'
                  }`}
                >
                  {/* Color & shape mini badge */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-white/15 shadow-inner"
                    style={{
                      background: `radial-gradient(circle, ${preset.primaryColor} 20%, ${preset.secondaryColor} 75%, #090b10 100%)`,
                    }}
                  >
                    <Flame className="w-3.5 h-3.5 text-white drop-shadow" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{preset.name}</div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span className="capitalize">{preset.shape}</span>
                      <span>•</span>
                      <span>Bay {preset.flightDuration}s</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        /* AUDIO SETTINGS PANEL */
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              Audio Settings
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={audioMixer.masterEnabled}
                onChange={(e) =>
                  onUpdateMixer({ ...audioMixer, masterEnabled: e.target.checked })
                }
                className="accent-sky-500"
              />
              <span className="text-[11px] text-slate-300">Bật âm thanh</span>
            </label>
          </div>

          {/* Master Volume */}
          <div className="space-y-1 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300 font-medium">Master Volume</span>
              <span className="text-sky-400 font-mono">
                {Math.round(audioMixer.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audioMixer.masterVolume}
              onChange={(e) =>
                onUpdateMixer({ ...audioMixer, masterVolume: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* Launch Volume */}
          <div className="space-y-1.5 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={audioMixer.launchEnabled}
                  onChange={(e) =>
                    onUpdateMixer({ ...audioMixer, launchEnabled: e.target.checked })
                  }
                  className="accent-purple-500"
                />
                <span>Launch & Whistle</span>
              </label>
              <span className="text-purple-300 font-mono">
                {Math.round(audioMixer.launchVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audioMixer.launchVolume}
              onChange={(e) =>
                onUpdateMixer({ ...audioMixer, launchVolume: Number(e.target.value) })
              }
              className="w-full accent-purple-500"
            />
          </div>

          {/* Explosion Volume */}
          <div className="space-y-1.5 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={audioMixer.explosionEnabled}
                  onChange={(e) =>
                    onUpdateMixer({ ...audioMixer, explosionEnabled: e.target.checked })
                  }
                  className="accent-rose-500"
                />
                <span>Explosion Burst</span>
              </label>
              <span className="text-rose-300 font-mono">
                {Math.round(audioMixer.explosionVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audioMixer.explosionVolume}
              onChange={(e) =>
                onUpdateMixer({ ...audioMixer, explosionVolume: Number(e.target.value) })
              }
              className="w-full accent-rose-500"
            />
          </div>

          {/* Crackling Volume */}
          <div className="space-y-1.5 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={audioMixer.cracklingEnabled}
                  onChange={(e) =>
                    onUpdateMixer({ ...audioMixer, cracklingEnabled: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <span>Crackling & Glitter</span>
              </label>
              <span className="text-amber-300 font-mono">
                {Math.round(audioMixer.cracklingVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audioMixer.cracklingVolume}
              onChange={(e) =>
                onUpdateMixer({ ...audioMixer, cracklingVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-500"
            />
          </div>

          {/* Sound Library Preview & Upload */}
          <div className="space-y-2 pt-1 border-t border-[#30343d]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Thư viện hiệu ứng SFX
              </span>
              <label className="cursor-pointer px-2 py-0.5 rounded bg-sky-600/25 hover:bg-sky-600/40 text-sky-300 border border-sky-500/40 text-[11px]">
                + Nhập SFX
                <input
                  type="file"
                  accept="audio/wav,audio/mp3,audio/mpeg,audio/ogg"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      await onUploadSoundAsset(f, 'explosion');
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
              {soundAssets
                .filter((a) => a.id !== 'builtin_none')
                .map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between px-2 py-1.5 rounded bg-[#14171d] border border-[#2a2e38]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-[11px] font-medium text-slate-200 truncate">
                        {asset.name}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {asset.category} • {asset.fileName}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        soundManager.playSoundAsset(
                          asset.id,
                          asset.category === 'whistle' ? 'launch' : asset.category
                        )
                      }
                      title="Nghe thử âm thanh"
                      className="p-1.5 rounded bg-[#232834] hover:bg-sky-500/30 text-sky-300 shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Custom Preset Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePreset}
            className="bg-[#1a1d24] border border-[#30343d] rounded-xl w-full max-w-md p-4 space-y-3 text-xs shadow-2xl"
          >
            <h3 className="text-sm font-bold text-white">Tạo loại pháo hoa tùy chỉnh</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Tên pháo hoa</span>
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Hình dạng</span>
                <select
                  value={customShape}
                  onChange={(e) => setCustomShape(e.target.value as FireworkShape)}
                  className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white capitalize"
                >
                  {SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Số lượng hạt</span>
                <input
                  type="number"
                  min={30}
                  max={400}
                  value={customParticles}
                  onChange={(e) => setCustomParticles(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Màu chính</span>
                <input
                  type="color"
                  value={customPrimary}
                  onChange={(e) => setCustomPrimary(e.target.value)}
                  className="w-full h-8 rounded bg-[#111318] border border-[#30343d]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Màu phụ</span>
                <input
                  type="color"
                  value={customSecondary}
                  onChange={(e) => setCustomSecondary(e.target.value)}
                  className="w-full h-8 rounded bg-[#111318] border border-[#30343d]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Thời gian bay (s)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.3}
                  max={6}
                  value={customFlight}
                  onChange={(e) => setCustomFlight(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Bán kính nổ</span>
                <input
                  type="number"
                  min={40}
                  max={250}
                  value={customRadius}
                  onChange={(e) => setCustomRadius(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                />
              </label>

              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Âm thanh phóng</span>
                <select
                  value={customLaunchSfx}
                  onChange={(e) => setCustomLaunchSfx(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                >
                  {launchAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Âm thanh phát nổ</span>
                <select
                  value={customExpSfx}
                  onChange={(e) => setCustomExpSfx(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                >
                  {expAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Âm thanh lách tách (Crackling)</span>
                <select
                  value={customCrackleSfx}
                  onChange={(e) => setCustomCrackleSfx(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
                >
                  {crackleAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="px-3 py-1.5 rounded bg-[#262a35] text-slate-300"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-[#7c5cfc] text-white font-medium"
              >
                Lưu pháo hoa
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
};
