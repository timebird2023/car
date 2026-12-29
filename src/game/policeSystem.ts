import { PoliceTicket } from './types';

const STORAGE_KEY = 'tekhyat_pro_profile_v1';

export interface DriverProfile {
  walletDa: number;
  licensePoints: number;
  tickets: PoliceTicket[];
  bestScore: number;
  totalKm: number;
  nextTicketId: number;
}

const DEFAULT_PROFILE: DriverProfile = {
  walletDa: 35000,
  licensePoints: 24,
  tickets: [],
  bestScore: 0,
  totalKm: 0,
  nextTicketId: 1001,
};

export function loadProfile(): DriverProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, tickets: [] };
    const parsed = JSON.parse(raw) as Partial<DriverProfile>;
    return {
      walletDa: typeof parsed.walletDa === 'number' ? parsed.walletDa : DEFAULT_PROFILE.walletDa,
      licensePoints: typeof parsed.licensePoints === 'number' ? parsed.licensePoints : DEFAULT_PROFILE.licensePoints,
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets.slice(0, 60) : [],
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      totalKm: typeof parsed.totalKm === 'number' ? parsed.totalKm : 0,
      nextTicketId: typeof parsed.nextTicketId === 'number' ? parsed.nextTicketId : 1001,
    };
  } catch {
    return { ...DEFAULT_PROFILE, tickets: [] };
  }
}

export function saveProfile(profile: DriverProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export type InfractionKind =
  | 'speeding-minor'
  | 'speeding-major'
  | 'speeding-extreme'
  | 'no-seatbelt'
  | 'no-headlights-night'
  | 'checkpoint-blow'
  | 'crash'
  | 'wrong-way'
  | 'dangerous-bump'
  | 'no-blinker';

const INFRACTION_DEFS: Record<
  InfractionKind,
  { code: string; titleAr: string; detailAr: string; fineDa: number; pointsLost: number }
> = {
  'speeding-minor': {
    code: 'PV-101',
    titleAr: 'تجاوز السرعة المحددة (خفيف)',
    detailAr: 'مخالفة رادار — تجاوز السرعة بـ 10 إلى 25 كم/سا',
    fineDa: 2500,
    pointsLost: 1,
  },
  'speeding-major': {
    code: 'PV-102',
    titleAr: 'تجاوز السرعة المحددة (متوسط)',
    detailAr: 'مخالفة رادار — تجاوز السرعة بـ 26 إلى 45 كم/سا',
    fineDa: 4000,
    pointsLost: 3,
  },
  'speeding-extreme': {
    code: 'PV-103',
    titleAr: 'سرعة مفرطة خطيرة جداً',
    detailAr: 'تجاوز السرعة بأكثر من 45 كم/سا — ملاحقة الشرطة',
    fineDa: 6000,
    pointsLost: 6,
  },
  'no-seatbelt': {
    code: 'PV-201',
    titleAr: 'عدم وضع حزام الأمان',
    detailAr: 'تم ضبط السائق بدون حزام أمان عند الحاجز الأمني',
    fineDa: 2000,
    pointsLost: 2,
  },
  'no-headlights-night': {
    code: 'PV-204',
    titleAr: 'السياقة بدون أضواء ليلاً',
    detailAr: 'انعدام الإنارة الأمامية في الليل أو المطر',
    fineDa: 3000,
    pointsLost: 2,
  },
  'checkpoint-blow': {
    code: 'PV-301',
    titleAr: 'عدم التوقف في حاجز أمني',
    detailAr: 'تجاوز حاجز الشرطة أو الدرك الوطني بسرعة عالية',
    fineDa: 5000,
    pointsLost: 4,
  },
  crash: {
    code: 'PV-402',
    titleAr: 'التسبب في حادث مرور',
    detailAr: 'اصطدام بمركبة أخرى مع أضرار مادية',
    fineDa: 4500,
    pointsLost: 3,
  },
  'wrong-way': {
    code: 'PV-305',
    titleAr: 'السياقة في الاتجاه المعاكس',
    detailAr: 'سونس إنتردي (Contresens) يعرّض حياة الغير للخطر',
    fineDa: 5000,
    pointsLost: 4,
  },
  'dangerous-bump': {
    code: 'PV-212',
    titleAr: 'القيادة بتهور فوق الممهلات',
    detailAr: 'عدم احترام إشارة الدودان وتهديد السلامة المرورية',
    fineDa: 2000,
    pointsLost: 1,
  },
  'no-blinker': {
    code: 'PV-209',
    titleAr: 'تغيير المسار بدون غماز',
    detailAr: 'تجاوز أو تغيير المسار أمام الدورية دون إشارة',
    fineDa: 1500,
    pointsLost: 1,
  },
};

export function issueTicket(
  profile: DriverProfile,
  kind: InfractionKind,
  recordedSpeed?: number,
  speedLimit?: number
): PoliceTicket {
  const def = INFRACTION_DEFS[kind];
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ticket: PoliceTicket = {
    id: profile.nextTicketId++,
    code: def.code,
    titleAr: def.titleAr,
    detailAr: def.detailAr,
    fineDa: def.fineDa,
    pointsLost: def.pointsLost,
    recordedSpeed: recordedSpeed !== undefined ? Math.round(recordedSpeed) : undefined,
    speedLimit,
    timestamp: `${hh}:${mm}`,
    paid: false,
  };
  profile.tickets.unshift(ticket);
  if (profile.tickets.length > 50) profile.tickets.length = 50;
  profile.licensePoints = Math.max(0, profile.licensePoints - def.pointsLost);
  saveProfile(profile);
  return ticket;
}

export function payTicket(profile: DriverProfile, ticketId: number): boolean {
  const t = profile.tickets.find((x) => x.id === ticketId);
  if (!t || t.paid || profile.walletDa < t.fineDa) return false;
  profile.walletDa -= t.fineDa;
  t.paid = true;
  saveProfile(profile);
  return true;
}

export function payAllTickets(profile: DriverProfile): number {
  let paidCount = 0;
  for (const t of profile.tickets) {
    if (!t.paid && profile.walletDa >= t.fineDa) {
      profile.walletDa -= t.fineDa;
      t.paid = true;
      paidCount++;
    }
  }
  if (paidCount > 0) saveProfile(profile);
  return paidCount;
}

export function restoreLicense(profile: DriverProfile): void {
  profile.licensePoints = 24;
  profile.walletDa = Math.max(profile.walletDa, 15000);
  saveProfile(profile);
}
