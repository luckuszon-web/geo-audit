(function () {
  if (window.__geoAudit) { window.__geoAudit.toggle(); return; }

  /* ── styles ───────────────────────────────────────────────── */
  const css = `
    #geo-panel{all:initial;position:fixed;top:16px;right:16px;width:390px;max-height:93vh;
      overflow-y:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;
      box-shadow:0 8px 32px rgba(0,0,0,.18);font:13px/1.5 system-ui,sans-serif;
      color:#1e293b;z-index:2147483647}
    #geo-panel *{box-sizing:border-box}
    #geo-head{display:flex;justify-content:space-between;align-items:center;
      padding:14px 16px;border-bottom:1px solid #f1f5f9;font-weight:700;font-size:15px;
      position:sticky;top:0;background:#fff;z-index:1}
    #geo-close{cursor:pointer;font-size:20px;color:#94a3b8;line-height:1;padding:0 2px}
    #geo-body{padding:14px}
    .geo-intro{font-size:12px;color:#64748b;background:#f8fafc;border-radius:8px;
      padding:9px 11px;margin-bottom:12px;line-height:1.6}
    .geo-total{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
    .geo-score{font-size:40px;font-weight:800;line-height:1}
    .geo-green{color:#10b981}.geo-amber{color:#f59e0b}.geo-red{color:#ef4444}
    .geo-llms{font-size:11px;color:#10b981}
    .geo-cat{border:1px solid #e2e8f0;border-radius:10px;margin-bottom:7px;overflow:hidden}
    .geo-cat-head{display:flex;align-items:center;gap:9px;padding:9px 11px;cursor:pointer;
      user-select:none;background:#fff;transition:background .1s}
    .geo-cat-head:hover{background:#f8fafc}
    .geo-cat-label{font-size:13px;font-weight:600;color:#374151;flex:1}
    .geo-track{flex:1;background:#f1f5f9;border-radius:4px;height:7px;min-width:50px}
    .geo-fill{height:7px;border-radius:4px}
    .geo-num{font-size:11px;font-variant-numeric:tabular-nums;color:#64748b;width:32px;text-align:right}
    .geo-chevron{font-size:10px;color:#94a3b8;transition:transform .2s;width:12px;text-align:center}
    .geo-chevron.open{transform:rotate(90deg)}
    .geo-cat-body{display:none;padding:0 11px 11px;border-top:1px solid #f1f5f9}
    .geo-cat-body.open{display:block}
    .geo-desc{font-size:12px;color:#64748b;line-height:1.6;margin:9px 0 10px}
    .geo-findings-head{font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;
      letter-spacing:.05em;margin-bottom:5px}
    .geo-finding{display:flex;gap:7px;margin:5px 0;font-size:12px;line-height:1.5}
    .geo-p1{color:#ef4444;font-weight:700;flex-shrink:0}
    .geo-p2{color:#f59e0b;font-weight:700;flex-shrink:0}
    .geo-p3{color:#94a3b8;font-weight:700;flex-shrink:0}
    .geo-ok{font-size:12px;color:#10b981;margin-top:5px}
    .geo-metric{display:flex;justify-content:space-between;font-size:12px;
      color:#475569;padding:4px 0;border-bottom:1px solid #f8fafc}
    .geo-metric-val{font-weight:600;color:#1e293b}
    .geo-spin{text-align:center;padding:28px;color:#94a3b8;font-size:13px}
    .geo-pill{display:inline-block;background:#f1f5f9;border-radius:6px;
      padding:3px 8px;font-size:11px;color:#475569;margin:2px 2px 2px 0}
    .geo-pill.gap{background:#fef3c7;color:#92400e}
    .geo-code{background:#f1f5f9;border-radius:8px;padding:10px;font:11px/1.6 monospace;
      color:#374151;white-space:pre-wrap;word-break:break-all;margin-top:8px;max-height:200px;overflow-y:auto}
    .geo-copy-btn{margin-top:7px;width:100%;background:#f1f5f9;border:none;border-radius:7px;
      padding:7px;font-size:12px;color:#374151;cursor:pointer;transition:background .1s}
    .geo-copy-btn:hover{background:#e2e8f0}
    .geo-copy-btn.ok{background:#d1fae5;color:#065f46}
    .geo-export-btn{margin-top:12px;width:100%;background:#0f172a;border:none;border-radius:9px;
      padding:10px;font-size:13px;font-weight:600;color:#fff;cursor:pointer;transition:background .1s}
    .geo-export-btn:hover{background:#1e293b}
    .geo-export-btn.ok{background:#059669}
    .geo-warn{font-size:11px;color:#f59e0b;background:#fffbeb;border-radius:6px;
      padding:6px 9px;margin-top:6px;line-height:1.5}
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

  /* ── kategoribeskrivelser ─────────────────────────────────── */
  const CAT_INFO = {
    adgang: {
      label: "Adgang",
      desc: `AI-crawlere (GPTBot, ClaudeBot m.fl.) skal først og fremmest <em>have lov til</em> at besøge og indeksere dit site. Blokeres de i <code>robots.txt</code>, ser de aldrig dit indhold. Et sitemap med opdaterede datoer fortæller AI-motorer hvilke sider der er vigtige og hvornår de sidst er ændret. Et forkert canonical-tag er kritisk: det fortæller søgemaskiner at en <em>anden</em> side er originalen, så dit eget indhold ignoreres som kopi.`
    },
    forstaaelse: {
      label: "Forståelse",
      desc: `AI-motorer bygger en model af verden baseret på kendte <em>entiteter</em> — virksomheder, personer, steder. Schema-markup (JSON-LD) er den direkte vej til at fortælle en AI hvem du er, hvad du laver og hvem du er forbundet med. <code>sameAs</code>-links til CVR, LinkedIn og Google Business hjælper AI med at bekræfte din identitet. <strong>Entitetstæthed</strong> måler hvor mange navngivne entiteter (produkter, steder, titler) der optræder per 100 ord — lav tæthed giver AI lidt at holde fast i.`
    },
    citerbarhed: {
      label: "Citerbarhed",
      desc: `Når en bruger spørger en AI, trækker den svar fra sider der <em>matcher spørgsmålets form</em>. Overskrifter formuleret som spørgsmål (H2: "Hvad koster en tagmaler?") øger chancen for et direkte citat. Konkrete tal (priser, m², årstal) giver AI noget præcist at citere. Et FAQ-schema markerer direkte at du besvarer specifikke spørgsmål. Links til eksterne kilder som brancheforeninger styrker troværdighed.`
    },
    dybde: {
      label: "Dybde",
      desc: `AI-motorer foretrækker sites der <em>dækker et emne grundigt</em> frem for én bred side. Har du én ydelse? Giv den sin egen side. Undersider med under 300 ord er for tynde til at blive citeret som autoritative. Datoer i schema (<code>datePublished</code>, <code>dateModified</code>) er et aktualitetssignal — AI-motorer er varsomme med at citere gammelt eller udateret indhold.`
    }
  };

  /* ── collector ────────────────────────────────────────────── */
  const AI_BOTS = ["GPTBot","OAI-SearchBot","ChatGPT-User","ClaudeBot","Claude-SearchBot",
    "anthropic-ai","PerplexityBot","Google-Extended","CCBot","Applebot-Extended"];

  async function collect() {
    const host = location.host.replace(/^www\./, "");
    const get = async (p) => {
      try {
        const r = await fetch(p, { redirect:"follow", cache:"no-store" });
        return { status:r.status, text:await r.text(), url:r.url };
      } catch { return { status:0, text:"", url:p }; }
    };

    // robots.txt
    const rb = await get("/robots.txt");
    const groups = []; let cur = null;
    if (rb.status === 200) for (const raw of rb.text.split(/\r?\n/)) {
      const l = raw.replace(/#.*/, "").trim(); if (!l) continue;
      const ci = l.indexOf(":"); if (ci === -1) continue;
      const key = l.slice(0,ci).trim().toLowerCase(), val = l.slice(ci+1).trim();
      if (key === "user-agent") { if (!cur || cur.rules.length) { cur={ua:[],rules:[]}; groups.push(cur); } cur.ua.push(val.toLowerCase()); }
      else if ((key==="disallow"||key==="allow") && cur) cur.rules.push([key,val]);
    }
    const blocked = (bot) => {
      const b = bot.toLowerCase();
      const g = groups.find(g=>g.ua.some(u=>u!=="*"&&b.includes(u))) || groups.find(g=>g.ua.includes("*"));
      return !!g && g.rules.some(([k,v])=>k==="disallow"&&v==="/") && !g.rules.some(([k,v])=>k==="allow"&&v==="/");
    };
    const smDecl = (rb.text.match(/^\s*sitemap:\s*(\S+)/gim)||[]).map(s=>s.replace(/^\s*sitemap:\s*/i,""));

    // sitemap
    const parseSm = (t) => { const d=new DOMParser().parseFromString(t,"application/xml");
      return { locs:[...d.getElementsByTagName("loc")].map(n=>n.textContent.trim()),
               lm:d.getElementsByTagName("lastmod").length, idx:d.getElementsByTagName("sitemapindex").length>0 }; };
    let s=await get("/sitemap.xml"), p={locs:[],lm:0};
    if (s.status===200) { p=parseSm(s.text); if (p.idx&&p.locs[0]) { const sub=await get(p.locs[0]); if (sub.status===200) p=parseSm(sub.text); } }
    const crossHost = [...smDecl,...p.locs].some(u=>{try{return new URL(u).host.replace(/^www\./,"")!==host;}catch{return false;}});

    // llms.txt – validér og forbered generator
    const llmsR = await get("/llms.txt");
    const llmsData = parseLlmsTxt(llmsR, p.locs, host, location.origin);

    // sideanalyse
    const analyze = (html, url) => {
      const d = new DOMParser().parseFromString(html,"text/html");
      const types=new Set(); let sameAs=0,dates=0;
      const walk=(o)=>{if(!o||typeof o!=="object")return;if(Array.isArray(o))return o.forEach(walk);
        if(o["@type"])[].concat(o["@type"]).forEach(t=>types.add(t));
        if(o.sameAs)sameAs+=[].concat(o.sameAs).length;
        if(o.dateModified||o.datePublished)dates++;
        Object.values(o).forEach(walk);};
      d.querySelectorAll('script[type="application/ld+json"]').forEach(x=>{try{walk(JSON.parse(x.textContent));}catch{types.add("INVALID_JSON");}});
      const canon=d.querySelector('link[rel="canonical"]')?.getAttribute("href");
      const canonicalHost=canon?new URL(canon,url).host.replace(/^www\./,""):null;
      const imgs=[...d.querySelectorAll("img")];
      d.querySelectorAll("script,style,noscript,svg").forEach(n=>n.remove());
      const body=(d.body?.textContent||"").replace(/\s+/g," ").trim();
      const ext=[...d.querySelectorAll("a[href]")].map(a=>{try{return new URL(a.getAttribute("href"),url);}catch{return null;}})
        .filter(u=>u&&u.protocol.startsWith("http")&&u.host.replace(/^www\./,"")!==host
          &&!/facebook|instagram|linkedin|google|youtube|tiktok|twitter|x\.com/.test(u.host)).length;
      const hs=[...d.querySelectorAll("h1,h2,h3")];
      return { url, title:d.title?.trim()||null,
        lang:d.documentElement.getAttribute("lang"), canonical:!!canon, canonicalHost,
        og:!!d.querySelector('meta[property="og:title"]'), h1:d.querySelectorAll("h1").length,
        questionHeadings:hs.filter(h=>/\?\s*$/.test(h.textContent.trim())).length,
        questionTexts:hs.filter(h=>/\?\s*$/.test(h.textContent.trim())).map(h=>h.textContent.trim()),
        words:body?body.split(" ").length:0,
        numbers:(body.match(/\b\d+([.,]\d+)?\s?(%|kr|år|m2|m²|kvm|timer|kunder|projekter)/gi)||[]).length,
        extLinks:ext, faq:/faq|ofte stillede|spørgsmål og svar/i.test(body),
        phone:/(\+45\s?)?(\d{2}\s?){4}/.test(body), cvr:/cvr/i.test(body),
        schemaTypes:[...types], sameAs, schemaDates:dates,
        imgs:imgs.length, imgsNoAlt:imgs.filter(i=>!i.getAttribute("alt")).length,
        badAlt:imgs.filter(i=>/src=|undefined|null/i.test(i.getAttribute("alt")||"")).length,
        entityDensity:calcEntityDensity(body) };
    };

    const home=await get("/");
    const homeA=analyze(home.text,home.url||location.href);
    const pages=[];
    for (const u of p.locs.filter(u=>{try{const x=new URL(u);return x.host.replace(/^www\./,"")===host&&x.pathname!=="/";}catch{return false;}}).slice(0,5)) {
      const r=await get(u); if(r.status===200) pages.push(analyze(r.text,u));
    }
    return { origin:location.origin, robots:{status:rb.status}, aiBotsBlocked:AI_BOTS.filter(blocked),
      sitemap:{status:s.status,urls:p.locs.length,withLastmod:p.lm,crossHost},
      llmsTxt:llmsR.status===200, llmsData,
      canonicalHost:homeA.canonicalHost, badAlt:homeA.badAlt, home:homeA, pages };
  }

  /* ── llms.txt validator + generator ──────────────────────── */
  function parseLlmsTxt(res, sitemapLocs, host, origin) {
    if (res.status !== 200) {
      return { exists:false, issues:[], generated:generateLlmsTxt(null, sitemapLocs, host, origin) };
    }
    const text = res.text;
    const issues = [];
    const lines = text.split(/\r?\n/);
    const hasH1 = lines.some(l => /^#\s+\S/.test(l));
    const hasBlockquote = lines.some(l => /^>\s+\S/.test(l));
    const links = [...text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g)].map(m=>({title:m[1],url:m[2]}));
    const hasSections = /^##\s+/m.test(text);

    if (!hasH1) issues.push([2, "Mangler overskrift (#) med sitenavn"]);
    if (!hasBlockquote) issues.push([2, "Mangler en-linje beskrivelse (> tekst) øverst"]);
    if (!hasSections) issues.push([2, "Ingen sektioner (## Overskrift) — AI kan ikke navigere indholdet"]);
    if (!links.length) issues.push([1, "Ingen links til indholdssider — llms.txt er næsten tom for AI"]);

    // Tjek dækning mod sitemap
    const linkedHosts = new Set(links.map(l=>{try{return new URL(l.url).host.replace(/^www\./,"");}catch{return ""}}));
    if (links.length && !linkedHosts.has(host)) issues.push([1, "Links i llms.txt peger ikke på dette domæne"]);

    const sitemapCoverage = sitemapLocs.length
      ? Math.round(links.filter(l=>sitemapLocs.includes(l.url)).length / Math.min(sitemapLocs.length,20)*100)
      : null;
    if (sitemapCoverage !== null && sitemapCoverage < 50)
      issues.push([2, `Kun ${sitemapCoverage}% af sitemap-sider er nævnt i llms.txt`]);

    return { exists:true, issues, links:links.length, hasSections, hasH1, hasBlockquote,
      sitemapCoverage, raw:text,
      generated: issues.length ? generateLlmsTxt(text, sitemapLocs, host, origin) : null };
  }

  function generateLlmsTxt(existing, sitemapLocs, host, origin) {
    const title = document.title?.trim() || host;
    const descEl = document.querySelector('meta[name="description"]');
    const desc = descEl?.getAttribute("content")?.trim() || `Indhold fra ${host}`;
    const pages = sitemapLocs
      .filter(u=>{try{return new URL(u).host.replace(/^www\./,"")===host;}catch{return false;}})
      .slice(0, 20);
    // Gruppér efter første path-segment
    const groups = {};
    pages.forEach(u => {
      const seg = new URL(u).pathname.split("/").filter(Boolean)[0] || "sider";
      if (!groups[seg]) groups[seg] = [];
      groups[seg].push(u);
    });
    if (!Object.keys(groups).length) groups["sider"] = [`${origin}/`];
    const sections = Object.entries(groups).map(([seg, urls]) =>
      `## ${seg.charAt(0).toUpperCase()+seg.slice(1)}\n`+urls.map(u=>`- [${u.replace(origin,"")||"/"}](${u})`).join("\n")
    ).join("\n\n");
    return `# ${title}\n\n> ${desc}\n\n${sections}`;
  }

  /* ── entitetstæthed ───────────────────────────────────────── */
  function calcEntityDensity(text) {
    if (!text) return 0;
    const words = text.split(/\s+/);
    if (words.length < 20) return 0;
    // Kapitaliserede ord der IKKE starter en sætning
    let count = 0;
    for (let i = 1; i < words.length; i++) {
      const prev = words[i-1];
      const w = words[i].replace(/[^\wÆæØøÅå]/g,"");
      const sentenceStart = /[.!?]$/.test(prev);
      if (!sentenceStart && w.length >= 3 && /^[A-ZÆØÅ]/.test(w)) count++;
    }
    return Math.round(count / words.length * 100);
  }

  /* ── scorer ───────────────────────────────────────────────── */
  const ORG_TYPES = new Set(["LocalBusiness","Organization","ProfessionalService","RealEstateAgent",
    "MedicalClinic","HomeAndConstructionBusiness","GeneralContractor"]);

  function score(url, d) {
    const h=d.home, pages=d.pages, allp=[h,...pages];
    const f = [];
    const add = (p, cat, txt) => f.push([p, cat, txt]);

    let a=0;
    if (d.aiBotsBlocked.length===0) a+=8;
    else add(1,"adgang",`robots.txt blokerer ${d.aiBotsBlocked.join(", ")} — disse crawlere indekserer ikke dit indhold, uanset hvor godt det er skrevet`);
    if (d.sitemap.status===200&&!d.sitemap.crossHost) a+=6;
    else if (d.sitemap.crossHost) add(1,"adgang","Sitemap peger på et andet domæne — AI-crawlere antager at indholdet tilhører det andet site");
    else add(2,"adgang","Intet sitemap.xml — AI-crawlere opdager kun de sider de tilfældigvis linker sig frem til");
    if (d.sitemap.urls&&d.sitemap.withLastmod/d.sitemap.urls>=0.8) a+=3;
    else if (d.sitemap.urls) add(2,"adgang",`Kun ${d.sitemap.withLastmod}/${d.sitemap.urls} sitemap-URL'er har <lastmod> — uden opdateringsdato kan AI ikke prioritere friskt indhold`);
    const siteHost=new URL(url).host.replace(/^www\./,"");
    if (d.canonicalHost&&d.canonicalHost!==siteHost) add(1,"adgang",`KRITISK: canonical peger på ${d.canonicalHost} — Google og AI-motorer får direkte besked om at betragte dit site som kopi`);
    else a+=8;

    let b=0;
    const types=new Set(h.schemaTypes);
    if ([...types].some(t=>ORG_TYPES.has(t))) b+=8;
    else add(1,"forstaaelse","Mangler Organization/LocalBusiness JSON-LD — AI kan ikke fastslå at du er en navngiven virksomhed");
    if (h.sameAs) b+=4;
    else add(2,"forstaaelse","Ingen sameAs-links i schema — AI bruger disse til at krydstjekke din identitet mod CVR, LinkedIn og Google Business");
    const nap=[h.phone,h.cvr,types.has("PostalAddress")].filter(Boolean).length;
    b+=[0,3,6,9][nap]; b+=h.og?2:0; b+=h.lang?2:0;
    if (!h.phone) add(2,"forstaaelse","Intet telefonnummer i HTML — NAP-konsistens er primært signal til at bekræfte lokal virksomhed");
    if (!h.cvr) add(3,"forstaaelse","CVR-nummer mangler — stærkeste enkelt-signal for at en dansk virksomhed er reel og verificerbar");
    const avgEntityDensity = Math.round(allp.reduce((s,p)=>s+(p.entityDensity||0),0)/allp.length);
    if (avgEntityDensity < 3) add(2,"forstaaelse",`Lav entitetstæthed (${avgEntityDensity} navngivne entiteter per 100 ord) — tilføj produktnavne, stednavne og titler så AI har noget præcist at citere`);

    let c=0;
    const qh=allp.reduce((s,p)=>s+p.questionHeadings,0);
    c+=Math.min(qh,6);
    if (qh<3) add(1,"citerbarhed",`Kun ${qh} spørgsmålsoverskrifter — AI-svar matcher spørgsmålsform direkte, og en H2 der lyder som et spørgsmål citeres hyppigere`);
    const hasFaqSchema=allp.some(p=>p.schemaTypes.includes("FAQPage"));
    const anyFaq=allp.some(p=>p.faq);
    c+=hasFaqSchema?4:anyFaq?2:0;
    if (anyFaq&&!hasFaqSchema) add(2,"citerbarhed","FAQ-tekst fundet, men ingen FAQPage-schema — JSON-LD fortæller eksplicit til AI at du besvarer spørgsmål");
    else if (!anyFaq) add(2,"citerbarhed","Ingen FAQ-sektion — overvej en side med de 5–8 spørgsmål dine kunder faktisk stiller");
    const nums=allp.reduce((s,p)=>s+(p.numbers||0),0);
    c+=Math.min(nums,8);
    if (nums<4) add(2,"citerbarhed",`Kun ${nums} konkrete tal — AI citerer præfereret fakta der kan stå alene som et præcist svar`);
    const ext=allp.reduce((s,p)=>s+(p.extLinks||0),0);
    c+=Math.min(ext,4);
    if (ext===0) add(3,"citerbarhed","Ingen links til eksterne kilder — links til brancheforeninger og myndigheder styrker troværdighed");
    c+=h.words>=600?3:h.words>=300?1:0;

    let e=0;
    e+=Math.min(pages.length*2,10);
    if (!pages.length) add(1,"dybde","Kun én side — AI citerer sider der dækker ét emne grundigt. Tre ydelser = tre sider");
    if (pages.length) {
      const avg=pages.reduce((s,p)=>s+p.words,0)/pages.length;
      e+=avg>=400?8:avg>=250?4:1;
      if (avg<300) add(2,"dybde",`Undersider er tynde (gns. ${Math.round(avg)} ord) — under 300 ord er ikke nok til at blive anset som autoritativ kilde`);
    }
    const dated=allp.reduce((s,p)=>s+p.schemaDates,0);
    e+=Math.min(dated*3,7);
    if (dated===0) add(2,"dybde","Ingen datePublished/dateModified i schema — AI er varsom med at citere udateret indhold som faktuel kilde");
    const bad=(d.badAlt||0)+allp.reduce((s,p)=>s+(p.imgsNoAlt||0),0);
    if (bad) add(3,"dybde",`${bad} billeder mangler alt-tekst — AI-crawlere læser alt-tekst som en del af sideindholdet`);

    return { total:a+b+c+e, adgang:a, forstaaelse:b, citerbarhed:c, dybde:e,
      findings:f.sort((x,y)=>x[0]-y[0]), llmsTxt:d.llmsTxt,
      avgEntityDensity, questionTexts:allp.flatMap(p=>p.questionTexts||[]) };
  }

  /* ── spørgsmålsgab (Google Suggest) ──────────────────────── */
  async function fetchQuestionGaps(siteTitle, existingQuestions) {
    const stopwords = new Set(["og","i","på","til","for","af","med","en","et","er","den","det","de","vi","du","at","som","fra","om"]);
    const topic = siteTitle.split(/\s+/).find(w=>!stopwords.has(w.toLowerCase())&&w.length>3) || siteTitle.split(" ")[0];
    const seeds = [`${topic} hvad`, `${topic} hvordan`, `${topic} pris`, `${topic} hvornår`];
    const all = new Set();
    for (const q of seeds) {
      try {
        const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(q)}&hl=da`,
          { signal:AbortSignal.timeout(4000) });
        const data = await r.json();
        (data[1]||[]).forEach(s => all.add(s));
      } catch {}
    }
    const qWords = /\b(hvad|hvordan|hvorfor|hvornår|hvor|kan|skal|koster|er det|bruges|virker|er bedst)\b/i;
    const suggestions = [...all].filter(s=>qWords.test(s));
    const existing = existingQuestions.map(q=>q.toLowerCase());
    const gaps = suggestions.filter(q=>!existing.some(e=>e.includes(q.split(" ")[1]||"")));
    return { topic, gaps:gaps.slice(0,8), total:suggestions.length };
  }

  /* ── render helpers ───────────────────────────────────────── */
  function barColor(pct) { return pct>=70?"#10b981":pct>=40?"#f59e0b":"#ef4444"; }
  function scoreClass(n) { return n>=70?"geo-green":n>=40?"geo-amber":"geo-red"; }

  function toggleSection(head) {
    head.nextElementSibling.classList.toggle("open");
    head.querySelector(".geo-chevron").classList.toggle("open");
  }

  function catSection(key, val, max, findings, extraHtml="") {
    const pct = Math.round(val/max*100);
    const info = CAT_INFO[key];
    const catFindings = findings.filter(f=>f[1]===key);
    const findingsHtml = catFindings.length
      ? catFindings.map(([p,,t])=>`<div class="geo-finding"><span class="geo-p${p}">P${p}</span><span>${t}</span></div>`).join("")
      : `<div class="geo-ok">✓ Ingen fund — ser godt ud</div>`;
    return `
      <div class="geo-cat">
        <div class="geo-cat-head" onclick="(${toggleSection.toString()})(this)">
          <span class="geo-cat-label">${info.label}</span>
          <div class="geo-track"><div class="geo-fill" style="width:${pct}%;background:${barColor(pct)}"></div></div>
          <span class="geo-num">${val}/${max}</span>
          <span class="geo-chevron">▶</span>
        </div>
        <div class="geo-cat-body">
          <p class="geo-desc">${info.desc}</p>
          ${extraHtml}
          <div class="geo-findings-head">Fund</div>
          ${findingsHtml}
        </div>
      </div>`;
  }

  function llmsSection(llmsData) {
    const { exists, issues, links, sitemapCoverage, generated } = llmsData;
    const statusHtml = exists
      ? `<div class="geo-metric"><span>Links i filen</span><span class="geo-metric-val">${links}</span></div>
         ${sitemapCoverage!==null?`<div class="geo-metric"><span>Sitemap-dækning</span><span class="geo-metric-val">${sitemapCoverage}%</span></div>`:""}`
      : `<div class="geo-warn">Filen findes ikke — llms.txt er AI-motorernes primære navigationspunkt for dit indhold. Her er et udkast til dig:</div>`;
    const issuesHtml = issues.length
      ? issues.map(([p,t])=>`<div class="geo-finding"><span class="geo-p${p}">P${p}</span><span>${t}</span></div>`).join("")
      : exists ? `<div class="geo-ok">✓ llms.txt ser korrekt ud</div>` : "";
    const genHtml = generated ? `
      <div class="geo-findings-head" style="margin-top:10px">Genereret udkast</div>
      <div class="geo-code" id="geo-llms-code">${escHtml(generated)}</div>
      <button class="geo-copy-btn" onclick="copyCode('geo-llms-code',this)">Kopier llms.txt</button>` : "";
    return `
      <div class="geo-cat">
        <div class="geo-cat-head" onclick="(${toggleSection.toString()})(this)">
          <span class="geo-cat-label">llms.txt</span>
          <span style="font-size:11px;color:${exists&&!issues.length?"#10b981":exists?"#f59e0b":"#ef4444"};margin-right:4px">
            ${exists&&!issues.length?"✓ OK":exists?"⚠ Mangler noget":"✗ Mangler"}
          </span>
          <span class="geo-chevron">▶</span>
        </div>
        <div class="geo-cat-body">
          <p class="geo-desc">llms.txt er en simpel tekstfil i roden af dit site der forklarer AI-motorer hvilke sider der er vigtige og hvad de indeholder — tænk på det som et kort til AI, i stedet for et sitemap der bare lister URL'er.</p>
          ${statusHtml}${issuesHtml}${genHtml}
        </div>
      </div>`;
  }

  function questionGapSection() {
    return `
      <div class="geo-cat" id="geo-gap-section">
        <div class="geo-cat-head" onclick="(${toggleSection.toString()})(this)">
          <span class="geo-cat-label">Spørgsmålsgab</span>
          <span style="font-size:11px;color:#94a3b8;margin-right:4px">Henter…</span>
          <span class="geo-chevron">▶</span>
        </div>
        <div class="geo-cat-body">
          <p class="geo-desc">Spørgsmål som brugere faktisk stiller Google inden for dit emne — som dit site endnu ikke besvarer. Hvert ubesvaret spørgsmål er en mulighed for at tiltrække AI-citater.</p>
          <div id="geo-gap-content"><div style="color:#94a3b8;font-size:12px;padding:8px 0">Henter Google Suggest…</div></div>
        </div>
      </div>`;
  }

  function escHtml(s) {
    return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }

  /* ── clipboard ────────────────────────────────────────────── */
  function copyCode(id, btn) {
    const text = document.getElementById(id)?.innerText || "";
    navigator.clipboard.writeText(text).then(()=>{
      btn.textContent = "✓ Kopieret"; btn.classList.add("ok");
      setTimeout(()=>{ btn.textContent = btn.dataset.label||"Kopier"; btn.classList.remove("ok"); }, 2000);
    });
  }
  window._geoCopy = copyCode; // expose for inline onclick

  function buildMarkdownReport(r, url) {
    const date = new Date().toISOString().slice(0,10);
    const lines = [
      `# GEO Audit: ${new URL(url).hostname} — ${r.total}/100`,
      `Dato: ${date}`,
      ``,
      `## Oversigt`,
      `| Søjle | Score |`,
      `|---|---|`,
      `| Adgang | ${r.adgang}/25 |`,
      `| Forståelse | ${r.forstaaelse}/25 |`,
      `| Citerbarhed | ${r.citerbarhed}/25 |`,
      `| Dybde | ${r.dybde}/25 |`,
      ``,
    ];
    const cats = {adgang:"Adgang",forstaaelse:"Forståelse",citerbarhed:"Citerbarhed",dybde:"Dybde"};
    for (const [key, label] of Object.entries(cats)) {
      const catF = r.findings.filter(f=>f[1]===key);
      if (catF.length) { lines.push(`## ${label}`); catF.forEach(([p,,t])=>lines.push(`- **P${p}** ${t}`)); lines.push(""); }
    }
    if (r.llmsTxt !== undefined) lines.push(`llms.txt: ${r.llmsTxt?"Fundet":"Mangler"}`);
    return lines.join("\n");
  }

  /* ── main render ──────────────────────────────────────────── */
  function render(r, d, url) {
    const pct = r.total;
    const entityMetric = `<div class="geo-metric"><span>Entitetstæthed</span>
      <span class="geo-metric-val ${r.avgEntityDensity<3?"geo-red":r.avgEntityDensity<6?"geo-amber":"geo-green"}">
        ${r.avgEntityDensity} per 100 ord</span></div>`;

    document.getElementById("geo-body").innerHTML = `
      <div class="geo-intro">Scorer hvor godt dit site kan blive <strong>fundet, forstået og citeret</strong> af AI-søgemaskiner som ChatGPT, Perplexity og Claude. Fire søjler, 25 point hver.</div>
      <div class="geo-total">
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:3px">${location.hostname}</div>
          ${r.llmsTxt?'<div class="geo-llms">✓ llms.txt fundet</div>':''}
        </div>
        <div class="geo-score ${scoreClass(pct)}">${r.total}<span style="font-size:14px;font-weight:400;color:#94a3b8">/100</span></div>
      </div>
      ${catSection("adgang",    r.adgang,    25, r.findings)}
      ${catSection("forstaaelse", r.forstaaelse, 25, r.findings, entityMetric)}
      ${catSection("citerbarhed", r.citerbarhed, 25, r.findings)}
      ${catSection("dybde",     r.dybde,     25, r.findings)}
      ${llmsSection(d.llmsData)}
      ${questionGapSection()}
      <div id="geo-report-code" class="geo-code" style="display:none"></div>
      <button class="geo-export-btn" id="geo-export-btn" onclick="
        var c=document.getElementById('geo-report-code');
        var e=document.getElementById('geo-export-btn');
        var md=${JSON.stringify(buildMarkdownReport(r, url))};
        c.style.display=c.style.display==='none'?'block':'none';
        c.innerText=md;
        if(c.style.display!=='none'){navigator.clipboard.writeText(md).then(()=>{e.textContent='✓ Rapport kopieret';e.classList.add('ok');setTimeout(()=>{e.textContent='Kopier rapport som markdown';e.classList.remove('ok');},2500);});}
        else{e.textContent='Kopier rapport som markdown';}
      ">Kopier rapport som markdown</button>`;

    // Hent spørgsmålsgab asynkront
    fetchQuestionGaps(d.home?.title||location.hostname, r.questionTexts)
      .then(({topic, gaps, total}) => {
        const el = document.getElementById("geo-gap-content");
        const hdr = document.querySelector("#geo-gap-section .geo-cat-head span:nth-child(2)");
        if (!el) return;
        if (!gaps.length) {
          el.innerHTML = `<div style="color:#94a3b8;font-size:12px;padding:4px 0">Ingen spørgsmålsgab fundet for emnet "${topic}"</div>`;
          if (hdr) hdr.textContent = "Ingen gab";
          return;
        }
        if (hdr) { hdr.style.color="#f59e0b"; hdr.textContent = `${gaps.length} gab`; }
        el.innerHTML = `
          <div class="geo-findings-head">Spørgsmål brugere stiller om "${topic}" — som dit site ikke besvarer</div>
          ${gaps.map(q=>`<span class="geo-pill gap">${q}</span>`).join("")}
          <div style="font-size:11px;color:#94a3b8;margin-top:8px">Kilde: Google Suggest. Overvej at tilføje disse som H2/H3 på relevante sider.</div>`;
      })
      .catch(() => {
        const el = document.getElementById("geo-gap-content");
        const hdr = document.querySelector("#geo-gap-section .geo-cat-head span:nth-child(2)");
        if (el) el.innerHTML = `<div style="color:#94a3b8;font-size:12px;padding:4px 0">Google Suggest ikke tilgængeligt fra denne browser</div>`;
        if (hdr) hdr.textContent = "Ikke tilgængeligt";
      });
  }

  collect()
    .then(d => { const r = score(location.href, d); render(r, d, location.href); })
    .catch(e => { document.getElementById("geo-body").innerHTML=`<div class="geo-spin" style="color:#ef4444">Fejl: ${e.message}</div>`; });
})();
