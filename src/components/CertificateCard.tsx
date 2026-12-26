import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Award } from 'lucide-react';
import type { CertificateRecord } from '../types';
import {
  buildVerifyUrl,
  DEFAULT_PLATFORM_EMBLEM,
  formatArabicDate,
} from '../lib/constants';

interface CertificateCardProps {
  certificate: CertificateRecord;
  logoDataUrl?: string | null;
  className?: string;
}

export const CertificateCard: React.FC<CertificateCardProps> = ({
  certificate,
  logoDataUrl,
  className = '',
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [imgFailed, setImgFailed] = useState(false);

  const primary = certificate.primaryColor || '#0F4C45';
  const accent = certificate.accentColor || '#A67C2E';
  const activeLogo = logoDataUrl || DEFAULT_PLATFORM_EMBLEM;

  useEffect(() => {
    setImgFailed(false);
  }, [activeLogo]);

  useEffect(() => {
    let cancelled = false;
    const verifyUrl = buildVerifyUrl(certificate.certNumber);
    QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#18221F', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [certificate.certNumber]);

  const isEmerald = certificate.templateId === 'emerald';
  const isRoyal = certificate.templateId === 'royal';
  const isClassic = certificate.templateId === 'classic';
  const isModern = certificate.templateId === 'modern';

  return (
    <div
      dir="rtl"
      className={`print-only-certificate relative w-full aspect-[297/210] overflow-hidden select-text bg-white border border-[#DCE2DB] rounded-lg shadow-sm ${className}`}
      style={{
        backgroundColor: isEmerald ? primary : '#FFFFFF',
      }}
    >
      {/* Template Frames */}
      {isEmerald && (
        <>
          <div className="absolute inset-[3.4%] bg-[#FCFBF8]" />
          <div
            className="absolute inset-[4.6%]"
            style={{ border: `2.5px solid ${accent}` }}
          />
          <div
            className="absolute inset-[5.6%]"
            style={{ border: `1px solid ${accent}88` }}
          />
          <CornerDecor color={accent} position="top-right" offset="6.2%" />
          <CornerDecor color={accent} position="top-left" offset="6.2%" />
          <CornerDecor color={accent} position="bottom-right" offset="6.2%" />
          <CornerDecor color={accent} position="bottom-left" offset="6.2%" />
        </>
      )}

      {isRoyal && (
        <>
          <div className="absolute inset-[2.6%] bg-[#FCFCFA]" />
          <div
            className="absolute inset-[2.4%]"
            style={{ border: `6px solid ${primary}` }}
          />
          <div
            className="absolute inset-[4.0%]"
            style={{ border: `2px solid ${accent}` }}
          />
          <div
            className="absolute inset-[4.8%]"
            style={{ border: `1px solid ${primary}40` }}
          />
          <CornerDecor color={accent} position="top-right" offset="5.4%" />
          <CornerDecor color={accent} position="top-left" offset="5.4%" />
          <CornerDecor color={accent} position="bottom-right" offset="5.4%" />
          <CornerDecor color={accent} position="bottom-left" offset="5.4%" />
        </>
      )}

      {isClassic && (
        <>
          <div
            className="absolute inset-[3.8%]"
            style={{ border: `3px solid ${primary}` }}
          />
          <div
            className="absolute inset-[4.7%]"
            style={{ border: `1.5px solid ${accent}` }}
          />
          <div
            className="absolute top-[3.6%] left-1/2 -translate-x-1/2 w-[20%] h-[5px]"
            style={{ backgroundColor: primary }}
          />
          <div
            className="absolute bottom-[3.6%] left-1/2 -translate-x-1/2 w-[20%] h-[5px]"
            style={{ backgroundColor: primary }}
          />
        </>
      )}

      {isModern && (
        <>
          <div
            className="absolute top-0 inset-x-0 h-[2.5%]"
            style={{ backgroundColor: primary }}
          />
          <div
            className="absolute top-[2.5%] inset-x-0 h-[0.6%]"
            style={{ backgroundColor: accent }}
          />
          <div
            className="absolute top-[7%] bottom-[7%] right-[5%] w-px"
            style={{ backgroundColor: `${primary}28` }}
          />
          <div
            className="absolute top-[7%] bottom-[7%] left-[5%] w-px"
            style={{ backgroundColor: `${primary}28` }}
          />
          <div
            className="absolute bottom-[4.2%] inset-x-[5%] h-[2px]"
            style={{ backgroundColor: primary }}
          />
        </>
      )}

      {/* Certificate Typography Content */}
      <div className="absolute inset-0 flex flex-col items-center justify-between px-[8%] py-[6.5%] text-center">
        {/* Top Emblem / Uploaded Logo + Title */}
        <div className="flex flex-col items-center w-full">
          <div className="h-[clamp(2rem,5.2vw,4.5rem)] flex items-center justify-center mb-[1%]">
            {!imgFailed ? (
              <img
                src={activeLogo}
                alt="شعار الجهة أو المنصة"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="max-h-full max-w-[clamp(4rem,10vw,8.5rem)] object-contain"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center border"
                style={{ borderColor: accent, color: primary }}
              >
                <Award className="w-6 h-6" />
              </div>
            )}
          </div>

          <h2
            className="font-bold leading-tight"
            style={{
              fontFamily: 'var(--font-display)',
              color: primary,
              fontSize: 'clamp(1.25rem, 3.6vw, 3.25rem)',
            }}
          >
            {certificate.certificateTitle || 'شهادة إتمام'}
          </h2>

          {/* Diamond hairline divider */}
          <div className="flex items-center justify-center gap-2 w-[38%] mt-[1%]">
            <span className="h-px flex-1" style={{ backgroundColor: `${accent}80` }} />
            <span
              className="w-1.5 h-1.5 rotate-45 shrink-0"
              style={{ backgroundColor: accent }}
            />
            <span className="h-px flex-1" style={{ backgroundColor: `${accent}80` }} />
          </div>
        </div>

        {/* Center Recipient & Program Content */}
        <div className="flex flex-col items-center justify-center w-full max-w-[88%] my-auto">
          <p
            className="text-[#4A5752] font-medium mb-[0.8%]"
            style={{ fontSize: 'clamp(0.58rem, 1.35vw, 1.125rem)' }}
          >
            {certificate.certificateGrantLine || 'تُمنح هذه الشهادة إلى:'}
          </p>

          <p
            className="font-bold text-[#141E1B] leading-snug px-4 pb-[0.8%] border-b"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1rem, 3vw, 2.75rem)',
              borderColor: `${accent}90`,
            }}
          >
            {certificate.participantName}
          </p>

          <p
            className="text-[#4A5752] font-medium mt-[1.8%] mb-[0.5%]"
            style={{ fontSize: 'clamp(0.55rem, 1.25vw, 1.05rem)' }}
          >
            {certificate.certificateRequirementLine || 'وذلك لإتمام متطلبات المشاركة في:'}
          </p>

          <p
            className="font-bold leading-snug max-w-[92%]"
            style={{
              color: primary,
              fontSize: 'clamp(0.72rem, 1.9vw, 1.65rem)',
            }}
          >
            {certificate.programTitle}
          </p>

          <p
            className="text-[#2F3C37] leading-relaxed mt-[1.5%] max-w-[84%]"
            style={{ fontSize: 'clamp(0.5rem, 1.12vw, 0.96rem)' }}
          >
            {certificate.certificateBody}
          </p>

          {certificate.certificateClosing && (
            <p
              className="text-[#586761] mt-[0.6%]"
              style={{ fontSize: 'clamp(0.48rem, 1.0vw, 0.88rem)' }}
            >
              {certificate.certificateClosing}
            </p>
          )}
        </div>

        {/* Bottom Metadata Footer: Instructor | (Optional Director) | Date & Serial | QR */}
        <div
          className={`w-full pt-[2%] border-t border-[#DCE2DB] grid items-center gap-2 ${
            certificate.directorName?.trim() ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {/* Right: Instructor */}
          <div className="flex flex-col items-center">
            <span
              className="text-[#62716B] font-medium"
              style={{ fontSize: 'clamp(0.42rem, 0.85vw, 0.75rem)' }}
            >
              {certificate.instructorLabel?.trim() || 'المحاضر'}
            </span>
            <span
              className="font-bold text-[#18221F] mt-[2%] pb-[2%] px-2.5 border-b text-center leading-tight"
              style={{
                fontFamily: 'var(--font-display)',
                borderColor: `${accent}88`,
                fontSize: certificate.directorName?.trim()
                  ? 'clamp(0.52rem, 1.18vw, 1.02rem)'
                  : 'clamp(0.6rem, 1.35vw, 1.18rem)',
              }}
            >
              {certificate.instructorName}
            </span>
          </div>

          {/* Optional Director */}
          {certificate.directorName?.trim() && (
            <div className="flex flex-col items-center">
              <span
                className="text-[#62716B] font-medium"
                style={{ fontSize: 'clamp(0.42rem, 0.85vw, 0.75rem)' }}
              >
                {certificate.directorLabel?.trim() || 'المديرة'}
              </span>
              <span
                className="font-bold text-[#18221F] mt-[2%] pb-[2%] px-2.5 border-b text-center leading-tight"
                style={{
                  fontFamily: 'var(--font-display)',
                  borderColor: `${accent}88`,
                  fontSize: 'clamp(0.52rem, 1.18vw, 1.02rem)',
                }}
              >
                {certificate.directorName.trim()}
              </span>
            </div>
          )}

          {/* Center: Issue Date & Serial Number */}
          <div className="flex flex-col items-center gap-0.5">
            <span
              className="text-[#62716B]"
              style={{ fontSize: 'clamp(0.42rem, 0.85vw, 0.72rem)' }}
            >
              تاريخ الإصدار
            </span>
            <span
              className="font-semibold text-[#18221F] tabular-nums"
              style={{ fontSize: 'clamp(0.5rem, 1.05vw, 0.9rem)' }}
            >
              {formatArabicDate(certificate.issueDate)}
            </span>
            <span
              className="text-[#62716B] mt-[3%]"
              style={{ fontSize: 'clamp(0.4rem, 0.78vw, 0.68rem)' }}
            >
              رقم الشهادة
            </span>
            <span
              dir="ltr"
              className="font-mono font-semibold tabular-nums"
              style={{
                color: primary,
                fontSize: 'clamp(0.48rem, 0.95vw, 0.82rem)',
              }}
            >
              {certificate.certNumber}
            </span>
          </div>

          {/* Left: Verification QR Code */}
          <div className="flex flex-col items-center">
            {qrUrl ? (
              <div className="p-[2px] bg-white border border-[#DCE2DB] rounded-sm">
                <img
                  src={qrUrl}
                  alt={`رمز التحقق للشهادة ${certificate.certNumber}`}
                  className="w-[clamp(2rem,5.4vw,4.7rem)] h-[clamp(2rem,5.4vw,4.7rem)] object-contain"
                />
              </div>
            ) : (
              <div className="w-[clamp(2rem,5.4vw,4.7rem)] h-[clamp(2rem,5.4vw,4.7rem)] border border-[#DCE2DB] bg-[#F7F8F6]" />
            )}
            <span
              className="text-[#62716B] mt-[2%]"
              style={{ fontSize: 'clamp(0.38rem, 0.72vw, 0.62rem)' }}
            >
              امسح للتحقق
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const CornerDecor: React.FC<{
  color: string;
  position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  offset: string;
}> = ({ color, position, offset }) => {
  const posStyle: React.CSSProperties = {};
  if (position.includes('top')) posStyle.top = offset;
  if (position.includes('bottom')) posStyle.bottom = offset;
  if (position.includes('right')) posStyle.right = offset;
  if (position.includes('left')) posStyle.left = offset;

  const rotate =
    position === 'top-right'
      ? '0deg'
      : position === 'top-left'
        ? '-90deg'
        : position === 'bottom-left'
          ? '180deg'
          : '90deg';

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="absolute w-[3.2%] h-[4.5%] pointer-events-none"
      style={{
        ...posStyle,
        transform: `rotate(${rotate})`,
      }}
    >
      <path d="M38 2 H2 V38" fill="none" stroke={color} strokeWidth="2.5" />
      <path d="M30 8 H8 V30" fill="none" stroke={color} strokeWidth="1.2" opacity="0.7" />
      <polygon points="15,15 20,10 25,15 20,20" fill={color} />
    </svg>
  );
};
