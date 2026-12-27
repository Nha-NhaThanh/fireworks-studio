import React from 'react';
import { Copy, Trash2, Volume2, Play, Upload } from 'lucide-react';
import { FireworkEvent, FireworkShape } from '../types/firework';
import { SoundAsset } from '../types/audio';
import { computeLaunchTime } from '../models/FireworkModel';
import { soundManager } from '../audio/SoundManager';

interface FireworkEditorProps {
  selectedEvents: FireworkEvent[];
  soundAssets: SoundAsset[];
  onUpdateEvent: (id: string, patch: Partial<FireworkEvent>) => void;
  onDuplicateEvents: () => void;
  onDeleteEvents: () => void;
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

export const FireworkEditor: React.FC<FireworkEditorProps> = ({
  selectedEvents,
  soundAssets,
  onUpdateEvent,
  onDuplicateEvents,
  onDeleteEvents,
  onUploadSoundAsset,
}) => {
  if (selectedEvents.length === 0) {
    return (
      <aside className="w-72 bg-[#1a1d24] border-l border-[#30343d] p-4 flex flex-col justify-center items-center text-center text-xs text-slate-400">
        <p className="font-medium text-slate-300 mb-1">Chưa chọn sự kiện pháo hoa</p>
        <p>
          Chọn một block trên Timeline hoặc click vào điểm nổ trên màn hình Preview để chỉnh sửa
          thông số vật lý và âm thanh.
        </p>
      </aside>
    );
  }

  const ev = selectedEvents[0];
  const isMulti = selectedEvents.length > 1;

  const applyPatch = (patch: Partial<FireworkEvent>) => {
    for (const item of selectedEvents) {
      const nextExp = patch.explosionTime ?? item.explosionTime;
      const nextFlight = patch.flightDuration ?? item.flightDuration;
      onUpdateEvent(item.id, {
        ...patch,
        launchTime: computeLaunchTime(nextExp, nextFlight),
      });
    }
  };

  const launchAssets = soundAssets.filter(
    (a) => a.category === 'launch' || a.category === 'whistle'
  );
  const expAssets = soundAssets.filter((a) => a.category === 'explosion');
  const crackleAssets = soundAssets.filter((a) => a.category === 'crackling');

  const currentLaunchAsset = soundAssets.find((a) => a.id === ev.sounds.launchSoundId);
  const currentExpAsset = soundAssets.find((a) => a.id === ev.sounds.explosionSoundId);
  const currentCrackleAsset = soundAssets.find((a) => a.id === ev.sounds.cracklingSoundId);

  return (
    <aside className="w-72 bg-[#1a1d24] border-l border-[#30343d] flex flex-col h-full text-xs select-none">
      <div className="p-3 border-b border-[#30343d] flex items-center justify-between">
        <div>
          <h3 className="font-bold text-white">
            {isMulti ? `Đã chọn ${selectedEvents.length} pháo hoa` : 'Thuộc tính pháo hoa'}
          </h3>
          <span className="text-[10px] text-purple-300 font-mono">
            Launch: {ev.launchTime.toFixed(2)}s → Burst: {ev.explosionTime.toFixed(2)}s
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onDuplicateEvents}
            title="Nhân bản sự kiện (Ctrl+D)"
            className="p-1.5 rounded bg-[#252934] hover:bg-[#313644] text-slate-200"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDeleteEvents}
            title="Xóa sự kiện (Delete)"
            className="p-1.5 rounded bg-rose-950/60 hover:bg-rose-900/80 text-rose-300"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!isMulti && (
          <label className="block space-y-1">
            <span className="text-slate-400">Tên sự kiện</span>
            <input
              value={ev.name}
              onChange={(e) => applyPatch({ name: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
            />
          </label>
        )}

        {/* Timing */}
        <div className="grid grid-cols-2 gap-2 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
          <label className="space-y-1">
            <span className="text-slate-400">Thời điểm nổ (s)</span>
            <input
              type="number"
              step={0.05}
              min={0}
              value={ev.explosionTime}
              onChange={(e) => applyPatch({ explosionTime: Math.max(0, Number(e.target.value)) })}
              className="w-full px-2 py-1 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Thời gian bay (s)</span>
            <input
              type="number"
              step={0.1}
              min={0.2}
              max={8}
              value={ev.flightDuration}
              onChange={(e) => applyPatch({ flightDuration: Math.max(0.2, Number(e.target.value)) })}
              className="w-full px-2 py-1 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
            />
          </label>
          <div className="col-span-2 text-[11px] text-slate-400 flex justify-between pt-1 border-t border-[#262a34]">
            <span>Thời điểm phóng tự động:</span>
            <span className="text-emerald-400 font-mono">{ev.launchTime.toFixed(3)}s</span>
          </div>
        </div>

        {/* Shape & Visuals */}
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-slate-400">Hình dạng</span>
            <select
              value={ev.shape}
              onChange={(e) => applyPatch({ shape: e.target.value as FireworkShape })}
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
            <span className="text-slate-400">Bán kính nổ</span>
            <input
              type="number"
              min={25}
              max={280}
              value={ev.explosionRadius}
              onChange={(e) => applyPatch({ explosionRadius: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Màu chính</span>
            <input
              type="color"
              value={ev.primaryColor}
              onChange={(e) => applyPatch({ primaryColor: e.target.value })}
              className="w-full h-8 rounded bg-[#111318] border border-[#30343d]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Màu phụ</span>
            <input
              type="color"
              value={ev.secondaryColor}
              onChange={(e) => applyPatch({ secondaryColor: e.target.value })}
              className="w-full h-8 rounded bg-[#111318] border border-[#30343d]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Số lượng hạt</span>
            <input
              type="number"
              min={20}
              max={450}
              value={ev.particleCount}
              onChange={(e) => applyPatch({ particleCount: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Độ sáng</span>
            <input
              type="number"
              step={0.05}
              min={0.3}
              max={1.6}
              value={ev.brightness}
              onChange={(e) => applyPatch({ brightness: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#111318] border border-[#30343d] text-white"
            />
          </label>
        </div>

        {/* Coordinates */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Nổ X (%)</span>
            <input
              type="number"
              min={2}
              max={98}
              value={ev.explosionX}
              onChange={(e) => applyPatch({ explosionX: Number(e.target.value) })}
              className="w-full px-1.5 py-1 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Nổ Y (%)</span>
            <input
              type="number"
              min={4}
              max={90}
              value={ev.explosionY}
              onChange={(e) => applyPatch({ explosionY: Number(e.target.value) })}
              className="w-full px-1.5 py-1 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Bệ X (%)</span>
            <input
              type="number"
              min={2}
              max={98}
              value={ev.launcherX}
              onChange={(e) => applyPatch({ launcherX: Number(e.target.value) })}
              className="w-full px-1.5 py-1 rounded bg-[#111318] border border-[#30343d] text-white font-mono"
            />
          </label>
        </div>

        {/* Per-Firework Sound Assignment */}
        <div className="space-y-2.5 bg-[#14171d] p-2.5 rounded border border-[#2a2e38]">
          <div className="flex items-center justify-between text-sky-300 font-semibold">
            <span className="flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              Âm thanh hiệu ứng
            </span>
          </div>

          {/* Launch Sound */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">1. Tiếng phóng (Launch)</span>
              <div className="flex items-center gap-1">
                <label
                  title="Tải file âm thanh phóng lên"
                  className="cursor-pointer p-1 rounded bg-[#232834] hover:bg-[#2f3545] text-slate-300"
                >
                  <Upload className="w-3 h-3" />
                  <input
                    type="file"
                    accept="audio/wav,audio/mp3,audio/mpeg,audio/ogg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const created = await onUploadSoundAsset(f, 'launch');
                        applyPatch({
                          sounds: { ...ev.sounds, launchSoundId: created.id },
                        });
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => soundManager.triggerEventLaunch(ev, 1)}
                  title="Nghe thử tiếng phóng"
                  className="p-1 rounded bg-purple-600/30 hover:bg-purple-600/50 text-purple-200"
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </div>
            <select
              value={ev.sounds.launchSoundId}
              onChange={(e) =>
                applyPatch({ sounds: { ...ev.sounds, launchSoundId: e.target.value } })
              }
              className="w-full px-2 py-1 rounded bg-[#111318] border border-[#30343d] text-white"
            >
              {launchAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {currentLaunchAsset && (
              <div className="text-[10px] text-slate-500 truncate">
                File: {currentLaunchAsset.fileName}
              </div>
            )}
          </div>

          {/* Explosion Sound */}
          <div className="space-y-1 pt-1 border-t border-[#262a34]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">2. Tiếng phát nổ (Explosion)</span>
              <div className="flex items-center gap-1">
                <label
                  title="Tải file âm thanh nổ"
                  className="cursor-pointer p-1 rounded bg-[#232834] hover:bg-[#2f3545] text-slate-300"
                >
                  <Upload className="w-3 h-3" />
                  <input
                    type="file"
                    accept="audio/wav,audio/mp3,audio/mpeg,audio/ogg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const created = await onUploadSoundAsset(f, 'explosion');
                        applyPatch({
                          sounds: { ...ev.sounds, explosionSoundId: created.id },
                        });
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => soundManager.triggerEventExplosion(ev, 1)}
                  title="Nghe thử tiếng nổ"
                  className="p-1 rounded bg-rose-600/30 hover:bg-rose-600/50 text-rose-200"
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </div>
            <select
              value={ev.sounds.explosionSoundId}
              onChange={(e) =>
                applyPatch({ sounds: { ...ev.sounds, explosionSoundId: e.target.value } })
              }
              className="w-full px-2 py-1 rounded bg-[#111318] border border-[#30343d] text-white"
            >
              {expAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {currentExpAsset && (
              <div className="text-[10px] text-slate-500 truncate">
                File: {currentExpAsset.fileName}
              </div>
            )}
          </div>

          {/* Crackling Sound */}
          <div className="space-y-1 pt-1 border-t border-[#262a34]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">3. Tiếng lách tách (Crackling)</span>
              <div className="flex items-center gap-1">
                <label
                  title="Tải file âm thanh lách tách"
                  className="cursor-pointer p-1 rounded bg-[#232834] hover:bg-[#2f3545] text-slate-300"
                >
                  <Upload className="w-3 h-3" />
                  <input
                    type="file"
                    accept="audio/wav,audio/mp3,audio/mpeg,audio/ogg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const created = await onUploadSoundAsset(f, 'crackling');
                        applyPatch({
                          sounds: { ...ev.sounds, cracklingSoundId: created.id },
                        });
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    soundManager.playSoundAsset(ev.sounds.cracklingSoundId, 'crackling')
                  }
                  title="Nghe thử tiếng lách tách"
                  className="p-1 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-200"
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </div>
            <select
              value={ev.sounds.cracklingSoundId}
              onChange={(e) =>
                applyPatch({ sounds: { ...ev.sounds, cracklingSoundId: e.target.value } })
              }
              className="w-full px-2 py-1 rounded bg-[#111318] border border-[#30343d] text-white"
            >
              {crackleAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {currentCrackleAsset && (
              <div className="text-[10px] text-slate-500 truncate">
                File: {currentCrackleAsset.fileName}
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
