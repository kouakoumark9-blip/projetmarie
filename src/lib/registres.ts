import type { Module } from "./permissions";

export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "date" | "number" | "select" | "textarea";
  options?: string[];
  required?: boolean;
}

export interface RegistreDef {
  kind: string;          // segment d'URL
  module: Module;
  code: string;          // TEH-<code>-AAAA-NNN
  title: string;
  menu: string;
  subtitle: string;
  note?: string;
  titleLabel: string;
  partyLabel: string;
  dateLabel: string;
  amountLabel?: string;
  statuses: string[];
  fields: FieldDef[];
}

const sel = (key: string, label: string, options: string[], required = true): FieldDef => ({ key, label, type: "select", options, required });
const txt = (key: string, label: string, required = false): FieldDef => ({ key, label, type: "text", required });
const dt = (key: string, label: string): FieldDef => ({ key, label, type: "date" });
const num = (key: string, label: string): FieldDef => ({ key, label, type: "number" });

export const REGISTRES: RegistreDef[] = [
  {
    kind: "etat-civil", module: "etat_civil", code: "EC", title: "État civil — suivi des actes", menu: "Registre des actes",
    subtitle: "Suivi administratif des déclarations et des actes (naissance, mariage, décès…).",
    note: "Ce suivi ne remplace pas les registres officiels d'état civil, qui restent tenus selon la réglementation ivoirienne en vigueur.",
    titleLabel: "Objet de l'acte", partyLabel: "Personne concernée", dateLabel: "Date de l'événement",
    statuses: ["Déclaré", "En instruction", "Enregistré", "Copie délivrée", "Rejeté"],
    fields: [sel("type_acte", "Type d'acte", ["Naissance", "Mariage", "Décès", "Jugement supplétif", "Transcription", "Autre"]), txt("declarant", "Déclarant"), txt("lieu", "Lieu de l'événement"), txt("numero_registre", "N° dans le registre officiel")],
  },
  {
    kind: "domaine", module: "domaine", code: "DO", title: "Domaine et urbanisme", menu: "Domaine et foncier",
    subtitle: "Attestations villageoises, lotissements, litiges fonciers, permis.",
    titleLabel: "Objet", partyLabel: "Demandeur", dateLabel: "Date d'enregistrement",
    statuses: ["Reçu", "En instruction", "Enquête de terrain", "Décidé", "Clos"],
    fields: [sel("nature", "Nature", ["Attestation villageoise", "Permis de construire", "Lotissement", "Litige foncier", "Certificat de propriété", "Autre"]), txt("localisation", "Localisation / village"), txt("parcelle", "N° de lot / parcelle"), num("superficie", "Superficie (m²)")],
  },
  {
    kind: "autorisations", module: "autorisations", code: "AU", title: "Autorisations administratives", menu: "Autorisations",
    subtitle: "Occupation du domaine public, ouverture de débit, manifestations, droits de place.",
    titleLabel: "Objet", partyLabel: "Bénéficiaire", dateLabel: "Date de la demande", amountLabel: "Droits perçus (FCFA)",
    statuses: ["Demandée", "En instruction", "Accordée", "Refusée", "Expirée"],
    fields: [sel("nature", "Nature", ["Occupation du domaine public", "Ouverture de débit de boissons", "Manifestation publique", "Droit de place (marché)", "Publicité / affichage", "Autre"]), txt("lieu", "Lieu"), dt("valide_du", "Valable du"), dt("valide_au", "Valable jusqu'au")],
  },
  {
    kind: "technique", module: "technique", code: "ST", title: "Services techniques", menu: "Services techniques",
    subtitle: "Signalements et interventions : voirie, éclairage public, eau, assainissement, bâtiments.",
    titleLabel: "Intervention", partyLabel: "Signalé par", dateLabel: "Date du signalement", amountLabel: "Coût estimé (FCFA)",
    statuses: ["Signalé", "Planifié", "En cours", "Terminé", "Abandonné"],
    fields: [sel("domaine", "Domaine", ["Voirie", "Éclairage public", "Eau potable", "Assainissement", "Bâtiments communaux", "Espaces verts", "Autre"]), txt("lieu", "Lieu"), sel("urgence", "Urgence", ["Normale", "Haute", "Critique"]), txt("equipe", "Équipe / prestataire")],
  },
  {
    kind: "recettes", module: "recettes", code: "RE", title: "Recettes communales", menu: "Recettes",
    subtitle: "Taxes, droits et redevances encaissés. Suivi de gestion uniquement.",
    note: "Ce suivi ne remplace pas la comptabilité publique ni les quittanciers tenus par le comptable ou le régisseur.",
    titleLabel: "Libellé", partyLabel: "Redevable", dateLabel: "Date d'encaissement", amountLabel: "Montant (FCFA)",
    statuses: ["À encaisser", "Encaissée", "Reversée au Trésor", "Annulée"],
    fields: [sel("nature", "Nature", ["Taxe de marché", "Droit de place", "Patente", "Location de bien communal", "Taxe d'habitation", "Autre"]), sel("mode", "Mode de paiement", ["Espèces", "Mobile money", "Chèque", "Virement"]), txt("quittance", "N° de quittance")],
  },
  {
    kind: "conseil", module: "conseil", code: "CM", title: "Conseil municipal", menu: "Délibérations et arrêtés",
    subtitle: "Délibérations, arrêtés, décisions, procès-verbaux et réunions.",
    titleLabel: "Objet", partyLabel: "Rapporteur / signataire", dateLabel: "Date",
    statuses: ["Projet", "À signer", "Signé", "Transmis à la tutelle", "Exécutoire", "Abrogé"],
    fields: [sel("nature", "Nature", ["Délibération", "Arrêté municipal", "Décision", "Procès-verbal", "Convocation / réunion"]), txt("session", "Session / séance"), txt("numero_officiel", "N° officiel")],
  },
  {
    kind: "personnel", module: "personnel", code: "PE", title: "Personnel communal", menu: "Personnel",
    subtitle: "Congés, absences, missions, formations des agents.",
    titleLabel: "Motif", partyLabel: "Agent concerné", dateLabel: "Date de début",
    statuses: ["Demandé", "Accordé", "Refusé", "En cours", "Terminé"],
    fields: [sel("nature", "Nature", ["Congé annuel", "Congé maladie", "Absence autorisée", "Mission", "Formation", "Autre"]), dt("date_fin", "Date de fin"), txt("service", "Service")],
  },
  {
    kind: "archives", module: "archives", code: "AR", title: "Archives", menu: "Archives",
    subtitle: "Inventaire des archives de la commune et durées de conservation.",
    note: "Respectez la réglementation ivoirienne sur les archives avant toute élimination.",
    titleLabel: "Intitulé du fonds / dossier", partyLabel: "Service producteur", dateLabel: "Date de versement",
    statuses: ["Versé", "Classé", "Communicable", "À éliminer", "Éliminé"],
    fields: [txt("cote", "Cote de classement", true), txt("annees", "Années extrêmes (ex. 2015-2020)"), txt("localisation", "Localisation (salle, étagère)"), sel("conservation", "Durée de conservation", ["5 ans", "10 ans", "30 ans", "Illimitée"])],
  },
];

export const registreByKind = (k: string) => REGISTRES.find((r) => r.kind === k);
