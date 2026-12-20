import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { saveSettings } from "@/lib/settings";
import { apiError } from "@/lib/http";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";

/** Téléversement du logo ou de la signature du maire (PNG/JPEG, 1 Mo max). */
export async function POST(req: NextRequest) {
  try {
    const s = await requireSession("manageSettings");
    const form = await req.formData();
    const kind = form.get("kind");
    const file = form.get("file");
    if (kind !== "logo" && kind !== "signature") return NextResponse.json({ error: "Type invalide." }, { status: 400 });
    if (!(file instanceof File)) return NextResponse.json({ error: "Fichier manquant." }, { status: 400 });
    if (!["image/png", "image/jpeg"].includes(file.type)) return NextResponse.json({ error: "Format PNG ou JPEG requis (utilisé dans les PDF)." }, { status: 415 });
    if (file.size > 1024 * 1024) return NextResponse.json({ error: "Image trop lourde (1 Mo maximum)." }, { status: 413 });
    const path = `branding/${kind}-${randomUUID()}.${file.type === "image/png" ? "png" : "jpg"}`;
    await db().putFile(path, Buffer.from(await file.arrayBuffer()), file.type);
    await saveSettings(kind === "logo" ? { logo_path: path } : { signature_path: path }, s.agent.id);
    await audit(s, "parametres", "parametres", null, kind);
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true });
  } catch (e) { return apiError(e); }
}
