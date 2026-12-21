"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveEntry } from "@/app/actions/registres";
import type { RegistreDef } from "@/lib/registres";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useRun } from "@/components/ui/feedback";

export interface EntryValues { id: string | null; entry_date: string; title: string; party: string; amount: string; status: string; notes: string; data: Record<string, string> }

export function RegistreForm({ def, initial }: { def: RegistreDef; initial: EntryValues }) {
  const [v, setV] = React.useState(initial);
  const router = useRouter();
  const { run, pending } = useRun();
  const set = (k: keyof EntryValues, val: string) => setV((p) => ({ ...p, [k]: val }));
  const setData = (k: string, val: string) => setV((p) => ({ ...p, data: { ...p.data, [k]: val } }));
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      run(() => saveEntry(def.kind, v.id, { entry_date: v.entry_date, title: v.title, party: v.party, amount: v.amount, status: v.status, notes: v.notes, data: v.data }),
        v.id ? "Entrée modifiée" : "Entrée enregistrée", () => { router.push(`/registres/${def.kind}`); router.refresh(); });
    }}>
      <Field label={`${def.dateLabel} *`}><Input type="date" required value={v.entry_date} onChange={(e) => set("entry_date", e.target.value)} /></Field>
      <Field label="Statut *"><Select value={v.status} onChange={(e) => set("status", e.target.value)}>{def.statuses.map((s) => <option key={s}>{s}</option>)}</Select></Field>
      <Field label={`${def.titleLabel} *`} className="sm:col-span-2"><Input required value={v.title} onChange={(e) => set("title", e.target.value)} /></Field>
      <Field label={def.partyLabel}><Input value={v.party} onChange={(e) => set("party", e.target.value)} /></Field>
      {def.amountLabel && <Field label={def.amountLabel}><Input inputMode="decimal" value={v.amount} onChange={(e) => set("amount", e.target.value)} /></Field>}
      {def.fields.map((f) => (
        <Field key={f.key} label={f.label + (f.required ? " *" : "")}>
          {f.type === "select" ? (
            <Select required={f.required} value={v.data[f.key] ?? ""} onChange={(e) => setData(f.key, e.target.value)}><option value="">— Choisir —</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</Select>
          ) : f.type === "textarea" ? <Textarea value={v.data[f.key] ?? ""} onChange={(e) => setData(f.key, e.target.value)} />
            : <Input type={f.type === "number" ? "number" : f.type} required={f.required} value={v.data[f.key] ?? ""} onChange={(e) => setData(f.key, e.target.value)} />}
        </Field>
      ))}
      <Field label="Observations" className="sm:col-span-2"><Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button disabled={pending}><Save /> Enregistrer</Button>
        <Button type="button" variant="outline" onClick={() => router.push(`/registres/${def.kind}`)}>Annuler</Button>
      </div>
    </form>
  );
}
