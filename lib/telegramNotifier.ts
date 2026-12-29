// File Path: lib/telegramNotifier.ts
import crypto from "crypto";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { getAllAdminUsers, StoredAdminUser } from "@/lib/adminUsersStorage";

export interface TelegramAdminRecipientPref {
  chatId: string;
  enabled: boolean;
  notifyOrders: boolean;
  notifyLiveChat: boolean;
}

export interface TelegramCustomRecipient {
  id: string;
  label: string;
  chatId: string;
  enabled: boolean;
  notifyOrders: boolean;
  notifyLiveChat: boolean;
}

export interface TelegramNotificationsStoredConfig {
  enabled: boolean;
  botTokenEnc?: string;
  notifyOnNewOrder: boolean;
  notifyOnPaymentVerified?: boolean;
  notifyOnChatStart: boolean;
  notifyOnChatMessage: boolean;
  adminRecipients: Record<string, TelegramAdminRecipientPref>;
  customRecipients: TelegramCustomRecipient[];
  updatedAt?: string;
}

export interface TelegramNotificationsPublicConfig {
  enabled: boolean;
  hasBotToken: boolean;
  botTokenMasked: string;
  notifyOnNewOrder: boolean;
  notifyOnPaymentVerified?: boolean;
  notifyOnChatStart: boolean;
  notifyOnChatMessage: boolean;
  adminRecipients: Record<string, TelegramAdminRecipientPref>;
  customRecipients: TelegramCustomRecipient[];
  updatedAt?: string;
}

export interface DiscoveredTelegramChat {
  chatId: string;
  title: string;
  username: string;
  type: string;
}

export interface NewOrderTelegramPayload {
  orderId?: string | number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  province?: string;
  city?: string;
  shippingMethod?: string;
  finalAmount: number;
  walletUsedAmount?: number;
  isPaidFullyByWallet?: boolean;
  couponCode?: string | null;
  items: Array<{ title: string; quantity: number; price?: number }>;
  storeDomain?: string;
}

export interface LiveChatTelegramPayload {
  eventType: "new_session" | "customer_message";
  sessionId: string;
  customerName: string;
  customerPhone: string;
  messageText: string;
  linkUrl?: string;
  hasAttachment?: boolean;
  attachmentName?: string;
  platform?: string;
  createdAt?: string;
}

const DEFAULT_CONFIG: TelegramNotificationsStoredConfig = {
  enabled: false,
  botTokenEnc: "",
  notifyOnNewOrder: true,
  notifyOnPaymentVerified: true,
  notifyOnChatStart: true,
  notifyOnChatMessage: true,
  adminRecipients: {},
  customRecipients: [],
};

function getEncryptionKey(): Buffer {
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "axon_core_tg_secret_fallback_2026";
  return crypto.createHash("sha256").update(String(secret).trim()).digest();
}

export function encryptBotToken(plainToken: string): string {
  const clean = String(plainToken || "").trim();
  if (!clean) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptBotToken(stored?: string): string {
  const raw = String(stored || "").trim();
  if (!raw) return "";
  if (!raw.startsWith("enc:v1:")) {
    return raw;
  }
  try {
    const parts = raw.split(":");
    if (parts.length !== 5) return "";
    const iv = Buffer.from(parts[2], "hex");
    const tag = Buffer.from(parts[3], "hex");
    const data = Buffer.from(parts[4], "hex");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8").trim();
  } catch {
    return "";
  }
}

export function maskTelegramBotToken(token: string): string {
  const clean = String(token || "").trim();
  if (!clean) return "";
  const colonIdx = clean.indexOf(":");
  if (colonIdx > 0 && clean.length > colonIdx + 8) {
    const prefix = clean.slice(0, colonIdx + 4);
    const suffix = clean.slice(-4);
    return `${prefix}••••••••${suffix}`;
  }
  if (clean.length <= 8) return "••••••••";
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

export function isValidTelegramChatId(chatId: string): boolean {
  return /^-?\d{5,20}$/.test(String(chatId || "").trim());
}

export function isValidTelegramBotToken(token: string): boolean {
  return /^\d{5,16}:[A-Za-z0-9_-]{20,100}$/.test(String(token || "").trim());
}

export function escapeTelegramHtml(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeStoredConfig(raw: any): TelegramNotificationsStoredConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CONFIG, adminRecipients: {}, customRecipients: [] };
  }

  const adminRecipients: Record<string, TelegramAdminRecipientPref> = {};
  if (raw.adminRecipients && typeof raw.adminRecipients === "object") {
    for (const [k, v] of Object.entries(raw.adminRecipients)) {
      if (!v || typeof v !== "object") continue;
      const item = v as any;
      const cleanKey = String(k || "").trim();
      if (!cleanKey) continue;
      adminRecipients[cleanKey] = {
        chatId: String(item.chatId || "").trim(),
        enabled: Boolean(item.enabled),
        notifyOrders: Boolean(item.notifyOrders),
        notifyLiveChat: Boolean(item.notifyLiveChat),
      };
    }
  }

  const customRecipients: TelegramCustomRecipient[] = Array.isArray(raw.customRecipients)
    ? raw.customRecipients
        .filter((r: any) => r && typeof r === "object")
        .slice(0, 50)
        .map((r: any, idx: number) => ({
          id: String(r.id || `custom_${idx + 1}`).trim(),
          label: String(r.label || "گیرنده دلخواه").trim().slice(0, 60),
          chatId: String(r.chatId || "").trim(),
          enabled: Boolean(r.enabled),
          notifyOrders: Boolean(r.notifyOrders),
          notifyLiveChat: Boolean(r.notifyLiveChat),
        }))
    : [];

  return {
    enabled: Boolean(raw.enabled),
    botTokenEnc: String(raw.botTokenEnc || ""),
    notifyOnNewOrder: raw.notifyOnNewOrder !== false,
    notifyOnPaymentVerified: raw.notifyOnPaymentVerified !== false,
    notifyOnChatStart: raw.notifyOnChatStart !== false,
    notifyOnChatMessage: raw.notifyOnChatMessage !== false,
    adminRecipients,
    customRecipients,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

export function toPublicTelegramConfig(
  stored: TelegramNotificationsStoredConfig
): TelegramNotificationsPublicConfig {
  const plainToken = decryptBotToken(stored.botTokenEnc);
  return {
    enabled: stored.enabled,
    hasBotToken: Boolean(plainToken),
    botTokenMasked: plainToken ? maskTelegramBotToken(plainToken) : "",
    notifyOnNewOrder: stored.notifyOnNewOrder,
    notifyOnPaymentVerified: stored.notifyOnPaymentVerified !== false,
    notifyOnChatStart: stored.notifyOnChatStart,
    notifyOnChatMessage: stored.notifyOnChatMessage,
    adminRecipients: stored.adminRecipients,
    customRecipients: stored.customRecipients,
    updatedAt: stored.updatedAt,
  };
}

export async function getTelegramNotificationsConfig(): Promise<TelegramNotificationsStoredConfig> {
  const siteRow = await getMasterSiteInfoRow();
  const layoutCfg = siteRow?.homepage_layout_config || {};
  return normalizeStoredConfig(layoutCfg.telegram_notifications_config);
}

export async function saveTelegramNotificationsConfig(
  nextConfig: TelegramNotificationsStoredConfig
): Promise<TelegramNotificationsStoredConfig> {
  const siteRow = await getMasterSiteInfoRow();
  const layoutCfg = siteRow?.homepage_layout_config || {};
  const normalized: TelegramNotificationsStoredConfig = {
    ...normalizeStoredConfig(nextConfig),
    updatedAt: new Date().toISOString(),
  };

  await saveMasterSiteInfoRow(
    siteRow,
    {
      ...layoutCfg,
      telegram_notifications_config: normalized,
    },
    {}
  );

  return normalized;
}

export async function fetchRecentTelegramChats(
  botToken: string
): Promise<{ ok: boolean; chats: DiscoveredTelegramChat[]; error?: string }> {
  const cleanToken = String(botToken || "").trim();
  if (!isValidTelegramBotToken(cleanToken)) {
    return { ok: false, chats: [], error: "ابتدا Bot Token معتبر وارد کنید." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(cleanToken)}/getUpdates?limit=30`,
      { method: "GET", signal: controller.signal }
    );
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json?.ok) {
      const desc = String(json?.description || `HTTP ${res.status}`);
      return {
        ok: false,
        chats: [],
        error: /webhook/i.test(desc)
          ? "روی این ربات Webhook فعال است؛ Chat ID را دستی وارد کنید."
          : desc,
      };
    }

    const map = new Map<string, DiscoveredTelegramChat>();
    const updates = Array.isArray(json.result) ? json.result : [];
    for (const upd of updates) {
      const chat =
        upd?.message?.chat ||
        upd?.edited_message?.chat ||
        upd?.my_chat_member?.chat ||
        upd?.channel_post?.chat ||
        upd?.callback_query?.message?.chat;
      if (!chat || chat.id === undefined || chat.id === null) continue;
      const cid = String(chat.id);
      const nameParts = [chat.first_name, chat.last_name].filter(Boolean).join(" ").trim();
      const title = String(chat.title || nameParts || chat.username || "کاربر تلگرام").trim();
      map.set(cid, {
        chatId: cid,
        title,
        username: chat.username ? `@${chat.username}` : "",
        type: String(chat.type || "private"),
      });
    }

    return { ok: true, chats: Array.from(map.values()).reverse() };
  } catch (err: any) {
    return {
      ok: false,
      chats: [],
      error:
        err?.name === "AbortError"
          ? "پاسخ از سرور تلگرام بیش از حد طول کشید (Timeout)."
          : err?.message || "خطای ارتباط با سرور تلگرام.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendTelegramHtmlMessage(
  botToken: string,
  chatId: string,
  htmlText: string
): Promise<{ ok: boolean; error?: string; description?: string }> {
  const cleanToken = String(botToken || "").trim();
  const cleanChatId = String(chatId || "").trim();

  if (!isValidTelegramBotToken(cleanToken)) {
    return { ok: false, error: "فرمت Bot Token معتبر نیست." };
  }
  if (!isValidTelegramChatId(cleanChatId)) {
    return { ok: false, error: "فرمت Chat ID عددی معتبر نیست." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(cleanToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cleanChatId,
          text: htmlText,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      }
    );

    const json = (await res.json().catch(() => null)) as any;
    if (res.ok && json?.ok) {
      return { ok: true };
    }

    const desc = String(json?.description || `HTTP ${res.status}`);
    let friendly = desc;
    if (/unauthorized/i.test(desc)) {
      friendly = "Bot Token نامعتبر است یا ربات غیرفعال شده است.";
    } else if (/chat not found/i.test(desc)) {
      friendly = "چت یافت نشد؛ گیرنده باید ابتدا ربات را در تلگرام Start کند (یا ربات عضو گروه باشد).";
    } else if (/blocked by the user/i.test(desc)) {
      friendly = "گیرنده ربات را در تلگرام بلاک کرده است.";
    }

    return { ok: false, error: friendly, description: desc };
  } catch (err: any) {
    const isAbort = err?.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? "پاسخ از سرور تلگرام بیش از حد طول کشید (Timeout)."
        : err?.message || "خطای شبکه در ارتباط با سرور تلگرام.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function resolveRecipientChatIdsForEvent(
  config: TelegramNotificationsStoredConfig,
  liveAdmins: StoredAdminUser[],
  eventType: "order" | "live_chat"
): string[] {
  if (!config.enabled) return [];

  const targetIds = new Set<string>();

  for (const admin of liveAdmins) {
    const pref =
      config.adminRecipients[admin.id] ||
      config.adminRecipients[String(admin.username || "").toLowerCase()];
    if (!pref || !pref.enabled) continue;
    const allowedForEvent =
      eventType === "order" ? pref.notifyOrders : pref.notifyLiveChat;
    if (allowedForEvent && isValidTelegramChatId(pref.chatId)) {
      targetIds.add(pref.chatId.trim());
    }
  }

  for (const rec of config.customRecipients || []) {
    if (!rec.enabled) continue;
    const allowedForEvent =
      eventType === "order" ? rec.notifyOrders : rec.notifyLiveChat;
    if (allowedForEvent && isValidTelegramChatId(rec.chatId)) {
      targetIds.add(rec.chatId.trim());
    }
  }

  return Array.from(targetIds);
}

async function dispatchTelegramToTargets(
  eventType: "order" | "live_chat",
  htmlMessage: string,
  subEventFlag?: "new_order" | "payment_verified" | "chat_start" | "chat_message"
): Promise<{ sent: number; failed: number }> {
  try {
    const config = await getTelegramNotificationsConfig();
    if (!config.enabled) return { sent: 0, failed: 0 };

    if (subEventFlag === "new_order" && !config.notifyOnNewOrder) {
      return { sent: 0, failed: 0 };
    }
    if (subEventFlag === "payment_verified" && config.notifyOnPaymentVerified === false) {
      return { sent: 0, failed: 0 };
    }
    if (subEventFlag === "chat_start" && !config.notifyOnChatStart) {
      return { sent: 0, failed: 0 };
    }
    if (subEventFlag === "chat_message" && !config.notifyOnChatMessage) {
      return { sent: 0, failed: 0 };
    }

    const botToken = decryptBotToken(config.botTokenEnc);
    if (!isValidTelegramBotToken(botToken)) {
      return { sent: 0, failed: 0 };
    }

    const liveAdmins = await getAllAdminUsers().catch(() => []);
    const chatIds = resolveRecipientChatIdsForEvent(config, liveAdmins, eventType);
    if (chatIds.length === 0) return { sent: 0, failed: 0 };

    const settled = await Promise.allSettled(
      chatIds.map((cid) => sendTelegramHtmlMessage(botToken, cid, htmlMessage))
    );

    let sent = 0;
    let failed = 0;
    for (const s of settled) {
      if (s.status === "fulfilled" && s.value.ok) sent++;
      else failed++;
    }
    return { sent, failed };
  } catch (err) {
    console.warn("[telegramNotifier] dispatch skipped:", err);
    return { sent: 0, failed: 0 };
  }
}

function formatIranTime(iso?: string): string {
  try {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleString("fa-IR", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return new Date().toISOString();
  }
}

export async function notifyNewOrderTelegram(
  payload: NewOrderTelegramPayload
): Promise<{ sent: number; failed: number }> {
  const shippingMap: Record<string, string> = {
    post: "پست پیشتاز",
    tipax: "تیپاکس",
    courier: "پیک ویژه",
    in_person: "تحویل حضوری",
  };
  const shippingFa =
    shippingMap[String(payload.shippingMethod || "").toLowerCase()] ||
    String(payload.shippingMethod || "استاندارد");

  const rawDomain = String(payload.storeDomain || "axoncore.ir")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const adminOrdersUrl = `https://${rawDomain}/admin/orders`;

  const itemsLines = (payload.items || [])
    .slice(0, 12)
    .map(
      (it) =>
        `  • ${escapeTelegramHtml(it.title)} × <b>${Math.max(1, Number(it.quantity || 1))}</b>`
    );
  if ((payload.items || []).length > 12) {
    itemsLines.push(`  • و ${(payload.items || []).length - 12} قلم دیگر...`);
  }

  const paymentStatusText = payload.isPaidFullyByWallet
    ? "✅ تسویه کامل با اعتبار کیف پول"
    : Number(payload.walletUsedAmount || 0) > 0
    ? `⏳ در انتظار پرداخت بانکی (کسر ${Number(payload.walletUsedAmount).toLocaleString("fa-IR")} تومان از کیف پول)`
    : "⏳ ثبت‌شده / در انتظار تایید درگاه پرداخت";

  const locationText = [payload.province, payload.city]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" - ");

  const lines = [
    "🛒 <b>ثبت سفارش جدید در آکسون کور</b>",
    "━━━━━━━━━━━━━━━━━━",
    `🔖 <b>شماره سفارش:</b> <code>${escapeTelegramHtml(payload.orderNumber)}</code>`,
    `💳 <b>وضعیت:</b> ${paymentStatusText}`,
    `👤 <b>مشتری:</b> ${escapeTelegramHtml(payload.customerName || "مشتری")}`,
    `📞 <b>تماس:</b> <code>${escapeTelegramHtml(payload.customerPhone)}</code>`,
    locationText ? `📍 <b>مقصد:</b> ${escapeTelegramHtml(locationText)}` : "",
    `🚚 <b>ارسال:</b> ${escapeTelegramHtml(shippingFa)}`,
    payload.couponCode
      ? `🏷️ <b>کد تخفیف:</b> <code>${escapeTelegramHtml(payload.couponCode)}</code>`
      : "",
    `💰 <b>مبلغ کل:</b> <b>${Number(payload.finalAmount || 0).toLocaleString("fa-IR")} تومان</b>`,
    `📦 <b>اقلام (${(payload.items || []).length}):</b>`,
    ...itemsLines,
    `🕒 <b>زمان:</b> ${formatIranTime()}`,
    `🔗 <a href="${adminOrdersUrl}">مشاهده و مدیریت در پنل سفارشات</a>`,
  ].filter(Boolean);

  return dispatchTelegramToTargets("order", lines.join("\n"), "new_order");
}

export async function notifyLiveChatTelegram(
  payload: LiveChatTelegramPayload
): Promise<{ sent: number; failed: number }> {
  const isStart = payload.eventType === "new_session";
  const header = isStart
    ? "👋 <b>شروع گفتگوی جدید — پشتیبانی آنلاین آکسون کور</b>"
    : "💬 <b>پیام جدید در پشتیبانی آنلاین آکسون کور</b>";

  const snippet = String(payload.messageText || "").trim().slice(0, 700);
  const adminMessagesUrl = "https://axoncore.ir/admin/messages";

  const lines = [
    header,
    "━━━━━━━━━━━━━━━━━━",
    `👤 <b>کاربر:</b> ${escapeTelegramHtml(payload.customerName || "بازدیدکننده")}`,
    `📞 <b>شماره تماس:</b> <code>${escapeTelegramHtml(payload.customerPhone || "-")}</code>`,
    `📱 <b>پلتفرم:</b> ${escapeTelegramHtml(payload.platform || "وب")}`,
    `📝 <b>متن پیام:</b>\n${escapeTelegramHtml(snippet || "(بدون متن)")}`,
    payload.linkUrl
      ? `🔗 <b>لینک ارسالی:</b> ${escapeTelegramHtml(payload.linkUrl)}`
      : "",
    payload.hasAttachment
      ? `📎 <b>فایل ضمیمه:</b> ${escapeTelegramHtml(payload.attachmentName || "فایل")}`
      : "",
    `🕒 <b>زمان:</b> ${formatIranTime(payload.createdAt)}`,
    `⚡ <a href="${adminMessagesUrl}">ورود به پنل و پاسخگویی مستقیم</a>`,
  ].filter(Boolean);

  return dispatchTelegramToTargets(
    "live_chat",
    lines.join("\n"),
    isStart ? "chat_start" : "chat_message"
  );
}

export interface PaymentVerifiedTelegramPayload {
  orderId?: string | number;
  orderNumber: string;
  refId: string;
  cardPan?: string;
  trackingCode?: string;
  customerName?: string;
  customerPhone?: string;
  verifiedAmount: number;
  items?: Array<{ title?: string; name?: string; quantity?: number }>;
  storeDomain?: string;
}

export async function notifyPaymentVerifiedTelegram(
  payload: PaymentVerifiedTelegramPayload
): Promise<{ sent: number; failed: number }> {
  const rawDomain = String(payload.storeDomain || "axoncore.ir")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const adminOrdersUrl = "https://" + rawDomain + "/admin/orders";

  const itemsList = Array.isArray(payload.items) ? payload.items : [];
  const itemsLines = itemsList.slice(0, 12).map((it) => {
    const title = String(it?.title || it?.name || "کالا");
    const qty = Math.max(1, Number(it?.quantity || 1));
    return "  • " + escapeTelegramHtml(title) + " × <b>" + qty + "</b>";
  });
  if (itemsList.length > 12) {
    itemsLines.push("  • و " + (itemsList.length - 12) + " قلم دیگر...");
  }

  const lines = [
    "✅💳 <b>پرداخت بانکی سفارش تایید شد!</b>",
    "━━━━━━━━━━━━━━━━━━",
    "🔖 <b>شماره سفارش:</b> <code>" + escapeTelegramHtml(payload.orderNumber) + "</code>",
    "🏦 <b>کد پیگیری بانکی (RefID):</b> <code>" + escapeTelegramHtml(payload.refId) + "</code>",
    payload.trackingCode
      ? "📦 <b>کد رهگیری سفارش:</b> <code>" + escapeTelegramHtml(payload.trackingCode) + "</code>"
      : "",
    payload.cardPan
      ? "💳 <b>شماره کارت:</b> <code>" + escapeTelegramHtml(payload.cardPan) + "</code>"
      : "",
    "👤 <b>مشتری:</b> " + escapeTelegramHtml(payload.customerName || "مشتری"),
    "📞 <b>تماس:</b> <code>" + escapeTelegramHtml(payload.customerPhone || "-") + "</code>",
    "💰 <b>مبلغ واریزی:</b> <b>" + Number(payload.verifiedAmount || 0).toLocaleString("fa-IR") + " تومان</b>",
    itemsLines.length > 0 ? "🛍️ <b>اقلام (" + itemsList.length + "):</b>" : "",
    ...itemsLines,
    "🕒 <b>زمان تایید:</b> " + formatIranTime(),
    "🔗 <a href=\"" + adminOrdersUrl + "\">مشاهده و آماده‌سازی در پنل سفارشات</a>",
  ].filter(Boolean);

  return dispatchTelegramToTargets("order", lines.join("\n"), "payment_verified");
}
