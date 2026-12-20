import { FileText, Search } from "lucide-react";
import { getSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { listDocuments, loadRefData } from "@/lib/queries";
import { DOC_KIND_LABEL } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { DocList } from "@/components/doc-list";

type SP = { q?: string; service?: string; kind?: string; year?: string; group?: string; archives?: string };

/** GED : classement par service / type / année, recherche par nom ou référence, aperçu PDF/image. */
export default async function DocumentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { agent } = await getSession();
  const [docs, ref] = await Promise.all([listDocuments(), loadRefData()]);
  const q = (sp.q ?? "").toLowerCase();
  const years = [...new Set(docs.map((d) => d.year))].sort((a, b) => b - a);
  const list = docs.filter((d) =>
    (sp.archives === "1" ? d.archived : !d.archived) &&
    (!sp.service || d.service_id === sp.service) && (!sp.kind || d.kind === sp.kind) && (!sp.year || String(d.year) === sp.year) &&
    (!q || `${d.name} ${d.reference ?? ""} ${d.request_ref ?? ""} ${d.mail_ref ?? ""}`.toLowerCase().includes(q)));
  const group = sp.group ?? "service";
  const keyOf = (d: (typeof list)[number]) => group === "type" ? DOC_KIND_LABEL[d.kind] : group === "annee" ? String(d.year) : d.service?.name ?? "Sans service";
  const groups = new Map<string, typeof list>();
  for (const d of list) groups.set(keyOf(d), [...(groups.get(keyOf(d)) ?? []), d]);

  return (
    <>
      <PageHeader title="Documents / GED" subtitle={`${docs.length} document(s) conservé(s)`} />
      <form action="/documents" className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="q" defaultValue={sp.q} placeholder="Nom ou référence…" className="pl-9" /></div>
        <Select name="service" defaultValue={sp.service ?? ""}><option value="">Tous les services</option>{ref.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select name="kind" defaultValue={sp.kind ?? ""}><option value="">Tous les types</option>{Object.entries(DOC_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Select name="year" defaultValue={sp.year ?? ""}><option value="">Toutes les années</option>{years.map((y) => <option key={y}>{y}</option>)}</Select>
        <div className="flex gap-2">
          <Select name="group" defaultValue={group}><option value="service">Par service</option><option value="type">Par type</option><option value="annee">Par année</option></Select>
          <Button variant="outline">OK</Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="archives" value="1" defaultChecked={sp.archives === "1"} className="size-4" /> Archives</label>
      </form>
      {list.length === 0 ? <EmptyState icon={FileText} title="Aucun document" text="Les pièces jointes, courriers numérisés et documents officiels générés sont classés ici." /> : (
        <div className="space-y-4">
          {[...groups.entries()].map(([name, items]) => (
            <Card key={name}><CardHeader><CardTitle>{name}</CardTitle><span className="text-sm text-slate-500">{items.length}</span></CardHeader>
              <CardContent className="pt-2"><DocList canArchive={can(agent.role, "archive")}
                docs={items.map((d) => ({ id: d.id, name: d.name, kind: d.kind, mime: d.mime, size: d.size, reference: d.reference, created_at: d.created_at, delivered_at: d.delivered_at, archived: d.archived,
                  sub: [d.request_ref, d.mail_ref].filter(Boolean).join(" ") || undefined }))} /></CardContent></Card>
          ))}
        </div>
      )}
    </>
  );
}
