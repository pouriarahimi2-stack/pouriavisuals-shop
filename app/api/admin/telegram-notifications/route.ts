// File Path: app/api/admin/telegram-notifications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { getAllAdminUsers } from "@/lib/adminUsersStorage";
import { logAuditEvent } from "@/lib/auditLogger";
import {
  getTelegramNotificationsConfig,
  saveTelegramNotificationsConfig,
  toPublicTelegramConfig,
  encryptBotToken,
  decryptBotToken,
  isValidTelegramBotToken,
  isValidTelegramChatId,
  sendTelegramHtmlMessage,
  fetchRecentTelegramChats,
  escapeTelegramHtml,
  TelegramAdminRecipientPref,
  TelegramCustomRecipient,
} from "@/lib/telegramNotifier";

export const dynamic = "force-dynamic";

const PRIVATE_NOCACHE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
};

async function requireSuperAdmin(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return { ok: false as const, res: auth.res };
  const role = String(auth.session?.role || "").trim().toLowerCase();
  if (role !== "superadmin") {
    return {
      ok: false as const,
      res: NextResponse.json(
        {
          success: false,
          message: "⛔ فقط مدیر ارشد کل سیستم مجاز به مدیریت تنظیمات اعلان تلگرام است.",
        },
        { status: 403, headers: PRIVATE_NOCACHE_HEADERS }
      ),
    };
  }
  return { ok: true as const, session: auth.session };
}

export async function GET(req: NextRequest) {
  const guard = await requireSuperAdmin(req);
  if (!guard.ok) return guard.res;

  try {
    const [stored, allAdmins] = await Promise.all([
      getTelegramNotificationsConfig(),
      getAllAdminUsers(),
    ]);

    const safeAdmins = allAdmins.map((u) => ({
      id: u.id,
      username: u.username,
      full_name: u.full_name || u.username,
      role: u.role,
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
    }));

    return NextResponse.json(
      {
        success: true,
        config: toPublicTelegramConfig(stored),
        admins: safeAdmins,
      },
      { headers: PRIVATE_NOCACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "خطا در خواندن تنظیمات اعلان تلگرام." },
      { status: 500, headers: PRIVATE_NOCACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireSuperAdmin(req);
  if (!guard.ok) return guard.res;

  try {
    const body = await req.json().catch(() => ({}));
    const current = await getTelegramNotificationsConfig();

    if (body.action === "discover_chats") {
      const suppliedToken = String(body.botToken || "").trim();
      const effectiveToken = suppliedToken || decryptBotToken(current.botTokenEnc);
      if (!effectiveToken || !isValidTelegramBotToken(effectiveToken)) {
        return NextResponse.json(
          { success: false, chats: [], message: "ابتدا Bot Token معتبر را وارد کنید." },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }
      const res = await fetchRecentTelegramChats(effectiveToken);
      if (!res.ok) {
        return NextResponse.json(
          { success: false, chats: [], message: res.error || "خطا در شناسایی چت‌ها." },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          chats: res.chats,
          message:
            res.chats.length > 0
              ? `✓ ${res.chats.length} گفتگو شناسایی شد.`
              : "هنوز کسی ربات را Start نکرده است؛ ابتدا در تلگرام وارد ربات شوید و Start بزنید.",
        },
        { headers: PRIVATE_NOCACHE_HEADERS }
      );
    }

    if (body.action === "send_test") {
      const targetChatId = String(body.chatId || "").trim();
      const targetLabel = String(body.label || "گیرنده تست").trim().slice(0, 60);
      const suppliedToken = String(body.botToken || "").trim();
      const effectiveToken = suppliedToken || decryptBotToken(current.botTokenEnc);

      if (!effectiveToken || !isValidTelegramBotToken(effectiveToken)) {
        return NextResponse.json(
          {
            success: false,
            message: "ابتدا Bot Token معتبر ربات تلگرام را وارد کنید.",
          },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }

      if (!isValidTelegramChatId(targetChatId)) {
        return NextResponse.json(
          {
            success: false,
            message: "شناسه عددی Chat ID نامعتبر است (مثلاً 123456789 یا برای گروه -100...).",
          },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }

      const testHtml = [
        "✅ <b>اتصال سیستم اعلان تلگرام آکسون کور تایید شد!</b>",
        "━━━━━━━━━━━━━━━━━━",
        `👤 <b>گیرنده:</b> ${escapeTelegramHtml(targetLabel)}`,
        `🆔 <b>Chat ID:</b> <code>${escapeTelegramHtml(targetChatId)}</code>`,
        "📦 اعلان‌های سفارش جدید و 💬 پیام‌های پشتیبانی آنلاین در صورت فعال‌سازی، به‌صورت آنی به این گفتگو ارسال خواهند شد.",
      ].join("\n");

      const sentRes = await sendTelegramHtmlMessage(effectiveToken, targetChatId, testHtml);
      if (!sentRes.ok) {
        return NextResponse.json(
          {
            success: false,
            message: `ارسال پیام تست ناموفق بود: ${sentRes.error || "خطای نامشخص"}`,
          },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: true,
          message: `✓ پیام تست با موفقیت به «${targetLabel}» در تلگرام ارسال شد.`,
        },
        { headers: PRIVATE_NOCACHE_HEADERS }
      );
    }

    let nextBotTokenEnc = current.botTokenEnc || "";
    const rawNewToken = String(body.botToken || "").trim();
    if (body.clearBotToken === true) {
      nextBotTokenEnc = "";
    } else if (rawNewToken) {
      if (!isValidTelegramBotToken(rawNewToken)) {
        return NextResponse.json(
          {
            success: false,
            message: "فرمت Bot Token واردشده معتبر نیست (باید شبیه 123456789:AAH... باشد).",
          },
          { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
        );
      }
      nextBotTokenEnc = encryptBotToken(rawNewToken);
    }

    const adminRecipients: Record<string, TelegramAdminRecipientPref> = {};
    if (body.adminRecipients && typeof body.adminRecipients === "object") {
      for (const [key, rawPref] of Object.entries(body.adminRecipients)) {
        if (!rawPref || typeof rawPref !== "object") continue;
        const p = rawPref as any;
        const cleanChatId = String(p.chatId || "").trim();
        if (cleanChatId && !isValidTelegramChatId(cleanChatId)) {
          return NextResponse.json(
            {
              success: false,
              message: `Chat ID واردشده (${cleanChatId}) باید عددی باشد.`,
            },
            { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
          );
        }
        adminRecipients[String(key).trim()] = {
          chatId: cleanChatId,
          enabled: Boolean(p.enabled && cleanChatId),
          notifyOrders: Boolean(p.notifyOrders),
          notifyLiveChat: Boolean(p.notifyLiveChat),
        };
      }
    }

    const customRecipients: TelegramCustomRecipient[] = [];
    if (Array.isArray(body.customRecipients)) {
      for (let i = 0; i < Math.min(body.customRecipients.length, 50); i++) {
        const r = body.customRecipients[i];
        if (!r || typeof r !== "object") continue;
        const cleanChatId = String(r.chatId || "").trim();
        const cleanLabel = String(r.label || "").trim().slice(0, 60);
        if (!cleanChatId && !cleanLabel) continue;
        if (!isValidTelegramChatId(cleanChatId)) {
          return NextResponse.json(
            {
              success: false,
              message: `Chat ID گیرنده «${cleanLabel || "#" + (i + 1)}» نامعتبر است.`,
            },
            { status: 400, headers: PRIVATE_NOCACHE_HEADERS }
          );
        }
        customRecipients.push({
          id: String(r.id || `custom_${Date.now()}_${i}`).trim(),
          label: cleanLabel || `گیرنده ${i + 1}`,
          chatId: cleanChatId,
          enabled: Boolean(r.enabled),
          notifyOrders: Boolean(r.notifyOrders),
          notifyLiveChat: Boolean(r.notifyLiveChat),
        });
      }
    }

    const saved = await saveTelegramNotificationsConfig({
      enabled: Boolean(body.enabled),
      botTokenEnc: nextBotTokenEnc,
      notifyOnNewOrder: body.notifyOnNewOrder !== false,
      notifyOnPaymentVerified: body.notifyOnPaymentVerified !== false,
      notifyOnChatStart: body.notifyOnChatStart !== false,
      notifyOnChatMessage: body.notifyOnChatMessage !== false,
      adminRecipients,
      customRecipients,
    });

    try {
      await logAuditEvent({
        action: "UPDATE_TELEGRAM_NOTIFICATIONS",
        target_resource: "telegram_notifications_config",
        target_id: "global",
        admin_username: String(guard.session?.username || "admin"),
        details: {
          enabled: saved.enabled,
          hasBotToken: Boolean(saved.botTokenEnc),
          activeAdminCount: Object.values(saved.adminRecipients).filter((x) => x.enabled).length,
          activeCustomCount: saved.customRecipients.filter((x) => x.enabled).length,
        },
      });
    } catch {}

    return NextResponse.json(
      {
        success: true,
        config: toPublicTelegramConfig(saved),
        message: "✓ تنظیمات اعلان‌های تلگرام و دسترسی گیرندگان با موفقیت ذخیره شد.",
      },
      { headers: PRIVATE_NOCACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "خطا در ذخیره تنظیمات اعلان تلگرام." },
      { status: 500, headers: PRIVATE_NOCACHE_HEADERS }
    );
  }
}
