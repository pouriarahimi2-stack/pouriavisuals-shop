import React, { Suspense } from "react";
import AdminBlogManager from "@/components/AdminBlogManager";
export default function AdminRoutePage() {
  return <Suspense fallback={null}><AdminBlogManager /></Suspense>;
}
