"""ARPA Lombardia: dopo quanto arrivano davvero le temperature? E ARPA FVG: quante stazioni. Una lettura sola, 28 dicembre 2026."""
import json, os, re, datetime as D, urllib.request, urllib.parse
O = "uscita/vicini/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (github.com/nicoladallap-ops/aria, uso personale)"}; ORA = D.datetime.now(D.timezone.utc); LOC = (ORA + D.timedelta(hours=1)).replace(tzinfo=None)
apri = lambda u, t=120: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
S = {s["idsensore"]: s for s in json.loads(apri("https://www.dati.lombardia.it/resource/nf78-nj6b.json?$limit=5000")) if not s.get("datastop")}
q = {"$select": "idsensore,max(data) as d", "$where": f"data > '{(LOC - D.timedelta(hours=20)).isoformat()[:19]}'", "$group": "idsensore", "$limit": 5000}
R = json.loads(apri("https://www.dati.lombardia.it/resource/647i-nhxk.json?" + urllib.parse.urlencode(q))); out = {"ora_locale": LOC.isoformat()[:16]}
for tip in ("Temperatura", "Umidità Relativa", "Velocità Vento", "Precipitazione"):
    e = sorted((LOC - D.datetime.fromisoformat(r["d"][:19])).total_seconds() / 60 for r in R if S.get(r["idsensore"], {}).get("tipologia") == tip); n = len(e); out[tip] = {"n": n, **{f"q{k}": round(e[min(n - 1, int(k * n / 100))]) for k in (5, 25, 50, 75, 90)}} if n else 0
est = [r for r in R if S.get(r["idsensore"], {}).get("tipologia") == "Temperatura" and float(S[r["idsensore"]]["lng"]) > 9.6]; e = sorted((LOC - D.datetime.fromisoformat(r["d"][:19])).total_seconds() / 60 for r in est); out["temperatura a est di 9,6"] = [len(e), round(e[len(e) // 2]), round(e[int(.9 * len(e))])]
t = apri("https://dev.meteo.fvg.it/").decode("utf8", "replace"); x = sorted(set(re.findall(r'href="(xml/stazioni/[^"]+\.xml)"', t))); out["fvg_file"] = [len(x), x[:12]]; rit = []
for u in x[:6]:
    y = apri("https://dev.meteo.fvg.it/" + u).decode("utf8", "replace"); rit.append([u, re.findall(r"<observation_time>([^<]+)", y)[:1], re.findall(r"<last_update>([^<]+)", y)[:1], sorted(set(re.findall(r"<(t180|rh|ff10|dd10|press|slp|rain|vento_medio|[a-z_0-9]*)\b", y)))[:40]])
out["fvg"] = rit; json.dump(out, open(O + "esito2.json", "w"), ensure_ascii=False, indent=1); print(json.dumps(out, ensure_ascii=False))
