import "server-only";
import { db } from "./db";
import { deviceInfo, type Session } from "./session";

export type AuditAction =
  | "creation" | "consultation" | "modification" | "validation" | "rejet"
  | "remise" | "cloture" | "archivage" | "suppression" | "export" | "parametres" | "verrouillage";

/** Journal d'audit : profil actif, date (created_at) et appareil. N'échoue jamais bruyamment. */
export async function audit(
  s: Session,
  action: AuditAction,
  entity: string,
  entityId: string | null,
  entityRef: string | null,
  details?: Record<string, unknown>,
) {
  try {
    await db().insert("audit_logs", {
      action, entity, entity_id: entityId, entity_ref: entityRef,
      agent_id: s.agent.id, agent_name: s.agent.name,
      device: await deviceInfo(), details: details ?? null,
    }, s.agent.id);
  } catch (e) {
    console.error("[audit]", e);
  }
}
