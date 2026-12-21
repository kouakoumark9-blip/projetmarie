import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { baseUrl, requireSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";
import { randomCode } from "@/lib/references";
import { registreByKind } from "@/lib/registres";
import { buildRecordPdf, DOCS } from "@/lib/pdf/records";

export const runtime = "nodejs";

/** Génère le document officiel d'une entrée de registre (PDF A4/A5 ou ticket 58 mm) avec QR d'authentification. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const s = await requireSession();
    const { id } = await ctx.params;
    const r = await db().get("records", id);
    const reg = r && registreByKind(r.kind);
    if (!r || !reg) return NextResponse.json({ error: "Entrée introuvable." }, { status: 404 });
    if (!canSee(s.agent.role, reg.module)) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    const def = (DOCS[r.kind] ?? []).find((d) => d.key === req.nextUrl.searchParams.get("doc"));
    if (!def) return NextResponse.json({ error: "Type de document inconnu." }, { status: 400 });
    let rec = r;
    if (!rec.verif_code) rec = await db().update("records", r.id, { verif_code: randomCode(12), issued_at: new Date().toISOString() });
    const url = `${await baseUrl()}/verifier/${rec.verif_code}`;
    const pdf = await buildRecordPdf(rec, def, { verifyUrl: url, code: rec.verif_code!, collector: `${s.agent.name} (${s.agent.id.slice(0, 8).toUpperCase()})`, issuedAt: new Date(rec.issued_at ?? Date.now()) });
    await audit(s, "consultation", reg.kind, rec.id, rec.reference, { document: def.label });
    return fileResponse(pdf, "application/pdf", `${def.key}-${rec.reference}.pdf`, req.nextUrl.searchParams.get("download") === "1");
  } catch (e) { return apiError(e); }
}
