import { NextRequest, NextResponse } from "next/server";
import { getClient } from "@/lib/db";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: "ikke fundet" }, { status: 404 });

  const audit = client.audits.at(-1);
  const approvedFAQs = client.recommendations.filter(r => r.status === "approved");

  let hostname: string;
  try { hostname = new URL(client.url).hostname; } catch { hostname = client.url; }

  const schemas: object[] = [];

  // Organization schema
  const orgSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": client.name,
    "url": client.url,
    "sameAs": [
      "https://www.facebook.com/INDSÆT",
      "https://www.linkedin.com/company/INDSÆT",
      "https://www.google.com/maps?cid=INDSÆT",
    ],
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+45-INDSÆT",
      "contactType": "customer service",
      "availableLanguage": "Danish",
    },
  };
  schemas.push(orgSchema);

  // FAQPage schema fra godkendte anbefalinger
  if (approvedFAQs.length > 0) {
    const faqSchema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": approvedFAQs.map(faq => ({
        "@type": "Question",
        "name": faq.faqQuestion,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": faq.faqAnswer,
        },
      })),
    };
    schemas.push(faqSchema);
  }

  // LocalBusiness hvis det ser ud til at være en lokal virksomhed
  const hasFindings = audit?.findings ?? [];
  const needsLocalBiz = hasFindings.some(f => f[1].includes("LocalBusiness") || f[1].includes("Organization"));
  if (needsLocalBiz) {
    const localSchema = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "name": client.name,
      "url": client.url,
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "INDSÆT ADRESSE",
        "addressLocality": "INDSÆT BY",
        "postalCode": "INDSÆT POSTNR",
        "addressCountry": "DK",
      },
      "telephone": "+45-INDSÆT",
      "openingHours": ["Mo-Fr 08:00-17:00"],
      "geo": {
        "@type": "GeoCoordinates",
        "latitude": 0,
        "longitude": 0,
      },
    };
    schemas.push(localSchema);
  }

  const html = schemas.map(s =>
    `<script type="application/ld+json">\n${JSON.stringify(s, null, 2)}\n</script>`
  ).join("\n\n");

  return NextResponse.json({ ok: true, html, schemas, hostname });
}
