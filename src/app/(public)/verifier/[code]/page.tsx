import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ensureBootstrap } from "@/lib/bootstrap";
import { fmtDate } from "@/lib/utils";
import { registreByKind } from "@/lib/registres";
import { BadgeCheck, ShieldX } from "lucide-react";

export const dynamic = "force-dynamic";

/** Vérification d'authenticité d'un document officiel (QR code). Identité du titulaire masquée. */
export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await ensureBootstrap();
  const settings = await getSettings();
  const doc = (await db().select("documents", { eq: { verification_code: code }, limit: 1 }))[0];
  const rec = doc ? null : (await db().select("records", { eq: { verif_code: code }, limit: 1 }))[0];
  const req = doc?.request_id ? await db().get("requests", doc.request_id) : null;
  const cit = req ? await db().get("citizens", req.citizen_id) : null;
  const mask = (s?: string) => (s ? `${s[0]}${"*".repeat(Math.max(2, s.length - 1))}` : "—");
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-4">
      <div className="w-full rounded-lg bg-white p-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-tehini.png" alt="Blason de la commune de Téhini" className="mx-auto mb-2 h-16 w-auto" /><p className="text-xs font-semibold uppercase tracking-wider text-orange-text">{settings.commune_name}</p>
        {rec ? (<>
          <BadgeCheck className="mx-auto mt-4 size-14 text-ok" />
          <h1 className="mt-2 text-lg font-bold text-ok">Document authentique</h1>
          <dl className="mt-4 space-y-2 text-left text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">N° du document</dt><dd className="font-mono font-semibold">{rec.reference}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Délivré le</dt><dd>{fmtDate(rec.issued_at ?? rec.created_at)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Type</dt><dd>{registreByKind(rec.kind)?.menu ?? "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Titulaire</dt><dd>{rec.party ? mask(rec.party.split(" ")[0]) : "—"}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-slate-400">Comparez ces informations avec le document présenté.</p>
        </>) : doc ? (<>
          <BadgeCheck className="mx-auto mt-4 size-14 text-ok" />
          <h1 className="mt-2 text-lg font-bold text-ok">Document authentique</h1>
          <dl className="mt-4 space-y-2 text-left text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">N° du document</dt><dd className="font-mono font-semibold">{doc.reference}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Délivré le</dt><dd>{fmtDate(doc.created_at)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Titulaire</dt><dd>{mask(cit?.last_name)} {mask(cit?.first_names.split(" ")[0])}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-slate-400">Comparez ces informations avec le document présenté.</p>
        </>) : (<><ShieldX className="mx-auto mt-4 size-14 text-danger" /><h1 className="mt-2 text-lg font-bold text-danger">Document non reconnu</h1><p className="text-sm text-slate-500">Ce code ne correspond à aucun document délivré par la mairie.</p></>)}
      </div>
    </main>
  );
}
