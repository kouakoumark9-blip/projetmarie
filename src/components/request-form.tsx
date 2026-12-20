"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { createRequest } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/feedback";
import { FilePicker, uploadFiles } from "@/components/uploader";
import { ID_TYPES, PRIORITY } from "@/lib/constants";
import type { Priority } from "@/lib/db/types";

interface Props {
  types: { id: string; label: string; service_id: string | null; delay_days: number }[];
  services: { id: string; name: string }[];
}

export function RequestForm({ types, services }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [typeId, setTypeId] = React.useState("");
  const [serviceId, setServiceId] = React.useState("");
  const [due, setDue] = React.useState("");

  const onType = (id: string) => {
    setTypeId(id);
    const t = types.find((x) => x.id === id);
    if (t?.service_id) setServiceId(t.service_id);
    if (t) setDue(new Date(Date.now() + t.delay_days * 86400_000).toISOString().slice(0, 10));
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    setBusy(true);
    const res = await createRequest({
      last_name: g("last_name"), first_names: g("first_names"), phone: g("phone"), email: g("email"),
      id_type: g("id_type"), id_number: g("id_number"), birth_date: g("birth_date"), birth_place: g("birth_place"),
      address: g("address"), type_id: typeId, service_id: serviceId, priority: g("priority") as Priority,
      due_date: due, subject: g("subject"), description: g("description"),
    });
    if (!res.ok || !res.data) { toast("err", res.ok ? "Erreur" : res.error); setBusy(false); return; }
    const err = await uploadFiles(files, { request_id: res.data.id, doc_type: "piece" });
    if (err) toast("err", `Demande créée, mais pièce non envoyée — ${err}`);
    else toast("ok", `Demande ${res.data.reference} enregistrée`);
    router.push(`/demandes/${res.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Citoyen</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom *"><Input name="last_name" required autoComplete="off" /></Field>
          <Field label="Prénoms *"><Input name="first_names" required autoComplete="off" /></Field>
          <Field label="Contact (téléphone)"><Input name="phone" type="tel" inputMode="tel" placeholder="07 00 00 00 00" /></Field>
          <Field label="E-mail"><Input name="email" type="email" /></Field>
          <Field label="Pièce d'identité"><Select name="id_type" defaultValue="CNI">{ID_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
          <Field label="N° de la pièce"><Input name="id_number" /></Field>
          <Field label="Date de naissance"><Input name="birth_date" type="date" /></Field>
          <Field label="Lieu de naissance"><Input name="birth_place" /></Field>
          <Field label="Adresse / quartier" className="sm:col-span-2"><Input name="address" placeholder="Quartier, rue, village…" /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Démarche</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Type de démarche *"><Select required value={typeId} onChange={(e) => onType(e.target.value)}><option value="">— Choisir —</option>{types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
          <Field label="Service responsable *"><Select required value={serviceId} onChange={(e) => setServiceId(e.target.value)}><option value="">— Choisir —</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Priorité"><Select name="priority" defaultValue="normale">{(Object.keys(PRIORITY) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}</Select></Field>
          <Field label="Échéance" hint="Proposée selon le délai du type de démarche."><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <Field label="Objet" className="sm:col-span-2"><Input name="subject" placeholder="Précision sur la demande (facultatif)" /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea name="description" /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Pièces jointes</CardTitle></CardHeader>
        <CardContent><FilePicker files={files} onChange={setFiles} />
          <p className="mt-2 text-xs text-slate-500">PDF, JPEG, PNG ou WebP — 4 Mo maximum par fichier (les photos sont réduites automatiquement).</p></CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="lg" onClick={() => router.back()}>Annuler</Button>
        <Button size="lg" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Enregistrer la demande</Button>
      </div>
    </form>
  );
}
