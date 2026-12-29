import { useRef, useState } from 'react';
import { Power, Lightbulb, ChevronUp, ChevronDown } from 'lucide-react';
import { ControlMode, HudSnapshot, InputState } from '../game/types';

interface Props {
  hud: HudSnapshot;
  controlMode: ControlMode;
  onInput: (partial: Partial<InputState>) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onSetGear: (g: number) => void;
  onEngineToggle: () => void;
  onSeatbelt: () => void;
  onLights: () => void;
  onBlinker: (side: 'left' | 'right' | 'hazard') => void;
  onHorn: (on: boolean) => void;
}

export function TouchControls({
  hud,
  controlMode,
  onInput,
  onShiftUp,
  onShiftDown,
  onSetGear,
  onEngineToggle,
  onSeatbelt,
  onLights,
  onBlinker,
  onHorn,
}: Props) {
  const [wheelDeg, setWheelDeg] = useState(0);
  const wheelCenter = useRef<{ x: number; y: number } | null>(null);
  const [clutchDrag, setClutchDrag] = useState(0);
  const clutchTrackRef = useRef<HTMLDivElement | null>(null);

  // Analog clutch slide (drag down = press clutch 100%, release smoothly to find bite point!)
  const updateClutchFromClientY = (clientY: number) => {
    const el = clutchTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setClutchDrag(t);
    onInput({ clutch: t });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between p-2.5 sm:p-4">
      {/* === LEFT FLANK: Steering + Utility Switches (Lights / Blinkers / Seatbelt / Horn) === */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        {/* Blinkers & Lights & Seatbelt compact row */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onBlinker('left')}
            aria-label="غماز يسار"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black transition ${
              hud.leftBlinker
                ? 'border-emerald-400 bg-emerald-500/30 text-emerald-300'
                : 'border-white/15 bg-[#0d1117]/75 text-slate-300'
            }`}
          >
            ◀
          </button>
          <button
            onClick={() => onBlinker('hazard')}
            aria-label="إشارة خطر"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black transition ${
              hud.hazard
                ? 'border-amber-400 bg-amber-500/30 text-amber-300'
                : 'border-white/15 bg-[#0d1117]/75 text-slate-300'
            }`}
          >
            ⚠
          </button>
          <button
            onClick={() => onBlinker('right')}
            aria-label="غماز يمين"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black transition ${
              hud.rightBlinker
                ? 'border-emerald-400 bg-emerald-500/30 text-emerald-300'
                : 'border-white/15 bg-[#0d1117]/75 text-slate-300'
            }`}
          >
            ▶
          </button>
          <button
            onClick={onLights}
            aria-label="الأضواء"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              hud.headlights
                ? hud.highBeam
                  ? 'border-sky-400 bg-sky-500/35 text-sky-200'
                  : 'border-amber-400 bg-amber-500/30 text-amber-200'
                : 'border-white/15 bg-[#0d1117]/75 text-slate-300'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
          <button
            onClick={onSeatbelt}
            aria-label="حزام الأمان"
            className={`flex h-9 items-center justify-center rounded-xl border px-2.5 text-[11px] font-extrabold transition ${
              hud.seatbelt
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-300'
                : 'border-red-500/60 bg-red-950/65 text-red-200'
            }`}
          >
            {hud.seatbelt ? 'حزام ✓' : 'حزام!'}
          </button>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onHorn(true);
            }}
            onPointerUp={() => onHorn(false)}
            onPointerCancel={() => onHorn(false)}
            aria-label="كلاكسون"
            className="flex h-9 items-center justify-center rounded-xl border border-white/15 bg-[#0d1117]/75 px-2.5 text-[11px] font-extrabold text-amber-300 active:bg-amber-500/30"
          >
            بيب
          </button>
        </div>

        {/* Steering Input: Draggable Wheel OR Left/Right Arrows */}
        {controlMode === 'wheel' ? (
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = e.currentTarget.getBoundingClientRect();
              wheelCenter.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            }}
            onPointerMove={(e) => {
              if (!wheelCenter.current) return;
              const dx = e.clientX - wheelCenter.current.x;
              const steer = Math.max(-1, Math.min(1, dx / 52));
              setWheelDeg(steer * 110);
              onInput({ steer });
            }}
            onPointerUp={() => {
              wheelCenter.current = null;
              setWheelDeg(0);
              onInput({ steer: 0 });
            }}
            onPointerCancel={() => {
              wheelCenter.current = null;
              setWheelDeg(0);
              onInput({ steer: 0 });
            }}
            className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-slate-300/70 bg-[#0d1117]/70 shadow-2xl touch-none sm:h-32 sm:w-32"
          >
            <svg
              viewBox="0 0 100 100"
              className="h-24 w-24 text-slate-200"
              style={{ transform: `rotate(${wheelDeg}deg)` }}
            >
              <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="9" />
              <circle cx="50" cy="50" r="12" fill="currentColor" />
              <line x1="12" y1="50" x2="88" y2="50" stroke="currentColor" strokeWidth="8" />
              <line x1="50" y1="50" x2="50" y2="88" stroke="currentColor" strokeWidth="8" />
              <rect x="46" y="6" width="8" height="10" rx="2" fill="#f59e0b" />
            </svg>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onInput({ steer: -1 });
              }}
              onPointerUp={() => onInput({ steer: 0 })}
              onPointerCancel={() => onInput({ steer: 0 })}
              aria-label="يسار"
              className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-[#0d1117]/78 text-2xl font-black text-white shadow-xl active:scale-95 active:bg-amber-500 active:text-slate-950 sm:h-20 sm:w-20"
            >
              ◀
            </button>
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onInput({ steer: 1 });
              }}
              onPointerUp={() => onInput({ steer: 0 })}
              onPointerCancel={() => onInput({ steer: 0 })}
              aria-label="يمين"
              className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-[#0d1117]/78 text-2xl font-black text-white shadow-xl active:scale-95 active:bg-amber-500 active:text-slate-950 sm:h-20 sm:w-20"
            >
              ▶
            </button>
          </div>
        )}
      </div>

      {/* === RIGHT FLANK: Engine Start + Gear Shifter + Clutch (Manual) + Handbrake + Brake + Gas === */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Top row: Engine Start + Gear Shifter */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onEngineToggle}
            aria-label="تشغيل المحرك"
            className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold transition ${
              hud.stalled
                ? 'border-red-500 bg-red-600 text-white'
                : hud.engineRunning
                ? 'border-emerald-500/50 bg-emerald-950/75 text-emerald-300'
                : 'border-amber-500 bg-amber-500 text-slate-950'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{hud.stalled ? 'أعد التشغيل' : hud.engineRunning ? 'شغال' : 'شغّل'}</span>
          </button>
          {hud.transmission === 'manual' ? (
            <>
              <button
                onClick={onShiftDown}
                aria-label="إنزال الفيتاس"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#0d1117]/82 text-white active:bg-amber-500 active:text-slate-950"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <button
                onClick={() => onSetGear(0)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black ${
                  hud.gear === 0 ? 'border-amber-400 bg-amber-500 text-slate-950' : 'border-white/20 bg-[#0d1117]/82 text-slate-200'
                }`}
              >
                N
              </button>
              <button
                onClick={onShiftUp}
                aria-label="رفع الفيتاس"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#0d1117]/82 text-white active:bg-amber-500 active:text-slate-950"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onSetGear(-1)}
                className={`h-9 w-9 rounded-xl border text-xs font-black ${hud.gear === -1 ? 'border-amber-400 bg-amber-500 text-slate-950' : 'border-white/20 bg-[#0d1117]/80 text-slate-300'}`}
              >
                R
              </button>
              <button
                onClick={() => onSetGear(1)}
                className={`h-9 w-9 rounded-xl border text-xs font-black ${hud.gear > 0 ? 'border-emerald-400 bg-emerald-500 text-slate-950' : 'border-white/20 bg-[#0d1117]/80 text-slate-300'}`}
              >
                D
              </button>
            </div>
          )}
        </div>

        {/* Pedals row: Handbrake + Analog Clutch (manual) + Brake + Gas */}
        <div className="flex items-end gap-2">
          {/* Handbrake */}
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onInput({ handbrake: true });
            }}
            onPointerUp={() => onInput({ handbrake: false })}
            onPointerCancel={() => onInput({ handbrake: false })}
            className={`flex h-14 w-11 flex-col items-center justify-center rounded-xl border text-[10px] font-black shadow-lg active:scale-95 ${
              hud.handbrake
                ? 'border-red-400 bg-red-600 text-white'
                : 'border-white/20 bg-[#0d1117]/80 text-amber-300'
            }`}
          >
            <span>P</span>
            <span className="text-[8px]">يد</span>
          </button>

          {/* Analog Clutch Pedal (Manual Mode) — press or slide vertically to find bite point! */}
          {hud.transmission === 'manual' && (
            <div
              ref={clutchTrackRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateClutchFromClientY(e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 0 && e.pointerType === 'mouse') return;
                updateClutchFromClientY(e.clientY);
              }}
              onPointerUp={() => {
                setClutchDrag(0);
                onInput({ clutch: 0 });
              }}
              onPointerCancel={() => {
                setClutchDrag(0);
                onInput({ clutch: 0 });
              }}
              className="relative flex h-24 w-12 flex-col items-center justify-between overflow-hidden rounded-xl border border-sky-400/50 bg-[#0d1117]/85 p-1 shadow-xl touch-none sm:h-28 sm:w-14"
            >
              {/* Bite-point zone highlight */}
              <div
                className="pointer-events-none absolute inset-x-0 bg-amber-400/20"
                style={{ top: '26%', height: '46%' }}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-sky-500/45 transition-all duration-75"
                style={{ height: `${Math.round(Math.max(clutchDrag, hud.clutchPos) * 100)}%` }}
              />
              <span className="relative z-10 text-[9px] font-black text-sky-200">لمبرياج</span>
              <span className="relative z-10 text-[10px] font-extrabold text-white tabular-nums">
                {Math.round(Math.max(clutchDrag, hud.clutchPos) * 100)}%
              </span>
            </div>
          )}

          {/* Brake Pedal */}
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onInput({ brake: 1 });
            }}
            onPointerUp={() => onInput({ brake: 0 })}
            onPointerCancel={() => onInput({ brake: 0 })}
            className="flex h-20 w-14 flex-col items-center justify-center rounded-xl border border-red-400/45 bg-[#1b1014]/88 text-xs font-black text-red-200 shadow-xl active:scale-95 active:bg-red-600 active:text-white sm:h-24 sm:w-16"
          >
            <span>فرامل</span>
            <span className="mt-1 text-[9px] text-red-400">BRAKE</span>
          </button>

          {/* Gas Pedal */}
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onInput({ throttle: 1 });
            }}
            onPointerUp={() => onInput({ throttle: 0 })}
            onPointerCancel={() => onInput({ throttle: 0 })}
            className="flex h-28 w-16 flex-col items-center justify-center rounded-xl border border-emerald-400/50 bg-[#0d1c16]/90 text-xs font-black text-emerald-200 shadow-xl active:scale-95 active:bg-emerald-500 active:text-slate-950 sm:h-32 sm:w-20"
          >
            <span>بنزين</span>
            <span className="mt-1 text-[9px] text-emerald-400">GAZ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
