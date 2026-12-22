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
  pole: number;          // pôle du référentiel (1 à 6)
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

/** Les 6 pôles du « Référentiel complet des activités d'une mairie ». */
export const POLES = [
  { n: 1, title: "État civil et population" },
  { n: 2, title: "Finances et recettes (Régie)" },
  { n: 3, title: "Technique, urbanisme et environnement" },
  { n: 4, title: "Socio-culturel, sport et éducation" },
  { n: 5, title: "Police municipale et sécurité" },
  { n: 6, title: "Administration générale" },
  { n: 7, title: "Service domanial" },
] as const;

const sel = (key: string, label: string, options: string[], required = true): FieldDef => ({ key, label, type: "select", options, required });
const txt = (key: string, label: string, required = false): FieldDef => ({ key, label, type: "text", required });
const dt = (key: string, label: string): FieldDef => ({ key, label, type: "date" });
const num = (key: string, label: string): FieldDef => ({ key, label, type: "number" });

const NOTE_EC = "Ce suivi ne remplace pas les registres officiels d'état civil, qui restent tenus selon la réglementation ivoirienne en vigueur.";
const NOTE_FIN = "Ce suivi ne remplace pas la comptabilité publique ni les quittanciers tenus par le comptable ou le régisseur.";
const PAIEMENT = sel("mode", "Mode de paiement", ["Espèces", "Mobile money", "Chèque", "Virement"]);
const recette = (kind: string, code: string, menu: string, subtitle: string, fields: FieldDef[], statuses = ["À encaisser", "Encaissée", "Reversée au Trésor", "Annulée"]): RegistreDef => ({
  kind, pole: 2, module: "recettes", code, title: menu, menu, subtitle, note: NOTE_FIN,
  titleLabel: "Libellé", partyLabel: "Redevable", dateLabel: "Date d'encaissement", amountLabel: "Montant (FCFA)", statuses, fields: [...fields, PAIEMENT, txt("quittance", "N° de quittance / ticket")],
});
const SIGNAL = ["Signalé", "Planifié", "En cours", "Traité", "Abandonné"];

export const REGISTRES: RegistreDef[] = [
  // ---------- 1. État civil et population ----------
  { kind: "naissances", pole: 1, module: "etat_civil", code: "NA", title: "Actes de naissance", menu: "Actes de naissance", note: NOTE_EC,
    subtitle: "Déclaration de naissance, extrait, copie intégrale, jugement supplétif.",
    titleLabel: "Enfant (nom et prénoms)", partyLabel: "Déclarant", dateLabel: "Date de naissance",
    statuses: ["Déclarée", "En instruction", "Enregistrée", "Extrait délivré", "Rejetée"],
    fields: [sel("prestation", "Prestation", ["Déclaration de naissance", "Extrait d'acte", "Copie intégrale", "Jugement supplétif"]), txt("lieu", "Lieu de naissance"), txt("parents", "Père / mère"), txt("numero_registre", "N° dans le registre officiel")] },
  { kind: "mariages", pole: 1, module: "etat_civil", code: "MA", title: "Mariages", menu: "Mariages", note: NOTE_EC,
    subtitle: "Dépôt de dossier, publication des bans, réservation de la salle, célébration, livret de famille.",
    titleLabel: "Époux (noms)", partyLabel: "Contact du dossier", dateLabel: "Date de dépôt / célébration",
    statuses: ["Dossier déposé", "Bans publiés", "Salle réservée", "Célébré", "Livret / acte délivré", "Annulé"],
    fields: [sel("etape", "Objet", ["Dépôt de dossier", "Publication des bans", "Réservation de la salle", "Célébration", "Livret de famille / acte"]), dt("date_bans", "Date de publication des bans"), dt("date_celebration", "Date de célébration prévue"), txt("officier", "Officier d'état civil")] },
  { kind: "deces", pole: 1, module: "etat_civil", code: "DE", title: "Actes de décès", menu: "Actes de décès", note: NOTE_EC,
    subtitle: "Déclaration de décès, acte de décès, permis d'inhumer.",
    titleLabel: "Défunt (nom et prénoms)", partyLabel: "Déclarant", dateLabel: "Date du décès",
    statuses: ["Déclaré", "Enregistré", "Acte délivré", "Permis d'inhumer délivré", "Rejeté"],
    fields: [sel("prestation", "Prestation", ["Déclaration de décès", "Acte de décès", "Permis d'inhumer"]), txt("lieu", "Lieu du décès"), txt("cause_declaree", "Circonstance déclarée"), txt("numero_registre", "N° dans le registre officiel")] },
  { kind: "certificats", pole: 1, module: "etat_civil", code: "CE", title: "Certificats et légalisations", menu: "Certificats et légalisations",
    subtitle: "Légalisation de signature, certification conforme, certificats de vie, d'entretien, de résidence, de célibat.",
    titleLabel: "Objet", partyLabel: "Demandeur", dateLabel: "Date de la demande", amountLabel: "Timbre / droits (FCFA)",
    statuses: ["Reçue", "En traitement", "Délivrée", "Rejetée"],
    fields: [sel("nature", "Nature", ["Légalisation de signature", "Certification conforme", "Certificat de vie", "Certificat d'entretien", "Certificat de résidence", "Certificat de célibat", "Certificat de non-remariage", "Certificat de perte"]), txt("piece", "Pièce d'identité présentée"), txt("nb_exemplaires", "Nombre d'exemplaires")] },

  // ---------- 2. Finances et recettes ----------
  recette("marches", "MC", "Taxes sur les marchés", "Tickets journaliers ou mensuels des commerçants (places de marché, étals).",
    [sel("periodicite", "Périodicité", ["Journalier", "Mensuel"]), txt("marche", "Marché"), txt("emplacement", "Étal / place")]),
  recette("odp", "OD", "Occupation du domaine public (ODP)", "Taxes des maquis, restaurants, kiosques, garages et chantiers sur trottoirs ou espaces publics.",
    [sel("activite", "Activité", ["Maquis / restaurant", "Kiosque", "Garage", "Chantier", "Autre"]), txt("lieu", "Lieu occupé"), dt("valide_du", "Période du"), dt("valide_au", "Période au")]),
  recette("publicite", "PU", "Taxes sur la publicité", "Panneaux publicitaires, enseignes lumineuses et banderoles.",
    [sel("support", "Support", ["Panneau publicitaire", "Enseigne lumineuse", "Banderole", "Autre"]), txt("lieu", "Emplacement"), num("surface", "Surface (m²)")]),
  recette("transports", "TR", "Taxes sur les transports", "Stationnement des taxis communaux (wôrô-wôrô), gares routières et tricycles.",
    [sel("vehicule", "Véhicule", ["Taxi communal (wôrô-wôrô)", "Gare routière", "Tricycle", "Autre"]), txt("immatriculation", "Immatriculation"), txt("gare", "Gare / ligne")]),
  recette("timbres", "TI", "Vente de timbres municipaux", "Timbres fiscaux et communaux pour les démarches administratives.",
    [sel("type_timbre", "Type", ["Timbre communal", "Timbre fiscal"]), num("quantite", "Quantité")], ["À encaisser", "Vendu", "Reversé", "Annulé"]),

  // ---------- 3. Technique, urbanisme et environnement ----------
  { kind: "urbanisme", pole: 3, module: "domaine", code: "UR", title: "Urbanisme et foncier", menu: "Urbanisme et foncier",
    subtitle: "Permis de construire (petits projets), certificat d'urbanisme, alignement, attestation villageoise, lotissement.",
    titleLabel: "Objet", partyLabel: "Demandeur", dateLabel: "Date d'enregistrement",
    statuses: ["Reçu", "En instruction", "Enquête de terrain", "Décidé", "Clos"],
    fields: [sel("nature", "Nature", ["Permis de construire", "Certificat d'urbanisme", "Alignement", "Attestation villageoise", "Attestation d'attribution de lot", "Lotissement", "Litige foncier"]), txt("localisation", "Localisation / village"), txt("parcelle", "N° de lot / parcelle"), num("superficie", "Superficie (m²)")] },
  { kind: "voirie", pole: 3, module: "technique", code: "VO", title: "Voirie et réseaux", menu: "Voirie et réseaux",
    subtitle: "Routes communales, caniveaux, éclairage public (signalement de lampadaires en panne).",
    titleLabel: "Signalement / intervention", partyLabel: "Signalé par", dateLabel: "Date du signalement", amountLabel: "Coût estimé (FCFA)", statuses: SIGNAL,
    fields: [sel("domaine", "Domaine", ["Route communale / nid-de-poule", "Caniveau", "Éclairage public", "Autre"]), txt("lieu", "Lieu / quartier"), sel("urgence", "Urgence", ["Normale", "Haute", "Critique"]), txt("equipe", "Équipe / prestataire")] },
  { kind: "salubrite", pole: 3, module: "technique", code: "SA", title: "Salubrité et hygiène", menu: "Salubrité et hygiène",
    subtitle: "Pré-collecte des ordures, dépôts sauvages, inspections d'hygiène, désinsectisation.",
    titleLabel: "Objet", partyLabel: "Établissement / signalé par", dateLabel: "Date",
    statuses: ["Signalé", "Programmé", "Réalisé", "Non conforme — suivi", "Clos"],
    fields: [sel("nature", "Nature", ["Pré-collecte des ordures", "Dépôt sauvage", "Inspection d'hygiène", "Désinsectisation"]), txt("lieu", "Lieu / quartier"), txt("inspecteur", "Agent / équipe")] },
  { kind: "cimetieres", pole: 3, module: "technique", code: "CI", title: "Espaces verts et cimetières", menu: "Espaces verts et cimetières",
    subtitle: "Entretien des parcs, concessions funéraires (achat de tombes), inhumations.",
    titleLabel: "Objet", partyLabel: "Concessionnaire / famille", dateLabel: "Date", amountLabel: "Montant (FCFA)",
    statuses: ["Demandée", "Accordée", "Payée", "Réalisée", "Annulée"],
    fields: [sel("nature", "Nature", ["Concession funéraire", "Inhumation", "Entretien espace vert"]), txt("cimetiere", "Cimetière / espace"), txt("emplacement", "N° d'emplacement"), txt("defunt", "Défunt concerné")] },

  // ---------- 4. Socio-culturel, sport et éducation ----------
  { kind: "education", pole: 4, module: "social", code: "ED", title: "Éducation", menu: "Éducation",
    subtitle: "Écoles primaires publiques et maternelles, kits scolaires, bourses et aides aux élèves.",
    titleLabel: "Objet", partyLabel: "École / élève", dateLabel: "Date", amountLabel: "Valeur (FCFA)",
    statuses: ["Demandé", "Accordé", "Distribué", "Refusé", "Clos"],
    fields: [sel("nature", "Nature", ["Kit scolaire", "Bourse / aide à un élève", "Équipement d'école", "Suivi d'école"]), txt("ecole", "École"), txt("quantite", "Quantité")] },
  { kind: "social", pole: 4, module: "social", code: "AS", title: "Action sociale", menu: "Action sociale",
    subtitle: "Aide aux personnes démunies, indigents, personnes en situation de handicap, centres sociaux.",
    titleLabel: "Objet de l'aide", partyLabel: "Bénéficiaire", dateLabel: "Date de la demande", amountLabel: "Valeur de l'aide (FCFA)",
    statuses: ["Demandée", "Enquête sociale", "Accordée", "Refusée", "Clôturée"],
    fields: [sel("nature", "Nature", ["Aide aux démunis", "Prise en charge d'un indigent", "Handicap", "Centre social"]), txt("quartier", "Quartier / village"), txt("contact", "Contact")] },
  { kind: "jeunesse", pole: 4, module: "social", code: "JS", title: "Jeunesse, sports et culture", menu: "Jeunesse, sports et culture",
    subtitle: "Réservation des terrains de sport, soutien aux associations et clubs, fêtes locales et festivals.",
    titleLabel: "Objet", partyLabel: "Association / demandeur", dateLabel: "Date de l'activité", amountLabel: "Subvention / coût (FCFA)",
    statuses: ["Demandé", "Confirmé", "Réalisé", "Refusé", "Annulé"],
    fields: [sel("nature", "Nature", ["Réservation de terrain de sport", "Soutien à une association", "Club sportif", "Fête locale / festival"]), txt("lieu", "Lieu / équipement"), txt("horaire", "Horaire")] },
  { kind: "sante", pole: 4, module: "social", code: "SN", title: "Santé", menu: "Santé",
    subtitle: "Dispensaires et centres de santé urbains communautaires (CSUC), campagnes de vaccination et de sensibilisation.",
    titleLabel: "Objet", partyLabel: "Structure / responsable", dateLabel: "Date",
    statuses: ["Planifiée", "En cours", "Réalisée", "Reportée", "Annulée"],
    fields: [sel("nature", "Nature", ["Campagne de vaccination", "Sensibilisation", "Suivi d'un dispensaire / CSUC", "Autre"]), txt("lieu", "Lieu / quartier"), txt("cible", "Population cible")] },

  // ---------- 5. Police municipale et sécurité ----------
  { kind: "regulation", pole: 5, module: "police", code: "RC", title: "Régulation et contrôle", menu: "Régulation et contrôle",
    subtitle: "Voie publique (déguerpissement), nuisances sonores (maquis, églises, bars).",
    titleLabel: "Objet", partyLabel: "Personne / établissement concerné", dateLabel: "Date", amountLabel: "Amende (FCFA)",
    statuses: ["Signalé", "Avertissement", "Procès-verbal", "Déguerpi / régularisé", "Clos"],
    fields: [sel("nature", "Nature", ["Occupation anarchique de la voie publique", "Nuisance sonore", "Autre infraction à un arrêté"]), txt("lieu", "Lieu"), txt("arrete", "Arrêté du maire visé"), txt("agent", "Agent verbalisateur")] },
  { kind: "fourriere", pole: 5, module: "police", code: "FO", title: "Fourrière municipale", menu: "Fourrière municipale",
    subtitle: "Véhicules mal stationnés et animaux en divagation mis en fourrière.",
    titleLabel: "Objet mis en fourrière", partyLabel: "Propriétaire", dateLabel: "Date d'entrée", amountLabel: "Frais de fourrière (FCFA)",
    statuses: ["En fourrière", "Restitué", "Vendu / détruit"],
    fields: [sel("nature", "Nature", ["Véhicule", "Animal"]), txt("identification", "Immatriculation / description"), txt("lieu_saisie", "Lieu de saisie"), dt("date_sortie", "Date de sortie")] },
  { kind: "securisation", pole: 5, module: "police", code: "SE", title: "Sécurisation", menu: "Sécurisation",
    subtitle: "Surveillance des marchés, des écoles et des bâtiments municipaux.",
    titleLabel: "Objet / incident", partyLabel: "Agent responsable", dateLabel: "Date",
    statuses: ["Planifié", "En cours", "Réalisé", "Incident signalé", "Clos"],
    fields: [sel("site", "Site", ["Marché", "École", "Bâtiment municipal", "Autre"]), txt("lieu", "Nom du site"), txt("horaire", "Horaire / service")] },

  // ---------- 6. Administration générale ----------
  { kind: "rendezvous", pole: 6, module: "courrier", code: "RV", title: "Rendez-vous et audiences", menu: "Rendez-vous et audiences",
    subtitle: "Audiences avec le maire, rendez-vous du bureau d'ordre.",
    titleLabel: "Objet", partyLabel: "Visiteur", dateLabel: "Date du rendez-vous",
    statuses: ["Demandé", "Confirmé", "Tenu", "Reporté", "Annulé"],
    fields: [sel("avec", "Avec", ["Le maire", "Le secrétaire général", "Un chef de service"]), txt("heure", "Heure"), txt("contact", "Contact")] },
  { kind: "conseil", pole: 6, module: "conseil", code: "CM", title: "Conseil municipal", menu: "Conseil municipal",
    subtitle: "Réunions du conseil, procès-verbaux, délibérations et arrêtés municipaux.",
    titleLabel: "Objet", partyLabel: "Rapporteur / signataire", dateLabel: "Date",
    statuses: ["Projet", "À signer", "Signé", "Transmis à la tutelle", "Exécutoire", "Publié", "Abrogé"],
    fields: [sel("nature", "Nature", ["Délibération", "Arrêté municipal", "Décision", "Procès-verbal", "Convocation / réunion"]), txt("session", "Session / séance"), txt("numero_officiel", "N° officiel")] },
  { kind: "actualites", pole: 6, module: "conseil", code: "AC", title: "Actualités et avis à la population", menu: "Actualités et avis",
    subtitle: "Informations de la commune et publication des arrêtés.",
    titleLabel: "Titre", partyLabel: "Auteur", dateLabel: "Date de publication",
    statuses: ["Brouillon", "Publié", "Retiré"], fields: [sel("type", "Type", ["Actualité", "Avis à la population", "Arrêté publié"]), txt("canal", "Canal (affichage, radio, réseaux…)")] },
  { kind: "personnel", pole: 6, module: "personnel", code: "PE", title: "Ressources humaines", menu: "Ressources humaines",
    subtitle: "Agents municipaux, présences, congés et paie.",
    titleLabel: "Motif", partyLabel: "Agent concerné", dateLabel: "Date de début", amountLabel: "Montant (FCFA, si paie)",
    statuses: ["Demandé", "Accordé", "Refusé", "En cours", "Terminé"],
    fields: [sel("nature", "Nature", ["Congé annuel", "Congé maladie", "Absence / présence", "Mission", "Formation", "Paie / prime"]), dt("date_fin", "Date de fin"), txt("service", "Service")] },
  { kind: "archives", pole: 6, module: "archives", code: "AR", title: "Archives et documentation", menu: "Archives et documentation",
    subtitle: "Numérisation et conservation des anciens registres d'état civil et documents officiels.",
    note: "Respectez la réglementation ivoirienne sur les archives avant toute élimination.",
    titleLabel: "Intitulé du fonds / dossier", partyLabel: "Service producteur", dateLabel: "Date de versement",
    statuses: ["Versé", "Numérisé", "Classé", "Communicable", "À éliminer", "Éliminé"],
    fields: [txt("cote", "Cote de classement", true), txt("annees", "Années extrêmes (ex. 2015-2020)"), txt("localisation", "Localisation (salle, étagère)"), sel("conservation", "Durée de conservation", ["5 ans", "10 ans", "30 ans", "Illimitée"])] },
  // ---------- 7. Service domanial ----------
  { kind: "patrimoine", pole: 7, module: "domaine", code: "PA", title: "Patrimoine communal", menu: "Patrimoine communal",
    subtitle: "Inventaire des biens du domaine public et privé de la commune : terrains, bâtiments, marchés, équipements.",
    titleLabel: "Désignation du bien", partyLabel: "Gestionnaire / affectataire", dateLabel: "Date d'acquisition ou d'inscription", amountLabel: "Valeur estimée (FCFA)",
    statuses: ["Inscrit", "En bon état", "À réhabiliter", "Cédé", "Radié"],
    fields: [sel("categorie", "Catégorie", ["Domaine public", "Domaine privé", "Bâtiment administratif", "Marché", "Terrain nu", "Équipement collectif", "Autre"]), txt("localisation", "Localisation"), num("superficie", "Superficie (m²)"), txt("titre", "Titre / référence foncière")] },
  { kind: "lotissements", pole: 7, module: "domaine", code: "LO", title: "Lotissements et attribution de lots", menu: "Lotissements et lots",
    subtitle: "Suivi des lotissements, lots disponibles, demandes et attributions de lots.",
    titleLabel: "Lotissement / lot", partyLabel: "Demandeur ou attributaire", dateLabel: "Date de la demande", amountLabel: "Montant dû (FCFA)",
    statuses: ["Demande reçue", "Enquête", "Commission", "Attribué", "Refusé", "Annulé"],
    fields: [txt("lotissement", "Lotissement / quartier"), txt("ilot", "Îlot"), txt("lot", "N° de lot"), num("superficie", "Superficie (m²)"), sel("etape", "Pièce", ["Lettre d'attribution", "Attestation d'attribution", "Autre"], false)] },
  { kind: "attestations_foncieres", pole: 7, module: "domaine", code: "AF", title: "Attestations villageoises et foncières", menu: "Attestations foncières",
    subtitle: "Attestations villageoises, attestations de propriété coutumière, avis de la chefferie.",
    titleLabel: "Objet / terrain concerné", partyLabel: "Demandeur", dateLabel: "Date de la demande",
    statuses: ["Reçue", "Avis de la chefferie", "Visite de terrain", "Délivrée", "Rejetée"],
    fields: [txt("village", "Village / campement"), txt("chef", "Chef de village / de terre consulté"), txt("limites", "Limites / voisins"), num("superficie", "Superficie (m²)")] },
  { kind: "litiges_fonciers", pole: 7, module: "domaine", code: "LF", title: "Litiges fonciers et bornage", menu: "Litiges et bornage",
    subtitle: "Conflits de limites, bornage, médiation entre parties et transmission aux autorités compétentes.",
    titleLabel: "Objet du litige", partyLabel: "Plaignant", dateLabel: "Date du dépôt",
    statuses: ["Déposé", "Convocation", "Médiation", "Concilié", "Transmis à l'autorité", "Clos"],
    fields: [txt("partie_adverse", "Partie adverse"), txt("localisation", "Localisation / village"), sel("type", "Nature", ["Conflit de limites", "Double attribution", "Occupation illégale", "Bornage demandé", "Autre"]), dt("date_audience", "Date de convocation / médiation")] },
  { kind: "location_biens", pole: 7, module: "domaine", code: "LB", title: "Location des biens communaux", menu: "Location des biens communaux",
    subtitle: "Boutiques, étals, salles, terrains et autres biens loués par la commune.",
    titleLabel: "Bien loué", partyLabel: "Locataire", dateLabel: "Date de début", amountLabel: "Loyer (FCFA)",
    statuses: ["Demande", "Contrat signé", "En cours", "Impayé", "Résilié", "Terminé"],
    fields: [sel("bien", "Type de bien", ["Boutique", "Étal / hangar", "Salle", "Terrain", "Autre"]), dt("date_fin", "Date de fin"), sel("periodicite", "Périodicité", ["Mensuelle", "Trimestrielle", "Annuelle", "Ponctuelle"]), txt("contrat", "N° de contrat")] },

];

export const registreByKind = (k: string) => REGISTRES.find((r) => r.kind === k);
