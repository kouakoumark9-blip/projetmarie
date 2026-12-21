import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Circle, Download, MessageSquare, Printer, QrCode } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { can } from "@/lib/permissions";
import { loadRefData } from "@/lib/queries";
import { isOverdue } from "@/lib/workflow";
import { PRIORITY, ROLE_LABEL } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OverdueBadge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { RequestActions, type AvailableActions } from "@/components/request-actions";
import { DocList } from "@/components/doc-list";
import { DocUpload } from "@/components/doc-upload";
import { CommentBox } from "@/components/comment-box";
import { AssignBar } from "@/components/assign-bar";
import { DocPreview } from "@/components/doc-preview";
import { cn, fmtDate, fmtDateTime, fullName, todayISO } from "@/lib/utils";

const TABS = [["infos", "Informations"], ["documents", "Documents"], ["commentaires", "Échanges"], ["suivi", "Historique"]] as const;

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const tab = (await searchParams).tab ?? "infos";
  const session = await getSession();
  const role = session.agent.role;
  const r = await db().get("requests", id);
  if (!r) notFound();
  const [citizen, ref, steps, docs, agents] = await Promise.all([
    db().get("citizens", r.citizen_id), loadRefData(),
    db().select("request_steps", { eq: { request_id: id }, order: { col: "created_at", asc: true } }),
    db().select("documents", { eq: { request_id: id }, order: { col: "created_at", asc: false } }),
    db().select("agents", { order: { col: "name", asc: true } }),
  ]);
  const assignee = agents.find((a) => a.id === r.assigned_to);
  const type = ref.typeById.get(r.type_id);
  await audit(session, "consultation", "demande", r.id, r.reference);
  const circuit = type?.circuit ?? [];
  const cur = circuit[r.current_step];
  const overdue = isOverdue(r, todayISO());

  const inCircuit = ["recu", "en_cours", "en_attente_validation"].includes(r.status);
  const noDoc = !type?.produces_document;
  const actions: AvailableActions = {
    decide: inCircuit && !!cur && (role === "admin" || role === cur.role),
    stepLabel: cur?.label,
    resume: r.status === "a_completer" && can(role, "editRequest"),
    generate: r.status === "valide" && !!type?.produces_document && can(role, "generateDocument"),
    deliver: (r.status === "pret_a_remettre" || (r.status === "valide" && noDoc)) && can(role, "deliver"),
    close: (["remis", "rejete"].includes(r.status) || (r.status === "valide" && noDoc)) && can(role, "close"),
    waitingFor: inCircuit ? cur?.label : undefined,
  };
  const stepRows = steps.filter((s) => s.kind === "step");
  const events = steps.filter((s) => s.kind === "event");
  const comments = steps.filter((s) => s.kind === "comment");

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/demandes" className="text-sm text-slate-500 hover:text-orange-text">← Demandes citoyennes</Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold"><span className="font-mono">{r.reference}</span><StatusBadge status={r.status} />{overdue && <OverdueBadge />}</h1>
          <p className="mt-1 text-slate-600">{type?.label} — {fullName(citizen)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/pdf/receipt/${r.id}`} target="_blank"><Button variant="outline"><Printer /> Reçu de dépôt</Button></a>
          <a href={`/api/pdf/receipt/${r.id}?download=1`}><Button variant="outline"><Download /> Télécharger</Button></a>
        </div>
      </div>

      {/* Circuit de validation */}
      <Card className="mb-4"><CardContent>
        <ol className="flex gap-2 overflow-x-auto pb-1">
          {circuit.map((s, i) => {
            const row = stepRows.find((x) => x.step_index === i);
            const done = row?.state === "done";
            const isCur = i === r.current_step && inCircuit;
            return (
              <li key={i} className={cn("min-w-44 flex-1 rounded-md border p-3 text-xs", done ? "border-green-200 bg-green-50" : isCur ? "border-brand bg-emerald-50" : "border-slate-200")}>
                <div className="flex items-center gap-1.5 font-semibold">
                  {done ? <Check className="size-4 text-ok" /> : <Circle className={cn("size-4", isCur ? "text-orange-text" : "text-slate-300")} />}
                  <span>{i + 1}. {s.label}</span>
                </div>
                <p className="mt-1 text-slate-500">{ROLE_LABEL[s.role]}</p>
                {row?.acted_at && <p className="mt-1 text-slate-600">{row.agent_name} · {fmtDate(row.acted_at)}</p>}
              </li>
            );
          })}
        </ol>
      </CardContent></Card>

      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Affecter</CardTitle></CardHeader><CardContent className="space-y-2">
          <p className="text-sm">Dossier chargé à : <b>{assignee ? assignee.name : "personne (non affecté)"}</b></p>
          <AssignBar requestId={r.id} meId={session.agent.id} assignedTo={r.assigned_to} canAssignOthers={["chef", "sg", "maire", "admin"].includes(role)} agents={agents.filter((a) => a.active !== false).map((a) => ({ id: a.id, name: a.name }))} />
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Traiter</CardTitle></CardHeader><CardContent><RequestActions id={r.id} a={actions} /></CardContent></Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
      <div className="min-w-0">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-300">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/demandes/${r.id}?tab=${k}`} className={cn("flex h-10 items-center whitespace-nowrap rounded-t-md px-4 text-sm font-semibold", tab === k ? "bg-marine text-slate-950" : "bg-slate-200 text-slate-950 hover:bg-slate-300")}>
            {l}{k === "documents" && ` (${docs.length})`}{k === "commentaires" && ` (${comments.length})`}
          </Link>
        ))}
      </div>
      <div className="mt-4">

      {tab === "infos" && (
        <div className="grid gap-4">
          <Card><CardHeader><CardTitle>Citoyen</CardTitle></CardHeader><CardContent><Dl rows={[
            ["Nom complet", fullName(citizen)], ["Contact", citizen?.phone || citizen?.email || "—"],
            ["Pièce d'identité", [citizen?.id_type, citizen?.id_number].filter(Boolean).join(" ") || "—"],
            ["Naissance", citizen?.birth_date ? `${fmtDate(citizen.birth_date)}${citizen.birth_place ? ` à ${citizen.birth_place}` : ""}` : "—"],
            ["Adresse", citizen?.address || "—"]]} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Demande</CardTitle></CardHeader><CardContent><Dl rows={[
            ["Démarche", type?.label ?? "—"], ["Service responsable", r.service_id ? ref.serviceById.get(r.service_id)?.name ?? "—" : "—"],
            ["Priorité", <PriorityBadge key="p" priority={r.priority} />], ["Déposée le", fmtDateTime(r.created_at)],
            ["Échéance", fmtDate(r.due_date)], ["Objet", r.subject || "—"], ["Description", r.description || "—"],
            ["Affecté à", assignee?.name ?? "—"], ["Remise le", r.delivered_at ? fmtDateTime(r.delivered_at) : "—"],
            ["Suivi public", <a key="t" className="inline-flex items-center gap-1 text-orange-text hover:underline" href={`/suivi/${r.tracking_code}`} target="_blank"><QrCode className="size-4" />Page de suivi</a>]]} /></CardContent></Card>
        </div>
      )}

      {tab === "documents" && (
        <Card><CardContent className="space-y-4">
          {docs.length ? <DocList canArchive={can(role, "archive")} docs={docs.map((d) => ({ id: d.id, name: d.name, kind: d.kind, mime: d.mime, size: d.size, reference: d.reference, created_at: d.created_at, delivered_at: d.delivered_at, archived: d.archived }))} />
            : <EmptyState icon={Download} title="Aucun document" text="Ajoutez les pièces du dossier ci-dessous." />}
          {can(role, "uploadDocument") && <DocUpload requestId={r.id} />}
        </CardContent></Card>
      )}

      {tab === "suivi" && (
        <Card><CardContent>
          <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6">
            {[...events].reverse().map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[31px] top-1 size-3 rounded-full border-2 border-white bg-brand" />
                <p className="text-sm font-medium">{e.comment}</p>
                <p className="text-xs text-slate-500">{e.agent_name} · {fmtDateTime(e.acted_at ?? e.created_at)}</p>
              </li>
            ))}
          </ol>
          <h4 className="mt-8 mb-2 text-sm font-semibold">Avis par étape</h4>
          <ul className="space-y-2">{stepRows.filter((s) => s.state === "done" || s.decision).map((s) => (
            <li key={s.id} className="rounded-md bg-slate-50 p-3 text-sm"><b>{s.step_label}</b> — {s.decision === "favorable" ? "Avis favorable" : s.decision === "defavorable" ? "Avis défavorable" : "Compléments demandés"}
              <span className="text-slate-500"> · {s.agent_name} · {fmtDateTime(s.acted_at)}</span>{s.comment && <p className="mt-1 text-slate-700">« {s.comment} »</p>}</li>))}</ul>
        </CardContent></Card>
      )}

      {tab === "commentaires" && (
        <Card><CardContent className="space-y-5">
          {comments.length === 0 ? <EmptyState icon={MessageSquare} title="Aucun commentaire" text="Les échanges internes sur ce dossier apparaîtront ici." /> :
            <ul className="space-y-3">{comments.map((c) => (<li key={c.id} className="rounded-md bg-slate-50 p-3"><p className="text-sm">{c.comment}</p><p className="mt-1 text-xs text-slate-500">{c.agent_name} · {fmtDateTime(c.created_at)}</p></li>))}</ul>}
          <CommentBox requestId={r.id} />
        </CardContent></Card>
      )}
      </div>
      </div>
      <div className="min-w-0 xl:sticky xl:top-20 xl:self-start"><DocPreview docs={docs.map((d) => ({ id: d.id, name: d.name, mime: d.mime }))} /></div>
      </div>
    </>
  );
}

function Dl({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="divide-y divide-slate-100 text-sm">{rows.map(([k, v]) => (
    <div key={k} className="grid grid-cols-3 gap-2 py-2"><dt className="text-slate-500">{k}</dt><dd className="col-span-2 font-medium">{v}</dd></div>))}</dl>;
}
void PRIORITY;
