import { useState } from 'react';
import { Play, Car, MapPin, SlidersHorizontal, SignpostBig, FileWarning, ChevronDown, ChevronUp } from 'lucide-react';
import { CARS, MAPS } from '../game/cars';
import { CarSpec, ControlMode, GraphicsQuality, TransmissionMode, WeatherMode } from '../game/types';

interface Props {
  selectedCar: CarSpec;
  selectedColor: string;
  selectedMapId: string;
  transmission: TransmissionMode;
  controlMode: ControlMode;
  weather: WeatherMode;
  graphicsQuality: GraphicsQuality;
  licensePoints: number;
  unpaidTotalDa: number;
  walletDa: number;
  onSelectCar: (car: CarSpec) => void;
  onSelectColor: (hex: string) => void;
  onSelectMap: (id: string) => void;
  onTransmission: (m: TransmissionMode) => void;
  onControlMode: (m: ControlMode) => void;
  onWeather: (w: WeatherMode) => void;
  onGraphicsQuality: (q: GraphicsQuality) => void;
  onOpenSigns: () => void;
  onOpenTickets: () => void;
  onStart: () => void;
}

type DockTab = 'car' | 'map' | 'settings';

export function GarageMenu({
  selectedCar,
  selectedColor,
  selectedMapId,
  transmission,
  controlMode,
  weather,
  graphicsQuality,
  licensePoints,
  unpaidTotalDa,
  walletDa,
  onSelectCar,
  onSelectColor,
  onSelectMap,
  onTransmission,
  onControlMode,
  onWeather,
  onGraphicsQuality,
  onOpenSigns,
  onOpenTickets,
  onStart,
}: Props) {
  const [tab, setTab] = useState<DockTab>('car');
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* === MINIMAL TOP BAR (Brand + Wallet/License + Reference Modals) === */}
      <header className="pointer-events-auto flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-col">
          <h1 className="text-xl font-black tracking-tight text-white drop-shadow sm:text-2xl">
            تخياط <span className="text-amber-400">PRO</span>
          </h1>
          <div className="text-[11px] font-bold text-slate-200/90 tabular-nums drop-shadow">
            {walletDa.toLocaleString()} دج · رخصة {licensePoints}/24
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSigns}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0d1117]/82 px-3 py-2 text-xs font-extrabold text-slate-100 shadow-lg transition hover:border-amber-400/50 hover:text-amber-300"
          >
            <SignpostBig className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">دليل الإشارات</span>
          </button>
          <button
            onClick={onOpenTickets}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0d1117]/82 px-3 py-2 text-xs font-extrabold text-slate-100 shadow-lg transition hover:border-red-400/50"
          >
            <FileWarning className={`h-4 w-4 ${unpaidTotalDa > 0 ? 'text-red-400' : 'text-emerald-400'}`} />
            <span className="hidden sm:inline">البروسيات</span>
            {unpaidTotalDa > 0 && (
              <span className="text-red-400 tabular-nums">({unpaidTotalDa})</span>
            )}
          </button>
        </div>
      </header>

      {/* === UNOBSTRUCTED 3D CAR SPEC CHIP (Quiet top-right under brand on desktop) === */}
      <div className="pointer-events-none hidden px-6 sm:block">
        <div className="inline-flex flex-col rounded-xl bg-[#0d1117]/65 px-3.5 py-2 text-white">
          <div className="text-sm font-black">{selectedCar.nameAr}</div>
          <div className="text-[11px] font-semibold text-slate-300 tabular-nums">
            {selectedCar.hp} حصان · {selectedCar.torqueNm} Nm · {selectedCar.engineType === 'diesel' ? 'ديزل' : 'بنزين'} · {selectedCar.drivetrain} · {selectedCar.topSpeedKmh} كم/سا
          </div>
        </div>
      </div>

      {/* === BOTTOM COLLAPSIBLE GARAGE DOCK === */}
      <div className="pointer-events-auto mx-auto mb-2.5 flex w-[96vw] max-w-4xl flex-col items-center sm:mb-4">
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="mb-1 flex items-center gap-1 rounded-t-xl border border-b-0 border-white/15 bg-[#0d1117]/88 px-3.5 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
        >
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{collapsed ? 'إظهار القراج' : 'إخفاء للمعاينة'}</span>
        </button>

        {!collapsed && (
          <div className="w-full overflow-hidden rounded-2xl border border-white/15 bg-[#0d1117]/90 shadow-2xl">
            {/* Tab strip + Primary Play Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 sm:px-4">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setTab('car')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    tab === 'car' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Car className="h-3.5 w-3.5" />
                  <span>السيارات ({CARS.length})</span>
                </button>
                <button
                  onClick={() => setTab('map')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    tab === 'map' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>الخرائط ({MAPS.length})</span>
                </button>
                <button
                  onClick={() => setTab('settings')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    tab === 'settings' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>التحكم والطقس</span>
                </button>
              </div>

              <button
                onClick={onStart}
                className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-sm font-black text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>ابدأ القيادة</span>
              </button>
            </div>

            {/* Tab content */}
            <div className="px-3 py-2.5 sm:px-4 sm:py-3">
              {tab === 'car' && (
                <div className="space-y-2.5">
                  <div className="thin-scroll flex gap-2 overflow-x-auto pb-1">
                    {CARS.map((c) => {
                      const active = c.id === selectedCar.id;
                      return (
                        <button
                          key={c.id}
                          onClick={() => onSelectCar(c)}
                          className={`flex shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-right transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span className="whitespace-nowrap text-xs font-extrabold">{c.nameAr}</span>
                          <span className="whitespace-nowrap text-[10px] text-slate-400 tabular-nums">
                            {c.hp} حصان · {c.engineType === 'diesel' ? 'ديزل' : 'بنزين'} · {c.originTag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {/* Paint color swatches */}
                  <div className="flex items-center gap-2 overflow-x-auto">
                    <span className="shrink-0 text-[11px] font-bold text-slate-400">لون الهيكل:</span>
                    {selectedCar.colors.map((col) => (
                      <button
                        key={col.hex}
                        onClick={() => onSelectColor(col.hex)}
                        title={col.nameAr}
                        aria-label={col.nameAr}
                        className={`h-6 w-6 shrink-0 rounded-full border-2 transition ${
                          selectedColor === col.hex ? 'scale-110 border-amber-400' : 'border-white/25'
                        }`}
                        style={{ backgroundColor: col.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tab === 'map' && (
                <div className="thin-scroll flex gap-2 overflow-x-auto pb-1">
                  {MAPS.map((m) => {
                    const active = m.id === selectedMapId;
                    return (
                      <button
                        key={m.id}
                        onClick={() => onSelectMap(m.id)}
                        className={`flex w-56 shrink-0 flex-col items-start rounded-xl border p-2.5 text-right transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-xs font-extrabold">{m.nameAr}</span>
                          <span className="shrink-0 text-[10px] font-bold text-amber-400">{m.difficulty}</span>
                        </div>
                        <span className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">{m.subtitleAr}</span>
                        <span className="mt-1 text-[10px] font-semibold text-slate-300 tabular-nums">
                          {m.lengthKm} · حد {m.speedLimit} كم/سا
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'settings' && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs">
                  {/* Transmission */}
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-400">ناقل الحركة:</span>
                    <button
                      onClick={() => onTransmission('manual')}
                      className={`rounded-lg px-2.5 py-1 font-extrabold ${
                        transmission === 'manual' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      يدوي + لمبرياج
                    </button>
                    <button
                      onClick={() => onTransmission('auto')}
                      className={`rounded-lg px-2.5 py-1 font-extrabold ${
                        transmission === 'auto' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      أوتوماتيك
                    </button>
                  </div>

                  {/* Steering style */}
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-400">التوجيه:</span>
                    <button
                      onClick={() => onControlMode('arrows')}
                      className={`rounded-lg px-2.5 py-1 font-extrabold ${
                        controlMode === 'arrows' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      أسهم
                    </button>
                    <button
                      onClick={() => onControlMode('wheel')}
                      className={`rounded-lg px-2.5 py-1 font-extrabold ${
                        controlMode === 'wheel' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      مقود (Volant)
                    </button>
                  </div>

                  {/* Weather */}
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-400">الأجواء:</span>
                    {([
                      ['sunny', 'مشمس'],
                      ['sunset', 'غروب'],
                      ['night', 'ليل'],
                      ['rain', 'مطر'],
                    ] as [WeatherMode, string][]).map(([w, lbl]) => (
                      <button
                        key={w}
                        onClick={() => onWeather(w)}
                        className={`rounded-lg px-2.5 py-1 font-extrabold ${
                          weather === w ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Graphics quality tuned for budget phones like Samsung Galaxy M13 */}
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-400">الجودة:</span>
                    {([
                      ['eco', 'اقتصادي (M13)'],
                      ['balanced', 'متوازن'],
                      ['high', 'عالي'],
                    ] as [GraphicsQuality, string][]).map(([q, lbl]) => (
                      <button
                        key={q}
                        onClick={() => onGraphicsQuality(q)}
                        className={`rounded-lg px-2.5 py-1 font-extrabold ${
                          graphicsQuality === q ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
