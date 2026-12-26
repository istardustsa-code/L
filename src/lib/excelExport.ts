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
