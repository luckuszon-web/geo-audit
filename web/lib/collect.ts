// Server-side port af collector.js – bruger node-html-parser i stedet for DOMParser
import { parse } from "node-html-parser";

const AI_BOTS = [
  "GPTBot","OAI-SearchBot","ChatGPT-User","ClaudeBot","Claude-SearchBot",
  "anthropic-ai","PerplexityBot","Google-Extended","CCBot","Applebot-Extended",
];

const ORG_TYPES = new Set([
  "LocalBusiness","Organization","ProfessionalService","RealEstateAgent",
  "MedicalClinic","HomeAndConstructionBusiness","GeneralContractor",
]);

type FetchResult = { status: number; ct: string; text: string; url: string };

async function get(url: string): Promise<FetchResult> {
  try {
    const r = await fetch(url, { redirect: "follow", cache: "no-store",
      headers: { "User-Agent": "GEOAuditBot/1.0" }, signal: AbortSignal.timeout(10_000) });
    return { status: r.status, ct: r.headers.get("content-type") ?? "", text: await r.text(), url: r.url };
  } catch {
    return { status: 0, ct: "", text: "", url };
  }
}

function parseRobots(text: string) {
  const groups: { ua: string[]; rules: [string, string][] }[] = [];
  let cur: (typeof groups)[0] | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.replace(/#.*/, "").trim();
    if (!l) continue;
    const colonIdx = l.indexOf(":");
    if (colonIdx === -1) continue;
    const key = l.slice(0, colonIdx).trim().toLowerCase();
    const val = l.slice(colonIdx + 1).trim();
    if (key === "user-agent") {
      if (!cur || cur.rules.length) { cur = { ua: [], rules: [] }; groups.push(cur); }
      cur.ua.push(val.toLowerCase());
    } else if ((key === "disallow" || key === "allow") && cur) {
      cur.rules.push([key, val]);
    }
  }
  return groups;
}

function isBlocked(groups: ReturnType<typeof parseRobots>, bot: string) {
  const b = bot.toLowerCase();
  const g = groups.find(g => g.ua.some(u => u !== "*" && b.includes(u)))
         ?? groups.find(g => g.ua.includes("*"));
  return !!g && g.rules.some(([k, v]) => k === "disallow" && v === "/")
             && !g.rules.some(([k, v]) => k === "allow" && v === "/");
}

function parseSitemap(text: string) {
  const root = parse(text);
  const locs = root.querySelectorAll("loc").map(n => n.text.trim());
  const lm = root.querySelectorAll("lastmod").length;
  const idx = root.querySelectorAll("sitemapindex").length > 0;
  return { locs, lm, idx };
}

function hostOf(u: string) {
  try { return new URL(u).host.replace(/^www\./, ""); } catch { return ""; }
}

function analyzePage(html: string, url: string, siteHost: string) {
  const d = parse(html);

  const types = new Set<string>();
  let sameAs = 0, dates = 0;
  const ldUrlHosts = new Set<string>();

  function walk(o: unknown): void {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(walk);
    const obj = o as Record<string, unknown>;
    if (obj["@type"]) [obj["@type"]].flat().forEach(t => types.add(String(t)));
    if (obj.sameAs) sameAs += [obj.sameAs].flat().length;
    if (obj.dateModified || obj.datePublished) dates++;
    if (typeof obj.url === "string") { try { ldUrlHosts.add(new URL(obj.url).host.replace(/^www\./, "")); } catch {} }
    Object.values(obj).forEach(walk);
  }
  d.querySelectorAll('script[type="application/ld+json"]').forEach(x => {
    try { walk(JSON.parse(x.text)); } catch { types.add("INVALID_JSON"); }
  });

  const canonEl = d.querySelector('link[rel="canonical"]');
  const canon = canonEl?.getAttribute("href") ?? null;
  const canonicalHost = canon ? hostOf(new URL(canon, url).href) : null;

  const ogUrlEl = d.querySelector('meta[property="og:url"]');
  const ogUrlHost = ogUrlEl ? (() => { try { return new URL(ogUrlEl.getAttribute("content") ?? "").host.replace(/^www\./, ""); } catch { return null; } })() : null;

  const imgs = d.querySelectorAll("img");
  d.querySelectorAll("script,style,noscript,svg").forEach(n => n.remove());
  const bodyText = (d.querySelector("body")?.text ?? "").replace(/\s+/g, " ").trim();

  const hs = d.querySelectorAll("h1,h2,h3");
  const headingTexts = hs.map(h => h.text.trim()).filter(Boolean);
  const extLinks = d.querySelectorAll("a[href]")
    .map(a => { try { return new URL(a.getAttribute("href") ?? "", url); } catch { return null; } })
    .filter((u): u is URL => !!u && u.protocol.startsWith("http") && u.host.replace(/^www\./, "") !== siteHost
      && !/facebook|instagram|linkedin|google|youtube|tiktok|twitter|x\.com/.test(u.host)).length;

  return {
    url,
    title: d.querySelector("title")?.text.trim() ?? null,
    metaDesc: !!(d.querySelector('meta[name="description"]')?.getAttribute("content")),
    lang: d.querySelector("html")?.getAttribute("lang") ?? null,
    canonical: !!canon, canonicalHost, ogUrlHost,
    schemaUrlHosts: [...ldUrlHosts],
    og: !!(d.querySelector('meta[property="og:title"]')),
    h1: d.querySelectorAll("h1").length,
    h2: d.querySelectorAll("h2").length,
    headingTexts,
    questionHeadings: hs.filter(h => /\?\s*$/.test(h.text.trim())).length,
    words: bodyText ? bodyText.split(" ").length : 0,
    numbers: (bodyText.match(/\b\d+([.,]\d+)?\s?(%|kr|år|m2|m²|kvm|timer|kunder|projekter)/gi) ?? []).length,
    extLinks,
    faq: /faq|ofte stillede|spørgsmål og svar/i.test(bodyText),
    phone: /(\+45\s?)?(\d{2}\s?){4}/.test(bodyText),
    cvr: /cvr/i.test(bodyText),
    schemaTypes: [...types], sameAs, schemaDates: dates,
    imgs: imgs.length,
    imgsNoAlt: imgs.filter(i => !i.getAttribute("alt")).length,
    badAlt: imgs.filter(i => /src=|undefined|null/i.test(i.getAttribute("alt") ?? "")).length,
  };
}

export type CollectResult = Awaited<ReturnType<typeof collect>>;

export async function collect(inputUrl: string) {
  const base = new URL(inputUrl);
  const origin = base.origin;
  const siteHost = base.host.replace(/^www\./, "");
  const abs = (p: string) => new URL(p, origin).href;

  // 1. robots.txt
  const rb = await get(abs("/robots.txt"));
  const groups = rb.status === 200 ? parseRobots(rb.text) : [];
  const aiBotsBlocked = AI_BOTS.filter(b => isBlocked(groups, b));
  const smDecl = rb.status === 200
    ? (rb.text.match(/^\s*sitemap:\s*(\S+)/gim) ?? []).map(s => s.replace(/^\s*sitemap:\s*/i, ""))
    : [];

  // 2. sitemap
  const sm = await get(abs("/sitemap.xml"));
  let p = { locs: [] as string[], lm: 0, idx: false };
  if (sm.status === 200) {
    p = parseSitemap(sm.text);
    if (p.idx && p.locs[0]) {
      const sub = await get(p.locs[0]);
      if (sub.status === 200) p = parseSitemap(sub.text);
    }
  }
  const crossHost = [...smDecl, ...p.locs].some(u => { try { return new URL(u).host.replace(/^www\./, "") !== siteHost; } catch { return false; } });

  // 3. forside
  const home = await get(origin + "/");
  const homeA = home.status === 200 ? analyzePage(home.text, home.url || origin, siteHost) : null;

  // 4. op til 5 undersider fra sitemap
  const pages = [];
  const analyzedUrls: string[] = [home.url || origin];
  for (const u of p.locs.filter(u => { try { const x = new URL(u); return x.host.replace(/^www\./, "") === siteHost && x.pathname !== "/"; } catch { return false; } }).slice(0, 5)) {
    const r = await get(u);
    if (r.status === 200) { pages.push(analyzePage(r.text, u, siteHost)); analyzedUrls.push(u); }
  }

  // 5. llms.txt
  const llmsTxt = (await get(abs("/llms.txt"))).status === 200;

  return {
    origin, robots: { status: rb.status }, aiBotsBlocked,
    sitemap: { status: sm.status, urls: p.locs.length, withLastmod: p.lm, crossHost },
    llmsTxt,
    canonicalHost: homeA?.canonicalHost ?? null,
    badAlt: homeA?.badAlt ?? 0,
    home: homeA, pages, analyzedUrls,
  };
}
