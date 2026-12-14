// File Path: lib/emailHelper.ts
import crypto from "crypto";
import nodemailer from "nodemailer";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";

function getUnsubscribeSecret(): string {
  return (
    process.env.ADMIN_JWT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "axon-core-unsubscribe-key-2026"
  );
}

export function generateUnsubscribeToken(email: string): string {
  const clean = String(email || "").trim().toLowerCase();
  return crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(clean)
    .digest("hex")
    .slice(0, 32);
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!email || !token) return false;
  const expected = generateUnsubscribeToken(email);
  return expected === String(token).trim();
}

export function buildUnsubscribeUrl(email: string, baseUrl = "https://axoncore.ir"): string {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const token = generateUnsubscribeToken(cleanEmail);
  const root = baseUrl.replace(/\/+$/, "");
  return `${root}/unsubscribe?email=${encodeURIComponent(cleanEmail)}&token=${token}`;
}

export function appendUnsubscribeFooter(
  htmlContent: string,
  recipientEmail: string,
  storeName = "آکسون کور",
  baseUrl = "https://axoncore.ir"
): string {
  const unsubUrl = buildUnsubscribeUrl(recipientEmail, baseUrl);
  return `
<div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; line-height: 1.8; color: #0f172a;">
  ${htmlContent}
  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0 16px;" />
  <div style="font-size: 12px; color: #64748b; text-align: center;">
    این ایمیل از طرف <strong>${storeName}</strong> به نشانی
    <span dir="ltr">${recipientEmail}</span> ارسال شده است.<br />
    در صورت عدم تمایل به دریافت ایمیل‌های اطلاع‌رسانی، روی
    <a href="${unsubUrl}" style="color: #0284c7; font-weight: bold;">لغو اشتراک ایمیل (Unsubscribe)</a>
    کلیک کنید.
  </div>
</div>`;
}

export async function sendCompliantEmail(params: {
  to: string;
  subject: string;
  html: string;
  isTransactional?: boolean;
}) {
  const cleanTo = String(params.to || "").trim().toLowerCase();
  if (!cleanTo || !cleanTo.includes("@")) {
    return { success: false, message: "نشانی ایمیل معتبر نیست." };
  }

  const siteRow = await getMasterSiteInfoRow().catch(() => null);
  const layoutCfg = siteRow?.homepage_layout_config || {};
  const unsubscribedList: string[] = Array.isArray(layoutCfg.unsubscribed_emails)
    ? layoutCfg.unsubscribed_emails
    : [];

  if (!params.isTransactional && unsubscribedList.includes(cleanTo)) {
    return {
      success: false,
      skipped: true,
      message: "این نشانی ایمیل قبلاً اشتراک خود را لغو کرده است.",
    };
  }

  const storeName = String(siteRow?.site_name || "آکسون کور").trim();
  const baseUrl = String(
    layoutCfg?.system_settings?.canonicalBaseUrl || "https://axoncore.ir"
  ).trim();
  const unsubUrl = buildUnsubscribeUrl(cleanTo, baseUrl);
  const finalHtml = appendUnsubscribeFooter(params.html, cleanTo, storeName, baseUrl);

  const smtpHost = process.env.SMTP_HOST || "";
  const smtpUser = process.env.SMTP_USER || "";
  const smtpPass = process.env.SMTP_PASS || "";
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  if (!smtpHost || !smtpUser || !smtpPass) {
    return {
      success: true,
      simulated: true,
      unsubscribeUrl: unsubUrl,
      message: "قالب ایمیل همراه با لینک لغو اشتراک آماده شد (SMTP پیکربندی نشده است).",
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: `"${storeName}" <${smtpUser}>`,
    to: cleanTo,
    subject: params.subject,
    html: finalHtml,
    headers: {
      "List-Unsubscribe": `<${unsubUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });

  return { success: true, unsubscribeUrl: unsubUrl };
}
