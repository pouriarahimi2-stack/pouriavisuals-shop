// File Path: app/products/[id]/page.tsx
import { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabaseServer";
import ProductDetailClient from "@/components/ProductDetailClient";
import { unpackProductRow } from "@/lib/productUnpacker";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { normalizeSystemSettings } from "@/lib/systemSettings";
import { notFound } from "next/navigation";
import Link from "next/link";
import { fetchRelatedArticlesForProduct } from "@/lib/internalLinker";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  try {
    const [{ data: rawProd }, siteRow] = await Promise.all([
      supabaseAdmin.from("products").select("*").eq("id", id).maybeSingle(),
      getMasterSiteInfoRow(),
    ]);

    const sys = normalizeSystemSettings(
      siteRow?.homepage_layout_config || {},
      siteRow
    );
    const baseUrl = (
      sys.canonicalBaseUrl ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "https://axoncore.ir"
    ).replace(/\/+$/, "");
    const siteName = sys.site_name || "آکسون کور";
    const allowIndex = !sys.noIndex;

    if (rawProd) {
      const p = unpackProductRow(rawProd);
      const title = p.meta_title || `${p.title} | ${siteName}`;
      const desc =
        p.meta_description ||
        p.description?.slice(0, 155) ||
        `خرید آنلاین ${p.title} با تضمین اصالت فیزیکی و ارسال سریع از ${siteName}.`;
      const productUrl = `${baseUrl}/products/${p.id}`;
      const dynamicOgUrl = `${productUrl}/opengraph-image`;

      const isAvailable = p.is_available !== false && Number(p.stock ?? 0) > 0;
      const basePrice = Number(p.price || 0);
      const discountPrice =
        p.discount_price &&
        Number(p.discount_price) > 0 &&
        Number(p.discount_price) < basePrice
          ? Number(p.discount_price)
          : null;
      const finalPrice = discountPrice ? discountPrice : basePrice;

      return {
        title,
        description: desc,
        robots: {
          index: allowIndex,
          follow: allowIndex,
          googleBot: { index: allowIndex, follow: allowIndex },
        },
        alternates: {
          canonical: productUrl,
        },
        openGraph: {
          title,
          description: desc,
          url: productUrl,
          siteName,
          images: [
            {
              url: dynamicOgUrl,
              width: 1200,
              height: 630,
              alt: title,
            },
          ],
          type: "website",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description: desc,
          images: [dynamicOgUrl],
        },
        other: {
          product_id: String(p.id),
          product_name: String(p.title || p.name || "کالای دیجیتال"),
          product_price: isAvailable ? String(finalPrice) : "0",
          product_old_price:
            isAvailable && discountPrice ? String(basePrice) : String(finalPrice),
          availability: isAvailable ? "instock" : "outofstock",
          guarantee: String(p.warranty || "۱۸ ماه گارانتی اصالت طلایی"),
        },
      };
    }
  } catch (e) {
    console.error("Metadata error:", e);
  }

  return {
    title: "جزئیات محصول | آکسون کور",
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params;

  const [{ data: rawProduct }, siteRow, reviewsRes] = await Promise.all([
    supabaseAdmin.from("products").select("*").eq("id", id).maybeSingle(),
    getMasterSiteInfoRow(),
    supabaseAdmin
      .from("product_reviews")
      .select("rating")
      .eq("product_id", id)
      .eq("is_approved", true),
  ]);

  if (!rawProduct) {
    notFound();
  }

  const sys = normalizeSystemSettings(
    siteRow?.homepage_layout_config || {},
    siteRow
  );
  const product = unpackProductRow(rawProduct);
  const relatedArticles = await fetchRelatedArticlesForProduct(
    product.title || product.name || "",
    product.category || "",
    product.brand || ""
  );
  const baseUrl = (
    sys.canonicalBaseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://axoncore.ir"
  ).replace(/\/+$/, "");
  const isAvailable =
    product.is_available !== false && Number(product.stock ?? 0) > 0;
  const finalPrice = product.discount_price || product.price || 0;
  const imageUrl =
    product.image && product.image.startsWith("http")
      ? product.image
      : baseUrl + (product.image || "/placeholder.png");

  const approvedReviews = Array.isArray(reviewsRes.data) ? reviewsRes.data : [];
  const reviewCount = approvedReviews.length;
  const avgRating =
    reviewCount > 0
      ? (
          approvedReviews.reduce(
            (sum: number, r: any) => sum + Number(r.rating || 5),
            0
          ) / reviewCount
        ).toFixed(1)
      : null;

  const productJsonLd: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title || product.name,
    image: [imageUrl],
    description:
      product.description?.replace(/<[^>]*>?/gm, "").slice(0, 200) ||
      product.title,
    sku: product.sku || "AXON-" + product.id,
    brand: {
      "@type": "Brand",
      name: product.brand || "Axon Core",
    },
    offers: {
      "@type": "Offer",
      url: baseUrl + "/products/" + product.id,
      priceCurrency: "IRR",
      price: isAvailable ? Math.round(finalPrice * 10) : 0,
      availability: isAvailable
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        name: sys.site_name || "آکسون کور",
      },
    },
  };

  if (reviewCount > 0 && avgRating) {
    productJsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: avgRating,
      reviewCount: String(reviewCount),
    };
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd)
            .replace(/</g, "\u003c")
            .replace(/>/g, "\u003e"),
        }}
      />
      <ProductDetailClient initialProduct={product} productId={id} />
      {relatedArticles.length > 0 && (
        <section
          dir="rtl"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 pt-4 space-y-4 font-sans"
        >
          <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
            <h2 className="text-sm sm:text-base font-black text-[var(--accent-blue)]">
              📚 راهنمای خرید و مقالات مرتبط با {product.category || product.title}
            </h2>
            <Link
              href="/blog"
              className="text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--accent-blue)] transition"
            >
              مشاهده همه مقالات ←
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedArticles.map((art: any) => (
              <Link
                key={art.id}
                href={`/blog/${encodeURIComponent(art.slug || art.id)}`}
                className="p-4 rounded-2xl bg-[var(--modal-bg)] border border-[var(--card-border)] hover:border-[var(--accent-blue)] transition flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  {art.image_url && (
                    <img
                      src={art.image_url}
                      alt={art.title}
                      loading="lazy"
                      className="w-full h-32 object-cover rounded-xl border border-[var(--card-border)]"
                    />
                  )}
                  <h3 className="text-xs sm:text-sm font-black leading-relaxed line-clamp-2 text-[var(--text-primary)]">
                    {art.title}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-[var(--accent-blue)]">
                  مطالعه مقاله ←
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}