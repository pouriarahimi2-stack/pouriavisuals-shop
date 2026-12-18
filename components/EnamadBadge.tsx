// File Path: components/EnamadBadge.tsx
"use client";
import React, { useState } from "react";

interface EnamadBadgeProps {
  code?: string;
  link?: string;
  className?: string;
}

const DEFAULT_ENAMAD_ID = "7434404";
const DEFAULT_ENAMAD_CODE = "RqxtofLwJnKsvqQACWz1mvYVVKykOrtD";
const USE_LOCAL_OFFICIAL_LOGO = false;

function resolveEnamadParams(codeProp?: string, linkProp?: string) {
  let resolvedId = DEFAULT_ENAMAD_ID;
  let resolvedCode = DEFAULT_ENAMAD_CODE;

  const cleanLink = String(linkProp || "").trim();
  if (cleanLink.startsWith("https://trustseal.enamad.ir/")) {
    try {
      const parsed = new URL(cleanLink);
      const urlId = (parsed.searchParams.get("id") || "").trim();
      const urlCode = (parsed.searchParams.get("Code") || parsed.searchParams.get("code") || "").trim();
      if (/^\d{3,12}$/.test(urlId)) resolvedId = urlId;
      if (/^[A-Za-z0-9_-]{8,80}$/.test(urlCode)) resolvedCode = urlCode;
    } catch {}
  }

  const cleanProp = String(codeProp || "").trim();
  if (cleanProp) {
    if (/^\d{3,12}$/.test(cleanProp) && !cleanLink) {
      resolvedId = cleanProp;
    } else if (/^[A-Za-z0-9_-]{12,80}$/.test(cleanProp) && !cleanLink) {
      resolvedCode = cleanProp;
    }
  }

  const href =
    "https://trustseal.enamad.ir/?id=" +
    encodeURIComponent(resolvedId) +
    "&Code=" +
    encodeURIComponent(resolvedCode);
  const directOfficialLogo =
    "https://trustseal.enamad.ir/logo.aspx?id=" +
    encodeURIComponent(resolvedId) +
    "&Code=" +
    encodeURIComponent(resolvedCode);
  const logoSrc = USE_LOCAL_OFFICIAL_LOGO
    ? "/images/enamad-logo.png"
    : directOfficialLogo;

  return { resolvedCode, href, logoSrc };
}

export default function EnamadBadge({ code, link, className = "" }: EnamadBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { resolvedCode, href, logoSrc } = resolveEnamadParams(code, link);

  return (
    <div className={"inline-flex items-center justify-center " + className}>
      <a
        referrerPolicy="origin"
        target="_blank"
        rel="noopener noreferrer"
        href={href}
        aria-label="استعلام نماد اعتماد الکترونیکی آکسون کور"
        className="inline-flex items-center justify-center"
      >
        {!imgFailed ? (
          <img
            referrerPolicy="origin"
            src={logoSrc}
            alt="نماد اعتماد الکترونیکی آکسون کور"
            loading="eager"
            decoding="async"
            width={88}
            height={88}
            className="object-contain"
            style={{ cursor: "pointer" }}
            onError={() => setImgFailed(true)}
            {...({ code: resolvedCode } as any)}
          />
        ) : (
          <span className="inline-flex flex-col items-center justify-center px-3 py-2 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-[10px] font-black text-sky-500 leading-tight text-center">
            <span className="text-base">🛡️</span>
            <span>نماد اعتماد</span>
            <span className="text-[9px] opacity-80">استعلام رسمی ↗</span>
          </span>
        )}
      </a>
    </div>
  );
}
