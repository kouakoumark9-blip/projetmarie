import Link from "next/link";
import { db } from "@/lib/db";
import { ensureBootstrap } from "@/lib/bootstrap";
import { DemarcheForm } from "@/components/citoyen-forms";

export const dynamic = "force-dynamic";

export default async function Page() {
  await ensureBootstrap();
  const types = (await db().select("request_types", { order: { col: "label", asc: true } })).filter((t) => t.active).map((t) => ({ id: t.id, label: t.label }));
  return (
    <>
      <Link href="/citoyen" className="text-sm text-slate-500 hover:text-orange-text">← Accueil du portail</Link>
      <h1 className="mt-1 text-2xl font-bold text-slate-950">Mes démarches</h1>
      <p className="mb-5 text-slate-600">Déposez votre demande en ligne. Vous serez informé du moment où présenter vos pièces au guichet.</p>
      <DemarcheForm types={types} />
    </>
  );
}
