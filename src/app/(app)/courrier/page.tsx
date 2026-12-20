import Link from "next/link";
import { Mail } from "lucide-react";
import { getSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { listMails, loadRefData } from "@/lib/queries";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { MailStatusBadge, PriorityBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/empty";
import { MailActions, NewMailForm } from "@/components/mail-forms";
import { cn, fmtDate } from "@/lib/utils";

export default async function CourrierPage({ searchParams }: { searchParams: Promise<{ sens?: string }> }) {
  const sens = (await searchParams).sens === "sortant" ? "sortant" : "entrant";
  const { agent } = await getSession();
  const [mails, ref, docs] = await Promise.all([listMails(), loadRefData(), db().select("documents")]);
  const list = mails.filter((m) => m.direction === sens);
  const services = ref.services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name }));
  const agents = ref.agents.filter((a) => a.active).map((a) => ({ id: a.id, name: a.name }));
  const incoming = mails.filter((m) => m.direction === "entrant").map((m) => ({ id: m.id, label: `${m.reference} — ${m.subject}` }));
  const nDocs = (id: string) => docs.filter((d) => d.mail_id === id).length;
  const counts = { entrant: mails.filter((m) => m.direction === "entrant").length, sortant: mails.filter((m) => m.direction === "sortant").length };

  return (
    <>
      <PageHeader title="Courrier" subtitle="Registre des courriers entrants et sortants">
        {can(agent.role, "createMail") && <NewMailForm key={sens} direction={sens} services={services} agents={agents} incoming={incoming} />}
      </PageHeader>
      <div className="mb-4 flex w-fit gap-1 rounded-xl bg-white p-1 shadow-sm">
        {(["entrant", "sortant"] as const).map((s) => (
          <Link key={s} href={`/courrier?sens=${s}`} className={cn("flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-medium", sens === s ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-100")}>
            {s === "entrant" ? "Entrants" : "Sortants"}<span className={cn("rounded-full px-2 text-xs", sens === s ? "bg-white/20" : "bg-slate-100")}>{counts[s]}</span>
          </Link>
        ))}
      </div>
      {list.length === 0 ? <EmptyState icon={Mail} title={`Aucun courrier ${sens}`} text="Les courriers enregistrés apparaîtront ici avec leur statut et leurs pièces numérisées." /> : (
        <div className="space-y-3">
          {list.map((m) => (
            <Card key={m.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-bold text-brand">{m.reference}</span><MailStatusBadge status={m.status} /><PriorityBadge priority={m.priority} /></p>
                  <p className="mt-1 font-semibold">{m.subject}</p>
                  <p className="text-sm text-slate-600">{sens === "entrant" ? "De" : "À"} : {m.correspondent} · {sens === "entrant" ? "reçu" : "daté"} le {fmtDate(m.mail_date)}{m.sent_date ? ` · envoyé le ${fmtDate(m.sent_date)}` : ""}</p>
                  <p className="text-xs text-slate-500">Service : {m.service?.name ?? "non affecté"} · Agent : {m.assignee?.name ?? "—"} · {nDocs(m.id)} pièce(s) jointe(s)
                    {m.linked_mail_id && <> · en réponse à {mails.find((x) => x.id === m.linked_mail_id)?.reference}</>}</p>
                  {m.response && <p className="mt-2 rounded-lg bg-green-50 p-2 text-sm text-green-900">Réponse : {m.response}</p>}
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <MailActions id={m.id} status={m.status} direction={m.direction} services={services} agents={agents}
                  canAssign={can(agent.role, "assignMail")} canTreat={can(agent.role, "treatMail")} canUpload={can(agent.role, "uploadDocument")} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
