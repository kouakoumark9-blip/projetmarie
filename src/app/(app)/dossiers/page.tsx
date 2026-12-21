import Link from "next/link";
import { FolderOpen } from "lucide-react";
import { db } from "@/lib/db";
import { listRequests, loadRefData } from "@/lib/queries";
import { FINAL_STATUSES } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { OverdueBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { fmtDate, fullName } from "@/lib/utils";

/** Vue « dossiers » : suivi par service, avancement dans le circuit, pièces et retards. */
export default async function DossiersPage({ searchParams }: { searchParams: Promise<{ service?: string; etat?: string }> }) {
  const sp = await searchParams;
  const [reqs, ref, docs] = await Promise.all([listRequests(), loadRefData(), db().select("documents")]);
  const etat = sp.etat ?? "actifs";
  const list = reqs.filter((r) => (!sp.service || r.service_id === sp.service) && (etat === "tous" || (etat === "actifs" ? !FINAL_STATUSES.includes(r.status) : FINAL_STATUSES.includes(r.status))));
  const groups = new Map<string, typeof list>();
  for (const r of list) { const k = r.service?.name ?? "Non affecté"; groups.set(k, [...(groups.get(k) ?? []), r]); }

  return (
    <>
      <PageHeader title="Dossiers" subtitle="Avancement des dossiers par service responsable" />
      <form className="mb-4 flex flex-wrap gap-2" action="/dossiers">
        <Select name="service" defaultValue={sp.service ?? ""} className="w-64"><option value="">Tous les services</option>{ref.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select name="etat" defaultValue={etat} className="w-48"><option value="actifs">En cours</option><option value="termines">Terminés</option><option value="tous">Tous</option></Select>
        <Button variant="outline">Filtrer</Button>
      </form>
      {list.length === 0 ? <EmptyState icon={FolderOpen} title="Aucun dossier" text="Les dossiers créés à partir des demandes citoyennes apparaîtront ici." /> : (
        <div className="space-y-4">
          {[...groups.entries()].map(([name, items]) => (
            <Card key={name}>
              <CardHeader><CardTitle>{name}</CardTitle><span className="text-sm text-slate-500">{items.length} dossier(s)</span></CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {items.map((r) => {
                  const total = r.type?.circuit.length ?? 1;
                  const pct = Math.min(100, Math.round((r.current_step / total) * 100));
                  return (
                    <Link key={r.id} href={`/demandes/${r.id}`} className={`block rounded-md border p-3 transition-colors hover:border-brand ${r.overdue ? "border-red-300 bg-red-50/50" : "border-slate-200"}`}>
                      <div className="flex items-center justify-between gap-2"><span className="font-mono text-sm font-bold text-orange-text">{r.reference}</span><span className="flex gap-1">{r.overdue && <OverdueBadge />}<StatusBadge status={r.status} /></span></div>
                      <p className="mt-1 text-sm font-medium">{r.type?.label} — {fullName(r.citizen)}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>
                      <p className="mt-1.5 text-xs text-slate-500">Étape {Math.min(r.current_step + 1, total)}/{total} · Échéance {fmtDate(r.due_date)} · {docs.filter((d) => d.request_id === r.id).length} document(s)</p>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
