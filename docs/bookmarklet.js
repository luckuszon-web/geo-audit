(function () {
  if (window.__geoAudit) { window.__geoAudit.toggle(); return; }

  /* ── styles ───────────────────────────────────────────────── */
  const css = `
    #geo-panel{all:initial;position:fixed;top:16px;right:16px;width:380px;max-height:92vh;
      overflow-y:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;
      box-shadow:0 8px 32px rgba(0,0,0,.18);font:14px/1.5 system-ui,sans-serif;
      color:#1e293b;z-index:2147483647}
    #geo-panel *{box-sizing:border-box}
    #geo-head{display:flex;justify-content:space-between;align-items:center;
      padding:14px 16px;border-bottom:1px solid #f1f5f9;font-weight:700;font-size:15px}
    #geo-close{cursor:pointer;font-size:20px;color:#94a3b8;line-height:1;padding:0 2px}
    #geo-body{padding:16px}
    .geo-intro{font-size:12px;color:#64748b;background:#f8fafc;border-radius:8px;
      padding:10px 12px;margin-bottom:14px;line-height:1.6}
    .geo-total{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
    .geo-score{font-size:40px;font-weight:800;line-height:1}
    .geo-green{color:#10b981}.geo-amber{color:#f59e0b}.geo-red{color:#ef4444}
    .geo-llms{font-size:11px;color:#10b981}
    .geo-cat{border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;overflow:hidden}
    .geo-cat-head{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;
      user-select:none;background:#fff;transition:background .1s}
    .geo-cat-head:hover{background:#f8fafc}
    .geo-cat-label{font-size:13px;font-weight:600;color:#374151;flex:1}
    .geo-track{flex:1;background:#f1f5f9;border-radius:4px;height:7px;min-width:60px}
    .geo-fill{height:7px;border-radius:4px}
    .geo-num{font-size:12px;font-variant-numeric:tabular-nums;color:#64748b;width:32px;text-align:right}
    .geo-chevron{font-size:11px;color:#94a3b8;transition:transform .2s;width:14px;text-align:center}
    .geo-chevron.open{transform:rotate(90deg)}
    .geo-cat-body{display:none;padding:0 12px 12px;border-top:1px solid #f1f5f9}
    .geo-cat-body.open{display:block}
    .geo-desc{font-size:12px;color:#64748b;line-height:1.6;margin:10px 0 10px}
    .geo-findings-head{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;
      letter-spacing:.05em;margin-bottom:6px}
    .geo-finding{display:flex;gap:8px;margin:5px 0;font-size:12px;line-height:1.5}
    .geo-p1{color:#ef4444;font-weight:700;flex-shrink:0}.geo-p2{color:#f59e0b;font-weight:700;flex-shrink:0}
    .geo-p3{color:#94a3b8;font-weight:700;flex-shrink:0}
    .geo-ok{font-size:12px;color:#10b981;margin-top:6px}
    .geo-spin{text-align:center;padding:32px;color:#94a3b8;font-size:13px}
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
      desc: `AI-motorer bygger en model af verden baseret på kendte <em>entiteter</em> — virksomheder, personer, steder. Schema-markup (JSON-LD) er den direkte vej til at fortælle en AI hvem du er, hvad du laver og hvem du er forbundet med. <code>sameAs</code>-links til CVR, LinkedIn og Google Business hjælper AI med at bekræfte din identitet på tværs af kilder. Telefon og CVR fungerer som NAP-signaler (Name, Address, Phone) der bruges til lokal entitetsgenkendelse.`
    },
    citerbarhed: {
      label: "Citerbarhed",
      desc: `Når en bruger spørger en AI, trækker den svar fra sider der <em>matcher spørgsmålets form</em>. Overskrifter formuleret som spørgsmål (H2: "Hvad koster en tagmaler?") øger chancen for at din side citeres direkte. Konkrete tal (priser, m², årstal, antal kunder) giver AI noget præcist at citere. Et FAQ-schema markerer direkte at du besvarer specifikke spørgsmål. Links til eksterne kilder som brancheforeninger og myndighedssider styrker troværdighed.`
    },
    dybde: {
      label: "Dybde",
      desc: `AI-motorer foretrækker sites der <em>dækker et emne grundigt</em> frem for én bred side. Har du én ydelse? Giv den sin egen side. Har du tre? Tre sider. Undersider med under 300 ord er for tynde til at blive citeret som autoritative. Datoer i schema (<code>datePublished</code>, <code>dateModified</code>) er et aktualitetssignal — AI-motorer er varsomme med at citere gammelt eller udateret indhold som faktuel kilde.`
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
    const parseSm = (t) => { const d=new DOMParser().parseFromString(t,"application/xml");
      return { locs:[...d.getElementsByTagName("loc")].map(n=>n.textContent.trim()),
               lm:d.getElementsByTagName("lastmod").length, idx:d.getElementsByTagName("sitemapindex").length>0 }; };
    let s=await get("/sitemap.xml"), p={locs:[],lm:0};
    if (s.status===200) { p=parseSm(s.text); if (p.idx&&p.locs[0]) { const sub=await get(p.locs[0]); if (sub.status===200) p=parseSm(sub.text); } }
    const crossHost = [...smDecl,...p.locs].some(u=>{try{return new URL(u).host.replace(/^www\./,"")!==host;}catch{return false;}});
    const analyze = (html,url) => {
      const d=new DOMParser().parseFromString(html,"text/html");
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
      return { url, lang:d.documentElement.getAttribute("lang"), canonical:!!canon, canonicalHost,
        og:!!d.querySelector('meta[property="og:title"]'), h1:d.querySelectorAll("h1").length,
        questionHeadings:hs.filter(h=>/\?\s*$/.test(h.textContent.trim())).length,
        words:body?body.split(" ").length:0,
        numbers:(body.match(/\b\d+([.,]\d+)?\s?(%|kr|år|m2|m²|kvm|timer|kunder|projekter)/gi)||[]).length,
        extLinks:ext, faq:/faq|ofte stillede|spørgsmål og svar/i.test(body),
        phone:/(\+45\s?)?(\d{2}\s?){4}/.test(body), cvr:/cvr/i.test(body),
        schemaTypes:[...types], sameAs, schemaDates:dates,
        imgs:imgs.length, imgsNoAlt:imgs.filter(i=>!i.getAttribute("alt")).length,
        badAlt:imgs.filter(i=>/src=|undefined|null/i.test(i.getAttribute("alt")||"")).length };
    };
    const home=await get("/");
    const homeA=analyze(home.text,home.url||location.href);
    const pages=[];
    for (const u of p.locs.filter(u=>{try{const x=new URL(u);return x.host.replace(/^www\./,"")===host&&x.pathname!=="/";}catch{return false;}}).slice(0,5)) {
      const r=await get(u); if(r.status===200) pages.push(analyze(r.text,u));
    }
    return { origin:location.origin, robots:{status:rb.status}, aiBotsBlocked:AI_BOTS.filter(blocked),
      sitemap:{status:s.status,urls:p.locs.length,withLastmod:p.lm,crossHost},
      llmsTxt:(await get("/llms.txt")).status===200,
      canonicalHost:homeA.canonicalHost, badAlt:homeA.badAlt, home:homeA, pages };
  }

  /* ── scorer (findings tagget med kategori) ────────────────── */
  const ORG_TYPES = new Set(["LocalBusiness","Organization","ProfessionalService","RealEstateAgent",
    "MedicalClinic","HomeAndConstructionBusiness","GeneralContractor"]);

  function score(url, d) {
    const h=d.home, pages=d.pages, allp=[h,...pages];
    // findings: [prioritet, kategori, tekst]
    const f = [];
    const add = (p, cat, txt) => f.push([p, cat, txt]);

    let a=0;
    if (d.aiBotsBlocked.length===0) { a+=8; }
    else add(1,"adgang",`robots.txt blokerer ${d.aiBotsBlocked.join(", ")} — disse crawlere indekserer ikke dit indhold, uanset hvor godt det er skrevet`);
    if (d.sitemap.status===200&&!d.sitemap.crossHost) { a+=6; }
    else if (d.sitemap.crossHost) add(1,"adgang","Sitemap peger på et andet domæne — AI-crawlere følger ikke disse links og antager at indholdet tilhører det andet site");
    else add(2,"adgang","Intet sitemap.xml — AI-crawlere opdager kun de sider de tilfældigvis linker sig frem til, og overser resten");
    if (d.sitemap.urls&&d.sitemap.withLastmod/d.sitemap.urls>=0.8) { a+=3; }
    else if (d.sitemap.urls) add(2,"adgang",`Kun ${d.sitemap.withLastmod} af ${d.sitemap.urls} sitemap-URL'er har <lastmod> — uden opdateringsdato kan AI ikke prioritere friskt indhold over gammelt`);
    const siteHost=new URL(url).host.replace(/^www\./,"");
    if (d.canonicalHost&&d.canonicalHost!==siteHost) add(1,"adgang",`KRITISK: canonical peger på ${d.canonicalHost} — Google og AI-motorer får direkte besked om at betragte dit site som en kopi af et andet`);
    else a+=8;

    let b=0;
    const types=new Set(h.schemaTypes);
    if ([...types].some(t=>ORG_TYPES.has(t))) { b+=8; }
    else add(1,"forstaaelse","Mangler Organization/LocalBusiness JSON-LD — uden dette kan AI ikke fastslå om du er en navngiven virksomhed eller bare tilfældig tekst på en side");
    if (h.sameAs) { b+=4; }
    else add(2,"forstaaelse","Ingen sameAs-links i schema — AI bruger disse til at krydstjekke din identitet mod CVR, LinkedIn og Google Business. Uden dem er du sværere at verificere som troværdig kilde");
    const nap=[h.phone,h.cvr,types.has("PostalAddress")].filter(Boolean).length;
    b+=[0,3,6,9][nap]; b+=h.og?2:0; b+=h.lang?2:0;
    if (!h.phone) add(2,"forstaaelse","Intet telefonnummer i HTML — NAP-konsistens (navn, adresse, telefon) er et af de primære signaler til at bekræfte en lokal virksomheds eksistens");
    if (!h.cvr) add(3,"forstaaelse","CVR-nummer mangler — for danske virksomheder er CVR det stærkeste enkelt-signal for at en virksomhed er reel og verificerbar");

    let c=0;
    const qh=allp.reduce((s,p)=>s+p.questionHeadings,0);
    c+=Math.min(qh,6);
    if (qh<3) add(1,"citerbarhed",`Kun ${qh} overskrifter formuleret som spørgsmål — AI-svar er struktureret som svar på præcise spørgsmål, og en H2 der lyder som et spørgsmål matcher direkte`);
    const hasFaqSchema=allp.some(p=>p.schemaTypes.includes("FAQPage"));
    const anyFaq=allp.some(p=>p.faq);
    c+=hasFaqSchema?4:anyFaq?2:0;
    if (anyFaq&&!hasFaqSchema) add(2,"citerbarhed","FAQ-tekst fundet, men ingen FAQPage-schema — JSON-LD fortæller eksplicit til AI at du besvarer spørgsmål, og øger sandsynligheden for et direkte citat");
    else if (!anyFaq) add(2,"citerbarhed","Ingen FAQ-sektion — overvej en side eller sektion med de 5–8 spørgsmål dine kunder faktisk stiller");
    const nums=allp.reduce((s,p)=>s+(p.numbers||0),0);
    c+=Math.min(nums,8);
    if (nums<4) add(2,"citerbarhed",`Kun ${nums} konkrete tal (priser, m², år, antal) — AI citerer præfereret fakta der kan stå alene som et præcist svar, fx "fra 4.500 kr." eller "15 års erfaring"`);
    const ext=allp.reduce((s,p)=>s+(p.extLinks||0),0);
    c+=Math.min(ext,4);
    if (ext===0) add(3,"citerbarhed","Ingen links til eksterne kilder — links til brancheforeninger, myndigheder eller certificeringer styrker troværdighed og viser at du placerer dig i et fagligt netværk");
    c+=h.words>=600?3:h.words>=300?1:0;

    let e=0;
    e+=Math.min(pages.length*2,10);
    if (!pages.length) add(1,"dybde","Kun én side — AI-motorer citerer sider der dækker ét emne grundigt. Har du tre ydelser, bør du have tre sider med hver sit fokus og mindst 400 ord");
    if (pages.length) {
      const avg=pages.reduce((s,p)=>s+p.words,0)/pages.length;
      e+=avg>=400?8:avg>=250?4:1;
      if (avg<300) add(2,"dybde",`Undersider er tynde (gns. ${Math.round(avg)} ord) — under 300 ord er ikke nok til at blive anset som autoritativ kilde. Mål efter 400–600 ord per ydelsesside`);
    }
    const dated=allp.reduce((s,p)=>s+p.schemaDates,0);
    e+=Math.min(dated*3,7);
    if (dated===0) add(2,"dybde","Ingen datePublished/dateModified i schema — AI-motorer er varsomme med at citere udateret indhold som faktuel kilde, særligt inden for priser og regler");
    const bad=(d.badAlt||0)+allp.reduce((s,p)=>s+(p.imgsNoAlt||0),0);
    if (bad) add(3,"dybde",`${bad} billeder mangler alt-tekst — AI-crawlere læser alt-tekst som en del af sideindholdet og bruger det til at forstå konteksten omkring billedet`);

    return { total:a+b+c+e, adgang:a, forstaaelse:b, citerbarhed:c, dybde:e,
      findings:f.sort((x,y)=>x[0]-y[0]), llmsTxt:d.llmsTxt };
  }

  /* ── render ───────────────────────────────────────────────── */
  function barColor(pct) { return pct>=70?"#10b981":pct>=40?"#f59e0b":"#ef4444"; }
  function scoreClass(n) { return n>=70?"geo-green":n>=40?"geo-amber":"geo-red"; }

  function catSection(key, val, max, findings) {
    const pct=Math.round(val/max*100);
    const color=barColor(pct);
    const info=CAT_INFO[key];
    const catFindings=findings.filter(f=>f[1]===key);
    const findingsHtml=catFindings.length
      ? catFindings.map(([p,,t])=>`<div class="geo-finding"><span class="geo-p${p}">P${p}</span><span>${t}</span></div>`).join("")
      : `<div class="geo-ok">✓ Ingen fund — ser godt ud</div>`;
    return `
      <div class="geo-cat">
        <div class="geo-cat-head" onclick="this.nextElementSibling.classList.toggle('open');this.querySelector('.geo-chevron').classList.toggle('open')">
          <span class="geo-cat-label">${info.label}</span>
          <div class="geo-track"><div class="geo-fill" style="width:${pct}%;background:${color}"></div></div>
          <span class="geo-num">${val}/${max}</span>
          <span class="geo-chevron">▶</span>
        </div>
        <div class="geo-cat-body">
          <p class="geo-desc">${info.desc}</p>
          <div class="geo-findings-head">Fund</div>
          ${findingsHtml}
        </div>
      </div>`;
  }

  function render(r) {
    const pct=r.total;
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
      ${catSection("forstaaelse", r.forstaaelse, 25, r.findings)}
      ${catSection("citerbarhed", r.citerbarhed, 25, r.findings)}
      ${catSection("dybde",     r.dybde,     25, r.findings)}`;
  }

  collect()
    .then(d => render(score(location.href, d)))
    .catch(e => { document.getElementById("geo-body").innerHTML=`<div class="geo-spin" style="color:#ef4444">Fejl: ${e.message}</div>`; });
})();
