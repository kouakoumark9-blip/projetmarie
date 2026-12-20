"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { MailRow } from "@/lib/db/types";
import { safe } from "@/lib/action";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { insertWithReference } from "@/lib/references";
import { todayISO } from "@/lib/utils";

const NewMail = z.object({
  direction: z.enum(["entrant", "sortant"]),
  mail_date: z.string().min(1, "Date obligatoire"),
  correspondent: z.string().trim().min(1, "Expéditeur / destinataire obligatoire"),
  subject: z.string().trim().min(1, "Objet obligatoire"),
  service_id: z.string().optional(),
  priority: z.enum(["basse", "normale", "haute", "urgente"]),
  assigned_to: z.string().optional(),
  linked_mail_id: z.string().optional(),
  sent_date: z.string().optional(),
  notes: z.string().trim().optional(),
});
export type NewMailInput = z.infer<typeof NewMail>;
const nn = (v?: string) => (v ? v : null);

export async function createMail(input: NewMailInput) {
  return safe(async () => {
    const s = await requireSession("createMail");
    const v = NewMail.parse(input);
    const entrant = v.direction === "entrant";
    const status = entrant ? (v.assigned_to ? "affecte" : "recu") : v.sent_date ? "envoye" : "en_traitement";
    const mail = await insertWithReference("mails", entrant ? "CE" : "CS", { direction: v.direction }, (reference, year, seq) => ({
      direction: v.direction, reference, year, seq, mail_date: v.mail_date, correspondent: v.correspondent,
      subject: v.subject, service_id: nn(v.service_id), priority: v.priority, status,
      assigned_to: nn(v.assigned_to), response: null, linked_mail_id: nn(v.linked_mail_id),
      request_id: null, sent_date: entrant ? null : nn(v.sent_date), notes: nn(v.notes),
    } as Partial<MailRow>), s.agent.id) as MailRow;
    await audit(s, "creation", "courrier", mail.id, mail.reference);
    revalidatePath("/courrier"); revalidatePath("/");
    return { id: mail.id, reference: mail.reference };
  });
}

export async function assignMail(mailId: string, serviceId: string, agentId?: string) {
  return safe(async () => {
    const s = await requireSession("assignMail");
    const m = await db().get("mails", mailId);
    if (!m) throw new Error("Courrier introuvable.");
    await db().update("mails", m.id, { service_id: serviceId || null, assigned_to: agentId || null, status: "affecte" });
    await audit(s, "modification", "courrier", m.id, m.reference, { action: "affectation", service_id: serviceId, agent_id: agentId });
    revalidatePath("/courrier"); revalidatePath("/");
  });
}

const Treat = z.object({
  status: z.enum(["en_traitement", "repondu", "envoye", "archive"]),
  response: z.string().trim().optional(),
});
export async function updateMail(mailId: string, input: z.infer<typeof Treat>) {
  return safe(async () => {
    const s = await requireSession("treatMail");
    const v = Treat.parse(input);
    const m = await db().get("mails", mailId);
    if (!m) throw new Error("Courrier introuvable.");
    if (v.status === "repondu" && !v.response) throw new Error("Saisissez la réponse apportée.");
    await db().update("mails", m.id, {
      status: v.status, response: v.response ?? m.response,
      sent_date: v.status === "envoye" && !m.sent_date ? todayISO() : m.sent_date,
    });
    await audit(s, v.status === "archive" ? "archivage" : "modification", "courrier", m.id, m.reference, { statut: v.status });
    revalidatePath("/courrier"); revalidatePath("/");
  });
}
