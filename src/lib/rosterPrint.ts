import { formatArabicDate } from './constants';
import type { RosterExportItem } from './excelExport';

export function printNamesRoster(
  items: RosterExportItem[],
  options: {
    programFilterLabel: string;
    totalCertificates: number;
    uniqueNamesCount: number;
    deduplicated: boolean;
  },
): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 300);
  };

  try {
    const iframeWindow = iframe.contentWindow;
    const iframeDoc = iframeWindow?.document;
    if (!iframeWindow || !iframeDoc) {
      cleanup();
      return;
    }

    iframeDoc.open();
    iframeDoc.write(
      '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /></head><body></body></html>',
    );
    iframeDoc.close();
    iframeDoc.title = 'كشف_حصر_أسماء_الحاصلين_على_الشهادة';

    const styleEl = iframeDoc.createElement('style');
    styleEl.textContent = `
      @page {
        size: A4 portrait;
        margin: 14mm;
      }
      * {
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        padding: 0;
        font-family: "IBM Plex Sans Arabic", system-ui, -apple-system, sans-serif;
        color: #18221F;
        background: #FFFFFF;
        direction: rtl;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .header {
        border-bottom: 2px solid #0F4C45;
        padding-bottom: 12px;
        margin-bottom: 16px;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 16px;
      }
      h1 {
        font-size: 20px;
        margin: 0 0 4px 0;
        color: #0F4C45;
      }
      .sub {
        font-size: 12px;
        color: #52605B;
        margin: 0;
      }
      .summary {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        margin-bottom: 16px;
      }
      .summary-card {
        border: 1px solid #DCE2DB;
        border-radius: 6px;
        padding: 10px 12px;
        background: #F7F8F6;
      }
      .summary-label {
        font-size: 11px;
        color: #52605B;
        display: block;
        margin-bottom: 4px;
      }
      .summary-val {
        font-size: 18px;
        font-weight: 700;
        color: #18221F;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
      }
      thead {
        display: table-header-group;
      }
      th {
        background: #0F4C45;
        color: #FFFFFF;
        font-weight: 600;
        text-align: right;
        padding: 8px 10px;
        border: 1px solid #0F4C45;
      }
      td {
        padding: 7px 10px;
        border: 1px solid #DCE2DB;
        vertical-align: middle;
      }
      tbody tr:nth-child(even) {
        background: #FAFBFA;
      }
      .num {
        width: 44px;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }
      .mono {
        font-family: "IBM Plex Mono", monospace;
        font-size: 11px;
        direction: ltr;
        text-align: right;
        white-space: nowrap;
      }
      .footer {
        margin-top: 14px;
        padding-top: 10px;
        border-top: 1px solid #DCE2DB;
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: #52605B;
      }
    `;
    iframeDoc.head.appendChild(styleEl);

    const header = iframeDoc.createElement('div');
    header.className = 'header';
    const headerRight = iframeDoc.createElement('div');
    const title = iframeDoc.createElement('h1');
    title.textContent = 'كشف حصر أسماء الحاصلين على الشهادة';
    const sub = iframeDoc.createElement('p');
    sub.className = 'sub';
    sub.textContent = `النطاق: ${options.programFilterLabel}${options.deduplicated ? ' (بدون أسماء مكررة)' : ''}`;
    headerRight.appendChild(title);
    headerRight.appendChild(sub);

    const dateEl = iframeDoc.createElement('p');
    dateEl.className = 'sub';
    dateEl.textContent = `تاريخ الطباعة: ${formatArabicDate(new Date().toISOString().slice(0, 10))}`;
    header.appendChild(headerRight);
    header.appendChild(dateEl);
    iframeDoc.body.appendChild(header);

    const summary = iframeDoc.createElement('div');
    summary.className = 'summary';
    const cards: Array<[string, string]> = [
      ['العدد في هذا الكشف', String(items.length)],
      ['إجمالي الشهادات', String(options.totalCertificates)],
      ['الأسماء الفريدة', String(options.uniqueNamesCount)],
    ];
    for (const [labelText, valText] of cards) {
      const card = iframeDoc.createElement('div');
      card.className = 'summary-card';
      const label = iframeDoc.createElement('span');
      label.className = 'summary-label';
      label.textContent = labelText;
      const val = iframeDoc.createElement('span');
      val.className = 'summary-val';
      val.textContent = valText;
      card.appendChild(label);
      card.appendChild(val);
      summary.appendChild(card);
    }
    iframeDoc.body.appendChild(summary);

    const table = iframeDoc.createElement('table');
    const thead = iframeDoc.createElement('thead');
    const headRow = iframeDoc.createElement('tr');
    const headers: Array<[string, string]> = [
      ['م', 'num'],
      ['الاسم', ''],
      ['المحتوى التدريبي', ''],
      ['رقم الشهادة', ''],
      ['تاريخ الإصدار', ''],
    ];
    for (const [text, cls] of headers) {
      const th = iframeDoc.createElement('th');
      th.textContent = text;
      if (cls) th.className = cls;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = iframeDoc.createElement('tbody');
    items.forEach((item, idx) => {
      const tr = iframeDoc.createElement('tr');
      const cells: Array<[string, string]> = [
        [String(idx + 1), 'num'],
        [item.participantName, ''],
        [item.programTitle, ''],
        [item.certNumber, 'mono'],
        [formatArabicDate(item.issueDate), ''],
      ];
      for (const [text, cls] of cells) {
        const td = iframeDoc.createElement('td');
        td.textContent = text;
        if (cls) td.className = cls;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    iframeDoc.body.appendChild(table);

    const footer = iframeDoc.createElement('div');
    footer.className = 'footer';
    const footTotal = iframeDoc.createElement('span');
    footTotal.textContent = `إجمالي الأسماء المدرجة في الكشف: ${items.length}`;
    const footNote = iframeDoc.createElement('span');
    footNote.textContent = 'منصة التحضير والتقييم والشهادات';
    footer.appendChild(footTotal);
    footer.appendChild(footNote);
    iframeDoc.body.appendChild(footer);

    iframeWindow.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 60000);

    setTimeout(() => {
      iframeWindow.focus();
      iframeWindow.print();
    }, 80);
  } catch {
    cleanup();
  }
}
