import { NextRequest, NextResponse } from "next/server";
import { getClient } from "@/lib/db";
import { collect } from "@/lib/collect";
import { score } from "@/lib/score";

export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { competitorUrl } = await req.json();
  if (!competitorUrl) return NextResponse.json({ error: "competitorUrl mangler" }, { status: 400 });

  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  const audit = client.audits.at(-1);
  if (!audit) return NextResponse.json({ error: "Kør en GEO audit på klienten først" }, { status: 400 });

  try {
    const data = await collect(competitorUrl);
    if (!data.home) return NextResponse.json({ error: "Kunne ikke hente konkurrentens side" }, { status: 400 });
    const r = score(competitorUrl, data);

    return NextResponse.json({
      ok: true,
      client: {
        name: client.name,
        url: client.url,
        total: audit.total,
        adgang: audit.adgang,
        forstaaelse: audit.forstaaelse,
        citerbarhed: audit.citerbarhed,
        dybde: audit.dybde,
        llmsTxt: audit.llmsTxt,
      },
      competitor: {
        url: competitorUrl,
        total: r.total,
        adgang: r.adgang,
        forstaaelse: r.forstaaelse,
        citerbarhed: r.citerbarhed,
        dybde: r.dybde,
        llmsTxt: data.llmsTxt,
        findings: r.findings,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
