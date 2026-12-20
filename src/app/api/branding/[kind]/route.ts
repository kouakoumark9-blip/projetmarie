import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requireSession } from "@/lib/session";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";

/** Logo (public : affiché dans l'en-tête) ; la signature exige une session déverrouillée. */
export async function GET(_: Request, ctx: { params: Promise<{ kind: string }> }) {
  try {
    const { kind } = await ctx.params;
    if (kind !== "logo" && kind !== "signature") return new NextResponse(null, { status: 404 });
    if (kind === "signature") await requireSession();
    const s = await getSettings();
    const path = kind === "logo" ? s.logo_path : s.signature_path;
    const f = path ? await db().getFile(path) : null;
    if (!f) return new NextResponse(null, { status: 404 });
    return new NextResponse(new Uint8Array(f.data), { headers: { "Content-Type": f.contentType, "Cache-Control": "private, max-age=60" } });
  } catch (e) { return apiError(e); }
}
