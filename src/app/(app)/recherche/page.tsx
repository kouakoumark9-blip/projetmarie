import Link from "next/link";
import { SearchX } from "lucide-react";
import { listDocuments, listMails, listRequests } from "@/lib/queries";
import { STATUS, MAIL_STATUS } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MailStatusBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { fullName } from "@/lib/utils";

/** Recherche globale : référence, nom, type, statut. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const [reqs, mails, docs] = q ? await Promise.all([listRequests(), listMails(), listDocuments()]) : [[], [], []];
  const rs = reqs.filter((r) => `${r.reference} ${fullName(r.citizen)} ${r.citizen?.phone ?? ""} ${r.citizen?.id_number ?? ""} ${r.type?.label} ${STATUS[r.status].label}`.toLowerCase().includes(q));
  const ms = mails.filter((m) => `${m.reference} ${m.correspondent} ${m.subject} ${MAIL_STATUS[m.status].label}`.toLowerCase().includes(q));
  const ds = docs.filter((d) => `${d.name} ${d.reference ?? ""}`.toLowerCase().includes(q));
  return (
    <>
      <PageHeader title="Recherche" subtitle={q ? `Résultats pour « ${q} »` : "Saisissez un terme dans la barre de recherche"} />
      {!q || rs.length + ms.length + ds.length === 0 ? <EmptyState icon={SearchX} title="Aucun résultat" text="Essayez une référence (TEH-DC-…), un nom, un type de démarche ou un statut." /> : (
        <div className="space-y-4">
          {rs.length > 0 && <Card><CardHeader><CardTitle>Demandes ({rs.length})</CardTitle></CardHeader><CardContent><ul className="divide-y divide-slate-100">{rs.slice(0, 30).map((r) => (
            <li key={r.id}><Link href={`/demandes/${r.id}`} className="flex flex-wrap items-center gap-3 py-2.5 hover:bg-slate-50"><span className="font-mono text-sm font-semibold text-orange-text">{r.reference}</span><span className="flex-1 text-sm">{r.type?.label} — {fullName(r.citizen)}</span><StatusBadge status={r.status} /></Link></li>))}</ul></CardContent></Card>}
          {ms.length > 0 && <Card><CardHeader><CardTitle>Courriers ({ms.length})</CardTitle></CardHeader><CardContent><ul className="divide-y divide-slate-100">{ms.slice(0, 30).map((m) => (
            <li key={m.id}><Link href={`/courrier?sens=${m.direction}`} className="flex flex-wrap items-center gap-3 py-2.5 hover:bg-slate-50"><span className="font-mono text-sm font-semibold text-warn">{m.reference}</span><span className="flex-1 text-sm">{m.subject} — {m.correspondent}</span><MailStatusBadge status={m.status} /></Link></li>))}</ul></CardContent></Card>}
          {ds.length > 0 && <Card><CardHeader><CardTitle>Documents ({ds.length})</CardTitle></CardHeader><CardContent><ul className="divide-y divide-slate-100">{ds.slice(0, 30).map((d) => (
            <li key={d.id} className="py-2.5 text-sm"><a className="text-orange-text hover:underline" href={`/api/files/${d.id}`} target="_blank">{d.name}</a> <span className="text-slate-500">{d.reference}</span></li>))}</ul></CardContent></Card>}
        </div>
      )}
    </>
  );
}
