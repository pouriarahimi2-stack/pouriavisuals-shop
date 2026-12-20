import React, { Suspense } from "react";
import AdminNewsManager from "@/components/admin/AdminNewsManager";
export default function AdminRoutePage() {
  return <Suspense fallback={null}><AdminNewsManager /></Suspense>;
}
