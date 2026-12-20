import React, { Suspense } from "react";
import AdminAiMasterSuite from "@/components/admin/AdminAiMasterSuite";
export default function AdminRoutePage() {
  return <Suspense fallback={null}><AdminAiMasterSuite /></Suspense>;
}
