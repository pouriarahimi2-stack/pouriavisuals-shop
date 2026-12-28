// File Path: app/api/admin/auth/route.ts
import { recordSubAdminActivity } from "@/lib/subAdminMonitor";
import { NextRequest, NextResponse } from "next/server";
import { verifyPayload, signPayload, COOKIE_NAME } from "@/lib/session";
import { getAllAdminUsers, verifySubAdminCredentials } from "@/lib/adminUsersStorage";
import { getMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { authSecurity } from "@/lib/authSecurity";
import { rateLimiter } from "@/lib/rateLimiter";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { isAdminSessionRevoked } from "@/lib/sessionRevocation";

export const dynamic = "force-dynamic";

function extractClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "127.0.0.1"
  );
}

export async function GET(req: NextRequest) {
  try {
    const token =
      req.cookies.get(COOKIE_NAME)?.value ||
      req.cookies.get("axon_admin_session")?.value;

    if (!token) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const session = await verifyPayload(token);
    if (!session || (session.sid && (await isAdminSessionRevoked(session.sid)))) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const sessionAny = session as any;
    const allUsers = await getAllAdminUsers();
    const sessionUsername = String(sessionAny.username || "").trim().toLowerCase();
    const sessionUserId = String(sessionAny.userId || sessionAny.id || "").trim();

    let freshUser = allUsers.find(
      (u) =>
        (sessionUsername && u.username.toLowerCase() === sessionUsername) ||
        (sessionUserId && String(u.id) === sessionUserId)
    );

    if (!freshUser && sessionAny.role === "superadmin") {
      freshUser = allUsers.find(
        (u) => u.role === "superadmin" || u.username.toLowerCase() === "admin"
      );
    }

    const resolvedRole = freshUser?.role || sessionAny.role || "superadmin";
    const resolvedPerms =
      resolvedRole === "superadmin"
        ? ["all"]
        : Array.isArray(freshUser?.permissions)
        ? freshUser.permissions
        : Array.isArray(sessionAny.permissions)
        ? sessionAny.permissions
        : ["dashboard"];

    const resolvedTheme: "dark" | "light" =
      (freshUser?.ui_theme || sessionAny.ui_theme) === "light" ? "light" : "dark";

    return NextResponse.json(
      {
        success: true,
        authenticated: true,
        user: {
          id: freshUser?.id || sessionUserId || "master-superadmin",
          username: freshUser?.username || sessionAny.username || "admin",
          full_name: freshUser?.full_name || sessionAny.username || "مدیر ارشد",
          role: resolvedRole,
          permissions: resolvedPerms,
          ui_theme: resolvedTheme,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}

export async function POST(req: NextRequest) {
  const clientIp = extractClientIp(req);

  try {
    const rateStatus = authSecurity.checkRateLimit(clientIp);
    const dbRate = await rateLimiter.checkLimit(
      clientIp,
      "admin_login_attempt",
      12,
      15
    );

    if (!rateStatus.allowed || !dbRate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً " +
            (rateStatus.waitMinutes || 15) +
            " دقیقه دیگر تلاش کنید.",
        },
        { status: 429 }
      );
    }

    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "فرمت JSON درخواست نامعتبر است." },
        { status: 400 }
      );
    }

    const rawUser = String(body?.username || body?.email || "").trim();
    const rawPass = String(body?.password || body?.pin || "").trim();

    if (!rawUser || !rawPass) {
      return NextResponse.json(
        { success: false, message: "نام کاربری و رمز عبور الزامی است." },
        { status: 400 }
      );
    }

    const subUserMatch = await verifySubAdminCredentials(rawUser, rawPass);
    if (subUserMatch) {
      authSecurity.resetAttempts(clientIp);
      recordSubAdminActivity({
        username: subUserMatch.username,
        full_name: subUserMatch.full_name,
        role: subUserMatch.role,
        eventType: "login",
        path: "/admin/login",
        method: "LOGIN",
        details: "🔑 ورود موفق به پنل مدیریت با نقش " + subUserMatch.role,
        ip: clientIp,
        userAgent: req.headers.get("user-agent") || "",
      }).catch(() => {});

      const resolvedTheme = subUserMatch.ui_theme === "light" ? "light" : "dark";
      const token = await signPayload({
        id: String(subUserMatch.id),
        userId: String(subUserMatch.id),
        username: subUserMatch.username,
        full_name: subUserMatch.full_name,
        role: subUserMatch.role as any,
        permissions: subUserMatch.permissions,
        ui_theme: resolvedTheme,
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
      });

      const res = NextResponse.json({
        success: true,
        authenticated: true,
        user: {
          id: subUserMatch.id,
          username: subUserMatch.username,
          full_name: subUserMatch.full_name,
          role: subUserMatch.role,
          permissions: subUserMatch.permissions,
          ui_theme: resolvedTheme,
        },
      });
      res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        sameSite: "lax",
        maxAge: 60 * 60 * 12,
      });
      return res;
    }

    const cleanUser = rawUser.toLowerCase();
    const { data: dbAdmin } = await supabaseAdmin
      .from("admin_users")
      .select("*")
      .ilike("username", cleanUser)
      .maybeSingle();

    if (dbAdmin) {
      const storedHash = dbAdmin.password_hash || dbAdmin.password;
      const isValid =
        Boolean(storedHash) &&
        (authSecurity.verifyPassword(rawPass, storedHash) || storedHash === rawPass);

      if (isValid) {
        authSecurity.resetAttempts(clientIp);
        const allUsers = await getAllAdminUsers();
        const reg = allUsers.find((u) => u.username.toLowerCase() === cleanUser);
        const resolvedRole = reg?.role || dbAdmin.role || "superadmin";
        const resolvedPerms =
          resolvedRole === "superadmin" ? ["all"] : reg?.permissions || ["dashboard"];
        const resolvedTheme = reg?.ui_theme === "light" ? "light" : "dark";

        const token = await signPayload({
          id: String(dbAdmin.id),
          userId: String(dbAdmin.id),
          username: dbAdmin.username,
          full_name: reg?.full_name || dbAdmin.full_name || dbAdmin.username,
          role: resolvedRole,
          permissions: resolvedPerms,
          ui_theme: resolvedTheme,
          exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
        });

        const res = NextResponse.json({
          success: true,
          authenticated: true,
          user: {
            id: dbAdmin.id,
            username: dbAdmin.username,
            full_name: reg?.full_name || dbAdmin.full_name || dbAdmin.username,
            role: resolvedRole,
            permissions: resolvedPerms,
            ui_theme: resolvedTheme,
          },
        });
        res.cookies.set(COOKIE_NAME, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          path: "/",
          sameSite: "lax",
          maxAge: 60 * 60 * 12,
        });
        return res;
      }
    }

    const isMasterUsername = cleanUser === "admin" || cleanUser === "superadmin";
    if (isMasterUsername) {
      const siteRow = await getMasterSiteInfoRow();
      const secCfg = siteRow?.homepage_layout_config?.auth_security_config || {};
      const configuredPin = String(
        secCfg.adminPin ||
          secCfg.adminDeck?.pin ||
          process.env.ADMIN_MASTER_PIN ||
          ""
      ).trim();
      const configuredPass = String(
        secCfg.adminPassword || process.env.ADMIN_PASSWORD || ""
      ).trim();

      const matchesConfigured =
        (configuredPin.length >= 4 && rawPass === configuredPin) ||
        (configuredPass.length >= 6 && rawPass === configuredPass);

      if (matchesConfigured) {
        authSecurity.resetAttempts(clientIp);
        const allUsers = await getAllAdminUsers();
        const superRecord = allUsers.find(
          (u) => u.role === "superadmin" || u.username.toLowerCase() === "admin"
        );
        const superTheme = superRecord?.ui_theme === "light" ? "light" : "dark";

        const token = await signPayload({
          id: superRecord?.id || "master-superadmin",
          userId: superRecord?.id || "master-superadmin",
          username: superRecord?.username || "admin",
          full_name: superRecord?.full_name || "مدیر ارشد کل سیستم",
          role: "superadmin",
          permissions: ["all"],
          ui_theme: superTheme,
          exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
        });

        const res = NextResponse.json({
          success: true,
          authenticated: true,
          user: {
            id: superRecord?.id || "master-superadmin",
            username: superRecord?.username || "admin",
            full_name: superRecord?.full_name || "مدیر ارشد کل سیستم",
            role: "superadmin",
            permissions: ["all"],
            ui_theme: superTheme,
          },
        });
        res.cookies.set(COOKIE_NAME, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          path: "/",
          sameSite: "lax",
          maxAge: 60 * 60 * 12,
        });
        return res;
      }
    }

    authSecurity.recordFailedAttempt(clientIp);
    return NextResponse.json(
      { success: false, message: "نام کاربری یا کلمه عبور امنیتی اشتباه است." },
      { status: 401 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || "خطا در ورود به سیستم." },
      { status: 500 }
    );
  }
}
