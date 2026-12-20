import React, { Suspense } from "react";
import AdminCustomers from "@/components/admin/AdminCustomers";
export default function AdminRoutePage() {
  return <Suspense fallback={null}><AdminCustomers /></Suspense>;
}
