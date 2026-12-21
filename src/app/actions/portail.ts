"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { safe } from "@/lib/action";
import { ensureBootstrap } from "@/lib/bootstrap";
import { insertWithReference } from "@/lib/references";
import { createRequestCore, NewRequest } from "@/lib/requests-core";
import { publicGuard, portalAudit } from "@/lib/public-guard";
import { registreByKind } from "@/lib/registres";
import { SIGNALEMENTS, RENDEZ_VOUS, TAXES } from "@/lib/portail";
import type { RecordRow } from "@/lib/db/types";

const Contact = {
  name: z.string().trim().min(2, "Indiquez votre nom").max(120),
  phone: z.string().trim().min(8, "Indiquez un numéro de téléphone valide").max(30),
  website: z.string().optional(), // champ piège
};

async function addRecord(kind: string, fields: { entry_date: string; title: string; party: string; amount?: number | null; status: string; notes?: string; data: Record<string, string> }) {
  const def = registreByKind(kind);
  if (!def) throw new Error("Service indisponible.");
  const row = await insertWithReference("records", def.code, { kind }, (reference, year, seq) => ({
    kind, reference, year, seq, entry_date: fields.entry_date, title: fields.title, party: fields.party, amount: fields.amount ?? null,
    status: fields.status, notes: fields.notes || null, data: fields.data, verif_code: null, issued_at: null,
  }), null) as RecordRow;
  await portalAudit("creation", `portail:${kind}`, row.id, row.reference);
  revalidatePath(`/registres/${kind}`); revalidatePath("/");
  return row;
}

const today = () => new Date().toISOString().slice(0, 10);

/** « Mes démarches » : dépôt d'une demande en ligne (le guichet vérifie ensuite les pièces). */
const Demarche = NewRequest.pick({ last_name: true, first_names: true, phone: true, email: true, birth_date: true, birth_place: true, address: true, type_id: true, subject: true, description: true })
  .extend({ phone: Contact.phone, website: Contact.website });
export async function submitDemarche(input: z.input<typeof Demarche>) {
  return safe(async () => {
    const v = Demarche.parse(input);
    await publicGuard(v.website);
    await ensureBootstrap();
    const type = await db().get("request_types", v.type_id);
    if (!type || !type.active) throw new Error("Démarche indisponible.");
    const { website: _w, ...rest } = v; void _w;
    const r = await createRequestCore({ id: null, name: "Portail citoyen" }, { ...rest, service_id: type.service_id ?? "", priority: "normale", id_type: "", id_number: "", due_date: "" }, true);
    await portalAudit("creation", "portail:demande", r.id, r.reference);
    revalidatePath("/demandes"); revalidatePath("/");
    return { reference: r.reference, tracking_code: r.tracking_code };
  });
}

/** « Signaler un problème » : nid-de-poule, lampadaire, ordures… → registre des services techniques. */
const Signal = z.object({ ...Contact, name: z.string().trim().max(120).optional(), phone: z.string().trim().max(30).optional(), type: z.string(), lieu: z.string().trim().min(3, "Indiquez le lieu").max(200), description: z.string().trim().max(1000).optional() });
export async function submitSignalement(input: z.input<typeof Signal>) {
  return safe(async () => {
    const v = Signal.parse(input);
    await publicGuard(v.website);
    const s = SIGNALEMENTS.find((x) => x.id === v.type);
    if (!s) throw new Error("Type de signalement invalide.");
    const row = await addRecord(s.kind, {
      entry_date: today(), title: `${s.label} — ${v.lieu}`, party: [v.name, v.phone].filter(Boolean).join(" · ") || "Anonyme (portail)",
      status: "Signalé", notes: v.description, data: { [s.field]: s.value, lieu: v.lieu },
    });
    return { reference: row.reference };
  });
}

/** « Prendre rendez-vous » : audience (maire / SG) ou réservation de la salle des mariages. */
const Rdv = z.object({ ...Contact, type: z.string(), date: z.string().min(8, "Choisissez une date"), heure: z.string().trim().max(10).optional(), objet: z.string().trim().min(3, "Indiquez l'objet").max(300) });
export async function submitRendezVous(input: z.input<typeof Rdv>) {
  return safe(async () => {
    const v = Rdv.parse(input);
    await publicGuard(v.website);
    if (v.date < today()) throw new Error("Choisissez une date à venir.");
    const t = RENDEZ_VOUS.find((x) => x.id === v.type);
    if (!t) throw new Error("Type de rendez-vous invalide.");
    const party = `${v.name} · ${v.phone}`;
    const row = t.kind === "mariages"
      ? await addRecord("mariages", { entry_date: v.date, title: v.objet, party, status: "Salle réservée", data: { etape: "Réservation de la salle", date_celebration: v.date } })
      : await addRecord("rendezvous", { entry_date: v.date, title: v.objet, party, status: "Demandé", data: { avec: t.avec, heure: v.heure ?? "", contact: v.phone } });
    return { reference: row.reference };
  });
}

/** « Payer mes taxes » : enregistre un avis de paiement à régler à la Régie (aucun argent ne transite par ce site). */
const Taxe = z.object({ ...Contact, taxe: z.string(), detail: z.string().trim().max(200).optional(), montant: z.string().optional() });
export async function submitAvisPaiement(input: z.input<typeof Taxe>) {
  return safe(async () => {
    const v = Taxe.parse(input);
    await publicGuard(v.website);
    const t = TAXES.find((x) => x.kind === v.taxe);
    if (!t) throw new Error("Taxe invalide.");
    let amount: number | null = null;
    if (v.montant?.trim()) { amount = Number(v.montant.replace(/\s/g, "").replace(",", ".")); if (!Number.isFinite(amount) || amount < 0) throw new Error("Montant invalide."); }
    const row = await addRecord(t.kind, { entry_date: today(), title: `Avis de paiement — ${t.label}${v.detail ? ` — ${v.detail}` : ""}`, party: `${v.name} · ${v.phone}`, amount, status: "À encaisser", data: {} });
    return { reference: row.reference };
  });
}
