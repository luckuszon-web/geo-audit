"""GEO Audit, modul 1: scoring.

Tager output fra collector.js og giver hver side en GEO-score (0-100)
fordelt på fire søjler, plus en prioriteret liste af fund.

Brug:  python3 score.py data/audit_2026-12-07.json
"""
import json
import sys
from urllib.parse import urlparse

ORG_TYPES = {"LocalBusiness", "Organization", "ProfessionalService", "RealEstateAgent",
             "MedicalClinic", "HomeAndConstructionBusiness", "GeneralContractor"}


def host(u):
    return urlparse(u).netloc.replace("www.", "")


def score_site(url, d):
    h, pages = d["home"], d["pages"]
    allp = [h] + pages
    f = []  # (prioritet 1-3, tekst)

    # 1. Adgang (25)
    a = 0
    a += 8 if not d["aiBotsBlocked"] else 0
    if d["aiBotsBlocked"]:
        f.append((1, f"robots.txt blokerer AI-bots: {', '.join(d['aiBotsBlocked'])}"))
    if d["sitemap"]["status"] == 200 and not d["sitemap"].get("crossHost"):
        a += 6
    elif d["sitemap"].get("crossHost"):
        f.append((1, "Sitemap peger på et andet domæne end siden selv"))
    else:
        f.append((2, "Intet fungerende sitemap.xml"))
    sm = d["sitemap"]
    if sm["urls"] and sm["withLastmod"] / sm["urls"] >= 0.8:
        a += 3
    elif sm["urls"]:
        f.append((2, f"Kun {sm['withLastmod']} af {sm['urls']} URL'er i sitemap har lastmod (aktualitetssignal)"))
    if d.get("canonicalHost") and d["canonicalHost"] != host(url):
        f.append((1, f"KRITISK: canonical peger på {d['canonicalHost']}, ikke {host(url)}. "
                     "Søgemaskiner og AI får besked om, at kopien er originalen"))
    else:
        a += 8

    # 2. Forståelse / entitet (25)
    b = 0
    types = set(h["schemaTypes"])
    if types & ORG_TYPES:
        b += 8
    else:
        f.append((1, "Mangler virksomheds-schema (Organization/LocalBusiness) på forsiden"))
    b += 4 if h["sameAs"] else 0
    if not h["sameAs"]:
        f.append((2, "Ingen sameAs-links i schema (Google-profil, CVR, LinkedIn, Facebook). AI kan ikke koble virksomheden til eksterne kilder"))
    nap = sum([h["phone"], h["cvr"], "PostalAddress" in types or "GeoRegion" in types])
    b += [0, 3, 6, 9][nap]
    if not h["phone"]:
        f.append((2, "Intet telefonnummer i HTML'en"))
    if not h["cvr"]:
        f.append((3, "CVR-nummer mangler (stærkt tillidssignal for danske virksomheder)"))
    b += 2 if h["og"] else 0
    b += 2 if h["lang"] else 0

    # 3. Citerbarhed (25)
    c = 0
    qh = sum(p["questionHeadings"] for p in allp)
    c += min(qh, 6)
    if qh < 3:
        f.append((1, f"Kun {qh} overskrifter formuleret som spørgsmål. AI-svar matcher spørgsmål, så brug kundens egne spørgsmål som H2/H3"))
    has_faq_schema = any("FAQPage" in p["schemaTypes"] for p in allp)
    any_faq = any(p["faq"] for p in allp)
    c += 4 if has_faq_schema else (2 if any_faq else 0)
    if any_faq and not has_faq_schema:
        f.append((2, "FAQ findes i teksten, men uden FAQPage-schema"))
    elif not any_faq:
        f.append((2, "Ingen FAQ-sektion"))
    nums = sum(p.get("numbers", 0) for p in allp)
    c += min(nums, 8)
    if nums < 4:
        f.append((2, f"Kun {nums} konkrete tal (priser, m², år, antal). Fakta med tal citeres oftere"))
    ext = sum(p.get("extLinks", 0) for p in allp)
    c += min(ext, 4)
    if ext == 0:
        f.append((3, "Ingen henvisninger til eksterne kilder (brancheforening, myndigheder, certificeringer)"))
    c += 3 if h["words"] >= 600 else (1 if h["words"] >= 300 else 0)

    # 4. Dybde og aktualitet (25)
    e = 0
    e += min(len(pages) * 2, 10)
    if not pages:
        f.append((1, "Kun én side. AI-motorer citerer sider, der svarer på ét emne, så hver ydelse bør have sin egen side"))
    if pages:
        avg = sum(p["words"] for p in pages) / len(pages)
        e += 8 if avg >= 400 else (4 if avg >= 250 else 1)
        if avg < 300:
            f.append((2, f"Undersider er tynde (gns. {avg:.0f} ord)"))
    dated = sum(p["schemaDates"] for p in allp)
    e += min(dated * 3, 7)
    if dated == 0:
        f.append((2, "Ingen datoer (datePublished/dateModified) i schema"))

    # Billeder
    bad = d.get("badAlt", 0) + sum(p.get("imgsNoAlt", 0) for p in allp)
    if d.get("badAlt"):
        f.append((2, f"{d['badAlt']} billeder har defekt alt-tekst (indeholder 'src=')"))
    elif bad:
        f.append((3, f"{bad} billeder mangler alt-tekst"))

    total = a + b + c + e
    return {"site": host(url), "total": total, "adgang": a, "forstaaelse": b,
            "citerbarhed": c, "dybde": e, "findings": sorted(f)}


def main(path):
    data = json.load(open(path))
    res = [score_site(u, d) for u, d in data.items()]
    for r in sorted(res, key=lambda r: -r["total"]):
        print(f"\n{r['site']}: {r['total']}/100  (adgang {r['adgang']}, forståelse {r['forstaaelse']}, "
              f"citerbarhed {r['citerbarhed']}, dybde {r['dybde']})")
        for prio, txt in r["findings"]:
            print(f"  P{prio}  {txt}")
    json.dump(res, open(path.replace(".json", "_scores.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "data/audit_2026-12-07.json")
