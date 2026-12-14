// File Path: app/api/unsubscribe/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { verifyUnsubscribeToken } from "@/lib/emailHelper";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const token = String(body.token || "").trim();
    const action = body.action === "resubscribe" ? "resubscribe" : "unsubscribe";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { success: false, message: "نشانی ایمیل معتبر وارد نشده است." },
        { status: 400 }
      );
    }

    if (token && !verifyUnsubscribeToken(email, token)) {
      return NextResponse.json(
        { success: false, message: "توکن امنیتی لغو اشتراک نامعتبر است." },
        { status: 403 }
      );
    }

    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const currentSet = new Set<string>(
      Array.isArray(layoutCfg.unsubscribed_emails)
        ? layoutCfg.unsubscribed_emails.map((e: string) => String(e).toLowerCase())
        : []
    );

    if (action === "resubscribe") {
      currentSet.delete(email);
    } else {
      currentSet.add(email);
    }

    await saveMasterSiteInfoRow(
      siteRow,
      { ...layoutCfg, unsubscribed_emails: Array.from(currentSet) },
      {}
    );

    return NextResponse.json({
      success: true,
      unsubscribed: action === "unsubscribe",
      message:
        action === "unsubscribe"
          ? "لغو اشتراک ایمیل شما با موفقیت ثبت شد."
          : "اشتراک ایمیل شما مجدداً فعال شد.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || "خطا در پردازش درخواست." },
      { status: 500 }
    );
  }
}
