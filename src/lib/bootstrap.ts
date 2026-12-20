import "server-only";
import { db } from "./db";
import type { CircuitStep } from "./db/types";

let done = false;
let inflight: Promise<void> | null = null;

const C = (role: CircuitStep["role"], label: string, kind: CircuitStep["kind"] = "traitement"): CircuitStep => ({ role, label, kind });

const ATTESTATION_BODY = `Le Maire de la Commune de Téhini soussigné, atteste que :

{{citoyen_complet}}
Né(e) le {{naissance}}
Titulaire de la pièce d'identité : {{piece}}

demeure effectivement à {{adresse}}, dans la Commune de Téhini.

En foi de quoi, la présente attestation lui est délivrée pour servir et valoir ce que de droit.`;

const RESIDENCE_BODY = `Le Maire de la Commune de Téhini certifie que :

{{citoyen_complet}}
Né(e) le {{naissance}}
Titulaire de la pièce d'identité : {{piece}}

réside dans la Commune de Téhini, à l'adresse suivante : {{adresse}}.

Le présent certificat est établi pour servir et valoir ce que de droit.`;

const LEGALISATION_BODY = `Le Maire de la Commune de Téhini certifie la légalisation de la signature apposée par :

{{citoyen_complet}}
Titulaire de la pièce d'identité : {{piece}}

sur le document présenté, objet de la demande {{reference}} ({{objet}}).

La présente légalisation est délivrée pour servir et valoir ce que de droit.`;

const OCCUPATION_BODY = `Le Maire de la Commune de Téhini autorise :

{{citoyen_complet}}
Titulaire de la pièce d'identité : {{piece}}

à occuper temporairement le domaine public communal ({{objet}}), sous réserve du respect des règlements en vigueur et du paiement des droits éventuellement dus.

La présente autorisation est délivrée à titre précaire et révocable.`;

/**
 * Premier lancement : crée l'agent « Administrateur » et la configuration par défaut
 * (services, types de démarche + circuits, modèles). Aucune donnée métier (demandes,
 * courriers…) n'est créée : voir Paramètres > « Charger des données de démonstration ».
 */
export function ensureBootstrap(): Promise<void> {
  if (done) return Promise.resolve();
  // Single-flight : les requêtes parallèles du premier lancement partagent une seule initialisation.
  return (inflight ??= runBootstrap().finally(() => { inflight = null; }));
}

async function runBootstrap() {
  const d = db();
  const agents = await d.select("agents", { includeDeleted: true });
  if (agents.length > 0) { done = true; return; }

  // Verrou inter-instances (index unique sur settings.key) : une seule instance initialise.
  let lock: { id: string } | null = null;
  try {
    lock = await d.insert("settings", { key: "bootstrap_lock", value: new Date().toISOString() }, null);
  } catch (e) {
    if ((e as { code?: string }).code !== "23505") throw e;
    for (let i = 0; i < 40; i++) { // une autre instance travaille : on attend son résultat
      await new Promise((r) => setTimeout(r, 500));
      if ((await d.select("agents", { includeDeleted: true })).length > 0) { done = true; return; }
    }
    throw new Error("Initialisation en cours sur une autre instance, réessayez dans un instant.");
  }
  try {
    await seed();
    done = true;
  } finally {
    if (lock) await d.softDelete("settings", lock.id); // libère le verrou (le flag « done » protège ensuite)
  }
}

async function seed() {
  const d = db();
  const [exSvc, exTpl, exTyp] = await Promise.all([d.select("services"), d.select("document_templates"), d.select("request_types")]);

  const services: Record<string, string> = {};
  for (const [code, name] of [
    ["ACC", "Accueil / Guichet"], ["EC", "Service État civil"], ["SG", "Secrétariat général"],
    ["CAB", "Cabinet du Maire"], ["ST", "Services techniques"], ["ASC", "Affaires sociales et culturelles"],
  ] as const) {
    services[code] = (exSvc.find((x) => x.code === code) ?? await d.insert("services", { code, name, active: true }, null)).id;
  }

  const tpl: Record<string, string> = {};
  for (const [code, name, title, body] of [
    ["attestation_domicile", "Attestation de domicile", "ATTESTATION DE DOMICILE", ATTESTATION_BODY],
    ["certificat_residence", "Certificat de résidence", "CERTIFICAT DE RÉSIDENCE", RESIDENCE_BODY],
    ["legalisation", "Légalisation de signature", "CERTIFICAT DE LÉGALISATION", LEGALISATION_BODY],
    ["occupation_domaine", "Autorisation d'occupation du domaine public", "AUTORISATION D'OCCUPATION DU DOMAINE PUBLIC", OCCUPATION_BODY],
  ] as const) {
    tpl[code] = (exTpl.find((x) => x.code === code) ?? await d.insert("document_templates", { code, name, title, body, active: true }, null)).id;
  }

  const std = (svc: string): CircuitStep[] => [
    C("accueil", "Guichet — réception du dossier"),
    C("agent", `Instruction — ${svc}`),
    C("chef", "Visa du chef de service", "validation"),
    C("maire", "Signature du Maire", "validation"),
  ];
  const types: [string, string, string, CircuitStep[], number, boolean, string | null][] = [
    ["attestation_domicile", "Attestation de domicile", "EC", std("État civil"), 3, true, "attestation_domicile"],
    ["certificat_residence", "Certificat de résidence", "EC", std("État civil"), 3, true, "certificat_residence"],
    ["legalisation", "Légalisation", "SG", [C("accueil", "Guichet — réception"), C("agent", "Vérification de la signature"), C("sg", "Visa du Secrétaire général", "validation"), C("maire", "Signature du Maire", "validation")], 2, true, "legalisation"],
    ["reclamation", "Réclamation", "SG", [C("accueil", "Guichet — enregistrement"), C("agent", "Instruction de la réclamation"), C("chef", "Avis du chef de service", "validation"), C("sg", "Décision du Secrétaire général", "validation")], 15, false, null],
    ["audience", "Demande d'audience", "CAB", [C("accueil", "Guichet — enregistrement"), C("sg", "Avis du Secrétaire général", "validation"), C("maire", "Décision du Maire", "validation")], 7, false, null],
    ["occupation_domaine", "Occupation du domaine public", "ST", [C("accueil", "Guichet — réception"), C("agent", "Instruction — Services techniques"), C("chef", "Avis du chef de service", "validation"), C("sg", "Visa du Secrétaire général", "validation"), C("maire", "Signature du Maire", "validation")], 10, true, "occupation_domaine"],
    ["autre", "Autre démarche", "ACC", [C("accueil", "Guichet — réception"), C("agent", "Instruction"), C("chef", "Validation du chef de service", "validation")], 7, false, null],
  ];
  for (const [code, label, svc, circuit, delay_days, produces_document, t] of types) {
    if (exTyp.some((x) => x.code === code)) continue;
    await d.insert("request_types", {
      code, label, service_id: services[svc], circuit, delay_days, produces_document,
      template_id: t ? tpl[t] : null, active: true,
    }, null);
  }

  await d.insert("agents", {
    user_id: null, name: "Administrateur", function_title: "Administrateur du système",
    service_id: services["SG"], role: "admin", active: true,
  }, null);
}
