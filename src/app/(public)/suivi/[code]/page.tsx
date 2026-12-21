import { db } from "@/lib/db";
import { STATUS } from "@/lib/constants";
import { getSettings } from "@/lib/settings";
import { ensureBootstrap } from "@/lib/bootstrap";
import { fmtDate } from "@/lib/utils";
import { CheckCircle2, SearchX } from "lucide-react";

export const dynamic = "force-dynamic";

/** Page publique de suivi (cible du QR code du reçu) : AUCUNE donnée personnelle. */
export default async function TrackPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await ensureBootstrap();
  const [settings, rows] = await Promise.all([getSettings(), db().select("requests", { eq: { tracking_code: code }, limit: 1 })]);
  const r = rows[0];
  const type = r ? await db().get("request_types", r.type_id) : null;
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-4">
      <div className="w-full rounded-lg bg-white p-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-tehini.png" alt="Blason de la commune de Téhini" className="mx-auto mb-2 h-16 w-auto" /><p className="text-xs font-semibold uppercase tracking-wider text-orange-text">{settings.app_name}</p>
        {r ? (<>
          <CheckCircle2 className="mx-auto mt-4 size-12 text-ok" />
          <h1 className="mt-2 text-lg font-bold">Suivi de votre demande</h1>
          <p className="mt-3 font-mono text-xl font-bold text-orange-text">{r.reference}</p>
          <p className="text-slate-600">{type?.label}</p>
          <span className={`mt-4 inline-block rounded-full px-4 py-1.5 text-sm font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
          <p className="mt-4 text-sm text-slate-500">Déposée le {fmtDate(r.created_at)} · Échéance prévue le {fmtDate(r.due_date)}</p>
          {r.status === "pret_a_remettre" && <p className="mt-4 rounded-md bg-emerald-50 p-3 text-sm font-medium text-emerald-800">Votre document est prêt : présentez-vous au guichet avec votre reçu et votre pièce d&apos;identité.</p>}
        </>) : (<><SearchX className="mx-auto mt-4 size-12 text-slate-400" /><h1 className="mt-2 text-lg font-bold">Demande introuvable</h1><p className="text-sm text-slate-500">Vérifiez le QR code de votre reçu.</p></>)}
      </div>
    </main>
  );
}
