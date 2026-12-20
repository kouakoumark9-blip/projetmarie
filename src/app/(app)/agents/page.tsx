import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { canSee } from "@/lib/permissions";
import { loadRefData } from "@/lib/queries";
import { PageHeader } from "@/components/ui/empty";
import { AgentsManager } from "@/components/agents-manager";

export default async function AgentsPage() {
  const { agent } = await getSession();
  if (!canSee(agent.role, "agents")) redirect("/");
  const ref = await loadRefData();
  return (
    <>
      <PageHeader title="Agents & rôles" subtitle="Les profils enregistrés ici sont proposés dans le sélecteur « Profil actif »." />
      <AgentsManager agents={ref.agents.map((a) => ({ id: a.id, name: a.name, function_title: a.function_title, service_id: a.service_id, role: a.role, active: a.active }))}
        services={ref.services.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
