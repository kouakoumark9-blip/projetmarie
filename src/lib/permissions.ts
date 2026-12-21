import type { Role } from "./db/types";

export type Module = "dashboard" | "demandes" | "courrier" | "dossiers" | "documents" | "rapports" | "agents" | "parametres"
  | "etat_civil" | "recettes" | "domaine" | "conseil" | "personnel" | "technique" | "social" | "police" | "archives";

const ALL: Role[] = ["accueil", "agent", "chef", "sg", "maire", "admin"];

/** Menus visibles par rôle. */
export const MODULE_ACCESS: Record<Module, Role[]> = {
  dashboard: ALL,
  demandes: ALL,
  courrier: ["accueil", "agent", "chef", "sg", "maire", "admin"],
  dossiers: ALL,
  documents: ALL,
  rapports: ["chef", "sg", "maire", "admin"],
  agents: ["admin"],
  parametres: ["admin"],
  etat_civil: ["accueil", "agent", "chef", "sg", "maire", "admin"],
  recettes: ["chef", "sg", "maire", "admin"],
  domaine: ["agent", "chef", "sg", "maire", "admin"],
  conseil: ["chef", "sg", "maire", "admin"],
  personnel: ["sg", "maire", "admin"],
  technique: ["agent", "chef", "sg", "maire", "admin"],
  social: ["agent", "chef", "sg", "maire", "admin"],
  police: ["agent", "chef", "sg", "maire", "admin"],
  archives: ["chef", "sg", "maire", "admin"],
};

/** Actions autorisées par rôle (appliquées aussi côté serveur). */
export const ACTION_ACCESS = {
  createRequest: ["accueil", "agent", "chef", "admin"],
  editRequest: ["accueil", "chef", "admin"],
  generateDocument: ["accueil", "agent", "chef", "admin"],
  deliver: ["accueil", "admin"],
  close: ["accueil", "chef", "sg", "admin"],
  archive: ["chef", "sg", "admin"],
  createMail: ["accueil", "agent", "chef", "sg", "admin"],
  assignMail: ["chef", "sg", "maire", "admin"],
  treatMail: ["agent", "chef", "sg", "maire", "admin"],
  uploadDocument: ALL,
  manageSettings: ["admin"],
  manageAgents: ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type ActionName = keyof typeof ACTION_ACCESS;

export function can(role: Role | undefined, action: ActionName): boolean {
  return !!role && (ACTION_ACCESS[action] as readonly Role[]).includes(role);
}
export function canSee(role: Role | undefined, m: Module): boolean {
  return !!role && MODULE_ACCESS[m].includes(role);
}
