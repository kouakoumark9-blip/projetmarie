import { NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { TABLE_NAMES } from "@/lib/db/types";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";

export const runtime = "nodejs";

/** Sauvegarde complète en un clic (JSON ou Excel). Les fichiers joints restent dans le bucket Supabase. */
export async function GET(req: NextRequest) {
  try {
    const s = await requireSession("manageSettings");
    const data: Record<string, unknown[]> = {};
    for (const t of TABLE_NAMES) data[t] = await db().select(t, { includeDeleted: true, order: { col: "created_at", asc: true } });
    await audit(s, "export", "sauvegarde", null, null);
    const stamp = new Date().toISOString().slice(0, 10);
    if (req.nextUrl.searchParams.get("format") === "xlsx") {
      const wb = XLSX.utils.book_new();
      for (const t of TABLE_NAMES) {
        const rows = (data[t] as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "object" && v !== null ? JSON.stringify(v) : v])));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), t.slice(0, 31));
      }
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return fileResponse(buf, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `nzahia-sauvegarde-${stamp}.xlsx`, true);
    }
    return fileResponse(Buffer.from(JSON.stringify({ exported_at: new Date().toISOString(), tables: data }, null, 2)), "application/json", `nzahia-sauvegarde-${stamp}.json`, true);
  } catch (e) { return apiError(e); }
}
