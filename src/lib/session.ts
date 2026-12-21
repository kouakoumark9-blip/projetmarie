import "server-only";
import { cookies, headers } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import type { Agent, Role } from "./db/types";
import { getSettings } from "./settings";
import { ensureBootstrap } from "./bootstrap";
import { ACTION_ACCESS, can, type ActionName } from "./permissions";

/**
 * Session SANS login : le "profil actif" est choisi par l'utilisateur dans l'en-tête
 * et mémorisé dans un cookie (id de l'agent). Cette couche est isolée : pour brancher
 * une vraie authentification (Supabase Auth), il suffit de réécrire getSession()
 * pour qu'elle déduise l'agent de agents.user_id.
 */
export const AGENT_COOKIE = "nz_agent";
const UNLOCK_COOKIE = "nz_unlock";

export interface Session { agent: Agent; locked: boolean }

const secret = () => process.env.APP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "tehini-dev-secret";
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
}
export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex"), b = scryptSync(pin, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pose le cookie de déverrouillage (valable 12 h ; le verrouillage par inactivité est géré côté client). */
export async function setUnlocked() {
  const exp = String(Date.now() + 12 * 3600_000);
  (await cookies()).set(UNLOCK_COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 12 * 3600 });
}
export async function clearUnlocked() {
  (await cookies()).delete(UNLOCK_COOKIE);
}
async function isUnlocked(): Promise<boolean> {
  const v = (await cookies()).get(UNLOCK_COOKIE)?.value;
  if (!v) return false;
  const [exp, mac] = v.split(".");
  return !!exp && !!mac && mac === sign(exp) && Number(exp) > Date.now();
}

export async function getSession(): Promise<Session> {
  await ensureBootstrap();
  const settings = await getSettings();
  const locked = settings.pin_enabled && !(await isUnlocked());
  const agents = (await db().select("agents", { order: { col: "created_at", asc: true } })).filter((a) => a.active);
  const wanted = (await cookies()).get(AGENT_COOKIE)?.value;
  const agent = agents.find((a) => a.id === wanted) ?? agents.find((a) => a.role === "admin") ?? agents[0];
  if (!agent) throw new Error("Aucun agent actif : réactivez un administrateur.");
  return { agent, locked };
}

export class PermissionError extends Error {}

/** Pour server actions et routes API : refuse si verrouillé ou si le rôle n'a pas le droit. */
export async function requireSession(action?: ActionName): Promise<Session> {
  const s = await getSession();
  if (s.locked) throw new PermissionError("Application verrouillée : saisissez le code PIN.");
  if (action && !can(s.agent.role, action)) {
    throw new PermissionError(`Action non autorisée pour le profil « ${s.agent.name} » (${s.agent.role}).`);
  }
  return s;
}
export { ACTION_ACCESS };
export type { Role };

/** Appareil à enregistrer dans le journal d'audit. */
export async function deviceInfo(): Promise<string> {
  const h = await headers();
  const ua = h.get("user-agent") ?? "inconnu";
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return `${ua.slice(0, 120)}${ip ? ` | ${ip}` : ""}`;
}

/** URL publique de base (QR codes) : réglage > variable d'env > en-têtes de la requête. */
export async function baseUrl(): Promise<string> {
  const s = await getSettings();
  if (s.public_base_url) return s.public_base_url.replace(/\/$/, "");
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
