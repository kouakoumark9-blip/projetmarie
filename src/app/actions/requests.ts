"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { RequestRow, RequestStep } from "@/lib/db/types";
import { safe } from "@/lib/action";
import { baseUrl, requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { nextDocReference, randomCode } from "@/lib/references";
import { advance, statusForStep } from "@/lib/workflow";
import { createRequestCore, NewRequest, type NewRequestInput } from "@/lib/requests-core";
import { buildOfficialPdf } from "@/lib/pdf/documents";

export type { NewRequestInput };

/** Création d'une demande : citoyen + dossier + étapes du circuit ; l'étape « Guichet » est validée d'office. */
export async function createRequest(input: NewRequestInput) {
  return safe(async () => {
    const s = await requireSession("createRequest");
    const r = await createRequestCore({ id: s.agent.id, name: s.agent.name }, NewRequest.parse(input), false);
    await audit(s, "creation", "demande", r.id, r.reference);
    revalidatePath("/demandes"); revalidatePath("/");
    return r;
  });
}

async function event(requestId: string, agentId: string, agentName: string, text: string) {
  await db().insert("request_steps", {
    request_id: requestId, kind: "event", comment: text, agent_id: agentId, agent_name: agentName,
    acted_at: new Date().toISOString(), step_index: null, step_label: null, role: null, state: null, decision: null,
  } as Partial<RequestStep>, agentId);
}

const Act = z.object({
  request_id: z.string().min(1),
  decision: z.enum(["favorable", "defavorable", "complements"]),
  comment: z.string().trim().optional(),
});

/** Avis sur l'étape courante du circuit (réservé au rôle de l'étape, ou à l'administrateur). */
export async function stepDecision(input: z.infer<typeof Act>) {
  return safe(async () => {
    const s = await requireSession();
    const v = Act.parse(input);
    const req = await db().get("requests", v.request_id);
    if (!req) throw new Error("Dossier introuvable.");
    if (!["en_cours", "en_attente_validation", "recu"].includes(req.status)) throw new Error("Ce dossier n'est pas en cours de circuit.");
    const type = await db().get("request_types", req.type_id);
    if (!type) throw new Error("Type de démarche introuvable.");
    const step = type.circuit[req.current_step];
    if (!step) throw new Error("Aucune étape à traiter.");
    if (s.agent.role !== "admin" && s.agent.role !== step.role) throw new Error(`Cette étape est réservée au profil « ${step.label} ».`);
    if (v.decision !== "favorable" && !v.comment) throw new Error("Un commentaire est obligatoire pour un avis défavorable ou une demande de compléments.");

    const rows = await db().select("request_steps", { eq: { request_id: req.id, kind: "step", step_index: req.current_step } });
    const row = rows[0];
    const now = new Date().toISOString();
    if (row) await db().update("request_steps", row.id, {
      state: v.decision === "complements" ? "pending" : "done", decision: v.decision, comment: v.comment || null,
      agent_id: s.agent.id, agent_name: s.agent.name, acted_at: now,
    });

    let patch: Partial<RequestRow>;
    let label: string;
    if (v.decision === "defavorable") { patch = { status: "rejete" }; label = "Avis défavorable — dossier rejeté"; }
    else if (v.decision === "complements") { patch = { status: "a_completer" }; label = "Pièces complémentaires demandées"; }
    else { patch = advance(type.circuit, req.current_step); label = `Avis favorable — ${step.label}`; }
    await db().update("requests", req.id, patch);
    await event(req.id, s.agent.id, s.agent.name, `${label}${v.comment ? ` : ${v.comment}` : ""}`);
    await audit(s, v.decision === "defavorable" ? "rejet" : "validation", "demande", req.id, req.reference, { decision: v.decision, etape: step.label });
    revalidatePath("/demandes"); revalidatePath(`/demandes/${req.id}`); revalidatePath("/");
  });
}

/** Reprise du circuit après réception des compléments. */
export async function resumeRequest(requestId: string, comment?: string) {
  return safe(async () => {
    const s = await requireSession("editRequest");
    const req = await db().get("requests", requestId);
    if (!req || req.status !== "a_completer") throw new Error("Ce dossier n'est pas en attente de compléments.");
    const type = await db().get("request_types", req.type_id);
    await db().update("requests", req.id, { status: statusForStep(type!.circuit, req.current_step) });
    await event(req.id, s.agent.id, s.agent.name, `Compléments reçus${comment ? ` : ${comment}` : ""} — reprise du circuit`);
    await audit(s, "modification", "demande", req.id, req.reference, { action: "reprise" });
    revalidatePath(`/demandes/${req.id}`); revalidatePath("/demandes");
  });
}

export async function addComment(requestId: string, text: string) {
  return safe(async () => {
    const s = await requireSession();
    const t = z.string().trim().min(1, "Commentaire vide").parse(text);
    const req = await db().get("requests", requestId);
    if (!req) throw new Error("Dossier introuvable.");
    await db().insert("request_steps", {
      request_id: requestId, kind: "comment", comment: t, agent_id: s.agent.id, agent_name: s.agent.name,
      acted_at: new Date().toISOString(), step_index: null, step_label: null, role: null, state: null, decision: null,
    } as Partial<RequestStep>, s.agent.id);
    await audit(s, "modification", "demande", requestId, req.reference, { action: "commentaire" });
    revalidatePath(`/demandes/${requestId}`);
  });
}

/** Génère et fige le document officiel (PDF stocké) → statut « Prêt à remettre ». */
export async function generateOfficialDocument(requestId: string) {
  return safe(async () => {
    const s = await requireSession("generateDocument");
    const req = await db().get("requests", requestId);
    if (!req || req.status !== "valide") throw new Error("Le dossier doit être validé avant de générer le document.");
    const [type, citizen] = await Promise.all([db().get("request_types", req.type_id), db().get("citizens", req.citizen_id)]);
    if (!type || !citizen) throw new Error("Données du dossier incomplètes.");
    if (!type.produces_document || !type.template_id) throw new Error("Ce type de démarche ne produit pas de document.");
    const tpl = await db().get("document_templates", type.template_id);
    if (!tpl) throw new Error("Modèle de document introuvable.");

    const code = randomCode(10);
    const docRef = await nextDocReference();
    const issuedAt = new Date();
    const verifyUrl = `${await baseUrl()}/verifier/${code}`;
    const pdf = await buildOfficialPdf({ tpl, r: req, c: citizen, docRef, verifyUrl, code, issuedAt });
    const path = `officiels/${issuedAt.getUTCFullYear()}/${docRef}.pdf`;
    await db().putFile(path, pdf, "application/pdf");
    const doc = await db().insert("documents", {
      name: `${tpl.name} — ${citizen.last_name} ${citizen.first_names}.pdf`, kind: "officiel", doc_type: type.code,
      request_id: req.id, mail_id: null, service_id: req.service_id, year: issuedAt.getUTCFullYear(),
      reference: docRef, verification_code: code, storage_path: path, mime: "application/pdf", size: pdf.length,
      template_id: tpl.id, delivered_at: null, delivered_by: null, archived: false,
    }, s.agent.id);
    await db().update("requests", req.id, { status: "pret_a_remettre" });
    await event(req.id, s.agent.id, s.agent.name, `Document officiel ${docRef} généré`);
    await audit(s, "creation", "document", doc.id, docRef, { demande: req.reference });
    revalidatePath(`/demandes/${req.id}`); revalidatePath("/documents"); revalidatePath("/");
    return { id: doc.id };
  });
}

/** Remise au citoyen : date enregistrée sur le dossier et sur le document. */
export async function markDelivered(requestId: string) {
  return safe(async () => {
    const s = await requireSession("deliver");
    const req = await db().get("requests", requestId);
    if (!req) throw new Error("Dossier introuvable.");
    const type = await db().get("request_types", req.type_id);
    const ok = req.status === "pret_a_remettre" || (req.status === "valide" && !type?.produces_document);
    if (!ok) throw new Error("Le dossier n'est pas prêt à être remis.");
    const now = new Date().toISOString();
    await db().update("requests", req.id, { status: "remis", delivered_at: now, delivered_by: s.agent.id });
    for (const d of await db().select("documents", { eq: { request_id: req.id, kind: "officiel" } })) {
      await db().update("documents", d.id, { delivered_at: now, delivered_by: s.agent.id });
    }
    await event(req.id, s.agent.id, s.agent.name, "Remis au citoyen");
    await audit(s, "remise", "demande", req.id, req.reference);
    revalidatePath(`/demandes/${req.id}`); revalidatePath("/demandes"); revalidatePath("/documents"); revalidatePath("/");
  });
}

export async function closeRequest(requestId: string) {
  return safe(async () => {
    const s = await requireSession("close");
    const req = await db().get("requests", requestId);
    if (!req) throw new Error("Dossier introuvable.");
    const type = await db().get("request_types", req.type_id);
    const ok = ["remis", "rejete"].includes(req.status) || (req.status === "valide" && !type?.produces_document);
    if (!ok) throw new Error("Seuls les dossiers remis, rejetés ou validés sans document peuvent être clôturés.");
    await db().update("requests", req.id, { status: "cloture", closed_at: new Date().toISOString() });
    await event(req.id, s.agent.id, s.agent.name, "Dossier clôturé");
    await audit(s, "cloture", "demande", req.id, req.reference);
    revalidatePath(`/demandes/${req.id}`); revalidatePath("/demandes"); revalidatePath("/");
  });
}

export async function archiveDocument(docId: string, archived: boolean) {
  return safe(async () => {
    const s = await requireSession("archive");
    const d = await db().get("documents", docId);
    if (!d) throw new Error("Document introuvable.");
    await db().update("documents", d.id, { archived });
    await audit(s, "archivage", "document", d.id, d.reference ?? d.name, { archived });
    revalidatePath("/documents"); if (d.request_id) revalidatePath(`/demandes/${d.request_id}`);
  });
}

const ASSIGNERS = ["chef", "sg", "maire", "admin"];

/** « Prendre en charge » (soi-même) ou « Affecter à un utilisateur » (chef de service et au-dessus). */
export async function assignRequest(requestId: string, agentId: string | null) {
  return safe(async () => {
    const s = await requireSession();
    const req = await db().get("requests", requestId);
    if (!req) throw new Error("Dossier introuvable.");
    const target = agentId ? await db().get("agents", agentId) : null;
    if (agentId && !target) throw new Error("Agent introuvable.");
    const self = agentId === s.agent.id;
    if (!self && !ASSIGNERS.includes(s.agent.role)) throw new Error("Seul un chef de service ou un profil supérieur peut affecter un dossier à un autre agent.");
    await db().update("requests", req.id, { assigned_to: agentId });
    await event(req.id, s.agent.id, s.agent.name, target ? (self ? "Dossier pris en charge" : `Dossier affecté à ${target.name}`) : "Affectation retirée");
    await audit(s, "modification", "demande", req.id, req.reference, { action: "affectation", agent: target?.name ?? null });
    revalidatePath(`/demandes/${req.id}`); revalidatePath("/demandes");
  });
}
