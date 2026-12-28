// File Path: lib/revalidateStore.ts
import { revalidatePath, revalidateTag } from "next/cache";

export const SITE_INFO_CACHE_TAG = "site-info";
export const PRODUCTS_CACHE_TAG = "products";
export const BANNERS_CACHE_TAG = "banners";
export const CATEGORIES_CACHE_TAG = "categories";
export const BLOGS_CACHE_TAG = "blogs";
export const NEWS_CACHE_TAG = "news";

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

export function revalidateProductsCache() {
  try {
    revalidateTag(PRODUCTS_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate products tag skipped:", err);
  }
}

export function revalidateBannersCache() {
  try {
    revalidateTag(BANNERS_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate banners tag skipped:", err);
  }
}

export function revalidateCategoriesCache() {
  try {
    revalidateTag(CATEGORIES_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate categories tag skipped:", err);
  }
}

export function revalidateBlogsCache() {
  try {
    revalidateTag(BLOGS_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate blogs tag skipped:", err);
  }
}

export function revalidateNewsCache() {
  try {
    revalidateTag(NEWS_CACHE_TAG);
  } catch (err) {
    console.warn("Revalidate news tag skipped:", err);
  }
}

export function revalidateStorefront(scope: RevalidateScope = "all") {
  try {
    if (scope === "all") {
      revalidateSiteInfoCache();
      revalidateProductsCache();
      revalidateBannersCache();
      revalidateCategoriesCache();
      revalidateBlogsCache();
      revalidateNewsCache();
      revalidatePath("/", "layout");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "settings") {
      revalidateSiteInfoCache();
      revalidatePath("/", "layout");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "products") {
      revalidateProductsCache();
      revalidateCategoriesCache();
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/products/[id]", "page");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "banners") {
      revalidateBannersCache();
      revalidateSiteInfoCache();
      revalidatePath("/");
      return;
    }

    if (scope === "blog") {
      revalidateBlogsCache();
      revalidatePath("/");
      revalidatePath("/blog");
      revalidatePath("/blog/[id]", "page");
      revalidatePath("/products/[id]", "page");
      revalidatePath("/llms.txt");
      revalidatePath("/sitemap.xml");
      return;
    }

    if (scope === "news") {
      revalidateNewsCache();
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
