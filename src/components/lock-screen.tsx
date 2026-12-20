"use client";
import * as React from "react";
import { Lock } from "lucide-react";
import { unlockApp } from "@/app/actions/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { useRun } from "@/components/ui/feedback";
import { Brand } from "@/components/shell";

/** Écran de verrouillage par code PIN (option des Paramètres). */
export function LockScreen({ appName, logoUrl }: { appName: string; logoUrl: string | null }) {
  const [pin, setPin] = React.useState("");
  const { run, pending } = useRun();
  return (
    <div className="grid min-h-screen place-items-center bg-marine p-4">
      <form onSubmit={(e) => { e.preventDefault(); run(() => unlockApp(pin)); }} className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-8 text-center shadow-2xl">
        <div className="mx-auto grid w-fit place-items-center rounded-2xl bg-marine p-2"><Brand logoUrl={logoUrl} size={48} /></div>
        <div>
          <h1 className="text-lg font-bold">{appName}</h1>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-500"><Lock className="size-4" /> Application verrouillée</p>
        </div>
        <Input type="password" inputMode="numeric" autoFocus maxLength={6} placeholder="Code PIN" value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="h-14 text-center text-2xl tracking-[0.5em]" />
        <Button size="lg" className="w-full" disabled={pending || pin.length < 4}>Déverrouiller</Button>
      </form>
    </div>
  );
}
