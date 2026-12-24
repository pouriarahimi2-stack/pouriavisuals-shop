// File Path: app/api/admin/footer-links/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { revalidateStorefront } from "@/lib/revalidateStore";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const { data } = await supabaseAdmin
      .from("site_info")
      .select("homepage_layout_config")
      .limit(1)
      .maybeSingle();
    const links = data?.homepage_layout_config?.globalBackground?.dynamicFooterLinks || [];
    return NextResponse.json({ success: true, links });
  } catch {
    return NextResponse.json({ success: false, links: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "فرمت JSON درخواست نامعتبر است." },
        { status: 400 }
      );
    }

    if (!body || !Array.isArray(body.links)) {
      return NextResponse.json(
        { success: false, message: "فهرست لینک‌های فوتر معتبر نیست." },
        { status: 400 }
      );
    }

    const sanitizedLinks = body.links.slice(0, 100);
    const { data: siteRow } = await supabaseAdmin
      .from("site_info")
      .select("id, homepage_layout_config")
      .limit(1)
      .maybeSingle();

    if (siteRow && siteRow.id) {
      const layoutCfg = siteRow.homepage_layout_config || {};
      const gbCfg = layoutCfg.globalBackground || {};
      await supabaseAdmin
        .from("site_info")
        .update({
          homepage_layout_config: {
            ...layoutCfg,
            globalBackground: { ...gbCfg, dynamicFooterLinks: sanitizedLinks },
          },
        })
        .eq("id", siteRow.id);
      try {
        revalidateStorefront();
      } catch {}
    }

    return NextResponse.json({ success: true, message: "لینک‌های فوتر ذخیره شدند." });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
