import React, { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ImagePlus,
  Trash2,
  Eye,
  EyeOff,
  Crosshair,
  Maximize2,
} from 'lucide-react';
import { FireworkEvent, FireworkPreset } from '../types/firework';
import { FireworkAnimation } from '../engines/FireworkAnimation';
import { FireworkRenderer } from '../engines/FireworkRenderer';
import { soundManager } from '../audio/SoundManager';

interface FireworkCanvasProps {
  events: FireworkEvent[];
  selectedEventIds: Set<string>;
  activePreset: FireworkPreset | null;
  placementMode: boolean;
  currentTime: number;
  isPlaying: boolean;
  playbackRate: number;
  backgroundImage?: string;
  showTrajectories: boolean;
  showLaunchers: boolean;
  isViewMode: boolean;
  onPlaceFirework: (xPct: number, yPct: number) => void;
  onSelectEvent: (id: string, multi: boolean) => void;
  onMoveEventPosition: (id: string, target: 'explosion' | 'launcher', xPct: number, yPct: number) => void;
  onUploadBackground: (dataUrl: string, fileName: string) => void;
  onClearBackground: () => void;
  onToggleTrajectories: () => void;
  onToggleLaunchers: () => void;
  onEnterViewMode: () => void;
}

export const FireworkCanvas: React.FC<FireworkCanvasProps> = ({
  events,
  selectedEventIds,
  activePreset,
  placementMode,
  currentTime,
  isPlaying,
  playbackRate,
  backgroundImage,
  showTrajectories,
  showLaunchers,
  isViewMode,
  onPlaceFirework,
  onSelectEvent,
  onMoveEventPosition,
  onUploadBackground,
  onClearBackground,
  onToggleTrajectories,
  onToggleLaunchers,
  onEnterViewMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<FireworkAnimation>(new FireworkAnimation());
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState<{
    eventId: string;
    target: 'explosion' | 'launcher';
  } | null>(null);

  useEffect(() => {
    if (!backgroundImage) {
      bgImageRef.current = null;
      return;
    }
    const img = new Image();
    img.src = backgroundImage;
    img.onload = () => {
      bgImageRef.current = img;
    };
  }, [backgroundImage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    animRef.current.update(
      currentTime,
      isPlaying,
      events,
      canvas.width,
      canvas.height,
      {
        onRocketLaunch: (ev) => soundManager.triggerEventLaunch(ev, playbackRate),
        onRocketExplode: (ev) => soundManager.triggerEventExplosion(ev, playbackRate),
      }
    );

    FireworkRenderer.render(ctx, {
      width: canvas.width,
      height: canvas.height,
      backgroundImage: bgImageRef.current,
      events,
      selectedEventIds,
      showTrajectories,
      showLaunchers,
      isViewMode,
      rockets: animRef.current.getActiveRockets(),
      particles: animRef.current.getParticles(),
      smokePuffs: animRef.current.getSmokePuffs(),
      flashes: animRef.current.getActiveFlashes(),
    });
  }, [
    currentTime,
    isPlaying,
    events,
    selectedEventIds,
    showTrajectories,
    showLaunchers,
    isViewMode,
    backgroundImage,
    playbackRate,
  ]);

  const getRelativeCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
    return { xPct: Number(xPct.toFixed(2)), yPct: Number(yPct.toFixed(2)) };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isViewMode) return;
    const { xPct, yPct } = getRelativeCoords(e);

    // Check if clicking near an existing explosion or launcher handle
    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i];
      const distExp = Math.hypot(ev.explosionX - xPct, ev.explosionY - yPct);
      if (distExp < 2.6) {
        onSelectEvent(ev.id, e.shiftKey || e.ctrlKey || e.metaKey);
        setDragging({ eventId: ev.id, target: 'explosion' });
        return;
      }
      if (showLaunchers) {
        const distLaunch = Math.hypot(ev.launcherX - xPct, ev.launcherY - yPct);
        if (distLaunch < 2.6) {
          onSelectEvent(ev.id, e.shiftKey || e.ctrlKey || e.metaKey);
          setDragging({ eventId: ev.id, target: 'launcher' });
          return;
        }
      }
    }

    if (placementMode && activePreset) {
      onPlaceFirework(xPct, Math.min(88, yPct));
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragging || isViewMode) return;
    const { xPct, yPct } = getRelativeCoords(e);
    onMoveEventPosition(
      dragging.eventId,
      dragging.target,
      xPct,
      dragging.target === 'explosion' ? Math.min(88, yPct) : yPct
    );
  };

  const handleMouseUp = () => {
    setDragging(null);
  };

  const handleBgFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadBackground(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#0b0d12] overflow-hidden select-none">
      {/* Top Stage Toolbar (Hidden in View Mode) */}
      {!isViewMode && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#161920] border-b border-[#2a2e38] text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-300">16:9 Stage Preview</span>
            {placementMode && activePreset && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#7c5cfc]/20 text-[#b8a5ff] border border-[#7c5cfc]/40">
                <Crosshair className="w-3 h-3" />
                Click canvas to place: <strong>{activePreset.name}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onToggleTrajectories}
              title="Bật/tắt đường quỹ đạo bay"
              className={`flex items-center gap-1 px-2 py-1 rounded border transition ${
                showTrajectories
                  ? 'bg-[#7c5cfc]/20 border-[#7c5cfc]/50 text-purple-200'
                  : 'bg-[#1f232d] border-[#30343d] text-slate-400'
              }`}
            >
              {showTrajectories ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Quỹ đạo</span>
            </button>

            <button
              onClick={onToggleLaunchers}
              title="Bật/tắt vị trí giàn phóng"
              className={`flex items-center gap-1 px-2 py-1 rounded border transition ${
                showLaunchers
                  ? 'bg-[#7c5cfc]/20 border-[#7c5cfc]/50 text-purple-200'
                  : 'bg-[#1f232d] border-[#30343d] text-slate-400'
              }`}
            >
              <span>Giàn phóng</span>
            </button>

            <div className="h-4 w-[1px] bg-[#30343d] mx-1" />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleBgFile}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Upload hình nền sân khấu (PNG, JPG, WEBP)"
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#1f232d] hover:bg-[#282d3a] border border-[#30343d] text-slate-200"
            >
              <ImagePlus className="w-3.5 h-3.5 text-sky-400" />
              <span>Hình nền</span>
            </button>

            {backgroundImage && (
              <button
                onClick={onClearBackground}
                title="Xóa hình nền"
                className="p-1 rounded bg-[#1f232d] hover:bg-rose-950/60 border border-[#30343d] text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="h-4 w-[1px] bg-[#30343d] mx-1" />

            <button
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
              title="Thu nhỏ Preview"
              className="p-1 rounded bg-[#1f232d] hover:bg-[#282d3a] border border-[#30343d]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-10 text-center text-slate-400">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
              title="Phóng to Preview"
              className="p-1 rounded bg-[#1f232d] hover:bg-[#282d3a] border border-[#30343d]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              title="Đặt lại 100%"
              className="p-1 rounded bg-[#1f232d] hover:bg-[#282d3a] border border-[#30343d]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onEnterViewMode}
              title="Xem trình chiếu toàn màn hình (V)"
              className="ml-1 flex items-center gap-1 px-2.5 py-1 rounded bg-[#7c5cfc] hover:bg-[#6a48f5] text-white font-medium"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>View Mode</span>
            </button>
          </div>
        </div>
      )}

      {/* 16:9 Canvas Container */}
      <div className="flex-1 flex items-center justify-center p-2 overflow-auto">
        <div
          style={{
            transform: isViewMode ? 'scale(1)' : `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className={`relative aspect-video w-full ${
            isViewMode ? 'max-h-full max-w-[177.78vh]' : 'max-h-full max-w-[1120px]'
          } shadow-2xl border border-[#2a2e38] rounded overflow-hidden bg-black transition-transform duration-150`}
        >
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`w-full h-full block ${
              isViewMode
                ? 'cursor-default'
                : placementMode
                ? 'cursor-crosshair'
                : 'cursor-pointer'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
