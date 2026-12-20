import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { apiError, fileResponse } from "@/lib/http";

export const runtime = "nodejs";

/** Lecture d'un document (aperçu en ligne ou ?download=1). La consultation est tracée. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const s = await requireSession();
    const { id } = await ctx.params;
    const doc = await db().get("documents", id);
    if (!doc?.storage_path) return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
    const f = await db().getFile(doc.storage_path);
    if (!f) return NextResponse.json({ error: "Fichier absent du stockage." }, { status: 404 });
    await audit(s, "consultation", "document", doc.id, doc.reference ?? doc.name);
    return fileResponse(f.data, doc.mime ?? f.contentType, doc.name, req.nextUrl.searchParams.get("download") === "1");
  } catch (e) { return apiError(e); }
}
