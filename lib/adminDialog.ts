// File Path: lib/adminDialog.ts
"use client";

export type AdminToastTone = "success" | "error" | "warning" | "info";

export interface AdminToastItem {
  id: string;
  message: string;
  tone: AdminToastTone;
}

export interface AdminDialogRequest {
  id: string;
  kind: "confirm" | "prompt";
  message: string;
  defaultValue?: string;
  resolve: (value: any) => void;
}

interface AdminDialogListener {
  onToast: (item: AdminToastItem) => void;
  onDialog: (req: AdminDialogRequest) => void;
}

let activeListener: AdminDialogListener | null = null;

export function registerAdminDialogListener(listener: AdminDialogListener | null): () => void {
  activeListener = listener;
  return () => {
    if (activeListener === listener) activeListener = null;
  };
}

function inferTone(msg: string): AdminToastTone {
  const s = msg.trim();
  if (s.includes("✓") || s.includes("موفقیت") || s.includes("انجام شد") || s.includes("ارسال شد")) {
    return "success";
  }
  if (
    s.includes("خطا") ||
    s.includes("نامعتبر") ||
    s.includes("عدم موفقیت") ||
    s.includes("غیرمجاز")
  ) {
    return "error";
  }
  if (s.includes("لطفاً") || s.includes("باید") || s.includes("هیچ")) {
    return "warning";
  }
  return "info";
}

export function adminAlert(message: unknown, tone?: AdminToastTone): void {
  const text = String(message ?? "").trim() || "عملیات بررسی شد.";
  if (activeListener) {
    activeListener.onToast({
      id: "toast_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      message: text,
      tone: tone || inferTone(text),
    });
    return;
  }
  if (typeof window !== "undefined") {
    console.info("[AdminToast]", text);
  }
}

export function adminConfirm(message: unknown): Promise<boolean> {
  const text = String(message ?? "").trim() || "آیا از انجام این عملیات اطمینان دارید؟";
  if (activeListener) {
    return new Promise<boolean>((resolve) => {
      activeListener!.onDialog({
        id: "dlg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        kind: "confirm",
        message: text,
        resolve: (val: boolean) => resolve(Boolean(val)),
      });
    });
  }
  return Promise.resolve(false);
}

export function adminPrompt(message: unknown, defaultValue = ""): Promise<string | null> {
  const text = String(message ?? "").trim() || "مقدار مورد نظر را وارد کنید:";
  if (activeListener) {
    return new Promise<string | null>((resolve) => {
      activeListener!.onDialog({
        id: "prm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        kind: "prompt",
        message: text,
        defaultValue: String(defaultValue ?? ""),
        resolve: (val: string | null) => resolve(val === null ? null : String(val)),
      });
    });
  }
  return Promise.resolve(null);
}
