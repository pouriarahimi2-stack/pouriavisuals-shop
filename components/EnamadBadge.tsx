// File Path: components/EnamadBadge.tsx
"use client";
import React, { useState } from "react";

interface EnamadBadgeProps {
  code?: string;
  link?: string;
  className?: string;
}

const ENAMAD_CODE = "RqxtofLwJnKsvqQACWz1mvYVVKykOrtD";
const ENAMAD_HREF =
  "https://trustseal.enamad.ir/?id=7434404&Code=RqxtofLwJnKsvqQACWz1mvYVVKykOrtD";
const ENAMAD_LOGO =
  "https://trustseal.enamad.ir/logo.aspx?id=7434404&Code=RqxtofLwJnKsvqQACWz1mvYVVKykOrtD";

export default function EnamadBadge({ className = "" }: EnamadBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={"inline-flex items-center justify-center " + className}>
      <a
        referrerPolicy="origin"
        target="_blank"
        rel="noopener noreferrer"
        href={ENAMAD_HREF}
        aria-label="استعلام نماد اعتماد الکترونیکی آکسون کور"
        className="inline-flex items-center justify-center"
      >
        {!imgFailed ? (
          <img
            referrerPolicy="origin"
            src={ENAMAD_LOGO}
            alt="نماد اعتماد الکترونیکی آکسون کور"
            loading="eager"
            decoding="async"
            width={88}
            height={88}
            style={{ cursor: "pointer" }}
            onError={() => setImgFailed(true)}
            {...({ code: ENAMAD_CODE } as any)}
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
