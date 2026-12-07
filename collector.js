// GEO Audit, modul 1: indsamler.
// Køres inde på den side, der auditeres (same-origin), fx via page.evaluate(collect)
// eller senere som serverless-funktion med en HTML-parser.
// Analyserer RÅ HTML (uden JavaScript), fordi de fleste AI-crawlere ikke kører JS.

async function collect() {
  const AI_BOTS = ["GPTBot","OAI-SearchBot","ChatGPT-User","ClaudeBot","Claude-SearchBot",
    "anthropic-ai","PerplexityBot","Google-Extended","CCBot","Applebot-Extended"];
  const host = location.host.replace(/^www\./, "");
  const get = async (p) => {
    try { const r = await fetch(p, { redirect: "follow", cache: "no-store" });
          return { status: r.status, ct: r.headers.get("content-type") || "", text: await r.text(), url: r.url }; }
    catch (e) { return { status: 0, text: "" }; }
  };

  // 1. robots.txt og AI-bots
  const rb = await get("/robots.txt");
  const groups = []; let cur = null;
  if (rb.status === 200) for (const raw of rb.text.split(/\r?\n/)) {
    const l = raw.replace(/#.*/, "").trim(); if (!l) continue;
    const [k, ...v] = l.split(":"); const key = k.trim().toLowerCase(), val = v.join(":").trim();
    if (key === "user-agent") { if (!cur || cur.rules.length) { cur = { ua: [], rules: [] }; groups.push(cur); } cur.ua.push(val.toLowerCase()); }
    else if ((key === "disallow" || key === "allow") && cur) cur.rules.push([key, val]);
  }
  const blocked = (bot) => {
    const b = bot.toLowerCase();
    const g = groups.find(g => g.ua.some(u => u !== "*" && b.includes(u))) || groups.find(g => g.ua.includes("*"));
    return !!g && g.rules.some(([k, v]) => k === "disallow" && v === "/") && !g.rules.some(([k, v]) => k === "allow" && v === "/");
  };
  const smDecl = (rb.text.match(/^\s*sitemap:\s*(\S+)/gim) || []).map(s => s.replace(/^\s*sitemap:\s*/i, ""));

  // 2. sitemap
  const parseSm = (t) => { const d = new DOMParser().parseFromString(t, "application/xml");
    return { locs: [...d.getElementsByTagName("loc")].map(n => n.textContent.trim()),
             lm: d.getElementsByTagName("lastmod").length, idx: d.getElementsByTagName("sitemapindex").length > 0 }; };
  let s = await get("/sitemap.xml"), p = { locs: [], lm: 0 };
  if (s.status === 200) { p = parseSm(s.text); if (p.idx && p.locs[0]) { const sub = await get(p.locs[0]); if (sub.status === 200) p = parseSm(sub.text); } }
  const crossHost = [...smDecl, ...p.locs].some(u => { try { return new URL(u).host.replace(/^www\./, "") !== host; } catch (e) { return false; } });

  // 3. sideanalyse på rå HTML
  const analyze = (html, url) => {
    const d = new DOMParser().parseFromString(html, "text/html");
    const types = new Set(); let sameAs = 0, dates = 0, ldUrlHosts = new Set();
    const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk);
      if (o["@type"]) [].concat(o["@type"]).forEach(t => types.add(t));
      if (o.sameAs) sameAs += [].concat(o.sameAs).length;
      if (o.dateModified || o.datePublished) dates++;
      if (typeof o.url === "string") { try { ldUrlHosts.add(new URL(o.url).host.replace(/^www\./, "")); } catch (e) {} }
      Object.values(o).forEach(walk); };
    d.querySelectorAll('script[type="application/ld+json"]').forEach(x => { try { walk(JSON.parse(x.textContent)); } catch (e) { types.add("INVALID_JSON"); } });
    const canon = d.querySelector('link[rel="canonical"]')?.getAttribute("href");
    const canonicalHost = canon ? new URL(canon, url).host.replace(/^www\./, "") : null;
    const imgs = [...d.querySelectorAll("img")];
    d.querySelectorAll("script,style,noscript,svg").forEach(n => n.remove());
    const body = (d.body?.textContent || "").replace(/\s+/g, " ").trim();
    const ext = [...d.querySelectorAll("a[href]")].map(a => { try { return new URL(a.getAttribute("href"), url); } catch (e) { return null; } })
      .filter(u => u && u.protocol.startsWith("http") && u.host.replace(/^www\./, "") !== host
        && !/facebook|instagram|linkedin|google|youtube|tiktok|twitter|x\.com/.test(u.host)).length;
    const hs = [...d.querySelectorAll("h1,h2,h3")];
    return {
      url, title: d.title?.trim() || null, metaDesc: !!d.querySelector('meta[name="description"]')?.content,
      lang: d.documentElement.getAttribute("lang"), canonical: !!canon, canonicalHost,
      ogUrlHost: (() => { const o = d.querySelector('meta[property="og:url"]')?.content; try { return o ? new URL(o).host.replace(/^www\./, "") : null; } catch (e) { return null; } })(),
      schemaUrlHosts: [...ldUrlHosts], og: !!d.querySelector('meta[property="og:title"]'),
      h1: d.querySelectorAll("h1").length, h2: d.querySelectorAll("h2").length,
      questionHeadings: hs.filter(h => /\?\s*$/.test(h.textContent.trim())).length,
      words: body ? body.split(" ").length : 0,
      numbers: (body.match(/\b\d+([.,]\d+)?\s?(%|kr|år|m2|m²|kvm|timer|kunder|projekter)/gi) || []).length,
      extLinks: ext, faq: /faq|ofte stillede|spørgsmål og svar/i.test(body),
      phone: /(\+45\s?)?(\d{2}\s?){4}/.test(body), cvr: /cvr/i.test(body),
      schemaTypes: [...types], sameAs, schemaDates: dates,
      imgs: imgs.length, imgsNoAlt: imgs.filter(i => !i.getAttribute("alt")).length,
      badAlt: imgs.filter(i => /src=|undefined|null/i.test(i.getAttribute("alt") || "")).length
    };
  };

  const home = await get("/");
  const homeA = analyze(home.text, home.url || location.href);
  const pages = [];
  for (const u of p.locs.filter(u => { try { const x = new URL(u); return x.host.replace(/^www\./, "") === host && x.pathname !== "/"; } catch (e) { return false; } }).slice(0, 5)) {
    const r = await get(u); if (r.status === 200) pages.push(analyze(r.text, u));
  }
  return {
    origin: location.origin, robots: { status: rb.status }, aiBotsBlocked: AI_BOTS.filter(blocked),
    sitemap: { status: s.status, urls: p.locs.length, withLastmod: p.lm, crossHost },
    llmsTxt: (await get("/llms.txt")).status === 200,
    canonicalHost: homeA.canonicalHost, badAlt: homeA.badAlt, home: homeA, pages
  };
}

if (typeof module !== "undefined") module.exports = { collect };
