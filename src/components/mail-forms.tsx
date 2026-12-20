"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { FileDown, Loader2, Plus, Send, UserCheck } from "lucide-react";
import { assignMail, createMail, updateMail } from "@/app/actions/mails";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useRun, useToast } from "@/components/ui/feedback";
import { FilePicker, uploadFiles } from "@/components/uploader";
import { DocUpload } from "@/components/doc-upload";
import { PRIORITY } from "@/lib/constants";
import type { Priority } from "@/lib/db/types";

type Opt = { id: string; name: string };

export function NewMailForm({ direction, services, agents, incoming }: { direction: "entrant" | "sortant"; services: Opt[]; agents: Opt[]; incoming: { id: string; label: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [busy, setBusy] = React.useState(false);
  const router = useRouter();
  const toast = useToast();
  const entrant = direction === "entrant";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    setBusy(true);
    const res = await createMail({
      direction, mail_date: g("mail_date"), correspondent: g("correspondent"), subject: g("subject"), service_id: g("service_id"),
      priority: g("priority") as Priority, assigned_to: g("assigned_to"), linked_mail_id: g("linked_mail_id"), sent_date: g("sent_date"), notes: g("notes"),
    });
    if (!res.ok || !res.data) { toast("err", res.ok ? "Erreur" : res.error); setBusy(false); return; }
    const err = await uploadFiles(files, { mail_id: res.data.id, doc_type: "courrier" });
    toast(err ? "err" : "ok", err ? `Courrier créé, pièce non envoyée — ${err}` : `Courrier ${res.data.reference} enregistré`);
    setBusy(false); setOpen(false); setFiles([]); router.refresh();
  }

  if (!open) return <Button size="lg" onClick={() => setOpen(true)}><Plus /> {entrant ? "Enregistrer un courrier entrant" : "Nouveau courrier sortant"}</Button>;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Card className="mb-4 w-full">
      <CardHeader><CardTitle>{entrant ? "Courrier entrant" : "Courrier sortant"}</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label={entrant ? "Date de réception *" : "Date du courrier *"}><Input type="date" name="mail_date" defaultValue={today} required /></Field>
          <Field label={entrant ? "Expéditeur *" : "Destinataire *"}><Input name="correspondent" required /></Field>
          <Field label="Objet *" className="sm:col-span-2"><Input name="subject" required /></Field>
          <Field label="Service destinataire"><Select name="service_id" defaultValue=""><option value="">— Non affecté —</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Affecter à (agent)"><Select name="assigned_to" defaultValue=""><option value="">—</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Priorité"><Select name="priority" defaultValue="normale">{(Object.keys(PRIORITY) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}</Select></Field>
          {!entrant && <>
            <Field label="Date d'envoi"><Input type="date" name="sent_date" /></Field>
            <Field label="En réponse au courrier entrant" className="sm:col-span-2"><Select name="linked_mail_id" defaultValue=""><option value="">— Aucun —</option>{incoming.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></Field>
          </>}
          <Field label="Notes" className="sm:col-span-2"><Textarea name="notes" className="min-h-16" /></Field>
          <div className="sm:col-span-2"><p className="mb-2 text-sm font-medium text-slate-700">Pièces numérisées</p><FilePicker files={files} onChange={setFiles} /></div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button disabled={busy}>{busy && <Loader2 className="animate-spin" />} Enregistrer</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/** Actions d'une ligne de courrier : affectation, traitement/réponse, pièces, bordereau PDF. */
export function MailActions({ id, status, direction, services, agents, canAssign, canTreat, canUpload }: {
  id: string; status: string; direction: "entrant" | "sortant"; services: Opt[]; agents: Opt[]; canAssign: boolean; canTreat: boolean; canUpload: boolean;
}) {
  const [panel, setPanel] = React.useState<null | "assign" | "treat" | "files">(null);
  const [svc, setSvc] = React.useState("");
  const [ag, setAg] = React.useState("");
  const [resp, setResp] = React.useState("");
  const { run, pending } = useRun();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {canAssign && direction === "entrant" && <Button size="sm" variant="outline" onClick={() => setPanel(panel === "assign" ? null : "assign")}><UserCheck /> Affecter</Button>}
        {canTreat && <Button size="sm" variant="outline" onClick={() => setPanel(panel === "treat" ? null : "treat")}><Send /> Traiter / répondre</Button>}
        {canUpload && <Button size="sm" variant="outline" onClick={() => setPanel(panel === "files" ? null : "files")}>Pièces</Button>}
        <a href={`/api/pdf/transmittal/${id}`} target="_blank"><Button size="sm" variant="outline"><FileDown /> Bordereau PDF</Button></a>
      </div>
      {panel === "assign" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <Select value={svc} onChange={(e) => setSvc(e.target.value)}><option value="">Service…</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Select value={ag} onChange={(e) => setAg(e.target.value)}><option value="">Agent (facultatif)</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <Button disabled={pending || !svc} onClick={() => run(() => assignMail(id, svc, ag), "Courrier affecté", () => setPanel(null))}>Valider l&apos;affectation</Button>
        </div>
      )}
      {panel === "treat" && (
        <div className="space-y-2">
          <Textarea value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Réponse apportée (obligatoire pour « Répondu »)" className="min-h-16" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => updateMail(id, { status: "en_traitement", response: resp }), "Statut mis à jour")}>En traitement</Button>
            <Button size="sm" variant="success" disabled={pending} onClick={() => run(() => updateMail(id, { status: "repondu", response: resp }), "Réponse enregistrée")}>Répondu</Button>
            {direction === "sortant" && <Button size="sm" disabled={pending} onClick={() => run(() => updateMail(id, { status: "envoye" }), "Marqué comme envoyé")}>Envoyé</Button>}
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => updateMail(id, { status: "archive" }), "Courrier archivé")}>Archiver</Button>
          </div>
        </div>
      )}
      {panel === "files" && <DocUpload mailId={id} />}
      <span className="hidden">{status}</span>
    </div>
  );
}
