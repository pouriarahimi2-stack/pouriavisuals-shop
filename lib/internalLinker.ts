// File Path: lib/internalLinker.ts
import { supabaseAdmin } from "@/lib/supabaseServer";

export interface InternalLinkTarget {
  keyword: string;
  href: string;
  title: string;
  type: "product" | "category";
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
}

function escapeAttr(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const SKIP_TAGS = new Set([
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "script",
  "style",
  "code",
  "pre",
  "button",
  "textarea",
]);

export function injectInternalLinks(
  html: string,
  targets: InternalLinkTarget[],
  maxLinks = 6
): string {
  if (!html || !Array.isArray(targets) || targets.length === 0 || maxLinks <= 0) {
    return html || "";
  }

  const sorted = [...targets]
    .filter((t) => t.keyword && t.keyword.trim().length >= 3 && t.href)
    .sort((a, b) => b.keyword.length - a.keyword.length);

  if (sorted.length === 0) return html;

  const segments = html.split(/(<[^>]+>)/g);
  const skipStack: string[] = [];
  const usedHrefs = new Set<string>();
  const usedKeywords = new Set<string>();
  let totalLinks = 0;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg) continue;

    if (seg.startsWith("<")) {
      const openMatch = seg.match(/^<\s*([a-zA-Z0-9]+)/);
      const closeMatch = seg.match(/^<\s*\/\s*([a-zA-Z0-9]+)/);
      const selfClosing = /\/\s*>$/.test(seg);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        const idx = skipStack.lastIndexOf(tag);
        if (idx !== -1) skipStack.splice(idx, 1);
      } else if (openMatch && !selfClosing) {
        const tag = openMatch[1].toLowerCase();
        if (SKIP_TAGS.has(tag)) skipStack.push(tag);
      }
      continue;
    }

    if (skipStack.length > 0 || totalLinks >= maxLinks) continue;

    let text = seg;
    for (const target of sorted) {
      if (totalLinks >= maxLinks) break;
      const kwLower = target.keyword.toLowerCase();
      if (usedHrefs.has(target.href) || usedKeywords.has(kwLower)) continue;

      const rx = new RegExp(
        `(^|[^\\p{L}\\p{N}])(${escapeRegExp(target.keyword)})(?=$|[^\\p{L}\\p{N}])`,
        "iu"
      );
      if (rx.test(text)) {
        const anchorTitle = escapeAttr(target.title || target.keyword);
        const safeHref = escapeAttr(target.href);
        text = text.replace(
          rx,
          `$1<a href="${safeHref}" title="${anchorTitle}" class="axon-internal-link">$2</a>`
        );
        usedHrefs.add(target.href);
        usedKeywords.add(kwLower);
        totalLinks++;
      }
    }
    segments[i] = text;
  }

  return segments.join("");
}

export async function fetchInternalLinkTargets(): Promise<InternalLinkTarget[]> {
  try {
    if (!supabaseAdmin) return [];
    const [{ data: products }, { data: categories }] = await Promise.all([
      supabaseAdmin
        .from("products")
        .select("id, title, name, category")
        .order("created_at", { ascending: false })
        .limit(80),
      supabaseAdmin.from("categories").select("name, title").limit(50),
    ]);

    const targets: InternalLinkTarget[] = [];
    const seen = new Set<string>();

    for (const p of products || []) {
      const title = String(p.title || p.name || "").trim();
      if (title.length >= 5 && !seen.has(title.toLowerCase())) {
        seen.add(title.toLowerCase());
        targets.push({
          keyword: title,
          href: `/products/${p.id}`,
          title: `مشاهده و خرید ${title}`,
          type: "product",
        });
      }
      const cat = String(p.category || "").trim();
      if (cat.length >= 3 && !seen.has("cat:" + cat.toLowerCase())) {
        seen.add("cat:" + cat.toLowerCase());
        targets.push({
          keyword: cat,
          href: `/products?category=${encodeURIComponent(cat)}`,
          title: `مشاهده محصولات دسته‌بندی ${cat}`,
          type: "category",
        });
      }
    }

    for (const c of categories || []) {
      const catName = String(c.name || c.title || "").trim();
      if (catName.length >= 3 && !seen.has("cat:" + catName.toLowerCase())) {
        seen.add("cat:" + catName.toLowerCase());
        targets.push({
          keyword: catName,
          href: `/products?category=${encodeURIComponent(catName)}`,
          title: `مشاهده محصولات دسته‌بندی ${catName}`,
          type: "category",
        });
      }
    }

    return targets;
  } catch {
    return [];
  }
}

export async function fetchRelatedArticlesForProduct(
  productTitle: string,
  productCategory?: string,
  productBrand?: string
) {
  try {
    if (!supabaseAdmin) return [];
    const { data: posts } = await supabaseAdmin
      .from("posts")
      .select("id, title, slug, category, image_url, excerpt, created_at")
      .order("created_at", { ascending: false })
      .limit(24);

    const list = Array.isArray(posts) ? posts : [];
    if (list.length === 0) return [];

    const tokens = [productTitle, productCategory || "", productBrand || ""]
      .join(" ")
      .toLowerCase()
      .split(/[\s\-_/|،,]+/)
      .filter((w) => w.length >= 3);

    const scored = list.map((post: any) => {
      const hay = `${post.title || ""} ${post.category || ""} ${post.excerpt || ""}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 2;
      }
      if (
        productCategory &&
        String(post.category || "").toLowerCase().includes(productCategory.toLowerCase())
      ) {
        score += 5;
      }
      return { post, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((x) => x.post);
  } catch {
    return [];
  }
}
