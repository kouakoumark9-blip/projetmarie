import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { db } from "@/lib/db";
import { MODULE_ACCESS, type Module } from "@/lib/permissions";
import { Shell } from "@/components/shell";
import { LockScreen } from "@/components/lock-screen";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, settings] = await Promise.all([getSession(), getSettings()]);
  const logoUrl = settings.logo_path ? `/api/branding/logo?v=${encodeURIComponent(settings.logo_path)}` : null;
  if (session.locked) return <LockScreen appName={settings.app_name} logoUrl={logoUrl} />;
  const agents = (await db().select("agents", { order: { col: "created_at", asc: true } })).filter((a) => a.active);
  const modules = (Object.keys(MODULE_ACCESS) as Module[]).filter((m) => MODULE_ACCESS[m].includes(session.agent.role));
  return (
    <Shell appName={settings.app_name} logoUrl={logoUrl}
      agents={agents.map((a) => ({ id: a.id, name: a.name, function_title: a.function_title, role: a.role }))}
      activeId={session.agent.id} modules={modules} pinEnabled={settings.pin_enabled} pinMinutes={settings.pin_minutes}>
      {children}
    </Shell>
  );
}
