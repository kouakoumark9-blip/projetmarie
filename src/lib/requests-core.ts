import "server-only";
import { z } from "zod";
import { db } from "./db";
import type { RequestRow, RequestStep } from "./db/types";
import { insertWithReference, randomCode } from "./references";
import { advance } from "./workflow";
import { addDaysISO } from "./utils";

export const NewRequest = z.object({
  last_name: z.string().trim().min(1, "Nom obligatoire").max(100),
  first_names: z.string().trim().min(1, "Prénoms obligatoires").max(150),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(120).optional(),
  id_type: z.string().trim().max(60).optional(),
  id_number: z.string().trim().max(60).optional(),
  birth_date: z.string().trim().max(10).optional(),
  birth_place: z.string().trim().max(100).optional(),
  address: z.string().trim().max(200).optional(),
  type_id: z.string().min(1, "Type de démarche obligatoire"),
  service_id: z.string().min(1, "Service obligatoire"),
  priority: z.enum(["basse", "normale", "haute", "urgente"]),
  due_date: z.string().optional(),
  subject: z.string().trim().max(300).optional(),
  description: z.string().trim().max(4000).optional(),
});
export type NewRequestInput = z.infer<typeof NewRequest>;
const nn = (v?: string) => (v && v.length ? v : null);

async function event(requestId: string, agentId: string | null, agentName: string, text: string) {
  await db().insert("request_steps", {
    request_id: requestId, kind: "event", comment: text, agent_id: agentId, agent_name: agentName,
    acted_at: new Date().toISOString(), step_index: null, step_label: null, role: null, state: null, decision: null,
  } as Partial<RequestStep>, agentId);
}

/** Noyau commun guichet / portail citoyen. `online` : le guichet n'est PAS validé d'office (pièces à présenter). */
export async function createRequestCore(actor: { id: string | null; name: string }, v: NewRequestInput, online: boolean) {
  {
    const s = { agent: actor };
    const type = await db().get("request_types", v.type_id);
    if (!type) throw new Error("Type de démarche introuvable.");
    const citizen = await db().insert("citizens", {
      last_name: v.last_name, first_names: v.first_names, phone: nn(v.phone), email: nn(v.email),
      id_type: nn(v.id_type), id_number: nn(v.id_number), birth_date: nn(v.birth_date),
      birth_place: nn(v.birth_place), address: nn(v.address),
    }, s.agent.id);

    const circuit = type.circuit;
    const first = circuit[0];
    const guichetAuto = first?.role === "accueil" && !online;
    const start = guichetAuto ? advance(circuit, 0) : { current_step: 0, status: "recu" as const };

    const req = await insertWithReference("requests", "DC", {}, (reference, year, seq) => ({
      reference, year, seq, citizen_id: citizen.id, type_id: type.id, service_id: v.service_id,
      priority: v.priority, due_date: v.due_date || addDaysISO(type.delay_days),
      status: guichetAuto ? start.status : "recu",
      subject: nn(v.subject), description: nn(v.description),
      current_step: guichetAuto ? start.current_step : 0,
      tracking_code: randomCode(10), delivered_at: null, delivered_by: null, closed_at: null, archived: false, assigned_to: null,
    } as Partial<RequestRow>), s.agent.id) as RequestRow;

    const now = new Date().toISOString();
    for (const [i, st] of circuit.entries()) {
      const done = guichetAuto && i === 0;
      await db().insert("request_steps", {
        request_id: req.id, kind: "step", step_index: i, step_label: st.label, role: st.role,
        state: done ? "done" : "pending", decision: done ? "favorable" : null,
        comment: done ? "Demande enregistrée au guichet" : null,
        agent_id: done ? s.agent.id : null, agent_name: done ? s.agent.name : null, acted_at: done ? now : null,
      } as Partial<RequestStep>, s.agent.id);
    }
    await event(req.id, s.agent.id, s.agent.name, online ? `Demande ${req.reference} déposée en ligne (portail citoyen)` : `Demande ${req.reference} créée`);
    return { id: req.id, reference: req.reference, tracking_code: req.tracking_code };
  }
}

