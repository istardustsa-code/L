import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  CertificateCounter,
  CertificateRecord,
  LogoAsset,
  ProgramHistoryItem,
  PublicConfig,
  SubmissionRecord,
} from '../types';
import {
  DEFAULT_PUBLIC_CONFIG,
  formatSeqCertNumber,
  generateSessionId,
  getTodayIsoDate,
  VALIDATION,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';

const logoCache = new Map<string, string>();

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export async function fetchPublicConfig(): Promise<PublicConfig | null> {
  const path = 'settings/public_config';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public_config'));
    if (!snap.exists()) return null;
    return snap.data() as PublicConfig;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchLogoDataUrl(logoId: string): Promise<string | null> {
  if (!logoId) return null;
  if (logoCache.has(logoId)) return logoCache.get(logoId) ?? null;
  const path = `logos/${logoId}`;
  try {
    const snap = await getDoc(doc(db, 'logos', logoId));
    if (!snap.exists()) return null;
    const data = snap.data() as LogoAsset;
    logoCache.set(logoId, data.dataUrl);
    return data.dataUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function bootstrapInstructorWorkspace(uid: string): Promise<PublicConfig> {
  const configRef = doc(db, 'settings', 'public_config');
  const counterRef = doc(db, 'counters', 'certificate_seq');
  const currentYear = new Date().getFullYear();

  try {
    const [configSnap, counterSnap] = await Promise.all([
      getDoc(configRef),
      getDoc(counterRef),
    ]);

    const batch = writeBatch(db);
    let finalConfig: PublicConfig;
    let shouldCommit = false;

    if (!counterSnap.exists()) {
      batch.set(counterRef, {
        lastNumber: 0,
        prefix: `CERT-${currentYear}-`,
        lastCertNumber: '',
        updatedAt: serverTimestamp(),
      });
      shouldCommit = true;
    }

    if (!configSnap.exists()) {
      finalConfig = {
        ...DEFAULT_PUBLIC_CONFIG,
        updatedByUid: uid,
      };
      batch.set(configRef, {
        ...finalConfig,
        updatedAt: serverTimestamp(),
      });
      const historyRef = doc(db, 'program_history', finalConfig.programSessionId);
      batch.set(historyRef, {
        sessionId: finalConfig.programSessionId,
        programTitle: finalConfig.programTitle,
        programType: finalConfig.programType,
        instructorName: finalConfig.instructorName,
        createdAt: serverTimestamp(),
        createdByUid: uid,
      });
      shouldCommit = true;
    } else {
      finalConfig = configSnap.data() as PublicConfig;
    }

    if (shouldCommit) {
      await batch.commit();
    }
    return finalConfig;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/public_config');
  }
}

export async function savePublicConfig(
  draft: Omit<PublicConfig, 'updatedAt' | 'updatedByUid'>,
  uid: string,
  options?: { startNewSession?: boolean },
): Promise<PublicConfig> {
  const sessionId = options?.startNewSession ? generateSessionId() : draft.programSessionId;
  const sanitized: Omit<PublicConfig, 'updatedAt'> = {
    programTitle: sanitizeText(draft.programTitle, VALIDATION.programTitle.max),
    programType: draft.programType,
    programSessionId: sessionId,
    instructorName: sanitizeText(draft.instructorName, VALIDATION.instructorName.max),
    directorName: sanitizeText(draft.directorName ?? '', VALIDATION.directorName.max),
    instructorLabel:
      sanitizeText(draft.instructorLabel ?? '', VALIDATION.instructorLabel.max) || 'المحاضر',
    directorLabel:
      sanitizeText(draft.directorLabel ?? '', VALIDATION.directorLabel.max) || 'المديرة',
    dateMode: draft.dateMode,
    manualDate: draft.dateMode === 'manual' ? draft.manualDate.trim().slice(0, 10) : '',
    certificateTitle: sanitizeText(draft.certificateTitle, VALIDATION.certificateTitle.max),
    certificateGrantLine: sanitizeText(
      draft.certificateGrantLine,
      VALIDATION.certificateGrantLine.max,
    ),
    certificateRequirementLine: sanitizeText(
      draft.certificateRequirementLine,
      VALIDATION.certificateRequirementLine.max,
    ),
    certificateBody: sanitizeText(draft.certificateBody, VALIDATION.certificateBody.max),
    certificateClosing: sanitizeText(draft.certificateClosing, VALIDATION.certificateClosing.max),
    templateId: draft.templateId,
    primaryColor: VALIDATION.hexColorRegex.test(draft.primaryColor)
      ? draft.primaryColor
      : '#0F4C45',
    accentColor: VALIDATION.hexColorRegex.test(draft.accentColor)
      ? draft.accentColor
      : '#A67C2E',
    logoId: draft.logoId.trim().slice(0, 64),
    isActive: Boolean(draft.isActive),
    welcomeMessage: sanitizeText(draft.welcomeMessage, VALIDATION.welcomeMessage.max),
    updatedByUid: uid,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'public_config'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });

    if (options?.startNewSession) {
      batch.set(doc(db, 'program_history', sessionId), {
        sessionId,
        programTitle: sanitized.programTitle,
        programType: sanitized.programType,
        instructorName: sanitized.instructorName,
        createdAt: serverTimestamp(),
        createdByUid: uid,
      });
    } else {
      // Keep current history label fresh if it exists (create/update safe)
      batch.set(
        doc(db, 'program_history', sessionId),
        {
          sessionId,
          programTitle: sanitized.programTitle,
          programType: sanitized.programType,
          instructorName: sanitized.instructorName,
          createdAt: serverTimestamp(),
          createdByUid: uid,
        },
        { merge: true },
      );
    }

    await batch.commit();
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/public_config');
  }
}

export async function uploadLogoAsset(file: File, uid: string): Promise<LogoAsset> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة. يُرجى اختيار PNG أو JPG أو WebP.');
  }

  const dataUrl = await compressLogoToDataUrl(file);
  if (dataUrl.length > VALIDATION.logoDataUrlMaxLen) {
    throw new Error('حجم الشعار كبير جداً حتى بعد الضغط. يُرجى اختيار صورة أبسط أو أصغر.');
  }

  const mimeType: LogoAsset['mimeType'] = dataUrl.startsWith('data:image/png')
    ? 'image/png'
    : dataUrl.startsWith('data:image/webp')
      ? 'image/webp'
      : 'image/jpeg';

  const logoId = `logo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `logos/${logoId}`;

  try {
    await setDoc(doc(db, 'logos', logoId), {
      logoId,
      dataUrl,
      mimeType,
      uploadedByUid: uid,
      createdAt: serverTimestamp(),
    });
    logoCache.set(logoId, dataUrl);
    return { logoId, dataUrl, mimeType, uploadedByUid: uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function compressLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة.'));
      img.onload = () => {
        const renderAtSize = (maxDim: number): string | null => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Preserve PNG transparency first; fallback to high-quality WebP/JPEG if oversized
          let out = canvas.toDataURL('image/png');
          if (out.length <= VALIDATION.logoDataUrlMaxLen) return out;
          out = canvas.toDataURL('image/webp', 0.9);
          if (out.length <= VALIDATION.logoDataUrlMaxLen) return out;

          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          out = canvas.toDataURL('image/jpeg', 0.88);
          return out.length <= VALIDATION.logoDataUrlMaxLen ? out : null;
        };

        const result =
          renderAtSize(560) ?? renderAtSize(400) ?? renderAtSize(280);
        if (!result) {
          reject(new Error('تعذر تجهيز الصورة للمعالجة.'));
          return;
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function issueCertificateAtomically(params: {
  participantName: string;
  comment: string;
  rating: number;
  ratingComment: string;
}): Promise<CertificateRecord> {
  const cleanName = sanitizeText(params.participantName, VALIDATION.participantName.max);
  const cleanComment = sanitizeText(params.comment, VALIDATION.comment.max);
  const cleanRatingComment = sanitizeText(params.ratingComment, VALIDATION.ratingComment.max);
  const cleanRating = Math.round(params.rating);

  if (cleanName.length < VALIDATION.participantName.min) {
    throw new Error('يُرجى إدخال الاسم الكامل بشكل صحيح.');
  }
  if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
    throw new Error('يُرجى اختيار تقييم من نجمة إلى خمس نجوم قبل إصدار الشهادة.');
  }

  const configRef = doc(db, 'settings', 'public_config');
  const counterRef = doc(db, 'counters', 'certificate_seq');

  try {
    return await runTransaction(db, async (tx) => {
      const [configSnap, counterSnap] = await Promise.all([
        tx.get(configRef),
        tx.get(counterRef),
      ]);

      if (!configSnap.exists()) {
        throw new Error('لم يتم تهيئة البرنامج التدريبي بعد من قِبل المحاضر.');
      }

      const cfg = configSnap.data() as PublicConfig;
      if (!cfg.isActive) {
        throw new Error('الرابط متوقف حالياً. لا يمكن إصدار شهادات جديدة في الوقت الراهن.');
      }

      if (!counterSnap.exists()) {
        throw new Error('لم تتم تهيئة عداد الشهادات بعد من قِبل المحاضر.');
      }

      const counter = counterSnap.data() as CertificateCounter;
      const nextSeq = counter.lastNumber + 1;
      const certNumber = formatSeqCertNumber(counter.prefix, nextSeq);
      const issueDate =
        cfg.dateMode === 'manual' && cfg.manualDate ? cfg.manualDate : getTodayIsoDate();

      const certRecord: Omit<CertificateRecord, 'createdAt'> = {
        certNumber,
        seqNumber: nextSeq,
        participantName: cleanName,
        programTitle: cfg.programTitle,
        programType: cfg.programType,
        programSessionId: cfg.programSessionId,
        instructorName: cfg.instructorName,
        directorName: cfg.directorName ?? '',
        instructorLabel: cfg.instructorLabel ?? 'المحاضر',
        directorLabel: cfg.directorLabel ?? 'المديرة',
        issueDate,
        certificateTitle: cfg.certificateTitle,
        certificateGrantLine: cfg.certificateGrantLine,
        certificateRequirementLine: cfg.certificateRequirementLine,
        certificateBody: cfg.certificateBody,
        certificateClosing: cfg.certificateClosing,
        templateId: cfg.templateId,
        primaryColor: cfg.primaryColor,
        accentColor: cfg.accentColor,
        logoId: cfg.logoId,
      };

      const submissionRecord: Omit<SubmissionRecord, 'createdAt'> = {
        certNumber,
        participantName: cleanName,
        comment: cleanComment,
        rating: cleanRating,
        ratingComment: cleanRatingComment,
        programTitle: cfg.programTitle,
        programType: cfg.programType,
        programSessionId: cfg.programSessionId,
        instructorName: cfg.instructorName,
        issueDate,
      };

      tx.update(counterRef, {
        lastNumber: nextSeq,
        lastCertNumber: certNumber,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'certificates', certNumber), {
        ...certRecord,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(db, 'submissions', certNumber), {
        ...submissionRecord,
        createdAt: serverTimestamp(),
      });

      return certRecord;
    });
  } catch (error) {
    if (error instanceof Error && !error.message.toLowerCase().includes('permission')) {
      // Preserve friendly Arabic domain errors
      if (/[\u0600-\u06FF]/.test(error.message)) {
        throw error;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, 'certificates');
  }
}

export async function verifyCertificateByNumber(rawNumber: string): Promise<CertificateRecord | null> {
  const cleaned = rawNumber.trim().toUpperCase();
  if (!VALIDATION.certIdRegex.test(cleaned)) {
    return null;
  }
  const path = `certificates/${cleaned}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as CertificateRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchInstructorSubmissions(maxItems = 200): Promise<SubmissionRecord[]> {
  const path = 'submissions';
  try {
    const snap = await getDocs(
      queryByCreatedAtDesc('submissions', maxItems),
    );
    return snap.docs.map((d) => d.data() as SubmissionRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInstructorCertificates(maxItems = 200): Promise<CertificateRecord[]> {
  const path = 'certificates';
  try {
    const snap = await getDocs(
      queryByCreatedAtDesc('certificates', maxItems),
    );
    return snap.docs.map((d) => d.data() as CertificateRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProgramHistory(maxItems = 50): Promise<ProgramHistoryItem[]> {
  const path = 'program_history';
  try {
    const snap = await getDocs(queryByCreatedAtDesc('program_history', maxItems));
    return snap.docs.map((d) => d.data() as ProgramHistoryItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function queryByCreatedAtDesc(colName: string, maxItems: number) {
  return query(collection(db, colName), orderBy('createdAt', 'desc'), limit(maxItems));
}

export async function deleteParticipantRecord(certNumber: string): Promise<void> {
  try {
    await Promise.all([
      deleteDoc(doc(db, 'submissions', certNumber)),
      deleteDoc(doc(db, 'certificates', certNumber)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `submissions/${certNumber}`);
  }
}
