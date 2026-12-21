"use client";
import * as React from "react";
import { Pencil, Plus, UserRound } from "lucide-react";
import { saveAgent } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { useRun } from "@/components/ui/feedback";
import { ROLES, ROLE_LABEL } from "@/lib/constants";
import type { Role } from "@/lib/db/types";

interface A { id: string; name: string; function_title: string; service_id: string | null; role: Role; active: boolean }

export function AgentsManager({ agents, services }: { agents: A[]; services: { id: string; name: string }[] }) {
  const [edit, setEdit] = React.useState<Partial<A> | null>(null);
  const { run, pending } = useRun();
  const svcName = (id: string | null) => services.find((s) => s.id === id)?.name ?? "—";
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button size="lg" onClick={() => setEdit({ role: "agent", active: true })}><Plus /> Ajouter un agent</Button></div>
      {edit && (
        <Card><CardHeader><CardTitle>{edit.id ? "Modifier l'agent" : "Nouvel agent"}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom complet *"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Fonction *"><Input value={edit.function_title ?? ""} onChange={(e) => setEdit({ ...edit, function_title: e.target.value })} /></Field>
            <Field label="Service"><Select value={edit.service_id ?? ""} onChange={(e) => setEdit({ ...edit, service_id: e.target.value || null })}><option value="">—</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="Rôle *"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={edit.active ?? true} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Profil actif (sélectionnable)</label>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
              <Button disabled={pending} onClick={() => run(() => saveAgent({ id: edit.id, name: edit.name ?? "", function_title: edit.function_title ?? "", service_id: edit.service_id ?? undefined, role: edit.role ?? "agent", active: edit.active ?? true }), "Agent enregistré", () => setEdit(null))}>Enregistrer</Button>
            </div>
          </CardContent></Card>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {agents.map((a) => (
          <Card key={a.id} className={`flex items-center gap-3 p-4 ${a.active ? "" : "opacity-60"}`}>
            <span className="grid size-11 place-items-center rounded-full bg-orange-50 text-orange-text"><UserRound /></span>
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{a.name}</p><p className="truncate text-sm text-slate-500">{a.function_title} · {svcName(a.service_id)}</p></div>
            <Badge className="bg-violet-100 text-violet-800">{ROLE_LABEL[a.role]}</Badge>
            {!a.active && <Badge className="bg-slate-200 text-slate-600">Désactivé</Badge>}
            <Button size="icon" variant="ghost" onClick={() => setEdit(a)} aria-label="Modifier"><Pencil /></Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
