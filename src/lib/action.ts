import { PermissionError } from "./session";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/** Enveloppe de server action : renvoie des erreurs lisibles au lieu de planter. */
export async function safe<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof PermissionError) return { ok: false, error: e.message };
    if (e instanceof Error && e.name === "ZodError") {
      const issues = (e as unknown as { issues: { message: string; path: (string | number)[] }[] }).issues;
      return { ok: false, error: issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; ") };
    }
    console.error("[action]", e);
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inattendue." };
  }
}
