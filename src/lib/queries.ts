import "server-only";
import { db } from "./db";
import type { Agent, Citizen, DocumentRow, MailRow, RequestRow, RequestType, Service } from "./db/types";
import { isOverdue } from "./workflow";
import { todayISO } from "./utils";

export interface RefData {
  services: Service[];
  types: RequestType[];
  agents: Agent[];
  serviceById: Map<string, Service>;
  typeById: Map<string, RequestType>;
  agentById: Map<string, Agent>;
}

export async function loadRefData(): Promise<RefData> {
  const [services, types, agents] = await Promise.all([
    db().select("services", { order: { col: "name", asc: true } }),
    db().select("request_types", { order: { col: "label", asc: true } }),
    db().select("agents", { order: { col: "name", asc: true } }),
  ]);
  return {
    services, types, agents,
    serviceById: new Map(services.map((s) => [s.id, s])),
    typeById: new Map(types.map((t) => [t.id, t])),
    agentById: new Map(agents.map((a) => [a.id, a])),
  };
}

export interface RequestView extends RequestRow {
  citizen?: Citizen;
  type?: RequestType;
  service?: Service;
  overdue: boolean;
}

export async function listRequests(): Promise<RequestView[]> {
  const [reqs, citizens, ref] = await Promise.all([
    db().select("requests"), db().select("citizens"), loadRefData(),
  ]);
  const cm = new Map(citizens.map((c) => [c.id, c]));
  const today = todayISO();
  return reqs.map((r) => ({
    ...r,
    citizen: cm.get(r.citizen_id),
    type: ref.typeById.get(r.type_id),
    service: r.service_id ? ref.serviceById.get(r.service_id) : undefined,
    overdue: isOverdue(r, today),
  }));
}

export async function listMails(): Promise<(MailRow & { service?: Service; assignee?: Agent })[]> {
  const [mails, ref] = await Promise.all([db().select("mails"), loadRefData()]);
  return mails.map((m) => ({
    ...m,
    service: m.service_id ? ref.serviceById.get(m.service_id) : undefined,
    assignee: m.assigned_to ? ref.agentById.get(m.assigned_to) : undefined,
  }));
}

export interface DocView extends DocumentRow {
  service?: Service;
  request_ref?: string | null;
  mail_ref?: string | null;
}
export async function listDocuments(): Promise<DocView[]> {
  const [docs, reqs, mails, ref] = await Promise.all([
    db().select("documents"), db().select("requests"), db().select("mails"), loadRefData(),
  ]);
  const rm = new Map(reqs.map((r) => [r.id, r.reference]));
  const mm = new Map(mails.map((m) => [m.id, m.reference]));
  return docs.map((d) => ({
    ...d,
    service: d.service_id ? ref.serviceById.get(d.service_id) : undefined,
    request_ref: d.request_id ? rm.get(d.request_id) : null,
    mail_ref: d.mail_id ? mm.get(d.mail_id) : null,
  }));
}
