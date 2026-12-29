import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Palette,
  PauseCircle,
  PlayCircle,
  PlusCircle,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CertificateRecord,
  ProgramHistoryItem,
  PublicConfig,
  SubmissionRecord,
} from '../types';
import { downloadCertificatePdf, printCertificate } from '../lib/certificatePdf';
import {
  buildUnifiedShareUrl,
  CERTIFICATE_TEMPLATES,
  COLOR_PRESETS,
  DEFAULT_CERTIFICATE_TEXT,
  DEFAULT_PLATFORM_EMBLEM,
  DEFAULT_PUBLIC_CONFIG,
  DIRECTOR_LABEL_PRESETS,
  formatArabicDate,
  getTodayIsoDate,
  INSTRUCTOR_LABEL_PRESETS,
  isAllowedInstructorEmail,
  PROGRAM_TYPES,
  RATING_LABELS,
  VALIDATION,
} from '../lib/constants';
import {
  bootstrapInstructorWorkspace,
  deleteParticipantRecord,
  fetchInstructorCertificates,
  fetchInstructorSubmissions,
  fetchLogoDataUrl,
  fetchProgramHistory,
  savePublicConfig,
  uploadLogoAsset,
} from '../lib/dataService';
import {
  exportNamesRosterToExcel,
  exportSubmissionsToExcel,
  normalizeArabicName,
} from '../lib/excelExport';
import { printNamesRoster } from '../lib/rosterPrint';
import { signInInstructorWithGoogle, signOutInstructor } from '../lib/firebase';
import { CertificateCard } from './CertificateCard';

interface InstructorDashboardProps {
  user: User | null;
  authReady: boolean;
  config: PublicConfig | null;
  configLogoUrl: string | null;
  onConfigUpdated: (newConfig: PublicConfig, newLogoUrl: string | null) => void;
  onPreviewParticipantFlow: () => void;
}

type DashboardTab = 'settings' | 'design' | 'roster' | 'reports' | 'feedback';

export const InstructorDashboard: React.FC<InstructorDashboardProps> = ({
  user,
  authReady,
  config,
  configLogoUrl,
  onConfigUpdated,
  onPreviewParticipantFlow,
}) => {
  const [tab, setTab] = useState<DashboardTab>('settings');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Editable draft configuration
  const [draft, setDraft] = useState<Omit<PublicConfig, 'updatedAt' | 'updatedByUid'>>(
    config
      ? {
          programTitle: config.programTitle,
          programType: config.programType,
          programSessionId: config.programSessionId,
          instructorName: config.instructorName,
          directorName: config.directorName ?? '',
          instructorLabel: config.instructorLabel ?? 'المحاضر',
          directorLabel: config.directorLabel ?? 'المديرة',
          dateMode: config.dateMode,
          manualDate: config.manualDate,
          certificateTitle: config.certificateTitle,
          certificateGrantLine: config.certificateGrantLine,
          certificateRequirementLine: config.certificateRequirementLine,
          certificateBody: config.certificateBody,
          certificateClosing: config.certificateClosing,
          templateId: config.templateId,
          primaryColor: config.primaryColor,
          accentColor: config.accentColor,
          logoId: config.logoId,
          isActive: config.isActive,
          welcomeMessage: config.welcomeMessage,
        }
      : { ...DEFAULT_PUBLIC_CONFIG },
  );
  const [draftLogoUrl, setDraftLogoUrl] = useState<string | null>(configLogoUrl);

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [linkQrUrl, setLinkQrUrl] = useState('');

  // New session modal
  const [newSessionModalOpen, setNewSessionModalOpen] = useState(false);
  const [newProgramTitle, setNewProgramTitle] = useState('');
  const [newProgramType, setNewProgramType] = useState<PublicConfig['programType']>('دورة تدريبية');

  // Reports & analytics state
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [history, setHistory] = useState<ProgramHistoryItem[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sessionFilter, setSessionFilter] = useState<string>('all');

  // Certificate recipients roster state
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterSessionFilter, setRosterSessionFilter] = useState<string>('all');
  const [rosterDedupe, setRosterDedupe] = useState(false);
  const [rosterSort, setRosterSort] = useState<'newest' | 'alpha'>('newest');
  const [rosterCopied, setRosterCopied] = useState(false);

  // Certificate preview modal
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [previewLogoUrl, setPreviewLogoUrl] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);
  const [printingCertId, setPrintingCertId] = useState<string | null>(null);

  // Inline delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<SubmissionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAuthorizedInstructor = Boolean(
    user && user.emailVerified && isAllowedInstructorEmail(user.email),
  );

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // Sync incoming config into draft once loaded
  useEffect(() => {
    if (config) {
      setDraft({
        programTitle: config.programTitle,
        programType: config.programType,
        programSessionId: config.programSessionId,
        instructorName: config.instructorName,
        directorName: config.directorName ?? '',
        instructorLabel: config.instructorLabel ?? 'المحاضر',
        directorLabel: config.directorLabel ?? 'المديرة',
        dateMode: config.dateMode,
        manualDate: config.manualDate,
        certificateTitle: config.certificateTitle,
        certificateGrantLine: config.certificateGrantLine,
        certificateRequirementLine: config.certificateRequirementLine,
        certificateBody: config.certificateBody,
        certificateClosing: config.certificateClosing,
        templateId: config.templateId,
        primaryColor: config.primaryColor,
        accentColor: config.accentColor,
        logoId: config.logoId,
        isActive: config.isActive,
        welcomeMessage: config.welcomeMessage,
      });
    }
  }, [config]);

  useEffect(() => {
    setDraftLogoUrl(configLogoUrl);
  }, [configLogoUrl]);

  // Generate QR code for the unified participant link
  const shareUrl = useMemo(() => buildUnifiedShareUrl(), []);
  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 260,
      margin: 1,
      color: { dark: '#0F4C45', light: '#FFFFFF' },
    })
      .then(setLinkQrUrl)
      .catch(() => setLinkQrUrl(''));
  }, [shareUrl]);

  const loadAnalytics = useCallback(async () => {
    if (!isAuthorizedInstructor) return;
    setReportsLoading(true);
    try {
      const [subs, certs, hist] = await Promise.all([
        fetchInstructorSubmissions(1000),
        fetchInstructorCertificates(1000),
        fetchProgramHistory(100),
      ]);
      setSubmissions(subs);
      setCertificates(certs);
      setHistory(hist);
    } catch {
      showToast('error', 'تعذر تحميل الإحصائيات حالياً.');
    } finally {
      setReportsLoading(false);
    }
  }, [isAuthorizedInstructor, showToast]);

  // Bootstrap workspace & load analytics once instructor authenticates
  useEffect(() => {
    if (!authReady || !user || !isAuthorizedInstructor) return;
    let active = true;
    bootstrapInstructorWorkspace(user.uid)
      .then(async (bootConfig) => {
        if (!active) return;
        const logoUrl = bootConfig.logoId ? await fetchLogoDataUrl(bootConfig.logoId) : null;
        onConfigUpdated(bootConfig, logoUrl);
        await loadAnalytics();
      })
      .catch(() => {
        if (active) showToast('error', 'تعذر تهيئة مساحة عمل المحاضر.');
      });
    return () => {
      active = false;
    };
  }, [authReady, user, isAuthorizedInstructor, onConfigUpdated, loadAnalytics, showToast]);

  const handleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInInstructorWithGoogle();
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('');
      } else {
        setAuthError('تعذر تسجيل الدخول عبر Google. يُرجى المحاولة مجدداً.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSave = async (overrideDraft?: Partial<typeof draft>, startNewSession = false) => {
    if (!user) return;
    const merged = { ...draft, ...overrideDraft };
    if (merged.programTitle.trim().length < VALIDATION.programTitle.min) {
      showToast('error', 'يُرجى إدخال اسم الدورة أو المحتوى التدريبي.');
      return;
    }
    if (merged.instructorName.trim().length < VALIDATION.instructorName.min) {
      showToast('error', 'يُرجى إدخال اسم المحاضر.');
      return;
    }
    setSaving(true);
    try {
      const saved = await savePublicConfig(merged, user.uid, { startNewSession });
      onConfigUpdated(saved, draftLogoUrl);
      await loadAnalytics();
      showToast(
        'success',
        startNewSession
          ? 'تم إطلاق محتوى جديد على الرابط الموحد مع الاحتفاظ الكامل بالسجلات والشهادات السابقة.'
          : 'تم حفظ الإعدادات وتحديث الرابط الموحد بنجاح.',
      );
    } catch {
      showToast('error', 'تعذر حفظ التغييرات. يُرجى المحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    const nextActive = !draft.isActive;
    setDraft((prev) => ({ ...prev, isActive: nextActive }));
    await handleSave({ isActive: nextActive }, false);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingLogo(true);
    try {
      const asset = await uploadLogoAsset(file, user.uid);
      setDraft((prev) => ({ ...prev, logoId: asset.logoId }));
      setDraftLogoUrl(asset.dataUrl);
      const saved = await savePublicConfig({ ...draft, logoId: asset.logoId }, user.uid);
      onConfigUpdated(saved, asset.dataUrl);
      showToast('success', 'تم رفع الشعار واعتماده للشهادات الجديدة (تبقى الشهادات السابقة بشعارها الأصلي).');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'تعذر رفع الشعار.',
      );
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setDraft((prev) => ({ ...prev, logoId: '' }));
    setDraftLogoUrl(null);
    if (user) {
      const saved = await savePublicConfig({ ...draft, logoId: '' }, user.uid);
      onConfigUpdated(saved, null);
      showToast('success', 'تمت العودة إلى الشعار الرسمي الافتراضي للمنصة.');
    }
  };

  const handleConfirmNewSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProgramTitle.trim().length < 2) {
      showToast('error', 'يُرجى إدخال اسم المحتوى التدريبي الجديد.');
      return;
    }
    setNewSessionModalOpen(false);
    await handleSave(
      {
        programTitle: newProgramTitle.trim(),
        programType: newProgramType,
        isActive: true,
      },
      true,
    );
    setNewProgramTitle('');
  };

  const handleOpenPreview = async (certNumber: string) => {
    const cert = certificates.find((c) => c.certNumber === certNumber);
    if (!cert) return;
    setPreviewCert(cert);
    if (cert.logoId) {
      setPreviewLogoUrl(await fetchLogoDataUrl(cert.logoId));
    } else {
      setPreviewLogoUrl(null);
    }
  };

  const handleDownloadCertPdf = async (cert: CertificateRecord, knownLogo?: string | null) => {
    setDownloadingCertId(cert.certNumber);
    try {
      const logo =
        knownLogo !== undefined
          ? knownLogo
          : cert.logoId
            ? await fetchLogoDataUrl(cert.logoId)
            : null;
      await downloadCertificatePdf(cert, logo);
    } finally {
      setDownloadingCertId(null);
    }
  };

  const handlePrintCert = async (cert: CertificateRecord, knownLogo?: string | null) => {
    setPrintingCertId(cert.certNumber);
    try {
      const logo =
        knownLogo !== undefined
          ? knownLogo
          : cert.logoId
            ? await fetchLogoDataUrl(cert.logoId)
            : null;
      await printCertificate(cert, logo);
    } catch {
      showToast('error', 'تعذر تجهيز الشهادة للطباعة. يُرجى المحاولة مجدداً أو تحميل ملف PDF.');
    } finally {
      setPrintingCertId(null);
    }
  };

  const handleDeleteRecord = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteParticipantRecord(deleteTarget.certNumber);
      setSubmissions((prev) => prev.filter((s) => s.certNumber !== deleteTarget.certNumber));
      setCertificates((prev) => prev.filter((c) => c.certNumber !== deleteTarget.certNumber));
      setDeleteTarget(null);
      showToast('success', 'تم حذف السجل والشهادة بنجاح.');
    } catch {
      showToast('error', 'تعذر حذف السجل.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadLinkQr = () => {
    if (!linkQrUrl) return;
    const a = document.createElement('a');
    a.href = linkQrUrl;
    a.download = 'QR_رابط_التحضير_والتقييم.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Filtered submissions & metrics
  const sessionOptions = useMemo(() => {
    const map = new Map<string, string>();
    history.forEach((h) => map.set(h.sessionId, h.programTitle));
    submissions.forEach((s) => {
      if (!map.has(s.programSessionId)) map.set(s.programSessionId, s.programTitle);
    });
    return Array.from(map.entries());
  }, [history, submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const matchSession = sessionFilter === 'all' || s.programSessionId === sessionFilter;
      const matchQuery =
        !q ||
        s.participantName.toLowerCase().includes(q) ||
        s.certNumber.toLowerCase().includes(q) ||
        s.programTitle.toLowerCase().includes(q);
      return matchSession && matchQuery;
    });
  }, [submissions, searchQuery, sessionFilter]);

  const stats = useMemo(() => {
    const total = filteredSubmissions.length;
    const sum = filteredSubmissions.reduce((acc, s) => acc + s.rating, 0);
    const avg = total > 0 ? sum / total : 0;
    const withComments = filteredSubmissions.filter(
      (s) => s.comment.trim() || s.ratingComment.trim(),
    ).length;
    return {
      total,
      avg,
      withComments,
      programsCount: sessionOptions.length,
    };
  }, [filteredSubmissions, sessionOptions.length]);

  // Certified participants roster metrics & list
  const rosterSessionCounts = useMemo(() => {
    const counts = new Map<string, { title: string; count: number }>();
    history.forEach((h) => counts.set(h.sessionId, { title: h.programTitle, count: 0 }));
    certificates.forEach((c) => {
      const existing = counts.get(c.programSessionId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(c.programSessionId, { title: c.programTitle, count: 1 });
      }
    });
    return Array.from(counts.entries());
  }, [history, certificates]);

  const rosterData = useMemo(() => {
    const q = normalizeArabicName(rosterSearch);
    const base = certificates.filter((c) => {
      const matchSession =
        rosterSessionFilter === 'all' || c.programSessionId === rosterSessionFilter;
      const matchQuery =
        !q ||
        normalizeArabicName(c.participantName).includes(q) ||
        c.certNumber.toLowerCase().includes(q) ||
        normalizeArabicName(c.programTitle).includes(q);
      return matchSession && matchQuery;
    });

    const uniqueKeys = new Set<string>();
    const deduped: CertificateRecord[] = [];
    for (const item of base) {
      const key = normalizeArabicName(item.participantName);
      if (!uniqueKeys.has(key)) {
        uniqueKeys.add(key);
        deduped.push(item);
      }
    }

    const displayList = rosterDedupe ? deduped : base;
    const sorted =
      rosterSort === 'alpha'
        ? [...displayList].sort((a, b) =>
            a.participantName.localeCompare(b.participantName, 'ar'),
          )
        : displayList;

    const programSet = new Set(sorted.map((c) => c.programSessionId));
    return {
      items: sorted,
      totalMatched: base.length,
      uniqueNamesCount: uniqueKeys.size,
      duplicateCount: base.length - uniqueKeys.size,
      programsCount: programSet.size,
    };
  }, [certificates, rosterSearch, rosterSessionFilter, rosterDedupe, rosterSort]);

  const rosterFilterLabel = useMemo(() => {
    if (rosterSessionFilter === 'all') return 'جميع البرامج والمحتويات';
    return (
      rosterSessionCounts.find(([sid]) => sid === rosterSessionFilter)?.[1].title ??
      'برنامج محدد'
    );
  }, [rosterSessionFilter, rosterSessionCounts]);

  const handleCopyRosterNames = async () => {
    if (rosterData.items.length === 0) return;
    const lines = [
      `حصر أسماء الحاصلين على الشهادة (${rosterFilterLabel})`,
      `العدد الإجمالي: ${rosterData.items.length}${rosterDedupe ? ' (أسماء فريدة)' : ''}`,
      '',
      ...rosterData.items.map((item, idx) => `${idx + 1}. ${item.participantName}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setRosterCopied(true);
      setTimeout(() => setRosterCopied(false), 2000);
      showToast('success', `تم نسخ ${rosterData.items.length} اسم مع العدد الإجمالي.`);
    } catch {
      showToast('error', 'تعذر نسخ الأسماء. يُرجى استخدام زر تنزيل ملف Excel.');
    }
  };

  const sampleCertPreview: CertificateRecord = useMemo(
    () => ({
      certNumber: 'CERT-2026-00001',
      seqNumber: 1,
      participantName: 'نورة بنت فهد القحطاني',
      programTitle: draft.programTitle || 'اسم البرنامج التدريبي',
      programType: draft.programType,
      programSessionId: draft.programSessionId,
      instructorName: draft.instructorName || 'اسم المحاضر',
      directorName: draft.directorName || '',
      instructorLabel: draft.instructorLabel || 'المحاضر',
      directorLabel: draft.directorLabel || 'المديرة',
      issueDate:
        draft.dateMode === 'manual' && draft.manualDate
          ? draft.manualDate
          : getTodayIsoDate(),
      certificateTitle: draft.certificateTitle,
      certificateGrantLine: draft.certificateGrantLine,
      certificateRequirementLine: draft.certificateRequirementLine,
      certificateBody: draft.certificateBody,
      certificateClosing: draft.certificateClosing,
      templateId: draft.templateId,
      primaryColor: draft.primaryColor,
      accentColor: draft.accentColor,
      logoId: draft.logoId,
    }),
    [draft],
  );

  // Loading auth state
  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#0F4C45] mx-auto mb-3" />
        <p className="text-sm text-[#52605B]">جاري التحقق من جلسة الدخول...</p>
      </main>
    );
  }

  // Login Gate
  if (!user) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E0E5DF] rounded-xl p-8 sm:p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#EFF2EE] text-[#0F4C45] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#18221F] mb-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            لوحة تحكم المحاضر
          </h1>
          <p className="text-sm text-[#52605B] leading-relaxed mb-7">
            سجّل الدخول بحساب المحاضر المعتمد لإدارة الرابط الموحد، تخصيص الشهادات، والاطلاع على
            التقارير والتعليقات.
          </p>

          <button
            type="button"
            onClick={() => void handleSignIn()}
            disabled={signingIn}
            className="w-full min-h-[48px] px-5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2.5"
          >
            {signingIn ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            تسجيل الدخول باستخدام Google
          </button>

          {authError && <p className="mt-4 text-sm text-red-700">{authError}</p>}
        </div>
      </main>
    );
  }

  // Signed in with wrong Google account
  if (!isAuthorizedInstructor) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-amber-200 rounded-xl p-8 text-center">
          <h1 className="text-xl font-bold text-[#18221F] mb-2">حساب غير مصرح له بالإدارة</h1>
          <p className="text-sm text-[#52605B] leading-relaxed mb-6">
            تم تسجيل الدخول بالحساب{' '}
            <span dir="ltr" className="font-mono text-[#18221F]">
              {user.email}
            </span>
            ، وهو غير مرتبط بصلاحيات إدارة هذه المنصة.
          </p>
          <button
            type="button"
            onClick={() => void signOutInstructor()}
            className="min-h-[44px] px-5 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-lg shadow-lg border text-sm font-medium flex items-center gap-2 max-w-[92vw] ${
            toast.type === 'success'
              ? 'bg-[#0F4C45] text-white border-[#0B3B35]'
              : 'bg-red-700 text-white border-red-800'
          }`}
        >
          {toast.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Dashboard Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E0E5DF] mb-6">
        <div>
          <p className="text-xs text-[#62716B] mb-1">
            مرحباً، <span className="text-[#18221F] font-medium">{draft.instructorName}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span dir="ltr" className="font-mono text-[11px]">
              {user.email}
            </span>
          </p>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#18221F]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            لوحة تحكم المحاضر
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPreviewParticipantFlow}
            className="min-h-[40px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-xs sm:text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" />
            معاينة رابط المشارك
          </button>
          <button
            type="button"
            onClick={() => void signOutInstructor()}
            className="min-h-[40px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#52605B] text-xs sm:text-sm font-medium hover:text-[#18221F] hover:bg-[#F7F8F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="أقسام لوحة التحكم"
        className="no-print flex items-center gap-1 p-1 bg-[#EFF2EE] rounded-lg overflow-x-auto mb-8 w-full sm:w-fit"
      >
        {(
          [
            { id: 'settings', label: 'المحتوى والرابط', icon: Settings },
            { id: 'design', label: 'تصميم الشهادة', icon: Palette },
            { id: 'roster', label: 'سجل الأسماء', icon: Users },
            { id: 'reports', label: 'الإحصائيات والتقارير', icon: BarChart3 },
            { id: 'feedback', label: 'التعليقات والآراء', icon: MessageSquare },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              if (id === 'roster' || id === 'reports' || id === 'feedback') void loadAnalytics();
            }}
            className={`min-h-[40px] px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
              tab === id
                ? 'bg-white text-[#0F4C45] shadow-sm'
                : 'text-[#52605B] hover:text-[#18221F]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Program Settings & Unified Fixed Link */}
      {tab === 'settings' && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-6 animate-step-enter">
          {/* Right 2 Columns: Form */}
          <div className="lg:col-span-2 bg-white border border-[#E0E5DF] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E0E5DF]">
              <div>
                <h2 className="text-lg font-bold text-[#18221F]">بيانات المحتوى التدريبي النشط</h2>
                <p className="text-xs text-[#62716B] mt-1">
                  أي تعديل هنا يُطبّق فوراً على المشاركين الجدد مع بقاء الشهادات السابقة دون تغيير.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewProgramTitle('');
                  setNewProgramType(draft.programType);
                  setNewSessionModalOpen(true);
                }}
                className="min-h-[40px] px-4 rounded-lg border border-[#0F4C45] text-[#0F4C45] text-xs sm:text-sm font-medium hover:bg-[#EFF2EE] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                بدء محتوى جديد
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  اسم الدورة أو المحتوى التدريبي
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.programTitle.max}
                  value={draft.programTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, programTitle: e.target.value }))}
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  اللقب / المسمى (المحاضر)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.instructorLabel.max}
                  value={draft.instructorLabel ?? 'المحاضر'}
                  onChange={(e) => setDraft((p) => ({ ...p, instructorLabel: e.target.value }))}
                  placeholder="مثال: المعلمة / المنفّذة / المحاضر"
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {INSTRUCTOR_LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, instructorLabel: preset }))}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                        (draft.instructorLabel ?? 'المحاضر') === preset
                          ? 'bg-[#0F4C45] text-white border-[#0F4C45]'
                          : 'bg-[#F7F8F6] text-[#52605B] border-[#E0E5DF] hover:border-[#0F4C45] hover:text-[#18221F]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  الاسم ({draft.instructorLabel?.trim() || 'المحاضر'})
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.instructorName.max}
                  value={draft.instructorName}
                  onChange={(e) => setDraft((p) => ({ ...p, instructorName: e.target.value }))}
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  اللقب / المسمى (المديرة)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.directorLabel.max}
                  value={draft.directorLabel ?? 'المديرة'}
                  onChange={(e) => setDraft((p) => ({ ...p, directorLabel: e.target.value }))}
                  placeholder="مثال: المديرة / قائدة المدرسة / رئيسة القسم"
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DIRECTOR_LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, directorLabel: preset }))}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                        (draft.directorLabel ?? 'المديرة') === preset
                          ? 'bg-[#0F4C45] text-white border-[#0F4C45]'
                          : 'bg-[#F7F8F6] text-[#52605B] border-[#E0E5DF] hover:border-[#0F4C45] hover:text-[#18221F]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  الاسم ({draft.directorLabel?.trim() || 'المديرة'}){' '}
                  <span className="text-xs font-normal text-[#62716B]">(اختياري)</span>
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.directorName.max}
                  value={draft.directorName ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, directorName: e.target.value }))}
                  placeholder="يظهر بجانب الاسم الأول في الشهادة"
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] placeholder:text-[#94A19C] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  نوع المحتوى
                </label>
                <select
                  value={draft.programType}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      programType: e.target.value as PublicConfig['programType'],
                    }))
                  }
                  className="w-full min-h-[46px] px-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm sm:text-base text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                >
                  {PROGRAM_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Mode */}
              <div className="sm:col-span-2 pt-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-[#18221F] mb-3">
                  <Calendar className="w-4 h-4 text-[#0F4C45]" />
                  تاريخ إصدار الشهادة
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, dateMode: 'auto', manualDate: '' }))}
                    className={`p-3.5 rounded-lg border text-right transition-colors ${
                      draft.dateMode === 'auto'
                        ? 'border-[#0F4C45] bg-[#EFF2EE] text-[#0F4C45]'
                        : 'border-[#E0E5DF] bg-white text-[#52605B] hover:border-[#C2CCC2]'
                    }`}
                  >
                    <span className="block text-sm font-semibold">التاريخ الحالي تلقائياً</span>
                    <span className="block text-xs mt-0.5 tabular-nums">
                      اليوم: {formatArabicDate(getTodayIsoDate())}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        dateMode: 'manual',
                        manualDate: p.manualDate || getTodayIsoDate(),
                      }))
                    }
                    className={`p-3.5 rounded-lg border text-right transition-colors ${
                      draft.dateMode === 'manual'
                        ? 'border-[#0F4C45] bg-[#EFF2EE] text-[#0F4C45]'
                        : 'border-[#E0E5DF] bg-white text-[#52605B] hover:border-[#C2CCC2]'
                    }`}
                  >
                    <span className="block text-sm font-semibold">تحديد تاريخ يدوياً</span>
                    <span className="block text-xs mt-0.5">اختر تاريخاً ثابتاً لجميع الشهادات</span>
                  </button>
                </div>

                {draft.dateMode === 'manual' && (
                  <div className="mt-3 max-w-xs">
                    <input
                      type="date"
                      value={draft.manualDate}
                      onChange={(e) => setDraft((p) => ({ ...p, manualDate: e.target.value }))}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                    />
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-[#18221F] mb-1.5">
                  رسالة الترحيب للمشاركين
                </label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION.welcomeMessage.max}
                  value={draft.welcomeMessage}
                  onChange={(e) => setDraft((p) => ({ ...p, welcomeMessage: e.target.value }))}
                  className="w-full p-3.5 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#E0E5DF]">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="min-h-[46px] px-7 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-60 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                حفظ التعديلات
              </button>
            </div>
          </div>

          {/* Left Column: Unified Link Control Card */}
          <div className="space-y-6">
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-[#18221F] mb-1">حالة الرابط الموحد</h2>
                <p className="text-xs text-[#62716B] leading-relaxed">
                  رابط واحد ثابت يمكنك مشاركته دائماً مع جميع دوراتك وورش العمل.
                </p>
              </div>

              <div className="flex items-center justify-between py-3 px-4 rounded-lg bg-[#F7F8F6] border border-[#E0E5DF]">
                <span className="text-sm font-semibold text-[#18221F]">
                  {draft.isActive ? 'الرابط مفعّل حالياً' : 'الرابط متوقف مؤقتاً'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleActive()}
                  disabled={saving}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                    draft.isActive
                      ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                      : 'bg-[#0F4C45] text-white hover:bg-[#0B3B35]'
                  }`}
                >
                  {draft.isActive ? (
                    <>
                      <PauseCircle className="w-4 h-4" />
                      إيقاف الرابط
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-4 h-4" />
                      تفعيل الرابط
                    </>
                  )}
                </button>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#62716B] mb-2">
                  الرابط الثابت للمشاركين
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={shareUrl}
                    className="flex-1 min-w-0 min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] font-mono text-xs text-[#18221F]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="min-h-[42px] px-3.5 rounded-lg bg-[#0F4C45] text-white text-xs font-medium hover:bg-[#0B3B35] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {linkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {linkCopied ? 'نُسخ' : 'نسخ'}
                  </button>
                </div>
              </div>

              {linkQrUrl && (
                <div className="pt-3 border-t border-[#E0E5DF] flex flex-col items-center text-center">
                  <img
                    src={linkQrUrl}
                    alt="رمز QR لرابط التحضير والتقييم الموحد"
                    className="w-40 h-40 border border-[#E0E5DF] rounded-lg p-1.5 bg-white"
                  />
                  <p className="text-xs text-[#62716B] mt-2.5 mb-3">
                    اعرض هذا الرمز في قاعة التدريب أو العرض المباشر لدخول المشاركين فوراً.
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadLinkQr}
                    className="text-xs font-medium text-[#0F4C45] hover:underline inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تحميل رمز QR للرابط
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Certificate Design & Wording */}
      {tab === 'design' && (
        <div className="animate-step-enter space-y-6">
          {/* Top Live Preview */}
          <div className="bg-white border border-[#E0E5DF] rounded-xl p-5 sm:p-7">
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold text-[#18221F]">معاينة الشهادة المباشرة (A4 أفقي)</h2>
                <p className="text-xs text-[#62716B] mt-0.5">
                  صياغة عربية رسمية محايدة تناسب الذكور والإناث تلقائياً دون تعديل يدوي.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingCertId === sampleCertPreview.certNumber}
                  onClick={() => void handleDownloadCertPdf(sampleCertPreview, draftLogoUrl)}
                  className="min-h-[40px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-xs sm:text-sm font-medium hover:bg-[#F7F8F6] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {downloadingCertId === sampleCertPreview.certNumber ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  تجربة تحميل PDF
                </button>
                <button
                  type="button"
                  disabled={printingCertId === sampleCertPreview.certNumber}
                  onClick={() => void handlePrintCert(sampleCertPreview, draftLogoUrl)}
                  className="min-h-[40px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-xs sm:text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {printingCertId === sampleCertPreview.certNumber ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Printer className="w-4 h-4" />
                  )}
                  طباعة
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="min-h-[40px] px-5 rounded-lg bg-[#0F4C45] text-white text-xs sm:text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  اعتماد التصميم والنصوص
                </button>
              </div>
            </div>

            <div className="max-w-3xl mx-auto">
              <CertificateCard certificate={sampleCertPreview} logoDataUrl={draftLogoUrl} />
            </div>
          </div>

          <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Wording Customization */}
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E0E5DF]">
                <h3 className="text-base font-bold text-[#18221F]">نصوص الشهادة</h3>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, ...DEFAULT_CERTIFICATE_TEXT }))}
                  className="text-xs font-medium text-[#0F4C45] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  استعادة الصياغة المحايدة
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18221F] mb-1">
                  عنوان الشهادة
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.certificateTitle.max}
                  value={draft.certificateTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, certificateTitle: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18221F] mb-1">
                  عبارة المنح (قبل اسم المشارك)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.certificateGrantLine.max}
                  value={draft.certificateGrantLine}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, certificateGrantLine: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18221F] mb-1">
                  عبارة الإتمام (قبل اسم المحتوى)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.certificateRequirementLine.max}
                  value={draft.certificateRequirementLine}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, certificateRequirementLine: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18221F] mb-1">
                  نص التقدير
                </label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION.certificateBody.max}
                  value={draft.certificateBody}
                  onChange={(e) => setDraft((p) => ({ ...p, certificateBody: e.target.value }))}
                  className="w-full p-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#18221F] mb-1">
                  العبارة الختامية
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION.certificateClosing.max}
                  value={draft.certificateClosing}
                  onChange={(e) => setDraft((p) => ({ ...p, certificateClosing: e.target.value }))}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
                />
              </div>
            </div>

            {/* Templates, Colors & Logo */}
            <div className="space-y-6">
              {/* Template Picker */}
              <div className="bg-white border border-[#E0E5DF] rounded-xl p-6 space-y-4">
                <h3 className="text-base font-bold text-[#18221F] pb-3 border-b border-[#E0E5DF]">
                  قالب الشهادة والألوان
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CERTIFICATE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          templateId: tpl.id,
                        }))
                      }
                      className={`p-3.5 rounded-lg border text-right transition-colors ${
                        draft.templateId === tpl.id
                          ? 'border-[#0F4C45] bg-[#EFF2EE]'
                          : 'border-[#E0E5DF] bg-white hover:border-[#C2CCC2]'
                      }`}
                    >
                      <span className="block text-sm font-bold text-[#18221F]">{tpl.name}</span>
                      <span className="block text-xs text-[#62716B] mt-1 leading-relaxed">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Color Presets */}
                <div className="pt-2">
                  <span className="block text-xs font-semibold text-[#18221F] mb-2">
                    لوحات ألوان جاهزة
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            primaryColor: preset.primary,
                            accentColor: preset.accent,
                          }))
                        }
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E0E5DF] bg-white hover:border-[#0F4C45] text-xs text-[#18221F] transition-colors"
                      >
                        <span className="inline-flex">
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: preset.primary }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full -mr-1 border border-white"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </span>
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Pickers */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E0E5DF] cursor-pointer">
                    <span className="text-xs font-medium text-[#18221F]">اللون الأساسي</span>
                    <input
                      type="color"
                      value={draft.primaryColor}
                      onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E0E5DF] cursor-pointer">
                    <span className="text-xs font-medium text-[#18221F]">اللون المساند</span>
                    <input
                      type="color"
                      value={draft.accentColor}
                      onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                </div>
              </div>

              {/* Logo Upload */}
              <div className="bg-white border border-[#E0E5DF] rounded-xl p-6 space-y-4">
                <h3 className="text-base font-bold text-[#18221F]">شعار المحاضر أو الجهة المنظمة</h3>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-lg border border-[#E0E5DF] bg-[#FBFDFB] p-2 flex items-center justify-center shrink-0">
                    <img
                      src={draftLogoUrl || DEFAULT_PLATFORM_EMBLEM}
                      alt="الشعار الحالي"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleLogoUpload(e)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[40px] px-4 rounded-lg bg-[#0F4C45] text-white text-xs font-medium hover:bg-[#0B3B35] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {uploadingLogo ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ImagePlus className="w-4 h-4" />
                        )}
                        رفع شعار جديد
                      </button>
                      {draftLogoUrl && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveLogo()}
                          className="min-h-[40px] px-3 rounded-lg border border-[#D4DCD4] bg-white text-[#52605B] text-xs font-medium hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap"
                        >
                          العودة للشعار الافتراضي
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#62716B]">
                      يدعم PNG أو JPG أو WebP. يتم حفظ كل شعار بشكل مستقل حتى لا تتأثر الشهادات
                      السابقة.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: Certified Names Roster & Count Export */}
      {tab === 'roster' && (
        <div className="no-print space-y-6 animate-step-enter">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">
                إجمالي الشهادات الصادرة
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-[#0F4C45] tabular-nums">
                {rosterData.totalMatched}
              </span>
            </div>
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">
                عدد الأسماء الفريدة
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                {rosterData.uniqueNamesCount}
              </span>
              {rosterData.duplicateCount > 0 && (
                <span className="block text-[11px] text-[#A67C2E] mt-1 tabular-nums">
                  يوجد {rosterData.duplicateCount} سجل مكرر بنفس الاسم
                </span>
              )}
            </div>
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">
                عدد البرامج المشمولة
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                {rosterData.programsCount}
              </span>
            </div>
          </div>

          {/* Filter & Export Controls */}
          <div className="bg-white border border-[#E0E5DF] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#62716B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="بحث باسم الحاصل على الشهادة أو رقمها..."
                  className="w-full min-h-[42px] pr-10 pl-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
                />
              </div>

              <select
                value={rosterSessionFilter}
                onChange={(e) => setRosterSessionFilter(e.target.value)}
                className="min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] md:max-w-[290px]"
              >
                <option value="all">
                  جميع البرامج والمحتويات ({certificates.length})
                </option>
                {rosterSessionCounts.map(([sid, info]) => (
                  <option key={sid} value={sid}>
                    {info.title} ({info.count})
                  </option>
                ))}
              </select>

              <select
                value={rosterSort}
                onChange={(e) => setRosterSort(e.target.value as 'newest' | 'alpha')}
                className="min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] md:max-w-[160px]"
                aria-label="ترتيب الأسماء"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="alpha">ترتيب أبجدي</option>
              </select>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[#EEF1ED]">
              <label className="inline-flex items-center gap-2.5 text-sm text-[#18221F] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rosterDedupe}
                  onChange={(e) => setRosterDedupe(e.target.checked)}
                  className="w-4 h-4 rounded border-[#C6DDD6] accent-[#0F4C45]"
                />
                <span>إخفاء الأسماء المكررة (عرض كل شخص مرة واحدة فقط)</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={rosterData.items.length === 0}
                  onClick={() =>
                    exportNamesRosterToExcel(rosterData.items, {
                      programFilterLabel: rosterFilterLabel,
                      totalCertificates: rosterData.totalMatched,
                      uniqueNamesCount: rosterData.uniqueNamesCount,
                      deduplicated: rosterDedupe,
                    })
                  }
                  className="min-h-[42px] px-5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  تنزيل حصر الأسماء (Excel)
                </button>
                <button
                  type="button"
                  disabled={rosterData.items.length === 0}
                  onClick={() => void handleCopyRosterNames()}
                  className="min-h-[42px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  {rosterCopied ? (
                    <Check className="w-4 h-4 text-[#0F4C45]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {rosterCopied ? 'تم النسخ' : 'نسخ الأسماء'}
                </button>
                <button
                  type="button"
                  disabled={rosterData.items.length === 0}
                  onClick={() =>
                    printNamesRoster(rosterData.items, {
                      programFilterLabel: rosterFilterLabel,
                      totalCertificates: rosterData.totalMatched,
                      uniqueNamesCount: rosterData.uniqueNamesCount,
                      deduplicated: rosterDedupe,
                    })
                  }
                  className="min-h-[42px] px-4 rounded-lg border border-[#D4DCD4] bg-white text-[#18221F] text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  طباعة الكشف
                </button>
              </div>
            </div>
          </div>

          {/* Numbered Names Table */}
          <div className="bg-white border border-[#E0E5DF] rounded-xl overflow-hidden">
            {reportsLoading ? (
              <div className="p-12 text-center text-[#52605B]">
                <Loader2 className="w-6 h-6 animate-spin text-[#0F4C45] mx-auto mb-2" />
                <p className="text-sm">جاري تحميل قائمة الأسماء...</p>
              </div>
            ) : rosterData.items.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-base font-semibold text-[#18221F] mb-1">
                  لا توجد أسماء حاصلة على شهادة بعد
                </p>
                <p className="text-sm text-[#62716B]">
                  بمجرد إصدار أول شهادة ستظهر جميع الأسماء مرتبة ومرقمة هنا مع إمكانية تنزيل الحصر.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-[#F7F8F6] border-b border-[#E0E5DF] text-xs font-semibold text-[#52605B]">
                        <th className="py-3.5 px-4 w-14 text-center whitespace-nowrap">م</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">الاسم</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">المحتوى التدريبي</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">رقم الشهادة</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">تاريخ الإصدار</th>
                        <th className="py-3.5 px-4 whitespace-nowrap text-left">الشهادة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1ED] text-sm">
                      {rosterData.items.map((item, idx) => (
                        <tr key={item.certNumber} className="hover:bg-[#FAFBFA] transition-colors">
                          <td className="py-3 px-4 text-center text-xs font-semibold text-[#62716B] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#18221F] whitespace-nowrap">
                            {item.participantName}
                          </td>
                          <td className="py-3 px-4 text-[#52605B] max-w-[260px] truncate">
                            {item.programTitle}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span dir="ltr" className="font-mono text-xs text-[#0F4C45] tabular-nums">
                              {item.certNumber}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#52605B] tabular-nums whitespace-nowrap">
                            {formatArabicDate(item.issueDate)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-left">
                            <button
                              type="button"
                              onClick={() => void handleOpenPreview(item.certNumber)}
                              className="p-2 rounded-lg text-[#52605B] hover:text-[#0F4C45] hover:bg-[#EFF2EE] transition-colors inline-flex items-center gap-1 text-xs"
                              title="استعراض الشهادة"
                              aria-label={`استعراض شهادة ${item.participantName}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-[#F7F8F6] border-t border-[#E0E5DF] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#52605B]">
                  <span>
                    العدد المعروض:{' '}
                    <strong className="text-[#0F4C45] tabular-nums">
                      {rosterData.items.length}
                    </strong>{' '}
                    {rosterDedupe ? 'اسم فريد' : 'شهادة صادرة'}
                  </span>
                  <span className="tabular-nums">
                    إجمالي السجل الكلي: {certificates.length} شهادة
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Statistics, Reports & Issued Certificates */}
      {tab === 'reports' && (
        <div className="no-print space-y-6 animate-step-enter">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">إجمالي المشاركين</span>
              <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                {stats.total}
              </span>
            </div>
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">متوسط التقييم</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                  {stats.total > 0 ? stats.avg.toFixed(1) : '—'}
                </span>
                {stats.total > 0 && (
                  <Star className="w-5 h-5 text-[#A67C2E] fill-[#A67C2E]" />
                )}
              </div>
            </div>
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">عدد التقييمات</span>
              <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                {stats.total}
              </span>
            </div>
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-5">
              <span className="block text-xs text-[#62716B] mb-1">البرامج المسجلة</span>
              <span className="text-2xl sm:text-3xl font-bold text-[#18221F] tabular-nums">
                {stats.programsCount}
              </span>
            </div>
          </div>

          {/* Filters & Export Toolbar */}
          <div className="bg-white border border-[#E0E5DF] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#62716B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث باسم المشارك أو رقم الشهادة..."
                className="w-full min-h-[42px] pr-10 pl-4 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] focus:outline-none focus:ring-2 focus:ring-[#0F4C45]/30 focus:border-[#0F4C45]"
              />
            </div>

            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="min-h-[42px] px-3 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F] md:max-w-[260px]"
            >
              <option value="all">جميع البرامج والمحتويات</option>
              {sessionOptions.map(([sid, title]) => (
                <option key={sid} value={sid}>
                  {title}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={filteredSubmissions.length === 0}
              onClick={() => exportSubmissionsToExcel(filteredSubmissions)}
              className="min-h-[42px] px-5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              تصدير إلى Excel
            </button>
          </div>

          {/* Participants Table */}
          <div className="bg-white border border-[#E0E5DF] rounded-xl overflow-hidden">
            {reportsLoading ? (
              <div className="p-12 text-center text-[#52605B]">
                <Loader2 className="w-6 h-6 animate-spin text-[#0F4C45] mx-auto mb-2" />
                <p className="text-sm">جاري تحميل السجلات...</p>
              </div>
            ) : filteredSubmissions.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-base font-semibold text-[#18221F] mb-1">لا توجد سجلات مطابقة</p>
                <p className="text-sm text-[#62716B]">
                  عند مشاركة الرابط الموحد وإتمام المشاركين للتقييم ستظهر بياناتهم وشهاداتهم هنا
                  مباشرة.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8F6] border-b border-[#E0E5DF] text-xs font-semibold text-[#52605B]">
                      <th className="py-3.5 px-4 whitespace-nowrap">اسم المشارك</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">المحتوى التدريبي</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">رقم الشهادة</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">التاريخ</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">التقييم</th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1ED] text-sm">
                    {filteredSubmissions.map((row) => (
                      <tr key={row.certNumber} className="hover:bg-[#FAFBFA] transition-colors">
                        <td className="py-3.5 px-4 font-medium text-[#18221F] whitespace-nowrap">
                          {row.participantName}
                        </td>
                        <td className="py-3.5 px-4 text-[#52605B] max-w-[240px] truncate">
                          {row.programTitle}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span dir="ltr" className="font-mono text-xs text-[#0F4C45] tabular-nums">
                            {row.certNumber}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[#52605B] tabular-nums whitespace-nowrap">
                          {formatArabicDate(row.issueDate)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 tabular-nums text-[#18221F] font-medium">
                            <Star className="w-3.5 h-3.5 text-[#A67C2E] fill-[#A67C2E]" />
                            {row.rating}/5
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOpenPreview(row.certNumber)}
                              className="p-2 rounded-lg text-[#52605B] hover:text-[#0F4C45] hover:bg-[#EFF2EE] transition-colors"
                              title="استعراض الشهادة"
                              aria-label="استعراض الشهادة"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={downloadingCertId === row.certNumber}
                              onClick={() => {
                                const cert = certificates.find((c) => c.certNumber === row.certNumber);
                                if (cert) void handleDownloadCertPdf(cert);
                              }}
                              className="p-2 rounded-lg text-[#52605B] hover:text-[#0F4C45] hover:bg-[#EFF2EE] transition-colors"
                              title="تحميل PDF"
                              aria-label="تحميل الشهادة PDF"
                            >
                              {downloadingCertId === row.certNumber ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Download className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="p-2 rounded-lg text-[#52605B] hover:text-red-700 hover:bg-red-50 transition-colors"
                              title="حذف السجل"
                              aria-label="حذف السجل"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Feedback & Comments Reader */}
      {tab === 'feedback' && (
        <div className="no-print space-y-4 animate-step-enter">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#18221F]">تعليقات وآراء المشاركين</h2>
            <span className="text-xs text-[#62716B] tabular-nums">
              {stats.withComments} رسالة أو تقييم كتابي
            </span>
          </div>

          {reportsLoading ? (
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-12 text-center text-[#52605B]">
              <Loader2 className="w-6 h-6 animate-spin text-[#0F4C45] mx-auto mb-2" />
              <p className="text-sm">جاري تحميل التعليقات...</p>
            </div>
          ) : submissions.filter((s) => s.comment.trim() || s.ratingComment.trim()).length === 0 ? (
            <div className="bg-white border border-[#E0E5DF] rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-[#18221F] mb-1">لا توجد تعليقات مكتوبة بعد</p>
              <p className="text-sm text-[#62716B]">
                ستظهر هنا جميع الرسائل والملاحظات التي يكتبها المشاركون للمحاضر مع الاسم والتاريخ.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {submissions
                .filter((s) => s.comment.trim() || s.ratingComment.trim())
                .map((item) => (
                  <article
                    key={item.certNumber}
                    className="bg-white border border-[#E0E5DF] rounded-xl p-6 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#18221F]">{item.participantName}</h3>
                        <p className="text-xs text-[#62716B] mt-0.5">
                          {item.programTitle} ·{' '}
                          <span className="tabular-nums">{formatArabicDate(item.issueDate)}</span>
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#18221F] tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 text-[#A67C2E] fill-[#A67C2E]" />
                        {item.rating}/5 ({RATING_LABELS[item.rating]})
                      </span>
                    </div>

                    {item.comment.trim() && (
                      <div className="pt-2 border-t border-[#F0F2EF]">
                        <span className="block text-[11px] text-[#62716B] mb-1">
                          رسالة للمحاضر
                        </span>
                        <p className="text-sm text-[#24302C] leading-relaxed">{item.comment}</p>
                      </div>
                    )}

                    {item.ratingComment.trim() && (
                      <div className="pt-2 border-t border-[#F0F2EF]">
                        <span className="block text-[11px] text-[#62716B] mb-1">
                          تقييم كتابي
                        </span>
                        <p className="text-sm text-[#24302C] leading-relaxed">
                          {item.ratingComment}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
            </div>
          )}
        </div>
      )}

      {/* New Content Session Modal */}
      {newSessionModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmNewSession}
            className="bg-white border border-[#E0E5DF] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#18221F]">بدء محتوى جديد على نفس الرابط</h3>
              <button
                type="button"
                onClick={() => setNewSessionModalOpen(false)}
                className="p-1.5 rounded-lg text-[#62716B] hover:bg-[#EFF2EE]"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#52605B] leading-relaxed">
              سيظل الرابط الموحد كما هو دون تغيير، وستبقى جميع الشهادات والسجلات السابقة محفوظة كما
              صدرت تماماً.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#18221F] mb-1.5">
                اسم المحتوى التدريبي الجديد
              </label>
              <input
                type="text"
                autoFocus
                required
                maxLength={VALIDATION.programTitle.max}
                value={newProgramTitle}
                onChange={(e) => setNewProgramTitle(e.target.value)}
                placeholder="مثال: ورشة أساسيات الذكاء الاصطناعي في التعليم"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#18221F] mb-1.5">
                نوع المحتوى
              </label>
              <select
                value={newProgramType}
                onChange={(e) => setNewProgramType(e.target.value as PublicConfig['programType'])}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#D4DCD4] bg-[#FBFDFB] text-sm text-[#18221F]"
              >
                {PROGRAM_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewSessionModalOpen(false)}
                className="min-h-[42px] px-4 rounded-lg border border-[#D4DCD4] text-sm text-[#18221F] hover:bg-[#F7F8F6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 rounded-lg bg-[#0F4C45] text-white text-sm font-medium hover:bg-[#0B3B35]"
              >
                اعتماد وبدء المحتوى
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-4xl w-full p-4 sm:p-6 space-y-4 shadow-2xl">
            <div className="no-print flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#18221F]">
                  شهادة {previewCert.participantName}
                </h3>
                <p className="text-xs text-[#62716B] font-mono" dir="ltr">
                  {previewCert.certNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadCertPdf(previewCert, previewLogoUrl)}
                  disabled={downloadingCertId === previewCert.certNumber}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0F4C45] text-white text-xs sm:text-sm font-medium hover:bg-[#0B3B35] inline-flex items-center gap-1.5"
                >
                  {downloadingCertId === previewCert.certNumber ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  تحميل PDF
                </button>
                <button
                  type="button"
                  disabled={printingCertId === previewCert.certNumber}
                  onClick={() => void handlePrintCert(previewCert, previewLogoUrl)}
                  className="min-h-[40px] px-3 rounded-lg border border-[#D4DCD4] text-[#18221F] text-xs sm:text-sm font-medium hover:bg-[#F7F8F6] disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  {printingCertId === previewCert.certNumber ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Printer className="w-4 h-4" />
                  )}
                  طباعة
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="p-2 rounded-lg text-[#52605B] hover:bg-[#EFF2EE]"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <CertificateCard certificate={previewCert} logoDataUrl={previewLogoUrl} />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E0E5DF] rounded-xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-[#18221F]">تأكيد حذف السجل</h3>
            <p className="text-sm text-[#52605B] leading-relaxed">
              هل أنت متأكد من حذف مشاركة{' '}
              <strong className="text-[#18221F]">{deleteTarget.participantName}</strong> وشهادتها
              رقم{' '}
              <span dir="ltr" className="font-mono text-[#18221F]">
                {deleteTarget.certNumber}
              </span>
              ؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 rounded-lg border border-[#D4DCD4] text-sm text-[#18221F] hover:bg-[#F7F8F6]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteRecord()}
                className="min-h-[40px] px-4 rounded-lg bg-red-700 text-white text-sm font-medium hover:bg-red-800 inline-flex items-center gap-1.5"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
