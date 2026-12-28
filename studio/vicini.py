"""Reti delle regioni vicine: ci sono, con che licenza e con quanto ritardo arrivano? Una lettura sola per fonte, 28 dicembre 2026."""
import json, os, re, time, datetime as D, urllib.request, urllib.parse, collections, gzip
O = "uscita/vicini/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (github.com/nicoladallap-ops/aria, uso personale)"}; ORA = D.datetime.now(D.timezone.utc); out = {}
def apri(u, t=90, h={}):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={**UA, **h}), timeout=t); b = r.read(); return (gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b), dict(r.headers)
def prova(n, f):
    try: t = time.time(); out[n] = f(); out[n]["secondi"] = round(time.time() - t, 1); print("==", n, json.dumps(out[n], ensure_ascii=False)[:1800], flush=True)
    except Exception as e: out[n] = {"KO": repr(e)[:300]}; print("==", n, "KO", repr(e)[:300], flush=True)
quant = lambda v, q: sorted(v)[min(len(v) - 1, int(q * len(v)))] if v else None
def lombardia():
    m = json.loads(apri("https://www.dati.lombardia.it/api/views/647i-nhxk.json")[0]); a = json.loads(apri("https://www.dati.lombardia.it/api/views/nf78-nj6b.json")[0]); r = {"licenza": m.get("license"), "licenseId": m.get("licenseId"), "licenza_anagrafica": a.get("licenseId"), "aggiornato": D.datetime.fromtimestamp(m.get("rowsUpdatedAt", 0), D.timezone.utc).isoformat(), "descrizione": re.sub(r"\s+", " ", m.get("description", ""))[:900], "cadenza": m.get("metadata", {}).get("custom_fields")}
    da = (ORA - D.timedelta(hours=14)).replace(tzinfo=None).isoformat()[:19]; q = urllib.parse.urlencode({"$select": "data,count(idsensore) as n", "$where": f"data > '{da}'", "$group": "data", "$order": "data DESC", "$limit": 200}); r["ultimi"] = [(x["data"][:16], int(x["n"])) for x in json.loads(apri("https://www.dati.lombardia.it/resource/647i-nhxk.json?" + q, 120)[0])][:14]
    S = [s for s in json.loads(apri("https://www.dati.lombardia.it/resource/nf78-nj6b.json?$limit=5000")[0]) if not s.get("datastop")]; r["sensori"] = dict(collections.Counter(s["tipologia"] for s in S)); json.dump(S, open(O + "lombardia_sensori.json", "w")); return r
def emilia():
    b, h = apri("https://dati-simc.arpae.it/opendata/osservati/meteo/realtime/realtime.jsonl", 240); r = {"MB": round(len(b) / 1e6, 1), "modificato": h.get("Last-Modified")}; ult = {}; var = collections.Counter(); reti = collections.Counter(); st = {}
    for l in b.decode("utf8", "replace").splitlines():
        try: x = json.loads(l)
        except Exception: continue
        k = (x.get("network"), x.get("lat"), x.get("lon"), x.get("ident")); d = x.get("date"); nome = None; vv = {}
        for y in x.get("data", []):
            for c, v in y.get("vars", {}).items():
                if "level" not in y: nome = v.get("v") if c == "B01019" else nome; z = v.get("v") if c == "B07030" else None; st.setdefault(k, {}); st[k].update({"nome": nome or st[k].get("nome"), "z": z or st[k].get("z")}); continue
                if v.get("v") is not None: vv[c] = [v["v"], y.get("level"), y.get("timerange")]
        for c in vv: var[c] += 1; 
        if d and (k not in ult or d > ult[k][0]): ult[k] = (d, vv)
        reti[k[0]] += 1
    L = [(ORA - D.datetime.fromisoformat(d.replace("Z", "+00:00"))).total_seconds() / 60 for d, _ in ult.values()]; r.update(stazioni=len(ult), reti=dict(reti), variabili=dict(var.most_common(14)), ritardo_min={"meta": round(quant(L, .5)), "piu_fresco": round(min(L)), "tre_quarti": round(quant(L, .75))})
    T = {k: v for k, v in ult.items() if "B12101" in v[1]}; r["con_temperatura"] = len(T); r["con_umidita"] = sum("B13003" in v[1] for v in ult.values()); r["con_vento"] = sum("B11002" in v[1] for v in ult.values()); json.dump([[*k, v[0], v[1], st.get(k)] for k, v in ult.items()], open(O + "emilia.json", "w")); return r
def friuli():
    r = {}
    for u in ("https://dev.meteo.fvg.it/", "https://dev.meteo.fvg.it/xml/stazioni/", "https://dev.meteo.fvg.it/xml/stazioni/UDI.xml", "https://www.meteo.fvg.it/", "https://www.meteo.fvg.it/dati-xml.php", "https://www.osmer.fvg.it/"):
        try: b, h = apri(u, 40); t = b.decode("utf8", "replace"); s = re.sub(r"<[^>]+>", " ", t) if "<html" in t.lower() else t; s = re.sub(r"\s+", " ", s); r[u] = {"n": len(t), "mod": h.get("Last-Modified"), "testo": s[:900], "licenza": [s[max(0, m.start() - 160):m.end() + 260] for m in re.finditer(r"(?i)licen|creative|citare|open ?data", s)][:4], "link": sorted(set(re.findall(r'href="([^"]*(?:xml|open|licen|dati)[^"]*)"', t, re.I)))[:40]}
        except Exception as e: r[u] = repr(e)[:160]
    return r
def meteohub():
    r = {}
    for u in ("https://meteohub.agenziaitaliameteo.it/api/datasets", "https://meteohub.agenziaitaliameteo.it/api/licensegroups", "https://meteohub.agenziaitaliameteo.it/api/opendata"):
        try: b, h = apri(u, 60); r[u] = json.loads(b)
        except Exception as e: r[u] = repr(e)[:200]
    json.dump(r, open(O + "meteohub.json", "w"), ensure_ascii=False); d = r["https://meteohub.agenziaitaliameteo.it/api/datasets"]; return {"datasets": [[x.get(k) for k in ("id", "name", "category", "license", "group_license", "attribution", "is_public")] for x in d] if isinstance(d, list) else str(d)[:900], "licenze": str(r["https://meteohub.agenziaitaliameteo.it/api/licensegroups"])[:1500]}
def austria():
    m = json.loads(apri("https://dataset.api.hub.geosphere.at/v1/station/current/tawes-v1-10min/metadata")[0]); S = [s for s in m["stations"] if s.get("is_active", True)]; v = [s for s in S if 46.5 < s["lat"] < 47.7 and 9.9 < s["lon"] < 13.8]; ids = ",".join(s["id"] for s in v[:60]); j = json.loads(apri("https://dataset.api.hub.geosphere.at/v1/station/current/tawes-v1-10min?parameters=TL,RF,FF,P&station_ids=" + ids)[0]); return {"stazioni": len(S), "vicine": len(v), "ora_dati": j.get("timestamps"), "titolo": m.get("title"), "licenza": m.get("license")}
def slovenia():
    b, h = apri("https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/en/observationAms_si_latest.xml"); t = b.decode("utf8", "replace"); return {"stazioni": len(re.findall("<metData>", t)), "ora": re.findall(r"<tsValid_issued_UTC>([^<]+)", t)[:1], "mod": h.get("Last-Modified")}
for n, f in (("lombardia", lombardia), ("emilia", emilia), ("friuli", friuli), ("meteohub", meteohub), ("austria", austria), ("slovenia", slovenia)): prova(n, f)
json.dump({"ora": ORA.isoformat(), **out}, open(O + "esito.json", "w"), ensure_ascii=False, indent=1)
