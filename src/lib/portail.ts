/** Catalogue du portail citoyen (partagé serveur / client). */
export const TAXES = [
  { kind: "marches", label: "Taxe de marché (ticket journalier ou mensuel)" },
  { kind: "odp", label: "Occupation du domaine public (maquis, kiosque, garage, chantier)" },
  { kind: "publicite", label: "Taxe sur la publicité (panneau, enseigne, banderole)" },
  { kind: "transports", label: "Taxe sur les transports (taxi, tricycle, gare routière)" },
  { kind: "timbres", label: "Timbres municipaux" },
] as const;

export const SIGNALEMENTS = [
  { id: "nid", label: "Nid-de-poule / route dégradée", kind: "voirie", field: "domaine", value: "Route communale / nid-de-poule" },
  { id: "lampadaire", label: "Lampadaire en panne", kind: "voirie", field: "domaine", value: "Éclairage public" },
  { id: "caniveau", label: "Caniveau bouché", kind: "voirie", field: "domaine", value: "Caniveau" },
  { id: "ordures", label: "Ordures non ramassées", kind: "salubrite", field: "nature", value: "Pré-collecte des ordures" },
  { id: "depot", label: "Dépôt sauvage", kind: "salubrite", field: "nature", value: "Dépôt sauvage" },
] as const;

export const RENDEZ_VOUS = [
  { id: "maire", label: "Audience avec le maire", kind: "rendezvous", avec: "Le maire" },
  { id: "sg", label: "Rendez-vous avec le secrétaire général", kind: "rendezvous", avec: "Le secrétaire général" },
  { id: "mariage", label: "Réservation de la salle des mariages", kind: "mariages", avec: "" },
] as const;
