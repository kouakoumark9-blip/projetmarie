import Link from "next/link";
import { SignalForm } from "@/components/citoyen-forms";

export const dynamic = "force-dynamic";

export default async function Page() {

  return (
    <>
      <Link href="/citoyen" className="text-sm text-slate-500 hover:text-orange-text">← Accueil du portail</Link>
      <h1 className="mt-1 text-2xl font-bold text-slate-950">Signaler un problème</h1>
      <p className="mb-5 text-slate-600">Aidez la commune à intervenir vite : indiquez le lieu précis du problème.</p>
      <SignalForm />
    </>
  );
}
