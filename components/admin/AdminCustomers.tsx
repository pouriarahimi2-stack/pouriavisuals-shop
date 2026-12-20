// File Path: components/admin/AdminCustomers.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { adminConfirm } from "@/lib/adminDialog";
import { soundEngine } from "@/lib/soundEngine";
import { supabase } from "@/lib/supabase";
import { useSiteInfo } from "@/context/SiteInfoContext";
import { IRAN_PROVINCES_CITIES } from "@/lib/iranProvinces";

export interface CrmCustomer {
  id: string;
  full_name: string;
  phone: string;
  email?: string;
  province?: string;
  city?: string;
  address?: string;
  postal_code?: string;
  wallet_balance?: number;
  lifecycle_stage: "lead" | "prospect" | "active" | "vip" | "at_risk";
  tags: string[];
  total_spent: number;
  order_count: number;
  pending_orders_count?: number;
  pending_amount?: number;
  last_order_date?: string;
  internal_notes?: string;
  created_at?: string;
  updated_at?: string;
}

function cleanDigitsInput(val: string): string {
  return String(val || "")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/\D/g, "");
}

export default function AdminCustomers() {
  const { siteInfo } = useSiteInfo();
  const [customers, setCustomers] = useState<CrmCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStage, setSelectedStage] = useState<string>("all");

  const [editingCustomer, setEditingCustomer] = useState<Partial<CrmCustomer> | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // مودال مدیریت کیف پول مشتری
  const [walletModalCustomer, setWalletModalCustomer] = useState<CrmCustomer | null>(null);
  const [walletActionType, setWalletActionType] = useState<"credit" | "debit">("credit");
  const [walletAmountInput, setWalletAmountInput] = useState<number | "">(100000);
  const [walletReasonInput, setWalletReasonInput] = useState("شارژ هدیه وفاداری / بازگشت وجه");
  const [walletSendSms, setWalletSendSms] = useState(true);
  const [savingWallet, setSavingWallet] = useState(false);

  // مودال پیامک و کوپن پاداش
  const [isSmsModalOpen, setIsSmsModalOpen] = useState(false);
  const [activeSmsCustomer, setActiveSmsCustomer] = useState<CrmCustomer | null>(null);
  const [rewardCouponCode, setRewardCouponCode] = useState("");
  const [rewardDiscountType, setRewardDiscountType] = useState<"percent" | "fixed">("percent");
  const [rewardDiscountValue, setRewardDiscountValue] = useState<number | "">(15);
  const [rewardExpireDays, setRewardExpireDays] = useState<number>(7);
  const [rewardMinPurchase, setRewardMinPurchase] = useState<number>(0);
  const [smsText, setSmsText] = useState("");

  const [sendingSms, setSendingSms] = useState(false);
  const [deletionRequests, setDeletionRequests] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const sysSettings =
    siteInfo?.settings ||
    siteInfo?.system_settings ||
    siteInfo?.homepage_layout_config?.system_settings ||
    {};
  const storeName = String(
    sysSettings.site_name || siteInfo?.site_name || "آکسون کور"
  ).trim();
  const storeDomain = String(
    sysSettings.canonicalBaseUrl || "https://axoncore.ir"
  )
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  const loadDeletionRequests = useCallback(async () => {
    try {
      const r = await fetch("/api/user/delete-request?t=" + Date.now(), { cache: "no-store" });
      const j = await r.json();
      if (j.success && Array.isArray(j.requests)) {
        setDeletionRequests(j.requests.filter((x: any) => x.status === "pending"));
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadDeletionRequests();
  }, [loadDeletionRequests]);

  const showFeedback = (text: string, type: "success" | "error" = "success") => {
    setActionFeedback({ type, text });
    setTimeout(() => setActionFeedback(null), 4500);
  };

  const fetchCrmData = useCallback(async () => {
    try {
      const res = await fetch("/api/crm?t=" + Date.now(), { cache: "no-store" });
      const json = await res.json();
      if (json.success && Array.isArray(json.customers)) {
        setCustomers(json.customers);
      }
    } catch (e) {
      console.error("CRM fetch error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCrmData();

    const crmCh = supabase
      .channel("realtime-crm")
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_customers" }, () =>
        fetchCrmData()
      )
      .subscribe();

    const ordersCh = supabase
      .channel("realtime-crm-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        fetchCrmData()
      )
      .subscribe();

    const walletsCh = supabase
      .channel("realtime-crm-wallets")
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_wallets" }, () =>
        fetchCrmData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(crmCh);
      supabase.removeChannel(ordersCh);
      supabase.removeChannel(walletsCh);
    };
  }, [fetchCrmData]);

  const handleOpenNewCustomer = () => {
    soundEngine.playClick();
    setEditingCustomer({
      full_name: "",
      phone: "",
      email: "",
      province: "فارس",
      city: "شیراز",
      address: "",
      postal_code: "",
      lifecycle_stage: "lead",
      tags: ["ثبت دستی"],
      internal_notes: "",
    });
    setTagsInput("ثبت دستی");
    setIsModalOpen(true);
  };

  const handleOpenEditCustomer = (c: CrmCustomer) => {
    soundEngine.playClick();
    setEditingCustomer({ ...c });
    setTagsInput(Array.isArray(c.tags) ? c.tags.join("، ") : "");
    setIsModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editingCustomer.phone || !editingCustomer.full_name) return;

    const cleanPhone = cleanDigitsInput(editingCustomer.phone);
    if (cleanPhone.length !== 11 || !cleanPhone.startsWith("09")) {
      showFeedback("❌ شماره موبایل باید ۱۱ رقم و با پیش‌شماره 09 باشد.", "error");
      return;
    }

    const parsedTags = tagsInput
      .split(/[,،]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    soundEngine.playClick();
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editingCustomer,
          phone: cleanPhone,
          tags: parsedTags.length > 0 ? parsedTags : ["مشتری فروشگاه"],
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        showFeedback(json.message, "success");
        setIsModalOpen(false);
        fetchCrmData();
      } else {
        showFeedback(json.message || "خطا در ذخیره اطلاعات.", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenWalletModal = (c: CrmCustomer) => {
    soundEngine.playClick();
    setWalletModalCustomer(c);
    setWalletActionType("credit");
    setWalletAmountInput(100000);
    setWalletReasonInput("شارژ اعتبار هدیه / بازگشت وجه");
    setWalletSendSms(true);
  };

  const handleSubmitWalletAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletModalCustomer || !walletAmountInput || Number(walletAmountInput) <= 0) return;

    const signedDelta =
      walletActionType === "credit"
        ? Math.round(Number(walletAmountInput))
        : -Math.round(Number(walletAmountInput));

    soundEngine.playClick();
    setSavingWallet(true);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_wallet",
          phone: walletModalCustomer.phone,
          customerName: walletModalCustomer.full_name,
          amountDelta: signedDelta,
          reason: walletReasonInput.trim(),
          sendSmsNotify: walletActionType === "credit" && walletSendSms,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        showFeedback(json.message, "success");
        setWalletModalCustomer(null);
        fetchCrmData();
      } else {
        showFeedback(json.message || "خطا در به‌روزرسانی کیف پول.", "error");
      }
    } catch {
      showFeedback("خطا در برقراری ارتباط با سرور.", "error");
    } finally {
      setSavingWallet(false);
    }
  };

  const handleDeleteCustomer = async (c: CrmCustomer) => {
    const confirmMsg =
      "آیا از حذف پرونده «" + c.full_name + "» از سامانه CRM اطمینان دارید؟";
    if (!(await adminConfirm(confirmMsg))) return;
    soundEngine.playClick();
    try {
      const url =
        "/api/crm?id=" +
        encodeURIComponent(c.id) +
        "&phone=" +
        encodeURIComponent(c.phone);
      const res = await fetch(url, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        soundEngine.playSuccess();
        showFeedback("✓ پرونده با موفقیت از CRM حذف شد.", "success");
        fetchCrmData();
      } else {
        showFeedback(json.message || "خطا در حذف پرونده.", "error");
      }
    } catch {
      showFeedback("خطا در حذف پرونده.", "error");
    }
  };

  const handleOpenRewardModal = (c: CrmCustomer) => {
    soundEngine.playClick();
    setActiveSmsCustomer(c);
    const randomFiveDigits = Math.floor(10000 + Math.random() * 90000);
    const initialCode = "VIP-" + randomFiveDigits;
    setRewardCouponCode(initialCode);
    setRewardDiscountType("percent");
    setRewardDiscountValue(15);
    setRewardExpireDays(7);
    setRewardMinPurchase(0);
    setSmsText(
      `${c.full_name} عزیز، به پاس همراهی ارزشمند شما با ${storeName}، کد تخفیف اختصاصی ${initialCode} (۱۵٪ تخفیف ویژه) با اعتبار ۷ روزه تقدیم شما می‌گردد. ${storeDomain}`
    );
    setIsSmsModalOpen(true);
  };

  useEffect(() => {
    if (!activeSmsCustomer || !isSmsModalOpen) return;
    const valText =
      rewardDiscountType === "percent"
        ? `${rewardDiscountValue || 0}٪ تخفیف ویژه`
        : `${Number(rewardDiscountValue || 0).toLocaleString("fa-IR")} تومان تخفیف`;

    const days = Math.max(1, Number(rewardExpireDays || 7));
    setSmsText(
      `${activeSmsCustomer.full_name} عزیز، به پاس همراهی ارزشمند شما با ${storeName}، کد تخفیف اختصاصی ${rewardCouponCode} (${valText}) با اعتبار ${days} روزه تقدیم شما می‌گردد. ${storeDomain}`
    );
  }, [
    rewardCouponCode,
    rewardDiscountType,
    rewardDiscountValue,
    rewardExpireDays,
    activeSmsCustomer,
    isSmsModalOpen,
    storeName,
    storeDomain,
  ]);

  const handleSendSmsAndCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !activeSmsCustomer ||
      !smsText.trim() ||
      !rewardCouponCode.trim() ||
      !rewardDiscountValue
    )
      return;

    soundEngine.playClick();
    setSendingSms(true);

    try {
      const expiresDate = new Date();
      expiresDate.setDate(expiresDate.getDate() + Math.max(1, Number(rewardExpireDays || 7)));

      const numericVal = Number(rewardDiscountValue);
      const cleanCoupon = rewardCouponCode.trim().toUpperCase();

      const couponPayload = {
        code: cleanCoupon,
        discount_type: rewardDiscountType,
        type: rewardDiscountType,
        value: numericVal,
        discount_value: numericVal,
        discount_percent: rewardDiscountType === "percent" ? numericVal : null,
        discount_amount: rewardDiscountType === "fixed" ? numericVal : null,
        min_purchase: Math.max(0, Number(rewardMinPurchase || 0)),
        min_order_amount: Math.max(0, Number(rewardMinPurchase || 0)),
        max_discount: 0,
        max_discount_amount: 0,
        usage_limit: 1,
        target_type: "all",
        target_id: null,
        starts_at: new Date().toISOString(),
        expires_at: expiresDate.toISOString(),
        description: `هدیه اختصاصی CRM برای ${activeSmsCustomer.full_name} (${activeSmsCustomer.phone})`,
        is_active: true,
        publish_to_header: false,
      };

      const couponRes = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(couponPayload),
      });

      if (!couponRes.ok) {
        const errJson = await couponRes.json().catch(() => ({}));
        throw new Error(errJson.message || "خطا در ثبت کوپن در پایگاه داده.");
      }

      const smsRes = await fetch("/api/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activeSmsCustomer.phone,
          message: smsText.trim(),
          couponCode: cleanCoupon,
        }),
      });

      const smsJson = await smsRes.json().catch(() => ({}));
      if (smsRes.ok && smsJson.success) {
        soundEngine.playSuccess();
        showFeedback(
          `✓ کوپن «${cleanCoupon}» در دیتابیس ثبت شد و پیامک با موفقیت به ${activeSmsCustomer.phone} ارسال گردید.`,
          "success"
        );
        setIsSmsModalOpen(false);
      } else {
        showFeedback(
          `✓ کوپن «${cleanCoupon}» در دیتابیس ثبت و فعال شد، اما ارسال پیامک با خطا مواجه شد: ${
            smsJson.message || ""
          }`,
          "error"
        );
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("coupons_updated"));
      }
    } catch (err: any) {
      showFeedback(err.message || "خطا در عملیات ثبت و ارسال.", "error");
    } finally {
      setSendingSms(false);
    }
  };

  const getStageBadge = (stage: CrmCustomer["lifecycle_stage"]) => {
    switch (stage) {
      case "vip":
        return (
          <span className="px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400 font-black text-[10px] whitespace-nowrap">
            💎 VIP الماس
          </span>
        );
      case "active":
        return (
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-black text-[10px] whitespace-nowrap">
            🟢 خریدار فعال
          </span>
        );
      case "prospect":
        return (
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black text-[10px] whitespace-nowrap">
            🟡 در حال مذاکره / انتظار پرداخت
          </span>
        );
      case "at_risk":
        return (
          <span className="px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 font-black text-[10px] whitespace-nowrap">
            🔴 ریسک ریزش
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-full bg-slate-500/15 border border-slate-500/30 text-slate-300 font-black text-[10px] whitespace-nowrap">
            ⚪ سرنخ (Lead)
          </span>
        );
    }
  };

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch =
      (c.full_name || "").toLowerCase().includes(q) ||
      (c.phone || "").includes(cleanDigitsInput(search) || search) ||
      (c.city || "").toLowerCase().includes(q) ||
      (c.province || "").toLowerCase().includes(q);
    const matchStage = selectedStage === "all" || c.lifecycle_stage === selectedStage;
    return matchSearch && matchStage;
  });

  const totalConfirmedLtv = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);
  const totalWalletsLiability = customers.reduce(
    (sum, c) => sum + Number(c.wallet_balance || 0),
    0
  );
  const totalVipCount = customers.filter((c) => c.lifecycle_stage === "vip").length;
  const totalActiveCount = customers.filter((c) => c.lifecycle_stage === "active").length;

  const provinceList = Object.keys(IRAN_PROVINCES_CITIES).sort();
  const activeEditProvince = editingCustomer?.province || "";
  const availableCitiesForProvince = activeEditProvince
    ? IRAN_PROVINCES_CITIES[activeEditProvince] || []
    : [];

  return (
    <div className="space-y-6 font-sans select-text text-[var(--text-primary)]" dir="rtl">
      {deletionRequests.length > 0 && (
        <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-500/30 space-y-2.5 text-xs">
          <div className="font-black text-rose-500">
            🗑️ درخواست‌های ثبت‌شده حذف حساب و اطلاعات شخصی کاربران ({deletionRequests.length} مورد):
          </div>
          <div className="space-y-2">
            {deletionRequests.map((reqItem) => (
              <div
                key={reqItem.id}
                className="p-3 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-black">{reqItem.fullName}</span> •{" "}
                  <span className="font-mono text-[var(--accent-blue)]" dir="ltr">
                    {reqItem.phone}
                  </span>
                  {reqItem.reason && (
                    <span className="text-[var(--text-secondary)]"> — {reqItem.reason}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!(await adminConfirm(`آیا اطلاعات مشتری ${reqItem.phone} پاکسازی و درخواست تکمیل شود؟`))) return;
                    const res = await fetch("/api/user/delete-request", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        id: reqItem.id,
                        phone: reqItem.phone,
                        deleteCustomerRecord: true,
                      }),
                    });
                    const j = await res.json();
                    showFeedback(j.message || "درخواست حذف داده انجام شد.");
                    loadDeletionRequests();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] cursor-pointer"
                >
                  تایید و حذف اطلاعات مشتری
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {actionFeedback && (
        <div
          className={
            "p-4 rounded-2xl text-xs font-bold transition animate-fadeIn " +
            (actionFeedback.type === "success"
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/15 border border-rose-500/30 text-rose-500")
          }
        >
          {actionFeedback.text}
        </div>
      )}

      <div className="bg-[var(--modal-bg)] p-4 sm:p-6 rounded-3xl border border-[var(--card-border)] shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-2 md:gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-black text-[var(--accent-blue)] flex items-center gap-2">
            <span>👥</span> سامانه هوشمند مدیریت ارتباط با مشتریان و کیف پول (CRM)
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-medium">
            پایش چرخه عمر مشتریان، موجودی کیف پول، ارزش خرید قطعی (LTV) و ارسال پیامک بازاریابی هدفمند
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={handleOpenNewCustomer}
            className="flex-1 md:flex-initial justify-center px-5 py-3 rounded-2xl bg-[var(--accent-blue)] text-white font-black text-xs hover:opacity-90 transition shadow-lg cursor-pointer flex items-center gap-1.5"
          >
            <span>➕</span>
            <span>افزودن دستی مخاطب</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              fetchCrmData();
            }}
            className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-xs font-bold transition cursor-pointer"
            title="همگام‌سازی بلادرنگ"
          >
            🔄
          </button>
        </div>
      </div>

      {/* کارت‌های خلاصه وضعیت باشگاه مشتریان */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-sm space-y-1">
          <span className="text-[var(--text-secondary)] font-bold">کل مخاطبان باشگاه:</span>
          <span className="text-lg font-black font-mono text-[var(--accent-blue)] block">
            {customers.length} نفر ({totalVipCount} VIP)
          </span>
        </div>
        <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-sm space-y-1">
          <span className="text-[var(--text-secondary)] font-bold">خریداران فعال:</span>
          <span className="text-lg font-black font-mono text-emerald-500 block">
            {totalActiveCount} نفر
          </span>
        </div>
        <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-sm space-y-1">
          <span className="text-[var(--text-secondary)] font-bold">مجموع خرید قطعی (LTV):</span>
          <span className="text-lg font-black font-mono text-emerald-500 block">
            {totalConfirmedLtv.toLocaleString("fa-IR")} ت
          </span>
        </div>
        <div className="p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-sm space-y-1">
          <span className="text-[var(--text-secondary)] font-bold">مجموع اعتبار کیف پول مشتریان:</span>
          <span className="text-lg font-black font-mono text-amber-400 block">
            {totalWalletsLiability.toLocaleString("fa-IR")} ت
          </span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 md:gap-4 p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-sm">
        <div className="flex gap-2 overflow-x-auto w-full lg:w-auto pb-1 text-xs scrollbar-none">
          {[
            { id: "all", label: "همه مخاطبان", count: customers.length },
            { id: "vip", label: "💎 VIP الماس", count: totalVipCount },
            { id: "active", label: "🟢 خریداران فعال", count: totalActiveCount },
            {
              id: "prospect",
              label: "🟡 در حال مذاکره",
              count: customers.filter((c) => c.lifecycle_stage === "prospect").length,
            },
            {
              id: "lead",
              label: "⚪ سرنخ‌ها",
              count: customers.filter((c) => c.lifecycle_stage === "lead").length,
            },
            {
              id: "at_risk",
              label: "🔴 ریسک ریزش",
              count: customers.filter((c) => c.lifecycle_stage === "at_risk").length,
            },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedStage(st.id);
              }}
              className={
                "px-3.5 py-2 rounded-2xl font-bold transition whitespace-nowrap cursor-pointer " +
                (selectedStage === st.id
                  ? "bg-[var(--accent-blue)] text-white shadow-md"
                  : "bg-[var(--input-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]")
              }
            >
              {st.label} ({st.count})
            </button>
          ))}
        </div>

        <div className="w-full lg:w-72">
          <input
            type="text"
            placeholder="🔍 جستجو در نام، موبایل، شهر..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full p-2.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-bold outline-none focus:border-[var(--accent-blue)]"
          />
        </div>
      </div>

      <div className="bg-[var(--modal-bg)] p-4 sm:p-6 rounded-3xl border border-[var(--card-border)] shadow-xl overflow-x-auto">
        <table className="w-full text-right text-xs border-collapse min-w-[860px]">
          <thead>
            <tr className="border-b border-[var(--card-border)] text-[var(--text-secondary)] font-black pb-3">
              <th className="p-3.5">نام و نام خانوادگی</th>
              <th className="p-3.5">شماره تماس</th>
              <th className="p-3.5 text-center">مرحله چرخه عمر</th>
              <th className="p-3.5">حجم خرید قطعی (LTV)</th>
              <th className="p-3.5">موجودی کیف پول</th>
              <th className="p-3.5">موقعیت مکانی</th>
              <th className="p-3.5 text-center">عملیات CRM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--card-border)] font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">
                  در حال بارگذاری پایگاه داده مخاطبان CRM...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">
                  مخاطبی در این دسته‌بندی یافت نشد.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const wBal = Number(c.wallet_balance || 0);
                const locLabel =
                  c.province && c.city
                    ? `${c.province}، ${c.city}`
                    : c.province || c.city || "ثبت نشده";
                return (
                  <tr key={c.id} className="hover:bg-[var(--input-bg)]/60 transition">
                    <td className="p-3.5">
                      <div className="font-black text-[var(--text-primary)]">{c.full_name}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(c.tags || []).map((t, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-[var(--input-bg)] border border-[var(--card-border)] text-[9px] text-[var(--text-secondary)]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td
                      className="p-3.5 font-mono text-[var(--accent-blue)] font-bold"
                      dir="ltr"
                    >
                      {c.phone}
                    </td>
                    <td className="p-3.5 text-center">{getStageBadge(c.lifecycle_stage)}</td>
                    <td className="p-3.5 font-mono">
                      <div className="font-black text-emerald-600 dark:text-emerald-400">
                        {(c.total_spent || 0).toLocaleString("fa-IR")} ت ({c.order_count || 0} فاکتور)
                      </div>
                      {Number(c.pending_amount || 0) > 0 && (
                        <div className="text-[10px] text-amber-500 mt-0.5">
                          سبد معلق: {Number(c.pending_amount).toLocaleString("fa-IR")} ت
                        </div>
                      )}
                    </td>
                    <td className="p-3.5 font-mono">
                      <span
                        className={
                          "px-2.5 py-1 rounded-xl font-black " +
                          (wBal > 0
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-[var(--input-bg)] text-[var(--text-secondary)]")
                        }
                      >
                        {wBal.toLocaleString("fa-IR")} ت
                      </span>
                    </td>
                    <td className="p-3.5 text-[var(--text-secondary)] font-medium">
                      {locLabel}
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenWalletModal(c)}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 font-bold text-[11px] transition cursor-pointer whitespace-nowrap"
                          title="شارژ یا کسر اعتبار کیف پول مشتری"
                        >
                          👛 کیف پول
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenRewardModal(c)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 hover:bg-amber-500 hover:text-slate-950 font-bold text-[11px] transition cursor-pointer whitespace-nowrap"
                          title="ارسال پیامک و کد تخفیف"
                        >
                          🎁 کوپن
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditCustomer(c)}
                          className="px-2.5 py-1.5 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] font-bold text-[11px] transition cursor-pointer whitespace-nowrap"
                          title="ویرایش پرونده"
                        >
                          ✏️ پرونده
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteCustomer(c)}
                          className="p-1.5 px-2 rounded-xl bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 border border-rose-500/20 text-[11px] transition cursor-pointer"
                          title="حذف از CRM"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* مودال شارژ یا تعدیل اعتبار کیف پول مشتری */}
      {walletModalCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingWallet)
              setWalletModalCustomer(null);
          }}
        >
          <div className="max-w-md w-full p-6 rounded-3xl bg-[var(--modal-bg)] border border-emerald-500/40 space-y-5 text-xs text-[var(--text-primary)] shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--card-border)] pb-3">
              <div>
                <h3 className="font-black text-sm text-emerald-400">
                  👛 مدیریت کیف پول: {walletModalCustomer.full_name}
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  موجودی فعلی:{" "}
                  <strong className="font-mono text-emerald-400">
                    {Number(walletModalCustomer.wallet_balance || 0).toLocaleString("fa-IR")} تومان
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalletModalCustomer(null)}
                className="w-8 h-8 rounded-xl bg-[var(--input-bg)] flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitWalletAdjustment} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-black">
                <button
                  type="button"
                  onClick={() => setWalletActionType("credit")}
                  className={
                    "py-2.5 rounded-xl transition cursor-pointer " +
                    (walletActionType === "credit"
                      ? "bg-emerald-600 text-white shadow"
                      : "text-[var(--text-secondary)]")
                  }
                >
                  ➕ افزایش اعتبار (شارژ)
                </button>
                <button
                  type="button"
                  onClick={() => setWalletActionType("debit")}
                  className={
                    "py-2.5 rounded-xl transition cursor-pointer " +
                    (walletActionType === "debit"
                      ? "bg-rose-600 text-white shadow"
                      : "text-[var(--text-secondary)]")
                  }
                >
                  ➖ کسر اعتبار
                </button>
              </div>

              <div>
                <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                  مبلغ (تومان) *
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={1000}
                  value={walletAmountInput}
                  onChange={(e) =>
                    setWalletAmountInput(
                      e.target.value === "" ? "" : Number(e.target.value)
                    )
                  }
                  className="w-full p-3.5 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-black text-center text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                  شرح / بابت تراکنش:
                </label>
                <input
                  type="text"
                  required
                  value={walletReasonInput}
                  onChange={(e) => setWalletReasonInput(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none"
                />
              </div>

              {walletActionType === "credit" && (
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={walletSendSms}
                    onChange={(e) => setWalletSendSms(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                  <span>ارسال پیامک اطلاع‌رسانی شارژ کیف پول به مشتری</span>
                </label>
              )}

              <button
                type="submit"
                disabled={savingWallet}
                className={
                  "w-full py-3.5 rounded-2xl text-white font-black text-xs shadow-xl cursor-pointer transition disabled:opacity-50 " +
                  (walletActionType === "credit"
                    ? "bg-emerald-600 hover:bg-emerald-500"
                    : "bg-rose-600 hover:bg-rose-500")
                }
              >
                {savingWallet
                  ? "در حال اعمال..."
                  : walletActionType === "credit"
                  ? "✓ تایید و شارژ کیف پول مشتری"
                  : "✓ تایید و کسر از کیف پول"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* مودال ثبت و ویرایش کامل پرونده مشتری */}
      {isModalOpen && editingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setIsModalOpen(false);
          }}
        >
          <div className="max-w-xl w-full p-5 sm:p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] space-y-5 text-xs text-[var(--text-primary)] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[var(--card-border)] pb-3">
              <h3 className="font-black text-sm text-[var(--accent-blue)]">
                {editingCustomer.id ? "✏️ ویرایش پرونده مشتری در CRM" : "➕ ثبت پرونده مشتری جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-[var(--input-bg)] flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    نام و نام خانوادگی *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCustomer.full_name || ""}
                    onChange={(e) =>
                      setEditingCustomer({ ...editingCustomer, full_name: e.target.value })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-[var(--accent-blue)]"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    شماره تلفن همراه (۱۱ رقم) *
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    maxLength={11}
                    placeholder="0912..."
                    value={editingCustomer.phone || ""}
                    onChange={(e) =>
                      setEditingCustomer({
                        ...editingCustomer,
                        phone: cleanDigitsInput(e.target.value),
                      })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold text-center outline-none focus:border-[var(--accent-blue)]"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    پست الکترونیک (ایمیل)
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={editingCustomer.email || ""}
                    onChange={(e) =>
                      setEditingCustomer({ ...editingCustomer, email: e.target.value })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    مرحله چرخه عمر مخاطب
                  </label>
                  <select
                    value={editingCustomer.lifecycle_stage || "lead"}
                    onChange={(e) =>
                      setEditingCustomer({
                        ...editingCustomer,
                        lifecycle_stage: e.target.value as any,
                      })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                  >
                    <option value="lead">⚪ سرنخ اولیه (Lead)</option>
                    <option value="prospect">🟡 در حال مشاوره و مذاکره (Prospect)</option>
                    <option value="active">🟢 خریدار عادی و فعال (Active)</option>
                    <option value="vip">💎 مشتری ویژه الماس (VIP)</option>
                    <option value="at_risk">🔴 در معرض ریزش (At Risk)</option>
                  </select>
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    استان
                  </label>
                  <select
                    value={activeEditProvince}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      const nextCities = nextProv ? IRAN_PROVINCES_CITIES[nextProv] || [] : [];
                      setEditingCustomer({
                        ...editingCustomer,
                        province: nextProv,
                        city: nextCities[0] || "",
                      });
                    }}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                  >
                    <option value="">-- انتخاب استان --</option>
                    {provinceList.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    شهرستان / شهر
                  </label>
                  {availableCitiesForProvince.length > 0 ? (
                    <select
                      value={editingCustomer.city || ""}
                      onChange={(e) =>
                        setEditingCustomer({ ...editingCustomer, city: e.target.value })
                      }
                      className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                    >
                      {availableCitiesForProvince.map((ct) => (
                        <option key={ct} value={ct}>
                          {ct}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={editingCustomer.city || ""}
                      onChange={(e) =>
                        setEditingCustomer({ ...editingCustomer, city: e.target.value })
                      }
                      placeholder="نام شهر..."
                      className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    کد پستی (۱۰ رقم)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={10}
                    value={editingCustomer.postal_code || ""}
                    onChange={(e) =>
                      setEditingCustomer({
                        ...editingCustomer,
                        postal_code: cleanDigitsInput(e.target.value),
                      })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    برچسب‌ها (با ویرگول جدا کنید)
                  </label>
                  <input
                    type="text"
                    placeholder="مثلاً: خریدار وفادار، همکار"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    نشانی دقیق پستی
                  </label>
                  <textarea
                    rows={2}
                    value={editingCustomer.address || ""}
                    onChange={(e) =>
                      setEditingCustomer({ ...editingCustomer, address: e.target.value })
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] outline-none leading-relaxed"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    یادداشت‌های محرمانه داخلی کارشناس فروش:
                  </label>
                  <textarea
                    rows={3}
                    value={editingCustomer.internal_notes || ""}
                    onChange={(e) =>
                      setEditingCustomer({
                        ...editingCustomer,
                        internal_notes: e.target.value,
                      })
                    }
                    placeholder="شرح تماس، نیازمندی‌ها، کالاهای مورد علاقه مشتری..."
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] outline-none leading-relaxed"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 rounded-2xl bg-[var(--accent-blue)] text-white font-black text-xs hover:opacity-90 shadow-xl cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? "در حال ذخیره‌سازی در پایگاه داده..."
                  : "💾 ذخیره پرونده در دیتابیس CRM"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* مودال ساخت کوپن اختصاصی و ارسال پیامک به مشتری */}
      {isSmsModalOpen && activeSmsCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !sendingSms) setIsSmsModalOpen(false);
          }}
        >
          <div className="max-w-md w-full p-5 sm:p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] space-y-5 text-xs text-[var(--text-primary)] shadow-2xl">
            <div className="flex justify-between items-center border-b border-[var(--card-border)] pb-3">
              <div>
                <h3 className="font-black text-sm text-[var(--accent-blue)]">
                  🎁 پاداش و کد تخفیف اختصاصی: {activeSmsCustomer.full_name}
                </h3>
                <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                  گیرنده: {activeSmsCustomer.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSmsModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-[var(--input-bg)] flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendSmsAndCreateCoupon} className="space-y-4">
              <div>
                <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                  کد تخفیف اختصاصی تولیدشده:
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={rewardCouponCode}
                  onChange={(e) =>
                    setRewardCouponCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "")
                    )
                  }
                  className="w-full p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 font-mono font-black text-amber-500 outline-none focus:border-amber-500 text-center text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    نوع تخفیف:
                  </label>
                  <select
                    value={rewardDiscountType}
                    onChange={(e) =>
                      setRewardDiscountType(e.target.value as "percent" | "fixed")
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none cursor-pointer"
                  >
                    <option value="percent">درصدی (%)</option>
                    <option value="fixed">مبلغ ثابت (تومان)</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    مقدار تخفیف:
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={rewardDiscountValue}
                    onChange={(e) =>
                      setRewardDiscountValue(
                        e.target.value === "" ? "" : Number(e.target.value)
                      )
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-black outline-none"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    مدت اعتبار (روز):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={rewardExpireDays}
                    onChange={(e) => setRewardExpireDays(Math.max(1, Number(e.target.value)))}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                    حداقل خرید (تومان):
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rewardMinPurchase}
                    onChange={(e) =>
                      setRewardMinPurchase(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1.5 font-bold text-[var(--text-secondary)]">
                  متن پیامک ارسالی:
                </label>
                <textarea
                  rows={4}
                  required
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] outline-none leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={sendingSms}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-xs hover:opacity-90 shadow-xl cursor-pointer disabled:opacity-50"
              >
                {sendingSms
                  ? "در حال ثبت کوپن و ارسال پیامک..."
                  : "ثبت کوپن در دیتابیس و ارسال پیامک 🚀"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}