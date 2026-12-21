"use client";
import * as React from "react";
import { HandHelping, UserPlus, UserX } from "lucide-react";
import { assignRequest } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useRun } from "@/components/ui/feedback";

/** Barre « Affecter » : prendre en charge ou affecter à un utilisateur. */
export function AssignBar({ requestId, meId, assignedTo, canAssignOthers, agents }: {
  requestId: string; meId: string; assignedTo: string | null; canAssignOthers: boolean; agents: { id: string; name: string }[];
}) {
  const [who, setWho] = React.useState("");
  const { run, pending } = useRun();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {assignedTo !== meId && (
        <Button size="sm" disabled={pending} onClick={() => run(() => assignRequest(requestId, meId), "Dossier pris en charge")}><HandHelping /> Prendre en charge</Button>
      )}
      {canAssignOthers && (
        <>
          <Select value={who} onChange={(e) => setWho(e.target.value)} className="h-9 w-52" aria-label="Affecter à">
            <option value="">Affecter à un utilisateur…</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
          <Button size="sm" variant="outline" disabled={pending || !who} onClick={() => run(() => assignRequest(requestId, who), "Dossier affecté", () => setWho(""))}><UserPlus /> Affecter</Button>
        </>
      )}
      {assignedTo && (assignedTo === meId || canAssignOthers) && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => assignRequest(requestId, null), "Affectation retirée")}><UserX /> Retirer</Button>
      )}
    </div>
  );
}
