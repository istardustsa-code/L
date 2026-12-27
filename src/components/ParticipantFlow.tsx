import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Download,
  Loader2,
  PauseCircle,
  Printer,
  Share2,
  Star,
  UserPlus,
} from 'lucide-react';
import type { CertificateRecord, PublicConfig } from '../types';
import { downloadCertificatePdf, printCertificate } from '../lib/certificatePdf';
import {
  buildVerifyUrl,
  formatArabicDate,
  HERO_BACKDROP_IMAGE,
  RATING_LABELS,
  VALIDATION,
} from '../lib/constants';
import {
  fetchLogoDataUrl,
  issueCertificateAtomically,
  verifyCertificateByNumber,
} from '../lib/dataService';
import { CertificateCard } from './CertificateCard';

interface ParticipantFlowProps {
  config: PublicConfig | null;
  configLoading: boolean;
  configLogoUrl: string | null;
  onGoToVerify: (certNumber: string) => void;
  onGoToDashboard: () => void;
}

const LAST_CERT_KEY = 'cert_platform_last_cert_v1';

const STEPS = [
  { num: 1, title: 'تسجيل الاسم' },
  { num: 2, title: 'شاركنا رأيك' },
  { num: 3, title: 'التقييم' },
  { num: 4, title: 'إصدار الشهادة' },
] as const;

export const ParticipantFlow: React.FC<ParticipantFlowProps> = ({
  config,
  configLoading,
  configLogoUrl,
  onGoToVerify,
  onGoToDashboard,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [participantName, setParticipantName] = useState('');
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [ratingComment, setRatingComment] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [issuedCert, setIssuedCert] = useState<CertificateRecord | null>(null);
  const [issuedLogoUrl, setIssuedLogoUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'cert' | 'link' | null>(null);
  const [savedBannerCert, setSavedBannerCert] = useState<string | null>(null);

  // Restore last issued cert number safely from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LAST_CERT_KEY);
      if (saved && VALIDATION.certIdRegex.test(saved)) {
        setSavedBannerCert(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const restoreSavedCertificate = async (certNumber: string) => {
    setSubmitting(true);
    setFieldError('');
    try {
      const cert = await verifyCertificateByNumber(certNumber);
      if (cert) {
        setIssuedCert(cert);
        if (cert.logoId) {
          setIssuedLogoUrl(await fetchLogoDataUrl(cert.logoId));
        } else {
          setIssuedLogoUrl(null);
        }
        setStep(4);
      } else {
        setSavedBannerCert(null);
        localStorage.removeItem(LAST_CERT_KEY);
      }
    } catch {
      setFieldError('تعذر استرجاع الشهادة السابقة.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = participantName.trim();
    if (cleaned.length < VALIDATION.participantName.min) {
      setFieldError('يُرجى إدخال الاسم الكامل للمتابعة.');
      return;
    }
    if (cleaned.length > VALIDATION.participantName.max) {
      setFieldError(`الاسم يجب ألا يتجاوز ${VALIDATION.participantName.max} حرفاً.`);
      return;
    }
    setFieldError('');
    setStep(2);
  };

  const handleStep2Next = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError('');
    setStep(3);
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      setFieldError('يُرجى اختيار التقييم بالنجوم قبل إصدار الشهادة.');
      return;
    }
    setFieldError('');
    setSubmitting(true);
    try {
      const cert = await issueCertificateAtomically({
        participantName,
        comment,
        rating,
        ratingComment,
      });
      setIssuedCert(cert);
      setIssuedLogoUrl(configLogoUrl);
      try {
        localStorage.setItem(LAST_CERT_KEY, cert.certNumber);
        setSavedBannerCert(cert.certNumber);
      } catch {
        // Ignore storage errors
      }
      setStep(4);
    } catch (err) {
      if (err instanceof Error && /[\u0600-\u06FF]/.test(err.message)) {
        setFieldError(err.message);
      } else {
        setFieldError('تعذر إصدار الشهادة حالياً. يُرجى المحاولة مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!issuedCert) return;
    setDownloading(true);
    try {
      await downloadCertificatePdf(issuedCert, issuedLogoUrl);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrintCertificate = async () => {
    if (!issuedCert) return;
    setPrinting(true);
    setFieldError('');
    try {
      await printCertificate(issuedCert, issuedLogoUrl);
    } catch {
      setFieldError('تعذر تجهيز الشهادة للطباعة. يُرجى المحاولة مجدداً أو تحميل ملف PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const handleCopy = async (text: string, type: 'cert' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleShareCertificate = async () => {
    if (!issuedCert) return;
    const verifyUrl = buildVerifyUrl(issuedCert.certNumber);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `شهادة إتمام — ${issuedCert.participantName}`,
          text: `شهادة إتمام في ${issuedCert.programTitle} برقم تسلسلي ${issuedCert.certNumber}`,
          url: verifyUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    void handleCopy(verifyUrl, 'link');
  };

  const handleStartFresh = () => {
    setParticipantName('');
    setComment('');
    setRating(0);
    setHoverRating(0);
    setRatingComment('');
    setFieldError('');
    setIssuedCert(null);
    setStep(1);
  };

  if (configLoading) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#0F4C45] mx-auto mb-3" />
        <p className="text-sm text-[#52605B]">جاري تحميل بيانات المحتوى التدريبي...</p>
      </main>
    );
  }

  // Empty state before instructor configures the first program
  if (!config) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-[#E0E5DF] rounded-xl p-8 sm:p-12">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#EFF2EE] text-[#0F4C45] flex items-center justify-center">
            <Award className="w-7 h-7" />
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#18221F] mb-3"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            المنصة جاهزة للإعداد
          </h1>
          <p className="text-sm sm:text-base text-[#52605B] leading-relaxed max-w-md mx-auto mb-7">
            لم يتم تهيئة البرنامج التدريبي النشط بعد. يُرجى من المحاضر تسجيل الدخول لتفعيل الرابط
            الموحد وإطلاق أول محتوى تدريبي.
          </p>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="min-h-[46px] px-6 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] transition-colors whitespace-nowrap"
          >
            دخول المحاضر وإعداد المنصة
          </button>
        </div>
      </main>
    );
  }

  // Paused link state (still lets user view previous cert if they already got one!)
  if (!config.isActive && step !== 4) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-[#E0E5DF] rounded-xl p-8 sm:p-12">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
            <PauseCircle className="w-7 h-7" />
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#18221F] mb-3"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            الرابط متوقف مؤقتاً
          </h1>
          <p className="text-sm sm:text-base text-[#52605B] leading-relaxed max-w-md mx-auto mb-6">
            التسجيل وإصدار الشهادات لمحتوى{' '}
            <strong className="text-[#18221F]">{config.programTitle}</strong> متوقف حالياً من قِبل
            المحاضر. يُرجى العودة عند إعادة تفعيل الرابط.
          </p>
          {savedBannerCert && (
            <button
              type="button"
              onClick={() => void restoreSavedCertificate(savedBannerCert)}
              className="min-h-[44px] px-5 rounded-lg border border-[#0F4C45] text-[#0F4C45] text-sm font-medium hover:bg-[#EFF2EE] transition-colors whitespace-nowrap"
            >
              عرض شهادتي السابقة ({savedBannerCert})
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="pb-16">
      {/* Serene Architectural Hero Banner */}
      <section
        className="no-print relative border-b border-[#E0E5DF] overflow-hidden"
        style={{
          backgroundImage: `url(${HERO_BACKDROP_IMAGE})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: '#F7F8F6',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center relative z-10">
          <div className="text-xs sm:text-sm text-[#52605B] font-medium mb-3 flex items-center justify-center flex-wrap gap-2">
            <span>{config.programType}</span>
            <span aria-hidden="true">·</span>
            <span>
              {config.instructorLabel?.trim() || 'المحاضر'}: {config.instructorName}
            </span>
            {config.dateMode === 'manual' && config.manualDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatArabicDate(config.manualDate)}</span>
              </>
            )}
          </div>

          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#18221F] leading-tight mb-4 max-w-3xl mx-auto"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            {config.programTitle}
          </h1>

          {config.welcomeMessage && step < 4 && (
            <p className="text-sm sm:text-base text-[#52605B] leading-relaxed max-w-xl mx-auto">
              {config.welcomeMessage}
            </p>
          )}

          {savedBannerCert && step === 1 && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => void restoreSavedCertificate(savedBannerCert)}
                className="text-xs sm:text-sm font-medium text-[#0F4C45] hover:underline underline-offset-4"
              >
                لديك شهادة سابقة برقم{' '}
                <span dir="ltr" className="font-mono">
                  {savedBannerCert}
                </span>{' '}
                — اضغط لعرضها وتحميلها
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Progress Indicator */}
      <div className="no-print max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-6">
        <ol
          aria-label="خطوات إصدار الشهادة"
          className="grid grid-cols-4 gap-2 sm:gap-4"
        >
          {STEPS.map((s) => {
            const done = step > s.num;
            const current = step === s.num;
            return (
              <li key={s.num} className="flex flex-col items-center text-center gap-2">
                <div className="w-full flex items-center">
                  <div
                    className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                      done || current ? 'bg-[#0F4C45]' : 'bg-[#DCE2DB]'
                    }`}
                  />
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center transition-colors shrink-0 ${
                      done
                        ? 'bg-[#0F4C45] text-white'
                        : current
                          ? 'bg-[#0F4C45] text-white ring-4 ring-[#0F4C45]/12'
                          : 'bg-[#EFF2EE] text-[#62716B]'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : s.num}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-medium whitespace-nowrap hidden sm:inline ${
                      current ? 'text-[#0F4C45]' : done ? 'text-[#18221F]' : 'text-[#62716B]'
                    }`}
                  >
                    {s.title}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-medium sm:hidden leading-tight ${
                    current ? 'text-[#0F4C45]' : 'text-[#62716B]'
                  }`}
                >
                  {s.title}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Step Content Container */}
      <div className={`${step === 4 ? 'max-w-4xl' : 'max-w-2xl'} mx-auto px-4 sm:px-6`}>
        {/* STEP 1: Name Registration */}
        {step === 1 && (
          <form
            onSubmit={handleStep1Next}
            className="animate-step-enter bg-white border border-[#E0E5DF] rounded-xl p-6 sm:p-10"
          >
            <div className="mb-7">
              <p className="text-xs font-medium text-[#A67C2E] mb-1.5">الخطوة الأولى من ٤</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#18221F] mb-2">
                تسجيل الاسم الكامل
              </h2>
              <p className="text-sm text-[#52605B] leading-relaxed">
                أدخل اسمك الكامل كما ترغب أن يظهر في شهادة الإتمام الرسمية.
              </p>
            </div>

            <div className="mb-6">
              <label
                htmlFor="participant-name"
                className="block text-sm font-semibold text-[#18221F] mb-2"
              >
                الاسم الكامل <span className="text-red-600">*</span>
              </label>
              <input
                id="participant-name"
                type="text"
                autoComplete="name"
                maxLength={VALIDATION.participantName.max}
                value={participantName}
                onChange={(e) => {
                  setParticipantName(e.target.value);
                  if (fieldError) setFieldError('');
                }}
                placeholder="مثال: سارة بنت محمد العتيبي / خالد بن عبدالله الشمري"
                className="w-full min-h-[50px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-base text-[#18221F] placeholder:text-[#94A19C] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                autoFocus
              />
              {fieldError && (
                <p className="mt-2.5 text-sm text-red-700 font-medium">{fieldError}</p>
              )}
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[48px] px-8 rounded-lg bg-[#0F4C45] text-white text-sm sm:text-base font-medium hover:bg-[#0B3B35] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                المتابعة
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: Optional Comment to Instructor */}
        {step === 2 && (
          <form
            onSubmit={handleStep2Next}
            className="animate-step-enter bg-white border border-[#E0E5DF] rounded-xl p-6 sm:p-10"
          >
            <div className="mb-7">
              <p className="text-xs font-medium text-[#A67C2E] mb-1.5">الخطوة الثانية من ٤</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#18221F] mb-2">شاركنا رأيك</h2>
              <p className="text-sm text-[#52605B] leading-relaxed">
                اكتب تعليقاً أو رسالة موجّهة إلى المحاضر حول هذا المحتوى التدريبي (اختياري).
              </p>
            </div>

            <div className="mb-6">
              <label
                htmlFor="instructor-comment"
                className="block text-sm font-semibold text-[#18221F] mb-2"
              >
                رسالة أو تعليق للمحاضر <span className="text-xs font-normal text-[#62716B]">(اختياري)</span>
              </label>
              <textarea
                id="instructor-comment"
                rows={5}
                maxLength={VALIDATION.comment.max}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="شارك انطباعك، أبرز ما استفدته، أو أي مقترح لتحسين المحتوى..."
                className="w-full p-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-base text-[#18221F] placeholder:text-[#94A19C] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45] resize-y"
              />
              <div className="mt-1.5 text-left text-xs text-[#62716B] tabular-nums">
                {comment.length} / {VALIDATION.comment.max}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFieldError('');
                  setStep(1);
                }}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4" />
                السابق
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[48px] px-8 rounded-lg bg-[#0F4C45] text-white text-sm sm:text-base font-medium hover:bg-[#0B3B35] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {comment.trim() ? 'حفظ والمتابعة للتقييم' : 'تخطي والمتابعة للتقييم'}
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Star Rating (Required) */}
        {step === 3 && (
          <form
            onSubmit={handleIssueCertificate}
            className="animate-step-enter bg-white border border-[#E0E5DF] rounded-xl p-6 sm:p-10"
          >
            <div className="mb-7 text-center">
              <p className="text-xs font-medium text-[#A67C2E] mb-1.5">الخطوة الثالثة من ٤</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#18221F] mb-2">
                كيف تقيّم تجربتك مع هذا المحتوى؟
              </h2>
              <p className="text-sm text-[#52605B]">
                اختر التقييم بالنجوم لإصدار شهادة الإتمام باسم{' '}
                <strong className="text-[#18221F]">{participantName.trim()}</strong>.
              </p>
            </div>

            {/* Interactive Stars */}
            <div className="mb-7 flex flex-col items-center">
              <div
                className="flex items-center justify-center gap-2 sm:gap-3"
                role="radiogroup"
                aria-label="التقييم بالنجوم من نجمة إلى خمس نجوم"
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const active = starVal <= (hoverRating || rating);
                  return (
                    <button
                      key={starVal}
                      type="button"
                      role="radio"
                      aria-checked={rating === starVal}
                      aria-label={`${starVal} من 5 نجوم`}
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => {
                        setRating(starVal);
                        if (fieldError) setFieldError('');
                      }}
                      className="p-2 min-w-[48px] min-h-[48px] flex items-center justify-center rounded-lg transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A67C2E]"
                    >
                      <Star
                        className={`w-9 h-9 sm:w-11 sm:h-11 transition-colors ${
                          active
                            ? 'text-[#A67C2E] fill-[#A67C2E]'
                            : 'text-[#CBD3CC] fill-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-sm font-semibold text-[#0F4C45] min-h-[22px]">
                {hoverRating || rating
                  ? `${hoverRating || rating} / 5 — ${RATING_LABELS[hoverRating || rating]}`
                  : 'اضغط على النجوم لاختيار تقييمك'}
              </p>
            </div>

            <div className="mb-6">
              <label
                htmlFor="rating-comment"
                className="block text-sm font-semibold text-[#18221F] mb-2"
              >
                تقييم كتابي إضافي <span className="text-xs font-normal text-[#62716B]">(اختياري)</span>
              </label>
              <textarea
                id="rating-comment"
                rows={3}
                maxLength={VALIDATION.ratingComment.max}
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="هل لديك ملاحظة حول التقييم أو تجربة الحضور؟"
                className="w-full p-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-base text-[#18221F] placeholder:text-[#94A19C] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45] resize-y"
              />
            </div>

            {fieldError && (
              <p className="mb-4 text-sm text-red-700 font-medium text-center">{fieldError}</p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setFieldError('');
                  setStep(2);
                }}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4" />
                السابق
              </button>
              <button
                type="submit"
                disabled={submitting || rating < 1}
                className="w-full sm:w-auto min-h-[48px] px-8 rounded-lg bg-[#0F4C45] text-white text-sm sm:text-base font-medium hover:bg-[#0B3B35] disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    جاري إصدار الشهادة...
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" />
                    إصدار الشهادة الآن
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: Issued Certificate */}
        {step === 4 && issuedCert && (
          <div className="animate-step-enter space-y-6">
            <div className="no-print bg-white border border-[#C6DDD6] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#0F4C45]">
                  تم إصدار شهادة الإتمام بنجاح
                </h2>
                <p className="text-xs sm:text-sm text-[#52605B] mt-1">
                  الرقم التسلسلي الفريد:{' '}
                  <button
                    type="button"
                    onClick={() => void handleCopy(issuedCert.certNumber, 'cert')}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-[#18221F] hover:text-[#0F4C45]"
                    dir="ltr"
                  >
                    {issuedCert.certNumber}
                    {copiedKey === 'cert' ? (
                      <Check className="w-3.5 h-3.5 text-[#0F4C45]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {copiedKey === 'cert' && (
                    <span className="text-xs text-[#0F4C45] mr-2">تم النسخ</span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={downloading}
                  className="min-h-[44px] px-5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {downloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  تحميل PDF (A4 أفقي)
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintCertificate()}
                  disabled={printing}
                  className="min-h-[44px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-60 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {printing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Printer className="w-4 h-4" />
                  )}
                  طباعة
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareCertificate()}
                  className="min-h-[44px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {copiedKey === 'link' ? (
                    <Check className="w-4 h-4 text-[#0F4C45]" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  {copiedKey === 'link' ? 'تم نسخ الرابط' : 'مشاركة'}
                </button>
              </div>
            </div>

            {fieldError && (
              <p className="no-print text-sm text-red-700 font-medium text-center">{fieldError}</p>
            )}

            <CertificateCard certificate={issuedCert} logoDataUrl={issuedLogoUrl} />

            <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-sm">
              <button
                type="button"
                onClick={() => onGoToVerify(issuedCert.certNumber)}
                className="text-[#0F4C45] font-medium hover:underline underline-offset-4"
              >
                فتح صفحة التحقق الرسمية لهذه الشهادة
              </button>
              <button
                type="button"
                onClick={handleStartFresh}
                className="inline-flex items-center gap-2 text-[#52605B] hover:text-[#18221F] font-medium"
              >
                <UserPlus className="w-4 h-4" />
                إصدار شهادة لمشارك آخر
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
