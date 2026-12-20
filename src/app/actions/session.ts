"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { safe } from "@/lib/action";
import { AGENT_COOKIE, clearUnlocked, getSession, setUnlocked, verifyPin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";

/** Change le profil actif (mémorisé dans un cookie sur l'appareil). */
export async function setActiveAgent(agentId: string) {
  return safe(async () => {
    const a = await db().get("agents", agentId);
    if (!a || !a.active) throw new Error("Profil introuvable ou désactivé.");
    (await cookies()).set(AGENT_COOKIE, a.id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    revalidatePath("/", "layout");
  });
}

export async function unlockApp(pin: string) {
  return safe(async () => {
    z.string().regex(/^\d{4,6}$/).parse(pin);
    const s = await getSettings();
    if (!s.pin_enabled || !verifyPin(pin, s.pin_hash)) throw new Error("Code PIN incorrect.");
    await setUnlocked();
    revalidatePath("/", "layout");
  });
}

export async function lockApp() {
  return safe(async () => {
    const s = await getSession();
    await clearUnlocked();
    await audit(s, "verrouillage", "application", null, null);
    revalidatePath("/", "layout");
  });
}
