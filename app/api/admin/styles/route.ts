// File Path: app/api/admin/styles/route.ts
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/authSecurityHelper";
import { GET as stylesGet, POST as stylesPost } from "@/app/api/styles/route";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  const res = await (stylesGet as (r?: NextRequest) => Promise<Response>)(req);
  try {
    res.headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0");
  } catch {}
  return res;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  const res = await (stylesPost as (r: NextRequest) => Promise<Response>)(req);
  try {
    res.headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0");
  } catch {}
  return res;
}
