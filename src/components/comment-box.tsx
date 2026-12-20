"use client";
import * as React from "react";
import { Send } from "lucide-react";
import { addComment } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { useRun } from "@/components/ui/feedback";

export function CommentBox({ requestId }: { requestId: string }) {
  const [t, setT] = React.useState("");
  const { run, pending } = useRun();
  return (
    <div className="space-y-2">
      <Textarea value={t} onChange={(e) => setT(e.target.value)} placeholder="Ajouter un commentaire interne…" />
      <Button disabled={pending || !t.trim()} onClick={() => run(() => addComment(requestId, t), "Commentaire ajouté", () => setT(""))}><Send /> Publier</Button>
    </div>
  );
}
