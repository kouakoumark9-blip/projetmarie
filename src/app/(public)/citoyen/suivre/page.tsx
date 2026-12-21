import { redirect } from "next/navigation";

export default async function Suivre({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = ((await searchParams).code ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  redirect(code ? `/suivi/${code}` : "/citoyen");
}
