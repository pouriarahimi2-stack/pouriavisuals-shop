// File Path: lib/revalidateStore.ts
import { revalidatePath } from "next/cache";

export type RevalidateScope =
  | "all"
  | "products"
  | "banners"
  | "blog"
  | "news"
  | "settings";

export function revalidateStorefront(scope: RevalidateScope = "all") {
  try {
    if (scope === "all" || scope === "settings") {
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
