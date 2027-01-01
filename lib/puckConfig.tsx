import React, { useState, useEffect } from "react";
import { DropZone, type Config } from "@measured/puck";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Hero3DCanvas from "@/components/3d/Hero3DCanvas";
import ProductPerspectiveSlider from "@/components/ProductPerspectiveSlider";
import ProductList from "@/components/ProductList";
import ProductExplodedView from "@/components/ProductExplodedView";
import { productService, Product } from "@/services/productService";

// کامپوننت انتخابگر رنگ سفارشی بازگردانی‌شده
const ColorPickerCustomField = ({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
}) => {
  const currentColor = value && value.startsWith("#") ? value : "#07090e";

  return (
    <div className="w-full my-3 space-y-1.5 font-sans" dir="rtl">
      {label && (
        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
          {label}
        </label>
      )}
      <div
        className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
        dir="ltr"
      >
        <input
          type="color"
          value={currentColor}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer p-0 shrink-0 bg-transparent"
        />
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#07090e یا transparent"
          className="w-full bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none px-2 text-right"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            title="حذف رنگ"
            className="px-1.5 py-1 text-[10px] font-bold text-rose-500 hover:bg-rose-500/15 rounded-md cursor-pointer shrink-0"
          >
            ✕
          </button>
        ) : null}
      </div>
    </div>
  );
};

export type ComponentProps = {
  GlobalHeaderMount: {};
  GlobalFooterMount: {};
  HeaderCapsuleBar: {
    brandText: string;
    logoUrl: string;
    logoWidth: number;
    logoHeight: number;
    menuItems?: Array<{ title: string; url: string; badge?: string }>;
    menu1Text?: string;
    menu1Url?: string;
    menu2Text?: string;
    menu2Url?: string;
    menu3Text?: string;
    menu3Url?: string;
    menu4Text?: string;
    menu4Url?: string;
    menu5Text?: string;
    menu5Url?: string;
    showCart: boolean;
    showTheme: boolean;
    showUser: boolean;
    capsuleBg: string;
    capsuleBorder: string;
  };
  NativeHero3D: {
    topBadge: string;
    badgeColor: string;
    title: string;
    titleSize: number;
    subtitle: string;
    bgColor: string;
  };
  NativePerspectiveSlider: {
    sectionTitle: string;
    sectionSubtitle: string;
  };
  NativeProductCatalog: {
    heading: string;
    subtitle: string;
    limit: number;
  };
  NativeExplodedView: {
    productTitle: string;
    sectionTitle: string;
  };
  RichTextBlock: {
    title: string;
    content: string;
    bgColor: string;
  };
  FeaturesGridBlock: {
    heading: string;
    col1Title: string;
    col1Desc: string;
    col2Title: string;
    col2Desc: string;
    col3Title: string;
    col3Desc: string;
    bgColor: string;
  };
  GlobalFooterBlock: {
    footerLogoUrl: string;
    brandTitle: string;
    brandSubtitle: string;
    brandDesc: string;
    supportPhone: string;
    supportEmail: string;
    warehouseAddress: string;
    workingHours: string;
    enamadCode: string;
    copyrightText: string;
    footerBg: string;
  };
  VideoShowcaseBlock: {
    badge: string;
    heading: string;
    subtitle: string;
    videoUrl: string;
    posterUrl: string;
    aspectRatio: "16/9" | "4/3" | "21/9";
    autoplay: boolean;
    ctaText: string;
    ctaUrl: string;
    bgColor: string;
  };
  FaqAccordionBlock: {
    badge: string;
    heading: string;
    subtitle: string;
    items: Array<{ question: string; answer: string }>;
    bgColor: string;
  };
  ContactFormBlock: {
    badge: string;
    heading: string;
    subtitle: string;
    submitText: string;
    successMessage: string;
    showPhoneCard: boolean;
    supportPhone: string;
    workingHours: string;
    bgColor: string;
  };
  BenefitsStripBlock: {
    heading: string;
    subtitle: string;
    columns: "2" | "3" | "4";
    items: Array<{ icon: string; title: string; description: string; badge?: string }>;
    bgColor: string;
  };
  SectionContainer: {
    maxWidth: "full" | "7xl" | "5xl" | "3xl";
    bgColor: string;
    bgGradient: string;
    bgImage: string;
    overlayOpacity: number;
    glassEffect: boolean;
    paddingTop: number;
    paddingBottom: number;
    paddingX: number;
    borderRadius: number;
    borderColor: string;
    minHeight: number;
    textAlign: "right" | "center" | "left";
    customClass: string;
  };
  ColumnsGrid: {
    layout: "1-1" | "2-1" | "1-2" | "1-1-1" | "1-1-1-1";
    gap: number;
    verticalAlign: "start" | "center" | "stretch";
    paddingY: number;
    maxWidth: "full" | "7xl" | "5xl";
    reverseOnMobile: boolean;
  };
  SpacerDivider: {
    height: number;
    showLine: boolean;
    lineColor: string;
    lineStyle: "solid" | "dashed" | "gradient";
  };
  HeadingBlock: {
    badge: string;
    text: string;
    tag: "h1" | "h2" | "h3" | "h4";
    fontSize: number;
    align: "right" | "center" | "left";
    color: string;
    gradientText: boolean;
    marginBottom: number;
  };
  TextBlock: {
    content: string;
    fontSize: number;
    align: "right" | "center" | "left" | "justify";
    color: string;
    bgColor: string;
    padding: number;
    borderRadius: number;
    maxWidth: "full" | "4xl" | "2xl";
  };
  ButtonGroupBlock: {
    align: "right" | "center" | "left";
    gap: number;
    buttons: Array<{
      label: string;
      url: string;
      variant: "primary" | "emerald" | "outline" | "glass" | "rose";
      size: "sm" | "md" | "lg";
      icon?: string;
      openInNewTab?: boolean;
    }>;
  };
  ImageBannerBlock: {
    imageUrl: string;
    alt: string;
    caption: string;
    linkUrl: string;
    height: number;
    objectFit: "cover" | "contain";
    borderRadius: number;
    overlayTitle: string;
    overlaySubtitle: string;
    overlayCtaText: string;
    overlayCtaUrl: string;
  };
  GallerySliderBlock: {
    heading: string;
    mode: "slider" | "grid-2" | "grid-3" | "grid-4";
    aspectRatio: "16/9" | "4/3" | "1/1";
    borderRadius: number;
    items: Array<{ imageUrl: string; title: string; caption?: string; linkUrl?: string }>;
  };
  FlexibleCardsBlock: {
    heading: string;
    subtitle: string;
    columns: "2" | "3" | "4";
    cardStyle: "solid" | "glass" | "bordered";
    items: Array<{
      icon?: string;
      imageUrl?: string;
      badge?: string;
      title: string;
      priceText?: string;
      description: string;
      featuresText?: string;
      ctaText?: string;
      ctaUrl?: string;
      highlighted?: boolean;
    }>;
    bgColor: string;
  };
  SmartProductShowcase: {
    badge: string;
    heading: string;
    subtitle: string;
    categoryFilter: string;
    onlyDiscounted: boolean;
    limit: number;
    columns: "2" | "3" | "4";
    ctaText: string;
    ctaUrl: string;
    bgColor: string;
  };
  CountdownOfferBlock: {
    badge: string;
    heading: string;
    subtitle: string;
    endDateIso: string;
    couponCode: string;
    ctaText: string;
    ctaUrl: string;
    bgGradient: string;
    bgImage: string;
  };
  TestimonialsBlock: {
    badge: string;
    heading: string;
    subtitle: string;
    columns: "2" | "3";
    items: Array<{ name: string; role: string; rating: number; quote: string }>;
    bgColor: string;
  };
  CustomCodeBlock: {
    label: string;
    html: string;
    css: string;
    containerWidth: "full" | "7xl" | "5xl";
    paddingY: number;
  };
};

export type RootProps = {
  title?: string;
  pageBg?: string;
  textColor?: string;
  customCss?: string;
};

function PuckProductListWrapper({ limit }: { limit?: number }) {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    productService.getAll().then((data) => {
      if (data) setProducts(limit ? data.slice(0, limit) : data);
    });
  }, [limit]);
  return <ProductList initialProducts={products} />;
}


function toSafeMediaSrc(rawUrl?: string): string {
  const u = String(rawUrl || "").trim();
  if (!u) return "";
  if (u.includes(".supabase.co/")) {
    return "/api/media-proxy?url=" + encodeURIComponent(u);
  }
  return u;
}

function resolveVideoEmbed(rawUrl?: string): { kind: "iframe" | "video" | "empty"; src: string } {
  const u = String(rawUrl || "").trim();
  if (!u) return { kind: "empty", src: "" };

  const ytMatch = u.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i
  );
  if (ytMatch && ytMatch[1]) {
    return { kind: "iframe", src: "https://www.youtube.com/embed/" + ytMatch[1] };
  }

  const aparatMatch = u.match(/aparat\.com\/(?:v\/|video\/video\/embed\/videohash\/)([A-Za-z0-9_-]{3,20})/i);
  if (aparatMatch && aparatMatch[1]) {
    return {
      kind: "iframe",
      src: "https://www.aparat.com/video/video/embed/videohash/" + aparatMatch[1] + "/vt/frame",
    };
  }

  if (/^https?:\/\//i.test(u) || u.startsWith("/")) {
    return { kind: "video", src: toSafeMediaSrc(u) };
  }

  return { kind: "empty", src: "" };
}

function PuckVideoShowcase(props: ComponentProps["VideoShowcaseBlock"]) {
  const resolved = resolveVideoEmbed(props.videoUrl);
  const aspectClass =
    props.aspectRatio === "4/3"
      ? "aspect-[4/3]"
      : props.aspectRatio === "21/9"
      ? "aspect-[21/9]"
      : "aspect-video";

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12 font-sans select-text text-[var(--text-primary)]"
      dir="rtl"
    >
      <div className="rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-2xl p-5 sm:p-8 space-y-6">
        <div className="text-center max-w-3xl mx-auto space-y-2.5">
          {props.badge && (
            <span className="inline-block px-3.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-black">
              {props.badge}
            </span>
          )}
          {props.heading && (
            <h2 className="text-xl sm:text-3xl font-black text-[var(--text-primary)] leading-tight">
              {props.heading}
            </h2>
          )}
          {props.subtitle && (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-bold">
              {props.subtitle}
            </p>
          )}
        </div>

        <div
          className={
            "w-full rounded-2xl overflow-hidden border border-[var(--card-border)] bg-black/80 shadow-xl " +
            aspectClass
          }
        >
          {resolved.kind === "iframe" ? (
            <iframe
              src={resolved.src}
              title={props.heading || "ویدیو"}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : resolved.kind === "video" ? (
            <video
              src={resolved.src}
              poster={toSafeMediaSrc(props.posterUrl) || undefined}
              controls
              playsInline
              autoPlay={Boolean(props.autoplay)}
              muted={Boolean(props.autoplay)}
              loop={Boolean(props.autoplay)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2">
              <span className="text-4xl">🎬</span>
              <p className="text-xs font-bold">
                لینک مستقیم ویدیو (MP4/WebM) یا آدرس آپارات / یوتیوب را در ستون تنظیمات وارد کنید.
              </p>
            </div>
          )}
        </div>

        {props.ctaText && props.ctaUrl && (
          <div className="flex justify-center pt-1">
            <Link
              href={props.ctaUrl}
              className="px-6 py-3 rounded-2xl bg-[var(--accent-blue)] hover:opacity-95 text-white text-xs sm:text-sm font-black shadow-lg transition"
            >
              {props.ctaText} ←
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function PuckFaqAccordion(props: ComponentProps["FaqAccordionBlock"]) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const items = Array.isArray(props.items) ? props.items : [];

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12 font-sans select-text text-[var(--text-primary)]"
      dir="rtl"
    >
      <div className="rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl p-5 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          {props.badge && (
            <span className="inline-block px-3.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-black">
              {props.badge}
            </span>
          )}
          {props.heading && (
            <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">
              {props.heading}
            </h2>
          )}
          {props.subtitle && (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-bold">
              {props.subtitle}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] overflow-hidden transition"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-3 p-4 text-right font-black text-xs sm:text-sm text-[var(--text-primary)] cursor-pointer hover:text-[var(--accent-blue)] transition"
                >
                  <span>{item.question}</span>
                  <span
                    className={
                      "w-7 h-7 rounded-xl bg-[var(--modal-bg)] border border-[var(--card-border)] flex items-center justify-center text-xs shrink-0 transition-transform " +
                      (isOpen ? "rotate-180 text-[var(--accent-blue)]" : "")
                    }
                  >
                    ▾
                  </span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-bold border-t border-[var(--card-border)]/60 whitespace-pre-line">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PuckContactForm(props: ComponentProps["ContactFormBlock"]) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !message.trim()) {
      setErrorMsg("لطفاً نام، شماره تماس و متن پیام را وارد کنید.");
      return;
    }
    if (!consent) {
      setErrorMsg("لطفاً موافقت با سیاست حفظ حریم خصوصی را تایید نمایید.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          subject: subject.trim() || "پیام از فرم صفحه‌ساز",
          message: message.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success !== false) {
        setSent(true);
        setFullName("");
        setPhone("");
        setSubject("");
        setMessage("");
        setConsent(false);
      } else {
        setErrorMsg(json.message || "خطا در ارسال پیام. لطفاً مجدداً تلاش کنید.");
      }
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 font-sans select-text text-[var(--text-primary)]"
      dir="rtl"
    >
      <div className="rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-2xl p-5 sm:p-8">
        <div className={"grid grid-cols-1 gap-6 items-start " + (props.showPhoneCard ? "lg:grid-cols-12" : "")}>
          <div className={props.showPhoneCard ? "lg:col-span-5 space-y-4" : "space-y-2 text-center mb-2"}>
            {props.badge && (
              <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black">
                {props.badge}
              </span>
            )}
            {props.heading && (
              <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] leading-tight">
                {props.heading}
              </h2>
            )}
            {props.subtitle && (
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-bold">
                {props.subtitle}
              </p>
            )}
            {props.showPhoneCard && (
              <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] space-y-2.5 text-xs">
                {props.supportPhone && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)] font-bold">📞 تلفن پشتیبانی:</span>
                    <a
                      href={"tel:" + props.supportPhone}
                      dir="ltr"
                      className="font-mono font-black text-[var(--accent-blue)] hover:underline"
                    >
                      {props.supportPhone}
                    </a>
                  </div>
                )}
                {props.workingHours && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)] font-bold">🕒 ساعات پاسخگویی:</span>
                    <span className="font-bold text-[var(--text-primary)]">{props.workingHours}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={props.showPhoneCard ? "lg:col-span-7" : "max-w-2xl mx-auto w-full"}>
            {sent ? (
              <div className="p-6 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-center space-y-3">
                <div className="text-3xl">✅</div>
                <p className="text-sm font-black text-emerald-400">
                  {props.successMessage || "پیام شما با موفقیت ثبت شد. همکاران ما در اسرع وقت با شما تماس می‌گیرند."}
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] text-xs font-bold cursor-pointer"
                >
                  ارسال پیام جدید
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 font-bold">
                    {errorMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="نام و نام خانوادگی *"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-[var(--accent-blue)]"
                  />
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    placeholder="09xxxxxxxxx *"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-mono font-bold outline-none focus:border-[var(--accent-blue)] text-right"
                  />
                </div>
                <input
                  type="text"
                  placeholder="موضوع پیام (اختیاری)"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-[var(--accent-blue)]"
                />
                <textarea
                  rows={4}
                  required
                  placeholder="متن پیام یا درخواست مشاوره خود را بنویسید... *"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--card-border)] font-bold outline-none focus:border-[var(--accent-blue)] resize-y"
                />
                <label className="flex items-center gap-2 font-bold text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer"
                  />
                  <span>با قوانین و سیاست حفظ حریم خصوصی برای پاسخگویی به پیام موافقم.</span>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-[var(--accent-blue)] hover:opacity-95 text-white font-black shadow-lg cursor-pointer transition disabled:opacity-50"
                >
                  {submitting ? "در حال ارسال..." : props.submitText || "ارسال پیام به پشتیبانی"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function PuckBenefitsStrip(props: ComponentProps["BenefitsStripBlock"]) {
  const items = Array.isArray(props.items) ? props.items : [];
  const gridCols =
    props.columns === "2"
      ? "grid-cols-1 sm:grid-cols-2"
      : props.columns === "3"
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10 font-sans select-text text-[var(--text-primary)] space-y-6"
      dir="rtl"
    >
      {(props.heading || props.subtitle) && (
        <div className="text-center max-w-3xl mx-auto space-y-2">
          {props.heading && (
            <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">
              {props.heading}
            </h2>
          )}
          {props.subtitle && (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-bold">
              {props.subtitle}
            </p>
          )}
        </div>
      )}

      <div className={"grid gap-4 " + gridCols}>
        {items.map((item, idx) => (
          <div
            key={idx}
            className="p-5 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-lg hover:border-[var(--accent-blue)]/60 transition space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-xl">
                {item.icon || "✨"}
              </div>
              {item.badge && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-black">
                  {item.badge}
                </span>
              )}
            </div>
            <h3 className="font-black text-sm text-[var(--text-primary)]">{item.title}</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-bold">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}


function MediaUploaderCustomField({
  label,
  value,
  onChange,
  accept = "image/*",
  placeholder = "لینک تصویر را وارد کنید یا مستقیم آپلود نمایید...",
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  accept?: string;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const inputId = "puck-media-" + (label || "file").replace(/[^a-zA-Z0-9؀-ۿ]/g, "") + "-" + accept.length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      const url = json.url || json.data?.url || json.publicUrl || json.fileUrl || "";
      if (res.ok && url) {
        onChange(String(url));
      } else {
        setUploadErr(json.message || "خطا در آپلود فایل.");
      }
    } catch {
      setUploadErr("خطا در ارتباط با سرور آپلود.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const isVideo = /\.(mp4|webm)(\?|$)/i.test(String(value || ''));

  return (
    <div className="w-full my-3 space-y-2 font-sans" dir="rtl">
      {label && (
        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
          {label}
        </label>
      )}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          dir="ltr"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-none"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="px-2 py-2 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-black cursor-pointer shrink-0"
            title="پاک کردن"
          >
            ✕
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <label
          htmlFor={inputId}
          className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-[11px] font-black cursor-pointer transition inline-flex items-center gap-1.5"
        >
          <span>{uploading ? "⏳ در حال آپلود..." : "📤 آپلود مستقیم از سیستم"}</span>
        </label>
        <input
          id={inputId}
          type="file"
          accept={accept}
          disabled={uploading}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
      {uploadErr ? <div className="text-[11px] font-bold text-rose-500">{uploadErr}</div> : null}
      {value && !isVideo ? (
        <div className="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-black/20 max-h-28 flex items-center justify-center">
          <img
            src={toSafeMediaSrc(value)}
            alt="پیش‌نمایش"
            className="max-h-28 w-full object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

function sanitizeSafeHtml(rawHtml: string): string {
  return String(rawHtml || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

function PuckSectionContainer(props: ComponentProps["SectionContainer"]) {
  const maxW =
    props.maxWidth === "full"
      ? "w-full"
      : props.maxWidth === "5xl"
      ? "max-w-5xl mx-auto"
      : props.maxWidth === "3xl"
      ? "max-w-3xl mx-auto"
      : "max-w-7xl mx-auto";

  const alignCls =
    props.textAlign === "center"
      ? "text-center"
      : props.textAlign === "left"
      ? "text-left"
      : "text-right";

  const bgImageSafe = toSafeMediaSrc(props.bgImage);
  const bgStyle: React.CSSProperties = {
    paddingTop: (props.paddingTop ?? 32) + "px",
    paddingBottom: (props.paddingBottom ?? 32) + "px",
    paddingLeft: (props.paddingX ?? 20) + "px",
    paddingRight: (props.paddingX ?? 20) + "px",
    borderRadius: (props.borderRadius ?? 24) + "px",
    minHeight: props.minHeight ? props.minHeight + "px" : undefined,
    backgroundColor: props.bgColor || undefined,
    backgroundImage: props.bgGradient
      ? props.bgGradient
      : bgImageSafe
      ? `url("${bgImageSafe}")`
      : undefined,
    backgroundSize: bgImageSafe ? "cover" : undefined,
    backgroundPosition: bgImageSafe ? "center" : undefined,
    borderColor: props.borderColor || undefined,
    borderWidth: props.borderColor ? "1px" : undefined,
    borderStyle: props.borderColor ? "solid" : undefined,
  };

  return (
    <section className={"px-3 sm:px-5 my-4 font-sans select-text " + maxW} dir="rtl">
      <div
        style={bgStyle}
        className={
          "relative overflow-hidden transition-all " +
          alignCls +
          " " +
          (props.glassEffect
            ? "axon-liquid-glass-surface border border-sky-500/25 shadow-2xl backdrop-blur-xl "
            : "") +
          (props.customClass || "")
        }
      >
        {bgImageSafe && Number(props.overlayOpacity || 0) > 0 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: `rgba(0,0,0,${Math.min(0.95, Math.max(0, Number(props.overlayOpacity) / 100))})`,
            }}
          />
        )}
        <div className="relative z-10 w-full">
          <DropZone zone="content" />
        </div>
      </div>
    </section>
  );
}

function PuckColumnsGrid(props: ComponentProps["ColumnsGrid"]) {
  const maxW =
    props.maxWidth === "full"
      ? "w-full"
      : props.maxWidth === "5xl"
      ? "max-w-5xl mx-auto"
      : "max-w-7xl mx-auto";
  const alignCls =
    props.verticalAlign === "center"
      ? "items-center"
      : props.verticalAlign === "start"
      ? "items-start"
      : "items-stretch";
  const gapPx = Number(props.gap ?? 20);
  const pyPx = Number(props.paddingY ?? 12);

  return (
    <div
      style={{ paddingTop: pyPx + "px", paddingBottom: pyPx + "px" }}
      className={"px-3 sm:px-5 font-sans select-text " + maxW}
      dir="rtl"
    >
      {props.layout === "2-1" ? (
        <div style={{ gap: gapPx + "px" }} className={"grid grid-cols-1 md:grid-cols-12 " + alignCls}>
          <div className={"md:col-span-8 min-w-0 " + (props.reverseOnMobile ? "order-2 md:order-1" : "")}>
            <DropZone zone="col-1" />
          </div>
          <div className={"md:col-span-4 min-w-0 " + (props.reverseOnMobile ? "order-1 md:order-2" : "")}>
            <DropZone zone="col-2" />
          </div>
        </div>
      ) : props.layout === "1-2" ? (
        <div style={{ gap: gapPx + "px" }} className={"grid grid-cols-1 md:grid-cols-12 " + alignCls}>
          <div className={"md:col-span-4 min-w-0 " + (props.reverseOnMobile ? "order-2 md:order-1" : "")}>
            <DropZone zone="col-1" />
          </div>
          <div className={"md:col-span-8 min-w-0 " + (props.reverseOnMobile ? "order-1 md:order-2" : "")}>
            <DropZone zone="col-2" />
          </div>
        </div>
      ) : props.layout === "1-1-1" ? (
        <div style={{ gap: gapPx + "px" }} className={"grid grid-cols-1 md:grid-cols-3 " + alignCls}>
          <div className="min-w-0"><DropZone zone="col-1" /></div>
          <div className="min-w-0"><DropZone zone="col-2" /></div>
          <div className="min-w-0"><DropZone zone="col-3" /></div>
        </div>
      ) : props.layout === "1-1-1-1" ? (
        <div style={{ gap: gapPx + "px" }} className={"grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 " + alignCls}>
          <div className="min-w-0"><DropZone zone="col-1" /></div>
          <div className="min-w-0"><DropZone zone="col-2" /></div>
          <div className="min-w-0"><DropZone zone="col-3" /></div>
          <div className="min-w-0"><DropZone zone="col-4" /></div>
        </div>
      ) : (
        <div style={{ gap: gapPx + "px" }} className={"grid grid-cols-1 md:grid-cols-2 " + alignCls}>
          <div className={"min-w-0 " + (props.reverseOnMobile ? "order-2 md:order-1" : "")}>
            <DropZone zone="col-1" />
          </div>
          <div className={"min-w-0 " + (props.reverseOnMobile ? "order-1 md:order-2" : "")}>
            <DropZone zone="col-2" />
          </div>
        </div>
      )}
    </div>
  );
}

function PuckSpacerDivider(props: ComponentProps["SpacerDivider"]) {
  const h = Math.max(4, Number(props.height ?? 32));
  return (
    <div style={{ height: h + "px" }} className="w-full max-w-7xl mx-auto px-4 flex items-center justify-center">
      {props.showLine && (
        props.lineStyle === "gradient" ? (
          <div className="w-full h-px bg-gradient-to-r from-transparent via-sky-500/60 to-transparent" />
        ) : (
          <hr
            style={{
              borderColor: props.lineColor || "var(--card-border)",
              borderStyle: props.lineStyle === "dashed" ? "dashed" : "solid",
            }}
            className="w-full border-t"
          />
        )
      )}
    </div>
  );
}

function PuckHeading(props: ComponentProps["HeadingBlock"]) {
  const alignCls =
    props.align === "center"
      ? "text-center items-center"
      : props.align === "left"
      ? "text-left items-end"
      : "text-right items-start";
  const Tag = props.tag || "h2";
  const cls =
    "font-black leading-tight " +
    (props.gradientText
      ? "bg-gradient-to-l from-sky-400 via-blue-500 to-indigo-400 bg-clip-text text-transparent"
      : "");

  return (
    <div
      style={{ marginBottom: (props.marginBottom ?? 16) + "px" }}
      className={"w-full max-w-7xl mx-auto px-4 py-2 flex flex-col gap-2 font-sans select-text " + alignCls}
      dir="rtl"
    >
      {props.badge && (
        <span className="inline-block px-3.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-black">
          {props.badge}
        </span>
      )}
      <Tag
        style={{
          fontSize: (props.fontSize || 32) + "px",
          color: !props.gradientText && props.color ? props.color : undefined,
        }}
        className={cls}
      >
        {props.text}
      </Tag>
    </div>
  );
}

function PuckText(props: ComponentProps["TextBlock"]) {
  const maxW =
    props.maxWidth === "2xl"
      ? "max-w-2xl mx-auto"
      : props.maxWidth === "4xl"
      ? "max-w-4xl mx-auto"
      : "max-w-7xl mx-auto";
  const alignCls =
    props.align === "center"
      ? "text-center"
      : props.align === "left"
      ? "text-left"
      : props.align === "justify"
      ? "text-justify"
      : "text-right";

  return (
    <div className={"w-full px-4 py-2 font-sans select-text " + maxW} dir="rtl">
      <div
        style={{
          fontSize: (props.fontSize || 15) + "px",
          color: props.color || undefined,
          backgroundColor: props.bgColor || undefined,
          padding: props.padding ? props.padding + "px" : undefined,
          borderRadius: props.borderRadius ? props.borderRadius + "px" : undefined,
        }}
        className={"leading-8 font-bold whitespace-pre-line text-[var(--text-secondary)] " + alignCls}
      >
        {props.content}
      </div>
    </div>
  );
}

function PuckButtonGroup(props: ComponentProps["ButtonGroupBlock"]) {
  const justify =
    props.align === "center"
      ? "justify-center"
      : props.align === "left"
      ? "justify-end"
      : "justify-start";
  const list = Array.isArray(props.buttons) ? props.buttons : [];

  const getBtnClass = (variant: string, size: string) => {
    const sz =
      size === "lg"
        ? "px-7 py-3.5 text-sm"
        : size === "sm"
        ? "px-4 py-2 text-xs"
        : "px-5 py-2.5 text-xs sm:text-sm";
    const vr =
      variant === "emerald"
        ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg"
        : variant === "rose"
        ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg"
        : variant === "outline"
        ? "bg-transparent border-2 border-[var(--accent-blue)] text-[var(--accent-blue)] hover:bg-[var(--accent-blue)] hover:text-white"
        : variant === "glass"
        ? "bg-[var(--modal-bg)]/80 border border-[var(--card-border)] text-[var(--text-primary)] hover:border-[var(--accent-blue)] backdrop-blur-md shadow"
        : "bg-[var(--accent-blue)] hover:opacity-95 text-white shadow-lg";
    return "inline-flex items-center gap-2 rounded-2xl font-black transition cursor-pointer " + sz + " " + vr;
  };

  return (
    <div
      style={{ gap: (props.gap ?? 12) + "px" }}
      className={"w-full max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center font-sans " + justify}
      dir="rtl"
    >
      {list.map((btn, idx) => (
        <Link
          key={idx}
          href={btn.url || "#"}
          target={btn.openInNewTab ? "_blank" : undefined}
          rel={btn.openInNewTab ? "noreferrer" : undefined}
          className={getBtnClass(btn.variant || "primary", btn.size || "md")}
        >
          {btn.icon ? <span>{btn.icon}</span> : null}
          <span>{btn.label}</span>
        </Link>
      ))}
    </div>
  );
}

function PuckImageBanner(props: ComponentProps["ImageBannerBlock"]) {
  const safeSrc = toSafeMediaSrc(props.imageUrl);
  const hasOverlay = Boolean(props.overlayTitle || props.overlaySubtitle || props.overlayCtaText);

  const inner = (
    <div
      style={{
        borderRadius: (props.borderRadius ?? 24) + "px",
        height: props.height && props.height > 0 ? props.height + "px" : undefined,
      }}
      className="relative w-full overflow-hidden border border-[var(--card-border)] bg-[var(--modal-bg)] shadow-2xl"
    >
      {safeSrc ? (
        <img
          src={safeSrc}
          alt={props.alt || props.overlayTitle || "بنر آکسون کور"}
          style={{ objectFit: props.objectFit || "cover" }}
          className={"w-full " + (props.height && props.height > 0 ? "h-full" : "h-auto max-h-[640px]")}
        />
      ) : (
        <div className="w-full h-56 flex flex-col items-center justify-center text-slate-400 text-xs font-bold gap-2">
          <span className="text-4xl">🖼️</span>
          <span>تصویر را از ستون سمت راست آپلود یا لینک آن را وارد کنید</span>
        </div>
      )}

      {hasOverlay && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end p-5 sm:p-8 text-white text-right space-y-2">
          {props.overlayTitle && <h3 className="text-lg sm:text-3xl font-black">{props.overlayTitle}</h3>}
          {props.overlaySubtitle && (
            <p className="text-xs sm:text-sm text-slate-200 font-bold max-w-2xl">{props.overlaySubtitle}</p>
          )}
          {props.overlayCtaText && props.overlayCtaUrl && (
            <div className="pt-2">
              <Link
                href={props.overlayCtaUrl}
                className="inline-block px-5 py-2.5 rounded-2xl bg-[var(--accent-blue)] text-white text-xs font-black shadow-lg"
              >
                {props.overlayCtaText} ←
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <figure className="w-full max-w-7xl mx-auto px-4 py-3 font-sans space-y-2" dir="rtl">
      {props.linkUrl && !props.overlayCtaUrl ? <Link href={props.linkUrl}>{inner}</Link> : inner}
      {props.caption && (
        <figcaption className="text-xs text-center text-[var(--text-secondary)] font-bold">
          {props.caption}
        </figcaption>
      )}
    </figure>
  );
}

function PuckGallerySlider(props: ComponentProps["GallerySliderBlock"]) {
  const items = Array.isArray(props.items) ? props.items : [];
  const [activeIdx, setActiveIdx] = useState(0);
  const ratioCls =
    props.aspectRatio === "1/1"
      ? "aspect-square"
      : props.aspectRatio === "4/3"
      ? "aspect-[4/3]"
      : "aspect-video";

  if (items.length === 0) return null;
  const safeIdx = activeIdx % items.length;

  return (
    <section className="w-full max-w-7xl mx-auto px-4 py-6 font-sans space-y-4" dir="rtl">
      {props.heading && (
        <h2 className="text-xl sm:text-2xl font-black text-center text-[var(--text-primary)]">
          {props.heading}
        </h2>
      )}

      {props.mode === "slider" ? (
        <div className="space-y-3">
          <div
            style={{ borderRadius: (props.borderRadius ?? 24) + "px" }}
            className={"relative overflow-hidden border border-[var(--card-border)] bg-black/50 shadow-2xl " + ratioCls}
          >
            {items[safeIdx]?.imageUrl ? (
              <img
                src={toSafeMediaSrc(items[safeIdx].imageUrl)}
                alt={items[safeIdx].title || "گالری"}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm font-bold">
                🖼️ تصویر اسلاید {safeIdx + 1} را آپلود کنید
              </div>
            )}
            {(items[safeIdx]?.title || items[safeIdx]?.caption) && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-5 text-white text-right">
                {items[safeIdx].title && <div className="font-black text-base sm:text-xl">{items[safeIdx].title}</div>}
                {items[safeIdx].caption && <div className="text-xs text-slate-200 mt-1">{items[safeIdx].caption}</div>}
              </div>
            )}
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveIdx((safeIdx - 1 + items.length) % items.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white font-black cursor-pointer hover:bg-black/80"
                >
                  ›
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIdx((safeIdx + 1) % items.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white font-black cursor-pointer hover:bg-black/80"
                >
                  ‹
                </button>
              </>
            )}
          </div>
          {items.length > 1 && (
            <div className="flex items-center justify-center gap-2">
              {items.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={
                    "h-2.5 rounded-full transition-all cursor-pointer " +
                    (idx === safeIdx ? "w-8 bg-[var(--accent-blue)]" : "w-2.5 bg-slate-500/40")
                  }
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div
          className={
            "grid gap-4 " +
            (props.mode === "grid-2"
              ? "grid-cols-1 sm:grid-cols-2"
              : props.mode === "grid-4"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")
          }
        >
          {items.map((item, idx) => {
            const card = (
              <div
                style={{ borderRadius: (props.borderRadius ?? 20) + "px" }}
                className="overflow-hidden border border-[var(--card-border)] bg-[var(--modal-bg)] shadow-lg hover:border-[var(--accent-blue)] transition"
              >
                <div className={"w-full overflow-hidden bg-black/20 " + ratioCls}>
                  {item.imageUrl ? (
                    <img
                      src={toSafeMediaSrc(item.imageUrl)}
                      alt={item.title || "تصویر"}
                      className="w-full h-full object-cover hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-bold">
                      🖼️ تصویر {idx + 1}
                    </div>
                  )}
                </div>
                {(item.title || item.caption) && (
                  <div className="p-4 text-right space-y-1">
                    {item.title && <h3 className="font-black text-sm text-[var(--text-primary)]">{item.title}</h3>}
                    {item.caption && <p className="text-xs text-[var(--text-secondary)] font-bold">{item.caption}</p>}
                  </div>
                )}
              </div>
            );
            return item.linkUrl ? <Link key={idx} href={item.linkUrl}>{card}</Link> : <div key={idx}>{card}</div>;
          })}
        </div>
      )}
    </section>
  );
}

function PuckFlexibleCards(props: ComponentProps["FlexibleCardsBlock"]) {
  const items = Array.isArray(props.items) ? props.items : [];
  const cols =
    props.columns === "2"
      ? "grid-cols-1 md:grid-cols-2"
      : props.columns === "4"
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : "grid-cols-1 md:grid-cols-3";
  const baseCard =
    props.cardStyle === "glass"
      ? "axon-liquid-glass-surface border border-sky-500/30 backdrop-blur-xl shadow-2xl"
      : props.cardStyle === "bordered"
      ? "bg-transparent border-2 border-[var(--card-border)]"
      : "bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl";

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="w-full max-w-7xl mx-auto px-4 py-8 font-sans select-text space-y-6"
      dir="rtl"
    >
      {(props.heading || props.subtitle) && (
        <div className="text-center max-w-3xl mx-auto space-y-2">
          {props.heading && <h2 className="text-xl sm:text-3xl font-black text-[var(--text-primary)]">{props.heading}</h2>}
          {props.subtitle && <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-bold">{props.subtitle}</p>}
        </div>
      )}
      <div className={"grid gap-5 " + cols}>
        {items.map((item, idx) => {
          const feats = String(item.featuresText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          return (
            <div
              key={idx}
              className={
                "p-6 rounded-3xl flex flex-col justify-between space-y-4 transition " +
                baseCard +
                (item.highlighted ? " ring-2 ring-[var(--accent-blue)] scale-[1.01]" : "")
              }
            >
              <div className="space-y-3">
                {item.imageUrl ? (
                  <img
                    src={toSafeMediaSrc(item.imageUrl)}
                    alt={item.title}
                    className="w-full h-40 object-cover rounded-2xl border border-[var(--card-border)]"
                  />
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  {item.icon ? <span className="text-2xl">{item.icon}</span> : <span />}
                  {item.badge ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30 text-[10px] font-black">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <h3 className="font-black text-base sm:text-lg text-[var(--text-primary)]">{item.title}</h3>
                {item.priceText && (
                  <div className="text-lg sm:text-2xl font-black text-[var(--accent-blue)]">{item.priceText}</div>
                )}
                {item.description && (
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-bold">
                    {item.description}
                  </p>
                )}
                {feats.length > 0 && (
                  <ul className="space-y-1.5 pt-2 border-t border-[var(--card-border)] text-xs font-bold text-[var(--text-primary)]">
                    {feats.map((f, fi) => (
                      <li key={fi} className="flex items-start gap-2">
                        <span className="text-emerald-400">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {item.ctaText && item.ctaUrl && (
                <Link
                  href={item.ctaUrl}
                  className="w-full text-center px-4 py-2.5 rounded-2xl bg-[var(--accent-blue)] hover:opacity-95 text-white text-xs font-black shadow-md transition"
                >
                  {item.ctaText}
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PuckSmartProductShowcase(props: ComponentProps["SmartProductShowcase"]) {
  const [products, setProducts] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : ({} as any)))
      .then((j: any) => {
        if (!active) return;
        const list = Array.isArray(j?.products)
          ? j.products
          : Array.isArray(j?.data)
          ? j.data
          : Array.isArray(j)
          ? j
          : [];
        setProducts(list);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = products
    .filter((p) => {
      if (props.categoryFilter && props.categoryFilter.trim() && props.categoryFilter.trim() !== "all") {
        if (String(p.category || "").trim() !== props.categoryFilter.trim()) return false;
      }
      if (props.onlyDiscounted) {
        return Number(p.discount_price || 0) > 0 && Number(p.discount_price) < Number(p.price || 0);
      }
      return true;
    })
    .slice(0, Math.max(1, Number(props.limit || 4)));

  const cols =
    props.columns === "2"
      ? "grid-cols-1 sm:grid-cols-2"
      : props.columns === "3"
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="w-full max-w-7xl mx-auto px-4 py-8 font-sans select-text space-y-6"
      dir="rtl"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          {props.badge && (
            <span className="inline-block px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-[11px] font-black">
              {props.badge}
            </span>
          )}
          {props.heading && <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">{props.heading}</h2>}
          {props.subtitle && <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-bold">{props.subtitle}</p>}
        </div>
        {props.ctaText && props.ctaUrl && (
          <Link
            href={props.ctaUrl}
            className="px-4 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] text-xs font-black transition"
          >
            {props.ctaText} ←
          </Link>
        )}
      </div>

      {!loaded ? (
        <div className="p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] text-center text-xs font-bold text-slate-400">
          در حال دریافت محصولات زنده فروشگاه...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] text-center text-xs font-bold text-slate-400">
          محصولی با این فیلتر یافت نشد.
        </div>
      ) : (
        <div className={"grid gap-4 " + cols}>
          {filtered.map((p) => {
            const img = toSafeMediaSrc(p.image_url || p.image || (Array.isArray(p.images) ? p.images[0] : "")) || "/placeholder.png";
            const finalPrice = Number(p.discount_price || p.price || 0);
            const hasDisc = Number(p.discount_price || 0) > 0 && Number(p.discount_price) < Number(p.price || 0);
            return (
              <Link
                key={p.id}
                href={"/products/" + p.id}
                className="group p-4 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] shadow-lg transition flex flex-col justify-between space-y-3"
              >
                <div className="aspect-square rounded-2xl overflow-hidden bg-[var(--input-bg)] p-3 flex items-center justify-center">
                  <img
                    src={img}
                    alt={p.title || "محصول"}
                    className="w-full h-full object-contain group-hover:scale-105 transition duration-300"
                  />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-black text-xs sm:text-sm text-[var(--text-primary)] line-clamp-2">
                    {p.title || p.name}
                  </h3>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-black text-sm text-[var(--accent-blue)]">
                      {finalPrice > 0 ? finalPrice.toLocaleString("fa-IR") + " تومان" : "تماس بگیرید"}
                    </span>
                    {hasDisc && (
                      <span className="text-[11px] line-through text-slate-400">
                        {Number(p.price).toLocaleString("fa-IR")}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function PuckCountdownOffer(props: ComponentProps["CountdownOfferBlock"]) {
  const [timeLeft, setTimeLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const calc = () => {
      const target = props.endDateIso ? new Date(props.endDateIso).getTime() : Date.now() + 86400000 * 3;
      const diff = Math.max(0, (Number.isFinite(target) ? target : Date.now()) - Date.now());
      setTimeLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    calc();
    const t = setInterval(calc, 1000);
    return () => clearInterval(t);
  }, [props.endDateIso]);

  const bgImg = toSafeMediaSrc(props.bgImage);

  return (
    <section className="w-full max-w-7xl mx-auto px-4 py-6 font-sans select-text" dir="rtl">
      <div
        style={{
          backgroundImage: bgImg
            ? `linear-gradient(rgba(7,9,14,0.75), rgba(7,9,14,0.82)), url("${bgImg}")`
            : props.bgGradient || "linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #0284c7 100%)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
        className="rounded-3xl border border-sky-400/30 p-6 sm:p-10 text-white shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-6"
      >
        <div className="space-y-3 text-center lg:text-right max-w-2xl">
          {props.badge && (
            <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-black">
              {props.badge}
            </span>
          )}
          <h2 className="text-xl sm:text-3xl font-black leading-tight">{props.heading}</h2>
          {props.subtitle && <p className="text-xs sm:text-sm text-slate-200 font-bold">{props.subtitle}</p>}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
            {props.couponCode && (
              <button
                type="button"
                onClick={() => {
                  try {
                    navigator.clipboard?.writeText(props.couponCode);
                  } catch {}
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-dashed border-white/50 text-xs font-mono font-black cursor-pointer transition"
              >
                {copied ? "✓ کپی شد: " + props.couponCode : "🏷️ کد تخفیف: " + props.couponCode}
              </button>
            )}
            {props.ctaText && props.ctaUrl && (
              <Link
                href={props.ctaUrl}
                className="px-6 py-2.5 rounded-2xl bg-white text-slate-950 hover:bg-slate-100 text-xs sm:text-sm font-black shadow-lg transition"
              >
                {props.ctaText} ←
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5 text-center shrink-0" dir="ltr">
          {[
            { v: timeLeft.d, l: "روز" },
            { v: timeLeft.h, l: "ساعت" },
            { v: timeLeft.m, l: "دقیقه" },
            { v: timeLeft.s, l: "ثانیه" },
          ].map((u, i) => (
            <div key={i} className="w-16 sm:w-20 p-3 rounded-2xl bg-black/40 border border-white/20 backdrop-blur-md">
              <div className="text-xl sm:text-2xl font-mono font-black">{String(u.v).padStart(2, "0")}</div>
              <div className="text-[10px] text-slate-300 font-bold mt-0.5">{u.l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PuckTestimonials(props: ComponentProps["TestimonialsBlock"]) {
  const items = Array.isArray(props.items) ? props.items : [];
  return (
    <section
      style={{ backgroundColor: props.bgColor || "transparent" }}
      className="w-full max-w-7xl mx-auto px-4 py-8 font-sans select-text space-y-6"
      dir="rtl"
    >
      <div className="text-center max-w-3xl mx-auto space-y-2">
        {props.badge && (
          <span className="inline-block px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-black">
            {props.badge}
          </span>
        )}
        {props.heading && <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">{props.heading}</h2>}
        {props.subtitle && <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-bold">{props.subtitle}</p>}
      </div>
      <div className={"grid gap-5 " + (props.columns === "2" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-3")}>
        {items.map((item, idx) => (
          <div key={idx} className="p-6 rounded-3xl bg-[var(--modal-bg)] border border-[var(--card-border)] shadow-xl space-y-3">
            <div className="text-amber-400 text-sm">
              {"★".repeat(Math.max(1, Math.min(5, Number(item.rating || 5))))}
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-bold">
              «{item.quote}»
            </p>
            <div className="pt-2 border-t border-[var(--card-border)]">
              <div className="font-black text-xs sm:text-sm text-[var(--text-primary)]">{item.name}</div>
              {item.role && <div className="text-[11px] text-[var(--text-secondary)] font-bold">{item.role}</div>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PuckCustomCode(props: ComponentProps["CustomCodeBlock"]) {
  const maxW =
    props.containerWidth === "full"
      ? "w-full"
      : props.containerWidth === "5xl"
      ? "max-w-5xl mx-auto"
      : "max-w-7xl mx-auto";
  const safeHtml = sanitizeSafeHtml(props.html || "");

  return (
    <section
      style={{
        paddingTop: (props.paddingY ?? 12) + "px",
        paddingBottom: (props.paddingY ?? 12) + "px",
      }}
      className={"px-4 font-sans select-text " + maxW}
      dir="rtl"
    >
      {props.css ? <style>{props.css}</style> : null}
      <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
    </section>
  );
}

export const puckConfig: Config<ComponentProps, RootProps> = {
  root: {
    fields: {
      title: { type: "text", label: "عنوان صفحه" },
      pageBg: {
        type: "custom",
        render: ({ value, onChange }) => (
          <ColorPickerCustomField label="رنگ پس‌زمینه کل صفحه" value={value || ""} onChange={onChange} />
        ),
      },
      textColor: {
        type: "custom",
        render: ({ value, onChange }) => (
          <ColorPickerCustomField label="رنگ متن پایه صفحه (اختیاری)" value={value || ""} onChange={onChange} />
        ),
      },
      customCss: { type: "textarea", label: "CSS اختصاصی این صفحه (آزاد)" },
    },
    defaultProps: {
      title: "",
      pageBg: "",
      textColor: "",
      customCss: "",
    },
    render: ({ children, pageBg, textColor, customCss }) => (
      <div
        style={{
          ...(pageBg ? { backgroundColor: pageBg } : {}),
          ...(textColor ? { color: textColor } : {}),
        }}
        className="w-full min-h-[60vh] font-sans select-text"
        dir="rtl"
      >
        {customCss ? <style>{customCss}</style> : null}
        {children}
      </div>
    ),
  },
  categories: {
    layout_grid: {
      title: "📐 چیدمان آزاد و تودرتو (Layout)",
      components: ["SectionContainer", "ColumnsGrid", "SpacerDivider"],
    },
    atomic_elements: {
      title: "🧱 المان‌های پایه ساخت از صفر",
      components: [
        "HeadingBlock",
        "TextBlock",
        "ButtonGroupBlock",
        "ImageBannerBlock",
        "GallerySliderBlock",
        "FlexibleCardsBlock",
      ],
    },
    interactive_blocks: {
      title: "✨ ویدیو، FAQ، فرم تماس و مزایا",
      components: [
        "VideoShowcaseBlock",
        "FaqAccordionBlock",
        "ContactFormBlock",
        "BenefitsStripBlock",
      ],
    },
    store_conversion: {
      title: "🛒 فروشگاه، شمارشگر و ۳D",
      components: [
        "SmartProductShowcase",
        "CountdownOfferBlock",
        "TestimonialsBlock",
        "NativeHero3D",
        "NativePerspectiveSlider",
        "NativeProductCatalog",
        "NativeExplodedView",
      ],
    },
    custom_code: {
      title: "💻 کد آزاد و محتوای کلاسیک",
      components: ["CustomCodeBlock", "RichTextBlock", "FeaturesGridBlock"],
    },
    navigation: {
      title: "🧭 هدر و فوتر (پیش‌نمایش)",
      components: ["HeaderCapsuleBar", "GlobalFooterBlock", "GlobalHeaderMount", "GlobalFooterMount"],
    },
  },
  components: {
    GlobalHeaderMount: {
      label: "هدر سراسری سایت (تنظیمات از استودیوی ظاهر)",
      fields: {},
      render: () => <Header />,
    },
    GlobalFooterMount: {
      label: "فوتر سراسری سایت (تنظیمات از استودیوی ظاهر)",
      fields: {},
      render: () => <Footer />,
    },
    HeaderCapsuleBar: {
      label: "هدر کپسولی اختصاصی این صفحه",
      fields: {
        brandText: { type: "text", label: "نام برند" },
        logoUrl: { type: "text", label: "آدرس تصویر لوگو (URL)" },
        logoWidth: { type: "number", label: "عرض لوگو (px)" },
        logoHeight: { type: "number", label: "ارتفاع لوگو (px)" },
        menuItems: {
          type: "array",
          label: "منوهای ناوبری",
          arrayFields: {
            title: { type: "text", label: "عنوان منو" },
            url: { type: "text", label: "لینک مقصد" },
            badge: { type: "text", label: "برچسب (اختیاری)" },
          },
          defaultItemProps: { title: "منوی جدید", url: "/" },
        },
        showCart: {
          type: "radio",
          label: "آیکون سبد خرید",
          options: [{ label: "فعال", value: true }, { label: "غیرفعال", value: false }],
        },
        showTheme: {
          type: "radio",
          label: "آیکون تغییر تم",
          options: [{ label: "فعال", value: true }, { label: "غیرفعال", value: false }],
        },
        showUser: {
          type: "radio",
          label: "آیکون پروفایل",
          options: [{ label: "فعال", value: true }, { label: "غیرفعال", value: false }],
        },
        capsuleBg: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه کپسول" value={value} onChange={onChange} />
          ),
        },
        capsuleBorder: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ خط دور کپسول" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        brandText: "Axon | آکسون",
        logoUrl: "",
        logoWidth: 36,
        logoHeight: 36,
        showCart: true,
        showTheme: true,
        showUser: true,
        capsuleBg: "#07090e",
        capsuleBorder: "#27272a",
      },
      render: ({
        brandText,
        logoUrl,
        logoWidth,
        logoHeight,
        menuItems,
        menu1Text, menu1Url,
        menu2Text, menu2Url,
        menu3Text, menu3Url,
        menu4Text, menu4Url,
        menu5Text, menu5Url,
        showCart,
        showTheme,
        showUser,
        capsuleBg,
        capsuleBorder,
      }) => {
        const items = menuItems && menuItems.length > 0 ? menuItems : [
          { title: menu1Text, url: menu1Url },
          { title: menu2Text, url: menu2Url },
          { title: menu3Text, url: menu3Url },
          { title: menu4Text, url: menu4Url },
          { title: menu5Text, url: menu5Url },
        ].filter((m): m is { title: string; url: string } => Boolean(m.title && m.url));

        return (
          <header className="sticky top-3 z-50 w-full max-w-7xl mx-auto px-3 my-2 select-text font-sans" dir="rtl">
            <div
              style={{ backgroundColor: capsuleBg || "#07090e", borderColor: capsuleBorder || "#27272a" }}
              className="flex items-center justify-between px-6 py-3 rounded-full border backdrop-blur-2xl shadow-2xl"
            >
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img src={logoUrl} alt="" style={{ width: `${logoWidth || 36}px`, height: `${logoHeight || 36}px` }} className="object-contain" />
                ) : (
                  <span className="text-xl text-sky-400 font-black">⚡</span>
                )}
                <span className="font-black text-sm text-white">{brandText}</span>
              </div>

              <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-300">
                {items.map((item, idx) => (
                  <Link key={idx} href={item.url} className="hover:text-sky-400 transition">
                    {item.title}
                  </Link>
                ))}
              </nav>

              <div className="flex items-center gap-2">
                {showTheme && <span className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-xs">🌙</span>}
                {showUser && <span className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-xs">👤</span>}
                {showCart && <span className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center text-xs">🛍️</span>}
              </div>
            </div>
          </header>
        );
      },
    },

    NativeHero3D: {
      label: "هیرو ۳D اصلی سایت",
      fields: {
        topBadge: { type: "text", label: "متن برچسب بالا" },
        badgeColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ برچسب بالا" value={value} onChange={onChange} />
          ),
        },
        title: { type: "text", label: "تیتر اصلی هیرو" },
        titleSize: { type: "number", label: "اندازه تیتر اصلی (px)" },
        subtitle: { type: "textarea", label: "متن توضیحات زیرعنوان" },
        bgColor: { type: "text", label: "رنگ پس‌زمینه" },
      },
      defaultProps: {
        topBadge: "🚀 جدیدترین تجهیزات و تصویر استودیو",
        badgeColor: "#38bdf8",
        title: "دیدن واقعیت رنگ‌ها بدون مصالحه و خطا",
        titleSize: 42,
        subtitle: "تأمین، کالیبراسیون و واردات مانیتورهای مرجع رنگ استودیو با گارانتی اصالت طلایی.",
        bgColor: "transparent",
      },
      render: ({ topBadge, badgeColor, title, titleSize, subtitle, bgColor }) => (
        <section style={{ backgroundColor: bgColor || "transparent" }} className="w-full relative overflow-hidden select-text font-sans text-white text-center py-6" dir="rtl">
          <div className="max-w-4xl mx-auto space-y-4 px-4 relative z-10">
            {topBadge && (
              <span style={{ color: badgeColor || "#38bdf8" }} className="px-4 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-xs font-black inline-block">
                {topBadge}
              </span>
            )}
            <h1 style={{ fontSize: (titleSize || 42) + "px" }} className="font-black leading-tight text-white">
              {title}
            </h1>
            {subtitle && <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">{subtitle}</p>}
          </div>
          <div className="w-full h-[480px] relative overflow-hidden mt-4">
            <Hero3DCanvas />
          </div>
        </section>
      ),
    },

    NativePerspectiveSlider: {
      label: "اسلایدر پرسپکتیو بنرها",
      fields: {
        sectionTitle: { type: "text", label: "تیتر بخش" },
        sectionSubtitle: { type: "text", label: "زیرعنوان بخش" },
      },
      defaultProps: {
        sectionTitle: "نمایشگاه سه‌بعدی تجهیزات پرچمدار",
        sectionSubtitle: "پیمایش لمسی جهت بررسی دقیق مشخصات و گارانتی",
      },
      render: ({ sectionTitle, sectionSubtitle }) => (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full select-text py-4" dir="rtl">
          <ProductPerspectiveSlider customTitle={sectionTitle} customSubtitle={sectionSubtitle} />
        </div>
      ),
    },

    NativeProductCatalog: {
      label: "کاتالوگ اصلی محصولات",
      fields: {
        heading: { type: "text", label: "عنوان کاتالوگ" },
        subtitle: { type: "text", label: "زیرعنوان کاتالوگ" },
        limit: { type: "number", label: "حداکثر تعداد کالا" },
      },
      defaultProps: {
        heading: "کاتالوگ تجهیزات تخصصی و مانیتورها",
        subtitle: "تمامی کالاها با گارانتی اصالت طلایی عرضه می‌شوند",
        limit: 8,
      },
      render: ({ limit }) => (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full select-text py-4" dir="rtl">
          <PuckProductListWrapper limit={limit} />
        </div>
      ),
    },

    NativeExplodedView: {
      label: "کالبدشکافی ۳D سخت‌افزار",
      fields: {
        productTitle: { type: "text", label: "نام محصول مدل ۳D" },
        sectionTitle: { type: "text", label: "تیتر بخش" },
      },
      defaultProps: {
        productTitle: "Apple Studio Display 5K Retina",
        sectionTitle: "کالبدشکافی لایه‌های سخت‌افزاری",
      },
      render: ({ productTitle }) => (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full select-text py-4" dir="rtl">
          <ProductExplodedView productTitle={productTitle || "Apple Studio Display 5K"} />
        </div>
      ),
    },

    RichTextBlock: {
      label: "بلوک محتوا و متن آزاد",
      fields: {
        title: { type: "text", label: "عنوان بخش" },
        content: { type: "textarea", label: "متن کامل یا توضیحات" },
        bgColor: { type: "text", label: "رنگ پس‌زمینه" },
      },
      defaultProps: {
        title: "درباره خدمات و تعهدات ما",
        content: "متن کامل این بخش را اینجا وارد نمایید...",
        bgColor: "transparent",
      },
      render: ({ title, content, bgColor }) => (
        <section style={{ backgroundColor: bgColor || "transparent" }} className="max-w-5xl mx-auto px-4 py-8 font-sans select-text text-white space-y-4" dir="rtl">
          {title && <h2 className="text-2xl font-black text-center">{title}</h2>}
          <div className="p-6 rounded-3xl bg-white/5 border border-white/10 text-sm leading-loose text-slate-300 whitespace-pre-line text-justify">
            {content}
          </div>
        </section>
      ),
    },

    FeaturesGridBlock: {
      label: "گرید ۳ ستونه ویژگی‌ها و خدمات",
      fields: {
        heading: { type: "text", label: "عنوان گرید" },
        col1Title: { type: "text", label: "عنوان ستون اول" },
        col1Desc: { type: "textarea", label: "توضیح ستون اول" },
        col2Title: { type: "text", label: "عنوان ستون دوم" },
        col2Desc: { type: "textarea", label: "توضیح ستون دوم" },
        col3Title: { type: "text", label: "عنوان ستون سوم" },
        col3Desc: { type: "textarea", label: "توضیح ستون سوم" },
        bgColor: { type: "text", label: "رنگ پس‌زمینه" },
      },
      defaultProps: {
        heading: "مزایای خرید و استانداردهای آکسون",
        col1Title: "🛡️ گارانتی اصالت طلایی",
        col1Desc: "تضمین اصالت فیزیکی و تست سلامت سخت‌افزاری.",
        col2Title: "🚀 ارسال سریع پیشتاز",
        col2Desc: "بسته‌بندی ضدضربه ویژه با پوشش بیمه کامل مرسوله.",
        col3Title: "🎨 کالیبراسیون تخصصی",
        col3Desc: "تنظیم دقیق گاموت‌های رنگی سینمایی DCI-P3 قبل از تحویل.",
        bgColor: "transparent",
      },
      render: ({ heading, col1Title, col1Desc, col2Title, col2Desc, col3Title, col3Desc, bgColor }) => (
        <section style={{ backgroundColor: bgColor || "transparent" }} className="max-w-7xl mx-auto px-4 py-8 font-sans select-text text-white space-y-6" dir="rtl">
          {heading && <h2 className="text-2xl font-black text-center">{heading}</h2>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-bold text-base text-sky-400">{col1Title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{col1Desc}</p>
            </div>
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-bold text-base text-sky-400">{col2Title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{col2Desc}</p>
            </div>
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-bold text-base text-sky-400">{col3Title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{col3Desc}</p>
            </div>
          </div>
        </section>
      ),
    },

    GlobalFooterBlock: {
      label: "فوتر ۴ ستونه کامل و سازمانی",
      fields: {
        footerLogoUrl: { type: "text", label: "آدرس تصویر لوگوی فوتر (URL)" },
        brandTitle: { type: "text", label: "تیتر برند در فوتر" },
        brandSubtitle: { type: "text", label: "زیرعنوان برند" },
        brandDesc: { type: "textarea", label: "متن معرفی گارانتی" },
        supportPhone: { type: "text", label: "شماره تلفن پشتیبانی" },
        supportEmail: { type: "text", label: "پست الکترونیک" },
        warehouseAddress: { type: "text", label: "نشانی انبار" },
        workingHours: { type: "text", label: "ساعات پاسخگویی" },
        enamadCode: { type: "text", label: "کد اینماد" },
        copyrightText: { type: "text", label: "متن کپی‌رایت" },
        footerBg: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه فوتر" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        footerLogoUrl: "",
        brandTitle: "Axon | آکسون",
        brandSubtitle: "مرجع تخصصی تجهیزات کالیبراسیون و مانیتورهای ۵K استودیو",
        brandDesc: "مرجع تخصصی تامین، کالیبراسیون و مشاوره سخت‌افزارهای حرفه‌ای تصویر در ایران با ۱۸ ماه گارانتی اصالت طلایی.",
        supportPhone: "09376110200",
        supportEmail: "Pouriarahimi@yahoo.com",
        warehouseAddress: "شیراز - ستارخان",
        workingHours: "شنبه تا چهارشنبه ۹:۰۰ الی ۱۸:۰۰",
        enamadCode: "7434404",
        copyrightText: "تمامی حقوق مادی و معنوی برای Axon | آکسون محفوظ است © 2026",
        footerBg: "#07090e",
      },
      render: ({ footerLogoUrl, brandTitle, brandSubtitle, brandDesc, supportPhone, supportEmail, warehouseAddress, enamadCode, copyrightText, footerBg }) => (
        <footer style={{ backgroundColor: footerBg || "#07090e" }} className="w-full border-t border-white/10 pt-16 pb-8 px-4 sm:px-6 lg:px-8 font-sans select-text text-white mt-16" dir="rtl">
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5 space-y-4">
                <div className="flex items-center gap-3">
                  {footerLogoUrl ? <img src={footerLogoUrl} alt="" className="h-12 object-contain" /> : <span className="text-2xl text-sky-400 font-black">⚡</span>}
                  <div>
                    <h3 className="font-black text-lg">{brandTitle}</h3>
                    <p className="text-xs text-sky-400">{brandSubtitle}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">{brandDesc}</p>
              </div>
              <div className="md:col-span-3 space-y-2 text-xs">
                <span className="font-bold text-white block">اطلاعات تماس:</span>
                <p>تلفن: {supportPhone}</p>
                <p>ایمیل: {supportEmail}</p>
                <p>نشانی: {warehouseAddress}</p>
              </div>
              <div className="md:col-span-4 flex justify-end">
                <div className="p-2 rounded-2xl bg-white dark:bg-slate-900 border border-white/10">
                  <img src="https://trustseal.enamad.ir/logo.aspx?id=7434404&Code=RqxtofLwJnKsvqQACWz1mvYVVKykOrtD" alt="اینماد" className="w-20 h-20 object-contain" />
                </div>
              </div>
            </div>
            <div className="pt-6 border-t border-white/10 text-xs text-slate-500 text-center">
              <p>{copyrightText}</p>
            </div>
          </div>
        </footer>
      ),
    },

    VideoShowcaseBlock: {
      label: "🎬 ویدیو و تیزر (MP4 / آپارات / یوتیوب)",
      fields: {
        badge: { type: "text", label: "برچسب بالای عنوان (Badge)" },
        heading: { type: "text", label: "عنوان اصلی ویدیو" },
        subtitle: { type: "textarea", label: "توضیح کوتاه زیر عنوان" },
        videoUrl: {
          type: "custom",
          render: ({ value, onChange }) => (
            <MediaUploaderCustomField
              label="ویدیو (آپلود مستقیم MP4/WebM یا لینک آپارات/یوتیوب)"
              accept="video/mp4,video/webm"
              placeholder="https://www.aparat.com/v/... یا آپلود مستقیم"
              value={value || ""}
              onChange={onChange}
            />
          ),
        },
        posterUrl: {
          type: "custom",
          render: ({ value, onChange }) => (
            <MediaUploaderCustomField
              label="تصویر کاور ویدیو (اختیاری)"
              accept="image/*"
              value={value || ""}
              onChange={onChange}
            />
          ),
        },
        aspectRatio: {
          type: "radio",
          label: "نسبت تصویر ویدیو",
          options: [
            { label: "عریض (16:9)", value: "16/9" },
            { label: "کلاسیک (4:3)", value: "4/3" },
            { label: "سینمایی (21:9)", value: "21/9" },
          ],
        },
        autoplay: {
          type: "radio",
          label: "پخش خودکار بی‌صدا (ویژه MP4)",
          options: [
            { label: "غیرفعال", value: false },
            { label: "فعال", value: true },
          ],
        },
        ctaText: { type: "text", label: "متن دکمه زیر ویدیو (اختیاری)" },
        ctaUrl: { type: "text", label: "لینک دکمه زیر ویدیو" },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "🎬 بررسی تخصصی و آنباکسینگ",
        heading: "نگاه نزدیک به کیفیت و اصالت محصولات آکسون کور",
        subtitle: "لینک آپارات، یوتیوب یا فایل ویدیویی محصول را وارد کنید تا با بالاترین کیفیت نمایش داده شود.",
        videoUrl: "",
        posterUrl: "",
        aspectRatio: "16/9",
        autoplay: false,
        ctaText: "مشاهده محصولات مرتبط",
        ctaUrl: "/products",
        bgColor: "transparent",
      },
      render: (props) => <PuckVideoShowcase {...props} />,
    },

    FaqAccordionBlock: {
      label: "❓ سوالات متداول آکاردئونی (FAQ)",
      fields: {
        badge: { type: "text", label: "برچسب بالای عنوان" },
        heading: { type: "text", label: "عنوان بخش سوالات" },
        subtitle: { type: "textarea", label: "توضیح کوتاه" },
        items: {
          type: "array",
          label: "لیست پرسش و پاسخ‌ها",
          arrayFields: {
            question: { type: "text", label: "متن پرسش" },
            answer: { type: "textarea", label: "متن پاسخ" },
          },
          defaultItemProps: {
            question: "سوال جدید خود را اینجا بنویسید؟",
            answer: "پاسخ کامل و شفاف به این پرسش در اینجا نمایش داده می‌شود.",
          },
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "❓ پاسخ به پرسش‌های پرتکرار",
        heading: "سوالات متداول خریداران آکسون کور",
        subtitle: "هر آنچه پیش از ثبت سفارش درباره اصالت، گارانتی و ارسال باید بدانید",
        items: [
          {
            question: "آیا تمام محصولات دارای ضمانت اصالت و سلامت فیزیکی هستند؟",
            answer: "بله، تمامی کالاها به صورت اورجینال عرضه شده و پیش از ارسال توسط تیم فنی بررسی سلامت می‌شوند.",
          },
          {
            question: "ارسال سفارش‌ها چقدر زمان می‌برد؟",
            answer: "سفارش‌ها پس از تایید پرداخت، در سریع‌ترین زمان ممکن بسته‌بندی و با پست پیشتاز یا تیپاکس همراه با کد رهگیری ارسال می‌شوند.",
          },
          {
            question: "چطور می‌توانم وضعیت سفارش خود را پیگیری کنم؟",
            answer: "علاوه بر پیامک خودکار وضعیت سفارش، از بخش «پیگیری سفارش» در منوی بالای سایت می‌توانید جزئیات لحظه‌ای مرسوله را ببینید.",
          },
        ],
        bgColor: "transparent",
      },
      render: (props) => <PuckFaqAccordion {...props} />,
    },

    ContactFormBlock: {
      label: "✉️ فرم تماس و مشاوره (متصل به پنل پیام‌ها)",
      fields: {
        badge: { type: "text", label: "برچسب بالای فرم" },
        heading: { type: "text", label: "عنوان فرم تماس" },
        subtitle: { type: "textarea", label: "توضیحات راهنمای کاربر" },
        submitText: { type: "text", label: "متن دکمه ارسال" },
        successMessage: { type: "text", label: "پیام موفقیت پس از ثبت" },
        showPhoneCard: {
          type: "radio",
          label: "نمایش کارت اطلاعات تماس در کنار فرم",
          options: [
            { label: "نمایش", value: true },
            { label: "مخفی", value: false },
          ],
        },
        supportPhone: { type: "text", label: "شماره تلفن پشتیبانی" },
        workingHours: { type: "text", label: "ساعات پاسخگویی" },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "💬 ارتباط مستقیم با کارشناسان",
        heading: "درخواست مشاوره خرید یا ارسال پیام",
        subtitle: "پیام شما مستقیماً در پنل پشتیبانی آکسون کور ثبت می‌شود و در کوتاه‌ترین زمان با شما تماس می‌گیریم.",
        submitText: "ارسال پیام به پشتیبانی",
        successMessage: "پیام شما با موفقیت ثبت شد. همکاران ما در اسرع وقت با شما تماس می‌گیرند.",
        showPhoneCard: true,
        supportPhone: "09376110200",
        workingHours: "شنبه تا چهارشنبه ۹:۰۰ الی ۱۸:۰۰",
        bgColor: "transparent",
      },
      render: (props) => <PuckContactForm {...props} />,
    },

    BenefitsStripBlock: {
      label: "🛡️ نوار مزایا و اعتماد خریداران",
      fields: {
        heading: { type: "text", label: "عنوان بخش مزایا (اختیاری)" },
        subtitle: { type: "text", label: "زیرعنوان کوتاه (اختیاری)" },
        columns: {
          type: "radio",
          label: "تعداد ستون در دسکتاپ",
          options: [
            { label: "۲ ستونه", value: "2" },
            { label: "۳ ستونه", value: "3" },
            { label: "۴ ستونه", value: "4" },
          ],
        },
        items: {
          type: "array",
          label: "کارت‌های مزایا",
          arrayFields: {
            icon: { type: "text", label: "آیکون / ایموجی" },
            badge: { type: "text", label: "برچسب کوتاه (اختیاری)" },
            title: { type: "text", label: "عنوان مزیت" },
            description: { type: "textarea", label: "توضیح مزیت" },
          },
          defaultItemProps: {
            icon: "✨",
            badge: "ویژه",
            title: "مزیت جدید",
            description: "توضیح کوتاه درباره این مزیت برای مشتریان",
          },
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        heading: "چرا خرید از آکسون کور؟",
        subtitle: "استانداردهای تضمین‌شده در تمام سفارش‌ها",
        columns: "4",
        items: [
          {
            icon: "🛡️",
            badge: "۱۰۰٪ اورجینال",
            title: "ضمانت اصالت و سلامت کالا",
            description: "تمامی محصولات با بررسی دقیق فیزیکی و تضمین اصالت عرضه می‌شوند.",
          },
          {
            icon: "🚀",
            badge: "ارسال سراسری",
            title: "بسته‌بندی ایمن و ارسال سریع",
            description: "ارسال پیشتاز به سراسر کشور همراه با کد رهگیری پیامکی.",
          },
          {
            icon: "💳",
            badge: "پرداخت امن",
            title: "درگاه بانکی رسمی و اینماد",
            description: "پرداخت کاملاً امن از طریق درگاه معتبر بانکی با تایید آنی.",
          },
          {
            icon: "🎧",
            badge: "پشتیبانی زنده",
            title: "مشاوره تخصصی پیش و پس از خرید",
            description: "پاسخگویی سریع از طریق گفتگوی آنلاین سایت و تماس مستقیم.",
          },
        ],
        bgColor: "transparent",
      },
      render: (props) => <PuckBenefitsStrip {...props} />,
    },

    SectionContainer: {
      label: "📦 سکشن / کانتینر آزاد (با قابلیت Drop تودرتو)",
      fields: {
        maxWidth: {
          type: "radio",
          label: "عرض محتوا",
          options: [
            { label: "تمام‌عرض", value: "full" },
            { label: "استاندارد (7XL)", value: "7xl" },
            { label: "متوسط (5XL)", value: "5xl" },
            { label: "باریک (3XL)", value: "3xl" },
          ],
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه" value={value || ""} onChange={onChange} />
          ),
        },
        bgGradient: { type: "text", label: "گرادیان CSS (اختیاری - مثل linear-gradient(...))" },
        bgImage: {
          type: "custom",
          render: ({ value, onChange }) => (
            <MediaUploaderCustomField label="تصویر پس‌زمینه (اختیاری)" value={value || ""} onChange={onChange} />
          ),
        },
        overlayOpacity: { type: "number", label: "تیرگی لایه روی عکس (0 تا 90)" },
        glassEffect: {
          type: "radio",
          label: "افکت شیشه‌ای (Liquid Glass)",
          options: [{ label: "فعال", value: true }, { label: "غیرفعال", value: false }],
        },
        paddingTop: { type: "number", label: "فاصله داخلی بالا (px)" },
        paddingBottom: { type: "number", label: "فاصله داخلی پایین (px)" },
        paddingX: { type: "number", label: "فاصله داخلی چپ و راست (px)" },
        borderRadius: { type: "number", label: "گردی گوشه‌ها (px)" },
        borderColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ خط دور (اختیاری)" value={value || ""} onChange={onChange} />
          ),
        },
        minHeight: { type: "number", label: "حداقل ارتفاع (px - صفر = خودکار)" },
        textAlign: {
          type: "radio",
          label: "تراز متن داخل سکشن",
          options: [
            { label: "راست", value: "right" },
            { label: "وسط", value: "center" },
            { label: "چپ", value: "left" },
          ],
        },
        customClass: { type: "text", label: "کلاس‌های Tailwind دلخواه (حرفه‌ای)" },
      },
      defaultProps: {
        maxWidth: "7xl",
        bgColor: "",
        bgGradient: "",
        bgImage: "",
        overlayOpacity: 40,
        glassEffect: true,
        paddingTop: 32,
        paddingBottom: 32,
        paddingX: 24,
        borderRadius: 24,
        borderColor: "",
        minHeight: 0,
        textAlign: "right",
        customClass: "",
      },
      render: (props) => <PuckSectionContainer {...props} />,
    },

    ColumnsGrid: {
      label: "🪟 ستون‌بندی آزاد (۲ تا ۴ ستون با DropZone)",
      fields: {
        layout: {
          type: "select",
          label: "چیدمان ستون‌ها",
          options: [
            { label: "۲ ستونه مساوی (۵۰ / ۵۰)", value: "1-1" },
            { label: "۲ ستونه نامساوی (۶۵ راست / ۳۵ چپ)", value: "2-1" },
            { label: "۲ ستونه نامساوی (۳۵ راست / ۶۵ چپ)", value: "1-2" },
            { label: "۳ ستونه مساوی", value: "1-1-1" },
            { label: "۴ ستونه مساوی", value: "1-1-1-1" },
          ],
        },
        gap: { type: "number", label: "فاصله بین ستون‌ها (px)" },
        verticalAlign: {
          type: "radio",
          label: "تراز عمودی ستون‌ها",
          options: [
            { label: "هم‌قد", value: "stretch" },
            { label: "وسط‌چین", value: "center" },
            { label: "بالا", value: "start" },
          ],
        },
        paddingY: { type: "number", label: "فاصله عمودی بالا/پایین (px)" },
        maxWidth: {
          type: "radio",
          label: "عرض گرید",
          options: [
            { label: "تمام‌عرض", value: "full" },
            { label: "استاندارد (7XL)", value: "7xl" },
            { label: "متوسط (5XL)", value: "5xl" },
          ],
        },
        reverseOnMobile: {
          type: "radio",
          label: "معکوس کردن ترتیب در موبایل",
          options: [{ label: "خیر", value: false }, { label: "بله", value: true }],
        },
      },
      defaultProps: {
        layout: "1-1",
        gap: 20,
        verticalAlign: "center",
        paddingY: 12,
        maxWidth: "7xl",
        reverseOnMobile: false,
      },
      render: (props) => <PuckColumnsGrid {...props} />,
    },

    SpacerDivider: {
      label: "➖ فاصله‌گذار و خط جداکننده",
      fields: {
        height: { type: "number", label: "ارتفاع فاصله (px)" },
        showLine: {
          type: "radio",
          label: "نمایش خط جداکننده",
          options: [{ label: "نمایش", value: true }, { label: "فقط فضای خالی", value: false }],
        },
        lineStyle: {
          type: "radio",
          label: "سبک خط",
          options: [
            { label: "گرادیان مدرن", value: "gradient" },
            { label: "ساده", value: "solid" },
            { label: "خط‌چین", value: "dashed" },
          ],
        },
        lineColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ خط (برای ساده/خط‌چین)" value={value || ""} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        height: 36,
        showLine: true,
        lineStyle: "gradient",
        lineColor: "",
      },
      render: (props) => <PuckSpacerDivider {...props} />,
    },

    HeadingBlock: {
      label: "🔤 تیتر حرفه‌ای (H1 تا H4)",
      fields: {
        badge: { type: "text", label: "برچسب بالای تیتر (اختیاری)" },
        text: { type: "text", label: "متن تیتر" },
        tag: {
          type: "select",
          label: "تگ سئو (Heading Tag)",
          options: [
            { label: "H1 (تیتر اصلی صفحه)", value: "h1" },
            { label: "H2 (تیتر بخش)", value: "h2" },
            { label: "H3 (زیرتیتر)", value: "h3" },
            { label: "H4 (تیتر کوچک)", value: "h4" },
          ],
        },
        fontSize: { type: "number", label: "اندازه فونت (px)" },
        align: {
          type: "radio",
          label: "ترازبندی",
          options: [
            { label: "راست", value: "right" },
            { label: "وسط", value: "center" },
            { label: "چپ", value: "left" },
          ],
        },
        gradientText: {
          type: "radio",
          label: "افکت رنگ گرادیان روی متن",
          options: [{ label: "عادی", value: false }, { label: "گرادیان آبی", value: true }],
        },
        color: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ سفارشی تیتر" value={value || ""} onChange={onChange} />
          ),
        },
        marginBottom: { type: "number", label: "فاصله پایین (px)" },
      },
      defaultProps: {
        badge: "",
        text: "تیتر اختصاصی بخش جدید",
        tag: "h2",
        fontSize: 30,
        align: "right",
        gradientText: false,
        color: "",
        marginBottom: 12,
      },
      render: (props) => <PuckHeading {...props} />,
    },

    TextBlock: {
      label: "📄 پاراگراف و متن آزاد",
      fields: {
        content: { type: "textarea", label: "متن کامل (چندخطی)" },
        fontSize: { type: "number", label: "سایز فونت (px)" },
        align: {
          type: "radio",
          label: "تراز متن",
          options: [
            { label: "راست", value: "right" },
            { label: "وسط", value: "center" },
            { label: "هم‌تراز", value: "justify" },
            { label: "چپ", value: "left" },
          ],
        },
        maxWidth: {
          type: "radio",
          label: "عرض متن",
          options: [
            { label: "کامل", value: "full" },
            { label: "متوسط (4XL)", value: "4xl" },
            { label: "خوانا (2XL)", value: "2xl" },
          ],
        },
        color: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ متن" value={value || ""} onChange={onChange} />
          ),
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ کادر پس‌زمینه (اختیاری)" value={value || ""} onChange={onChange} />
          ),
        },
        padding: { type: "number", label: "فاصله داخلی کادر (px)" },
        borderRadius: { type: "number", label: "گردی گوشه کادر (px)" },
      },
      defaultProps: {
        content: "متن دلخواه خود را اینجا بنویسید. می‌توانید رنگ، ترازبندی، اندازه فونت و کادر پس‌زمینه آن را آزادانه تنظیم کنید.",
        fontSize: 15,
        align: "right",
        maxWidth: "full",
        color: "",
        bgColor: "",
        padding: 0,
        borderRadius: 16,
      },
      render: (props) => <PuckText {...props} />,
    },

    ButtonGroupBlock: {
      label: "🔘 دکمه و گروه دکمه‌ها (CTA)",
      fields: {
        align: {
          type: "radio",
          label: "ترازبندی دکمه‌ها",
          options: [
            { label: "راست", value: "right" },
            { label: "وسط", value: "center" },
            { label: "چپ", value: "left" },
          ],
        },
        gap: { type: "number", label: "فاصله بین دکمه‌ها (px)" },
        buttons: {
          type: "array",
          label: "لیست دکمه‌ها",
          arrayFields: {
            label: { type: "text", label: "متن دکمه" },
            url: { type: "text", label: "لینک مقصد" },
            icon: { type: "text", label: "آیکون / ایموجی (اختیاری)" },
            variant: {
              type: "select",
              label: "رنگ و استایل",
              options: [
                { label: "آبی اصلی", value: "primary" },
                { label: "سبز فروش", value: "emerald" },
                { label: "خطی (Outline)", value: "outline" },
                { label: "شیشه‌ای (Glass)", value: "glass" },
                { label: "قرمز تاکیدی", value: "rose" },
              ],
            },
            size: {
              type: "radio",
              label: "سایز",
              options: [
                { label: "کوچک", value: "sm" },
                { label: "متوسط", value: "md" },
                { label: "بزرگ", value: "lg" },
              ],
            },
            openInNewTab: {
              type: "radio",
              label: "باز شدن در تب جدید",
              options: [{ label: "خیر", value: false }, { label: "بله", value: true }],
            },
          },
          defaultItemProps: {
            label: "مشاهده محصولات",
            url: "/products",
            icon: "🛍️",
            variant: "primary",
            size: "md",
            openInNewTab: false,
          },
        },
      },
      defaultProps: {
        align: "right",
        gap: 12,
        buttons: [
          {
            label: "مشاهده کاتالوگ محصولات",
            url: "/products",
            icon: "🛍️",
            variant: "primary",
            size: "md",
            openInNewTab: false,
          },
          {
            label: "مشاوره و تماس با ما",
            url: "/contact",
            icon: "📞",
            variant: "glass",
            size: "md",
            openInNewTab: false,
          },
        ],
      },
      render: (props) => <PuckButtonGroup {...props} />,
    },

    ImageBannerBlock: {
      label: "🖼️ تصویر و بنر اختصاصی (با آپلود مستقیم)",
      fields: {
        imageUrl: {
          type: "custom",
          render: ({ value, onChange }) => (
            <MediaUploaderCustomField label="تصویر بنر" value={value || ""} onChange={onChange} />
          ),
        },
        alt: { type: "text", label: "متن جایگزین سئو (Alt)" },
        caption: { type: "text", label: "توضیح زیر تصویر (اختیاری)" },
        linkUrl: { type: "text", label: "لینک کلیک روی کل تصویر (اختیاری)" },
        height: { type: "number", label: "ارتفاع ثابت (px - صفر = خودکار)" },
        objectFit: {
          type: "radio",
          label: "نحوه قرارگیری تصویر",
          options: [
            { label: "پر کردن کادر (Cover)", value: "cover" },
            { label: "نمایش کامل بدون برش (Contain)", value: "contain" },
          ],
        },
        borderRadius: { type: "number", label: "گردی گوشه‌ها (px)" },
        overlayTitle: { type: "text", label: "تیتر روی عکس (اختیاری)" },
        overlaySubtitle: { type: "text", label: "توضیح روی عکس (اختیاری)" },
        overlayCtaText: { type: "text", label: "متن دکمه روی عکس (اختیاری)" },
        overlayCtaUrl: { type: "text", label: "لینک دکمه روی عکس" },
      },
      defaultProps: {
        imageUrl: "",
        alt: "بنر آکسون کور",
        caption: "",
        linkUrl: "",
        height: 0,
        objectFit: "cover",
        borderRadius: 24,
        overlayTitle: "",
        overlaySubtitle: "",
        overlayCtaText: "",
        overlayCtaUrl: "",
      },
      render: (props) => <PuckImageBanner {...props} />,
    },

    GallerySliderBlock: {
      label: "🎞️ گالری تصاویر و اسلایدر اختصاصی",
      fields: {
        heading: { type: "text", label: "عنوان گالری (اختیاری)" },
        mode: {
          type: "select",
          label: "حالت نمایش",
          options: [
            { label: "اسلایدر تعاملی", value: "slider" },
            { label: "شبکه ۲ ستونه", value: "grid-2" },
            { label: "شبکه ۳ ستونه", value: "grid-3" },
            { label: "شبکه ۴ ستونه", value: "grid-4" },
          ],
        },
        aspectRatio: {
          type: "radio",
          label: "نسبت ابعاد تصاویر",
          options: [
            { label: "16:9", value: "16/9" },
            { label: "4:3", value: "4/3" },
            { label: "مربعی 1:1", value: "1/1" },
          ],
        },
        borderRadius: { type: "number", label: "گردی گوشه‌ها (px)" },
        items: {
          type: "array",
          label: "تصاویر گالری",
          arrayFields: {
            imageUrl: {
              type: "custom",
              render: ({ value, onChange }) => (
                <MediaUploaderCustomField label="تصویر" value={value || ""} onChange={onChange} />
              ),
            },
            title: { type: "text", label: "عنوان تصویر" },
            caption: { type: "text", label: "توضیح کوتاه" },
            linkUrl: { type: "text", label: "لینک (اختیاری)" },
          },
          defaultItemProps: { imageUrl: "", title: "تصویر جدید", caption: "", linkUrl: "" },
        },
      },
      defaultProps: {
        heading: "گالری تصاویر",
        mode: "grid-3",
        aspectRatio: "16/9",
        borderRadius: 20,
        items: [
          { imageUrl: "", title: "تصویر اول", caption: "توضیح کوتاه تصویر اول", linkUrl: "" },
          { imageUrl: "", title: "تصویر دوم", caption: "توضیح کوتاه تصویر دوم", linkUrl: "" },
          { imageUrl: "", title: "تصویر سوم", caption: "توضیح کوتاه تصویر سوم", linkUrl: "" },
        ],
      },
      render: (props) => <PuckGallerySlider {...props} />,
    },

    FlexibleCardsBlock: {
      label: "🃏 کارت‌های چندمنظوره (قیمت‌گذاری / خدمات / بنتو)",
      fields: {
        heading: { type: "text", label: "عنوان بخش" },
        subtitle: { type: "text", label: "زیرعنوان" },
        columns: {
          type: "radio",
          label: "تعداد ستون",
          options: [
            { label: "۲ ستون", value: "2" },
            { label: "۳ ستون", value: "3" },
            { label: "۴ ستون", value: "4" },
          ],
        },
        cardStyle: {
          type: "radio",
          label: "سبک کارت‌ها",
          options: [
            { label: "توپر مدرن", value: "solid" },
            { label: "شیشه‌ای (Glass)", value: "glass" },
            { label: "خطی (Bordered)", value: "bordered" },
          ],
        },
        items: {
          type: "array",
          label: "کارت‌ها",
          arrayFields: {
            icon: { type: "text", label: "آیکون / ایموجی" },
            imageUrl: {
              type: "custom",
              render: ({ value, onChange }) => (
                <MediaUploaderCustomField label="تصویر کارت (اختیاری)" value={value || ""} onChange={onChange} />
              ),
            },
            badge: { type: "text", label: "برچسب" },
            title: { type: "text", label: "عنوان کارت" },
            priceText: { type: "text", label: "قیمت یا عدد شاخص (اختیاری)" },
            description: { type: "textarea", label: "توضیح" },
            featuresText: { type: "textarea", label: "لیست ویژگی‌ها (هر خط یک مورد)" },
            ctaText: { type: "text", label: "متن دکمه (اختیاری)" },
            ctaUrl: { type: "text", label: "لینک دکمه" },
            highlighted: {
              type: "radio",
              label: "کارت ویژه / برجسته",
              options: [{ label: "عادی", value: false }, { label: "برجسته", value: true }],
            },
          },
          defaultItemProps: {
            icon: "⚡",
            title: "عنوان کارت جدید",
            description: "توضیح کوتاه",
            highlighted: false,
          },
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value || ""} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        heading: "پکیج‌ها و خدمات تخصصی آکسون کور",
        subtitle: "مناسب برای معرفی خدمات، پلن‌های فروش سازمانی یا ویژگی‌های کلیدی",
        columns: "3",
        cardStyle: "solid",
        items: [
          {
            icon: "⚡",
            badge: "استاندارد",
            title: "سفارش تکی",
            priceText: "ارسال فوری",
            description: "مناسب کاربران خانگی و حرفه‌ای با ضمانت اصالت کالا",
            featuresText: "ضمانت سلامت فیزیکی\nپشتیبانی آنلاین\nارسال پیشتاز",
            ctaText: "مشاهده محصولات",
            ctaUrl: "/products",
            highlighted: false,
          },
          {
            icon: "👑",
            badge: "محبوب‌ترین",
            title: "فروش سازمانی (B2B)",
            priceText: "قیمت همکاری",
            description: "تأمین تجهیزات شرکت‌ها و استودیوها با فاکتور رسمی و مشاوره اختصاصی",
            featuresText: "تخفیف پلکانی تعداد\nمشاوره سخت‌افزاری رایگان\nاولویت تأمین و ارسال",
            ctaText: "درخواست مشاوره",
            ctaUrl: "/contact",
            highlighted: true,
          },
          {
            icon: "🛡️",
            badge: "VIP",
            title: "پشتیبانی و گارانتی طلایی",
            priceText: "تضمین اصالت",
            description: "بررسی کامل سلامت قبل از ارسال و همراهی کامل تا تحویل",
            featuresText: "کد رهگیری پیامکی\nبسته‌بندی ضدضربه\nبازگشت طبق ضوابط",
            ctaText: "قوانین بازگشت",
            ctaUrl: "/refund-policy",
            highlighted: false,
          },
        ],
        bgColor: "transparent",
      },
      render: (props) => <PuckFlexibleCards {...props} />,
    },

    SmartProductShowcase: {
      label: "🛍️ ویترین هوشمند محصولات (فیلتر دسته و تخفیف)",
      fields: {
        badge: { type: "text", label: "برچسب بالا" },
        heading: { type: "text", label: "عنوان ویترین" },
        subtitle: { type: "text", label: "زیرعنوان" },
        categoryFilter: { type: "text", label: "فیلتر نام دسته‌بندی (خالی یا all = همه)" },
        onlyDiscounted: {
          type: "radio",
          label: "فقط محصولات تخفیف‌دار",
          options: [{ label: "همه محصولات", value: false }, { label: "فقط تخفیف‌دار", value: true }],
        },
        limit: { type: "number", label: "تعداد نمایش (مثلاً 4 یا 8)" },
        columns: {
          type: "radio",
          label: "تعداد ستون در دسکتاپ",
          options: [
            { label: "۲ ستون", value: "2" },
            { label: "۳ ستون", value: "3" },
            { label: "۴ ستون", value: "4" },
          ],
        },
        ctaText: { type: "text", label: "متن لینک مشاهده همه" },
        ctaUrl: { type: "text", label: "آدرس لینک" },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value || ""} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "🔥 منتخب فروشگاه",
        heading: "جدیدترین محصولات آکسون کور",
        subtitle: "اتصال زنده به انبار و قیمت‌های به‌روز فروشگاه",
        categoryFilter: "all",
        onlyDiscounted: false,
        limit: 4,
        columns: "4",
        ctaText: "مشاهده همه محصولات",
        ctaUrl: "/products",
        bgColor: "transparent",
      },
      render: (props) => <PuckSmartProductShowcase {...props} />,
    },

    CountdownOfferBlock: {
      label: "⏳ بنر جشنواره با شمارشگر معکوس و کد تخفیف",
      fields: {
        badge: { type: "text", label: "برچسب کمپین" },
        heading: { type: "text", label: "تیتر اصلی جشنواره" },
        subtitle: { type: "textarea", label: "توضیح جشنواره" },
        endDateIso: { type: "text", label: "تاریخ پایان (فرمت: 2027-02-01T23:59:00)" },
        couponCode: { type: "text", label: "کد تخفیف قابل کپی (اختیاری)" },
        ctaText: { type: "text", label: "متن دکمه" },
        ctaUrl: { type: "text", label: "لینک دکمه" },
        bgGradient: { type: "text", label: "گرادیان پس‌زمینه CSS" },
        bgImage: {
          type: "custom",
          render: ({ value, onChange }) => (
            <MediaUploaderCustomField label="تصویر پس‌زمینه (اختیاری)" value={value || ""} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "🔥 پیشنهاد محدود",
        heading: "جشنواره فروش ویژه محصولات منتخب آکسون کور",
        subtitle: "روی کد تخفیف کلیک کنید تا کپی شود و در مرحله تسویه‌حساب اعمال نمایید.",
        endDateIso: "2027-06-01T23:59:00",
        couponCode: "AXON15",
        ctaText: "ورود به جشنواره",
        ctaUrl: "/products",
        bgGradient: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #0284c7 100%)",
        bgImage: "",
      },
      render: (props) => <PuckCountdownOffer {...props} />,
    },

    TestimonialsBlock: {
      label: "⭐ دیدگاه‌ها و نظرات مشتریان",
      fields: {
        badge: { type: "text", label: "برچسب بالا" },
        heading: { type: "text", label: "عنوان بخش" },
        subtitle: { type: "text", label: "زیرعنوان" },
        columns: {
          type: "radio",
          label: "تعداد ستون",
          options: [{ label: "۲ ستون", value: "2" }, { label: "۳ ستون", value: "3" }],
        },
        items: {
          type: "array",
          label: "لیست دیدگاه‌ها",
          arrayFields: {
            name: { type: "text", label: "نام مشتری" },
            role: { type: "text", label: "عنوان / شهر" },
            rating: { type: "number", label: "امتیاز (1 تا 5)" },
            quote: { type: "textarea", label: "متن دیدگاه" },
          },
          defaultItemProps: { name: "خریدار تاییدشده", role: "تهران", rating: 5, quote: "کیفیت عالی و ارسال سریع." },
        },
        bgColor: {
          type: "custom",
          render: ({ value, onChange }) => (
            <ColorPickerCustomField label="رنگ پس‌زمینه بخش" value={value || ""} onChange={onChange} />
          ),
        },
      },
      defaultProps: {
        badge: "⭐ اعتماد خریداران",
        heading: "تجربه خرید مشتریان آکسون کور",
        subtitle: "بازخورد واقعی خریداران از کیفیت بسته‌بندی، اصالت و سرعت ارسال",
        columns: "3",
        items: [
          { name: "سارا محمدی", role: "شیراز", rating: 5, quote: "بسته‌بندی بسیار ایمن بود و محصول کاملاً اورجینال و پلمپ به دستم رسید." },
          { name: "امیرحسین رضایی", role: "تهران", rating: 5, quote: "پشتیبانی آنلاین خیلی سریع راهنمایی کرد و کد رهگیری همان روز پیامک شد." },
          { name: "مهدی کریمی", role: "اصفهان", rating: 5, quote: "کیفیت بالا و قیمت منصفانه؛ قطعاً برای خریدهای بعدی هم همینجا انتخاب اول من است." },
        ],
        bgColor: "transparent",
      },
      render: (props) => <PuckTestimonials {...props} />,
    },

    CustomCodeBlock: {
      label: "💻 کد آزاد HTML / CSS / Embed (بدون محدودیت)",
      fields: {
        label: { type: "text", label: "نام یادآور این بلوک" },
        containerWidth: {
          type: "radio",
          label: "عرض بلوک",
          options: [
            { label: "تمام‌عرض", value: "full" },
            { label: "استاندارد (7XL)", value: "7xl" },
            { label: "متوسط (5XL)", value: "5xl" },
          ],
        },
        paddingY: { type: "number", label: "فاصله عمودی (px)" },
        html: { type: "textarea", label: "کد HTML یا Embed (نقشه، جدول، کارت سفارشی...)" },
        css: { type: "textarea", label: "کد CSS اختصاصی این بلوک (اختیاری)" },
      },
      defaultProps: {
        label: "بخش سفارشی HTML",
        containerWidth: "7xl",
        paddingY: 16,
        html: '<div class="p-6 rounded-3xl bg-sky-500/10 border border-sky-500/30 text-center font-bold">هر کد HTML، جدول، نقشه یا طراحی سفارشی را می‌توانید اینجا قرار دهید.</div>',
        css: "",
      },
      render: (props) => <PuckCustomCode {...props} />,
    },
  },
};
