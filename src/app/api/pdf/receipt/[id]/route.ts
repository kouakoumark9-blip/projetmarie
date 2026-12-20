import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { baseUrl, requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";
import { buildReceiptPdf } from "@/lib/pdf/documents";

export const runtime = "nodejs";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const s = await requireSession();
    const { id } = await ctx.params;
    const r = await db().get("requests", id);
    if (!r) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    const [c, t, svc] = await Promise.all([db().get("citizens", r.citizen_id), db().get("request_types", r.type_id), r.service_id ? db().get("services", r.service_id) : null]);
    if (!c || !t) return NextResponse.json({ error: "Données incomplètes." }, { status: 404 });
    const pdf = await buildReceiptPdf(r, c, t, svc?.name ?? "—", `${await baseUrl()}/suivi/${r.tracking_code}`);
    await audit(s, "consultation", "demande", r.id, r.reference, { document: "reçu de dépôt" });
    return fileResponse(pdf, "application/pdf", `Recu-${r.reference}.pdf`, req.nextUrl.searchParams.get("download") === "1");
  } catch (e) { return apiError(e); }
}
