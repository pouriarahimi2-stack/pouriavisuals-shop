// File Path: components/admin/AdminDialogHost.tsx
"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  registerAdminDialogListener,
  AdminDialogRequest,
  AdminToastItem,
} from "@/lib/adminDialog";
import { soundEngine } from "@/lib/soundEngine";

export default function AdminDialogHost() {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);
  const [queue, setQueue] = useState<AdminDialogRequest[]>([]);
  const [promptVal, setPromptVal] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeDialog = queue[0] || null;

  useEffect(() => {
    const unregister = registerAdminDialogListener({
      onToast: (item) => {
        setToasts((prev) => [...prev.slice(-4), item]);
        try {
          if (item.tone === "success") soundEngine.playSuccess();
          else soundEngine.playClick();
        } catch {}
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== item.id));
        }, 4500);
      },
      onDialog: (req) => {
        setQueue((prev) => [...prev, req]);
      },
    });
    return unregister;
  }, []);

  useEffect(() => {
    if (activeDialog?.kind === "prompt") {
      setPromptVal(activeDialog.defaultValue || "");
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [activeDialog]);

  const closeActive = useCallback(
    (result: any) => {
      if (!activeDialog) return;
      try {
        soundEngine.playClick();
      } catch {}
      activeDialog.resolve(result);
      setQueue((prev) => prev.slice(1));
    },
    [activeDialog]
  );

  useEffect(() => {
    if (!activeDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeActive(activeDialog.kind === "confirm" ? false : null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDialog, closeActive]);

  const toneStyle = (tone: AdminToastItem["tone"]) => {
    if (tone === "success") {
      return "bg-emerald-600/95 text-white border-emerald-400/50";
    }
    if (tone === "error") {
      return "bg-rose-600/95 text-white border-rose-400/50";
    }
    if (tone === "warning") {
      return "bg-amber-500/95 text-slate-950 border-amber-300/60";
    }
    return "bg-sky-600/95 text-white border-sky-400/50";
  };

  return (
    <>
      {toasts.length > 0 && (
        <div
          id="axon-admin-toast-stack"
          dir="rtl"
          className="fixed bottom-5 left-5 z-[10050] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none font-sans"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={
                "pointer-events-auto px-4 py-3 rounded-2xl border shadow-2xl text-xs font-black flex items-start justify-between gap-3 backdrop-blur-xl " +
                toneStyle(t.tone)
              }
            >
              <span className="leading-relaxed whitespace-pre-line">{t.message}</span>
              <button
                type="button"
                aria-label="بستن اعلان"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="shrink-0 opacity-80 hover:opacity-100 cursor-pointer text-xs font-black px-1"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {activeDialog && (
        <div
          id="axon-admin-dialog-modal"
          role="dialog"
          aria-modal="true"
          dir="rtl"
          className="fixed inset-0 z-[10060] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 font-sans select-text"
          onClick={() => closeActive(activeDialog.kind === "confirm" ? false : null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-2xl p-6 space-y-5 text-[var(--text-primary)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[var(--accent-blue)]/15 border border-[var(--accent-blue)]/30 flex items-center justify-center text-lg shrink-0">
                {activeDialog.kind === "confirm" ? "🛡️" : "✏️"}
              </div>
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  {activeDialog.kind === "confirm"
                    ? "تأیید عملیات مدیریتی"
                    : "ورود اطلاعات"}
                </h2>
                <p className="text-xs font-bold leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                  {activeDialog.message}
                </p>
              </div>
            </div>

            {activeDialog.kind === "prompt" && (
              <input
                ref={inputRef}
                type="text"
                value={promptVal}
                onChange={(e) => setPromptVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    closeActive(promptVal);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] focus:border-[var(--accent-blue)] outline-none text-xs font-bold text-[var(--text-primary)]"
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--card-border)]">
              <button
                type="button"
                data-admin-dialog-cancel="true"
                onClick={() => closeActive(activeDialog.kind === "confirm" ? false : null)}
                className="px-4 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-xs font-black text-[var(--text-secondary)] cursor-pointer transition"
              >
                انصراف
              </button>
              <button
                type="button"
                data-admin-dialog-confirm="true"
                onClick={() =>
                  closeActive(activeDialog.kind === "confirm" ? true : promptVal)
                }
                className="px-5 py-2 rounded-xl bg-[var(--accent-blue)] hover:opacity-90 text-white text-xs font-black shadow-lg cursor-pointer transition"
              >
                {activeDialog.kind === "confirm" ? "تأیید و ادامه" : "ثبت"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
