// File Path: app/unsubscribe/layout.tsx
import React from "react";

export const dynamic = "force-dynamic";

export default function DynamicSegmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
