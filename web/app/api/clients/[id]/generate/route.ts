import { NextRequest, NextResponse } from "next/server";
import { getClient, saveClient } from "@/lib/db";
import type { Recommendation } from "@/lib/db";
import { generateFAQDrafts, findGaps } from "@/lib/generate";

export const maxDuration = 60;

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });
  if (!client.gscData?.length) {
    return NextResponse.json({ error: "Hent GSC-data først" }, { status: 400 });
  }

  try {
    const existingHeadings: string[] = client.audits.at(-1)?.findings
      .map(f => f[1]) ?? [];

    const gaps = findGaps(client.gscData, existingHeadings);
    if (!gaps.length) {
      return NextResponse.json({ ok: true, generated: 0, message: "Ingen gab fundet" });
    }

    const drafts = await generateFAQDrafts(
      client.url,
      client.name,
      gaps,
      existingHeadings
    );

    const existingQueries = new Set(client.recommendations.map(r => r.query));
    const newRecs: Recommendation[] = drafts
      .filter(d => !existingQueries.has(d.query))
      .map(d => ({
        id: crypto.randomUUID(),
        query: d.query,
        impressions: d.impressions,
        clicks: d.clicks,
        position: d.position,
        faqQuestion: d.faqQuestion,
        faqAnswer: d.faqAnswer,
        status: "pending",
        createdAt: new Date().toISOString(),
      }));

    client.recommendations.unshift(...newRecs);
    saveClient(client);

    return NextResponse.json({ ok: true, generated: newRecs.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
