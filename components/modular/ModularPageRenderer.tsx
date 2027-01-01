// File Path: components/modular/ModularPageRenderer.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Render } from "@measured/puck";
import { puckConfig } from "@/lib/puckConfig";
import { supabase } from "@/lib/supabase";

const CHROME_BLOCK_TYPES = new Set([
  "HeaderCapsuleBar",
  "GlobalFooterBlock",
  "GlobalHeaderMount",
  "GlobalFooterMount",
]);

interface Props {
  initialPage: any;
  slug: string;
  stripGlobalChrome?: boolean;
}

export default function ModularPageRenderer({
  initialPage,
  slug,
  stripGlobalChrome = true,
}: Props) {
  const [page, setPage] = useState<any>(initialPage);

  useEffect(() => {
    setPage(initialPage);
  }, [initialPage]);

  const fetchPage = useCallback(async () => {
    try {
      const res = await fetch(`/api/pages?slug=${encodeURIComponent(slug)}&t=${Date.now()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.page) {
        setPage(json.page);
      }
    } catch {}
  }, [slug]);

  useEffect(() => {
    const channel = supabase
      .channel(`realtime-puck-render-${slug}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "modular_pages" }, () => {
        fetchPage();
      })
      .subscribe();

    window.addEventListener("axon_pages_studio_updated", fetchPage);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("axon_pages_studio_updated", fetchPage);
    };
  }, [slug, fetchPage]);

  const renderData = useMemo(() => {
    const raw = page?.puck_data || page?.blocks;
    if (!raw || !Array.isArray(raw.content)) return null;
    if (!stripGlobalChrome) return raw;
    const filtered = raw.content.filter((b: any) => !CHROME_BLOCK_TYPES.has(String(b?.type || "")));
    return { ...raw, content: filtered };
  }, [page, stripGlobalChrome]);

  if (!renderData || renderData.content.length === 0) {
    return null;
  }

  return (
    <div className="w-full min-h-[60vh] font-sans select-text overflow-x-hidden" dir="rtl">
      <Render config={puckConfig} data={renderData} />
    </div>
  );
}
