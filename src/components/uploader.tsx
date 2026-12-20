"use client";
import * as React from "react";
import { Camera, FileUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Réduit une photo (caméra du téléphone) pour respecter la limite de 4 Mo par envoi. */
export async function compressImage(file: File, maxSide = 1800, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/png" && file.size < 1_500_000) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export async function uploadFiles(files: File[], extra: Record<string, string>): Promise<string | null> {
  for (const f of files) {
    const body = new FormData();
    body.set("file", await compressImage(f));
    for (const [k, v] of Object.entries(extra)) body.set(k, v);
    const res = await fetch("/api/upload", { method: "POST", body });
    if (!res.ok) return `${f.name} : ${(await res.json().catch(() => ({}))).error ?? "échec de l'envoi"}`;
  }
  return null;
}

/** Sélecteur de pièces jointes : caméra ou fichier. */
export function FilePicker({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  const cam = React.useRef<HTMLInputElement>(null);
  const pick = React.useRef<HTMLInputElement>(null);
  const add = (list: FileList | null) => { if (list) onChange([...files, ...Array.from(list)]); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => cam.current?.click()}><Camera /> Prendre une photo</Button>
        <Button type="button" variant="outline" onClick={() => pick.current?.click()}><FileUp /> Choisir un fichier</Button>
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <input ref={pick} type="file" multiple accept="application/pdf,image/*" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f, i) => (
            <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span className="truncate">{f.name} <span className="text-slate-400">({Math.round(f.size / 1024)} Ko)</span></span>
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} aria-label="Retirer"><X className="size-4 text-slate-500" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
