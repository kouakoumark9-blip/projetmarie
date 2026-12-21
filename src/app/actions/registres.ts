"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { safe } from "@/lib/action";
import { canSee, can } from "@/lib/permissions";
import { registreByKind } from "@/lib/registres";
import { insertWithReference } from "@/lib/references";
import type { RecordRow } from "@/lib/db/types";

const Input = z.object({
  entry_date: z.string().min(8, "Date obligatoire"),
  title: z.string().trim().min(1, "Intitulé obligatoire").max(300),
  party: z.string().trim().max(200).optional(),
  amount: z.string().optional(),
  status: z.string().min(1),
  notes: z.string().trim().max(4000).optional(),
  data: z.record(z.string(), z.string().max(500)),
});
export type RegistreInput = z.infer<typeof Input>;

async function guard(kind: string) {
  const def = registreByKind(kind);
  if (!def) throw new Error("Registre inconnu.");
  const s = await requireSession();
  if (!canSee(s.agent.role, def.module)) throw new Error("Accès refusé à ce module pour le profil actif.");
  return { def, s };
}

/** Création (id absent) ou modification d'une entrée de registre. */
export async function saveEntry(kind: string, id: string | null, raw: RegistreInput) {
  return safe(async () => {
    const { def, s } = await guard(kind);
    const v = Input.parse(raw);
    if (!def.statuses.includes(v.status)) throw new Error("Statut invalide.");
    const data: Record<string, string> = {};
    for (const f of def.fields) {
      const val = (v.data[f.key] ?? "").trim();
      if (f.required && !val) throw new Error(`« ${f.label} » est obligatoire.`);
      if (f.type === "select" && val && !f.options?.includes(val)) throw new Error(`Valeur invalide pour « ${f.label} ».`);
      if (val) data[f.key] = val;
    }
    let amount: number | null = null;
    if (def.amountLabel && v.amount?.trim()) {
      amount = Number(v.amount.replace(/\s/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Montant invalide.");
    }
    const fields = { entry_date: v.entry_date, title: v.title, party: v.party || null, amount, status: v.status, notes: v.notes || null, data };
    if (id) {
      const cur = await db().get("records", id);
      if (!cur || cur.kind !== kind) throw new Error("Entrée introuvable.");
      if (cur.verif_code && s.agent.role !== "admin") throw new Error("Un document officiel a déjà été délivré pour cette entrée : seul l'administrateur peut la modifier.");
      await db().update("records", id, fields);
      await audit(s, "modification", def.kind, id, cur.reference);
    } else {
      const row = await insertWithReference("records", def.code, { kind }, (reference, year, seq) => ({ kind, reference, year, seq, ...fields, verif_code: null, issued_at: null }), s.agent.id) as RecordRow;
      await audit(s, "creation", def.kind, row.id, row.reference);
    }
    revalidatePath(`/registres/${kind}`);
  });
}

export async function deleteEntry(kind: string, id: string) {
  return safe(async () => {
    const { def, s } = await guard(kind);
    if (!can(s.agent.role, "archive")) throw new Error("Seuls un chef de service, le secrétaire général ou l'administrateur peuvent supprimer une entrée.");
    const cur = await db().get("records", id);
    if (!cur || cur.kind !== kind) throw new Error("Entrée introuvable.");
    await db().softDelete("records", id);
    await audit(s, "suppression", def.kind, id, cur.reference);
    revalidatePath(`/registres/${kind}`);
  });
}
