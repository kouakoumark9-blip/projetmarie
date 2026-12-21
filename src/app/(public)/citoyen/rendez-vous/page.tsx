import Link from "next/link";
import { RdvForm } from "@/components/citoyen-forms";

export const dynamic = "force-dynamic";

export default async function Page() {

  return (
    <>
      <Link href="/citoyen" className="text-sm text-slate-500 hover:text-orange-text">← Accueil du portail</Link>
      <h1 className="mt-1 text-2xl font-bold text-slate-950">Prendre rendez-vous</h1>
      <p className="mb-5 text-slate-600">Demandez une audience ou réservez la salle des mariages. La mairie confirmera votre demande.</p>
      <RdvForm />
    </>
  );
}
