import "server-only";
import { db } from "./db";
import type { MailRow, Priority, RequestRow, RequestStatus, RequestStep, Role } from "./db/types";
import { insertWithReference, randomCode } from "./references";
import { addDaysISO } from "./utils";

const DAY = 86400_000;

/** Données de démonstration (profils, demandes à tous les statuts, courriers). */
export async function seedDemo(createdBy: string): Promise<number> {
  const d = db();
  const services = await d.select("services");
  const types = await d.select("request_types");
  const svc = (code: string) => services.find((s) => s.code === code)?.id ?? null;
  const type = (code: string) => types.find((t) => t.code === code)!;

  // Profils par rôle
  const people: [string, string, string, Role][] = [
    ["Aya KOUADIO", "Agent d'accueil", "ACC", "accueil"],
    ["Seydou OUATTARA", "Agent État civil", "EC", "agent"],
    ["Mariam KONÉ", "Chef du service État civil", "EC", "chef"],
    ["Paulin ZADI", "Secrétaire général", "SG", "sg"],
    ["Le Maire", "Maire de Téhini", "CAB", "maire"],
  ];
  for (const [name, fn, s, role] of people) {
    await d.insert("agents", { name, function_title: fn, service_id: svc(s), role, active: true, user_id: null }, createdBy);
  }
  const agents = await d.select("agents");
  const by = (role: Role) => agents.find((a) => a.role === role)!;

  const citizens: [string, string, string, string][] = [
    ["KOUASSI", "Ama Rose", "07 01 02 03 04", "Quartier Commerce"], ["TRAORÉ", "Issouf", "05 55 12 34 56", "Quartier Résidentiel"],
    ["BAMBA", "Fatoumata", "01 23 45 67 89", "Quartier Dioulabougou"], ["YAO", "Kouadio Michel", "07 88 77 66 55", "Village de Gogo"],
    ["OUATTARA", "Awa", "05 11 22 33 44", "Quartier Commerce"], ["N'GUESSAN", "Akissi Léa", "07 45 45 12 12", "Quartier Résidentiel"],
    ["COULIBALY", "Adama", "01 02 03 99 88", "Quartier Dioulabougou"], ["DIALLO", "Aïcha", "05 98 76 54 32", "Quartier Commerce"],
    ["KOFFI", "Jean-Marc", "07 33 44 55 66", "Village de Nassian"], ["TOURÉ", "Bakary", "01 77 66 55 44", "Quartier Résidentiel"],
    ["SANOGO", "Mamadou", "05 66 77 88 99", "Quartier Dioulabougou"], ["KONAN", "Brou Christophe", "07 12 12 34 34", "Quartier Commerce"],
  ];
  // [citoyen, type, statut, étape courante, âge (jours), priorité, échéance (jours depuis aujourd'hui)]
  const plan: [number, string, RequestStatus, number, number, Priority, number][] = [
    [0, "attestation_domicile", "recu", 0, 1, "normale", 3], [1, "certificat_residence", "en_cours", 1, 3, "normale", 2],
    [2, "legalisation", "en_attente_validation", 2, 4, "haute", 1], [3, "reclamation", "en_cours", 1, 20, "normale", -4],
    [4, "attestation_domicile", "a_completer", 1, 6, "normale", -1], [5, "audience", "en_attente_validation", 1, 2, "urgente", 5],
    [6, "attestation_domicile", "valide", 4, 9, "normale", 0], [7, "certificat_residence", "pret_a_remettre", 4, 12, "normale", 0],
    [8, "attestation_domicile", "remis", 4, 40, "normale", -30], [9, "legalisation", "cloture", 3, 70, "basse", -60],
    [10, "occupation_domaine", "rejete", 2, 55, "normale", -40], [11, "attestation_domicile", "cloture", 4, 100, "normale", -90],
    [3, "certificat_residence", "cloture", 4, 130, "normale", -120], [5, "attestation_domicile", "remis", 4, 85, "normale", -80],
  ];

  let n = 0;
  for (const [ci, tc, status, step, age, priority, dueIn] of plan) {
    const c = citizens[ci], t = type(tc);
    const created = new Date(Date.now() - age * DAY).toISOString();
    const cit = await d.insert("citizens", {
      last_name: c[0], first_names: c[1], phone: c[2], address: c[3], id_type: "CNI",
      id_number: `C${String(100000 + ci * 7919).slice(0, 9)}`, birth_date: `${1970 + ci * 3}-0${(ci % 9) + 1}-1${ci % 9}`, birth_place: "Téhini",
      email: null, created_at: created,
    } as never, createdBy);
    const req = await insertWithReference("requests", "DC", {}, (reference, year, seq) => ({
      reference, year, seq, citizen_id: cit.id, type_id: t.id, service_id: t.service_id, priority,
      due_date: addDaysISO(dueIn), status, subject: t.label, description: null, current_step: step,
      tracking_code: randomCode(10), created_at: created,
      delivered_at: ["remis", "cloture"].includes(status) ? new Date(Date.now() - (age - 4) * DAY).toISOString() : null,
      delivered_by: null,
      closed_at: status === "cloture" ? new Date(Date.now() - (age - 6) * DAY).toISOString() : null, archived: false,
    } as Partial<RequestRow>), createdBy) as RequestRow;
    for (const [i, st] of t.circuit.entries()) {
      const done = i < step || (status === "rejete" && i === step);
      await d.insert("request_steps", {
        request_id: req.id, kind: "step", step_index: i, step_label: st.label, role: st.role,
        state: done ? "done" : "pending",
        decision: status === "rejete" && i === step ? "defavorable" : done ? "favorable" : null,
        comment: status === "rejete" && i === step ? "Emplacement non conforme au plan d'urbanisme" : null,
        agent_id: done ? by(st.role === "admin" ? "accueil" : st.role).id : null,
        agent_name: done ? by(st.role === "admin" ? "accueil" : st.role).name : null,
        acted_at: done ? new Date(Date.now() - Math.max(age - i, 0) * DAY).toISOString() : null,
        created_at: created,
      } as Partial<RequestStep>, createdBy);
    }
    await d.insert("request_steps", {
      request_id: req.id, kind: "event", comment: `Demande ${req.reference} créée`, agent_id: by("accueil").id,
      agent_name: by("accueil").name, acted_at: created, created_at: created,
    } as Partial<RequestStep>, createdBy);
    n++;
  }

  const mails: [MailRow["direction"], string, string, string, Priority, MailRow["status"], number][] = [
    ["entrant", "Préfecture du Bounkani", "Convocation à la réunion des maires", "CAB", "haute", "recu", 1],
    ["entrant", "Direction régionale de la Santé", "Campagne de vaccination — demande d'appui logistique", "ASC", "normale", "affecte", 4],
    ["entrant", "Association des commerçants de Téhini", "Demande de réaménagement du marché central", "ST", "normale", "en_traitement", 9],
    ["entrant", "Chefferie de Gogo", "Invitation à la cérémonie coutumière", "CAB", "basse", "recu", 2],
    ["sortant", "Préfecture du Bounkani", "Rapport mensuel d'activités", "SG", "normale", "envoye", 6],
    ["sortant", "Direction régionale de l'Éducation", "Réponse — rentrée scolaire et besoins en tables-bancs", "ASC", "normale", "en_traitement", 3],
  ];
  for (const [direction, corr, subject, s, priority, status, age] of mails) {
    const entrant = direction === "entrant";
    const date = addDaysISO(-age);
    await insertWithReference("mails", entrant ? "CE" : "CS", { direction }, (reference, year, seq) => ({
      direction, reference, year, seq, mail_date: date, correspondent: corr, subject, service_id: svc(s), priority, status,
      assigned_to: status === "recu" ? null : by("agent").id, response: null, linked_mail_id: null, request_id: null,
      sent_date: status === "envoye" ? date : null, notes: null,
    } as Partial<MailRow>), createdBy);
  }
  return n;
}
