import { redirect } from "next/navigation";
import { FileSpreadsheet, FileText } from "lucide-react";
import { getSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { buildReport, type ReportRow } from "@/lib/reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/empty";

function Table({ title, rows }: { title: string; rows: ReportRow[] }) {
  return (
    <Card className="overflow-hidden"><CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto p-0 pt-3">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr>
            <th className="px-4 py-2.5">Libellé</th><th className="px-3">Demandes</th><th className="px-3">Traitées</th><th className="px-3">Rejetées</th><th className="px-3">En cours</th><th className="px-3">Retards</th><th className="px-3">Délai moyen</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Aucune donnée sur la période.</td></tr>}
            {rows.map((r) => (<tr key={r.label}><td className="px-4 py-2.5 font-medium">{r.label}</td><td className="px-3">{r.total}</td><td className="px-3 text-ok">{r.traitees}</td><td className="px-3 text-danger">{r.rejetees}</td><td className="px-3">{r.enCours}</td>
              <td className={`px-3 ${r.retards ? "font-bold text-danger" : ""}`}>{r.retards}</td><td className="px-3">{r.delaiMoyen == null ? "—" : `${r.delaiMoyen} j`}</td></tr>))}
          </tbody>
        </table>
      </CardContent></Card>
  );
}

export default async function RapportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { agent } = await getSession();
  if (!canSee(agent.role, "rapports")) redirect("/");
  const { from = "", to = "" } = await searchParams;
  const rep = await buildReport(from, to);
  const qs = new URLSearchParams({ from, to }).toString();
  const k = rep.kpis;
  const kpis: [string, string | number][] = [["Demandes reçues", k.demandes], ["Traitées", k.traitees], ["Rejetées", k.rejetees], ["En retard", k.retards], ["Délai moyen", k.delaiMoyen == null ? "—" : `${k.delaiMoyen} j`], ["Courriers entrants", k.courriersEntrants], ["Courriers sortants", k.courriersSortants]];
  return (
    <>
      <PageHeader title="Rapports" subtitle="Volumes, délais et retards par service et par période">
        <a href={`/api/export/report?${qs}&format=pdf&download=1`}><Button variant="outline"><FileText /> Export PDF</Button></a>
        <a href={`/api/export/report?${qs}&format=xlsx`}><Button variant="outline"><FileSpreadsheet /> Export Excel</Button></a>
      </PageHeader>
      <form className="mb-4 flex flex-wrap items-end gap-3" action="/rapports">
        <Field label="Du"><Input type="date" name="from" defaultValue={from} /></Field>
        <Field label="Au"><Input type="date" name="to" defaultValue={to} /></Field>
        <Button>Appliquer</Button>
      </form>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {kpis.map(([l, v]) => <Card key={l} className="p-4"><p className="text-2xl font-bold text-brand-dark">{v}</p><p className="text-xs text-slate-500">{l}</p></Card>)}
      </div>
      <div className="space-y-4"><Table title="Par service" rows={rep.byService} /><Table title="Par type de démarche" rows={rep.byType} /></div>
    </>
  );
}
