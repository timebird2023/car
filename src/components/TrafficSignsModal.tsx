import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_LABELS, TRAFFIC_SIGNS, getSignDataUrl } from '../game/trafficSigns';
import { SignCategory } from '../game/types';

interface Props {
  onClose: () => void;
}

const CATS: ('all' | SignCategory)[] = ['all', 'prohibition', 'priority', 'danger', 'mandatory', 'info'];

export function TrafficSignsModal({ onClose }: Props) {
  const [cat, setCat] = useState<'all' | SignCategory>('all');

  const items = useMemo(() => {
    const filtered = cat === 'all' ? TRAFFIC_SIGNS : TRAFFIC_SIGNS.filter((s) => s.category === cat);
    return filtered.map((def) => ({ def, src: getSignDataUrl(def.id) }));
  }, [cat]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#11161f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-lg font-black text-amber-400 sm:text-xl">دليل إشارات المرور الجزائرية ({TRAFFIC_SIGNS.length} لوحة)</h2>
            <p className="text-xs text-slate-400">كل الإشارات الموجودة فعلياً على طرقات اللعبة</p>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-200 transition hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/80 px-5 py-3">
          {CATS.map((c) => {
            const active = cat === c;
            const label = c === 'all' ? `الكل (${TRAFFIC_SIGNS.length})` : CATEGORY_LABELS[c];
            return (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  active ? 'bg-amber-500 text-slate-950' : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="thin-scroll grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ def, src }) => (
            <div
              key={def.id}
              className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3"
            >
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-800/60 p-1.5">
                {src && <img src={src} alt={def.nameAr} className="max-h-full max-w-full object-contain" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-amber-400/90">{CATEGORY_LABELS[def.category]}</div>
                <div className="mt-0.5 text-sm font-extrabold leading-tight text-white">{def.nameAr}</div>
                <div className="text-[11px] font-medium text-slate-400">{def.nameFr}</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">{def.descriptionAr}</p>
                {def.fineDa && (
                  <div className="mt-1.5 text-[11px] font-bold text-red-400 tabular-nums">
                    غرامة: {def.fineDa} دج
                    {def.pointsPenalty ? ` · -${def.pointsPenalty} نقطة` : ''}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
