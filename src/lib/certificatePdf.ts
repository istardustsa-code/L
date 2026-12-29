import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { CertificateRecord } from '../types';
import {
  buildVerifyUrl,
  DEFAULT_PLATFORM_EMBLEM,
  formatArabicDate,
} from './constants';

const WIDTH = 2480;
const HEIGHT = 1754;
// Exact 300 DPI resolution for A4 landscape (297mm × 210mm)
const OUTPUT_WIDTH = 3508;
const OUTPUT_HEIGHT = 2480;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;

  // Nested L-brackets
  ctx.beginPath();
  ctx.moveTo(0, 95);
  ctx.lineTo(0, 0);
  ctx.lineTo(95, 0);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, 70);
  ctx.lineTo(16, 16);
  ctx.lineTo(70, 16);
  ctx.stroke();

  // Small diamond accent
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(30, 30);
  ctx.lineTo(42, 42);
  ctx.lineTo(30, 54);
  ctx.lineTo(18, 42);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDiamondDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfSpan: number,
  accentColor: string,
  lineColor: string,
) {
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.moveTo(cx - halfSpan, y);
  ctx.lineTo(cx - 28, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 28, y);
  ctx.lineTo(cx + halfSpan, y);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(cx, y - 10);
  ctx.lineTo(cx + 10, y);
  ctx.lineTo(cx, y + 10);
  ctx.lineTo(cx - 10, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTemplateFrame(
  ctx: CanvasRenderingContext2D,
  templateId: CertificateRecord['templateId'],
  primary: string,
  accent: string,
) {
  // Base paper background
  ctx.fillStyle = templateId === 'emerald' ? primary : '#FFFFFF';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (templateId === 'emerald') {
    // Inner crisp ivory certificate sheet
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(88, 88, WIDTH - 176, HEIGHT - 176);

    // Gold outer hairline inside mat
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(116, 116, WIDTH - 232, HEIGHT - 232);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(134, 134, WIDTH - 268, HEIGHT - 268);

    drawCornerOrnament(ctx, 152, 152, 1, 1, accent);
    drawCornerOrnament(ctx, WIDTH - 152, 152, -1, 1, accent);
    drawCornerOrnament(ctx, 152, HEIGHT - 152, 1, -1, accent);
    drawCornerOrnament(ctx, WIDTH - 152, HEIGHT - 152, -1, -1, accent);
    return;
  }

  if (templateId === 'royal') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle ivory center tint
    ctx.fillStyle = '#FCFCFA';
    ctx.fillRect(72, 72, WIDTH - 144, HEIGHT - 144);

    // Outer primary frame
    ctx.strokeStyle = primary;
    ctx.lineWidth = 14;
    ctx.strokeRect(66, 66, WIDTH - 132, HEIGHT - 132);

    // Inner gold fine border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(96, 96, WIDTH - 192, HEIGHT - 192);

    // Inner primary hairline
    ctx.strokeStyle = `${primary}45`;
    ctx.lineWidth = 2;
    ctx.strokeRect(112, 112, WIDTH - 224, HEIGHT - 224);

    drawCornerOrnament(ctx, 128, 128, 1, 1, accent);
    drawCornerOrnament(ctx, WIDTH - 128, 128, -1, 1, accent);
    drawCornerOrnament(ctx, 128, HEIGHT - 128, 1, -1, accent);
    drawCornerOrnament(ctx, WIDTH - 128, HEIGHT - 128, -1, -1, accent);
    return;
  }

  if (templateId === 'classic') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Crisp recessed border frame
    ctx.strokeStyle = primary;
    ctx.lineWidth = 6;
    ctx.strokeRect(92, 92, WIDTH - 184, HEIGHT - 184);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(110, 110, WIDTH - 220, HEIGHT - 220);

    // Top & bottom subtle accent bars
    ctx.fillStyle = primary;
    ctx.fillRect(WIDTH / 2 - 240, 88, 480, 12);
    ctx.fillRect(WIDTH / 2 - 240, HEIGHT - 100, 480, 12);
    return;
  }

  // Modern minimalist editorial template
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Clean top bar
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, WIDTH, 42);

  // Subtle gold hairline under top bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 42, WIDTH, 8);

  // Left & right thin architectural lines
  ctx.strokeStyle = `${primary}25`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 110);
  ctx.lineTo(120, HEIGHT - 110);
  ctx.moveTo(WIDTH - 120, 110);
  ctx.lineTo(WIDTH - 120, HEIGHT - 110);
  ctx.stroke();

  // Bottom solid subtle anchor
  ctx.fillStyle = primary;
  ctx.fillRect(120, HEIGHT - 76, WIDTH - 240, 4);
}

async function renderCertificateToDataUrl(
  cert: CertificateRecord,
  logoDataUrl: string | null,
): Promise<string> {
  // Ensure all required Arabic & monospace webfont weights are fully loaded before rasterizing
  if (document.fonts) {
    await Promise.allSettled([
      document.fonts.load('700 108px "Amiri"'),
      document.fonts.load('400 36px "IBM Plex Sans Arabic"'),
      document.fonts.load('500 42px "IBM Plex Sans Arabic"'),
      document.fonts.load('600 34px "IBM Plex Sans Arabic"'),
      document.fonts.load('700 58px "IBM Plex Sans Arabic"'),
      document.fonts.load('600 31px "IBM Plex Mono"'),
    ]);
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_WIDTH;
  canvas.height = OUTPUT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تهيئة محرك توليد الشهادة.');

  // Preserve the exact logical 2480×1754 layout scaled to 300 DPI
  ctx.scale(OUTPUT_WIDTH / WIDTH, OUTPUT_HEIGHT / HEIGHT);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const primary = cert.primaryColor || '#0F4C45';
  const accent = cert.accentColor || '#A67C2E';

  drawTemplateFrame(ctx, cert.templateId, primary, accent);

  const cx = WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  // 1. Logo / Emblem at top center
  const imgSrc = logoDataUrl || DEFAULT_PLATFORM_EMBLEM;
  const logoImg = await loadImage(imgSrc);
  const logoY = cert.templateId === 'emerald' ? 255 : 230;
  if (logoImg) {
    const maxW = 240;
    const maxH = 150;
    let drawW = logoImg.width;
    let drawH = logoImg.height;
    const ratio = Math.min(maxW / drawW, maxH / drawH);
    drawW *= ratio;
    drawH *= ratio;
    ctx.drawImage(logoImg, cx - drawW / 2, logoY - drawH / 2, drawW, drawH);
  }

  // 2. Certificate Title ("شهادة إتمام")
  ctx.fillStyle = primary;
  ctx.font = '700 108px "Amiri", Georgia, serif';
  ctx.fillText(cert.certificateTitle || 'شهادة إتمام', cx, 425);

  drawDiamondDivider(ctx, cx, 515, 290, accent, `${accent}70`);

  // 3. Grant line ("تُمنح هذه الشهادة إلى:")
  ctx.fillStyle = '#4A5752';
  ctx.font = '500 42px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(cert.certificateGrantLine || 'تُمنح هذه الشهادة إلى:', cx, 595);

  // 4. Participant Name (Dominant Focal Anchor)
  ctx.fillStyle = '#141E1B';
  let nameFontSize = 96;
  ctx.font = `700 ${nameFontSize}px "Amiri", Georgia, serif`;
  while (ctx.measureText(cert.participantName).width > WIDTH - 540 && nameFontSize > 56) {
    nameFontSize -= 4;
    ctx.font = `700 ${nameFontSize}px "Amiri", Georgia, serif`;
  }
  ctx.fillText(cert.participantName, cx, 710);

  // Subtle accent underline under participant name
  const measuredNameW = Math.min(Math.max(ctx.measureText(cert.participantName).width + 120, 420), 1200);
  ctx.strokeStyle = `${accent}90`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - measuredNameW / 2, 782);
  ctx.lineTo(cx + measuredNameW / 2, 782);
  ctx.stroke();

  // 5. Requirement line ("وذلك لإتمام متطلبات المشاركة في:")
  ctx.fillStyle = '#4A5752';
  ctx.font = '500 40px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(cert.certificateRequirementLine || 'وذلك لإتمام متطلبات المشاركة في:', cx, 855);

  // 6. Program Title (wrapped cleanly if long)
  ctx.fillStyle = primary;
  ctx.font = '700 58px "IBM Plex Sans Arabic", sans-serif';
  const progLines = wrapArabicLines(ctx, cert.programTitle, WIDTH - 600, 2);
  let yCursor = progLines.length > 1 ? 940 : 960;
  for (const line of progLines) {
    ctx.fillText(line, cx, yCursor);
    yCursor += 76;
  }

  // 7. Body text ("تقديراً للوقت والجهد المبذول...")
  const bodyStartY = progLines.length > 1 ? 1105 : 1075;
  ctx.fillStyle = '#2F3C37';
  ctx.font = '400 36px "IBM Plex Sans Arabic", sans-serif';
  const bodyLines = wrapArabicLines(ctx, cert.certificateBody, WIDTH - 660, 2);
  let bY = bodyStartY;
  for (const line of bodyLines) {
    ctx.fillText(line, cx, bY);
    bY += 54;
  }

  // 8. Closing wish
  if (cert.certificateClosing) {
    ctx.fillStyle = '#586761';
    ctx.font = '400 32px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(cert.certificateClosing, cx, bY + 26);
  }

  // Divider above metadata footer
  const footerLineY = 1285;
  ctx.strokeStyle = '#DCE2DB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, footerLineY);
  ctx.lineTo(WIDTH - 220, footerLineY);
  ctx.stroke();

  // 9. Footer Columns (RTL): Instructor | (Optional Director) | Date & Serial | QR code
  const footerCenterY = 1410;
  const directorText = (cert.directorName || '').trim();
  const hasDirector = directorText.length > 0;
  const instLabelText = (cert.instructorLabel || '').trim() || 'المحاضر';
  const dirLabelText = (cert.directorLabel || '').trim() || 'المديرة';

  ctx.textAlign = 'center';

  if (hasDirector) {
    // 4 evenly spaced columns across inner width (right to left)
    const instX = WIDTH - 420;
    const dirX = WIDTH - 940;
    const dateX = 940;
    const qrColX = 410;

    // Column 1 (Rightmost): Instructor
    ctx.fillStyle = '#62716B';
    ctx.font = '500 28px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(instLabelText, instX, footerCenterY - 50);
    ctx.fillStyle = '#18221F';
    let instFont = 38;
    ctx.font = `700 ${instFont}px "Amiri", Georgia, serif`;
    while (ctx.measureText(cert.instructorName).width > 390 && instFont > 26) {
      instFont -= 2;
      ctx.font = `700 ${instFont}px "Amiri", Georgia, serif`;
    }
    ctx.fillText(cert.instructorName, instX, footerCenterY + 12);
    ctx.strokeStyle = `${accent}90`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(instX - 165, footerCenterY + 54);
    ctx.lineTo(instX + 165, footerCenterY + 54);
    ctx.stroke();

    // Column 2: Director
    ctx.fillStyle = '#62716B';
    ctx.font = '500 28px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(dirLabelText, dirX, footerCenterY - 50);
    ctx.fillStyle = '#18221F';
    let dirFont = 38;
    ctx.font = `700 ${dirFont}px "Amiri", Georgia, serif`;
    while (ctx.measureText(directorText).width > 390 && dirFont > 26) {
      dirFont -= 2;
      ctx.font = `700 ${dirFont}px "Amiri", Georgia, serif`;
    }
    ctx.fillText(directorText, dirX, footerCenterY + 12);
    ctx.strokeStyle = `${accent}90`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dirX - 165, footerCenterY + 54);
    ctx.lineTo(dirX + 165, footerCenterY + 54);
    ctx.stroke();

    // Column 3: Issue Date & Serial Number
    ctx.fillStyle = '#62716B';
    ctx.font = '500 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('تاريخ الإصدار', dateX, footerCenterY - 62);
    ctx.fillStyle = '#18221F';
    ctx.font = '600 32px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(formatArabicDate(cert.issueDate), dateX, footerCenterY - 12);

    ctx.fillStyle = '#62716B';
    ctx.font = '500 24px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('رقم الشهادة', dateX, footerCenterY + 46);
    ctx.direction = 'ltr';
    ctx.fillStyle = primary;
    ctx.font = '600 29px "IBM Plex Mono", monospace';
    ctx.fillText(cert.certNumber, dateX, footerCenterY + 88);
    ctx.direction = 'rtl';

    // Column 4 (Leftmost): QR Code
    const verifyUrl = buildVerifyUrl(cert.certNumber);
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 720,
      margin: 1,
      color: { dark: '#18221F', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      const qrSize = 180;
      const qrX = qrColX - qrSize / 2;
      const qrY = footerCenterY - qrSize / 2 - 12;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2DB';
      ctx.lineWidth = 2;
      ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
      ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      ctx.restore();

      ctx.fillStyle = '#62716B';
      ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('امسح الرمز للتحقق من الشهادة', qrColX, qrY + qrSize + 36);
    }
  } else {
    // Original 3-column layout when directorName is empty
    const rightX = WIDTH - 480;
    ctx.fillStyle = '#62716B';
    ctx.font = '500 30px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(instLabelText, rightX, footerCenterY - 50);
    ctx.fillStyle = '#18221F';
    ctx.font = '700 42px "Amiri", Georgia, serif';
    ctx.fillText(cert.instructorName, rightX, footerCenterY + 12);
    ctx.strokeStyle = `${accent}90`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rightX - 180, footerCenterY + 56);
    ctx.lineTo(rightX + 180, footerCenterY + 56);
    ctx.stroke();

    // Center column: Issue Date & Serial Number
    ctx.fillStyle = '#62716B';
    ctx.font = '500 28px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('تاريخ الإصدار', cx, footerCenterY - 62);
    ctx.fillStyle = '#18221F';
    ctx.font = '600 34px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(formatArabicDate(cert.issueDate), cx, footerCenterY - 12);

    ctx.fillStyle = '#62716B';
    ctx.font = '500 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('رقم الشهادة', cx, footerCenterY + 46);
    ctx.direction = 'ltr';
    ctx.fillStyle = primary;
    ctx.font = '600 31px "IBM Plex Mono", monospace';
    ctx.fillText(cert.certNumber, cx, footerCenterY + 90);
    ctx.direction = 'rtl';

    // Left column: Real Scannable Verification QR Code
    const leftX = 430;
    const verifyUrl = buildVerifyUrl(cert.certNumber);
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 720,
      margin: 1,
      color: { dark: '#18221F', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      const qrSize = 185;
      const qrX = leftX - qrSize / 2;
      const qrY = footerCenterY - qrSize / 2 - 12;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2DB';
      ctx.lineWidth = 2;
      ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
      ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      ctx.restore();

      ctx.fillStyle = '#62716B';
      ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText('امسح الرمز للتحقق من الشهادة', leftX, qrY + qrSize + 36);
    }
  }

  // Lossless PNG preserves razor-sharp Arabic typography, hairline borders, and QR edges
  return canvas.toDataURL('image/png');
}

export async function generateCertificatePdfBlob(
  cert: CertificateRecord,
  logoDataUrl: string | null,
): Promise<Blob> {
  const imgData = await renderCertificateToDataUrl(cert, logoDataUrl);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  return pdf.output('blob');
}

export async function downloadCertificatePdf(
  cert: CertificateRecord,
  logoDataUrl: string | null,
): Promise<void> {
  const blob = await generateCertificatePdfBlob(cert, logoDataUrl);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = cert.participantName.replace(/[^\u0600-\u06FFa-zA-Z0-9_\- ]/g, '').trim() || 'مشارك';
  a.href = url;
  a.download = `شهادة_إتمام_${safeName}_${cert.certNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function printCertificate(
  cert: CertificateRecord,
  logoDataUrl: string | null,
): Promise<void> {
  const imgData = await renderCertificateToDataUrl(cert, logoDataUrl);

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
      throw new Error('تعذر تهيئة نافذة الطباعة.');
    }

    iframeDoc.open();
    iframeDoc.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /></head><body></body></html>');
    iframeDoc.close();

    iframeDoc.title = `شهادة_إتمام_${cert.certNumber}`;

    const styleEl = iframeDoc.createElement('style');
    styleEl.textContent = `
      @page {
        size: A4 landscape;
        margin: 0;
      }
      *, *::before, *::after {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      html, body {
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        background: #ffffff;
        overflow: hidden;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .sheet {
        width: 100vw;
        height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #ffffff;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      img {
        display: block;
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      @media print {
        html, body, .sheet {
          width: 100%;
          height: 100%;
        }
      }
    `;
    iframeDoc.head.appendChild(styleEl);

    const sheet = iframeDoc.createElement('div');
    sheet.className = 'sheet';

    const img = iframeDoc.createElement('img');
    img.alt = `شهادة إتمام ${cert.participantName}`;
    sheet.appendChild(img);
    iframeDoc.body.appendChild(sheet);

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('تعذر تحميل صورة الشهادة للطباعة.'));
      img.src = imgData;
    });

    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch {
        // Image is already loaded; continue to print.
      }
    }

    await new Promise<void>((resolve) => {
      iframeWindow.requestAnimationFrame(() => {
        setTimeout(resolve, 60);
      });
    });

    iframeWindow.addEventListener('afterprint', cleanup, { once: true });
    // Safety cleanup in case browser does not emit afterprint inside iframe
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 60000);

    iframeWindow.focus();
    iframeWindow.print();
  } catch (err) {
    cleanup();
    throw err;
  }
}
