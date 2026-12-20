"use client";
import * as React from "react";
import { Database, Download, FileSpreadsheet, FlaskConical, ImageUp, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { loadDemoData, saveGeneral, savePin, saveRequestType, saveService, saveTemplate } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmButton, useRun, useToast } from "@/components/ui/feedback";
import { ROLES } from "@/lib/constants";
import type { CircuitStep, Role } from "@/lib/db/types";
import type { AppSettings } from "@/lib/settings";
import { useRouter } from "next/navigation";

type Pub = Omit<AppSettings, "pin_hash">;

export function GeneralPanel({ s }: { s: Pub }) {
  const [v, setV] = React.useState({ app_name: s.app_name, commune_name: s.commune_name, commune_header: s.commune_header, mayor_name: s.mayor_name, address: s.address, phone: s.phone, ref_prefix: s.ref_prefix, public_base_url: s.public_base_url });
  const { run, pending } = useRun();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Card><CardHeader><CardTitle>Identité de l&apos;application et de la commune</CardTitle></CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom affiché"><Input value={v.app_name} onChange={set("app_name")} /></Field>
        <Field label="Nom de la commune"><Input value={v.commune_name} onChange={set("commune_name")} /></Field>
        <Field label="En-tête des documents officiels" hint="Une ligne par ligne d'en-tête." className="sm:col-span-2"><Textarea value={v.commune_header} onChange={set("commune_header")} /></Field>
        <Field label="Nom du Maire (sous la signature)"><Input value={v.mayor_name} onChange={set("mayor_name")} /></Field>
        <Field label="Préfixe des références" hint="Ex. NZA → NZA-DC-2026-001"><Input value={v.ref_prefix} onChange={set("ref_prefix")} /></Field>
        <Field label="Adresse de la mairie"><Input value={v.address} onChange={set("address")} /></Field>
        <Field label="Téléphone"><Input value={v.phone} onChange={set("phone")} /></Field>
        <Field label="URL publique de l'application" hint="Utilisée dans les QR codes (suivi et vérification). Laissez vide pour la détecter automatiquement." className="sm:col-span-2"><Input value={v.public_base_url} onChange={set("public_base_url")} placeholder="https://nzahia.vercel.app" /></Field>
        <div className="sm:col-span-2"><Button disabled={pending} onClick={() => run(() => saveGeneral(v), "Paramètres enregistrés")}>Enregistrer</Button></div>
      </CardContent></Card>
  );
}

/** Aperçu d'image servie par l'API (non optimisable par next/image : route protégée). */
function PreviewImg({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="max-h-24 object-contain" />;
}

export function BrandingPanel({ logoUrl, signatureUrl }: { logoUrl: string | null; signatureUrl: string | null }) {
  const toast = useToast();
  const router = useRouter();
  async function up(kind: "logo" | "signature", file?: File) {
    if (!file) return;
    const body = new FormData(); body.set("kind", kind); body.set("file", file);
    const r = await fetch("/api/branding", { method: "POST", body });
    if (r.ok) { toast("ok", kind === "logo" ? "Logo mis à jour" : "Signature mise à jour"); router.refresh(); } else toast("err", (await r.json()).error ?? "Échec");
  }
  return (
    <Card><CardHeader><CardTitle>Logo et signature</CardTitle></CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-2">
        {([["logo", "Logo de la commune", logoUrl], ["signature", "Signature du Maire (PNG fond transparent conseillé)", signatureUrl]] as const).map(([k, l, src]) => (
          <div key={k} className="space-y-2">
            <p className="text-sm font-medium">{l}</p>
            <div className="grid h-28 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
              {src ? <PreviewImg src={src} alt={l} /> : <span className="text-sm text-slate-400">Aucun fichier</span>}
            </div>
            <label className="inline-flex"><input type="file" accept="image/png,image/jpeg" hidden onChange={(e) => up(k, e.target.files?.[0])} />
              <span className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50"><ImageUp className="size-4" /> Téléverser (PNG/JPEG, 1 Mo max)</span></label>
          </div>
        ))}
      </CardContent></Card>
  );
}

export function SecurityPanel({ s }: { s: Pub }) {
  const [enabled, setEnabled] = React.useState(s.pin_enabled);
  const [pin, setPin] = React.useState("");
  const [minutes, setMinutes] = React.useState(s.pin_minutes);
  const { run, pending } = useRun();
  return (
    <Card><CardHeader><CardTitle>Verrouillage par code PIN</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Verrouiller l&apos;application par code PIN (désactivé par défaut)</label>
        {enabled && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code PIN (4 à 6 chiffres)" hint={s.pin_enabled ? "Laissez vide pour conserver le code actuel." : undefined}><Input type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Verrouillage après inactivité (minutes)"><Input type="number" min={1} max={120} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></Field>
          </div>
        )}
        <Button disabled={pending} onClick={() => run(() => savePin({ enabled, pin: pin || undefined, minutes }), "Sécurité mise à jour", () => setPin(""))}>Enregistrer</Button>
        <p className="text-xs text-slate-500">Le PIN protège l&apos;accès à l&apos;interface et aux API sur cet usage sans compte. Il ne remplace pas une authentification individuelle (prévue dans l&apos;architecture : champ <code>agents.user_id</code>).</p>
      </CardContent></Card>
  );
}

export function ServicesPanel({ services }: { services: { id: string; code: string; name: string; active: boolean }[] }) {
  const [draft, setDraft] = React.useState({ code: "", name: "" });
  const { run, pending } = useRun();
  return (
    <Card><CardHeader><CardTitle>Services</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <ul className="divide-y divide-slate-100">{services.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-2 text-sm"><span className="w-14 font-mono text-slate-500">{s.code}</span><span className="flex-1 font-medium">{s.name}</span>
            <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" className="size-4" checked={s.active} disabled={pending} onChange={(e) => run(() => saveService({ ...s, active: e.target.checked }))} /> actif</label></li>))}</ul>
        <div className="flex flex-wrap gap-2"><Input className="w-24" placeholder="Code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          <Input className="min-w-48 flex-1" placeholder="Nom du service" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <Button disabled={pending} onClick={() => run(() => saveService({ ...draft, active: true }), "Service ajouté", () => setDraft({ code: "", name: "" }))}><Plus /> Ajouter</Button></div>
      </CardContent></Card>
  );
}

interface TypeRow { id?: string; code: string; label: string; service_id: string | null; delay_days: number; produces_document: boolean; template_id: string | null; active: boolean; circuit: CircuitStep[] }

export function TypesPanel({ types, services, templates }: { types: TypeRow[]; services: { id: string; name: string }[]; templates: { id: string; name: string }[] }) {
  const [t, setT] = React.useState<TypeRow | null>(null);
  const { run, pending } = useRun();
  const setStep = (i: number, p: Partial<CircuitStep>) => setT({ ...t!, circuit: t!.circuit.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  return (
    <Card><CardHeader><CardTitle>Types de démarche et circuits de validation</CardTitle>
      <Button size="sm" onClick={() => setT({ code: "", label: "", service_id: null, delay_days: 7, produces_document: false, template_id: null, active: true, circuit: [{ role: "accueil", label: "Guichet — réception", kind: "traitement" }, { role: "agent", label: "Instruction", kind: "traitement" }, { role: "chef", label: "Validation", kind: "validation" }] })}><Plus /> Nouveau</Button></CardHeader>
      <CardContent className="space-y-4">
        {!t && <ul className="divide-y divide-slate-100">{types.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm"><span className="flex-1 font-medium">{x.label} {!x.active && <span className="text-xs text-slate-400">(désactivé)</span>}</span>
            <span className="text-slate-500">{x.circuit.map((s) => s.label.split("—")[0].trim()).join(" → ")}</span><Button size="sm" variant="outline" onClick={() => setT(x)}>Modifier</Button></li>))}</ul>}
        {t && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Libellé"><Input value={t.label} onChange={(e) => setT({ ...t, label: e.target.value })} /></Field>
              <Field label="Code" hint="minuscules et _ (ex. attestation_domicile)"><Input value={t.code} disabled={!!t.id} onChange={(e) => setT({ ...t, code: e.target.value })} /></Field>
              <Field label="Service par défaut"><Select value={t.service_id ?? ""} onChange={(e) => setT({ ...t, service_id: e.target.value || null })}><option value="">—</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
              <Field label="Délai de traitement (jours)"><Input type="number" min={0} value={t.delay_days} onChange={(e) => setT({ ...t, delay_days: Number(e.target.value) })} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={t.produces_document} onChange={(e) => setT({ ...t, produces_document: e.target.checked })} /> Produit un document officiel</label>
              {t.produces_document && <Field label="Modèle de document"><Select value={t.template_id ?? ""} onChange={(e) => setT({ ...t, template_id: e.target.value || null })}><option value="">— Choisir —</option>{templates.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={t.active} onChange={(e) => setT({ ...t, active: e.target.checked })} /> Actif</label>
            </div>
            <div className="space-y-2"><p className="text-sm font-semibold">Circuit (ordre des étapes)</p>
              {t.circuit.map((s, i) => (
                <div key={i} className="grid gap-2 rounded-xl bg-slate-50 p-2 sm:grid-cols-[2rem_1fr_12rem_9rem_auto] sm:items-center">
                  <span className="text-center text-sm font-bold text-slate-400">{i + 1}</span>
                  <Input value={s.label} onChange={(e) => setStep(i, { label: e.target.value })} />
                  <Select value={s.role} onChange={(e) => setStep(i, { role: e.target.value as Role })}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
                  <Select value={s.kind} onChange={(e) => setStep(i, { kind: e.target.value as CircuitStep["kind"] })}><option value="traitement">Traitement</option><option value="validation">Validation</option></Select>
                  <Button size="icon" variant="ghost" onClick={() => setT({ ...t, circuit: t.circuit.filter((_, j) => j !== i) })} aria-label="Retirer"><Trash2 /></Button>
                </div>))}
              <Button size="sm" variant="outline" onClick={() => setT({ ...t, circuit: [...t.circuit, { role: "chef", label: "Nouvelle étape", kind: "validation" }] })}><Plus /> Ajouter une étape</Button>
            </div>
            <div className="flex gap-2"><Button variant="outline" onClick={() => setT(null)}>Annuler</Button>
              <Button disabled={pending} onClick={() => run(() => saveRequestType({ id: t.id, code: t.code, label: t.label, service_id: t.service_id ?? undefined, delay_days: t.delay_days, produces_document: t.produces_document, template_id: t.template_id ?? undefined, active: t.active, circuit: t.circuit }), "Type de démarche enregistré", () => setT(null))}>Enregistrer</Button></div>
          </div>
        )}
      </CardContent></Card>
  );
}

interface Tpl { id?: string; code: string; name: string; title: string; body: string; active: boolean }
export function TemplatesPanel({ templates }: { templates: Tpl[] }) {
  const [t, setT] = React.useState<Tpl | null>(null);
  const { run, pending } = useRun();
  return (
    <Card><CardHeader><CardTitle>Modèles de documents officiels</CardTitle><Button size="sm" onClick={() => setT({ code: "", name: "", title: "", body: "", active: true })}><Plus /> Nouveau</Button></CardHeader>
      <CardContent className="space-y-4">
        {!t ? <ul className="divide-y divide-slate-100">{templates.map((x) => <li key={x.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1 font-medium">{x.name}</span><Button size="sm" variant="outline" onClick={() => setT(x)}>Modifier</Button></li>)}</ul> : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom"><Input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} /></Field>
            <Field label="Code"><Input value={t.code} disabled={!!t.id} onChange={(e) => setT({ ...t, code: e.target.value })} /></Field>
            <Field label="Titre du document" className="sm:col-span-2"><Input value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} /></Field>
            <Field label="Texte du modèle" className="sm:col-span-2" hint="Variables : {{citoyen_complet}} {{nom}} {{prenoms}} {{naissance}} {{piece}} {{adresse}} {{reference}} {{objet}} {{date}} {{commune}} {{maire}}">
              <Textarea className="min-h-56 font-mono text-xs" value={t.body} onChange={(e) => setT({ ...t, body: e.target.value })} /></Field>
            <div className="flex gap-2 sm:col-span-2"><Button variant="outline" onClick={() => setT(null)}>Annuler</Button>
              <Button disabled={pending} onClick={() => run(() => saveTemplate({ ...t }), "Modèle enregistré", () => setT(null))}>Enregistrer</Button></div>
          </div>)}
      </CardContent></Card>
  );
}

export function DataPanel({ demoLoaded, mode }: { demoLoaded: boolean; mode: string }) {
  const { run, pending } = useRun();
  return (
    <div className="space-y-4">
      <Card><CardHeader><CardTitle>Sauvegarde et données</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-slate-600"><Database className="size-4" /> Base de données : <b>{mode === "supabase" ? "Supabase (PostgreSQL)" : "stockage local de développement (.data/)"}</b></p>
          <div className="flex flex-wrap gap-2">
            <a href="/api/export/backup?format=json"><Button variant="outline"><Download /> Sauvegarde complète (JSON)</Button></a>
            <a href="/api/export/backup?format=xlsx"><Button variant="outline"><FileSpreadsheet /> Sauvegarde Excel</Button></a>
            <ConfirmButton variant="warn" pending={pending} disabled={demoLoaded} title="Charger les données de démonstration ?" message="Des profils, demandes et courriers fictifs seront ajoutés à la base. À n'utiliser que pour une démonstration ou un test."
              confirmLabel="Charger" onConfirm={() => run(() => loadDemoData(), "Données de démonstration chargées")}><FlaskConical /> {demoLoaded ? "Démonstration déjà chargée" : "Charger des données de démonstration"}</ConfirmButton>
          </div>
          <p className="text-xs text-slate-500">Les fichiers joints restent dans le bucket Supabase Storage « nzahia-files » (à sauvegarder depuis le tableau de bord Supabase).</p>
        </CardContent></Card>
      <Card className="border-amber-300 bg-amber-50"><CardContent className="flex gap-3 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 size-5 shrink-0" />
        <div className="space-y-2"><p className="font-semibold">Conformité — à vérifier avant la mise en production</p>
          <p>Vérifiez les obligations ivoiriennes applicables aux <b>données personnelles</b> (loi n° 2013-450 et déclaration/autorisation auprès de l&apos;ARTCI), à l&apos;<b>état civil</b>, aux <b>archives</b> et aux <b>finances publiques</b> avant toute utilisation réelle.</p>
          <p>Ce logiciel <b>ne remplace pas</b> les registres officiels d&apos;état civil ni la comptabilité publique. Le journal d&apos;audit et la sauvegarde sont des aides, pas une preuve légale.</p></div>
      </CardContent></Card>
    </div>
  );
}
