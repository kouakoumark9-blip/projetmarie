"use client";
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { submitAvisPaiement, submitDemarche, submitRendezVous, submitSignalement } from "@/app/actions/portail";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { RENDEZ_VOUS, SIGNALEMENTS, TAXES } from "@/lib/portail";

type Res = { ok: true; data?: { reference: string; tracking_code?: string } } | { ok: false; error: string };

/** Formulaire public : champ piège caché, état d'envoi, écran de confirmation avec la référence. */
function PublicForm({ onSend, children, again }: { onSend: (f: FormData) => Promise<Res>; children: React.ReactNode; again: string }) {
  const [state, setState] = React.useState<{ pending: boolean; error?: string; done?: { reference: string; tracking_code?: string } }>({ pending: false });
  if (state.done) {
    return (
      <div className="rounded-md border border-green-300 bg-green-50 p-6 text-center">
        <CheckCircle2 className="mx-auto size-12 text-ok" />
        <h2 className="mt-2 text-lg font-bold">Votre demande est enregistrée</h2>
        <p className="mt-3 text-sm text-slate-600">Conservez votre numéro de référence :</p>
        <p className="mt-1 font-mono text-2xl font-bold text-orange-text">{state.done.reference}</p>
        {state.done.tracking_code && (
          <p className="mt-4 text-sm">Code de suivi : <b className="font-mono">{state.done.tracking_code}</b><br />
            <Link className="text-orange-text underline" href={`/suivi/${state.done.tracking_code}`}>Suivre l&apos;avancement de ma démarche</Link></p>
        )}
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/citoyen"><Button variant="outline">Retour à l&apos;accueil</Button></Link>
          <Button onClick={() => setState({ pending: false })}>{again}</Button>
        </div>
      </div>
    );
  }
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      setState({ pending: true });
      const r = await onSend(new FormData(e.currentTarget));
      setState(r.ok ? { pending: false, done: r.data } : { pending: false, error: r.error });
    }}>
      {/* champ piège : invisible pour les personnes, rempli par les robots */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute left-[-9999px] h-0 w-0 opacity-0" />
      {children}
      {state.error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-700 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2"><Button size="lg" disabled={state.pending} className="w-full sm:w-auto">{state.pending ? <Loader2 className="animate-spin" /> : <Send />} Envoyer</Button></div>
    </form>
  );
}
const g = (f: FormData, k: string) => String(f.get(k) ?? "");
const Identity = ({ phoneRequired = true }: { phoneRequired?: boolean }) => (<>
  <Field label="Nom et prénoms *"><Input name="name" required minLength={2} autoComplete="name" /></Field>
  <Field label={`Téléphone${phoneRequired ? " *" : ""}`}><Input name="phone" type="tel" inputMode="tel" required={phoneRequired} placeholder="07 00 00 00 00" autoComplete="tel" /></Field>
</>);

export function DemarcheForm({ types }: { types: { id: string; label: string }[] }) {
  return (
    <PublicForm again="Faire une autre démarche" onSend={(f) => {
      const [last, ...first] = g(f, "name").trim().split(/\s+/);
      return submitDemarche({ last_name: last, first_names: first.join(" ") || last, phone: g(f, "phone"), email: g(f, "email"), birth_date: g(f, "birth_date"), birth_place: g(f, "birth_place"), address: g(f, "address"), type_id: g(f, "type_id"), subject: g(f, "subject"), description: g(f, "description"), website: g(f, "website") }) as Promise<Res>;
    }}>
      <Field label="Démarche souhaitée *" className="sm:col-span-2"><Select name="type_id" required defaultValue=""><option value="">— Choisir —</option>{types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></Field>
      <Field label="Nom (en premier) et prénoms *" hint="Écrivez d'abord le NOM, puis les prénoms."><Input name="name" required minLength={2} autoComplete="name" /></Field>
      <Field label="Téléphone *"><Input name="phone" type="tel" inputMode="tel" required placeholder="07 00 00 00 00" autoComplete="tel" /></Field>
      <Field label="E-mail"><Input name="email" type="email" /></Field>
      <Field label="Date de naissance"><Input name="birth_date" type="date" /></Field>
      <Field label="Lieu de naissance"><Input name="birth_place" /></Field>
      <Field label="Adresse / quartier"><Input name="address" /></Field>
      <Field label="Objet" className="sm:col-span-2"><Input name="subject" placeholder="Précision sur votre demande (facultatif)" /></Field>
      <Field label="Informations complémentaires" className="sm:col-span-2" hint="Les pièces originales seront à présenter au guichet de la mairie."><Textarea name="description" /></Field>
    </PublicForm>
  );
}

export function SignalForm() {
  return (
    <PublicForm again="Faire un autre signalement" onSend={(f) => submitSignalement({ type: g(f, "type"), lieu: g(f, "lieu"), description: g(f, "description"), name: g(f, "name"), phone: g(f, "phone"), website: g(f, "website") }) as Promise<Res>}>
      <Field label="Nature du problème *"><Select name="type" required defaultValue=""><option value="">— Choisir —</option>{SIGNALEMENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
      <Field label="Lieu / quartier *"><Input name="lieu" required minLength={3} placeholder="Rue, quartier, repère connu" /></Field>
      <Field label="Description" className="sm:col-span-2"><Textarea name="description" /></Field>
      <Field label="Votre nom (facultatif)"><Input name="name" autoComplete="name" /></Field>
      <Field label="Téléphone (facultatif)" hint="Pour vous recontacter si besoin."><Input name="phone" type="tel" inputMode="tel" /></Field>
    </PublicForm>
  );
}

export function RdvForm() {
  return (
    <PublicForm again="Prendre un autre rendez-vous" onSend={(f) => submitRendezVous({ type: g(f, "type"), date: g(f, "date"), heure: g(f, "heure"), objet: g(f, "objet"), name: g(f, "name"), phone: g(f, "phone"), website: g(f, "website") }) as Promise<Res>}>
      <Field label="Type de rendez-vous *" className="sm:col-span-2"><Select name="type" required defaultValue=""><option value="">— Choisir —</option>{RENDEZ_VOUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
      <Field label="Date souhaitée *"><Input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></Field>
      <Field label="Heure souhaitée"><Input name="heure" type="time" /></Field>
      <Field label="Objet *" className="sm:col-span-2"><Input name="objet" required minLength={3} /></Field>
      <Identity />
    </PublicForm>
  );
}

export function PaiementForm() {
  return (
    <PublicForm again="Établir un autre avis" onSend={(f) => submitAvisPaiement({ taxe: g(f, "taxe"), detail: g(f, "detail"), montant: g(f, "montant"), name: g(f, "name"), phone: g(f, "phone"), website: g(f, "website") }) as Promise<Res>}>
      <Field label="Taxe à payer *" className="sm:col-span-2"><Select name="taxe" required defaultValue=""><option value="">— Choisir —</option>{TAXES.map((t) => <option key={t.kind} value={t.kind}>{t.label}</option>)}</Select></Field>
      <Field label="Précision" hint="Marché, emplacement, immatriculation, panneau…"><Input name="detail" /></Field>
      <Field label="Montant connu (FCFA)"><Input name="montant" inputMode="decimal" /></Field>
      <Identity />
    </PublicForm>
  );
}
