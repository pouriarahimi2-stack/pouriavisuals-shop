// File Path: lib/revalidateStore.ts
import { revalidatePath, revalidateTag } from "next/cache";

export const SITE_INFO_CACHE_TAG = "site-info";

export type RevalidateScope =
  | "all"
  | "products"
  | "banners"
  | "blog"
  | "news"
  | "settings";

export function revalidateSiteInfoCache() {
  try {
    revalidateTag(SITE_INFO_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate site-info tag skipped:", err);
  }
}

export function revalidateStorefront(scope: RevalidateScope = "all") {
  try {
    if (scope === "all" || scope === "settings") {
      revalidateSiteInfoCache();
      revalidatePath("/", "layout");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "products") {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/products/[id]", "page");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "banners") {
      revalidateSiteInfoCache();
      revalidatePath("/");
      return;
    }

    if (scope === "blog") {
      revalidatePath("/");
      revalidatePath("/blog");
      revalidatePath("/blog/[id]", "page");
      revalidatePath("/products/[id]", "page");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "news") {
      revalidatePath("/");
      revalidatePath("/news");
      revalidatePath("/news/[slug]", "page");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }
  } catch (err) {
    console.warn("Revalidate storefront skipped:", err);
  }
}
