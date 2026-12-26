import type { Timestamp } from 'firebase/firestore';

export type ProgramType =
  | 'دورة تدريبية'
  | 'ورشة عمل'
  | 'لقاء معرفي'
  | 'محاضرة'
  | 'برنامج تدريبي'
  | 'محتوى تدريبي';

export type TemplateId = 'royal' | 'classic' | 'modern' | 'emerald';

export type DateMode = 'auto' | 'manual';

export interface PublicConfig {
  programTitle: string;
  programType: ProgramType;
  programSessionId: string;
  instructorName: string;
  directorName?: string;
  instructorLabel?: string;
  directorLabel?: string;
  dateMode: DateMode;
  manualDate: string;
  certificateTitle: string;
  certificateGrantLine: string;
  certificateRequirementLine: string;
  certificateBody: string;
  certificateClosing: string;
  templateId: TemplateId;
  primaryColor: string;
  accentColor: string;
  logoId: string;
  isActive: boolean;
  welcomeMessage: string;
  updatedAt?: Timestamp | null;
  updatedByUid: string;
}

export interface CertificateCounter {
  lastNumber: number;
  prefix: string;
  lastCertNumber: string;
  updatedAt?: Timestamp | null;
}

export interface CertificateRecord {
  certNumber: string;
  seqNumber: number;
  participantName: string;
  programTitle: string;
  programType: string;
  programSessionId: string;
  instructorName: string;
  directorName?: string;
  instructorLabel?: string;
  directorLabel?: string;
  issueDate: string;
  certificateTitle: string;
  certificateGrantLine: string;
  certificateRequirementLine: string;
  certificateBody: string;
  certificateClosing: string;
  templateId: TemplateId;
  primaryColor: string;
  accentColor: string;
  logoId: string;
  createdAt?: Timestamp | null;
}

export interface SubmissionRecord {
  certNumber: string;
  participantName: string;
  comment: string;
  rating: number;
  ratingComment: string;
  programTitle: string;
  programType: string;
  programSessionId: string;
  instructorName: string;
  issueDate: string;
  createdAt?: Timestamp | null;
}

export interface LogoAsset {
  logoId: string;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  uploadedByUid: string;
  createdAt?: Timestamp | null;
}

export interface ProgramHistoryItem {
  sessionId: string;
  programTitle: string;
  programType: ProgramType;
  instructorName: string;
  createdAt?: Timestamp | null;
  createdByUid: string;
}

export type AppView = 'participate' | 'verify' | 'dashboard';
