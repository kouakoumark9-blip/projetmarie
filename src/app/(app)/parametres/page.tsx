import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { loadRefData } from "@/lib/queries";
import { db, dbMode } from "@/lib/db";
import { PageHeader } from "@/components/ui/empty";
import { BrandingPanel, DataPanel, GeneralPanel, SecurityPanel, ServicesPanel, TemplatesPanel, TypesPanel } from "@/components/settings-panels";
import { AuditTable } from "@/components/audit-table";
import { cn } from "@/lib/utils";

const TABS = [["general", "Général"], ["services", "Services"], ["types", "Démarches & circuits"], ["modeles", "Modèles"], ["securite", "Sécurité"], ["audit", "Journal d'audit"], ["donnees", "Données"]] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { agent } = await getSession();
  if (!canSee(agent.role, "parametres")) redirect("/");
  const tab = (await searchParams).tab ?? "general";
  const [settings, ref, templates] = await Promise.all([getSettings(), loadRefData(), db().select("document_templates", { order: { col: "name", asc: true } })]);
  const { pin_hash: _omit, ...pub } = settings;
  void _omit;
  const logoUrl = settings.logo_path ? `/api/branding/logo?v=${encodeURIComponent(settings.logo_path)}` : null;
  const audit = tab === "audit" ? await db().select("audit_logs", { limit: 300 }) : [];

  return (
    <>
      <PageHeader title="Paramètres" subtitle="Configuration de la commune, des circuits, de la sécurité et des données" />
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm">
        {TABS.map(([k, l]) => <Link key={k} href={`/parametres?tab=${k}`} className={cn("flex h-10 items-center whitespace-nowrap rounded-lg px-4 text-sm font-medium", tab === k ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-100")}>{l}</Link>)}
      </div>
      <div className="space-y-4">
        {tab === "general" && <><GeneralPanel s={pub} /><BrandingPanel logoUrl={logoUrl} signatureUrl={settings.signature_path ? `/api/branding/signature?v=${encodeURIComponent(settings.signature_path)}` : null} /></>}
        {tab === "services" && <ServicesPanel services={ref.services.map((s) => ({ id: s.id, code: s.code, name: s.name, active: s.active }))} />}
        {tab === "types" && <TypesPanel services={ref.services.map((s) => ({ id: s.id, name: s.name }))} templates={templates.map((t) => ({ id: t.id, name: t.name }))}
          types={ref.types.map((t) => ({ id: t.id, code: t.code, label: t.label, service_id: t.service_id, delay_days: t.delay_days, produces_document: t.produces_document, template_id: t.template_id, active: t.active, circuit: t.circuit }))} />}
        {tab === "modeles" && <TemplatesPanel templates={templates.map((t) => ({ id: t.id, code: t.code, name: t.name, title: t.title, body: t.body, active: t.active }))} />}
        {tab === "securite" && <SecurityPanel s={pub} />}
        {tab === "audit" && <AuditTable rows={audit.map((a) => ({ id: a.id, at: a.created_at, action: a.action, entity: a.entity, ref: a.entity_ref, agent: a.agent_name, device: a.device }))} />}
        {tab === "donnees" && <DataPanel demoLoaded={settings.demo_loaded} mode={dbMode()} />}
      </div>
    </>
  );
}
