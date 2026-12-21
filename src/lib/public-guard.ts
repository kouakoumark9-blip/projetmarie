import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { deviceInfo } from "./session";

const hits = new Map<string, number[]>();
const LIMIT = 8;                 // dépôts par heure et par adresse
const WINDOW = 60 * 60 * 1000;

/** Protège les formulaires publics : champ piège anti-robot + limite de dépôts par adresse IP. */
export async function publicGuard(honeypot?: string) {
  if (honeypot) throw new Error("Envoi refusé.");
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (list.length >= LIMIT) throw new Error("Trop de dépôts depuis cet appareil. Réessayez plus tard ou présentez-vous à la mairie.");
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
}

/** Journal d'audit des dépôts du portail citoyen. */
export async function portalAudit(action: "creation", entity: string, id: string, ref: string) {
  try {
    await db().insert("audit_logs", { action, entity, entity_id: id, entity_ref: ref, agent_id: null, agent_name: "Portail citoyen", device: await deviceInfo(), details: null }, null);
  } catch (e) { console.error("[audit-portail]", e); }
}
