import { NextRequest, NextResponse } from "next/server";
import { getClient, saveClient } from "@/lib/db";
import { collect } from "@/lib/collect";
import { score } from "@/lib/score";

export const maxDuration = 60;

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  try {
    const data = await collect(client.url);
    const r = score(client.url, data);

    const audit = {
      date: new Date().toISOString(),
      total: r.total,
      adgang: r.adgang,
      forstaaelse: r.forstaaelse,
      citerbarhed: r.citerbarhed,
      dybde: r.dybde,
      findings: r.findings as [1 | 2 | 3, string][],
      llmsTxt: r.llmsTxt ?? false,
      analyzedUrls: data.analyzedUrls ?? [],
      headings: [data.home, ...data.pages].flatMap(p => p?.headingTexts ?? []),
    };

    client.audits.push(audit);
    if (client.audits.length > 12) client.audits = client.audits.slice(-12);
    await saveClient(client);

    return NextResponse.json({ ok: true, audit });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
