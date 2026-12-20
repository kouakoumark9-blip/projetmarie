import type { CircuitStep, RequestStatus } from "./db/types";

/** Statut à afficher quand l'étape `idx` du circuit est en attente de traitement. */
export function statusForStep(circuit: CircuitStep[], idx: number): RequestStatus {
  if (idx >= circuit.length) return "valide";
  return circuit[idx].kind === "validation" ? "en_attente_validation" : "en_cours";
}

/** Après un avis favorable à l'étape `idx` : étape et statut suivants. */
export function advance(circuit: CircuitStep[], idx: number): { current_step: number; status: RequestStatus } {
  const next = idx + 1;
  return { current_step: next, status: statusForStep(circuit, next) };
}

/** Un dossier est en retard si l'échéance est dépassée et qu'il n'est pas terminé. */
export function isOverdue(r: { due_date: string | null; status: RequestStatus }, today: string): boolean {
  return !!r.due_date && r.due_date < today && !["remis", "cloture", "rejete"].includes(r.status);
}
