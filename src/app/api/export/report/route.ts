import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";
import { buildReport } from "@/lib/reports";
import { buildReportPdf } from "@/lib/pdf/documents";
import { fmtDate } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const s = await requireSession();
    if (!canSee(s.agent.role, "rapports")) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    const p = req.nextUrl.searchParams;
    const from = p.get("from") ?? "", to = p.get("to") ?? "";
    const rep = await buildReport(from, to);
    const period = `Période : ${from ? fmtDate(from) : "début"} au ${to ? fmtDate(to) : "jour"}`;
    await audit(s, "export", "rapport", null, null, { from, to, format: p.get("format") });
    const heads = ["Libellé", "Demandes", "Traitées", "Rejetées", "En cours", "Retards", "Délai moyen (j)"];
    const line = (r: (typeof rep.byService)[number]) => [r.label, r.total, r.traitees, r.rejetees, r.enCours, r.retards, r.delaiMoyen ?? ""];
    if (p.get("format") === "xlsx") {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Indicateur", "Valeur"], ["Période", period], ...Object.entries(rep.kpis)]), "Synthèse");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([heads, ...rep.byService.map(line)]), "Par service");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([heads, ...rep.byType.map(line)]), "Par type");
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return fileResponse(buf, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "rapport-activite.xlsx", true);
    }
    const k = rep.kpis;
    const pdf = await buildReportPdf("RAPPORT D'ACTIVITÉ", period, [
      ["Demandes reçues", String(k.demandes)], ["Demandes traitées", String(k.traitees)], ["Rejetées", String(k.rejetees)],
      ["Dossiers en retard", String(k.retards)], ["Délai moyen de traitement", k.delaiMoyen == null ? "—" : `${k.delaiMoyen} jours`],
      ["Courriers entrants / sortants", `${k.courriersEntrants} / ${k.courriersSortants}`],
    ], ["Service", "Dem.", "Trait.", "Rej.", "En cours", "Retards", "Délai moy."], rep.byService.map((r) => [r.label, String(r.total), String(r.traitees), String(r.rejetees), String(r.enCours), String(r.retards), r.delaiMoyen == null ? "—" : `${r.delaiMoyen} j`]), [64, 18, 18, 18, 20, 20, 24]);
    return fileResponse(pdf, "application/pdf", "rapport-activite.pdf", p.get("download") === "1");
  } catch (e) { return apiError(e); }
}
