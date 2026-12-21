"use client";
import * as React from "react";
import { CheckCircle2, FileCheck2, HandCoins, Lock, MessageSquareWarning, PlayCircle, XCircle } from "lucide-react";
import { closeRequest, generateOfficialDocument, markDelivered, resumeRequest, stepDecision } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { ConfirmButton, useRun } from "@/components/ui/feedback";

export interface AvailableActions {
  decide: boolean;
  stepLabel?: string;
  resume: boolean;
  generate: boolean;
  deliver: boolean;
  close: boolean;
  waitingFor?: string; // ex. « Visa du chef de service » (info quand ce n'est pas le tour du profil)
}

/** Actions du circuit : seules celles autorisées pour le profil actif sont affichées. */
export function RequestActions({ id, a }: { id: string; a: AvailableActions }) {
  const [comment, setComment] = React.useState("");
  const { run, pending } = useRun();
  const nothing = !a.decide && !a.resume && !a.generate && !a.deliver && !a.close;

  if (nothing) {
    return <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">{a.waitingFor ? <>En attente de l&apos;étape « <b>{a.waitingFor}</b> ». Changez de profil actif pour la traiter.</> : "Aucune action disponible pour votre profil sur ce dossier."}</p>;
  }
  return (
    <div className="space-y-4">
      {a.decide && (
        <div className="space-y-3 rounded-md border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-sm font-semibold text-slate-800">Étape à traiter : {a.stepLabel}</p>
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Commentaire (obligatoire pour un avis défavorable ou une demande de compléments)" />
          <div className="flex flex-wrap gap-2">
            <Button variant="success" disabled={pending} onClick={() => run(() => stepDecision({ request_id: id, decision: "favorable", comment }), "Avis favorable enregistré", () => setComment(""))}><CheckCircle2 /> Avis favorable</Button>
            <Button variant="warn" disabled={pending} onClick={() => run(() => stepDecision({ request_id: id, decision: "complements", comment }), "Compléments demandés", () => setComment(""))}><MessageSquareWarning /> Demander des compléments</Button>
            <ConfirmButton variant="danger" pending={pending} title="Rejeter la demande ?" message="L'avis défavorable met fin au circuit : le dossier sera marqué « Rejeté »." confirmLabel="Rejeter"
              onConfirm={() => run(() => stepDecision({ request_id: id, decision: "defavorable", comment }), "Dossier rejeté", () => setComment(""))}><XCircle /> Avis défavorable</ConfirmButton>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {a.resume && <Button disabled={pending} onClick={() => run(() => resumeRequest(id), "Circuit repris")}><PlayCircle /> Compléments reçus — reprendre</Button>}
        {a.generate && <Button variant="success" size="lg" disabled={pending} onClick={() => run(() => generateOfficialDocument(id), "Document généré — prêt à remettre")}><FileCheck2 /> Générer le document officiel</Button>}
        {a.deliver && <ConfirmButton variant="success" size="lg" pending={pending} title="Marquer comme remis ?" message="La date et l'heure de remise au citoyen seront enregistrées avec votre profil. Cette action est tracée dans le journal d'audit." confirmLabel="Confirmer la remise"
          onConfirm={() => run(() => markDelivered(id), "Dossier marqué comme remis")}><HandCoins /> Marquer comme remis</ConfirmButton>}
        {a.close && <ConfirmButton variant="outline" pending={pending} title="Clôturer le dossier ?" message="Un dossier clôturé n'est plus modifiable. L'action est tracée dans le journal d'audit." confirmLabel="Clôturer"
          onConfirm={() => run(() => closeRequest(id), "Dossier clôturé")}><Lock /> Clôturer</ConfirmButton>}
      </div>
    </div>
  );
}
