import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";
import { REGISTRES } from "@/lib/registres";
import { buildReportPdf } from "@/lib/pdf/documents";
import { fmtDate, fmtFcfa, todayISO } from "@/lib/utils";

export const runtime = "nodejs";

/** États des recettes : brouillard de caisse (?date=AAAA-MM-JJ) ou bilan mensuel (?mois=AAAA-MM[&kind=marches]). */
export async function GET(req: NextRequest) {
  try {
    const s = await requireSession();
    if (!canSee(s.agent.role, "recettes")) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    const p = req.nextUrl.searchParams;
    const mois = p.get("mois"), date = p.get("date") ?? todayISO();
    const kinds = REGISTRES.filter((r) => r.module === "recettes").map((r) => r.kind);
    const all = (await db().select("records", { order: { col: "entry_date", asc: true } })).filter((r) => kinds.includes(r.kind) && r.status !== "Annulée" && r.status !== "Annulé");
    const only = p.get("kind");
    const rows = all.filter((r) => (mois ? r.entry_date.slice(0, 7) === mois : r.entry_date.slice(0, 10) === date) && (!only || r.kind === only));
    const label = (k: string) => REGISTRES.find((r) => r.kind === k)?.menu ?? k;
    const total = rows.reduce((t, r) => t + (r.amount ?? 0), 0);
    let pdf: Buffer, name: string;
    if (mois) {
      const by = new Map<string, { n: number; sum: number }>();
      for (const r of rows) { const k = `${label(r.kind)}${r.data.marche ? ` — ${r.data.marche}` : ""}`; const e = by.get(k) ?? { n: 0, sum: 0 }; e.n++; e.sum += r.amount ?? 0; by.set(k, e); }
      pdf = await buildReportPdf(only ? `Bilan mensuel — ${label(only)}` : "Bilan mensuel des recettes", `Mois : ${mois}`, [["Nombre d'encaissements", String(rows.length)], ["Total", fmtFcfa(total)]],
        ["Source", "Encaissements", "Montant"], [...by.entries()].map(([k, v]) => [k, String(v.n), fmtFcfa(v.sum)]), [110, 32, 40]);
      name = `bilan-recettes-${mois}.pdf`;
    } else {
      pdf = await buildReportPdf("État journalier des recettes (brouillard de caisse)", `Journée du ${fmtDate(date)}`, [["Nombre d'encaissements", String(rows.length)], ["Total de la journée", fmtFcfa(total)]],
        ["N°", "Source", "Redevable", "Statut", "Montant"], rows.map((r) => [r.reference, label(r.kind), r.party ?? "—", r.status, r.amount != null ? fmtFcfa(r.amount) : "—"]), [34, 42, 48, 26, 32]);
      name = `brouillard-${date}.pdf`;
    }
    await audit(s, "export", "recettes", null, null, { etat: mois ? `bilan ${mois}` : `brouillard ${date}` });
    return fileResponse(pdf, "application/pdf", name, p.get("download") === "1");
  } catch (e) { return apiError(e); }
}
