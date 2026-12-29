import * as XLSX from 'xlsx';
import type { SubmissionRecord } from '../types';
import { formatArabicDate, RATING_LABELS } from './constants';

export function exportSubmissionsToExcel(
  submissions: SubmissionRecord[],
  filenamePrefix = 'تقرير_المشاركين_والشهادات',
): void {
  const rows = submissions.map((s, idx) => ({
    '#': idx + 1,
    'رقم الشهادة': s.certNumber,
    'اسم المشارك': s.participantName,
    'اسم المحتوى التدريبي': s.programTitle,
    'نوع المحتوى': s.programType,
    'اسم المحاضر': s.instructorName,
    'تاريخ الإصدار': formatArabicDate(s.issueDate),
    'التقييم (من 5)': s.rating,
    'وصف التقييم': RATING_LABELS[s.rating] ?? '',
    'التعليق للمحاضر': s.comment || '—',
    'التقييم الكتابي': s.ratingComment || '—',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!dir'] = 'rtl';
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 26 },
    { wch: 32 },
    { wch: 16 },
    { wch: 22 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 38 },
    { wch: 38 },
  ];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'المشاركون والشهادات');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}_${today}.xlsx`);
}

export function normalizeArabicName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

export interface RosterExportItem {
  certNumber: string;
  participantName: string;
  programTitle: string;
  programType: string;
  issueDate: string;
  instructorName: string;
}

export function exportNamesRosterToExcel(
  items: RosterExportItem[],
  options: {
    programFilterLabel: string;
    totalCertificates: number;
    uniqueNamesCount: number;
    deduplicated: boolean;
  },
  filenamePrefix = 'حصر_أسماء_الحاصلين_على_الشهادة',
): void {
  const rows: Array<Record<string, string | number>> = items.map((c, idx) => ({
    'م': idx + 1,
    'الاسم': c.participantName,
    'رقم الشهادة': c.certNumber,
    'المحتوى التدريبي': c.programTitle,
    'نوع المحتوى': c.programType,
    'تاريخ الإصدار': formatArabicDate(c.issueDate),
  }));

  // Clear summary total row at the bottom of the names sheet
  rows.push({
    'م': '',
    'الاسم': options.deduplicated
      ? `الإجمالي (أسماء فريدة): ${items.length}`
      : `الإجمالي الكلي: ${items.length}`,
    'رقم الشهادة': '',
    'المحتوى التدريبي': options.programFilterLabel,
    'نوع المحتوى': '',
    'تاريخ الإصدار': '',
  });

  const rosterSheet = XLSX.utils.json_to_sheet(rows);
  rosterSheet['!dir'] = 'rtl';
  rosterSheet['!cols'] = [
    { wch: 7 },
    { wch: 30 },
    { wch: 20 },
    { wch: 34 },
    { wch: 16 },
    { wch: 20 },
  ];

  // Build per-program count breakdown for summary sheet
  const programCounts = new Map<string, number>();
  for (const item of items) {
    programCounts.set(item.programTitle, (programCounts.get(item.programTitle) ?? 0) + 1);
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const summaryRows: Array<Record<string, string | number>> = [
    { 'البيان': 'نطاق الحصر', 'القيمة': options.programFilterLabel },
    { 'البيان': 'إجمالي الشهادات الصادرة', 'القيمة': options.totalCertificates },
    { 'البيان': 'عدد الأسماء الفريدة', 'القيمة': options.uniqueNamesCount },
    { 'البيان': 'العدد في هذا الكشف', 'القيمة': items.length },
    { 'البيان': 'إزالة التكرار', 'القيمة': options.deduplicated ? 'نعم' : 'لا' },
    { 'البيان': 'تاريخ استخراج الكشف', 'القيمة': formatArabicDate(todayIso) },
    { 'البيان': '', 'القيمة': '' },
    { 'البيان': 'تفصيل العدد حسب المحتوى التدريبي', 'القيمة': 'العدد' },
    ...Array.from(programCounts.entries()).map(([title, count]) => ({
      'البيان': title,
      'القيمة': count,
    })),
  ];

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!dir'] = 'rtl';
  summarySheet['!cols'] = [{ wch: 38 }, { wch: 24 }];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, rosterSheet, 'حصر الأسماء');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'ملخص العدد');

  XLSX.writeFile(workbook, `${filenamePrefix}_${todayIso}.xlsx`);
}
