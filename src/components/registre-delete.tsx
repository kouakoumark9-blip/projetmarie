"use client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteEntry } from "@/app/actions/registres";
import { Button } from "@/components/ui/button";
import { useRun } from "@/components/ui/feedback";

export function RegistreDelete({ kind, id, reference }: { kind: string; id: string; reference: string }) {
  const { run, pending } = useRun();
  const router = useRouter();
  return (
    <Button size="sm" variant="ghost" disabled={pending} title="Supprimer"
      onClick={() => { if (confirm(`Supprimer l'entrée ${reference} ?`)) run(() => deleteEntry(kind, id), "Entrée supprimée", () => router.refresh()); }}><Trash2 /></Button>
  );
}
