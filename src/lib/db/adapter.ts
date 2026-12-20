import type { Tables, TableName } from "./types";

export interface Query {
  eq?: Record<string, unknown>;
  order?: { col: string; asc?: boolean };
  limit?: number;
  /** Inclure les enregistrements supprimés logiquement. */
  includeDeleted?: boolean;
}

/**
 * Couche d'accès isolée : tout le code applicatif passe par cette interface.
 * Pour ajouter une vraie authentification ou changer de base, seul ce module change.
 */
export interface DbAdapter {
  select<K extends TableName>(table: K, q?: Query): Promise<Tables[K][]>;
  get<K extends TableName>(table: K, id: string): Promise<Tables[K] | null>;
  insert<K extends TableName>(table: K, values: Partial<Tables[K]>, createdBy: string | null): Promise<Tables[K]>;
  update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>): Promise<Tables[K]>;
  softDelete(table: TableName, id: string): Promise<void>;
  putFile(path: string, data: Buffer, contentType: string): Promise<void>;
  getFile(path: string): Promise<{ data: Buffer; contentType: string } | null>;
  removeFile(path: string): Promise<void>;
}
