import "server-only";
import { listMails, listRequests } from "./queries";
import { FINAL_STATUSES } from "./constants";

export interface ReportRow {
  label: string; total: number; traitees: number; rejetees: number; enCours: number; retards: number; delaiMoyen: number | null;
}

/** Statistiques sur une période (dates de création, AAAA-MM-JJ). */
export async function buildReport(from: string, to: string) {
  const [reqs, mails] = await Promise.all([listRequests(), listMails()]);
  const inRange = (iso: string) => { const d = iso.slice(0, 10); return (!from || d >= from) && (!to || d <= to); };
  const rs = reqs.filter((r) => inRange(r.created_at));
  const ms = mails.filter((m) => inRange(m.created_at));

  const group = (key: (r: (typeof rs)[number]) => string): ReportRow[] => {
    const map = new Map<string, typeof rs>();
    for (const r of rs) { const k = key(r); map.set(k, [...(map.get(k) ?? []), r]); }
    return [...map.entries()].map(([label, list]) => {
      const done = list.filter((r) => r.delivered_at || r.closed_at);
      const delays = done.map((r) => (new Date((r.delivered_at ?? r.closed_at)!).getTime() - new Date(r.created_at).getTime()) / 86400_000);
      return {
        label, total: list.length,
        traitees: list.filter((r) => ["valide", "pret_a_remettre", "remis", "cloture"].includes(r.status)).length,
        rejetees: list.filter((r) => r.status === "rejete").length,
        enCours: list.filter((r) => !FINAL_STATUSES.includes(r.status) && !["valide", "pret_a_remettre"].includes(r.status)).length,
        retards: list.filter((r) => r.overdue).length,
        delaiMoyen: delays.length ? Math.round((delays.reduce((a, b) => a + b, 0) / delays.length) * 10) / 10 : null,
      };
    }).sort((a, b) => b.total - a.total);
  };
  const byService = group((r) => r.service?.name ?? "Non affecté");
  const byType = group((r) => r.type?.label ?? "—");
  const sum = (k: "total" | "traitees" | "rejetees" | "retards") => byService.reduce((a, r) => a + r[k], 0);
  const all = byService.flatMap((r) => (r.delaiMoyen == null ? [] : [r.delaiMoyen]));
  return {
    byService, byType,
    kpis: {
      demandes: sum("total"), traitees: sum("traitees"), rejetees: sum("rejetees"), retards: sum("retards"),
      delaiMoyen: all.length ? Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 10) / 10 : null,
      courriersEntrants: ms.filter((m) => m.direction === "entrant").length,
      courriersSortants: ms.filter((m) => m.direction === "sortant").length,
    },
  };
}
