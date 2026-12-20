import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, FileCheck2, Inbox, Loader, Mail, Plus } from "lucide-react";
import { getSession } from "@/lib/session";
import { dashboardData } from "@/lib/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OverdueBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { RequestsChart, ServiceDonut } from "@/components/charts";
import { can } from "@/lib/permissions";
import { fmtDate, fullName } from "@/lib/utils";

const CARDS = [
  { key: "total", label: "Demandes citoyennes", icon: Inbox, color: "bg-brand", href: "/demandes" },
  { key: "mailsPending", label: "Courriers entrants non traités", icon: Mail, color: "bg-warn", href: "/courrier" },
  { key: "inProgress", label: "Dossiers en cours", icon: Loader, color: "bg-violet", href: "/demandes?tab=en_cours" },
  { key: "toDeliver", label: "Documents à délivrer", icon: FileCheck2, color: "bg-ok", href: "/demandes?tab=pret_a_remettre" },
  { key: "overdue", label: "Retards", icon: AlertTriangle, color: "bg-danger", href: "/demandes?retard=1" },
] as const;

export default async function Dashboard() {
  const { agent } = await getSession();
  const d = await dashboardData(agent.role);
  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={`Bonjour ${agent.name} — ${agent.function_title}`}>
        {can(agent.role, "createRequest") && <Link href="/demandes/nouvelle"><Button size="lg"><Plus /> Nouvelle demande</Button></Link>}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {CARDS.map((c) => (
          <Link key={c.key} href={c.href}>
            <div className={`${c.color} relative h-full overflow-hidden rounded-2xl p-4 text-white shadow-sm transition-transform hover:-translate-y-0.5`}>
              <c.icon className="absolute -right-2 -top-2 size-16 opacity-15" />
              <p className="text-3xl font-bold">{d[c.key]}</p>
              <p className="mt-1 text-xs font-medium leading-tight opacity-90 sm:text-sm">{c.label}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Évolution des demandes — 6 derniers mois</CardTitle></CardHeader>
          <CardContent>{d.total ? <RequestsChart data={d.chart} /> : <p className="py-16 text-center text-sm text-slate-500">Aucune donnée à afficher pour le moment.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Répartition par service</CardTitle></CardHeader>
          <CardContent>{d.donut.length ? <ServiceDonut data={d.donut} /> : <p className="py-16 text-center text-sm text-slate-500">Aucune donnée.</p>}</CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Tâches du jour</CardTitle><Link href="/demandes" className="flex items-center gap-1 text-sm font-medium text-brand">Toutes les demandes <ArrowRight className="size-4" /></Link></CardHeader>
        <CardContent>
          {d.tasks.length === 0 && d.unassignedMails.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Rien à traiter pour ce profil" text="Les dossiers qui attendent votre action apparaîtront ici." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.tasks.map((r) => (
                <li key={r.id}>
                  <Link href={`/demandes/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-slate-50 sm:px-2">
                    <span className="w-40 font-mono text-sm font-semibold text-brand">{r.reference}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{r.type?.label} — {fullName(r.citizen)}</span>
                    <span className="text-xs text-slate-500">Échéance {fmtDate(r.due_date)}</span>
                    {r.overdue && <OverdueBadge />}<StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
              {d.unassignedMails.map((m) => (
                <li key={m.id}>
                  <Link href="/courrier" className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-slate-50 sm:px-2">
                    <span className="w-40 font-mono text-sm font-semibold text-warn">{m.reference}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">Courrier à affecter — {m.subject}</span>
                    <span className="text-xs text-slate-500">{m.correspondent}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
