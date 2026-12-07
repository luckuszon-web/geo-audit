import Anthropic from "@anthropic-ai/sdk";
import type { GSCQuery } from "./db";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type FAQDraft = {
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  faqQuestion: string;
  faqAnswer: string;
};

export async function generateFAQDrafts(
  siteUrl: string,
  siteName: string,
  gaps: GSCQuery[],
  existingHeadings: string[]
): Promise<FAQDraft[]> {
  const top = gaps.slice(0, 8);

  const prompt = `Du er en GEO-ekspert (Generative Engine Optimization) der hjælper virksomheder med at optimere deres website til AI-søgemaskiner.

Website: ${siteName} (${siteUrl})

Eksisterende overskrifter på sitet:
${existingHeadings.slice(0, 20).map(h => `- ${h}`).join("\n")}

Brugere søger på følgende spørgsmål/emner, som sitet ikke svarer godt på:
${top.map((q, i) => `${i + 1}. "${q.query}" (${q.impressions} visninger/md, placering ${Math.round(q.position)})`).join("\n")}

Generer et FAQ-spørgsmål og -svar for HVERT af ovenstående punkter.
Svarene skal:
- Være på dansk
- Besvare spørgsmålet direkte og præcist (100-200 ord)
- Indeholde konkrete fakta eller tal hvor det giver mening
- Være formuleret som noget sitet faktisk kunne have som FAQ-indhold

Returner UDELUKKENDE valid JSON på følgende format (ingen tekst udenfor JSON):
[
  {
    "query": "den originale søgestreng",
    "faqQuestion": "Spørgsmålet som FAQ-overskrift?",
    "faqAnswer": "Det fulde FAQ-svar..."
  }
]`;

  const msg = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const text = (msg.content[0] as { type: string; text: string }).text;
  let drafts: { query: string; faqQuestion: string; faqAnswer: string }[] = [];
  try {
    const match = text.match(/\[[\s\S]*\]/);
    drafts = JSON.parse(match ? match[0] : text);
  } catch {
    throw new Error("Kunne ikke parse Claude-svar som JSON");
  }

  return drafts.map(d => {
    const gsc = top.find(q => q.query === d.query) ?? top[0];
    return {
      query: d.query,
      impressions: gsc.impressions,
      clicks: gsc.clicks,
      position: gsc.position,
      faqQuestion: d.faqQuestion,
      faqAnswer: d.faqAnswer,
    };
  });
}

export function findGaps(queries: GSCQuery[], existingHeadings: string[]): GSCQuery[] {
  const headingsLower = existingHeadings.map(h => h.toLowerCase());
  return queries
    .filter(q => {
      if (q.impressions < 5) return false;
      // Allerede godt placeret = ingen gap
      if (q.position <= 5 && q.clicks > 0) return false;
      // Tjek om vi allerede svarer på det
      const words = q.query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const covered = headingsLower.some(h => words.some(w => h.includes(w)));
      return !covered;
    })
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 8);
}
