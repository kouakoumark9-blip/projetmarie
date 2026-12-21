"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, BookOpen, Coins, Gavel, Users, FolderOpen, Landmark, LayoutDashboard, Lock, Mail, Menu, Search, Settings, X,
  UserRound, ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/constants";
import type { Role } from "@/lib/db/types";
import type { Module } from "@/lib/permissions";
import { setActiveAgent, lockApp } from "@/app/actions/session";
import { useRun } from "@/components/ui/feedback";

const NAV_GROUPS: { title: string; icon: React.ElementType; items: { href: string; label: string; module: Module }[] }[] = [
  { title: "Accueil", icon: LayoutDashboard, items: [{ href: "/", label: "Tableau de bord", module: "dashboard" }] },
  { title: "Mes dossiers", icon: FolderOpen, items: [
    { href: "/demandes?vue=affectes", label: "Mes dossiers affectés", module: "demandes" },
    { href: "/demandes?vue=suivis", label: "Mes dossiers suivis", module: "demandes" },
    { href: "/demandes?vue=retard", label: "Dossiers en retard", module: "demandes" },
    { href: "/demandes?vue=clos", label: "Dossiers clos", module: "demandes" },
    { href: "/demandes", label: "Demandes citoyennes", module: "demandes" },
    { href: "/dossiers", label: "Dossiers", module: "dossiers" },
  ] },
  { title: "État civil", icon: BookOpen, items: [{ href: "/registres/etat-civil", label: "Registre des actes", module: "etat_civil" }] },
  { title: "Courrier", icon: Mail, items: [{ href: "/courrier", label: "Courrier entrant / sortant", module: "courrier" }] },
  { title: "Domaine et technique", icon: Landmark, items: [
    { href: "/registres/domaine", label: "Domaine et foncier", module: "domaine" },
    { href: "/registres/autorisations", label: "Autorisations", module: "autorisations" },
    { href: "/registres/technique", label: "Services techniques", module: "technique" },
  ] },
  { title: "Finances", icon: Coins, items: [{ href: "/registres/recettes", label: "Recettes", module: "recettes" }] },
  { title: "Conseil municipal", icon: Gavel, items: [{ href: "/registres/conseil", label: "Délibérations et arrêtés", module: "conseil" }] },
  { title: "Ressources", icon: Users, items: [
    { href: "/registres/personnel", label: "Personnel", module: "personnel" },
    { href: "/documents", label: "Documents / GED", module: "documents" },
    { href: "/registres/archives", label: "Archives", module: "archives" },
  ] },
  { title: "Pilotage", icon: BarChart3, items: [{ href: "/rapports", label: "Rapports", module: "rapports" }] },
  { title: "Administration", icon: Settings, items: [
    { href: "/agents", label: "Agents & rôles", module: "agents" },
    { href: "/parametres", label: "Paramètres", module: "parametres" },
  ] },
];

export interface ShellProps {
  appName: string;
  logoUrl: string | null;
  agents: { id: string; name: string; function_title: string; role: Role }[];
  activeId: string;
  modules: Module[];
  pinEnabled: boolean;
  pinMinutes: number;
  children: React.ReactNode;
}

export function Shell({ appName, logoUrl, agents, activeId, modules, pinEnabled, pinMinutes, children }: ShellProps) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [openG, setOpenG] = React.useState<Record<string, boolean>>({});
  const { run } = useRun();
  const active = agents.find((a) => a.id === activeId) ?? agents[0];


  // Verrouillage après inactivité (si le PIN est activé).
  React.useEffect(() => {
    if (!pinEnabled) return;
    let t: ReturnType<typeof setTimeout>;
    const reset = () => { clearTimeout(t); t = setTimeout(async () => { await lockApp(); router.refresh(); }, pinMinutes * 60_000); };
    const ev = ["mousemove", "keydown", "touchstart", "click", "scroll"] as const;
    ev.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { clearTimeout(t); ev.forEach((e) => window.removeEventListener(e, reset)); };
  }, [pinEnabled, pinMinutes, router]);

  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => modules.includes(n.module)) })).filter((g) => g.items.length);
  const isActive = (href: string) => (href.includes("?") ? false : href === "/" ? path === "/" : path.startsWith(href));

  const sidebar = (
    <nav className="flex h-full flex-col border-r border-slate-300 bg-white text-slate-800">
      <ul className="flex-1 overflow-y-auto py-3">
        {groups.map((g) => {
          const single = g.items.length === 1;
          const hasActive = g.items.some((n) => isActive(n.href.split("?")[0]));
          const isOpen = openG[g.title] ?? hasActive;
          const head = "flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold text-marine hover:bg-slate-50";
          return (
            <li key={g.title}>
              {single ? (
                <Link href={g.items[0].href} onClick={() => setOpen(false)} className={cn(head, hasActive && "bg-slate-100")}>
                  <g.icon className="size-4 shrink-0" /><span className="flex-1">{g.title}</span>
                </Link>
              ) : (
                <>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpenG((p) => ({ ...p, [g.title]: !isOpen }))} className={cn(head, hasActive && "bg-slate-100")}>
                    <g.icon className="size-4 shrink-0" /><span className="flex-1">{g.title}</span>
                    <ChevronDown className={cn("size-4 shrink-0", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul>
                      {g.items.map((n) => (
                        <li key={n.href}>
                          <Link href={n.href} onClick={() => setOpen(false)}
                            className={cn("block border-l-4 py-1.5 pl-10 pr-3 text-sm", isActive(n.href) ? "border-marine bg-slate-100 font-semibold text-marine" : "border-transparent text-brand hover:bg-slate-50")}>
                            {n.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );

  return (
    <div className="min-h-screen">
      <header className="no-print fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-marine px-3 text-white sm:px-4">
        <button className="grid size-10 place-items-center rounded hover:bg-white/10 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Brand logoUrl={logoUrl} size={32} />
          <span className="hidden text-lg font-bold leading-tight sm:block">{appName}</span>
        </Link>
        <form className="relative ml-2 min-w-0 flex-1 sm:max-w-md" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/recherche?q=${encodeURIComponent(q.trim())}`); }}>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : référence, nom, type, statut…"
            className="h-9 w-full rounded-sm border border-slate-300 bg-white pl-8 pr-3 text-sm text-slate-900 focus:outline-2 focus:outline-white/50" />
        </form>
        <div className="ml-auto flex items-center gap-2">
          {pinEnabled && (
            <button onClick={() => run(() => lockApp())} title="Verrouiller" className="grid size-10 place-items-center rounded hover:bg-white/10"><Lock className="size-5" /></button>
          )}
          <ProfileSwitcher agents={agents} active={active} />
        </div>
      </header>
      {/* Menu latéral (ordinateur) */}
      <aside className="no-print fixed bottom-0 left-0 top-14 z-20 hidden w-60 lg:block">{sidebar}</aside>
      {/* Tiroir (mobile) */}
      {open && (
        <div className="no-print fixed inset-x-0 bottom-0 top-14 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">{sidebar}</aside>
        </div>
      )}
      <div className="pt-14 lg:pl-60">
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

export function Brand({ logoUrl, size = 40 }: { logoUrl: string | null; size?: number }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoUrl} alt="Logo" width={size} height={size} className="shrink-0 rounded bg-white object-contain p-0.5" style={{ width: size, height: size }} />
  ) : (
    <div className="grid shrink-0 place-items-center rounded-md bg-white/10 text-white" style={{ width: size, height: size }}><Landmark className="size-5" /></div>
  );
}

/** Sélecteur « Profil actif » : nom + fonction ; choix mémorisé sur l'appareil. */
function ProfileSwitcher({ agents, active }: { agents: ShellProps["agents"]; active: ShellProps["agents"][number] }) {
  const [open, setOpen] = React.useState(false);
  const { run, pending } = useRun();
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex h-10 items-center gap-2 rounded border border-white/30 px-2 text-left text-white hover:bg-white/10" aria-haspopup="listbox" aria-expanded={open}>
        <span className="grid size-7 place-items-center rounded-full bg-white text-marine"><UserRound className="size-4" /></span>
        <span className="hidden max-w-40 sm:block">
          <span className="block truncate text-[10px] font-medium uppercase tracking-wide text-white/70">Profil actif</span>
          <span className="block truncate text-sm font-semibold leading-tight">{active.name}</span>
        </span>
        <ChevronDown className="size-4 text-white/70" />
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 mt-2 text-slate-900 max-h-[70vh] w-72 max-w-[90vw] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5">
          <li className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Qui êtes-vous ?</li>
          {agents.map((a) => (
            <li key={a.id}>
              <button disabled={pending} onClick={() => { setOpen(false); run(() => setActiveAgent(a.id), `Profil actif : ${a.name}`); }}
                className={cn("flex w-full flex-col rounded-md px-3 py-2.5 text-left hover:bg-slate-50", a.id === active.id && "bg-blue-50")}>
                <span className="text-sm font-semibold">{a.name}</span>
                <span className="text-xs text-slate-500">{a.function_title} · {ROLE_LABEL[a.role]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
