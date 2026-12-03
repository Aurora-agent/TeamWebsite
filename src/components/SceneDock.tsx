import { ChevronDown, ChevronUp, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { StudioAtmosphere } from '../three/SculptureScene';

interface SceneDockProps {
  open: boolean;
  onToggleOpen: () => void;
  atmosphere: StudioAtmosphere;
  onChangeAtmosphere: (mode: StudioAtmosphere) => void;
  manualExplode: number;
  onChangeExplode: (value: number) => void;
  zenMode: boolean;
  onToggleZenMode: () => void;
  onResetCamera: () => void;
}

const ATMOSPHERE_OPTIONS: Array<{
  id: StudioAtmosphere;
  label: string;
  swatch: string;
}> = [
  { id: 'obsidian', label: '曜石', swatch: '#7ea6ff' },
  { id: 'glacier', label: '冰川', swatch: '#7be0f5' },
  { id: 'amber', label: '鎏金', swatch: '#e5be84' },
];

export function SceneDock({
  open,
  onToggleOpen,
  atmosphere,
  onChangeAtmosphere,
  manualExplode,
  onChangeExplode,
  zenMode,
  onToggleZenMode,
  onResetCamera,
}: SceneDockProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center px-4"
      role="region"
      aria-label="3D 场景控制"
    >
      {/* Top-edge collapse / expand toggle */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-controls="scene-studio-dock"
        className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-t-lg border border-b-0 border-[#d4e0f8]/15 bg-[#0c111d]/95 px-3.5 text-[11px] font-medium tracking-[0.04em] text-[#a7b6d1] transition-colors duration-150 hover:text-[#f3f6fc]"
      >
        {open ? (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>收起控制</span>
          </>
        ) : (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{zenMode ? '纯净观赏中 · 展开控制' : '空间控制'}</span>
          </>
        )}
      </button>

      {/* Collapsible compact horizontal dock (solid/rgba — zero backdrop-filter over WebGL) */}
      <div
        id="scene-studio-dock"
        className={`pointer-events-auto w-full max-w-[740px] overflow-hidden rounded-xl border border-[#d4e0f8]/16 bg-[#0b101b]/95 shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-all duration-300 ease-out ${
          open
            ? 'max-h-36 translate-y-0 opacity-100'
            : 'pointer-events-none max-h-0 translate-y-4 border-transparent opacity-0'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 sm:flex-nowrap sm:px-5">
          {/* Atmosphere selector */}
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-[11px] text-[#7f8fa9]">光影</span>
            <div className="flex items-center gap-1 rounded-lg bg-[#121928] p-1">
              {ATMOSPHERE_OPTIONS.map((opt) => {
                const active = atmosphere === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAtmosphere(opt.id)}
                    className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? 'bg-[#1e2940] text-[#f3f6fc]'
                        : 'text-[#8e9eb9] hover:text-[#dce6fa]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: opt.swatch }}
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exploded geometry slider */}
          <div className="flex min-w-[155px] flex-1 items-center gap-2.5">
            <label
              htmlFor="explode-slider"
              className="whitespace-nowrap text-[11px] text-[#7f8fa9]"
            >
              结构展开
            </label>
            <input
              id="explode-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(manualExplode * 100)}
              onChange={(e) => onChangeExplode(Number(e.target.value) / 100)}
              className="studio-slider w-full"
            />
            <span className="w-8 text-right font-mono text-[11px] tabular-nums text-[#a8b7d4]">
              {Math.round(manualExplode * 100)}%
            </span>
          </div>

          {/* Zen 3D inspection mode */}
          <div className="flex items-center gap-1.5">
            {zenMode && (
              <button
                type="button"
                onClick={onResetCamera}
                aria-label="重置 3D 视角"
                title="重置视角"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4e0f8]/14 bg-[#121928] text-[#b4c3df] transition-colors hover:border-[#d4e0f8]/30 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleZenMode}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[11px] font-medium transition-colors duration-150 ${
                zenMode
                  ? 'border-[#7ea6ff]/60 bg-[#7ea6ff] text-[#070b14]'
                  : 'border-[#d4e0f8]/16 bg-[#131b2c] text-[#e5eeff] hover:border-[#7ea6ff]/45'
              }`}
            >
              {zenMode ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>退出观赏</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>纯净观赏</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
