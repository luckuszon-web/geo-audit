import type { CollectResult } from "./collect";

const ORG_TYPES = new Set([
  "LocalBusiness","Organization","ProfessionalService","RealEstateAgent",
  "MedicalClinic","HomeAndConstructionBusiness","GeneralContractor",
]);

function hostOf(u: string) {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; }
}

export type Finding = [priority: 1 | 2 | 3, text: string];

export type ScoreResult = {
  site: string;
  total: number;
  adgang: number;
  forstaaelse: number;
  citerbarhed: number;
  dybde: number;
  findings: Finding[];
  llmsTxt: boolean;
};

export function score(url: string, d: CollectResult): ScoreResult {
  const h = d.home!;
  const pages = d.pages;
  const allp = [h, ...pages];
  const f: Finding[] = [];

  // 1. Adgang (25)
  let a = 0;
  a += d.aiBotsBlocked.length === 0 ? 8 : 0;
  if (d.aiBotsBlocked.length) f.push([1, `robots.txt blokerer AI-bots: ${d.aiBotsBlocked.join(", ")}`]);
  if (d.sitemap.status === 200 && !d.sitemap.crossHost) {
    a += 6;
  } else if (d.sitemap.crossHost) {
    f.push([1, "Sitemap peger på et andet domæne end siden selv"]);
  } else {
    f.push([2, "Intet fungerende sitemap.xml"]);
  }
  if (d.sitemap.urls && d.sitemap.withLastmod / d.sitemap.urls >= 0.8) {
    a += 3;
  } else if (d.sitemap.urls) {
    f.push([2, `Kun ${d.sitemap.withLastmod} af ${d.sitemap.urls} URL'er i sitemap har lastmod`]);
  }
  if (d.canonicalHost && d.canonicalHost !== hostOf(url)) {
    f.push([1, `KRITISK: canonical peger på ${d.canonicalHost}, ikke ${hostOf(url)}`]);
  } else {
    a += 8;
  }

  // 2. Forståelse / entitet (25)
  let b = 0;
  const types = new Set(h.schemaTypes);
  b += [...types].some(t => ORG_TYPES.has(t)) ? 8 : 0;
  if (![...types].some(t => ORG_TYPES.has(t))) f.push([1, "Mangler virksomheds-schema (Organization/LocalBusiness) på forsiden"]);
  b += h.sameAs ? 4 : 0;
  if (!h.sameAs) f.push([2, "Ingen sameAs-links i schema (Google-profil, CVR, LinkedIn, Facebook)"]);
  const nap = [h.phone, h.cvr, types.has("PostalAddress") || types.has("GeoRegion")].filter(Boolean).length;
  b += [0, 3, 6, 9][nap];
  if (!h.phone) f.push([2, "Intet telefonnummer i HTML'en"]);
  if (!h.cvr) f.push([3, "CVR-nummer mangler (stærkt tillidssignal for danske virksomheder)"]);
  b += h.og ? 2 : 0;
  b += h.lang ? 2 : 0;

  // 3. Citerbarhed (25)
  let c = 0;
  const qh = allp.reduce((s, p) => s + p.questionHeadings, 0);
  c += Math.min(qh, 6);
  if (qh < 3) f.push([1, `Kun ${qh} overskrifter formuleret som spørgsmål`]);
  const hasFaqSchema = allp.some(p => p.schemaTypes.includes("FAQPage"));
  const anyFaq = allp.some(p => p.faq);
  c += hasFaqSchema ? 4 : anyFaq ? 2 : 0;
  if (anyFaq && !hasFaqSchema) f.push([2, "FAQ findes i teksten, men uden FAQPage-schema"]);
  else if (!anyFaq) f.push([2, "Ingen FAQ-sektion"]);
  const nums = allp.reduce((s, p) => s + (p.numbers ?? 0), 0);
  c += Math.min(nums, 8);
  if (nums < 4) f.push([2, `Kun ${nums} konkrete tal (priser, m², år, antal)`]);
  const ext = allp.reduce((s, p) => s + (p.extLinks ?? 0), 0);
  c += Math.min(ext, 4);
  if (ext === 0) f.push([3, "Ingen henvisninger til eksterne kilder"]);
  c += h.words >= 600 ? 3 : h.words >= 300 ? 1 : 0;

  // 4. Dybde og aktualitet (25)
  let e = 0;
  e += Math.min(pages.length * 2, 10);
  if (!pages.length) f.push([1, "Kun én side — hver ydelse bør have sin egen side"]);
  if (pages.length) {
    const avg = pages.reduce((s, p) => s + p.words, 0) / pages.length;
    e += avg >= 400 ? 8 : avg >= 250 ? 4 : 1;
    if (avg < 300) f.push([2, `Undersider er tynde (gns. ${Math.round(avg)} ord)`]);
  }
  const dated = allp.reduce((s, p) => s + p.schemaDates, 0);
  e += Math.min(dated * 3, 7);
  if (dated === 0) f.push([2, "Ingen datoer (datePublished/dateModified) i schema"]);

  // Billeder
  const bad = (d.badAlt ?? 0) + allp.reduce((s, p) => s + (p.imgsNoAlt ?? 0), 0);
  if (d.badAlt) f.push([2, `${d.badAlt} billeder har defekt alt-tekst`]);
  else if (bad) f.push([3, `${bad} billeder mangler alt-tekst`]);

  return {
    site: hostOf(url),
    total: a + b + c + e,
    adgang: a, forstaaelse: b, citerbarhed: c, dybde: e,
    findings: f.sort((a, b) => a[0] - b[0]),
    llmsTxt: d.llmsTxt,
  };
}
