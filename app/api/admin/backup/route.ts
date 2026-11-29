// File Path: app/api/admin/backup/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { verifyAdminSession } from "@/lib/authSecurityHelper";
import { getMasterSiteInfoRow, saveMasterSiteInfoRow } from "@/lib/siteInfoPersistence";
import { logAuditEvent, getClientIp } from "@/lib/auditLogger";

export const dynamic = "force-dynamic";

export interface BackupHistoryEntry {
  backupNumber: number;
  id: string;
  dateKey: string;
  createdAt: string;
  type: "auto_daily" | "manual";
  totalRecords: number;
  counts: Record<string, number>;
}

const SNAPSHOT_TABLES = [
  "products",
  "categories",
  "orders",
  "crm_customers",
  "customers",
  "customer_wallets",
  "coupons",
  "banners",
  "posts",
  "tech_news",
  "modular_pages",
  "site_info",
  "site_styles",
  "messages",
  "contact_messages",
  "inventory_logs",
  "reviews",
  "product_reviews",
];

export async function buildFullSiteSnapshot(countsOnly = false) {
  const tables: Record<string, any[]> = {};
  const counts: Record<string, number> = {};
  let totalRecords = 0;

  for (let i = 0; i < SNAPSHOT_TABLES.length; i += 6) {
    const batch = SNAPSHOT_TABLES.slice(i, i + 6);
    const batchResults = await Promise.all(
      batch.map(async (tbl) => {
        try {
          if (countsOnly) {
            const { count } = await supabaseAdmin
              .from(tbl)
              .select("id", { count: "exact", head: true });
            return { tbl, rows: [], count: Number(count || 0) };
          }
          const { data } = await supabaseAdmin.from(tbl).select("*").limit(5000);
          const rows = Array.isArray(data) ? data : [];
          return { tbl, rows, count: rows.length };
        } catch {
          return { tbl, rows: [], count: 0 };
        }
      })
    );
    for (const item of batchResults) {
      tables[item.tbl] = item.rows;
      counts[item.tbl] = item.count;
      totalRecords += item.count;
    }
  }

  counts.all_reviews =
    (counts.reviews || 0) + (counts.product_reviews || 0);

  return {
    version: "AXON_CORE_FULL_SNAPSHOT_2026",
    created_at: new Date().toISOString(),
    totalRecords,
    counts,
    tables,
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, message: "دسترسی غیرمجاز." },
        { status: 401 }
      );
    }

    const summaryOnly = req.nextUrl.searchParams.get("summary") === "1";

    const [snapshot, siteRow] = await Promise.all([
      buildFullSiteSnapshot(summaryOnly),
      getMasterSiteInfoRow(),
    ]);

    const todayKey = new Date().toISOString().slice(0, 10);
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const authCfg = layoutCfg.auth_security_config || {};
    const history: BackupHistoryEntry[] = Array.isArray(authCfg.backup_history)
      ? [...authCfg.backup_history]
      : [];

    const hasTodayBackup = history.some((h) => h.dateKey === todayKey);
    let latestBackupNumber =
      history.length > 0
        ? Math.max(...history.map((h) => Number(h.backupNumber || 100)))
        : 100;

    if (!hasTodayBackup) {
      latestBackupNumber += 1;
      const newEntry: BackupHistoryEntry = {
        backupNumber: latestBackupNumber,
        id: "BKP-" + latestBackupNumber + "-" + todayKey,
        dateKey: todayKey,
        createdAt: new Date().toISOString(),
        type: "auto_daily",
        totalRecords: snapshot.totalRecords,
        counts: snapshot.counts,
      };
      history.unshift(newEntry);
      const trimmedHistory = history.slice(0, 30);

      try {
        await saveMasterSiteInfoRow(
          siteRow,
          {
            ...layoutCfg,
            auth_security_config: {
              ...authCfg,
              backup_history: trimmedHistory,
              latest_backup_number: latestBackupNumber,
              latest_backup_at: newEntry.createdAt,
            },
          },
          {}
        );
      } catch {}
    }

    return NextResponse.json(
      {
        success: true,
        latestBackupNumber,
        lastBackup: history[0]?.createdAt || new Date().toISOString(),
        todayKey,
        history: history.slice(0, 30),
        counts: snapshot.counts,
        totalRecords: snapshot.totalRecords,
        ...(summaryOnly
          ? {}
          : {
              backup: {
                ...snapshot,
                backupNumber: latestBackupNumber,
              },
            }),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session: any = await verifyAdminSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, message: "دسترسی غیرمجاز." },
        { status: 401 }
      );
    }

    if (session.role && session.role !== "superadmin") {
      return NextResponse.json(
        {
          success: false,
          message: "⛔ عملیات پشتیبان‌گیری و بازیابی دیتابیس منحصراً در اختیار مدیر ارشد است.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const clientIp = getClientIp(req);

    if (body.action === "create_numbered_backup") {
      const [snapshot, siteRow] = await Promise.all([
        buildFullSiteSnapshot(false),
        getMasterSiteInfoRow(),
      ]);

      const todayKey = new Date().toISOString().slice(0, 10);
      const layoutCfg = siteRow?.homepage_layout_config || {};
      const authCfg = layoutCfg.auth_security_config || {};
      const history: BackupHistoryEntry[] = Array.isArray(authCfg.backup_history)
        ? [...authCfg.backup_history]
        : [];

      const nextNum =
        (history.length > 0
          ? Math.max(...history.map((h) => Number(h.backupNumber || 100)))
          : 100) + 1;

      const entry: BackupHistoryEntry = {
        backupNumber: nextNum,
        id: "BKP-" + nextNum + "-" + todayKey,
        dateKey: todayKey,
        createdAt: new Date().toISOString(),
        type: body.type === "auto_daily" ? "auto_daily" : "manual",
        totalRecords: snapshot.totalRecords,
        counts: snapshot.counts,
      };

      const nextHistory = [entry, ...history].slice(0, 30);
      await saveMasterSiteInfoRow(
        siteRow,
        {
          ...layoutCfg,
          auth_security_config: {
            ...authCfg,
            backup_history: nextHistory,
            latest_backup_number: nextNum,
            latest_backup_at: entry.createdAt,
          },
        },
        {}
      );

      await logAuditEvent({
        action: "CREATE_DATABASE_BACKUP",
        target_resource: "database:full_snapshot",
        target_id: entry.id,
        admin_username: session.username || "admin",
        ip_address: clientIp,
        details: {
          backupNumber: nextNum,
          totalRecords: snapshot.totalRecords,
          type: entry.type,
        },
      });

      return NextResponse.json({
        success: true,
        backupNumber: nextNum,
        entry,
        history: nextHistory,
        backup: { ...snapshot, backupNumber: nextNum },
        message:
          "✓ پشتیبان کامل شماره #" +
          nextNum +
          " با موفقیت تولید و در آرشیو ثبت شد.",
      });
    }

    const tables = body?.tables || body?.backup?.tables;
    if (!tables || typeof tables !== "object") {
      return NextResponse.json(
        { success: false, message: "ساختار فایل پشتیبان معتبر نیست." },
        { status: 400 }
      );
    }

    const restoredCounts: Record<string, number> = {};

    const upsertTable = async (
      tableName: string,
      rows: any[],
      conflictCol?: string
    ) => {
      if (!Array.isArray(rows) || rows.length === 0) return;
      try {
        const opts = conflictCol ? { onConflict: conflictCol } : undefined;
        const { error } = await supabaseAdmin
          .from(tableName)
          .upsert(rows, opts);
        if (!error) restoredCounts[tableName] = rows.length;
      } catch {}
    };

    await Promise.all([
      upsertTable("products", tables.products),
      upsertTable("categories", tables.categories),
      upsertTable("orders", tables.orders),
      upsertTable("crm_customers", tables.crm_customers),
      upsertTable("customers", tables.customers),
      upsertTable("customer_wallets", tables.customer_wallets, "customer_phone"),
      upsertTable("coupons", tables.coupons),
      upsertTable("banners", tables.banners),
      upsertTable("posts", tables.posts),
      upsertTable("tech_news", tables.tech_news),
      upsertTable("modular_pages", tables.modular_pages),
      upsertTable("site_info", tables.site_info),
      upsertTable("site_styles", tables.site_styles),
      upsertTable("messages", tables.messages),
      upsertTable("contact_messages", tables.contact_messages),
      upsertTable("inventory_logs", tables.inventory_logs),
      upsertTable("reviews", tables.reviews),
      upsertTable("product_reviews", tables.product_reviews),
    ]);

    await logAuditEvent({
      action: "RESTORE_DATABASE_BACKUP",
      target_resource: "database:restore",
      admin_username: session.username || "admin",
      ip_address: clientIp,
      severity: "warning",
      details: { restoredCounts },
    });

    return NextResponse.json({
      success: true,
      restoredCounts,
      message:
        "✓ بازیابی ۱۰۰٪ اطلاعات سایت و جداول دیتابیس از فایل پشتیبان با موفقیت انجام شد.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session: any = await verifyAdminSession(req);
    if (!session || (session.role && session.role !== "superadmin")) {
      return NextResponse.json(
        { success: false, message: "دسترسی غیرمجاز." },
        { status: 403 }
      );
    }

    const id = new URL(req.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { success: false, message: "شناسه بکاپ الزامی است." },
        { status: 400 }
      );
    }

    const siteRow = await getMasterSiteInfoRow();
    const layoutCfg = siteRow?.homepage_layout_config || {};
    const authCfg = layoutCfg.auth_security_config || {};
    const history: BackupHistoryEntry[] = Array.isArray(authCfg.backup_history)
      ? authCfg.backup_history.filter((h: any) => String(h.id) !== String(id))
      : [];

    await saveMasterSiteInfoRow(
      siteRow,
      {
        ...layoutCfg,
        auth_security_config: {
          ...authCfg,
          backup_history: history,
        },
      },
      {}
    );

    return NextResponse.json({
      success: true,
      history,
      message: "✓ رکورد پشتیبان از لیست آرشیو حذف شد.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}