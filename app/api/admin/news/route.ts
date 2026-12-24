// File Path: app/api/admin/news/route.ts
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/authSecurityHelper";
import {
  GET as baseGET,
  POST as basePOST,
  PUT as basePUT,
  DELETE as baseDELETE,
} from "@/app/api/news/route";

export const dynamic = "force-dynamic";

type ReqHandler = (req: NextRequest) => Promise<Response> | Response;

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  return (baseGET as unknown as ReqHandler)(req);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  return (basePOST as unknown as ReqHandler)(req);
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  return (basePUT as unknown as ReqHandler)(req);
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;
  return (baseDELETE as unknown as ReqHandler)(req);
}
