import Link from "next/link";
import { Inbox, Plus, Search } from "lucide-react";
import { getSession } from "@/lib/session";
import { listRequests, loadRefData } from "@/lib/queries";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, Input } from "@/components/ui/form";
import { OverdueBadge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { fmtDate, fullName, cn } from "@/lib/utils";
import type { RequestStatus } from "@/lib/db/types";

const TABS: { key: string; label: string; statuses?: RequestStatus[] }[] = [
  { key: "toutes", label: "Toutes" },
  { key: "en_attente", label: "En attente", statuses: ["recu", "a_completer"] },
  { key: "en_cours", label: "En cours", statuses: ["en_cours", "en_attente_validation"] },
  { key: "validees", label: "Validées", statuses: ["valide", "pret_a_remettre", "remis", "cloture"] },
  { key: "rejetees", label: "Rejetées", statuses: ["rejete"] },
];

export default async function DemandesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { agent } = await getSession();
  const [all0, ref, agents] = await Promise.all([listRequests(), loadRefData(), db().select("agents", {})]);
  const nameOf = new Map(agents.map((a) => [a.id, a.name]));
  const vue = sp.vue ?? "";
  const VUES: Record<string, { title: string; keep: (r: (typeof all0)[number]) => boolean }> = {
    affectes: { title: "Mes dossiers affectés", keep: (r) => r.assigned_to === agent.id },
    suivis: { title: "Mes dossiers suivis", keep: (r) => r.created_by === agent.id },
    retard: { title: "Dossiers en retard", keep: (r) => r.overdue },
    clos: { title: "Dossiers clos", keep: (r) => ["cloture", "remis", "rejete"].includes(r.status) },
  };
  const all = VUES[vue] ? all0.filter(VUES[vue].keep) : all0;
  const tab = sp.tab ?? "toutes";
  const tabDef = TABS.find((t) => t.key === tab);
  const q = (sp.q ?? "").toLowerCase();

  const filtered = all.filter((r) => {
    if (tabDef?.statuses && !tabDef.statuses.includes(r.status)) return false;
    if (!tabDef && tab !== "toutes" && r.status !== tab) return false; // ex. ?tab=pret_a_remettre
    if (sp.retard === "1" && !r.overdue) return false;
    if (sp.type && r.type_id !== sp.type) return false;
    if (sp.service && r.service_id !== sp.service) return false;
    if (sp.from && r.created_at.slice(0, 10) < sp.from) return false;
    if (sp.to && r.created_at.slice(0, 10) > sp.to) return false;
    if (q && !`${r.reference} ${fullName(r.citizen)} ${r.type?.label} ${r.subject ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const count = (t: (typeof TABS)[number]) => (t.statuses ? all.filter((r) => t.statuses!.includes(r.status)).length : all.length);
  const keep = (extra: Record<string, string>) => new URLSearchParams(Object.entries({ ...sp, ...extra }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title={VUES[vue]?.title ?? "Demandes citoyennes"} subtitle={`${all.length} demande(s) enregistrée(s)`}>
        {can(agent.role, "createRequest") && <Link href="/demandes/nouvelle"><Button size="lg"><Plus /> Nouvelle demande</Button></Link>}
      </PageHeader>

      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-300">
        {TABS.map((t) => (
          <Link key={t.key} href={`/demandes?${keep({ tab: t.key })}`}
            className={cn("flex h-10 items-center gap-2 whitespace-nowrap rounded-t-md px-4 text-sm font-semibold", tab === t.key ? "bg-marine text-slate-950" : "bg-slate-200 text-slate-950 hover:bg-slate-300")}>
            {t.label}<span className={cn("rounded-full px-2 text-xs", tab === t.key ? "bg-white/20" : "bg-slate-100")}>{count(t)}</span>
          </Link>
        ))}
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6" action="/demandes">
        <input type="hidden" name="tab" value={tab} />
        {vue && <input type="hidden" name="vue" value={vue} />}
        <div className="relative lg:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input name="q" defaultValue={sp.q} placeholder="Référence, nom, type…" className="pl-9" /></div>
        <Select name="type" defaultValue={sp.type ?? ""}><option value="">Tous les types</option>{ref.types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
        <Select name="service" defaultValue={sp.service ?? ""}><option value="">Tous les services</option>{ref.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Input type="date" name="from" defaultValue={sp.from} aria-label="Du" />
        <div className="flex gap-2"><Input type="date" name="to" defaultValue={sp.to} aria-label="Au" /><Button variant="outline">Filtrer</Button></div>
      </form>

      {filtered.length === 0 ? (
        <EmptyState icon={Inbox} title={all.length ? "Aucune demande ne correspond aux filtres" : "Aucune demande pour le moment"}
          text={all.length ? "Modifiez ou réinitialisez les filtres." : "Enregistrez la première demande d'un citoyen."}>
          {can(agent.role, "createRequest") && !all.length && <Link href="/demandes/nouvelle"><Button><Plus /> Nouvelle demande</Button></Link>}
        </EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Référence</th><th className="px-4 py-3">Citoyen</th><th className="px-4 py-3">Démarche</th><th className="px-4 py-3">Service</th><th className="px-4 py-3">Affecté à</th><th className="px-4 py-3">Échéance</th><th className="px-4 py-3">Priorité</th><th className="px-4 py-3">Statut</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r.id} className={cn("hover:bg-slate-50", r.overdue && "bg-red-50/60")}>
                    <td className="px-4 py-3"><Link href={`/demandes/${r.id}`} className="font-mono font-semibold text-orange-text hover:underline">{r.reference}</Link></td>
                    <td className="px-4 py-3 font-medium">{fullName(r.citizen)}</td>
                    <td className="px-4 py-3">{r.type?.label}</td>
                    <td className="px-4 py-3 text-slate-600">{r.service?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{(r.assigned_to && nameOf.get(r.assigned_to)) || "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(r.due_date)} {r.overdue && <OverdueBadge />}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
