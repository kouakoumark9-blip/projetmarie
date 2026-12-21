import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Download, FileText, MessageCircle, Pencil, Plus, Printer, ScrollText, Search } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { can, canSee } from "@/lib/permissions";
import { registreByKind } from "@/lib/registres";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { RegistreForm } from "@/components/registre-form";
import { RegistreDelete } from "@/components/registre-delete";
import { fmtDate, fmtFcfa, todayISO } from "@/lib/utils";
import { baseUrl } from "@/lib/session";
import { DOCS } from "@/lib/pdf/records";
import { getSettings } from "@/lib/settings";

export default async function RegistrePage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { kind } = await params;
  const sp = await searchParams;
  const def = registreByKind(kind);
  if (!def) notFound();
  const { agent } = await getSession();
  if (!canSee(agent.role, def.module)) redirect("/");
  const all = await db().select("records", { eq: { kind }, order: { col: "entry_date", asc: false } });
  const q = (sp.q ?? "").toLowerCase();
  const rows = all.filter((r) => (!sp.statut || r.status === sp.statut) && (!q || `${r.reference} ${r.title} ${r.party ?? ""} ${Object.values(r.data).join(" ")}`.toLowerCase().includes(q)));
  const editing = sp.edit ? all.find((r) => r.id === sp.edit) : undefined;
  const showForm = sp.nouveau === "1" || !!editing;
  const total = def.amountLabel ? rows.reduce((t, r) => t + (r.amount ?? 0), 0) : 0;
  const firstField = def.fields[0];
  const docs = DOCS[kind] ?? [];
  const [base, settings] = await Promise.all([baseUrl(), getSettings()]);
  const wa = (r: (typeof rows)[number]) => {
    const m = `${r.party ?? ""} ${r.data.contact ?? ""}`.match(/(\+?\d[\d ]{7,14}\d)/);
    if (!m) return null;
    let n = m[1].replace(/\s/g, "");
    if (!n.startsWith("+") && !n.startsWith("225")) n = `225${n}`;
    const txt = `${settings.commune_name} : votre dossier ${r.reference} (${def.menu}) est au statut « ${r.status} ».${r.verif_code ? ` Vérification : ${base}/verifier/${r.verif_code}` : ""}`;
    return `https://wa.me/${n.replace("+", "")}?text=${encodeURIComponent(txt)}`;
  };

  return (
    <>
      <PageHeader title={def.title} subtitle={def.subtitle}>
        {def.module === "recettes" && <>
          <a href="/api/pdf/brouillard" target="_blank"><Button variant="outline"><Printer /> Brouillard de caisse du jour</Button></a>
          <a href={`/api/pdf/brouillard?mois=${todayISO().slice(0, 7)}${kind === "marches" ? "&kind=marches" : ""}`} target="_blank"><Button variant="outline"><Printer /> Bilan du mois</Button></a>
        </>}
        <a href={`/api/export/registre/${kind}`}><Button variant="outline"><Download /> Excel</Button></a>
        <Link href={`/registres/${kind}?nouveau=1`}><Button size="lg"><Plus /> Nouvelle entrée</Button></Link>
      </PageHeader>
      {def.note && <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">{def.note}</p>}

      {showForm && (
        <Card className="mb-4"><CardHeader><CardTitle>{editing ? `Modifier ${editing.reference}` : "Nouvelle entrée"}</CardTitle></CardHeader>
          <CardContent><RegistreForm key={editing?.id ?? "new"} def={def} initial={{
            id: editing?.id ?? null, entry_date: editing?.entry_date.slice(0, 10) ?? todayISO(), title: editing?.title ?? "", party: editing?.party ?? "",
            amount: editing?.amount != null ? String(editing.amount) : "", status: editing?.status ?? def.statuses[0], notes: editing?.notes ?? "", data: editing?.data ?? {},
          }} /></CardContent></Card>
      )}

      <form className="mb-4 grid gap-2 sm:grid-cols-3" action={`/registres/${kind}`}>
        <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="q" defaultValue={sp.q} placeholder="Référence, intitulé, nom…" className="pl-9" /></div>
        <div className="flex gap-2"><Select name="statut" defaultValue={sp.statut ?? ""}><option value="">Tous les statuts</option>{def.statuses.map((s) => <option key={s}>{s}</option>)}</Select><Button variant="outline">Filtrer</Button></div>
      </form>

      {rows.length === 0 ? (
        <EmptyState icon={ScrollText} title={all.length ? "Aucune entrée ne correspond" : "Aucune entrée pour le moment"} text={all.length ? "Modifiez les filtres." : "Enregistrez la première entrée de ce registre."} />
      ) : (
        <Card><div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-600">
              <tr><th className="px-4 py-3">Référence</th><th className="px-4 py-3">{def.dateLabel}</th><th className="px-4 py-3">{def.titleLabel}</th><th className="px-4 py-3">{def.partyLabel}</th>
                {firstField && <th className="px-4 py-3">{firstField.label}</th>}{def.amountLabel && <th className="px-4 py-3 text-right">{def.amountLabel}</th>}<th className="px-4 py-3">Statut</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-orange-text">{r.reference}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtDate(r.entry_date)}</td>
                  <td className="px-4 py-3 font-medium">{r.title}</td>
                  <td className="px-4 py-3 text-slate-600">{r.party ?? "—"}</td>
                  {firstField && <td className="px-4 py-3 text-slate-600">{r.data[firstField.key] ?? "—"}</td>}
                  {def.amountLabel && <td className="px-4 py-3 text-right whitespace-nowrap">{r.amount != null ? fmtFcfa(r.amount) : "—"}</td>}
                  <td className="px-4 py-3"><span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.status}</span></td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    {docs.map((d) => (
                      <a key={d.key} href={`/api/pdf/record/${r.id}?doc=${encodeURIComponent(d.key)}`} target="_blank" title={d.label} className="inline-grid size-9 place-items-center rounded text-orange-text hover:bg-slate-100"><FileText className="size-4" /></a>
                    ))}
                    {wa(r) && <a href={wa(r)!} target="_blank" rel="noreferrer" title="Prévenir par WhatsApp" className="inline-grid size-9 place-items-center rounded text-ok hover:bg-slate-100"><MessageCircle className="size-4" /></a>}
                    <Link href={`/registres/${kind}?edit=${r.id}`} title="Modifier" className="inline-grid size-9 place-items-center rounded hover:bg-slate-100"><Pencil className="size-4" /></Link>
                    {can(agent.role, "archive") && <RegistreDelete kind={kind} id={r.id} reference={r.reference} />}
                  </td>
                </tr>
              ))}
            </tbody>
            {def.amountLabel && <tfoot><tr className="bg-slate-50 font-semibold"><td className="px-4 py-3" colSpan={5}>Total ({rows.length} entrée(s))</td><td className="px-4 py-3 text-right">{fmtFcfa(total)}</td><td colSpan={2} /></tr></tfoot>}
          </table>
        </div></Card>
      )}
    </>
  );
}
