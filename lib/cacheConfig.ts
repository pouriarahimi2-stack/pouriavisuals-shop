// File Path: lib/cacheConfig.ts
export const CACHE_TAGS = {
  PRODUCTS: "products-cache",
  BLOGS: "blogs-cache",
  NEWS: "news-cache",
  SITE_INFO: "site-info-cache",
  ORDERS: "orders-cache",
};

export const REVALIDATE_TIMES = {
  LAYOUT: 60,
  HOME: 60,
  PRODUCTS: 60,
  BLOGS: 120,
  NEWS: 60,
  LEGAL: 300,
  SETTINGS: 300,
};
