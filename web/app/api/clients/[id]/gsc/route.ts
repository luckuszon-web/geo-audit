import { NextRequest, NextResponse } from "next/server";
import { getClient, saveClient } from "@/lib/db";
import { fetchGSCQueries, listGSCProperties, detectGSCProperty } from "@/lib/gsc";
import { getDB } from "@/lib/db";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  const tokens = getDB().googleTokens;
  if (!tokens) return NextResponse.json({ error: "Google Search Console ikke forbundet" }, { status: 400 });

  try {
    // Auto-detect GSC property hvis ikke sat
    if (!client.gscProperty) {
      const properties = await listGSCProperties();
      const detected = detectGSCProperty(client.url, properties);
      if (!detected) {
        return NextResponse.json(
          { error: "Ingen GSC-property fundet for " + client.url + ". Tilgængelige: " + properties.join(", ") },
          { status: 400 }
        );
      }
      client.gscProperty = detected;
    }

    const body = await req.json().catch(() => ({}));
    const days = body.days ?? 90;

    const queries = await fetchGSCQueries(client.gscProperty, days);
    client.gscData = queries;
    client.gscFetchedAt = new Date().toISOString();
    saveClient(client);

    return NextResponse.json({ ok: true, queries: queries.length, property: client.gscProperty });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
