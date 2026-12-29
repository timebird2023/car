import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Play, Home, SignpostBig } from 'lucide-react';
import { TekhyatEngine } from './game/engine';
import { CARS, MAPS } from './game/cars';
import { CarSpec, ControlMode, GraphicsQuality, HudSnapshot, TransmissionMode, WeatherMode } from './game/types';
import { GarageMenu } from './components/GarageMenu';
import { DrivingHUD } from './components/DrivingHUD';
import { TouchControls } from './components/TouchControls';
import { TrafficSignsModal } from './components/TrafficSignsModal';
import { TicketsModal } from './components/TicketsModal';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TekhyatEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [minimapPath, setMinimapPath] = useState<{ x: number; z: number }[]>([]);
  const [selectedCar, setSelectedCar] = useState<CarSpec>(CARS[0]);
  const [selectedColor, setSelectedColor] = useState<string>(CARS[0].defaultColor);
  const [selectedMapId, setSelectedMapId] = useState<string>(MAPS[0].id);
  const [transmission, setTransmission] = useState<TransmissionMode>('manual');
  const [controlMode, setControlMode] = useState<ControlMode>('arrows');
  const [weather, setWeather] = useState<WeatherMode>('sunny');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('tekhyat_quality');
      if (saved === 'eco' || saved === 'balanced' || saved === 'high') return saved;
    } catch {}
    return 'eco';
  });
  const [showSigns, setShowSigns] = useState(false);
  const [showTickets, setShowTickets] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const eng = new TekhyatEngine(
      el,
      (snap) => setHud(snap),
      (path) => setMinimapPath(path)
    );
    engineRef.current = eng;
    return () => {
      eng.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectCar = (car: CarSpec) => {
    setSelectedCar(car);
    setSelectedColor(car.defaultColor);
    engineRef.current?.loadPlayerCar(car, car.defaultColor);
  };

  const handleSelectColor = (hex: string) => {
    setSelectedColor(hex);
    engineRef.current?.setCarColor(hex);
  };

  const handleSelectMap = (id: string) => {
    setSelectedMapId(id);
    const meta = MAPS.find((m) => m.id === id);
    if (meta) {
      setWeather(meta.defaultWeather);
      engineRef.current?.applyWeather(meta.defaultWeather);
    }
  };

  const handleTransmission = (m: TransmissionMode) => {
    setTransmission(m);
    engineRef.current?.setTransmission(m);
  };

  const handleWeather = (w: WeatherMode) => {
    setWeather(w);
    engineRef.current?.applyWeather(w);
  };

  const handleGraphicsQuality = (q: GraphicsQuality) => {
    setGraphicsQuality(q);
    engineRef.current?.setGraphicsQuality(q);
  };

  const handleStart = () => {
    engineRef.current?.startGame(selectedMapId, selectedCar, selectedColor, transmission, weather);
  };

  const phase = hud?.phase ?? 'menu';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1117]">
      {/* Isolated WebGL viewport container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Menu / Live 3D Showroom Garage */}
      {phase === 'menu' && (
        <GarageMenu
          selectedCar={selectedCar}
          selectedColor={selectedColor}
          selectedMapId={selectedMapId}
          transmission={transmission}
          controlMode={controlMode}
          weather={weather}
          graphicsQuality={graphicsQuality}
          licensePoints={hud?.licensePoints ?? 24}
          unpaidTotalDa={hud?.unpaidTotalDa ?? 0}
          walletDa={hud?.walletDa ?? 35000}
          onSelectCar={handleSelectCar}
          onSelectColor={handleSelectColor}
          onSelectMap={handleSelectMap}
          onTransmission={handleTransmission}
          onControlMode={setControlMode}
          onWeather={handleWeather}
          onGraphicsQuality={handleGraphicsQuality}
          onOpenSigns={() => setShowSigns(true)}
          onOpenTickets={() => setShowTickets(true)}
          onStart={handleStart}
        />
      )}

      {/* Loading screen */}
      {phase === 'loading' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0d1117]/95 px-6 text-center">
          <h2 className="text-2xl font-black text-white">
            تخياط <span className="text-amber-400">PRO</span>
          </h2>
          <p className="mt-2 text-sm font-bold text-slate-300">{hud?.loadingText || 'جاري التحميل...'}</p>
          <div className="mt-4 h-2.5 w-64 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-amber-500 transition-all duration-200"
              style={{ width: `${hud?.loadingProgress ?? 15}%` }}
            />
          </div>
        </div>
      )}

      {/* Active Driving HUD & Multi-Touch Controls */}
      {phase === 'playing' && hud && (
        <>
          <DrivingHUD
            hud={hud}
            minimapPath={minimapPath}
            onPause={() => engineRef.current?.setPaused(true)}
            onCamera={() => engineRef.current?.cycleCamera()}
            onMute={() => engineRef.current?.toggleMute()}
            onWeather={handleWeather}
            onReset={() => engineRef.current?.resetToRoad()}
            onOpenTickets={() => setShowTickets(true)}
            onDismissTicket={() => engineRef.current?.dismissLatestTicket()}
          />
          <TouchControls
            hud={hud}
            controlMode={controlMode}
            onInput={(p) => engineRef.current?.setTouchInput(p)}
            onShiftUp={() => engineRef.current?.shiftUp()}
            onShiftDown={() => engineRef.current?.shiftDown()}
            onSetGear={(g) => engineRef.current?.setGear(g)}
            onEngineToggle={() => engineRef.current?.toggleEngineStart()}
            onSeatbelt={() => engineRef.current?.toggleSeatbelt()}
            onLights={() => engineRef.current?.cycleLights()}
            onBlinker={(side) => engineRef.current?.toggleBlinker(side)}
            onHorn={(on) => engineRef.current?.setHorn(on)}
          />
        </>
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-slate-700 bg-[#11161f] p-6 text-center shadow-2xl">
            <h2 className="text-xl font-black text-white">إيقاف مؤقت</h2>
            <p className="text-xs text-slate-400">
              لوحة المفاتيح: WASD/أسهم · C/Shift للمبرياج · Q/E فيتاس · F تشغيل · B حزام · L أضواء · Z/X غماز · Space فرملة يد · H كلاكسون · V كاميرا
            </p>
            <button
              onClick={() => engineRef.current?.setPaused(false)}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>مواصلة القيادة</span>
            </button>
            <button
              onClick={() => setShowSigns(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-bold text-slate-100 hover:bg-slate-700"
            >
              <SignpostBig className="h-4 w-4 text-amber-400" />
              <span>دليل إشارات المرور</span>
            </button>
            <button
              onClick={() => engineRef.current?.returnToMenu()}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-800"
            >
              <Home className="h-4 w-4" />
              <span>العودة للقراج</span>
            </button>
          </div>
        </div>
      )}

      {/* License Suspended Overlay (when 24 points hit 0!) */}
      {phase === 'suspended' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-red-500/50 bg-[#180f12] p-6 text-center shadow-2xl">
            <ShieldAlert className="h-12 w-12 text-red-400" />
            <h2 className="text-xl font-black text-white">تم سحب رخصة السياقة!</h2>
            <p className="text-sm text-slate-300">
              نفدت جميع نقاط رخصتك (0 / 24) بسبب المخالفات المتكررة (البروسيات). يمكنك إعادة التكوين واسترجاع النقاط لمواصلة القيادة.
            </p>
            <div className="flex w-full gap-2 pt-2">
              <button
                onClick={() => engineRef.current?.restoreDriverLicense()}
                className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-400"
              >
                إعادة التكوين (24 نقطة)
              </button>
              <button
                onClick={() => engineRef.current?.returnToMenu()}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
              >
                القراج
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showSigns && <TrafficSignsModal onClose={() => setShowSigns(false)} />}
      {showTickets && hud && (
        <TicketsModal
          tickets={hud.tickets}
          walletDa={hud.walletDa}
          licensePoints={hud.licensePoints}
          unpaidTotalDa={hud.unpaidTotalDa}
          onPayTicket={(id) => engineRef.current?.payTicketById(id)}
          onPayAll={() => engineRef.current?.payAllPendingTickets()}
          onRestoreLicense={() => engineRef.current?.restoreDriverLicense()}
          onClose={() => setShowTickets(false)}
        />
      )}
    </div>
  );
}
