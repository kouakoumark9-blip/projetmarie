import "server-only";
import { jsPDF } from "jspdf";
import type { RecordRow } from "../db/types";
import { registreByKind } from "../registres";
import { drawFooter, drawHeader, latin, loadBranding, newDoc, pdfBuffer, qrDataUrl } from "./common";
import { fmtDate, fmtDateTime, fmtFcfa } from "../utils";

export type DocFormat = "acte" | "ticket" | "quittance" | "recepisse" | "reglementaire";
export interface DocDef { key: string; label: string; format: DocFormat; title: (r: RecordRow) => string; intro: (r: RecordRow) => string }

const d = (r: RecordRow, k: string) => r.data[k] ?? "";
const up = (s: string) => s.toUpperCase();
const nature = (r: RecordRow) => d(r, "nature") || "Document";

const CERT = (label: string, title: (r: RecordRow) => string, intro: (r: RecordRow) => string, format: DocFormat = "acte"): DocDef => ({ key: label, label, format, title, intro });

/** Documents générables, par registre (d'après la « Typologie des documents d'une mairie »). */
export const DOCS: Record<string, DocDef[]> = {
  naissances: [
    { key: "extrait", label: "Extrait d'acte de naissance", format: "acte", title: () => "EXTRAIT D'ACTE DE NAISSANCE", intro: (r) => `L'officier d'état civil de la commune certifie que ${r.title}, né(e) le ${fmtDate(r.entry_date)}${d(r, "lieu") ? ` à ${d(r, "lieu")}` : ""}${d(r, "parents") ? `, de ${d(r, "parents")}` : ""}, est inscrit(e) sur les registres de l'état civil${d(r, "numero_registre") ? ` sous le n° ${d(r, "numero_registre")}` : ""}.` },
    { key: "copie", label: "Copie intégrale", format: "acte", title: () => "COPIE INTÉGRALE D'ACTE DE NAISSANCE", intro: (r) => `Copie intégrale de l'acte de naissance de ${r.title}, né(e) le ${fmtDate(r.entry_date)}${d(r, "lieu") ? ` à ${d(r, "lieu")}` : ""}${d(r, "parents") ? `, de ${d(r, "parents")}` : ""}${d(r, "numero_registre") ? `, registre n° ${d(r, "numero_registre")}` : ""}.` },
  ],
  mariages: [
    { key: "acte", label: "Acte de mariage", format: "acte", title: () => "ACTE DE MARIAGE", intro: (r) => `Le mariage de ${r.title} a été célébré${d(r, "date_celebration") ? ` le ${fmtDate(d(r, "date_celebration"))}` : ""} devant l'officier d'état civil${d(r, "officier") ? ` ${d(r, "officier")}` : ""} de la commune.` },
    { key: "livret", label: "Livret de famille", format: "acte", title: () => "LIVRET DE FAMILLE", intro: (r) => `Livret de famille délivré à ${r.title}, suite à leur mariage${d(r, "date_celebration") ? ` célébré le ${fmtDate(d(r, "date_celebration"))}` : ""}.` },
    { key: "recepisse", label: "Récépissé de dépôt de dossier", format: "recepisse", title: () => "RÉCÉPISSÉ DE DÉPÔT DE DOSSIER DE MARIAGE", intro: (r) => `La mairie accuse réception du dossier de mariage de ${r.title}, déposé le ${fmtDate(r.entry_date)}.` },
  ],
  deces: [
    { key: "acte", label: "Acte de décès", format: "acte", title: () => "ACTE DE DÉCÈS", intro: (r) => `Il est certifié que ${r.title} est décédé(e) le ${fmtDate(r.entry_date)}${d(r, "lieu") ? ` à ${d(r, "lieu")}` : ""}, conformément à la déclaration faite à l'état civil${d(r, "numero_registre") ? ` (registre n° ${d(r, "numero_registre")})` : ""}.` },
    { key: "inhumer", label: "Permis d'inhumer", format: "acte", title: () => "PERMIS D'INHUMER", intro: (r) => `L'officier d'état civil autorise l'inhumation de ${r.title}, décédé(e) le ${fmtDate(r.entry_date)}${d(r, "lieu") ? ` à ${d(r, "lieu")}` : ""}.` },
  ],
  certificats: [CERT("Certificat / légalisation", (r) => up(nature(r)), (r) => `${nature(r)} délivré(e) à ${r.party ?? "l'intéressé(e)"} sur sa demande du ${fmtDate(r.entry_date)}, pour servir et valoir ce que de droit. Objet : ${r.title}.`)],
  urbanisme: [CERT("Acte d'urbanisme / foncier", (r) => up(nature(r)), (r) => `${nature(r)} délivré(e) à ${r.party ?? "l'intéressé(e)"}${d(r, "localisation") ? `, localité de ${d(r, "localisation")}` : ""}${d(r, "parcelle") ? `, lot / parcelle ${d(r, "parcelle")}` : ""}${d(r, "superficie") ? `, superficie ${d(r, "superficie")} m²` : ""}. Objet : ${r.title}.`)],
  conseil: [
    { key: "texte", label: "Texte officiel (arrêté, délibération, PV)", format: "reglementaire",
      title: (r) => up(nature(r)), intro: (r) => `Objet : ${r.title}` },
  ],
  regulation: [{ key: "pv", label: "PV de constat d'infraction", format: "reglementaire", title: () => "PROCÈS-VERBAL DE CONSTAT D'INFRACTION", intro: (r) => `Constat établi le ${fmtDate(r.entry_date)} à l'encontre de ${r.party ?? "—"}${d(r, "lieu") ? `, au lieu dit ${d(r, "lieu")}` : ""}. Nature : ${nature(r)}. ${d(r, "arrete") ? `Arrêté visé : ${d(r, "arrete")}.` : ""}` }],
  fourriere: [{ key: "pv", label: "PV de mise en fourrière", format: "reglementaire", title: () => "PROCÈS-VERBAL DE MISE EN FOURRIÈRE", intro: (r) => `Mise en fourrière, le ${fmtDate(r.entry_date)}, de : ${r.title}${d(r, "lieu_saisie") ? ` (saisi à ${d(r, "lieu_saisie")})` : ""}. Propriétaire : ${r.party ?? "inconnu"}.` }],
  rendezvous: [{ key: "fiche", label: "Récépissé de demande d'audience", format: "recepisse", title: () => "RÉCÉPISSÉ DE DEMANDE D'AUDIENCE", intro: (r) => `La demande d'audience de ${r.party ?? "—"} auprès de ${d(r, "avec") || "la mairie"}, pour le ${fmtDate(r.entry_date)}${d(r, "heure") ? ` à ${d(r, "heure")}` : ""}, a été enregistrée. Objet : ${r.title}.` }],
};
const RECEIPTS = (label: string): DocDef[] => [
  { key: "ticket", label: "Ticket thermique 58 mm", format: "ticket", title: () => label, intro: () => "" },
  { key: "quittance", label: "Quittance A5", format: "quittance", title: () => "QUITTANCE", intro: (r) => `Reçu de ${r.party ?? "—"} la somme de ${r.amount != null ? fmtFcfa(r.amount) : "—"} au titre de : ${r.title}.` },
];
DOCS.marches = RECEIPTS("TICKET DE MARCHÉ"); DOCS.transports = RECEIPTS("TICKET DE STATIONNEMENT");
DOCS.odp = RECEIPTS("OCCUPATION DU DOMAINE PUBLIC").slice(1); DOCS.publicite = RECEIPTS("TAXE PUBLICITAIRE").slice(1);
DOCS.timbres = RECEIPTS("TIMBRE MUNICIPAL");

export interface Ctx { verifyUrl: string; code: string; collector: string; issuedAt: Date }

export async function buildRecordPdf(r: RecordRow, def: DocDef, ctx: Ctx) {
  const reg = registreByKind(r.kind)!;
  const b = await loadBranding();
  const qr = await qrDataUrl(ctx.verifyUrl);
  if (def.format === "ticket") return buildTicket(r, def, ctx, b.settings.commune_name, qr);

  const doc = newDoc(def.format === "quittance" ? "a5" : "a4");
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  let y = drawHeader(doc, b, 12);
  doc.setFont("helvetica", "normal").setFontSize(9).text(latin(`N° ${r.reference}`), 14, y);
  doc.text(latin(`Registre : ${reg.menu}`), w - 14, y, { align: "right" });
  y += def.format === "quittance" ? 10 : 15;
  doc.setFont("helvetica", "bold").setFontSize(def.format === "quittance" ? 14 : 16).setTextColor(15, 31, 61);
  const title = doc.splitTextToSize(latin(def.title(r)), w - 36) as string[];
  doc.text(title, w / 2, y, { align: "center" });
  y += title.length * 7 + 3;
  doc.setTextColor(0).setFont("helvetica", "normal").setFontSize(def.format === "quittance" ? 10.5 : 12);

  if (def.format === "reglementaire") {
    const visas = b.settings.commune_name ? `Le Maire de la ${b.settings.commune_name},` : "Le Maire,";
    doc.text(latin(visas), 18, y); y += 8;
    const vis = (b.settings.visas ?? "").split("\n").filter(Boolean);
    for (const v of vis.length ? vis : ["Vu les textes législatifs et réglementaires relatifs à l'organisation et au fonctionnement des communes ;"]) {
      const l = doc.splitTextToSize(latin(v), w - 36) as string[]; doc.text(l, 18, y); y += l.length * 6;
    }
    y += 3;
    const il = doc.splitTextToSize(latin(def.intro(r)), w - 36) as string[]; doc.setFont("helvetica", "bold").text(il, 18, y); y += il.length * 6 + 3;
    doc.setFont("helvetica", "normal");
    const articles = (r.notes ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    (articles.length ? articles : ["Le présent texte prend effet à compter de sa signature."]).forEach((a, i) => {
      const l = doc.splitTextToSize(latin(/^article/i.test(a) ? a : `Article ${i === 0 ? "1er" : i + 1} : ${a}`), w - 36) as string[];
      if (y + l.length * 6 > h - 90) { doc.addPage(); y = 20; }
      doc.text(l, 18, y); y += l.length * 6 + 3;
    });
    if (r.data.session) { doc.setFontSize(10).setTextColor(90).text(latin(`Session : ${r.data.session}`), 18, y + 2); doc.setTextColor(0); }
  } else {
    const l = doc.splitTextToSize(latin(def.intro(r)), w - 36) as string[];
    doc.text(l, 18, y, { lineHeightFactor: 1.5 }); y += l.length * 7.5 + 4;
    // fiche : champs du registre
    doc.setFontSize(10);
    const rows: [string, string][] = [["Date", fmtDate(r.entry_date)], [reg.partyLabel, r.party ?? "—"], ...reg.fields.filter((f) => r.data[f.key]).map((f): [string, string] => [f.label, f.type === "date" ? fmtDate(r.data[f.key]) : r.data[f.key]])];
    if (r.amount != null) rows.push([reg.amountLabel ?? "Montant", fmtFcfa(r.amount)]);
    for (const [k, v] of rows) { doc.setFont("helvetica", "bold").text(latin(`${k} :`), 18, y); doc.setFont("helvetica", "normal").text(doc.splitTextToSize(latin(v), w - 80), 70, y); y += 6; }
  }

  const sy = Math.max(y + 12, h - 78);
  doc.setFontSize(10.5).setFont("helvetica", "normal").text(latin(`Fait à Téhini, le ${fmtDate(ctx.issuedAt)}`), w - 18, sy, { align: "right" });
  if (def.format !== "recepisse" || r.kind === "rendezvous") {
    doc.setFont("helvetica", "bold").text(latin(def.format === "acte" && r.kind !== "urbanisme" && r.kind !== "certificats" ? "L'officier d'état civil" : "Le Maire"), w - 45, sy + 8, { align: "center" });
    if (b.signature) doc.addImage(b.signature.dataUrl, b.signature.fmt, w - 70, sy + 10, 50, 20);
    if (b.settings.mayor_name) doc.setFont("helvetica", "normal").setFontSize(9.5).text(latin(b.settings.mayor_name), w - 45, sy + 34, { align: "center" });
  }
  doc.addImage(qr, "PNG", 16, sy + 4, 28, 28);
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(90);
  doc.text(latin(`Code : ${ctx.code}`), 16, sy + 36);
  doc.text(doc.splitTextToSize(latin(`Authenticité : ${ctx.verifyUrl}`), 70), 16, sy + 40);
  drawFooter(doc, b, "Document généré par le système — vérifiable par QR code");
  return pdfBuffer(doc);
}

/** Ticket thermique 58 mm : commune, taxe, montant, date/heure, matricule du collecteur, QR. */
async function buildTicket(r: RecordRow, def: DocDef, ctx: Ctx, commune: string, qr: string) {
  const doc = new jsPDF({ unit: "mm", format: [58, 110], orientation: "portrait" });
  const c = 29;
  doc.setFont("helvetica", "bold").setFontSize(10).text(latin(commune.toUpperCase()), c, 6, { align: "center" });
  doc.setFontSize(8.5).text(latin(def.title(r)), c, 11, { align: "center" });
  doc.setDrawColor(0).setLineDashPattern([0.8, 0.8], 0).line(3, 13, 55, 13);
  doc.setFont("helvetica", "normal").setFontSize(8);
  const line = (k: string, v: string, y: number) => { doc.text(latin(`${k}`), 3, y); doc.setFont("helvetica", "bold").text(latin(v), 55, y, { align: "right", maxWidth: 34 }); doc.setFont("helvetica", "normal"); };
  line("N°", r.reference, 18);
  line("Date", fmtDateTime(ctx.issuedAt), 23);
  line("Redevable", r.party ?? "—", 28);
  const extra = Object.entries(r.data).find(([k]) => ["marche", "immatriculation", "emplacement", "gare"].includes(k));
  if (extra) line(extra[0] === "marche" ? "Marché" : extra[0] === "immatriculation" ? "Immat." : "Lieu", extra[1], 33);
  doc.setLineDashPattern([0.8, 0.8], 0).line(3, 36, 55, 36);
  doc.setFont("helvetica", "bold").setFontSize(13).text(latin(r.amount != null ? fmtFcfa(r.amount) : "—"), c, 44, { align: "center" });
  doc.setLineDashPattern([0.8, 0.8], 0).line(3, 48, 55, 48);
  doc.setFont("helvetica", "normal").setFontSize(7.5).text(latin(`Collecteur : ${ctx.collector}`), 3, 53, { maxWidth: 52 });
  doc.addImage(qr, "PNG", 15, 57, 28, 28);
  doc.setFontSize(6.5).text(latin(`Code ${ctx.code}`), c, 89, { align: "center" });
  doc.text("Merci - Conservez ce ticket", c, 94, { align: "center" });
  return pdfBuffer(doc);
}
