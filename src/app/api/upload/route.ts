import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";
const MAX = 4 * 1024 * 1024; // limite Vercel : ~4,5 Mo par requête
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** Téléversement d'une pièce jointe (dossier ou courrier). Stockage : bucket privé Supabase. */
export async function POST(req: NextRequest) {
  try {
    const s = await requireSession("uploadDocument");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Fichier manquant." }, { status: 400 });
    if (file.size > MAX) return NextResponse.json({ error: "Fichier trop volumineux (4 Mo maximum)." }, { status: 413 });
    if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Format non accepté (PDF, JPEG, PNG, WebP)." }, { status: 415 });

    const requestId = (form.get("request_id") as string) || null;
    const mailId = (form.get("mail_id") as string) || null;
    let serviceId = (form.get("service_id") as string) || null;
    let ref: string | null = null;
    if (requestId) { const r = await db().get("requests", requestId); if (!r) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 }); serviceId ??= r.service_id; ref = r.reference; }
    if (mailId) { const m = await db().get("mails", mailId); if (!m) return NextResponse.json({ error: "Courrier introuvable." }, { status: 404 }); serviceId ??= m.service_id; ref = m.reference; }

    const year = new Date().getUTCFullYear();
    const clean = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
    const path = `pieces/${year}/${randomUUID()}-${clean}`;
    await db().putFile(path, Buffer.from(await file.arrayBuffer()), file.type);
    const doc = await db().insert("documents", {
      name: file.name, kind: mailId ? "courrier" : "piece", doc_type: (form.get("doc_type") as string) || null,
      request_id: requestId, mail_id: mailId, service_id: serviceId, year, reference: null, verification_code: null,
      storage_path: path, mime: file.type, size: file.size, template_id: null, delivered_at: null, delivered_by: null, archived: false,
    }, s.agent.id);
    await audit(s, "creation", "document", doc.id, ref ?? file.name, { nom: file.name });
    return NextResponse.json({ id: doc.id });
  } catch (e) { return apiError(e); }
}
