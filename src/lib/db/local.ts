import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { DbAdapter, Query } from "./adapter";
import type { BaseRow, TableName } from "./types";
import { TABLE_NAMES } from "./types";

/**
 * Adaptateur LOCAL (fichiers JSON dans .data/) — uniquement pour le développement
 * et les tests sans Supabase. Jamais utilisé en production.
 */
export function createLocalAdapter(dir = path.join(process.cwd(), ".data")): DbAdapter {
  const dbFile = path.join(dir, "db.json");
  const filesDir = path.join(dir, "files");
  fs.mkdirSync(filesDir, { recursive: true });

  type Store = Record<string, BaseRow[]>;
  const load = (): Store => {
    try { return JSON.parse(fs.readFileSync(dbFile, "utf8")); } catch { return {}; }
  };
  const save = (s: Store) => fs.writeFileSync(dbFile, JSON.stringify(s));
  const rows = (s: Store, t: TableName) => (s[t] ??= []);
  const safe = (p: string) => path.join(filesDir, p.replace(/[^a-zA-Z0-9._-]/g, "_"));
  void TABLE_NAMES;

  return {
    async select(table, q: Query = {}) {
      const s = load();
      let out = rows(s, table).filter((r) => q.includeDeleted || !r.deleted_at);
      for (const [k, v] of Object.entries(q.eq ?? {})) out = out.filter((r) => ((r as never)[k] ?? null) === v);
      const o = q.order ?? { col: "created_at", asc: false };
      out = [...out].sort((a, b) => {
        const x = (a as never)[o.col] as string | number, y = (b as never)[o.col] as string | number;
        return (x > y ? 1 : x < y ? -1 : 0) * (o.asc ? 1 : -1);
      });
      return (q.limit ? out.slice(0, q.limit) : out) as never;
    },
    async get(table, id) {
      return (rows(load(), table).find((r) => r.id === id && !r.deleted_at) ?? null) as never;
    },
    async insert(table, values, createdBy) {
      const s = load();
      const now = new Date().toISOString();
      const row = { id: randomUUID(), created_at: now, updated_at: now, created_by: createdBy, deleted_at: null, ...values } as unknown as BaseRow;
      // Unicité (year, seq) pour requests et mails, comme les index SQL.
      if (table === "requests" || table === "mails") {
        const r = row as unknown as { year: number; seq: number; direction?: string };
        if (rows(s, table).some((x) => { const y = x as unknown as typeof r; return y.year === r.year && y.seq === r.seq && y.direction === r.direction; })) {
          throw Object.assign(new Error("duplicate"), { code: "23505" });
        }
      }
      if (table === "settings" && rows(s, table).some((x) => !x.deleted_at && (x as unknown as { key: string }).key === (row as unknown as { key: string }).key)) {
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }
      rows(s, table).push(row);
      save(s);
      return row as never;
    },
    async update(table, id, patch) {
      const s = load();
      const r = rows(s, table).find((x) => x.id === id);
      if (!r) throw new Error(`[${table}] introuvable`);
      Object.assign(r, patch, { updated_at: new Date().toISOString() });
      save(s);
      return r as never;
    },
    async softDelete(table, id) {
      const s = load();
      const r = rows(s, table).find((x) => x.id === id);
      if (r) { r.deleted_at = new Date().toISOString(); save(s); }
    },
    async putFile(p, data, contentType) {
      fs.writeFileSync(safe(p), data);
      fs.writeFileSync(safe(p) + ".type", contentType);
    },
    async getFile(p) {
      try {
        return { data: fs.readFileSync(safe(p)), contentType: fs.readFileSync(safe(p) + ".type", "utf8") };
      } catch { return null; }
    },
    async removeFile(p) {
      try { fs.unlinkSync(safe(p)); } catch { /* ignore */ }
    },
  };
}
