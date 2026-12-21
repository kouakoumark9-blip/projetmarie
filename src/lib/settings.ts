import "server-only";
import { db } from "./db";

/** Réglages applicatifs (table settings, une ligne par clé). */
export interface AppSettings {
  app_name: string;
  commune_name: string;
  commune_header: string; // lignes d'en-tête des documents (une par ligne)
  mayor_name: string;
  visas: string; // visas juridiques des arrêtés / délibérations (un par ligne)
  address: string;
  phone: string;
  ref_prefix: string;
  public_base_url: string;
  logo_path: string;
  signature_path: string;
  pin_enabled: boolean;
  pin_hash: string;
  pin_minutes: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  app_name: "Mairie de Téhini",
  commune_name: "Commune de Téhini",
  commune_header: "RÉPUBLIQUE DE CÔTE D'IVOIRE\nUnion – Discipline – Travail\nRégion du Bounkani – Commune de Téhini",
  mayor_name: "",
  visas: "",
  address: "",
  phone: "",
  ref_prefix: "TEH",
  public_base_url: "",
  logo_path: "",
  signature_path: "",
  pin_enabled: false,
  pin_hash: "",
  pin_minutes: 5,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db().select("settings");
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out as unknown as AppSettings;
}

export async function saveSettings(patch: Partial<AppSettings>, agentId: string | null) {
  const rows = await db().select("settings");
  for (const [key, value] of Object.entries(patch)) {
    const ex = rows.find((r) => r.key === key);
    if (ex) await db().update("settings", ex.id, { value });
    else await db().insert("settings", { key, value }, agentId);
  }
}
