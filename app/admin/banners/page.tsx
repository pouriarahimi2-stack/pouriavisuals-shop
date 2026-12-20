import React, { Suspense } from "react";
import AdminBanners from "@/components/AdminBanners";
export default function AdminRoutePage() {
  return <Suspense fallback={null}><AdminBanners /></Suspense>;
}
