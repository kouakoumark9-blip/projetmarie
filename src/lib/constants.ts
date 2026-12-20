import type { MailStatus, Priority, RequestStatus, Role } from "./db/types";

export const ROLES: { value: Role; label: string }[] = [
  { value: "accueil", label: "Agent d'accueil (guichet)" },
  { value: "agent", label: "Agent de service" },
  { value: "chef", label: "Chef de service" },
  { value: "sg", label: "Secrétaire général" },
  { value: "maire", label: "Maire / autorité" },
  { value: "admin", label: "Administrateur" },
];
export const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.value, r.label])) as Record<Role, string>;

export const STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  recu: { label: "Reçu", cls: "bg-slate-100 text-slate-700" },
  a_completer: { label: "À compléter", cls: "bg-amber-100 text-amber-800" },
  en_cours: { label: "En cours", cls: "bg-blue-100 text-blue-800" },
  en_attente_validation: { label: "En attente de validation", cls: "bg-violet-100 text-violet-800" },
  valide: { label: "Validé", cls: "bg-green-100 text-green-800" },
  rejete: { label: "Rejeté", cls: "bg-red-100 text-red-800" },
  pret_a_remettre: { label: "Prêt à remettre", cls: "bg-emerald-100 text-emerald-800" },
  remis: { label: "Remis", cls: "bg-teal-100 text-teal-800" },
  cloture: { label: "Clôturé", cls: "bg-slate-200 text-slate-600" },
};
export const STATUS_ORDER = Object.keys(STATUS) as RequestStatus[];

/** Statuts considérés comme terminés (plus de retard possible). */
export const FINAL_STATUSES: RequestStatus[] = ["remis", "cloture", "rejete"];

export const PRIORITY: Record<Priority, { label: string; cls: string }> = {
  basse: { label: "Basse", cls: "bg-slate-100 text-slate-600" },
  normale: { label: "Normale", cls: "bg-blue-50 text-blue-700" },
  haute: { label: "Haute", cls: "bg-orange-100 text-orange-700" },
  urgente: { label: "Urgente", cls: "bg-red-100 text-red-700" },
};

export const MAIL_STATUS: Record<MailStatus, { label: string; cls: string }> = {
  recu: { label: "Reçu — à traiter", cls: "bg-orange-100 text-orange-800" },
  affecte: { label: "Affecté", cls: "bg-blue-100 text-blue-800" },
  en_traitement: { label: "En traitement", cls: "bg-violet-100 text-violet-800" },
  repondu: { label: "Répondu", cls: "bg-green-100 text-green-800" },
  envoye: { label: "Envoyé", cls: "bg-teal-100 text-teal-800" },
  archive: { label: "Archivé", cls: "bg-slate-200 text-slate-600" },
};

export const ID_TYPES = ["CNI", "Passeport", "Attestation d'identité", "Permis de conduire", "Carte consulaire", "Autre"];

export const DOC_KIND_LABEL = { piece: "Pièce jointe", officiel: "Document officiel", courrier: "Courrier", autre: "Autre" } as const;

/** Modules prévus pour les phases 2 et 3 (affichés, désactivés). */
export const FUTURE_MODULES = ["État civil", "Recettes", "Services techniques", "Autorisations", "Personnel", "Réunions"];
