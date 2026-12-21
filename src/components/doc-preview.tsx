"use client";
import * as React from "react";
import { Download, Eye } from "lucide-react";

/** Volet « Prévisualisation » : affiche la pièce choisie (PDF / image) sans quitter le dossier. */
export function DocPreview({ docs }: { docs: { id: string; name: string; mime: string | null }[] }) {
  const [id, setId] = React.useState(docs[0]?.id ?? "");
  const d = docs.find((x) => x.id === id);
  return (
    <div className="overflow-hidden rounded-md border border-slate-300 bg-white">
      <div className="flex items-center gap-2 bg-marine px-4 py-2 text-sm font-semibold text-slate-950"><Eye className="size-4" /> Prévisualisation</div>
      {!d ? <p className="p-6 text-center text-sm text-slate-500">Aucun document à prévisualiser. Ajoutez des pièces dans l&apos;onglet Documents.</p> : (
        <>
          <div className="flex items-center gap-2 border-b border-slate-200 p-2">
            <select value={id} onChange={(e) => setId(e.target.value)} className="h-9 min-w-0 flex-1 rounded-sm border border-slate-300 bg-white px-2 text-sm" aria-label="Document">
              {docs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <a href={`/api/files/${d.id}?download=1`} className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-slate-300 px-3 text-sm hover:bg-slate-50"><Download className="size-4" /> Télécharger</a>
          </div>
          {d.mime?.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/files/${d.id}`} alt={d.name} className="max-h-[70vh] w-full bg-slate-100 object-contain" />
          ) : (
            <iframe key={d.id} src={`/api/files/${d.id}`} title={d.name} className="h-[70vh] w-full bg-slate-100" />
          )}
        </>
      )}
    </div>
  );
}
