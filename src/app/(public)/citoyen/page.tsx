import Link from "next/link";
import { CalendarDays, FileText, Megaphone, Newspaper, Search, Wallet } from "lucide-react";

const TILES = [
  { href: "/citoyen/demarche", icon: FileText, title: "Mes démarches", text: "Extrait de naissance, mariage, légalisation, certificats…" },
  { href: "/citoyen/payer", icon: Wallet, title: "Payer mes taxes", text: "Marché, occupation du domaine public, panneaux, transports, timbres." },
  { href: "/citoyen/signaler", icon: Megaphone, title: "Signaler un problème", text: "Nid-de-poule, lampadaire en panne, ordures, caniveau bouché." },
  { href: "/citoyen/rendez-vous", icon: CalendarDays, title: "Prendre rendez-vous", text: "Audience avec le maire ou réservation de la salle des mariages." },
  { href: "/citoyen/actualites", icon: Newspaper, title: "Actualités et arrêtés", text: "Les informations et les arrêtés publiés par la commune." },
];

export default function CitoyenHome() {
  return (
    <>
      <h1 className="text-2xl font-bold text-slate-950">Bienvenue sur le portail de la mairie</h1>
      <p className="mt-1 text-slate-600">Effectuez vos démarches sans vous déplacer : chaque envoi reçoit un numéro de référence.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map((t) => (
          <Link key={t.href} href={t.href} className="rounded-md border border-slate-300 bg-white hover:border-marine hover:bg-slate-50">
            <div className="flex items-center gap-2 bg-marine px-4 py-2 text-slate-950"><t.icon className="size-5" /><span className="font-semibold">{t.title}</span></div>
            <p className="p-4 text-sm text-slate-600">{t.text}</p>
          </Link>
        ))}
      </div>

      <section className="mt-8 rounded-md border border-slate-300">
        <div className="flex items-center gap-2 bg-marine px-4 py-2 font-semibold text-slate-950"><Search className="size-5" /> Suivre ma démarche</div>
        <form className="flex flex-wrap gap-2 p-4" action="/citoyen/suivre">
          <input name="code" required minLength={6} placeholder="Code de suivi (reçu ou confirmation)" className="h-11 min-w-0 flex-1 rounded-sm border border-slate-300 px-3 text-sm uppercase" />
          <button className="h-11 rounded-sm bg-marine px-5 text-sm font-semibold text-slate-950">Suivre</button>
        </form>
      </section>
    </>
  );
}
