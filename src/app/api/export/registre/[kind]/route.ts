import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";
import { registreByKind } from "@/lib/registres";
import { fmtDate } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  try {
    const { kind } = await ctx.params;
    const def = registreByKind(kind);
    if (!def) return NextResponse.json({ error: "Registre inconnu." }, { status: 404 });
    const s = await requireSession();
    if (!canSee(s.agent.role, def.module)) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    const rows = await db().select("records", { eq: { kind }, order: { col: "entry_date", asc: true } });
    const head = ["Référence", def.dateLabel, def.titleLabel, def.partyLabel, ...def.fields.map((f) => f.label), ...(def.amountLabel ? [def.amountLabel] : []), "Statut", "Observations"];
    const aoa = rows.map((r) => [r.reference, fmtDate(r.entry_date), r.title, r.party ?? "", ...def.fields.map((f) => r.data[f.key] ?? ""), ...(def.amountLabel ? [r.amount ?? ""] : []), r.status, r.notes ?? ""]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...aoa]), def.menu.slice(0, 30));
    await audit(s, "export", def.kind, null, null);
    return fileResponse(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${def.kind}.xlsx`, true);
  } catch (e) { return apiError(e); }
}
