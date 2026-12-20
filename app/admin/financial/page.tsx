import React, { Suspense } from "react";
import AdminInventoryManager from "@/components/AdminInventoryManager";
export default function AdminRoutePage() {
  return <AdminInventoryManager defaultSubTab="accounting" />;
}
