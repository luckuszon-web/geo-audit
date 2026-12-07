(function () {
  if (window.__geoAudit) { window.__geoAudit.toggle(); return; }

  /* ── overlay ─────────────────────────────────────────────── */
  const css = `
    #geo-panel{all:initial;position:fixed;top:16px;right:16px;width:360px;max-height:90vh;
      overflow-y:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;
      box-shadow:0 8px 32px rgba(0,0,0,.18);font:14px/1.5 system-ui,sans-serif;
      color:#1e293b;z-index:2147483647}
    #geo-panel *{box-sizing:border-box}
    #geo-head{display:flex;justify-content:space-between;align-items:center;
      padding:14px 16px;border-bottom:1px solid #f1f5f9;font-weight:700;font-size:15px}
    #geo-close{cursor:pointer;font-size:18px;color:#94a3b8;line-height:1}
    #geo-body{padding:16px}
    .geo-score{font-size:36px;font-weight:800;line-height:1}
    .geo-green{color:#10b981}.geo-amber{color:#f59e0b}.geo-red{color:#ef4444}
    .geo-row{display:flex;align-items:center;gap:8px;margin:4px 0;font-size:13px}
    .geo-label{width:100px;color:#64748b;flex-shrink:0}
    .geo-track{flex:1;background:#f1f5f9;border-radius:4px;height:8px}
    .geo-fill{height:8px;border-radius:4px}
    .geo-num{width:36px;text-align:right;font-variant-numeric:tabular-nums;color:#475569}
    .geo-sep{border:none;border-top:1px solid #f1f5f9;margin:12px 0}
    .geo-finding{display:flex;gap:8px;margin:5px 0;font-size:12px}
    .geo-p1{color:#ef4444;font-weight:700}.geo-p2{color:#f59e0b;font-weight:700}
    .geo-p3{color:#94a3b8;font-weight:700}
    .geo-spin{text-align:center;padding:32px;color:#94a3b8}
    .geo-llms{font-size:11px;color:#10b981;margin-bottom:8px}
  `;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "geo-panel";
  panel.innerHTML = `<div id="geo-head">GEO Audit <span id="geo-close">×</span></div>
    <div id="geo-body"><div class="geo-spin">Analyserer…</div></div>`;
  document.body.appendChild(panel);
  document.getElementById("geo-close").onclick = () => panel.remove();

  window.__geoAudit = { toggle: () => panel.style.display = panel.style.display === "none" ? "" : "none" };

  /* ── collector (inline) ───────────────────────────────────── */
  const AI_BOTS = ["GPTBot","OAI-SearchBot","ChatGPT-User","ClaudeBot","Claude-SearchBot",
    "anthropic-ai","PerplexityBot","Google-Extended","CCBot","Applebot-Extended"];

  async function collect() {
    const host = location.host.replace(/^www\./, "");
    const get = async (p) => {
      try {
        const r = await fetch(p, { redirect: "follow", cache: "no-store" });
        return { status: r.status, ct: r.headers.get("content-type") || "", text: await r.text(), url: r.url };
      } catch { return { status: 0, text: "", ct: "", url: p }; }
    };
    const rb = await get("/robots.txt");
    const groups = []; let cur = null;
    if (rb.status === 200) for (const raw of rb.text.split(/\r?\n/)) {
      const l = raw.replace(/#.*/, "").trim(); if (!l) continue;
      const ci = l.indexOf(":"); if (ci === -1) continue;
      const key = l.slice(0, ci).trim().toLowerCase(), val = l.slice(ci + 1).trim();
      if (key === "user-agent") { if (!cur || cur.rules.length) { cur = { ua: [], rules: [] }; groups.push(cur); } cur.ua.push(val.toLowerCase()); }
      else if ((key === "disallow" || key === "allow") && cur) cur.rules.push([key, val]);
    }
    const blocked = (bot) => {
      const b = bot.toLowerCase();
      const g = groups.find(g => g.ua.some(u => u !== "*" && b.includes(u))) || groups.find(g => g.ua.includes("*"));
      return !!g && g.rules.some(([k,v]) => k==="disallow" && v==="/") && !g.rules.some(([k,v]) => k==="allow" && v==="/");
    };
    const smDecl = (rb.text.match(/^\s*sitemap:\s*(\S+)/gim) || []).map(s => s.replace(/^\s*sitemap:\s*/i, ""));
    const parseSm = (t) => { const d = new DOMParser().parseFromString(t, "application/xml");
      return { locs: [...d.getElementsByTagName("loc")].map(n => n.textContent.trim()),
               lm: d.getElementsByTagName("lastmod").length, idx: d.getElementsByTagName("sitemapindex").length > 0 }; };
    let s = await get("/sitemap.xml"), p = { locs: [], lm: 0 };
    if (s.status === 200) { p = parseSm(s.text); if (p.idx && p.locs[0]) { const sub = await get(p.locs[0]); if (sub.status === 200) p = parseSm(sub.text); } }
    const crossHost = [...smDecl, ...p.locs].some(u => { try { return new URL(u).host.replace(/^www\./, "") !== host; } catch { return false; } });
    const analyze = (html, url) => {
      const d = new DOMParser().parseFromString(html, "text/html");
      const types = new Set(); let sameAs = 0, dates = 0, ldUrlHosts = new Set();
      const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk);
        if (o["@type"]) [].concat(o["@type"]).forEach(t => types.add(t));
        if (o.sameAs) sameAs += [].concat(o.sameAs).length;
        if (o.dateModified || o.datePublished) dates++;
        if (typeof o.url === "string") { try { ldUrlHosts.add(new URL(o.url).host.replace(/^www\./, "")); } catch {} }
        Object.values(o).forEach(walk); };
      d.querySelectorAll('script[type="application/ld+json"]').forEach(x => { try { walk(JSON.parse(x.textContent)); } catch { types.add("INVALID_JSON"); } });
      const canon = d.querySelector('link[rel="canonical"]')?.getAttribute("href");
      const canonicalHost = canon ? new URL(canon, url).host.replace(/^www\./, "") : null;
      const imgs = [...d.querySelectorAll("img")];
      d.querySelectorAll("script,style,noscript,svg").forEach(n => n.remove());
      const body = (d.body?.textContent || "").replace(/\s+/g, " ").trim();
      const ext = [...d.querySelectorAll("a[href]")].map(a => { try { return new URL(a.getAttribute("href"), url); } catch { return null; } })
        .filter(u => u && u.protocol.startsWith("http") && u.host.replace(/^www\./, "") !== host
          && !/facebook|instagram|linkedin|google|youtube|tiktok|twitter|x\.com/.test(u.host)).length;
      const hs = [...d.querySelectorAll("h1,h2,h3")];
      return { url, title: d.title?.trim() || null, metaDesc: !!d.querySelector('meta[name="description"]')?.content,
        lang: d.documentElement.getAttribute("lang"), canonical: !!canon, canonicalHost,
        og: !!d.querySelector('meta[property="og:title"]'), h1: d.querySelectorAll("h1").length,
        questionHeadings: hs.filter(h => /\?\s*$/.test(h.textContent.trim())).length,
        words: body ? body.split(" ").length : 0,
        numbers: (body.match(/\b\d+([.,]\d+)?\s?(%|kr|år|m2|m²|kvm|timer|kunder|projekter)/gi) || []).length,
        extLinks: ext, faq: /faq|ofte stillede|spørgsmål og svar/i.test(body),
        phone: /(\+45\s?)?(\d{2}\s?){4}/.test(body), cvr: /cvr/i.test(body),
        schemaTypes: [...types], sameAs, schemaDates: dates,
        imgs: imgs.length, imgsNoAlt: imgs.filter(i => !i.getAttribute("alt")).length,
        badAlt: imgs.filter(i => /src=|undefined|null/i.test(i.getAttribute("alt") || "")).length };
    };
    const home = await get("/");
    const homeA = analyze(home.text, home.url || location.href);
    const pages = [];
    for (const u of p.locs.filter(u => { try { const x = new URL(u); return x.host.replace(/^www\./, "") === host && x.pathname !== "/"; } catch { return false; } }).slice(0, 5)) {
      const r = await get(u); if (r.status === 200) pages.push(analyze(r.text, u));
    }
    return { origin: location.origin, robots: { status: rb.status }, aiBotsBlocked: AI_BOTS.filter(blocked),
      sitemap: { status: s.status, urls: p.locs.length, withLastmod: p.lm, crossHost },
      llmsTxt: (await get("/llms.txt")).status === 200,
      canonicalHost: homeA.canonicalHost, badAlt: homeA.badAlt, home: homeA, pages };
  }

  /* ── scorer ───────────────────────────────────────────────── */
  const ORG_TYPES = new Set(["LocalBusiness","Organization","ProfessionalService","RealEstateAgent",
    "MedicalClinic","HomeAndConstructionBusiness","GeneralContractor"]);

  function score(url, d) {
    const h = d.home, pages = d.pages, allp = [h, ...pages], f = [];
    let a = 0;
    a += d.aiBotsBlocked.length === 0 ? 8 : 0;
    if (d.aiBotsBlocked.length) f.push([1, `robots.txt blokerer: ${d.aiBotsBlocked.join(", ")}`]);
    if (d.sitemap.status === 200 && !d.sitemap.crossHost) a += 6;
    else if (d.sitemap.crossHost) f.push([1, "Sitemap peger på andet domæne"]);
    else f.push([2, "Intet fungerende sitemap.xml"]);
    if (d.sitemap.urls && d.sitemap.withLastmod / d.sitemap.urls >= 0.8) a += 3;
    else if (d.sitemap.urls) f.push([2, `Kun ${d.sitemap.withLastmod}/${d.sitemap.urls} sitemap-URL'er har lastmod`]);
    const siteHost = new URL(url).host.replace(/^www\./, "");
    if (d.canonicalHost && d.canonicalHost !== siteHost) f.push([1, `KRITISK: canonical → ${d.canonicalHost}`]);
    else a += 8;
    let b = 0;
    const types = new Set(h.schemaTypes);
    b += [...types].some(t => ORG_TYPES.has(t)) ? 8 : 0;
    if (![...types].some(t => ORG_TYPES.has(t))) f.push([1, "Mangler Organization/LocalBusiness-schema"]);
    b += h.sameAs ? 4 : 0;
    if (!h.sameAs) f.push([2, "Ingen sameAs-links i schema"]);
    const nap = [h.phone, h.cvr, types.has("PostalAddress")].filter(Boolean).length;
    b += [0,3,6,9][nap]; b += h.og ? 2 : 0; b += h.lang ? 2 : 0;
    if (!h.phone) f.push([2, "Intet telefonnummer i HTML"]);
    if (!h.cvr) f.push([3, "CVR mangler"]);
    let c = 0;
    const qh = allp.reduce((s,p) => s + p.questionHeadings, 0);
    c += Math.min(qh, 6);
    if (qh < 3) f.push([1, `Kun ${qh} spørgsmålsoverskrifter (H2/H3)`]);
    const hasFaqSchema = allp.some(p => p.schemaTypes.includes("FAQPage"));
    const anyFaq = allp.some(p => p.faq);
    c += hasFaqSchema ? 4 : anyFaq ? 2 : 0;
    if (anyFaq && !hasFaqSchema) f.push([2, "FAQ uden FAQPage-schema"]);
    else if (!anyFaq) f.push([2, "Ingen FAQ-sektion"]);
    const nums = allp.reduce((s,p) => s + (p.numbers||0), 0);
    c += Math.min(nums, 8);
    if (nums < 4) f.push([2, `Kun ${nums} konkrete tal (priser, m², år…)`]);
    const ext = allp.reduce((s,p) => s + (p.extLinks||0), 0);
    c += Math.min(ext, 4);
    if (ext === 0) f.push([3, "Ingen eksterne kildelinks"]);
    c += h.words >= 600 ? 3 : h.words >= 300 ? 1 : 0;
    let e = 0;
    e += Math.min(pages.length * 2, 10);
    if (!pages.length) f.push([1, "Kun én side — ydelser bør have egne sider"]);
    if (pages.length) {
      const avg = pages.reduce((s,p) => s + p.words, 0) / pages.length;
      e += avg >= 400 ? 8 : avg >= 250 ? 4 : 1;
      if (avg < 300) f.push([2, `Undersider tynde (gns. ${Math.round(avg)} ord)`]);
    }
    const dated = allp.reduce((s,p) => s + p.schemaDates, 0);
    e += Math.min(dated * 3, 7);
    if (dated === 0) f.push([2, "Ingen datePublished/dateModified i schema"]);
    const bad = (d.badAlt||0) + allp.reduce((s,p) => s + (p.imgsNoAlt||0), 0);
    if (bad) f.push([3, `${bad} billeder mangler alt-tekst`]);
    return { total: a+b+c+e, adgang: a, forstaaelse: b, citerbarhed: c, dybde: e,
      findings: f.sort((x,y) => x[0]-y[0]), llmsTxt: d.llmsTxt };
  }

  /* ── render ───────────────────────────────────────────────── */
  function colorClass(pct) { return pct >= 70 ? "geo-green" : pct >= 40 ? "geo-amber" : "geo-red"; }
  function barColor(pct) { return pct >= 70 ? "#10b981" : pct >= 40 ? "#f59e0b" : "#ef4444"; }

  function bar(label, val, max) {
    const pct = Math.round(val / max * 100);
    return `<div class="geo-row"><span class="geo-label">${label}</span>
      <div class="geo-track"><div class="geo-fill" style="width:${pct}%;background:${barColor(pct)}"></div></div>
      <span class="geo-num">${val}/${max}</span></div>`;
  }

  function render(r) {
    const pct = Math.round(r.total);
    const cls = colorClass(pct);
    const findings = r.findings.map(([p,t]) =>
      `<div class="geo-finding"><span class="geo-p${p}">P${p}</span><span>${t}</span></div>`).join("");
    document.getElementById("geo-body").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:2px">${location.hostname}</div>
          ${r.llmsTxt ? '<div class="geo-llms">✓ llms.txt fundet</div>' : ''}
        </div>
        <div class="geo-score ${cls}">${r.total}<span style="font-size:14px;font-weight:400;color:#94a3b8">/100</span></div>
      </div>
      ${bar("Adgang", r.adgang, 25)}
      ${bar("Forståelse", r.forstaaelse, 25)}
      ${bar("Citerbarhed", r.citerbarhed, 25)}
      ${bar("Dybde", r.dybde, 25)}
      ${findings ? `<hr class="geo-sep">${findings}` : ''}`;
  }

  collect().then(d => render(score(location.href, d)))
           .catch(e => { document.getElementById("geo-body").innerHTML = `<div class="geo-spin" style="color:#ef4444">Fejl: ${e.message}</div>`; });
})();
