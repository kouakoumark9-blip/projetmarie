"use client";
import * as React from "react";
import { Archive, ArchiveRestore, Download, Eye, FileImage, FileText, Printer, X } from "lucide-react";
import { archiveDocument } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRun } from "@/components/ui/feedback";
import { fmtDate } from "@/lib/utils";

export interface DocItem {
  id: string; name: string; kind: string; mime: string | null; size: number | null; reference: string | null;
  created_at: string; delivered_at: string | null; archived: boolean; sub?: string;
}

export function DocList({ docs, canArchive }: { docs: DocItem[]; canArchive: boolean }) {
  const [preview, setPreview] = React.useState<DocItem | null>(null);
  const { run, pending } = useRun();
  const print = (d: DocItem) => {
    const w = window.open(`/api/files/${d.id}`, "_blank");
    w?.addEventListener("load", () => w.print());
  };
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
            {d.mime?.startsWith("image/") ? <FileImage className="size-8 text-violet" /> : <FileText className="size-8 text-orange-text" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{d.name}</p>
              <p className="text-xs text-slate-500">
                {d.reference && <span className="font-mono">{d.reference} · </span>}{fmtDate(d.created_at)}{d.size ? ` · ${Math.round(d.size / 1024)} Ko` : ""}{d.sub ? ` · ${d.sub}` : ""}
              </p>
            </div>
            {d.kind === "officiel" && <Badge className="bg-green-100 text-green-800">Officiel</Badge>}
            {d.delivered_at && <Badge className="bg-teal-100 text-teal-800">Remis le {fmtDate(d.delivered_at)}</Badge>}
            {d.archived && <Badge className="bg-slate-200 text-slate-600">Archivé</Badge>}
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" title="Aperçu" onClick={() => setPreview(d)}><Eye /></Button>
              <a href={`/api/files/${d.id}?download=1`}><Button size="icon" variant="ghost" title="Télécharger"><Download /></Button></a>
              <Button size="icon" variant="ghost" title="Imprimer" onClick={() => print(d)}><Printer /></Button>
              {canArchive && <Button size="icon" variant="ghost" disabled={pending} title={d.archived ? "Désarchiver" : "Archiver"} onClick={() => run(() => archiveDocument(d.id, !d.archived), d.archived ? "Document désarchivé" : "Document archivé")}>{d.archived ? <ArchiveRestore /> : <Archive />}</Button>}
            </div>
          </li>
        ))}
      </ul>
      {preview && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-slate-900/80 p-3 sm:p-8" onClick={() => setPreview(null)}>
          <div className="mb-2 flex items-center justify-between text-white"><span className="truncate font-semibold">{preview.name}</span>
            <button onClick={() => setPreview(null)} aria-label="Fermer"><X /></button></div>
          <div className="flex-1 overflow-auto rounded-md bg-white" onClick={(e) => e.stopPropagation()}>
            {preview.mime?.startsWith("image/")
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={`/api/files/${preview.id}`} alt={preview.name} className="mx-auto max-h-full object-contain" />
              : <iframe src={`/api/files/${preview.id}`} title={preview.name} className="size-full" />}
          </div>
        </div>
      )}
    </>
  );
}
