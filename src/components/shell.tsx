"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, ChevronsLeft, ChevronsRight, FileText, FolderOpen, Inbox, Landmark, LayoutDashboard, Lock, Mail, Menu, Search, Settings, Users, X, Clock,
  UserRound, ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABEL, FUTURE_MODULES } from "@/lib/constants";
import type { Role } from "@/lib/db/types";
import type { Module } from "@/lib/permissions";
import { setActiveAgent, lockApp } from "@/app/actions/session";
import { useRun } from "@/components/ui/feedback";

const NAV: { href: string; label: string; icon: React.ElementType; module: Module }[] = [
  { href: "/", label: "Tableau de bord", icon: LayoutDashboard, module: "dashboard" },
  { href: "/demandes", label: "Demandes citoyennes", icon: Inbox, module: "demandes" },
  { href: "/courrier", label: "Courrier", icon: Mail, module: "courrier" },
  { href: "/dossiers", label: "Dossiers", icon: FolderOpen, module: "dossiers" },
  { href: "/documents", label: "Documents / GED", icon: FileText, module: "documents" },
  { href: "/rapports", label: "Rapports", icon: BarChart3, module: "rapports" },
  { href: "/agents", label: "Agents & rôles", icon: Users, module: "agents" },
  { href: "/parametres", label: "Paramètres", icon: Settings, module: "parametres" },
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

/** État « menu réduit » mémorisé sur l'appareil (localStorage), lu sans setState dans un effet. */
const collapsedSubs = new Set<() => void>();
function useCollapsed() {
  const value = React.useSyncExternalStore(
    (cb) => { collapsedSubs.add(cb); return () => { collapsedSubs.delete(cb); }; },
    () => localStorage.getItem("nz_collapsed") === "1",
    () => false,
  );
  const toggle = () => { localStorage.setItem("nz_collapsed", value ? "0" : "1"); collapsedSubs.forEach((f) => f()); };
  return [value, toggle] as const;
}

export function Shell({ appName, logoUrl, agents, activeId, modules, pinEnabled, pinMinutes, children }: ShellProps) {
  const path = usePathname();
  const router = useRouter();
  const [collapsed, toggle] = useCollapsed();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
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

  const items = NAV.filter((n) => modules.includes(n.module));
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const sidebar = (
    <nav className="flex h-full flex-col bg-marine text-slate-200">
      <div className={cn("flex items-center gap-3 px-4 py-5", collapsed && "lg:justify-center lg:px-2")}>
        <Brand logoUrl={logoUrl} />
        <span className={cn("text-sm font-bold leading-tight text-white", collapsed && "lg:hidden")}>{appName}</span>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-3">
        {items.map((n) => (
          <li key={n.href}>
            <Link href={n.href} title={n.label} onClick={() => setOpen(false)}
              className={cn("flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                isActive(n.href) ? "bg-brand text-white shadow" : "hover:bg-white/10", collapsed && "lg:justify-center lg:px-0")}>
              <n.icon className="size-5 shrink-0" /><span className={cn(collapsed && "lg:hidden")}>{n.label}</span>
            </Link>
          </li>
        ))}
        <li className={cn("px-3 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400", collapsed && "lg:hidden")}>Bientôt disponible</li>
        {FUTURE_MODULES.map((m) => (
          <li key={m} title={`${m} — bientôt disponible`} className={cn("flex h-10 cursor-not-allowed items-center gap-3 rounded-xl px-3 text-sm text-slate-500", collapsed && "lg:justify-center lg:px-0")}>
            <Clock className="size-4 shrink-0" /><span className={cn("flex-1", collapsed && "lg:hidden")}>{m}</span>
          </li>
        ))}
      </ul>
      <button onClick={toggle} className="m-3 hidden h-10 items-center justify-center gap-2 rounded-xl text-sm text-slate-300 hover:bg-white/10 lg:flex">
        {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Réduire</>}
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen">
      {/* Barre latérale (ordinateur) */}
      <aside className={cn("no-print fixed inset-y-0 left-0 z-30 hidden transition-[width] lg:block", collapsed ? "w-[72px]" : "w-64")}>{sidebar}</aside>
      {/* Tiroir (mobile) */}
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">{sidebar}</aside>
        </div>
      )}

      <div className={cn("transition-[padding]", collapsed ? "lg:pl-[72px]" : "lg:pl-64")}>
        <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-slate-200 bg-white/90 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-6">
          <button className="grid size-11 place-items-center rounded-xl hover:bg-slate-100 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <form className="relative min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/recherche?q=${encodeURIComponent(q.trim())}`); }}>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : référence, nom, type, statut…"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:border-brand focus:bg-white focus:outline-2 focus:outline-brand/30" />
          </form>
          {pinEnabled && (
            <button onClick={() => run(() => lockApp())} title="Verrouiller" className="grid size-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"><Lock className="size-5" /></button>
          )}
          <ProfileSwitcher agents={agents} active={active} />
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

export function Brand({ logoUrl, size = 40 }: { logoUrl: string | null; size?: number }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoUrl} alt="Logo" width={size} height={size} className="shrink-0 rounded-lg bg-white object-contain p-0.5" style={{ width: size, height: size }} />
  ) : (
    <div className="grid shrink-0 place-items-center rounded-xl bg-white/10 text-white" style={{ width: size, height: size }}><Landmark className="size-5" /></div>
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
      <button onClick={() => setOpen(!open)} className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 text-left hover:bg-slate-50" aria-haspopup="listbox" aria-expanded={open}>
        <span className="grid size-8 place-items-center rounded-full bg-brand text-white"><UserRound className="size-4" /></span>
        <span className="hidden max-w-40 sm:block">
          <span className="block truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">Profil actif</span>
          <span className="block truncate text-sm font-semibold leading-tight">{active.name}</span>
        </span>
        <ChevronDown className="size-4 text-slate-400" />
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 mt-2 max-h-[70vh] w-72 max-w-[90vw] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          <li className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Qui êtes-vous ?</li>
          {agents.map((a) => (
            <li key={a.id}>
              <button disabled={pending} onClick={() => { setOpen(false); run(() => setActiveAgent(a.id), `Profil actif : ${a.name}`); }}
                className={cn("flex w-full flex-col rounded-xl px-3 py-2.5 text-left hover:bg-slate-50", a.id === active.id && "bg-blue-50")}>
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
