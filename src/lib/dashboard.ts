import "server-only";
import type { RequestView } from "./queries";
import { listMails, listRequests, loadRefData } from "./queries";
import { FINAL_STATUSES } from "./constants";
import type { Role } from "./db/types";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export async function dashboardData(role: Role) {
  const [reqs, mails, ref] = await Promise.all([listRequests(), listMails(), loadRefData()]);
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1));
    return { key: `${d.getUTCFullYear()}-${d.getUTCMonth()}`, label: `${MONTHS[d.getUTCMonth()]}`, demandes: 0, traitees: 0 };
  });
  for (const r of reqs) {
    const d = new Date(r.created_at);
    const m = months.find((x) => x.key === `${d.getUTCFullYear()}-${d.getUTCMonth()}`);
    if (m) { m.demandes++; if (["remis", "cloture", "valide", "pret_a_remettre"].includes(r.status)) m.traitees++; }
  }
  const bySvc = new Map<string, number>();
  for (const r of reqs) { const n = r.service?.name ?? "Non affecté"; bySvc.set(n, (bySvc.get(n) ?? 0) + 1); }

  const active = reqs.filter((r) => !FINAL_STATUSES.includes(r.status));
  const myTasks: RequestView[] = active.filter((r) => {
    if (["valide", "pret_a_remettre", "a_completer"].includes(r.status)) return ["accueil", "agent", "chef", "admin"].includes(role);
    const step = r.type?.circuit[r.current_step];
    return role === "admin" || step?.role === role;
  });
  return {
    total: reqs.length,
    mailsPending: mails.filter((m) => m.direction === "entrant" && ["recu", "affecte"].includes(m.status)).length,
    inProgress: reqs.filter((r) => ["recu", "a_completer", "en_cours", "en_attente_validation"].includes(r.status)).length,
    toDeliver: reqs.filter((r) => r.status === "pret_a_remettre").length,
    overdue: reqs.filter((r) => r.overdue).length,
    chart: months,
    donut: [...bySvc.entries()].map(([name, value]) => ({ name, value })),
    tasks: myTasks.sort((a, b) => Number(b.overdue) - Number(a.overdue)).slice(0, 8),
    unassignedMails: mails.filter((m) => m.status === "recu" && m.direction === "entrant").slice(0, 4),
    agentsCount: ref.agents.length,
  };
}
