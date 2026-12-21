import "server-only";
import { db } from "./db";
import { getSettings } from "./settings";

const pad = (n: number) => String(n).padStart(3, "0");

/** Numérotation annuelle : cherche le plus grand n° de l'année puis tente l'insertion (retry si doublon). */
export async function insertWithReference<T extends "requests" | "mails" | "records">(
  table: T,
  code: string,
  extraEq: Record<string, unknown>,
  build: (ref: string, year: number, seq: number) => object,
  createdBy: string | null,
) {
  const year = new Date().getUTCFullYear();
  const { ref_prefix } = await getSettings();
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await db().select(table, { eq: { year, ...extraEq }, order: { col: "seq", asc: false }, limit: 1, includeDeleted: true });
    const seq = ((last[0] as unknown as { seq?: number })?.seq ?? 0) + 1;
    const ref = `${ref_prefix}-${code}-${year}-${pad(seq)}`;
    try {
      return await db().insert(table, build(ref, year, seq) as never, createdBy);
    } catch (e) {
      const c = (e as { code?: string }).code;
      if (c !== "23505") throw e;
    }
  }
  throw new Error("Impossible de générer une référence unique, réessayez.");
}

export async function nextDocReference(): Promise<string> {
  const year = new Date().getUTCFullYear();
  const { ref_prefix } = await getSettings();
  const docs = (await db().select("documents", { includeDeleted: true })).filter((d) => d.kind === "officiel" && d.year === year);
  return `${ref_prefix}-DOC-${year}-${pad(docs.length + 1)}`;
}

export function randomCode(len = 10): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (const b of bytes) out += chars[b % chars.length];
  return out;
}
