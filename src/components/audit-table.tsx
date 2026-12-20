import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDateTime } from "@/lib/utils";

/** Journal d'audit (300 dernières entrées). */
export function AuditTable({ rows }: { rows: { id: string; at: string; action: string; entity: string; ref: string | null; agent: string | null; device: string | null }[] }) {
  return (
    <Card className="overflow-hidden"><CardHeader><CardTitle>Journal d&apos;audit</CardTitle><span className="text-sm text-slate-500">300 dernières actions</span></CardHeader>
      <CardContent className="overflow-x-auto p-0 pt-3">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-2.5">Date</th><th>Profil</th><th>Action</th><th>Objet</th><th>Appareil</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Aucune entrée.</td></tr>}
            {rows.map((r) => <tr key={r.id}><td className="px-4 py-2 whitespace-nowrap">{fmtDateTime(r.at)}</td><td>{r.agent}</td><td className="font-medium capitalize">{r.action}</td>
              <td>{r.entity} <span className="font-mono text-xs text-slate-500">{r.ref}</span></td><td className="max-w-56 truncate text-xs text-slate-500" title={r.device ?? ""}>{r.device}</td></tr>)}
          </tbody>
        </table>
      </CardContent></Card>
  );
}
