import { NextRequest, NextResponse } from "next/server";
import { getClient } from "@/lib/db";
import Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 30;

const ai = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  const audit = client.audits.at(-1);
  if (!audit) return NextResponse.json({ error: "Kør en GEO audit først" }, { status: 400 });

  const p1 = audit.findings.filter(f => f[0] === 1).map(f => f[1]);
  const p2 = audit.findings.filter(f => f[0] === 2).map(f => f[1]);
  const p3 = audit.findings.filter(f => f[0] === 3).map(f => f[1]);

  const prompt = `Du er GEO-konsulent (Generative Engine Optimization). Lav en konkret handlingsplan for "${client.name}" (${client.url}).

GEO Score: ${audit.total}/100
- Adgang: ${audit.adgang}/25
- Forståelse: ${audit.forstaaelse}/25
- Citerbarhed: ${audit.citerbarhed}/25
- Dybde: ${audit.dybde}/25
${audit.llmsTxt ? "- llms.txt: ✓ fundet" : "- llms.txt: ✗ mangler"}

Kritiske problemer (P1):
${p1.length ? p1.map(f => `- ${f}`).join("\n") : "Ingen"}

Vigtige forbedringer (P2):
${p2.length ? p2.map(f => `- ${f}`).join("\n") : "Ingen"}

Mindre forbedringer (P3):
${p3.length ? p3.map(f => `- ${f}`).join("\n") : "Ingen"}

Lav en handlingsplan med præcis 3 sektioner:

## Gør dette nu (denne uge)
3-4 konkrete trin der løser de kritiske P1-problemer. Vær specifik om hvad der skal gøres teknisk.

## Gør dette næste (næste 2-4 uger)
3-4 trin til P2-problemer. Sorter efter forventet impact.

## Langsigtet (næste kvartal)
2-3 strategiske tiltag der løfter scoren yderligere.

Skriv på dansk. Vær konkret og handlingsorienteret — ikke generisk rådgivning. Forklar WHY hvert trin hjælper AI-synlighed.`;

  try {
    const msg = await ai.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    });
    const plan = (msg.content[0] as { type: string; text: string }).text.trim();
    return NextResponse.json({ ok: true, plan });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
