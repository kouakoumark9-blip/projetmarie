import "server-only";
import type { Citizen, DocumentTemplate, MailRow, RequestRow, RequestType } from "../db/types";
import { fmtDate, fmtDateTime, fullName } from "../utils";
import { drawFooter, drawHeader, drawTable, latin, loadBranding, newDoc, pdfBuffer, qrDataUrl, renderTemplate } from "./common";

/** Reçu de dépôt avec QR code de suivi (A5). */
export async function buildReceiptPdf(r: RequestRow, c: Citizen, t: RequestType, serviceName: string, trackUrl: string) {
  const b = await loadBranding();
  const doc = newDoc("a5");
  const w = doc.internal.pageSize.getWidth();
  let y = drawHeader(doc, b, 8);
  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(30, 64, 175).text("REÇU DE DÉPÔT", w / 2, y + 2, { align: "center" });
  doc.setTextColor(0);
  y += 10;
  const line = (k: string, v: string) => {
    doc.setFont("helvetica", "bold").setFontSize(9.5).text(latin(k), 14, y);
    doc.setFont("helvetica", "normal").text(latin(v), 52, y);
    y += 6.2;
  };
  line("Référence", r.reference);
  line("Date de dépôt", fmtDateTime(r.created_at));
  line("Déposant", fullName(c));
  line("Contact", c.phone || c.email || "—");
  line("Pièce d'identité", [c.id_type, c.id_number].filter(Boolean).join(" ") || "—");
  line("Démarche", t.label);
  line("Service", serviceName);
  line("Échéance prévue", fmtDate(r.due_date));
  const qr = await qrDataUrl(trackUrl);
  doc.addImage(qr, "PNG", w - 14 - 38, y + 2, 38, 38);
  doc.setFont("helvetica", "normal").setFontSize(8.5);
  doc.text(doc.splitTextToSize(latin("Conservez ce reçu. Scannez le QR code pour suivre l'état de votre demande :"), 70), 14, y + 8);
  doc.setTextColor(30, 64, 175).setFontSize(8).text(latin(trackUrl), 14, y + 24, { maxWidth: 70 });
  doc.setTextColor(0);
  drawFooter(doc, b, "Ce reçu ne vaut pas document officiel.");
  return pdfBuffer(doc);
}

/** Document officiel (attestation / certificat) : en-tête, texte du modèle, signature du maire, QR de vérification. */
export async function buildOfficialPdf(opts: {
  tpl: DocumentTemplate; r: RequestRow; c: Citizen; docRef: string; verifyUrl: string; code: string; issuedAt: Date;
}) {
  const { tpl, r, c, docRef, verifyUrl, code, issuedAt } = opts;
  const b = await loadBranding();
  const doc = newDoc("a4");
  const w = doc.internal.pageSize.getWidth();
  let y = drawHeader(doc, b, 12);
  doc.setFont("helvetica", "normal").setFontSize(9).text(latin(`N° ${docRef}`), 14, y);
  doc.text(latin(`Réf. dossier : ${r.reference}`), w - 14, y, { align: "right" });
  y += 16;
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(15, 31, 61);
  doc.text(latin(tpl.title), w / 2, y, { align: "center" });
  doc.setLineWidth(0.6).setDrawColor(30, 64, 175).line(w / 2 - 30, y + 2, w / 2 + 30, y + 2);
  doc.setTextColor(0);
  y += 16;
  const vars: Record<string, string> = {
    citoyen_complet: fullName(c), nom: c.last_name.toUpperCase(), prenoms: c.first_names,
    naissance: c.birth_date ? `${fmtDate(c.birth_date)}${c.birth_place ? ` à ${c.birth_place}` : ""}` : "—",
    piece: [c.id_type, c.id_number].filter(Boolean).join(" N° ") || "—",
    adresse: c.address || "—", reference: r.reference, objet: r.subject || "—",
    date: fmtDate(issuedAt), commune: b.settings.commune_name, maire: b.settings.mayor_name || "le Maire",
  };
  doc.setFont("helvetica", "normal").setFontSize(12);
  for (const para of renderTemplate(tpl.body, vars).split("\n")) {
    const lines = doc.splitTextToSize(latin(para), w - 36) as string[];
    if (!para.trim()) { y += 4; continue; }
    doc.text(lines, 18, y, { lineHeightFactor: 1.5 });
    y += lines.length * 7.2;
  }
  y = Math.max(y + 14, 190);
  doc.setFontSize(11).text(latin(`Fait à Téhini, le ${fmtDate(issuedAt)}`), w - 18, y, { align: "right" });
  doc.setFont("helvetica", "bold").text("Le Maire", w - 50, y + 9, { align: "center" });
  if (b.signature) doc.addImage(b.signature.dataUrl, b.signature.fmt, w - 75, y + 11, 50, 22);
  if (b.settings.mayor_name) doc.setFont("helvetica", "normal").setFontSize(10).text(latin(b.settings.mayor_name), w - 50, y + 38, { align: "center" });
  const qr = await qrDataUrl(verifyUrl);
  doc.addImage(qr, "PNG", 16, y + 6, 30, 30);
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(90);
  doc.text(latin(`Code de vérification : ${code}`), 16, y + 40);
  doc.text(doc.splitTextToSize(latin(`Vérifier l'authenticité : ${verifyUrl}`), 70), 16, y + 44);
  drawFooter(doc, b);
  return pdfBuffer(doc);
}

/** Bordereau de transmission d'un courrier. */
export async function buildTransmittalPdf(m: MailRow, serviceName: string, assignee: string, attachments: string[]) {
  const b = await loadBranding();
  const doc = newDoc("a4");
  const w = doc.internal.pageSize.getWidth();
  let y = drawHeader(doc, b, 12);
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(30, 64, 175).text("BORDEREAU DE TRANSMISSION", w / 2, y + 4, { align: "center" });
  doc.setTextColor(0);
  y += 16;
  const kv = (k: string, v: string) => {
    doc.setFont("helvetica", "bold").setFontSize(10.5).text(latin(k), 14, y);
    doc.setFont("helvetica", "normal").text(doc.splitTextToSize(latin(v || "—"), w - 80), 62, y);
    y += 7.5;
  };
  kv("Référence", m.reference);
  kv("Sens", m.direction === "entrant" ? "Courrier entrant" : "Courrier sortant");
  kv(m.direction === "entrant" ? "Date de réception" : "Date d'envoi", fmtDate(m.direction === "entrant" ? m.mail_date : m.sent_date ?? m.mail_date));
  kv(m.direction === "entrant" ? "Expéditeur" : "Destinataire", m.correspondent);
  kv("Objet", m.subject);
  kv("Service destinataire", serviceName);
  kv("Agent affecté", assignee);
  kv("Priorité", m.priority);
  y += 4;
  y = drawTable(doc, y, ["N°", "Pièces transmises"], attachments.length ? attachments.map((a, i) => [String(i + 1), a]) : [["—", "Aucune pièce numérisée"]], [14, 168]);
  y = Math.max(y + 10, 200);
  for (const [i, label] of ["Visa de l'expéditeur", "Reçu par (nom, date, signature)"].entries()) {
    const x = 14 + i * 92;
    doc.setDrawColor(150).rect(x, y, 86, 36);
    doc.setFont("helvetica", "bold").setFontSize(9).text(latin(label), x + 3, y + 6);
  }
  drawFooter(doc, b, `Édité le ${fmtDateTime(new Date())}`);
  return pdfBuffer(doc);
}

/** Rapport statistique PDF. */
export async function buildReportPdf(title: string, period: string, kpis: [string, string][], headers: string[], rows: string[][], widths: number[]) {
  const b = await loadBranding();
  const doc = newDoc("a4");
  const w = doc.internal.pageSize.getWidth();
  let y = drawHeader(doc, b, 12);
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(30, 64, 175).text(latin(title), w / 2, y + 4, { align: "center" });
  doc.setTextColor(90).setFont("helvetica", "normal").setFontSize(10).text(latin(period), w / 2, y + 11, { align: "center" });
  doc.setTextColor(0);
  y += 22;
  for (const [k, v] of kpis) {
    doc.setFont("helvetica", "bold").setFontSize(10.5).text(latin(k), 14, y);
    doc.setFont("helvetica", "normal").text(latin(v), 90, y);
    y += 6.5;
  }
  y = drawTable(doc, y + 4, headers, rows, widths);
  drawFooter(doc, b, `Édité le ${fmtDateTime(new Date())}`);
  return pdfBuffer(doc);
}
