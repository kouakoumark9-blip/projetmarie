import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { loadRefData } from "@/lib/queries";
import { PageHeader } from "@/components/ui/empty";
import { RequestForm } from "@/components/request-form";

export default async function NewRequestPage() {
  const { agent } = await getSession();
  if (!can(agent.role, "createRequest")) redirect("/demandes");
  const ref = await loadRefData();
  return (
    <>
      <PageHeader title="Nouvelle demande" subtitle="Un reçu de dépôt avec QR code de suivi sera généré." />
      <RequestForm
        types={ref.types.filter((t) => t.active).map((t) => ({ id: t.id, label: t.label, service_id: t.service_id, delay_days: t.delay_days }))}
        services={ref.services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
