// File Path: app/api/user/delete-request/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { verifyAdminSession } from "@/lib/authSecurityHelper";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyCustomerToken, CUSTOMER_COOKIE_NAME } from "@/lib/customerSession";
import { verifyPhoneTokenSignature } from "@/app/api/send-otp/route";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const requests = Array.isArray(layoutCfg.data_deletion_requests)
      ? layoutCfg.data_deletion_requests
      : [];

    return NextResponse.json({ success: true, requests });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const reqPhone = String(body.phone || "")
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
      .replace(/\D/g, "");
    const fullName = String(body.fullName || "").trim().slice(0, 120);
    const reason = String(body.reason || "").trim().slice(0, 500);

    const cookieToken = req.cookies.get(CUSTOMER_COOKIE_NAME)?.value;
    const otpCookieToken = req.cookies.get("axon_verified_phone_token")?.value || "";
    let sessionPhone = "";
    if (cookieToken) {
      const session = await verifyCustomerToken(cookieToken);
      if (session?.phone) {
        sessionPhone = String(session.phone).replace(/\D/g, "");
      }
    }

    let rawPhone = "";
    if (sessionPhone) {
      if (reqPhone && reqPhone !== sessionPhone) {
        return NextResponse.json(
          { success: false, message: "شماره موبایل با حساب کاربری واردشده مطابقت ندارد." },
          { status: 403 }
        );
      }
      rawPhone = sessionPhone;
    } else if (
      /^09\d{9}$/.test(reqPhone) &&
      otpCookieToken &&
      verifyPhoneTokenSignature(reqPhone, otpCookieToken)
    ) {
      rawPhone = reqPhone;
    } else {
      return NextResponse.json(
        { success: false, message: "برای ثبت درخواست حذف حساب کاربری، ابتدا وارد حساب خود شوید." },
        { status: 401 }
      );
    }

    if (!/^09\d{9}$/.test(rawPhone)) {
      return NextResponse.json(
        { success: false, message: "شماره موبایل معتبر حساب کاربری الزامی است." },
        { status: 400 }
      );
    }

    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const existing: any[] = Array.isArray(layoutCfg.data_deletion_requests)
      ? layoutCfg.data_deletion_requests
      : [];

    const filtered = existing.filter((r) => !(r.phone === rawPhone && r.status === "pending"));
    const newReq = {
      id: "del_" + Date.now(),
      phone: rawPhone,
      fullName: fullName || "کاربر فروشگاه",
      reason: reason || "درخواست حذف حساب کاربری و اطلاعات شخصی",
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    await saveMasterSiteInfoRow(
      siteRow,
      { ...layoutCfg, data_deletion_requests: [newReq, ...filtered].slice(0, 100) },
      {}
    );

    return NextResponse.json({
      success: true,
      request: newReq,
      message:
        "درخواست حذف حساب و اطلاعات شخصی شما ثبت شد. تیم پشتیبانی حداکثر ظرف ۴۸ ساعت اطلاعات شما را پاکسازی و پیامک تایید ارسال می‌کند.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || "خطا در ثبت درخواست حذف اطلاعات." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const id = String(body.id || "").trim();
    const phone = String(body.phone || "").replace(/\D/g, "");
    const deleteRecord = Boolean(body.deleteCustomerRecord);

    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const list: any[] = Array.isArray(layoutCfg.data_deletion_requests)
      ? layoutCfg.data_deletion_requests
      : [];

    const updated = list.map((r) =>
      r.id === id
        ? { ...r, status: "completed", processedAt: new Date().toISOString() }
        : r
    );

    if (deleteRecord && phone) {
      try { await supabaseAdmin.from("customers").delete().eq("phone", phone); } catch {}
      try { await supabaseAdmin.from("crm_customers").delete().eq("phone", phone); } catch {}
      try { await supabaseAdmin.from("customer_wallets").delete().eq("customer_phone", phone); } catch {}
    }

    await saveMasterSiteInfoRow(
      siteRow,
      { ...layoutCfg, data_deletion_requests: updated },
      {}
    );

    return NextResponse.json({
      success: true,
      message: deleteRecord
        ? "اطلاعات مشتری از CRM و کیف پول حذف شد و وضعیت درخواست تکمیل گردید."
        : "وضعیت درخواست حذف داده به «انجام‌شده» تغییر یافت.",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json({ success: false, message: "دسترسی غیرمجاز" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ success: false, message: "شناسه درخواست الزامی است." }, { status: 400 });
    }
    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const list: any[] = Array.isArray(layoutCfg.data_deletion_requests)
      ? layoutCfg.data_deletion_requests
      : [];
    const filtered = list.filter((r) => String(r?.id) !== id);
    await saveMasterSiteInfoRow(
      siteRow,
      { ...layoutCfg, data_deletion_requests: filtered },
      {}
    );
    return NextResponse.json({
      success: true,
      removed: list.length - filtered.length,
      message: "درخواست از فهرست حذف شد.",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
