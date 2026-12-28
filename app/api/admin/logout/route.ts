// File Path: app/api/admin/logout/route.ts
import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifyPayload } from "@/lib/session";
import { revokeAdminSession } from "@/lib/sessionRevocation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const token =
      req.cookies.get(COOKIE_NAME)?.value ||
      req.cookies.get("axon_admin_session")?.value;
    if (token) {
      const session = await verifyPayload(token);
      if (session?.sid) {
        await revokeAdminSession(session.sid, session.exp);
      }
    }
  } catch {}

  const response = NextResponse.json({
    success: true,
    message: "خروج امن انجام شد و نشست شما باطل گردید.",
  });

  const cookieNames = [COOKIE_NAME, "axon_admin_session", "pv_admin_session"];
  for (const name of cookieNames) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }

  response.cookies.set("admin_logged_in", "", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
