// File Path: components/admin/TelegramNotificationsManager.tsx
"use client";

import React, { useEffect, useState } from "react";
import { soundEngine } from "@/lib/soundEngine";

interface SimpleAdminUser {
  id: string;
  username: string;
  full_name: string;
  role: string;
  permissions: string[];
}

interface AdminRecipientPref {
  chatId: string;
  enabled: boolean;
  notifyOrders: boolean;
  notifyLiveChat: boolean;
}

interface CustomRecipient {
  id: string;
  label: string;
  chatId: string;
  enabled: boolean;
  notifyOrders: boolean;
  notifyLiveChat: boolean;
}

interface DiscoveredChat {
  chatId: string;
  title: string;
  username: string;
  type: string;
}

const ROLE_TITLES: Record<string, string> = {
  superadmin: "👑 مدیر اصلی سیستم",
  order_manager: "💳 پشتیبان سفارشات و مالی",
  product_manager: "📦 مدیر کاتالوگ و انبار",
  content_seo_manager: "🚀 کارشناس محتوا و سئو",
  viewer_reporter: "👁️ بیننده و گزارش‌دهنده",
};

export default function TelegramNotificationsManager({
  users,
}: {
  users: SimpleAdminUser[];
}) {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredChat[]>([]);
  const [showGuide, setShowGuide] = useState(false);
  const [showTokenInput, setShowTokenInput] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [hasBotToken, setHasBotToken] = useState(false);
  const [botTokenMasked, setBotTokenMasked] = useState("");
  const [botTokenInput, setBotTokenInput] = useState("");
  const [notifyOnNewOrder, setNotifyOnNewOrder] = useState(true);
  const [notifyOnPaymentVerified, setNotifyOnPaymentVerified] = useState(true);
  const [notifyOnChatStart, setNotifyOnChatStart] = useState(true);
  const [notifyOnChatMessage, setNotifyOnChatMessage] = useState(true);

  const [apiAdmins, setApiAdmins] = useState<SimpleAdminUser[]>([]);
  const [adminRecipients, setAdminRecipients] = useState<Record<string, AdminRecipientPref>>({});
  const [customRecipients, setCustomRecipients] = useState<CustomRecipient[]>([]);

  const [newLabel, setNewLabel] = useState("");
  const [newChatId, setNewChatId] = useState("");
  const [newOrders, setNewOrders] = useState(true);
  const [newLiveChat, setNewLiveChat] = useState(true);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const effectiveAdmins = users && users.length > 0 ? users : apiAdmins;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/telegram-notifications?t=" + Date.now(), {
          cache: "no-store",
        });
        if (res.status === 403 || res.status === 401) {
          if (active) setForbidden(true);
          return;
        }
        const json = await res.json();
        if (active && json?.success && json.config) {
          const cfg = json.config;
          setEnabled(Boolean(cfg.enabled));
          setHasBotToken(Boolean(cfg.hasBotToken));
          setBotTokenMasked(String(cfg.botTokenMasked || ""));
          setNotifyOnNewOrder(cfg.notifyOnNewOrder !== false);
          setNotifyOnPaymentVerified(cfg.notifyOnPaymentVerified !== false);
          setNotifyOnChatStart(cfg.notifyOnChatStart !== false);
          setNotifyOnChatMessage(cfg.notifyOnChatMessage !== false);
          setAdminRecipients(cfg.adminRecipients || {});
          setCustomRecipients(Array.isArray(cfg.customRecipients) ? cfg.customRecipients : []);
          if (Array.isArray(json.admins)) setApiAdmins(json.admins);
        }
      } catch {
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (forbidden) return null;

  const getAdminPref = (admin: SimpleAdminUser): AdminRecipientPref => {
    return (
      adminRecipients[admin.id] ||
      adminRecipients[admin.username.toLowerCase()] || {
        chatId: "",
        enabled: false,
        notifyOrders:
          admin.role === "superadmin" ||
          admin.permissions.includes("all") ||
          admin.permissions.includes("orders"),
        notifyLiveChat:
          admin.role === "superadmin" ||
          admin.permissions.includes("all") ||
          admin.permissions.includes("messages"),
      }
    );
  };

  const updateAdminPref = (
    admin: SimpleAdminUser,
    patch: Partial<AdminRecipientPref>
  ) => {
    const prev = getAdminPref(admin);
    const next: AdminRecipientPref = { ...prev, ...patch };
    if (patch.chatId !== undefined && patch.chatId.trim() && !prev.chatId.trim()) {
      next.enabled = true;
    }
    setAdminRecipients((cur) => ({
      ...cur,
      [admin.id]: next,
    }));
  };

  const handleDiscoverChats = async () => {
    setDiscovering(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/telegram-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "discover_chats",
          botToken: botTokenInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDiscoveredChats(Array.isArray(json.chats) ? json.chats : []);
        setFeedback({ type: "success", text: json.message || "لیست گفتگوها دریافت شد." });
      } else {
        setFeedback({ type: "error", text: json.message || "خطا در شناسایی گفتگوها." });
      }
    } catch {
      setFeedback({ type: "error", text: "خطای ارتباط با سرور هنگام شناسایی گفتگوها." });
    } finally {
      setDiscovering(false);
    }
  };

  const handleCopyChatId = async (chat: DiscoveredChat) => {
    try {
      await navigator.clipboard.writeText(chat.chatId);
    } catch {}
    setNewLabel((prev) => prev || chat.title);
    setNewChatId(chat.chatId);
    setFeedback({
      type: "success",
      text: `شناسه ${chat.chatId} (${chat.title}) کپی شد و در فرم افزودن گیرنده هم قرار گرفت.`,
    });
  };

  const handleAddCustomRecipient = () => {
    const cleanLabel = newLabel.trim();
    const cleanChatId = newChatId.trim();
    if (!cleanLabel || !/^-?\d{5,20}$/.test(cleanChatId)) {
      setFeedback({
        type: "error",
        text: "لطفاً نام گیرنده و شناسه عددی معتبر Chat ID را وارد کنید (مثلاً 123456789 یا -100...).",
      });
      return;
    }
    setCustomRecipients((prev) => [
      ...prev,
      {
        id: "custom_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        label: cleanLabel,
        chatId: cleanChatId,
        enabled: true,
        notifyOrders: newOrders,
        notifyLiveChat: newLiveChat,
      },
    ]);
    setNewLabel("");
    setNewChatId("");
    setFeedback({
      type: "success",
      text: `گیرنده «${cleanLabel}» به لیست اضافه شد. برای نهایی شدن، دکمه ذخیره تنظیمات را بزنید.`,
    });
  };

  const handleSendTest = async (key: string, chatId: string, label: string) => {
    const cleanChatId = String(chatId || "").trim();
    if (!/^-?\d{5,20}$/.test(cleanChatId)) {
      setFeedback({
        type: "error",
        text: `ابتدا Chat ID عددی معتبر برای «${label}» وارد کنید.`,
      });
      return;
    }
    setTestingKey(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/telegram-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_test",
          chatId: cleanChatId,
          label,
          botToken: botTokenInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        try { soundEngine.playSuccess(); } catch {}
        setFeedback({ type: "success", text: json.message || "پیام تست ارسال شد." });
      } else {
        setFeedback({ type: "error", text: json.message || "خطا در ارسال پیام تست." });
      }
    } catch {
      setFeedback({ type: "error", text: "خطای ارتباط با سرور هنگام ارسال تست." });
    } finally {
      setTestingKey(null);
    }
  };

  const handleSaveAll = async (clearBotToken = false) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/telegram-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          botToken: clearBotToken ? "" : botTokenInput.trim(),
          clearBotToken,
          notifyOnNewOrder,
          notifyOnPaymentVerified,
          notifyOnChatStart,
          notifyOnChatMessage,
          adminRecipients,
          customRecipients,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.config) {
        try { soundEngine.playSuccess(); } catch {}
        setHasBotToken(Boolean(json.config.hasBotToken));
        setBotTokenMasked(String(json.config.botTokenMasked || ""));
        setBotTokenInput("");
        setAdminRecipients(json.config.adminRecipients || {});
        setCustomRecipients(
          Array.isArray(json.config.customRecipients) ? json.config.customRecipients : []
        );
        setFeedback({
          type: "success",
          text: json.message || "✓ تنظیمات اعلان تلگرام ذخیره شد.",
        });
      } else {
        setFeedback({
          type: "error",
          text: json.message || "خطا در ذخیره تنظیمات تلگرام.",
        });
      }
    } catch {
      setFeedback({ type: "error", text: "خطای شبکه هنگام ذخیره تنظیمات." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 rounded-3xl bg-[var(--card-bg)] border border-[var(--card-border)] p-5 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--card-border)] pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base md:text-lg font-black">
              ✈️ سیستم اعلان آنی تلگرام (سفارشات + پشتیبانی آنلاین آکسون کور)
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px] font-black">
              فقط مدیر اصلی
            </span>
          </div>
          <p className="text-xs opacity-75 mt-1">
            ارسال فوری نوتیفیکیشن تلگرام هنگام ثبت سفارش جدید و پیام کاربران در پشتیبانی آنلاین، با امکان تفویض دسترسی به ادمین‌های زیرمجموعه و هر گیرنده دلخواه.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="px-3 py-2 rounded-xl bg-[var(--modal-bg)] border border-[var(--card-border)] text-xs font-bold cursor-pointer hover:border-sky-500/60 transition"
          >
            {showGuide ? "بستن راهنما" : "📖 راهنمای ساخت ربات"}
          </button>

          <button
            type="button"
            disabled={discovering || (!hasBotToken && !botTokenInput.trim())}
            onClick={handleDiscoverChats}
            className="px-3 py-2 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/35 hover:bg-sky-500 hover:text-white disabled:opacity-40 text-xs font-black cursor-pointer transition"
          >
            {discovering ? "در حال جستجو..." : "🔎 شناسایی خودکار Chat IDها"}
          </button>

          <label className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--modal-bg)] border border-[var(--card-border)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-sky-500 cursor-pointer"
            />
            <span className="text-xs font-black">
              {enabled ? "🟢 سیستم اعلان فعال است" : "⚪ سیستم اعلان غیرفعال است"}
            </span>
          </label>
        </div>
      </div>

      {showGuide && (
        <div className="rounded-2xl bg-sky-500/10 border border-sky-500/25 p-4 text-xs space-y-2 leading-relaxed">
          <p className="font-black text-sky-400">راهنمای سریع راه‌اندازی در ۲ دقیقه:</p>
          <p>
            <strong>۱. دریافت Bot Token:</strong> در تلگرام به ربات{" "}
            <span className="font-mono font-bold" dir="ltr">@BotFather</span> پیام دهید، دستور{" "}
            <span className="font-mono font-bold" dir="ltr">/newbot</span> را بفرستید و توکن دریافتی را در کادر زیر وارد کنید.
          </p>
          <p>
            <strong>۲. دریافت سریع Chat ID (بدون ربات متفرقه):</strong> خودتان و هر ادمین یا فرد دیگری وارد ربات ساخته‌شده در تلگرام شوید و <strong>Start</strong> بزنید؛ سپس در همین پنل روی دکمه <strong>«🔎 شناسایی خودکار Chat IDها»</strong> کلیک کنید تا لیست شناسه‌ها ظاهر شود.
          </p>
          <p>
            <strong>۳. ارسال به گروه تلگرامی:</strong> ربات را عضو گروه کنید، یک پیام در گروه بفرستید و دوباره دکمه شناسایی را بزنید تا شناسه منفی گروه (شروع با <span className="font-mono" dir="ltr">-100</span>) نمایش داده شود.
          </p>
        </div>
      )}

      {discoveredChats.length > 0 && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-emerald-400">
              ✅ گفتگوهای شناسایی‌شده در ربات (روی هرکدام کلیک کنید تا Chat ID کپی شود):
            </span>
            <button
              type="button"
              onClick={() => setDiscoveredChats([])}
              className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              بستن ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {discoveredChats.map((c) => (
              <button
                key={c.chatId}
                type="button"
                onClick={() => handleCopyChatId(c)}
                className="px-3 py-1.5 rounded-xl bg-[var(--card-bg)] border border-emerald-500/35 hover:border-emerald-400 text-xs font-bold flex items-center gap-2 cursor-pointer transition"
              >
                <span>{c.type === "private" ? "👤" : "👥"}</span>
                <span>{c.title}</span>
                {c.username && <span className="opacity-70 font-mono text-[10px]" dir="ltr">{c.username}</span>}
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono text-[11px]" dir="ltr">
                  {c.chatId}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={
            "p-3.5 rounded-2xl text-xs font-bold border " +
            (feedback.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
              : "bg-rose-500/15 border-rose-500/35 text-rose-400")
          }
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="py-6 text-center text-xs opacity-70 font-bold">
          در حال بارگذاری تنظیمات اعلان تلگرام...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black">🔑 توکن ربات تلگرام (Bot Token)</span>
                {hasBotToken && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 font-mono text-[10px] font-bold" dir="ltr">
                    ذخیره‌شده: {botTokenMasked}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type={showTokenInput ? "text" : "password"}
                  dir="ltr"
                  value={botTokenInput}
                  onChange={(e) => setBotTokenInput(e.target.value)}
                  placeholder={
                    hasBotToken
                      ? "برای حفظ توکن فعلی خالی بگذارید یا توکن جدید وارد کنید..."
                      : "مثال: 7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxx"
                  }
                  className="flex-1 px-3 py-2.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] font-mono text-xs outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowTokenInput((v) => !v)}
                  className="px-3 py-2.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-xs cursor-pointer"
                  title="نمایش/مخفی کردن توکن"
                >
                  {showTokenInput ? "🙈" : "👁️"}
                </button>
                {hasBotToken && (
                  <button
                    type="button"
                    onClick={() => handleSaveAll(true)}
                    disabled={saving}
                    className="px-3 py-2.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-bold cursor-pointer hover:bg-rose-500 hover:text-white transition"
                    title="حذف توکن ذخیره‌شده"
                  >
                    حذف توکن
                  </button>
                )}
              </div>
              <p className="text-[10px] opacity-70">
                توکن با رمزنگاری AES-256-GCM در سرور نگهداری می‌شود و هرگز در کدهای عمومی سایت یا برای زیرمجموعه‌ها نمایش داده نمی‌شود.
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] p-4 space-y-2.5">
              <span className="text-xs font-black block">🔔 رویدادهای فعال ارسال اعلان</span>
              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnNewOrder}
                  onChange={(e) => setNotifyOnNewOrder(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
                <span>🛒 ثبت سفارش جدید محصول (شماره سفارش، مشتری، اقلام و مبلغ)</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnPaymentVerified}
                  onChange={(e) => setNotifyOnPaymentVerified(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
                <span>✅💳 تایید نهایی پرداخت بانکی (شماره مرجع بانکی RefID، شماره کارت و مبلغ واریزی)</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnChatStart}
                  onChange={(e) => setNotifyOnChatStart(e.target.checked)}
                  className="w-4 h-4 accent-sky-500 cursor-pointer"
                />
                <span>👋 شروع گفتگوی جدید توسط کاربر در پشتیبانی آنلاین آکسون کور</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnChatMessage}
                  onChange={(e) => setNotifyOnChatMessage(e.target.checked)}
                  className="w-4 h-4 accent-sky-500 cursor-pointer"
                />
                <span>💬 ارسال هر پیام، سوال، لینک یا فایل جدید در پشتیبانی آنلاین</span>
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs md:text-sm font-black">
                👥 مدیر اصلی و ادمین‌های زیرمجموعه ({effectiveAdmins.length} نفر)
              </h3>
              <span className="text-[11px] opacity-70">
                برای هر ادمین Chat ID وارد کرده و نوع اعلان مجاز او را مشخص کنید
              </span>
            </div>

            <div className="space-y-2.5">
              {effectiveAdmins.map((admin) => {
                const pref = getAdminPref(admin);
                const isOwner = admin.role === "superadmin" || admin.id === "master-superadmin";
                const hasOrdersPerm =
                  isOwner ||
                  admin.permissions.includes("all") ||
                  admin.permissions.includes("orders");
                const hasChatPerm =
                  isOwner ||
                  admin.permissions.includes("all") ||
                  admin.permissions.includes("messages");

                return (
                  <div
                    key={admin.id}
                    className="rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-[210px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-xs">
                          {admin.full_name || admin.username}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--accent-blue)]">
                          @{admin.username}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 text-[10px] font-bold">
                          {ROLE_TITLES[admin.role] || admin.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                        <span
                          className={
                            "px-2 py-0.5 rounded-md font-bold " +
                            (hasOrdersPerm
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-slate-500/15 opacity-60")
                          }
                        >
                          {hasOrdersPerm ? "✓ دسترسی پنل سفارشات" : "بدون دسترسی سفارشات"}
                        </span>
                        <span
                          className={
                            "px-2 py-0.5 rounded-md font-bold " +
                            (hasChatPerm
                              ? "bg-sky-500/15 text-sky-400"
                              : "bg-slate-500/15 opacity-60")
                          }
                        >
                          {hasChatPerm ? "✓ دسترسی پشتیبانی آنلاین" : "بدون دسترسی پیام‌ها"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={pref.chatId}
                        onChange={(e) =>
                          updateAdminPref(admin, { chatId: e.target.value })
                        }
                        placeholder="Telegram Chat ID"
                        className="w-40 px-3 py-1.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] font-mono text-xs outline-none focus:border-sky-500"
                      />

                      <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pref.enabled}
                          onChange={(e) =>
                            updateAdminPref(admin, { enabled: e.target.checked })
                          }
                          className="accent-sky-500 cursor-pointer"
                        />
                        <span>فعال</span>
                      </label>

                      <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pref.notifyOrders}
                          onChange={(e) =>
                            updateAdminPref(admin, { notifyOrders: e.target.checked })
                          }
                          className="accent-emerald-500 cursor-pointer"
                        />
                        <span>📦 سفارشات</span>
                      </label>

                      <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pref.notifyLiveChat}
                          onChange={(e) =>
                            updateAdminPref(admin, { notifyLiveChat: e.target.checked })
                          }
                          className="accent-sky-500 cursor-pointer"
                        />
                        <span>💬 پشتیبانی</span>
                      </label>

                      <button
                        type="button"
                        disabled={testingKey === admin.id || !pref.chatId.trim()}
                        onClick={() =>
                          handleSendTest(
                            admin.id,
                            pref.chatId,
                            admin.full_name || admin.username
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/35 hover:bg-sky-500 hover:text-white disabled:opacity-40 text-[11px] font-black cursor-pointer transition"
                      >
                        {testingKey === admin.id ? "در حال ارسال..." : "📨 تست"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[var(--card-border)]">
            <h3 className="text-xs md:text-sm font-black">
              ➕ گیرندگان دلخواه دیگر (مسئول انبار، کارشناس فروش، گروه یا کانال تلگرامی)
            </h3>

            <div className="rounded-2xl bg-[var(--modal-bg)] border border-dashed border-[var(--card-border)] p-3.5 flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="نام گیرنده یا گروه (مثلاً مسئول ارسال)"
                className="flex-1 min-w-[170px] px-3 py-2 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-xs outline-none focus:border-sky-500"
              />
              <input
                type="text"
                dir="ltr"
                value={newChatId}
                onChange={(e) => setNewChatId(e.target.value)}
                placeholder="Chat ID (مثلاً 123456789)"
                className="w-44 px-3 py-2 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] font-mono text-xs outline-none focus:border-sky-500"
              />
              <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newOrders}
                  onChange={(e) => setNewOrders(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>📦 سفارشات</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newLiveChat}
                  onChange={(e) => setNewLiveChat(e.target.checked)}
                  className="accent-sky-500"
                />
                <span>💬 پشتیبانی</span>
              </label>
              <button
                type="button"
                onClick={handleAddCustomRecipient}
                className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500 hover:text-white text-xs font-black cursor-pointer transition"
              >
                + افزودن گیرنده
              </button>
            </div>

            {customRecipients.length > 0 && (
              <div className="space-y-2">
                {customRecipients.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] p-3 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-black text-xs">{rec.label}</span>
                      <span className="font-mono text-[11px] opacity-75" dir="ltr">
                        ({rec.chatId})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rec.enabled}
                          onChange={(e) =>
                            setCustomRecipients((prev) =>
                              prev.map((x) =>
                                x.id === rec.id ? { ...x, enabled: e.target.checked } : x
                              )
                            )
                          }
                          className="accent-sky-500"
                        />
                        <span>فعال</span>
                      </label>
                      <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rec.notifyOrders}
                          onChange={(e) =>
                            setCustomRecipients((prev) =>
                              prev.map((x) =>
                                x.id === rec.id
                                  ? { ...x, notifyOrders: e.target.checked }
                                  : x
                              )
                            )
                          }
                          className="accent-emerald-500"
                        />
                        <span>📦 سفارشات</span>
                      </label>
                      <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rec.notifyLiveChat}
                          onChange={(e) =>
                            setCustomRecipients((prev) =>
                              prev.map((x) =>
                                x.id === rec.id
                                  ? { ...x, notifyLiveChat: e.target.checked }
                                  : x
                              )
                            )
                          }
                          className="accent-sky-500"
                        />
                        <span>💬 پشتیبانی</span>
                      </label>
                      <button
                        type="button"
                        disabled={testingKey === rec.id}
                        onClick={() => handleSendTest(rec.id, rec.chatId, rec.label)}
                        className="px-3 py-1 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/35 hover:bg-sky-500 hover:text-white text-[11px] font-black cursor-pointer transition"
                      >
                        {testingKey === rec.id ? "..." : "📨 تست"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomRecipients((prev) =>
                            prev.filter((x) => x.id !== rec.id)
                          )
                        }
                        className="px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500 hover:text-white text-[11px] font-bold cursor-pointer transition"
                        title="حذف گیرنده"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-[var(--card-border)]">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveAll(false)}
              className="px-6 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer transition shadow-lg shadow-sky-600/20"
            >
              {saving ? "در حال ذخیره تنظیمات..." : "💾 ذخیره تنظیمات اعلان تلگرام"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
