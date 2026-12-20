import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DbAdapter, Query } from "./adapter";
import type { Tables } from "./types";

const BUCKET = "nzahia-files";
const PAGE = 1000;

/** Adaptateur Supabase (clé service, côté serveur uniquement). */
export function createSupabaseAdapter(url: string, serviceKey: string): DbAdapter {
  const sb: SupabaseClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async select(table, q: Query = {}) {
      const rows: unknown[] = [];
      const max = q.limit ?? Infinity;
      for (let from = 0; rows.length < max; from += PAGE) {
        let query = sb.from(table).select("*");
        if (!q.includeDeleted) query = query.is("deleted_at", null);
        for (const [k, v] of Object.entries(q.eq ?? {})) {
          query = v === null ? query.is(k, null) : query.eq(k, v as never);
        }
        const o = q.order ?? { col: "created_at", asc: false };
        query = query.order(o.col, { ascending: !!o.asc });
        const size = Math.min(PAGE, max - rows.length);
        const { data, error } = await query.range(from, from + size - 1);
        if (error) throw new Error(`[${table}] ${error.message}`);
        rows.push(...(data ?? []));
        if (!data || data.length < size) break;
      }
      return rows as never;
    },
    async get(table, id) {
      const { data, error } = await sb.from(table).select("*").eq("id", id).is("deleted_at", null).maybeSingle();
      if (error) throw new Error(`[${table}] ${error.message}`);
      return (data ?? null) as never;
    },
    async insert(table, values, createdBy) {
      const { data, error } = await sb.from(table).insert({ ...values, created_by: createdBy }).select("*").single();
      if (error) throw Object.assign(new Error(`[${table}] ${error.message}`), { code: error.code });
      return data as never;
    },
    async update(table, id, patch) {
      const { data, error } = await sb.from(table)
        .update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
      if (error) throw new Error(`[${table}] ${error.message}`);
      return data as never;
    },
    async softDelete(table, id) {
      const { error } = await sb.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw new Error(`[${table}] ${error.message}`);
    },
    async putFile(path, data, contentType) {
      const { error } = await sb.storage.from(BUCKET).upload(path, data, { contentType, upsert: true });
      if (error) throw new Error(`[storage] ${error.message}`);
    },
    async getFile(path) {
      const { data, error } = await sb.storage.from(BUCKET).download(path);
      if (error || !data) return null;
      return { data: Buffer.from(await data.arrayBuffer()), contentType: data.type || "application/octet-stream" };
    },
    async removeFile(path) {
      await sb.storage.from(BUCKET).remove([path]);
    },
  } satisfies DbAdapter;
}

export type { Tables };
