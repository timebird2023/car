import { useEffect, useRef } from 'react';
import {
  Camera,
  Volume2,
  VolumeX,
  Pause,
  Sun,
  Sunset,
  Moon,
  CloudRain,
  ShieldAlert,
  RotateCcw,
  FileWarning,
  X,
} from 'lucide-react';
import { HudSnapshot, WeatherMode } from '../game/types';
import { getSignDataUrl } from '../game/trafficSigns';

interface Props {
  hud: HudSnapshot;
  minimapPath: { x: number; z: number }[];
  onPause: () => void;
  onCamera: () => void;
  onMute: () => void;
  onWeather: (w: WeatherMode) => void;
  onReset: () => void;
  onOpenTickets: () => void;
  onDismissTicket: () => void;
}

const WEATHER_ORDER: WeatherMode[] = ['sunny', 'sunset', 'night', 'rain'];

export function DrivingHUD({
  hud,
  minimapPath,
  onPause,
  onCamera,
  onMute,
  onWeather,
  onReset,
  onOpenTickets,
  onDismissTicket,
}: Props) {
  const miniRef = useRef<HTMLCanvasElement | null>(null);

  // Draw crisp minimap on canvas (fast & zero DOM churn)
  useEffect(() => {
    const canvas = miniRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle background
    ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 14);
    ctx.fill();

    // Rotate & center around player (GPS radar feel!)
    const scale = 0.24;
    const cx = w / 2;
    const cy = h / 2;
    const { px, pz, heading, traffic, checkpoints, radars, bumps } = hud.minimap;

    const toLocal = (wx: number, wz: number) => {
      const dx = wx - px;
      const dz = wz - pz;
      const ch = Math.cos(-heading);
      const sh = Math.sin(-heading);
      return {
        x: cx - (dx * ch - dz * sh) * scale,
        y: cy - (dx * sh + dz * ch) * scale,
      };
    };

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 12);
    ctx.clip();

    // Draw road spline
    if (minimapPath.length > 1) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < minimapPath.length; i++) {
        const pt = toLocal(minimapPath[i].x, minimapPath[i].z);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.stroke();
    }

    // Draw speed bumps (amber dots)
    ctx.fillStyle = '#facc15';
    for (const b of bumps) {
      const pt = toLocal(b.x, b.z);
      if (pt.x < -6 || pt.x > w + 6 || pt.y < -6 || pt.y > h + 6) continue;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }

    // Draw radars (red rings)
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 1.5;
    for (const r of radars) {
      const pt = toLocal(r.x, r.z);
      if (pt.x < -8 || pt.x > w + 8 || pt.y < -8 || pt.y > h + 8) continue;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw checkpoints (blue squares)
    ctx.fillStyle = '#38bdf8';
    for (const cp of checkpoints) {
      const pt = toLocal(cp.x, cp.z);
      if (pt.x < -8 || pt.x > w + 8 || pt.y < -8 || pt.y > h + 8) continue;
      ctx.fillRect(pt.x - 3.5, pt.y - 3.5, 7, 7);
    }

    // Draw traffic dots
    for (const t of traffic) {
      const pt = toLocal(t.x, t.z);
      if (pt.x < -6 || pt.x > w + 6 || pt.y < -6 || pt.y > h + 6) continue;
      ctx.fillStyle = t.isPolice ? '#ef4444' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, t.isPolice ? 4 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player arrow pointing UP
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [hud.minimap, minimapPath]);

  const rpmRatio = Math.min(1, hud.rpm / Math.max(1, hud.maxRpm));
  const overSpeed = hud.speedKmh > hud.speedLimit + 8;
  const gearLabel = hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : String(hud.gear);
  const nextWeather = WEATHER_ORDER[(WEATHER_ORDER.indexOf(hud.weather) + 1) % WEATHER_ORDER.length];

  const WeatherIcon =
    hud.weather === 'sunny' ? Sun : hud.weather === 'sunset' ? Sunset : hud.weather === 'night' ? Moon : CloudRain;

  const currentSignUrl = hud.currentSign ? getSignDataUrl(hud.currentSign.id) : '';
  const limitSignUrl = getSignDataUrl(`limit-${[30, 40, 50, 60, 80, 100, 120].reduce((a, b) => Math.abs(b - hud.speedLimit) < Math.abs(a - hud.speedLimit) ? b : a)}`);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Radar camera white flash */}
      {hud.radarFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-40 bg-white"
          style={{ opacity: hud.radarFlash * 0.72 }}
        />
      )}

      {/* === TOP BAR (Minimal, solid translucent rgba — no backdrop-blur over WebGL!) === */}
      <div className="flex items-start justify-between gap-2 p-2.5 sm:p-3.5">
        {/* Top-Right: Speed limit + Nearby traffic sign + Place name */}
        <div className="flex items-center gap-2">
          {limitSignUrl && (
            <div className={`relative h-11 w-11 shrink-0 rounded-full bg-white p-0.5 shadow-lg sm:h-12 sm:w-12 ${overSpeed ? 'ring-2 ring-red-500' : ''}`}>
              <img src={limitSignUrl} alt="السرعة" className="h-full w-full object-contain" />
            </div>
          )}
          {currentSignUrl && hud.currentSign && hud.currentSign.category !== 'prohibition' && (
            <div className="hidden h-11 w-11 shrink-0 rounded-lg bg-slate-900/80 p-1 shadow sm:block">
              <img src={currentSignUrl} alt={hud.currentSign.nameAr} className="h-full w-full object-contain" />
            </div>
          )}
          <div className="rounded-xl border border-white/10 bg-[#0d1117]/82 px-3 py-1.5 shadow-lg">
            <div className="text-[11px] font-bold text-amber-400">{hud.currentPlaceAr || 'الطريق الوطني'}</div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200 tabular-nums">
              <span>{hud.score.toLocaleString()} نقطة</span>
              {hud.nearMissCombo > 1 && (
                <span className="text-emerald-400">×{hud.nearMissCombo}</span>
              )}
              <span className="text-slate-500">·</span>
              <span>{hud.distanceKm.toFixed(1)} كم</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Active fault / police / bump alerts (only when active!) */}
        <div className="hidden max-w-md flex-col items-center gap-1.5 md:flex">
          {hud.policeChasing && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/60 bg-red-950/90 px-4 py-1.5 text-xs font-extrabold text-red-100 shadow-lg">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              <span>الشرطة تلاحقك — المسافة {hud.policeDistanceM} م</span>
            </div>
          )}
          {hud.wrongWay && (
            <div className="rounded-xl border border-red-500/70 bg-red-900/90 px-4 py-1 text-xs font-black text-white">
              اتجاه معاكس! ارجع إلى مسارك
            </div>
          )}
          {hud.bumpAlertDist !== null && (
            <div className="rounded-xl border border-amber-500/60 bg-amber-950/88 px-3.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
              دودان بعد {hud.bumpAlertDist} م — خفّف لأقل من 30 كم/سا
            </div>
          )}
          {hud.checkpointDist !== null && (
            <div className="rounded-xl border border-sky-500/60 bg-sky-950/88 px-3.5 py-1 text-xs font-bold text-sky-200 tabular-nums">
              حاجز أمني بعد {hud.checkpointDist} م — خفّف واربط الحزام
            </div>
          )}
          {hud.alerts.slice(0, 2).map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border px-3.5 py-1 text-xs font-extrabold shadow ${
                a.level === 'danger'
                  ? 'border-red-500/50 bg-red-950/90 text-red-200'
                  : a.level === 'warning'
                  ? 'border-amber-500/50 bg-amber-950/90 text-amber-200'
                  : a.level === 'success'
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-slate-600/60 bg-slate-900/90 text-slate-100'
              }`}
            >
              {a.textAr}
            </div>
          ))}
        </div>

        {/* Top-Left: Minimap + Wallet / License Points + Quick Action buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={onOpenTickets}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0d1117]/82 px-2.5 py-1.5 text-[11px] font-bold text-slate-100 shadow-lg hover:bg-slate-800"
            >
              <FileWarning className={`h-3.5 w-3.5 ${hud.unpaidTotalDa > 0 ? 'text-red-400' : 'text-emerald-400'}`} />
              <span className="tabular-nums">{hud.licensePoints} ن</span>
              {hud.unpaidTotalDa > 0 && (
                <span className="text-red-400 tabular-nums">· {hud.unpaidTotalDa} دج</span>
              )}
            </button>
            <button
              onClick={() => onWeather(nextWeather)}
              aria-label="تغيير الطقس"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0d1117]/82 text-amber-400 hover:bg-slate-800"
            >
              <WeatherIcon className="h-4 w-4" />
            </button>
            <button
              onClick={onCamera}
              aria-label="تغيير الكاميرا"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0d1117]/82 text-slate-200 hover:bg-slate-800"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              onClick={onReset}
              aria-label="إرجاع للمسار"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0d1117]/82 text-slate-200 hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={onMute}
              aria-label="الصوت"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0d1117]/82 text-slate-200 hover:bg-slate-800"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={onPause}
              aria-label="إيقاف مؤقت"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0d1117]/82 text-slate-200 hover:bg-slate-800"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          <canvas
            ref={miniRef}
            width={116}
            height={116}
            className="hidden h-[108px] w-[108px] rounded-2xl border border-white/15 shadow-xl sm:block"
          />
        </div>
      </div>

      {/* Mobile alert strip (centered near top on small screens) */}
      <div className="pointer-events-none fixed left-1/2 top-16 flex w-[92vw] max-w-sm -translate-x-1/2 flex-col items-center gap-1 md:hidden">
        {hud.policeChasing && (
          <div className="rounded-lg border border-red-500/70 bg-red-950/90 px-3 py-1 text-[11px] font-extrabold text-red-100">
            الشرطة تلاحقك ({hud.policeDistanceM} م)
          </div>
        )}
        {hud.wrongWay && (
          <div className="rounded-lg border border-red-500 bg-red-900/90 px-3 py-0.5 text-[11px] font-black text-white">
            اتجاه معاكس!
          </div>
        )}
        {hud.alerts.slice(0, 1).map((a) => (
          <div
            key={a.id}
            className={`rounded-lg border px-3 py-0.5 text-[11px] font-extrabold ${
              a.level === 'danger'
                ? 'border-red-500/60 bg-red-950/90 text-red-200'
                : a.level === 'warning'
                ? 'border-amber-500/60 bg-amber-950/90 text-amber-200'
                : a.level === 'success'
                ? 'border-emerald-500/60 bg-emerald-950/90 text-emerald-200'
                : 'border-slate-600/60 bg-slate-900/90 text-slate-100'
            }`}
          >
            {a.textAr}
          </div>
        ))}
      </div>

      {/* Authentic Police Ticket Toast (البروسي) */}
      {hud.latestTicket && (
        <div className="pointer-events-auto fixed left-3 top-20 z-30 w-64 rounded-xl border border-red-500/60 bg-[#141016]/95 p-3 shadow-2xl sm:left-4 sm:top-44">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-black text-red-400">محضر مخالفة · {hud.latestTicket.code}</div>
            <button onClick={onDismissTicket} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-0.5 text-xs font-extrabold text-white">{hud.latestTicket.titleAr}</div>
          <div className="mt-1 flex items-center justify-between text-[11px] font-bold tabular-nums">
            <span className="text-amber-400">{hud.latestTicket.fineDa.toLocaleString()} دج</span>
            <span className="text-red-400">-{hud.latestTicket.pointsLost} نقاط</span>
          </div>
        </div>
      )}

      {/* === BOTTOM-CENTER COMPACT INSTRUMENT CLUSTER === */}
      <div className="pointer-events-none flex justify-center pb-2 sm:pb-3">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0d1117]/86 px-4 py-2 shadow-xl">
          {/* Speed */}
          <div className="flex items-baseline gap-1">
            <span className={`text-2xl font-black leading-none tabular-nums sm:text-3xl ${overSpeed ? 'text-red-400' : 'text-white'}`}>
              {hud.speedKmh}
            </span>
            <span className="text-[10px] font-bold text-slate-400">كم/سا</span>
          </div>

          <div className="h-8 w-px bg-slate-700/80" />

          {/* Gear */}
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg font-black tabular-nums ${
            hud.stalled
              ? 'bg-red-600 text-white'
              : hud.gear === -1
              ? 'bg-amber-500 text-slate-950'
              : hud.gear === 0
              ? 'bg-slate-700 text-slate-200'
              : 'bg-slate-800 text-amber-400 border border-amber-500/40'
          }`}>
            {gearLabel}
          </div>

          {/* RPM bar + health/fault line */}
          <div className="w-28 sm:w-36">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 tabular-nums">
              <span>{hud.rpm} RPM</span>
              <span>{hud.slopeDeg !== 0 ? `${hud.slopeDeg > 0 ? '↗' : '↘'} ${Math.abs(hud.slopeDeg)}%` : hud.transmission === 'manual' ? 'يدوي' : 'أوتو'}</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.rpm >= hud.redlineRpm * 0.92 ? 'bg-red-500' : hud.rpm >= hud.redlineRpm * 0.72 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.round(rpmRatio * 100)}%` }}
              />
            </div>
            {/* Compact vehicle telemetry flags (only highlighted when warned) */}
            <div className="mt-1 flex items-center justify-between text-[9px] font-extrabold tabular-nums">
              <span className={hud.stalled ? 'text-red-400' : hud.engineRunning ? 'text-emerald-400' : 'text-slate-500'}>
                {hud.stalled ? 'منطفئ!' : hud.engineRunning ? 'محرك' : 'مطفأ'}
              </span>
              <span className={hud.clutchTemp > 75 ? 'text-red-400' : 'text-slate-400'}>لمب {hud.clutchTemp}°</span>
              <span className={hud.brakeTemp > 75 ? 'text-red-400' : 'text-slate-400'}>فر {hud.brakeTemp}°</span>
              <span className={hud.suspensionHealth < 60 ? 'text-amber-400' : 'text-slate-400'}>سوس {hud.suspensionHealth}%</span>
            </div>
          </div>

          {/* Active blinkers + ABS + Seatbelt */}
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className={`text-sm font-black ${hud.rightBlinker || hud.hazard ? 'text-emerald-400' : 'text-slate-700'}`}>▶</span>
            <span className={`text-sm font-black ${hud.leftBlinker || hud.hazard ? 'text-emerald-400' : 'text-slate-700'}`}>◀</span>
            {hud.absActive && <span className="text-[10px] font-black text-amber-400">ABS</span>}
            {!hud.seatbelt && <span className="text-[10px] font-black text-red-400">حزام</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
