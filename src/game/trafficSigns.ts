import * as THREE from 'three';
import { TrafficSignDef } from './types';

// Complete Algerian / Vienna Convention traffic sign catalog
export const TRAFFIC_SIGNS: TrafficSignDef[] = [
  // === ممنوعات (Prohibition) ===
  { id: 'limit-30', category: 'prohibition', shape: 'circle-red', value: '30', nameAr: 'السرعة القصوى 30 كم/سا', nameFr: 'Limitation 30', descriptionAr: 'منطقة دودانات أو مدارس — ممنوع تجاوز 30 كم/سا', fineDa: 2500, pointsPenalty: 2 },
  { id: 'limit-40', category: 'prohibition', shape: 'circle-red', value: '40', nameAr: 'السرعة القصوى 40 كم/سا', nameFr: 'Limitation 40', descriptionAr: 'سرعة محددة قبل المنعطفات أو الحواجز الأمنية', fineDa: 2500, pointsPenalty: 2 },
  { id: 'limit-50', category: 'prohibition', shape: 'circle-red', value: '50', nameAr: 'السرعة القصوى 50 كم/سا', nameFr: 'Limitation 50', descriptionAr: 'داخل التجمعات السكنية والمدن', fineDa: 3000, pointsPenalty: 2 },
  { id: 'limit-60', category: 'prohibition', shape: 'circle-red', value: '60', nameAr: 'السرعة القصوى 60 كم/سا', nameFr: 'Limitation 60', descriptionAr: 'طريق حضري مزدوج أو منحدر', fineDa: 3000, pointsPenalty: 2 },
  { id: 'limit-80', category: 'prohibition', shape: 'circle-red', value: '80', nameAr: 'السرعة القصوى 80 كم/سا', nameFr: 'Limitation 80', descriptionAr: 'الطريق الوطني السريع خارج المدينة', fineDa: 4000, pointsPenalty: 3 },
  { id: 'limit-100', category: 'prohibition', shape: 'circle-red', value: '100', nameAr: 'السرعة القصوى 100 كم/سا', nameFr: 'Limitation 100', descriptionAr: 'طريق سريع مفتوح أو الطريق الصحراوي N1', fineDa: 5000, pointsPenalty: 4 },
  { id: 'limit-120', category: 'prohibition', shape: 'circle-red', value: '120', nameAr: 'السرعة القصوى 120 كم/سا', nameFr: 'Limitation 120', descriptionAr: 'الطريق السيار شرق-غرب في الظروف العادية', fineDa: 5000, pointsPenalty: 4 },
  { id: 'end-limit', category: 'prohibition', shape: 'circle-red', icon: 'end-limit', nameAr: 'نهاية تحديد السرعة', nameFr: 'Fin de limitation', descriptionAr: 'تنتهي جميع الممنوعات المحددة مسبقاً' },
  { id: 'no-overtake', category: 'prohibition', shape: 'circle-red', icon: 'no-overtake', nameAr: 'ممنوع التجاوز', nameFr: 'Interdiction de dépasser', descriptionAr: 'ممنوع الدوبلاج للمركبات الخفيفة', fineDa: 3000, pointsPenalty: 2 },
  { id: 'end-no-overtake', category: 'prohibition', shape: 'circle-red', icon: 'end-no-overtake', nameAr: 'نهاية منع التجاوز', nameFr: 'Fin interdiction de dépasser', descriptionAr: 'يسمح بالدوبلاج بعد التأكد من خلو المسار' },
  { id: 'no-entry', category: 'prohibition', shape: 'circle-red', icon: 'no-entry', nameAr: 'ممنوع المرور (سونس إنتردي)', nameFr: 'Sens interdit', descriptionAr: 'دخول اتجاه معاكس يعرضك لبروسي ثقيل', fineDa: 5000, pointsPenalty: 4 },
  { id: 'no-parking', category: 'prohibition', shape: 'circle-red', icon: 'no-parking', nameAr: 'ممنوع التوقف', nameFr: 'Stationnement interdit', descriptionAr: 'ممنوع ركن السيارة على حافة الطريق', fineDa: 2000, pointsPenalty: 0 },
  { id: 'no-stopping', category: 'prohibition', shape: 'circle-red', icon: 'no-stopping', nameAr: 'ممنوع الوقوف والتوقف', nameFr: 'Arrêt et stationnement interdits', descriptionAr: 'لا توقف حتى للحظات', fineDa: 2500, pointsPenalty: 1 },
  { id: 'no-horn', category: 'prohibition', shape: 'circle-red', icon: 'no-horn', nameAr: 'ممنوع الكلاكسون', nameFr: 'Klaxon interdit', descriptionAr: 'قرب المستشفيات والمدارس', fineDa: 1500, pointsPenalty: 0 },
  { id: 'no-uturn', category: 'prohibition', shape: 'circle-red', icon: 'no-uturn', nameAr: 'ممنوع نصف دورة', nameFr: 'Demi-tour interdit', descriptionAr: 'ممنوع القيام بديمي تور في هذا المقطع', fineDa: 2500, pointsPenalty: 2 },
  { id: 'no-left', category: 'prohibition', shape: 'circle-red', icon: 'no-left', nameAr: 'ممنوع الانعطاف يساراً', nameFr: 'Interdit de tourner à gauche', descriptionAr: 'تابع السير أو انعطف يميناً' },
  { id: 'no-right', category: 'prohibition', shape: 'circle-red', icon: 'no-right', nameAr: 'ممنوع الانعطاف يميناً', nameFr: 'Interdit de tourner à droite', descriptionAr: 'تابع السير أو انعطف يساراً' },
  { id: 'no-trucks', category: 'prohibition', shape: 'circle-red', icon: 'no-trucks', nameAr: 'ممنوع على الشاحنات', nameFr: 'Interdit aux poids lourds', descriptionAr: 'مخصص للمركبات الخفيفة فقط' },

  // === الأولوية (Priority) ===
  { id: 'stop', category: 'priority', shape: 'octagon', icon: 'stop', nameAr: 'قف (STOP)', nameFr: 'STOP', descriptionAr: 'توقف تام واجباري قبل خط التوقف أو الحاجز', fineDa: 4000, pointsPenalty: 3 },
  { id: 'give-way', category: 'priority', shape: 'triangle', icon: 'give-way', nameAr: 'ترك المرور', nameFr: 'Cédez le passage', descriptionAr: 'اترك الأولوية للسيارات في الطريق الرئيسي' },
  { id: 'priority-road', category: 'priority', shape: 'diamond', icon: 'priority', nameAr: 'طريق ذو أولوية', nameFr: 'Route prioritaire', descriptionAr: 'لك الأولوية في جميع التقاطعات القادمة' },
  { id: 'end-priority', category: 'priority', shape: 'diamond', icon: 'end-priority', nameAr: 'نهاية الأولوية', nameFr: 'Fin de priorité', descriptionAr: 'الأولوية لليمين من التقاطع القادم' },

  // === خطر (Danger / Warning) ===
  { id: 'danger-bump', category: 'danger', shape: 'triangle', icon: 'bump', nameAr: 'خطر: دودان (مطب سرعة)', nameFr: 'Ralentisseur / Dos d\'âne', descriptionAr: 'خفف السرعة لأقل من 30 كم/سا لحماية السوسپونسيون والكارتير' },
  { id: 'danger-curve-l', category: 'danger', shape: 'triangle', icon: 'curve-left', nameAr: 'منعطف خطير يساراً', nameFr: 'Virage dangereux à gauche', descriptionAr: 'خفف السرعة وانزل في الفيتاس قبل الدخول' },
  { id: 'danger-curve-r', category: 'danger', shape: 'triangle', icon: 'curve-right', nameAr: 'منعطف خطير يميناً', nameFr: 'Virage dangereux à droite', descriptionAr: 'احذر الانزلاق وتجنب الفرامل داخل المنعطف' },
  { id: 'danger-double', category: 'danger', shape: 'triangle', icon: 'double-curve', nameAr: 'منعطفات متتالية', nameFr: 'Succession de virages', descriptionAr: 'حافظ على مسارك وقلل السرعة' },
  { id: 'danger-ped', category: 'danger', shape: 'triangle', icon: 'pedestrian', nameAr: 'ممر راجلين', nameFr: 'Passage piétons', descriptionAr: 'انتبه للمارة وخفف السرعة' },
  { id: 'danger-school', category: 'danger', shape: 'triangle', icon: 'school', nameAr: 'انتبه: أطفال / مدرسة', nameFr: 'Zone scolaire', descriptionAr: 'خفف السرعة لأقل من 30 كم/سا' },
  { id: 'danger-slippery', category: 'danger', shape: 'triangle', icon: 'slippery', nameAr: 'طريق زلق', nameFr: 'Chaussée glissante', descriptionAr: 'حذار من المطر وزيت الطرقات وتفادى الفرملة المفاجئة' },
  { id: 'danger-rocks', category: 'danger', shape: 'triangle', icon: 'falling-rocks', nameAr: 'خطر تساقط الحجارة', nameFr: 'Chute de pierres', descriptionAr: 'يكثر في طرقات الجبال مثل الشفة وقسنطينة' },
  { id: 'danger-works', category: 'danger', shape: 'triangle', icon: 'road-works', nameAr: 'أشغال عمومية', nameFr: 'Travaux', descriptionAr: 'طريق ضيق وعمال على المسار' },
  { id: 'danger-lights', category: 'danger', shape: 'triangle', icon: 'traffic-light', nameAr: 'إشارات ضوئية أمامك', nameFr: 'Feux tricolores', descriptionAr: 'استعد للتوقف عند الضوء الأحمر' },
  { id: 'danger-animals', category: 'danger', shape: 'triangle', icon: 'animals', nameAr: 'عبور حيوانات / جمال', nameFr: 'Passage d\'animaux', descriptionAr: 'خطر عبور المواشي والجمال خاصة في الصحراء' },
  { id: 'danger-roundabout', category: 'danger', shape: 'triangle', icon: 'roundabout', nameAr: 'محور دوراني (روبووان)', nameFr: 'Carrefour giratoire', descriptionAr: 'الأولوية للقادم من اليسار داخل الروبووان' },
  { id: 'danger-steep-up', category: 'danger', shape: 'triangle', icon: 'steep-up', nameAr: 'صعود حاد 10%', nameFr: 'Montée dangereuse', descriptionAr: 'استعد للفيـتاس الأول والثاني ونقطة تلامس اللمبرياج' },
  { id: 'danger-steep-down', category: 'danger', shape: 'triangle', icon: 'steep-down', nameAr: 'منحدر خطير 10%', nameFr: 'Descente dangereuse', descriptionAr: 'استعمل فرملة المحرك حتى لا تسخن الفرامل' },
  { id: 'danger-inter', category: 'danger', shape: 'triangle', icon: 'intersection', nameAr: 'تقاطع طرق', nameFr: 'Intersection', descriptionAr: 'انتبه للأولوية لليمين' },

  // === إجباري (Mandatory) ===
  { id: 'mand-straight', category: 'mandatory', shape: 'circle-blue', icon: 'arrow-up', nameAr: 'اتجاه إجباري للأمام', nameFr: 'Direction obligatoire tout droit', descriptionAr: 'مواصلة السير للأمام فقط' },
  { id: 'mand-right', category: 'mandatory', shape: 'circle-blue', icon: 'arrow-right', nameAr: 'انعطاف إجباري يميناً', nameFr: 'Obligation de tourner à droite', descriptionAr: 'يجب الانعطاف لليمين' },
  { id: 'mand-left', category: 'mandatory', shape: 'circle-blue', icon: 'arrow-left', nameAr: 'انعطاف إجباري يساراً', nameFr: 'Obligation de tourner à gauche', descriptionAr: 'يجب الانعطاف لليسار' },
  { id: 'mand-up-right', category: 'mandatory', shape: 'circle-blue', icon: 'arrow-up-right', nameAr: 'للأمام أو يميناً', nameFr: 'Tout droit ou à droite', descriptionAr: 'مسموح بالأمام أو اليمين فقط' },
  { id: 'mand-keep-right', category: 'mandatory', shape: 'circle-blue', icon: 'keep-right', nameAr: 'التزم اليمين', nameFr: 'Contournement par la droite', descriptionAr: 'تجاوز العائق من الجهة اليمنى' },
  { id: 'mand-keep-left', category: 'mandatory', shape: 'circle-blue', icon: 'keep-left', nameAr: 'التزم اليسار', nameFr: 'Contournement par la gauche', descriptionAr: 'تجاوز العائق من الجهة اليسرى' },
  { id: 'mand-roundabout', category: 'mandatory', shape: 'circle-blue', icon: 'roundabout', nameAr: 'اتجاه دوراني إجباري', nameFr: 'Sens giratoire obligatoire', descriptionAr: 'الدخول عكس عقارب الساعة' },
  { id: 'mand-min-30', category: 'mandatory', shape: 'circle-blue', value: '30', nameAr: 'سرعة دنيا إجبارية 30', nameFr: 'Vitesse minimale 30', descriptionAr: 'لا تسق بأقل من 30 كم/سا في المسار السريع' },
  { id: 'mand-min-50', category: 'mandatory', shape: 'circle-blue', value: '50', nameAr: 'سرعة دنيا إجبارية 50', nameFr: 'Vitesse minimale 50', descriptionAr: 'لضمان سيولة حركة المرور' },

  // === إرشاد وولايات (Information & Local DZ) ===
  { id: 'info-parking', category: 'info', shape: 'rect-blue', icon: 'parking', nameAr: 'موقف سيارات (P)', nameFr: 'Parking', descriptionAr: 'موقف مخصص لركن المركبات' },
  { id: 'info-hospital', category: 'info', shape: 'rect-blue', icon: 'hospital', nameAr: 'مستشفى / استعجالات (H)', nameFr: 'Hôpital / Urgences', descriptionAr: 'خفف السرعة وامنع الكلاكسون' },
  { id: 'info-fuel', category: 'info', shape: 'rect-blue', icon: 'fuel', nameAr: 'محطة وقود (نفطال)', nameFr: 'Station Service', descriptionAr: 'بنزين، مازوت وغاز GPL' },
  { id: 'info-radar', category: 'info', shape: 'rect-yellow', icon: 'radar', nameAr: 'منطقة مراقبة بالرادار', nameFr: 'Contrôle Radar', descriptionAr: 'السرعة مراقبة أوتوماتيكياً بالكاميرا' },
  { id: 'info-police', category: 'info', shape: 'rect-white', icon: 'police', nameAr: 'حاجز أمني / الدرك الوطني', nameFr: 'Barrage Police / Gendarmerie', descriptionAr: 'خفف السرعة، اربط الحزام وأطفئ الأضواء العالية' },
  { id: 'info-mosque', category: 'info', shape: 'rect-green', icon: 'mosque', nameAr: 'مسجد / الجامع الأعظم', nameFr: 'Mosquée', descriptionAr: 'معلم ديني قريب من الطريق' },
  { id: 'info-dz-algiers', category: 'info', shape: 'rect-blue', icon: 'highway-city', value: 'الجزائر · باب الزوار', nameAr: 'لوحة إرشاد: الجزائر', nameFr: 'Alger · Bab Ezzouar', descriptionAr: 'مسار الطريق الوطني رقم 11' },
  { id: 'info-dz-oran', category: 'info', shape: 'rect-blue', icon: 'highway-city', value: 'وهران · الكورنيش', nameFr: 'Oran · Corniche', nameAr: 'لوحة إرشاد: وهران', descriptionAr: 'اتجاه الساحل الوهراني' },
  { id: 'info-dz-constantine', category: 'info', shape: 'rect-green', icon: 'highway-city', value: 'قسنطينة · سطيف', nameFr: 'Constantine · Sétif', nameAr: 'لوحة إرشاد: قسنطينة', descriptionAr: 'مرتفعات الشرق الجزائري' },
  { id: 'info-dz-sahara', category: 'info', shape: 'rect-green', icon: 'highway-city', value: 'غرداية · المنيعة N1', nameFr: 'Ghardaïa · N1', nameAr: 'لوحة إرشاد: الصحراء', descriptionAr: 'الطريق الوطني العابر للصحراء' },
];

export const SIGN_BY_ID: Record<string, TrafficSignDef> = {};
for (const s of TRAFFIC_SIGNS) SIGN_BY_ID[s.id] = s;

export const CATEGORY_LABELS: Record<TrafficSignDef['category'], string> = {
  prohibition: 'ممنوعات',
  priority: 'الأولوية',
  danger: 'خطر وتحذير',
  mandatory: 'إجباري',
  info: 'إرشاد وولايات',
};

const signDataUrlCache = new Map<string, string>();
const signTextureCache = new Map<string, THREE.CanvasTexture>();

export function renderSignCanvas(def: TrafficSignDef, size = 256): HTMLCanvasElement {
  const isWide = def.shape === 'rect-blue' || def.shape === 'rect-green' || def.shape === 'rect-white' || def.shape === 'rect-yellow';
  const w = def.icon === 'highway-city' ? size * 1.9 : isWide ? size * 1.15 : size;
  const h = def.icon === 'highway-city' ? size * 0.9 : size;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = Math.min(w, h) * 0.45;

  // Draw base shape
  if (def.shape === 'circle-red') {
    const isEnd = def.icon === 'end-limit' || def.icon === 'end-no-overtake';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = isEnd ? '#f8fafc' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = r * 0.2;
    ctx.strokeStyle = isEnd ? '#334155' : '#dc2626';
    ctx.stroke();
    if (isEnd) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = r * 0.08;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + r + i * r * 0.14);
        ctx.lineTo(cx + r, cy - r + i * r * 0.14);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (def.icon === 'no-parking' || def.icon === 'no-stopping') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
      ctx.fillStyle = '#1d4ed8';
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = r * 0.18;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.62);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.62);
      ctx.stroke();
      if (def.icon === 'no-stopping') {
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.62, cy - r * 0.62);
        ctx.lineTo(cx - r * 0.62, cy + r * 0.62);
        ctx.stroke();
      }
      return canvas;
    }
    if (def.icon === 'no-entry') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - r * 0.68, cy - r * 0.18, r * 1.36, r * 0.36);
      return canvas;
    }
  } else if (def.shape === 'circle-blue') {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.lineWidth = r * 0.08;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  } else if (def.shape === 'octagon') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = r * 0.08;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(r * 0.56)}px CairoLocal, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('قف', cx, cy - r * 0.14);
    ctx.font = `800 ${Math.round(r * 0.34)}px CairoLocal, sans-serif`;
    ctx.fillText('STOP', cx, cy + r * 0.34);
    return canvas;
  } else if (def.shape === 'triangle') {
    const inv = def.icon === 'give-way';
    ctx.beginPath();
    if (inv) {
      ctx.moveTo(cx - r * 0.98, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.98, cy - r * 0.72);
      ctx.lineTo(cx, cy + r * 0.92);
    } else {
      ctx.moveTo(cx, cy - r * 0.95);
      ctx.lineTo(cx + r * 0.98, cy + r * 0.78);
      ctx.lineTo(cx - r * 0.98, cy + r * 0.78);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = r * 0.19;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();
  } else if (def.shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = r * 0.08;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.66);
    ctx.lineTo(cx + r * 0.66, cy);
    ctx.lineTo(cx, cy + r * 0.66);
    ctx.lineTo(cx - r * 0.66, cy);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = r * 0.05;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    if (def.icon === 'end-priority') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy + r * 0.55);
      ctx.lineTo(cx + r * 0.55, cy - r * 0.55);
      ctx.stroke();
    }
    return canvas;
  } else if (isWide) {
    const pad = 10;
    const rad = 18;
    const bg =
      def.shape === 'rect-blue'
        ? '#1d4ed8'
        : def.shape === 'rect-green'
        ? '#15803d'
        : def.shape === 'rect-yellow'
        ? '#f59e0b'
        : '#f8fafc';
    const fg = def.shape === 'rect-yellow' || def.shape === 'rect-white' ? '#0f172a' : '#ffffff';
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = fg === '#ffffff' ? '#ffffff' : '#0f172a';
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (def.icon === 'parking') {
      ctx.font = `900 ${Math.round(h * 0.55)}px CairoLocal, sans-serif`;
      ctx.fillText('P', cx, cy + 4);
    } else if (def.icon === 'hospital') {
      ctx.font = `900 ${Math.round(h * 0.48)}px CairoLocal, sans-serif`;
      ctx.fillText('H', cx, cy - 10);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 26, cy + h * 0.18, 52, 16);
      ctx.fillRect(cx - 8, cy + h * 0.18 - 18, 16, 52);
    } else if (def.icon === 'fuel') {
      ctx.font = `900 ${Math.round(h * 0.24)}px CairoLocal, sans-serif`;
      ctx.fillText('نفطال', cx, cy - h * 0.16);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 28, cy + 2, 56, 52);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 18, cy + 12, 36, 18);
    } else if (def.icon === 'radar') {
      ctx.font = `900 ${Math.round(h * 0.22)}px CairoLocal, sans-serif`;
      ctx.fillText('رادار مراقبة', cx, cy - h * 0.18);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(cx - 34, cy + 2, 68, 42, 8);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy + 23, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round(h * 0.13)}px CairoLocal, sans-serif`;
      ctx.fillText('RADAR', cx, cy + h * 0.34);
    } else if (def.icon === 'police') {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 10;
      ctx.strokeRect(pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `900 ${Math.round(h * 0.19)}px CairoLocal, sans-serif`;
      ctx.fillText('حاجز أمني', cx, cy - h * 0.16);
      ctx.fillStyle = '#dc2626';
      ctx.font = `900 ${Math.round(h * 0.22)}px CairoLocal, sans-serif`;
      ctx.fillText('خفف السرعة', cx, cy + h * 0.14);
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.round(h * 0.11)}px CairoLocal, sans-serif`;
      ctx.fillText('POLICE · GENDARMERIE', cx, cy + h * 0.34);
    } else if (def.icon === 'mosque') {
      ctx.font = `900 ${Math.round(h * 0.22)}px CairoLocal, sans-serif`;
      ctx.fillText('مسجد', cx, cy + h * 0.26);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 34, Math.PI, 0);
      ctx.fillRect(cx - 34, cy - 8, 68, 30);
      ctx.fill();
      ctx.fillRect(cx - 4, cy - 58, 8, 20);
    } else if (def.icon === 'highway-city') {
      ctx.font = `900 ${Math.round(h * 0.22)}px CairoLocal, sans-serif`;
      ctx.fillText(def.value || def.nameAr, cx, cy - h * 0.12);
      ctx.font = `700 ${Math.round(h * 0.14)}px CairoLocal, sans-serif`;
      ctx.fillText(def.nameFr, cx, cy + h * 0.2);
    }
    return canvas;
  }

  // Draw numeric speed limit / min speed
  if (def.value && (def.shape === 'circle-red' || def.shape === 'circle-blue')) {
    ctx.fillStyle = def.shape === 'circle-blue' ? '#ffffff' : '#0f172a';
    ctx.font = `900 ${Math.round(r * (def.value.length >= 3 ? 0.68 : 0.88))}px CairoLocal, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.value, cx, cy + r * 0.05);
    return canvas;
  }

  // Draw inner pictogram symbols
  ctx.save();
  ctx.translate(cx, def.shape === 'triangle' ? cy + r * 0.22 : cy);
  const s = def.shape === 'triangle' ? r * 0.62 : r * 0.72;
  ctx.fillStyle = def.shape === 'circle-blue' ? '#ffffff' : '#0f172a';
  ctx.strokeStyle = def.shape === 'circle-blue' ? '#ffffff' : '#0f172a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (def.icon) {
    case 'bump':
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, s * 0.35);
      ctx.lineTo(-s * 0.55, s * 0.35);
      ctx.quadraticCurveTo(0, -s * 0.65, s * 0.55, s * 0.35);
      ctx.lineTo(s * 0.9, s * 0.35);
      ctx.lineTo(s * 0.9, s * 0.52);
      ctx.lineTo(-s * 0.9, s * 0.52);
      ctx.closePath();
      ctx.fill();
      break;
    case 'curve-left':
    case 'curve-right': {
      const dir = def.icon === 'curve-left' ? -1 : 1;
      ctx.lineWidth = s * 0.24;
      ctx.beginPath();
      ctx.moveTo(-dir * s * 0.25, s * 0.52);
      ctx.lineTo(-dir * s * 0.25, -s * 0.08);
      ctx.lineTo(dir * s * 0.38, -s * 0.48);
      ctx.stroke();
      break;
    }
    case 'double-curve':
      ctx.lineWidth = s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.52);
      ctx.lineTo(s * 0.28, s * 0.08);
      ctx.lineTo(-s * 0.28, -s * 0.35);
      ctx.lineTo(s * 0.05, -s * 0.62);
      ctx.stroke();
      break;
    case 'pedestrian':
      ctx.beginPath();
      ctx.arc(0, -s * 0.48, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = s * 0.15;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.28);
      ctx.lineTo(0, s * 0.1);
      ctx.lineTo(-s * 0.26, s * 0.45);
      ctx.moveTo(0, s * 0.1);
      ctx.lineTo(s * 0.28, s * 0.45);
      ctx.moveTo(-s * 0.28, -s * 0.12);
      ctx.lineTo(s * 0.28, 0.02);
      ctx.stroke();
      break;
    case 'school':
      ctx.beginPath();
      ctx.arc(-s * 0.22, -s * 0.35, s * 0.14, 0, Math.PI * 2);
      ctx.arc(s * 0.26, -s * 0.18, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.35, -s * 0.16, s * 0.26, s * 0.5);
      ctx.fillRect(s * 0.16, -s * 0.02, s * 0.2, s * 0.38);
      break;
    case 'slippery':
      ctx.fillRect(-s * 0.36, -s * 0.48, s * 0.72, s * 0.34);
      ctx.lineWidth = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.02);
      ctx.quadraticCurveTo(-s * 0.55, s * 0.25, -s * 0.2, s * 0.48);
      ctx.moveTo(s * 0.32, s * 0.02);
      ctx.quadraticCurveTo(s * 0.05, s * 0.25, s * 0.38, s * 0.48);
      ctx.stroke();
      break;
    case 'falling-rocks':
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.52);
      ctx.lineTo(-s * 0.1, s * 0.46);
      ctx.lineTo(-s * 0.55, s * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.22, -s * 0.15, s * 0.12, 0, Math.PI * 2);
      ctx.arc(s * 0.38, s * 0.22, s * 0.14, 0, Math.PI * 2);
      ctx.arc(s * 0.08, s * 0.36, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'road-works':
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, s * 0.45);
      ctx.lineTo(-s * 0.15, s * 0.45);
      ctx.lineTo(-s * 0.35, s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(s * 0.05, -s * 0.25, s * 0.25, s * 0.68);
      ctx.beginPath();
      ctx.arc(s * 0.18, -s * 0.44, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'traffic-light':
      ctx.fillRect(-s * 0.24, -s * 0.62, s * 0.48, s * 1.15);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, -s * 0.38, s * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(0, -s * 0.04, s * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(0, s * 0.3, s * 0.12, 0, Math.PI * 2); ctx.fill();
      break;
    case 'animals':
      ctx.fillRect(-s * 0.4, -s * 0.1, s * 0.78, s * 0.34);
      ctx.fillRect(-s * 0.38, s * 0.2, s * 0.12, s * 0.34);
      ctx.fillRect(s * 0.22, s * 0.2, s * 0.12, s * 0.34);
      ctx.fillRect(s * 0.28, -s * 0.38, s * 0.18, s * 0.35);
      ctx.fillRect(-s * 0.05, -s * 0.32, s * 0.25, s * 0.25);
      break;
    case 'roundabout': {
      ctx.lineWidth = s * 0.16;
      for (let i = 0; i < 3; i++) {
        const a0 = (i * Math.PI * 2) / 3 + 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.48, a0, a0 + 1.35);
        ctx.stroke();
      }
      break;
    }
    case 'steep-up':
    case 'steep-down':
      ctx.beginPath();
      if (def.icon === 'steep-up') {
        ctx.moveTo(-s * 0.65, s * 0.42);
        ctx.lineTo(s * 0.62, -s * 0.22);
        ctx.lineTo(s * 0.62, s * 0.42);
      } else {
        ctx.moveTo(-s * 0.65, -s * 0.22);
        ctx.lineTo(s * 0.62, s * 0.42);
        ctx.lineTo(-s * 0.65, s * 0.42);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `900 ${Math.round(s * 0.42)}px CairoLocal, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('10%', 0, -s * 0.22);
      break;
    case 'intersection':
      ctx.lineWidth = s * 0.24;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55); ctx.lineTo(0, s * 0.5);
      ctx.moveTo(-s * 0.5, 0); ctx.lineTo(s * 0.5, 0);
      ctx.stroke();
      break;
    case 'no-overtake':
    case 'end-no-overtake':
      ctx.fillStyle = def.icon === 'end-no-overtake' ? '#334155' : '#dc2626';
      ctx.fillRect(-s * 0.62, -s * 0.25, s * 0.52, s * 0.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s * 0.1, -s * 0.25, s * 0.52, s * 0.5);
      ctx.fillRect(-s * 0.55, s * 0.22, s * 0.14, s * 0.14);
      ctx.fillRect(-s * 0.3, s * 0.22, s * 0.14, s * 0.14);
      ctx.fillRect(s * 0.17, s * 0.22, s * 0.14, s * 0.14);
      ctx.fillRect(s * 0.42, s * 0.22, s * 0.14, s * 0.14);
      break;
    case 'no-horn':
      ctx.fillRect(-s * 0.45, -s * 0.16, s * 0.45, s * 0.32);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.16);
      ctx.lineTo(s * 0.5, -s * 0.4);
      ctx.lineTo(s * 0.5, s * 0.4);
      ctx.lineTo(0, s * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = s * 0.16;
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.65);
      ctx.lineTo(s * 0.65, s * 0.65);
      ctx.stroke();
      break;
    case 'no-uturn':
      ctx.lineWidth = s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.5);
      ctx.lineTo(-s * 0.34, -s * 0.15);
      ctx.arc(0, -s * 0.15, s * 0.34, Math.PI, 0, false);
      ctx.lineTo(s * 0.34, s * 0.32);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = s * 0.16;
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.68);
      ctx.lineTo(s * 0.68, s * 0.68);
      ctx.stroke();
      break;
    case 'no-left':
    case 'no-right': {
      const dir = def.icon === 'no-left' ? -1 : 1;
      ctx.lineWidth = s * 0.22;
      ctx.beginPath();
      ctx.moveTo(-dir * s * 0.2, s * 0.5);
      ctx.lineTo(-dir * s * 0.2, -s * 0.1);
      ctx.lineTo(dir * s * 0.42, -s * 0.1);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = s * 0.16;
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.68);
      ctx.lineTo(s * 0.68, s * 0.68);
      ctx.stroke();
      break;
    }
    case 'no-trucks':
      ctx.fillRect(-s * 0.55, -s * 0.32, s * 0.72, s * 0.52);
      ctx.fillRect(s * 0.17, -s * 0.1, s * 0.38, s * 0.3);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = s * 0.16;
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.68);
      ctx.lineTo(s * 0.68, s * 0.68);
      ctx.stroke();
      break;
    case 'arrow-up':
    case 'arrow-right':
    case 'arrow-left':
    case 'keep-right':
    case 'keep-left': {
      let rot = 0;
      if (def.icon === 'arrow-right') rot = Math.PI / 2;
      if (def.icon === 'arrow-left') rot = -Math.PI / 2;
      if (def.icon === 'keep-right') rot = (Math.PI * 3) / 4;
      if (def.icon === 'keep-left') rot = -(Math.PI * 3) / 4;
      ctx.rotate(rot);
      ctx.lineWidth = s * 0.24;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.55);
      ctx.lineTo(0, -s * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(s * 0.38, -s * 0.15);
      ctx.lineTo(-s * 0.38, -s * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'arrow-up-right':
      ctx.lineWidth = s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.55);
      ctx.lineTo(-s * 0.18, -s * 0.42);
      ctx.moveTo(-s * 0.18, s * 0.1);
      ctx.lineTo(s * 0.4, s * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.62);
      ctx.lineTo(s * 0.08, -s * 0.25);
      ctx.lineTo(-s * 0.44, -s * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.6, s * 0.1);
      ctx.lineTo(s * 0.24, -s * 0.16);
      ctx.lineTo(s * 0.24, s * 0.36);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      break;
  }
  ctx.restore();
  return canvas;
}

export function getSignDataUrl(id: string): string {
  const cached = signDataUrlCache.get(id);
  if (cached) return cached;
  const def = SIGN_BY_ID[id];
  if (!def) return '';
  const url = renderSignCanvas(def, 180).toDataURL('image/png');
  signDataUrlCache.set(id, url);
  return url;
}

export function getSignTexture(id: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const cached = signTextureCache.get(id);
  if (cached) return cached;
  const def = SIGN_BY_ID[id] ?? TRAFFIC_SIGNS[0];
  const canvas = renderSignCanvas(def, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  signTextureCache.set(id, tex);
  return tex;
}
