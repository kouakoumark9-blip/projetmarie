import "server-only";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import fs from "node:fs";
import path from "node:path";
import { db } from "../db";
import { getSettings, type AppSettings } from "../settings";

export interface Img { dataUrl: string; fmt: "PNG" | "JPEG" }
export interface Branding { settings: AppSettings; logo?: Img; signature?: Img; arms?: Img }

/** Blason de la commune de Téhini (public/logo-tehini.png) : logo par défaut des documents. */
function communeLogo(): Img | undefined {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public", "logo-tehini.png"));
    return { dataUrl: `data:image/png;base64,${buf.toString("base64")}`, fmt: "PNG" };
  } catch { return undefined; }
}

/** Armoiries de la République (public/armoiries.png) : logo par défaut et filigrane des documents. */
function armoiries(): Img | undefined {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public", "armoiries.png"));
    return { dataUrl: `data:image/png;base64,${buf.toString("base64")}`, fmt: "PNG" };
  } catch { return undefined; }
}

async function loadImg(path: string): Promise<Img | undefined> {
  if (!path) return undefined;
  const f = await db().getFile(path);
  if (!f) return undefined;
  const fmt = f.contentType.includes("png") ? "PNG" : f.contentType.includes("jpeg") || f.contentType.includes("jpg") ? "JPEG" : null;
  if (!fmt) return undefined;
  return { dataUrl: `data:${f.contentType};base64,${f.data.toString("base64")}`, fmt };
}

export async function loadBranding(): Promise<Branding> {
  const settings = await getSettings();
  const [logo, signature] = await Promise.all([loadImg(settings.logo_path), loadImg(settings.signature_path)]);
  return { settings, logo: logo ?? communeLogo(), signature, arms: armoiries() };
}

export const qrDataUrl = (text: string) => QRCode.toDataURL(text, { margin: 1, width: 240, errorCorrectionLevel: "M" });

/** jsPDF (polices standard) ne gère que le Latin-1 : on normalise les caractères exotiques. */
export const latin = (s: string) =>
  s.replace(/[\u202f\u00a0]/g, " ").replace(/[→➜]/g, "->").replace(/[“”]/g, '"').replace(/[^\x00-\xff\u0152\u0153\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u20ac]/g, "?");

export function newDoc(format: "a4" | "a5" = "a4") {
  return new jsPDF({ unit: "mm", format, orientation: "portrait" });
}

/** En-tête officiel : logo + lignes de la commune. Retourne la position Y suivante. */
export function drawHeader(doc: jsPDF, b: Branding, y = 12): number {
  const w = doc.internal.pageSize.getWidth();
  if (b.arms && w > 100) {
    const s = Math.min(w, doc.internal.pageSize.getHeight()) * 0.6, GS = (doc as unknown as { GState: new (o: object) => object }).GState;
    doc.saveGraphicsState();
    doc.setGState(new GS({ opacity: 0.08 }) as never);
    doc.addImage(b.arms.dataUrl, "PNG", (w - s) / 2, (doc.internal.pageSize.getHeight() - s) / 2, s, s);
    doc.restoreGraphicsState();
  }
  if (b.logo) doc.addImage(b.logo.dataUrl, b.logo.fmt, 14, y, 22, 22);
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(194, 94, 0);
  const lines = b.settings.commune_header.split("\n").filter(Boolean);
  lines.forEach((l, i) => {
    doc.setFont("helvetica", i === 0 ? "bold" : "normal").setFontSize(i === 0 ? 10 : 9);
    doc.text(latin(l), w / 2 + (b.logo ? 8 : 0), y + 4 + i * 4.6, { align: "center" });
  });
  const bottom = y + Math.max(24, 4 + lines.length * 4.6 + 3);
  doc.setDrawColor(247, 127, 0).setLineWidth(0.5).line(14, bottom, w - 14, bottom);
  doc.setTextColor(0);
  return bottom + 6;
}

export function drawFooter(doc: jsPDF, b: Branding, note?: string) {
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(110);
  const txt = [b.settings.commune_name, b.settings.address, b.settings.phone].filter(Boolean).join(" - ");
  doc.setDrawColor(200).setLineWidth(0.2).line(14, h - 14, w - 14, h - 14);
  doc.text(latin(txt), w / 2, h - 10, { align: "center" });
  if (note) doc.text(latin(note), w / 2, h - 6, { align: "center" });
  doc.setTextColor(0);
}

export const pdfBuffer = (doc: jsPDF) => Buffer.from(doc.output("arraybuffer"));

/** Remplace {{variable}} dans un modèle. */
export function renderTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

/** Tableau simple (en-têtes + lignes) avec saut de page. */
export function drawTable(doc: jsPDF, y: number, headers: string[], rows: string[][], widths: number[]): number {
  const h = doc.internal.pageSize.getHeight();
  const x0 = 14;
  const row = (cells: string[], bold: boolean) => {
    const lines = cells.map((c, i) => doc.splitTextToSize(latin(c), widths[i] - 2) as string[]);
    const rh = Math.max(...lines.map((l) => l.length)) * 4.2 + 2.5;
    if (y + rh > h - 20) { doc.addPage(); y = 16; }
    if (bold) { doc.setFillColor(247, 127, 0).rect(x0, y, widths.reduce((a, b) => a + b, 0), rh, "F"); doc.setTextColor(0); }
    else doc.setTextColor(0);
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(9);
    let x = x0;
    cells.forEach((_, i) => { doc.text(lines[i], x + 1, y + 4.5); x += widths[i]; });
    if (!bold) doc.setDrawColor(220).line(x0, y + rh, x0 + widths.reduce((a, b) => a + b, 0), y + rh);
    y += rh;
  };
  row(headers, true);
  rows.forEach((r) => row(r, false));
  doc.setTextColor(0);
  return y + 4;
}
