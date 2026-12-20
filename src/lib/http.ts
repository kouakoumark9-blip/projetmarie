import "server-only";
import { NextResponse } from "next/server";
import { PermissionError } from "./session";

export function fileResponse(data: Buffer | Uint8Array, contentType: string, filename: string, download = false) {
  const safe = filename.replace(/[^\w.\- ]+/g, "_");
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safe}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function apiError(e: unknown) {
  if (e instanceof PermissionError) return NextResponse.json({ error: e.message }, { status: 403 });
  console.error("[api]", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur" }, { status: 500 });
}
