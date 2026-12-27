import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { CertificateRecord } from '../types';
import { downloadCertificatePdf, printCertificate } from '../lib/certificatePdf';
import { formatArabicDate } from '../lib/constants';
import { fetchLogoDataUrl, verifyCertificateByNumber } from '../lib/dataService';
import { CertificateCard } from './CertificateCard';

interface VerifyPageProps {
  initialCertNumber?: string;
}

export const VerifyPage: React.FC<VerifyPageProps> = ({ initialCertNumber = '' }) => {
  const [queryNum, setQueryNum] = useState(initialCertNumber);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [certificate, setCertificate] = useState<CertificateRecord | null>(null);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const runVerification = useCallback(async (numToCheck: string) => {
    const cleaned = numToCheck.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('يُرجى إدخال رقم الشهادة التسلسلي للتحقق.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    setSearched(true);
    try {
      const result = await verifyCertificateByNumber(cleaned);
      setCertificate(result);
      if (result && result.logoId) {
        const fetchedLogo = await fetchLogoDataUrl(result.logoId);
        setLogoDataUrl(fetchedLogo);
      } else {
        setLogoDataUrl(null);
      }
    } catch {
      setErrorMsg('تعذر إتمام التحقق الآن. يُرجى المحاولة مجدداً.');
      setCertificate(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCertNumber) {
      setQueryNum(initialCertNumber);
      void runVerification(initialCertNumber);
    }
  }, [initialCertNumber, runVerification]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runVerification(queryNum);
  };

  const handleDownload = async () => {
    if (!certificate) return;
    setDownloading(true);
    try {
      await downloadCertificatePdf(certificate, logoDataUrl);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = async () => {
    if (!certificate) return;
    setPrinting(true);
    setErrorMsg('');
    try {
      await printCertificate(certificate, logoDataUrl);
    } catch {
      setErrorMsg('تعذر تجهيز الشهادة للطباعة. يُرجى المحاولة مجدداً أو تحميل ملف PDF.');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="no-print text-center mb-10">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#EFF2EE] text-[#0F4C45] mb-4">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h1
          className="text-3xl sm:text-4xl font-bold text-[#18221F] mb-3"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          التحقق من صحة الشهادات
        </h1>
        <p className="text-sm sm:text-base text-[#52605B] max-w-xl mx-auto leading-relaxed">
          أدخل الرقم التسلسلي المطبوع على الشهادة أو امسح رمز QR للتحقق الفوري من صحتها وبياناتها
          الأصلية وقت الإصدار.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print bg-white border border-[#E0E5DF] rounded-xl p-4 sm:p-6 mb-8"
      >
        <label
          htmlFor="verify-cert-input"
          className="block text-sm font-semibold text-[#18221F] mb-2.5"
        >
          رقم الشهادة التسلسلي
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="verify-cert-input"
            type="text"
            dir="ltr"
            value={queryNum}
            onChange={(e) => setQueryNum(e.target.value)}
            placeholder="CERT-2026-00001"
            className="flex-1 min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] font-mono text-sm sm:text-base text-[#18221F] text-left placeholder:text-[#94A19C] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
          />
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-6 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            التحقق الآن
          </button>
        </div>
        {errorMsg && <p className="mt-3 text-sm text-red-700">{errorMsg}</p>}
      </form>

      {/* Loading State */}
      {loading && (
        <div className="no-print text-center py-12 text-[#52605B] flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F4C45]" />
          <p className="text-sm">جاري التحقق من سجل الشهادات...</p>
        </div>
      )}

      {/* Not Found State */}
      {!loading && searched && !certificate && !errorMsg && (
        <div className="no-print bg-white border border-red-200 rounded-xl p-8 text-center animate-step-enter">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-3">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#18221F] mb-2">لم يتم العثور على شهادة مطابقة</h2>
          <p className="text-sm text-[#52605B] max-w-md mx-auto leading-relaxed">
            تأكد من كتابة الرقم التسلسلي بشكل صحيح كما يظهر على الشهادة، مثل{' '}
            <span dir="ltr" className="font-mono text-[#18221F]">
              CERT-2026-00001
            </span>
            .
          </p>
        </div>
      )}

      {/* Verified Result */}
      {!loading && certificate && (
        <div className="animate-step-enter space-y-6">
          <div className="no-print bg-white border border-[#C6DDD6] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#0F4C45] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#0F4C45]">
                  شهادة موثقة وصالحة
                </h2>
                <p className="text-xs sm:text-sm text-[#52605B] mt-1">
                  صادرة باسم{' '}
                  <strong className="text-[#18221F]">{certificate.participantName}</strong> ·{' '}
                  {certificate.programTitle} · {formatArabicDate(certificate.issueDate)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="min-h-[42px] px-4 rounded-lg bg-[#0F4C45] text-white text-xs sm:text-sm font-medium hover:bg-[#0B3B35] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                {downloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                تحميل PDF
              </button>
              <button
                type="button"
                onClick={() => void handlePrint()}
                disabled={printing}
                className="min-h-[42px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-xs sm:text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-60 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                {printing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                طباعة
              </button>
            </div>
          </div>

          <CertificateCard certificate={certificate} logoDataUrl={logoDataUrl} />

          <div
            className={`no-print bg-white border border-[#E0E5DF] rounded-xl p-5 grid grid-cols-1 gap-4 text-sm ${
              certificate.directorName?.trim() ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
            }`}
          >
            <div>
              <span className="block text-xs text-[#62716B] mb-1">
                {certificate.instructorLabel?.trim() || 'المحاضر'}
              </span>
              <span className="font-semibold text-[#18221F]">{certificate.instructorName}</span>
            </div>
            {certificate.directorName?.trim() && (
              <div>
                <span className="block text-xs text-[#62716B] mb-1">
                  {certificate.directorLabel?.trim() || 'المديرة'}
                </span>
                <span className="font-semibold text-[#18221F]">
                  {certificate.directorName.trim()}
                </span>
              </div>
            )}
            <div>
              <span className="block text-xs text-[#62716B] mb-1">تاريخ الإصدار</span>
              <span className="font-semibold text-[#18221F] tabular-nums">
                {formatArabicDate(certificate.issueDate)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#62716B] mb-1">الرقم التسلسلي</span>
              <span dir="ltr" className="inline-block font-mono font-semibold text-[#0F4C45] tabular-nums">
                {certificate.certNumber}
              </span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
