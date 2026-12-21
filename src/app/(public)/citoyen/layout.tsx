import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function CitoyenLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b-4 border-emblem-orange bg-white text-slate-950 shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/citoyen" className="flex items-center gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-tehini.png" alt="Blason de la commune de Téhini" className="size-16 object-contain" /><span className="text-lg font-bold">{s.app_name}</span></Link>
          <span className="ml-auto hidden text-sm text-slate-900 sm:block">Portail des citoyens</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-5xl border-t border-slate-200 px-4 py-4 text-xs text-slate-500">
        {s.commune_name} — Vos données personnelles servent uniquement au traitement de votre demande.
      </footer>
    </div>
  );
}
