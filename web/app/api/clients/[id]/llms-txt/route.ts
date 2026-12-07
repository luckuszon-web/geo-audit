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

  const headings = audit.headings?.slice(0, 30) ?? [];
  const findings = audit.findings.map(f => f[1]);

  const prompt = `Du skal generere en llms.txt fil til websitet "${client.name}" (${client.url}).

llms.txt er en ny standard der hjælper AI-systemer (ChatGPT, Perplexity, Claude) med at forstå hvad en hjemmeside handler om og hvem virksomheden er. Filen placeres på ${client.url}/llms.txt

Overskrifter fundet på sitet:
${headings.map(h => `- ${h}`).join("\n") || "(ingen tilgængelige)"}

Returner UDELUKKENDE indholdet af llms.txt filen — ingen forklaring, ingen markdown-blokke. Start direkte med "# ${client.name}".

Formatet skal følge llms.txt standarden:
# Virksomhedsnavn
> Kort beskrivelse af hvad virksomheden gør (1-2 sætninger)

## Om os
Lidt mere om virksomheden, hvad de tilbyder og hvem de hjælper.

## Ydelser
- Ydelse 1
- Ydelse 2
...

## Kontakt
Relevant kontaktinfo

Basér indholdet på de overskrifter du kan se, og gæt intelligent hvad virksomheden laver ud fra URL og navn. Skriv på dansk.`;

  try {
    const msg = await ai.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });
    const content = (msg.content[0] as { type: string; text: string }).text.trim();
    return NextResponse.json({ ok: true, content });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
