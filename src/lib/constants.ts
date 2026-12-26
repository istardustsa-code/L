import type { ProgramType, PublicConfig, TemplateId } from '../types';

export const DEFAULT_PLATFORM_EMBLEM = '/src/assets/images/platform_seal_emblem_1798295441044.jpg';
export const HERO_BACKDROP_IMAGE = '/src/assets/images/hero_backdrop_pattern_1798295441128.jpg';

export const INSTRUCTOR_BOOTSTRAP_EMAIL = 'istardust.sa@gmail.com';
export const INSTRUCTOR_ALLOWED_EMAILS = [
  'istardust.sa@gmail.com',
  'ammod12345@gmail.com',
] as const;

export function isAllowedInstructorEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return INSTRUCTOR_ALLOWED_EMAILS.includes(
    email.trim().toLowerCase() as (typeof INSTRUCTOR_ALLOWED_EMAILS)[number],
  );
}

export const VALIDATION = {
  programTitle: { min: 2, max: 160 },
  instructorName: { min: 2, max: 120 },
  directorName: { max: 120 },
  instructorLabel: { max: 60 },
  directorLabel: { max: 60 },
  participantName: { min: 2, max: 120 },
  comment: { max: 1500 },
  ratingComment: { max: 1500 },
  certificateTitle: { min: 2, max: 80 },
  certificateGrantLine: { min: 2, max: 120 },
  certificateRequirementLine: { min: 2, max: 160 },
  certificateBody: { min: 2, max: 400 },
  certificateClosing: { max: 200 },
  welcomeMessage: { max: 400 },
  logoDataUrlMaxLen: 220000,
  certIdRegex: /^CERT-[0-9]{4}-[0-9]{5,8}$/,
  hexColorRegex: /^#[0-9a-fA-F]{6}$/,
  isoDateRegex: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export const PROGRAM_TYPES: ProgramType[] = [
  'دورة تدريبية',
  'ورشة عمل',
  'لقاء معرفي',
  'محاضرة',
  'برنامج تدريبي',
  'محتوى تدريبي',
];

export const DEFAULT_CERTIFICATE_TEXT = {
  certificateTitle: 'شهادة إتمام',
  certificateGrantLine: 'تُمنح هذه الشهادة إلى:',
  certificateRequirementLine: 'وذلك لإتمام متطلبات المشاركة في:',
  certificateBody: 'تقديراً للوقت والجهد المبذول في حضور وإتمام هذا المحتوى التدريبي.',
  certificateClosing: 'مع أطيب التمنيات بمزيد من النجاح والتميز.',
} as const;

export const INSTRUCTOR_LABEL_PRESETS = [
  'المحاضر',
  'المحاضرة',
  'المعلمة',
  'المعلم',
  'المنفّذة',
  'المنفّذ',
  'المدربة',
  'المدرب',
  'مقدّمة البرنامج',
  'مقدّم البرنامج',
] as const;

export const DIRECTOR_LABEL_PRESETS = [
  'المديرة',
  'المدير',
  'قائدة المدرسة',
  'مديرة المركز',
  'رئيسة القسم',
  'وكيلة المدرسة',
] as const;

export const DEFAULT_PUBLIC_CONFIG: Omit<PublicConfig, 'updatedAt' | 'updatedByUid'> = {
  programTitle: 'مهارات القيادة والتواصل الفعّال',
  programType: 'دورة تدريبية',
  programSessionId: 'session-initial-01',
  instructorName: 'د. عبدالعزيز المنصور',
  directorName: '',
  instructorLabel: 'المحاضر',
  directorLabel: 'المديرة',
  dateMode: 'auto',
  manualDate: '',
  ...DEFAULT_CERTIFICATE_TEXT,
  templateId: 'royal',
  primaryColor: '#0F4C45',
  accentColor: '#A67C2E',
  logoId: '',
  isActive: true,
  welcomeMessage: 'أهلاً بك. أكمل خطوات التحضير والتقييم السريعة لإصدار شهادة الإتمام الخاصة بك فوراً.',
};

export interface TemplateOption {
  id: TemplateId;
  name: string;
  description: string;
  defaultPrimary: string;
  defaultAccent: string;
}

export const CERTIFICATE_TEMPLATES: TemplateOption[] = [
  {
    id: 'royal',
    name: 'الإطار الملكي',
    description: 'إطار مزدوج بزخارف زوايا هندسية وطابع رسمي فاخر',
    defaultPrimary: '#0F4C45',
    defaultAccent: '#A67C2E',
  },
  {
    id: 'classic',
    name: 'الكلاسيكي الأكاديمي',
    description: 'تصميم متوازن بخطوط رفيعة وهوية جامعية رصينة',
    defaultPrimary: '#1E3A5F',
    defaultAccent: '#9E7B3B',
  },
  {
    id: 'modern',
    name: 'العصري الهادئ',
    description: 'تخطيط معاصر واسع المساحات وشريط علوي دقيق',
    defaultPrimary: '#1F2937',
    defaultAccent: '#0F766E',
  },
  {
    id: 'emerald',
    name: 'الزمردي الرسمي',
    description: 'إطار هندسي متداخل بلون زمردي عميق ولمسات ذهبية',
    defaultPrimary: '#0B3D32',
    defaultAccent: '#B88D3B',
  },
];

export interface ColorPalettePreset {
  name: string;
  primary: string;
  accent: string;
}

export const COLOR_PRESETS: ColorPalettePreset[] = [
  { name: 'زمردي وذهبي', primary: '#0F4C45', accent: '#A67C2E' },
  { name: 'كحلي وبرونزي', primary: '#1E3A5F', accent: '#9E7B3B' },
  { name: 'رمادي داكن وذهبي', primary: '#222831', accent: '#B08A43' },
  { name: 'عنابي وعاجي ذهبي', primary: '#5A1F2B', accent: '#B38E46' },
  { name: 'أخضر زيتوني ورملي', primary: '#2C4234', accent: '#A8894B' },
];

export const RATING_LABELS: Record<number, string> = {
  1: 'ضعيف',
  2: 'مقبول',
  3: 'جيد',
  4: 'ممتاز',
  5: 'استثنائي',
};

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatArabicDate(isoDate: string): string {
  if (!isoDate || !VALIDATION.isoDateRegex.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  try {
    return new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(dateObj);
  } catch {
    return isoDate;
  }
}

export function formatSeqCertNumber(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(5, '0')}`;
}

export function buildVerifyUrl(certNumber: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('verify', certNumber);
  return url.toString();
}

export function buildUnifiedShareUrl(): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function generateSessionId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  return `sess-${ts}-${rand}`;
}
