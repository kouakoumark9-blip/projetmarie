"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { CircuitStep } from "@/lib/db/types";
import { safe } from "@/lib/action";
import { requireSession, hashPin, setUnlocked } from "@/lib/session";
import { audit } from "@/lib/audit";
import { saveSettings, getSettings } from "@/lib/settings";
import { seedDemo } from "@/lib/demo";

const Role = z.enum(["accueil", "agent", "chef", "sg", "maire", "admin"]);

const AgentIn = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nom obligatoire"),
  function_title: z.string().trim().min(2, "Fonction obligatoire"),
  service_id: z.string().optional(),
  role: Role,
  active: z.boolean(),
});
export async function saveAgent(input: z.infer<typeof AgentIn>) {
  return safe(async () => {
    const s = await requireSession("manageAgents");
    const v = AgentIn.parse(input);
    const body = { name: v.name, function_title: v.function_title, service_id: v.service_id || null, role: v.role, active: v.active };
    if (v.id) {
      // Garde-fou : conserver au moins un administrateur actif.
      const all = await db().select("agents");
      const remaining = all.filter((a) => a.id !== v.id && a.role === "admin" && a.active).length + (v.role === "admin" && v.active ? 1 : 0);
      if (remaining < 1) throw new Error("Il doit rester au moins un administrateur actif.");
      await db().update("agents", v.id, body);
      await audit(s, "modification", "agent", v.id, v.name);
    } else {
      const a = await db().insert("agents", { ...body, user_id: null }, s.agent.id);
      await audit(s, "creation", "agent", a.id, a.name);
    }
    revalidatePath("/agents");
  });
}

const ServiceIn = z.object({ id: z.string().optional(), code: z.string().trim().min(1).max(10), name: z.string().trim().min(2), active: z.boolean() });
export async function saveService(input: z.infer<typeof ServiceIn>) {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    const v = ServiceIn.parse(input);
    if (v.id) await db().update("services", v.id, { code: v.code.toUpperCase(), name: v.name, active: v.active });
    else await db().insert("services", { code: v.code.toUpperCase(), name: v.name, active: v.active }, s.agent.id);
    await audit(s, v.id ? "modification" : "creation", "service", v.id ?? null, v.name);
    revalidatePath("/parametres");
  });
}

const TypeIn = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(2).regex(/^[a-z0-9_]+$/, "Code : minuscules, chiffres et _"),
  label: z.string().trim().min(2),
  service_id: z.string().optional(),
  delay_days: z.number().int().min(0).max(365),
  produces_document: z.boolean(),
  template_id: z.string().optional(),
  active: z.boolean(),
  circuit: z.array(z.object({ role: Role, label: z.string().trim().min(1), kind: z.enum(["traitement", "validation"]) })).min(1, "Le circuit doit comporter au moins une étape"),
});
export async function saveRequestType(input: z.infer<typeof TypeIn>) {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    const v = TypeIn.parse(input);
    const body = {
      code: v.code, label: v.label, service_id: v.service_id || null, delay_days: v.delay_days,
      produces_document: v.produces_document, template_id: v.produces_document ? v.template_id || null : null,
      active: v.active, circuit: v.circuit as CircuitStep[],
    };
    if (v.id) await db().update("request_types", v.id, body);
    else await db().insert("request_types", body, s.agent.id);
    await audit(s, v.id ? "modification" : "creation", "type_demarche", v.id ?? null, v.label);
    revalidatePath("/parametres");
  });
}

const TplIn = z.object({
  id: z.string().optional(), code: z.string().trim().min(2), name: z.string().trim().min(2),
  title: z.string().trim().min(2), body: z.string().trim().min(5), active: z.boolean(),
});
export async function saveTemplate(input: z.infer<typeof TplIn>) {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    const v = TplIn.parse(input);
    const body = { code: v.code, name: v.name, title: v.title, body: v.body, active: v.active };
    if (v.id) await db().update("document_templates", v.id, body);
    else await db().insert("document_templates", body, s.agent.id);
    await audit(s, v.id ? "modification" : "creation", "modele", v.id ?? null, v.name);
    revalidatePath("/parametres");
  });
}

const GeneralIn = z.object({
  app_name: z.string().trim().min(2), commune_name: z.string().trim().min(2), commune_header: z.string().trim(),
  mayor_name: z.string().trim(), address: z.string().trim(), phone: z.string().trim(),
  ref_prefix: z.string().trim().min(2).max(8).regex(/^[A-Z0-9]+$/, "Préfixe : majuscules et chiffres"),
  public_base_url: z.string().trim(),
});
export async function saveGeneral(input: z.infer<typeof GeneralIn>) {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    await saveSettings(GeneralIn.parse(input), s.agent.id);
    await audit(s, "parametres", "parametres", null, "general");
    revalidatePath("/", "layout");
  });
}

/** Active / modifie / désactive le verrouillage par PIN. */
export async function savePin(input: { enabled: boolean; pin?: string; minutes: number }) {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    const cur = await getSettings();
    const minutes = z.number().int().min(1).max(120).parse(input.minutes);
    if (input.enabled) {
      if (input.pin) {
        z.string().regex(/^\d{4,6}$/, "Le PIN doit comporter 4 à 6 chiffres").parse(input.pin);
        await saveSettings({ pin_enabled: true, pin_hash: hashPin(input.pin), pin_minutes: minutes }, s.agent.id);
      } else if (cur.pin_hash) {
        await saveSettings({ pin_enabled: true, pin_minutes: minutes }, s.agent.id);
      } else throw new Error("Définissez un code PIN de 4 à 6 chiffres.");
    } else {
      await saveSettings({ pin_enabled: false, pin_minutes: minutes }, s.agent.id);
    }
    if (input.enabled) await setUnlocked(); // l'administrateur qui vient de définir le PIN reste connecté sur cet appareil
    await audit(s, "parametres", "parametres", null, "pin", { enabled: input.enabled });
    revalidatePath("/", "layout");
  });
}

export async function loadDemoData() {
  return safe(async () => {
    const s = await requireSession("manageSettings");
    const cur = await getSettings();
    if (cur.demo_loaded) throw new Error("Les données de démonstration ont déjà été chargées.");
    const n = await seedDemo(s.agent.id);
    await saveSettings({ demo_loaded: true }, s.agent.id);
    await audit(s, "parametres", "parametres", null, "demo", { demandes: n });
    revalidatePath("/", "layout");
    return { demandes: n };
  });
}
