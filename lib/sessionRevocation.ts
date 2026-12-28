// File Path: lib/sessionRevocation.ts
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";

interface RevokedEntry {
  sid: string;
  exp: number;
}

const memRevoked = new Map<string, number>();
let lastDbSyncAt = 0;
const DB_SYNC_TTL_MS = 15_000;
const MAX_REVOKED_ENTRIES = 250;

function pruneMemory(nowSec: number) {
  for (const [sid, exp] of memRevoked.entries()) {
    if (exp <= nowSec) memRevoked.delete(sid);
  }
}

function normalizeEntries(raw: any, nowSec: number): RevokedEntry[] {
  if (!Array.isArray(raw)) return [];
  const dedup = new Map<string, number>();
  for (const item of raw) {
    const sid = typeof item === "string" ? item.trim() : String(item?.sid || "").trim();
    const exp =
      typeof item === "object" && item?.exp
        ? Number(item.exp)
        : nowSec + 7 * 24 * 60 * 60;
    if (sid && Number.isFinite(exp) && exp > nowSec) {
      dedup.set(sid, exp);
    }
  }
  return Array.from(dedup.entries())
    .map(([sid, exp]) => ({ sid, exp }))
    .slice(-MAX_REVOKED_ENTRIES);
}

export async function revokeAdminSession(sid?: string | null, exp?: number): Promise<void> {
  const cleanSid = String(sid || "").trim();
  if (!cleanSid) return;

  const nowSec = Math.floor(Date.now() / 1000);
  const effectiveExp =
    Number.isFinite(Number(exp)) && Number(exp) > nowSec
      ? Number(exp)
      : nowSec + 7 * 24 * 60 * 60;

  pruneMemory(nowSec);
  memRevoked.set(cleanSid, effectiveExp);
  lastDbSyncAt = Date.now();

  try {
    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg =
      siteRow?.homepage_layout_config && typeof siteRow.homepage_layout_config === "object"
        ? siteRow.homepage_layout_config
        : {};
    const existing = normalizeEntries(layoutCfg.revoked_admin_sids, nowSec).filter(
      (e) => e.sid !== cleanSid
    );
    existing.push({ sid: cleanSid, exp: effectiveExp });
    const pruned = existing.slice(-MAX_REVOKED_ENTRIES);

    await saveMasterSiteInfoRow(
      siteRow,
      { ...layoutCfg, revoked_admin_sids: pruned },
      {}
    );
  } catch {
    // In-memory revocation remains active even if persistence fails transiently
  }
}

export async function isAdminSessionRevoked(sid?: string | null): Promise<boolean> {
  const cleanSid = String(sid || "").trim();
  if (!cleanSid) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  pruneMemory(nowSec);

  const memExp = memRevoked.get(cleanSid);
  if (memExp && memExp > nowSec) return true;

  if (Date.now() - lastDbSyncAt > DB_SYNC_TTL_MS) {
    lastDbSyncAt = Date.now();
    try {
      const siteRow = await getMasterSiteInfoRow();
      const entries = normalizeEntries(
        siteRow?.homepage_layout_config?.revoked_admin_sids,
        nowSec
      );
      for (const e of entries) {
        memRevoked.set(e.sid, e.exp);
      }
      const refreshedExp = memRevoked.get(cleanSid);
      if (refreshedExp && refreshedExp > nowSec) return true;
    } catch {}
  }

  return false;
}
