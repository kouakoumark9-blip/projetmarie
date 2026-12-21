"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilePicker, uploadFiles } from "@/components/uploader";
import { useToast } from "@/components/ui/feedback";

/** Ajout de pièces à un dossier ou à un courrier existant. */
export function DocUpload({ requestId, mailId }: { requestId?: string; mailId?: string }) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [busy, setBusy] = React.useState(false);
  const router = useRouter();
  const toast = useToast();
  async function send() {
    setBusy(true);
    const err = await uploadFiles(files, { ...(requestId ? { request_id: requestId } : {}), ...(mailId ? { mail_id: mailId } : {}), doc_type: "piece" });
    setBusy(false);
    if (err) toast("err", err); else { toast("ok", "Pièce(s) ajoutée(s)"); setFiles([]); router.refresh(); }
  }
  return (
    <div className="space-y-3 rounded-md border border-dashed border-slate-300 p-4">
      <FilePicker files={files} onChange={setFiles} />
      {files.length > 0 && <Button disabled={busy} onClick={send}><Upload /> Envoyer {files.length} fichier(s)</Button>}
    </div>
  );
}
