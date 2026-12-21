import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Actualités, avis et arrêtés publiés : seuls les champs destinés au public sont lus. */
export default async function Actualites() {
  const [news, conseil] = await Promise.all([
    db().select("records", { eq: { kind: "actualites", status: "Publié" }, order: { col: "entry_date", asc: false } }),
    db().select("records", { eq: { kind: "conseil", status: "Publié" }, order: { col: "entry_date", asc: false } }),
  ]);
  return (
    <>
      <Link href="/citoyen" className="text-sm text-slate-500 hover:text-orange-text">← Accueil du portail</Link>
      <h1 className="mt-1 text-2xl font-bold text-slate-950">Actualités et arrêtés</h1>
      <p className="mb-5 text-slate-600">Les informations officielles de la commune.</p>
      <Section title="Actualités et avis à la population" empty="Aucune actualité publiée pour le moment." items={news.map((r) => ({ id: r.id, date: r.entry_date, title: r.title, tag: r.data.type ?? "Actualité", text: r.notes }))} />
      <Section title="Délibérations et arrêtés municipaux" empty="Aucun texte publié pour le moment." items={conseil.map((r) => ({ id: r.id, date: r.entry_date, title: r.title, tag: [r.data.nature, r.data.numero_officiel].filter(Boolean).join(" n° "), text: r.notes }))} />
    </>
  );
}

function Section({ title, empty, items }: { title: string; empty: string; items: { id: string; date: string; title: string; tag: string; text: string | null }[] }) {
  return (
    <section className="mb-6 rounded-md border border-slate-300">
      <h2 className="bg-marine px-4 py-2 font-semibold text-slate-950">{title}</h2>
      {items.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">{empty}</p> : (
        <ul className="divide-y divide-slate-100">{items.map((i) => (
          <li key={i.id} className="p-4"><p className="text-xs text-slate-500">{fmtDate(i.date)}{i.tag && ` · ${i.tag}`}</p><p className="font-semibold">{i.title}</p>{i.text && <p className="mt-1 text-sm text-slate-600">{i.text}</p>}</li>))}</ul>
      )}
    </section>
  );
}
