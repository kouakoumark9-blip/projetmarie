import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { apiError, fileResponse } from "@/lib/http";
import { buildTransmittalPdf } from "@/lib/pdf/documents";

export const runtime = "nodejs";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireSession();
    const { id } = await ctx.params;
    const m = await db().get("mails", id);
    if (!m) return NextResponse.json({ error: "Courrier introuvable." }, { status: 404 });
    const [svc, agent, docs] = await Promise.all([
      m.service_id ? db().get("services", m.service_id) : null,
      m.assigned_to ? db().get("agents", m.assigned_to) : null,
      db().select("documents", { eq: { mail_id: m.id } }),
    ]);
    const pdf = await buildTransmittalPdf(m, svc?.name ?? "—", agent ? `${agent.name} (${agent.function_title})` : "—", docs.map((d) => d.name));
    return fileResponse(pdf, "application/pdf", `Bordereau-${m.reference}.pdf`, req.nextUrl.searchParams.get("download") === "1");
  } catch (e) { return apiError(e); }
}
