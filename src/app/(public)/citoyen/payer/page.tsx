import Link from "next/link";
import { PaiementForm } from "@/components/citoyen-forms";

export const dynamic = "force-dynamic";

export default async function Page() {

  return (
    <>
      <Link href="/citoyen" className="text-sm text-slate-500 hover:text-orange-text">← Accueil du portail</Link>
      <h1 className="mt-1 text-2xl font-bold text-slate-950">Payer mes taxes</h1>
      <p className="mb-5 text-slate-600">Établissez un avis de paiement. Le règlement s&apos;effectue auprès de la Régie de la mairie.</p>
      <><p className="mb-5 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">Aucun paiement n&apos;est pris sur ce site. Présentez votre numéro de référence à la Régie pour régler et recevoir votre quittance.</p><PaiementForm /></>
    </>
  );
}
