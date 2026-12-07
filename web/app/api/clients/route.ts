import { NextRequest, NextResponse } from "next/server";
import { getClients, saveClient } from "@/lib/db";
import type { Client } from "@/lib/db";

export async function GET() {
  const clients = await getClients();
  return NextResponse.json(clients.map(c => ({
    id: c.id,
    name: c.name,
    url: c.url,
    gscProperty: c.gscProperty,
    createdAt: c.createdAt,
    latestScore: c.audits.at(-1)?.total ?? null,
    latestAuditDate: c.audits.at(-1)?.date ?? null,
    pendingRecs: c.recommendations.filter(r => r.status === "pending").length,
  })));
}

export async function POST(req: NextRequest) {
  const { name, url } = await req.json();
  if (!name || !url) {
    return NextResponse.json({ error: "navn og url er påkrævet" }, { status: 400 });
  }
  let normalized = url.trim();
  if (!/^https?:\/\//.test(normalized)) normalized = "https://" + normalized;

  const client: Client = {
    id: crypto.randomUUID(),
    name: name.trim(),
    url: normalized,
    gscProperty: null,
    createdAt: new Date().toISOString(),
    audits: [],
    gscData: null,
    gscFetchedAt: null,
    recommendations: [],
  };
  await saveClient(client);
  return NextResponse.json(client, { status: 201 });
}
