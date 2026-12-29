import { X, ShieldAlert, CheckCircle2, Wallet } from 'lucide-react';
import { PoliceTicket } from '../game/types';

interface Props {
  tickets: PoliceTicket[];
  walletDa: number;
  licensePoints: number;
  unpaidTotalDa: number;
  onPayTicket: (id: number) => void;
  onPayAll: () => void;
  onRestoreLicense: () => void;
  onClose: () => void;
}

export function TicketsModal({
  tickets,
  walletDa,
  licensePoints,
  unpaidTotalDa,
  onPayTicket,
  onPayAll,
  onRestoreLicense,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#11161f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-red-400" />
            <div>
              <h2 className="text-lg font-black text-white sm:text-xl">سجل البروسيات ومخالفات الشرطة</h2>
              <p className="text-xs text-slate-400">
                الرصيد: <span className="font-bold text-amber-400 tabular-nums">{walletDa.toLocaleString()} دج</span>
                {' · '}
                نقاط الرخصة: <span className={`font-bold tabular-nums ${licensePoints <= 6 ? 'text-red-400' : 'text-emerald-400'}`}>{licensePoints} / 24</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-200 transition hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary action row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/60 px-5 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Wallet className="h-4 w-4 text-amber-400" />
            <span>المجموع غير المسدّد:</span>
            <span className="font-black text-red-400 tabular-nums">{unpaidTotalDa.toLocaleString()} دج</span>
          </div>
          <div className="flex gap-2">
            {licensePoints < 24 && (
              <button
                onClick={onRestoreLicense}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                استرجاع النقاط (تكوين)
              </button>
            )}
            {unpaidTotalDa > 0 && (
              <button
                onClick={onPayAll}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
              >
                تسديد الكل
              </button>
            )}
          </div>
        </div>

        {/* Ticket list */}
        <div className="thin-scroll flex-1 overflow-y-auto p-4">
          {tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <div className="text-base font-extrabold text-white">سجلك نظيف — ولا مخالفة</div>
              <p className="text-xs text-slate-400">احترم السرعة المحددة، اربط الحزام، وخفف عند الدودانات والحواجز الأمنية.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                    t.paid
                      ? 'border-slate-800 bg-slate-900/40 opacity-70'
                      : 'border-red-500/30 bg-red-950/20'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                      <span className="font-bold text-red-400">محضر #{t.id}</span>
                      <span>·</span>
                      <span>{t.code}</span>
                      <span>·</span>
                      <span>{t.timestamp}</span>
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-white">{t.titleAr}</div>
                    <div className="text-xs text-slate-300">
                      {t.detailAr}
                      {t.recordedSpeed !== undefined && t.speedLimit !== undefined && (
                        <span className="mr-2 font-bold text-amber-400 tabular-nums">
                          ({t.recordedSpeed} / {t.speedLimit} كم/سا)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-left">
                      <div className="text-sm font-black text-white tabular-nums">{t.fineDa.toLocaleString()} دج</div>
                      <div className="text-[11px] font-bold text-red-400 tabular-nums">-{t.pointsLost} نقاط</div>
                    </div>
                    {t.paid ? (
                      <span className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">مسدّد</span>
                    ) : (
                      <button
                        disabled={walletDa < t.fineDa}
                        onClick={() => onPayTicket(t.id)}
                        className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ادفع الآن
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
