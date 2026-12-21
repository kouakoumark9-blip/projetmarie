/**
 * Types des tables. Chaque enregistrement possède : id, created_at, updated_at,
 * created_by (id de l'agent) et deleted_at (suppression logique).
 */
export interface BaseRow {
  id: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  deleted_at: string | null;
}

export type Role = "accueil" | "agent" | "chef" | "sg" | "maire" | "admin";

export interface Agent extends BaseRow {
  /** Réservé à l'authentification future (Supabase Auth user id). */
  user_id: string | null;
  name: string;
  function_title: string;
  service_id: string | null;
  role: Role;
  active: boolean;
}

export interface Service extends BaseRow {
  code: string;
  name: string;
  active: boolean;
}

export interface Citizen extends BaseRow {
  last_name: string;
  first_names: string;
  phone: string | null;
  email: string | null;
  id_type: string | null;
  id_number: string | null;
  birth_date: string | null;
  birth_place: string | null;
  address: string | null;
}

/** Étape d'un circuit de validation. */
export interface CircuitStep {
  role: Role;
  label: string;
  /** "traitement" = instruction ; "validation" = avis/décision. */
  kind: "traitement" | "validation";
}

export interface RequestType extends BaseRow {
  code: string;
  label: string;
  service_id: string | null;
  circuit: CircuitStep[];
  delay_days: number;
  produces_document: boolean;
  template_id: string | null;
  active: boolean;
}

export type RequestStatus =
  | "recu" | "a_completer" | "en_cours" | "en_attente_validation"
  | "valide" | "rejete" | "pret_a_remettre" | "remis" | "cloture";

export type Priority = "basse" | "normale" | "haute" | "urgente";

export interface RequestRow extends BaseRow {
  reference: string;
  year: number;
  seq: number;
  citizen_id: string;
  type_id: string;
  service_id: string | null;
  priority: Priority;
  due_date: string | null;
  status: RequestStatus;
  subject: string | null;
  description: string | null;
  current_step: number;
  tracking_code: string;
  delivered_at: string | null;
  delivered_by: string | null;
  closed_at: string | null;
  archived: boolean;
  assigned_to: string | null;
}

/** Étapes du circuit, commentaires et événements d'un dossier. */
export interface RequestStep extends BaseRow {
  request_id: string;
  kind: "step" | "comment" | "event";
  step_index: number | null;
  step_label: string | null;
  role: Role | null;
  state: "pending" | "done" | null;
  decision: "favorable" | "defavorable" | "complements" | null;
  comment: string | null;
  agent_id: string | null;
  agent_name: string | null;
  acted_at: string | null;
}

export interface DocumentRow extends BaseRow {
  name: string;
  kind: "piece" | "officiel" | "courrier" | "autre";
  doc_type: string | null;
  request_id: string | null;
  mail_id: string | null;
  service_id: string | null;
  year: number;
  reference: string | null;
  verification_code: string | null;
  storage_path: string | null;
  mime: string | null;
  size: number | null;
  template_id: string | null;
  delivered_at: string | null;
  delivered_by: string | null;
  archived: boolean;
}

export type MailStatus = "recu" | "affecte" | "en_traitement" | "repondu" | "envoye" | "archive";

export interface MailRow extends BaseRow {
  direction: "entrant" | "sortant";
  reference: string;
  year: number;
  seq: number;
  mail_date: string;
  correspondent: string;
  subject: string;
  service_id: string | null;
  priority: Priority;
  status: MailStatus;
  assigned_to: string | null;
  response: string | null;
  linked_mail_id: string | null;
  request_id: string | null;
  sent_date: string | null;
  notes: string | null;
}

export interface AuditLog extends BaseRow {
  action: string;
  entity: string;
  entity_id: string | null;
  entity_ref: string | null;
  agent_id: string | null;
  agent_name: string | null;
  device: string | null;
  details: Record<string, unknown> | null;
}

export interface SettingRow extends BaseRow {
  key: string;
  value: unknown;
}

export interface DocumentTemplate extends BaseRow {
  code: string;
  name: string;
  title: string;
  body: string;
  active: boolean;
}

/** Entrée de registre générique (les registres des 6 pôles du référentiel : voir src/lib/registres.ts). */
export interface RecordRow extends BaseRow {
  kind: string;
  reference: string;
  year: number;
  seq: number;
  entry_date: string;
  title: string;
  party: string | null;
  amount: number | null;
  status: string;
  notes: string | null;
  data: Record<string, string>;
  /** Code du QR d'authentification, créé à la première délivrance d'un document. */
  verif_code: string | null;
  issued_at: string | null;
}

export interface Tables {
  records: RecordRow;
  agents: Agent;
  services: Service;
  citizens: Citizen;
  requests: RequestRow;
  request_steps: RequestStep;
  request_types: RequestType;
  documents: DocumentRow;
  mails: MailRow;
  audit_logs: AuditLog;
  settings: SettingRow;
  document_templates: DocumentTemplate;
}
export type TableName = keyof Tables;
export const TABLE_NAMES: TableName[] = [
  "agents", "services", "citizens", "request_types", "requests", "request_steps",
  "documents", "mails", "audit_logs", "settings", "document_templates", "records",
];
