"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import type { ActionResult } from "@/lib/action";

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: "ok" | "err"; text: string };
const ToastCtx = React.createContext<(kind: Toast["kind"], text: string) => void>(() => {});
export const useToast = () => React.useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<Toast[]>([]);
  const push = React.useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === "err" ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex max-w-lg items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.kind === "ok" ? "bg-ok text-white" : "bg-danger text-white"}`}>
            {t.kind === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <XCircle className="mt-0.5 size-4 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Exécute une server action avec état de chargement, toast et rafraîchissement. */
export function useRun() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = React.useTransition();
  const run = React.useCallback(<T,>(fn: () => Promise<ActionResult<T>>, okMsg?: string, after?: (d?: T) => void) => {
    start(async () => {
      const r = await fn();
      if (r.ok) { if (okMsg) toast("ok", okMsg); after?.(r.data); router.refresh(); }
      else toast("err", r.error);
    });
  }, [router, toast]);
  return { run, pending };
}

/* ---------- Confirmation avant action sensible ---------- */
export function ConfirmButton({ title, message, confirmLabel = "Confirmer", onConfirm, pending, children, ...btn }:
  ButtonProps & { title: string; message: string; confirmLabel?: string; onConfirm: () => void; pending?: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button type="button" disabled={pending} {...btn} onClick={() => setOpen(true)}>
        {pending && <Loader2 className="animate-spin" />}{children}
      </Button>
      {open && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button variant={btn.variant === "danger" ? "danger" : "default"} onClick={() => { setOpen(false); onConfirm(); }}>{confirmLabel}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function Spinner() { return <Loader2 className="size-4 animate-spin" />; }
