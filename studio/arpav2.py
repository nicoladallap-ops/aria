"""Minime giornaliere ARPAV dall'archivio (REST pubblico)."""
import json, requests, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
s = requests.Session(); s.headers["User-Agent"] = "aria-3d (studio, uso personale)"; OUT = Path("uscita"); B = "https://api.arpa.veneto.it/REST/v1"
def g(u, **p):
    for k in range(2):
        try: r = s.get(f"{B}/{u}", params=p, timeout=40); return r.json()
        except Exception as e: err = str(e)[:100]; time.sleep(1)
    return {"success": False, "message": err}
m = g("meteo_meteogrammi", rete="MGRAMMI", coordcd=18, orario=0); print(str(m)[:300])
staz = {}
for c in range(1, 420):
    pass
def prova(c):
    j = g("meteo_storici", coordcd=c, anno=2026); return c, j
with ThreadPoolExecutor(8) as ex: R = dict(ex.map(prova, range(1, 400)))
b = {c: j for c, j in R.items() if j.get("data")}; print("stazioni con archivio", len(b)); 
for c in list(b)[:3]: print(c, json.dumps(b[c], ensure_ascii=False)[:1500])
(OUT / "arpav_elenco.json").write_text(json.dumps(b, ensure_ascii=False, separators=(",", ":")))
lav = []
for c, j in b.items():
    for x in (j["data"] if isinstance(j["data"], list) else [j["data"]]):
        t = json.dumps(x, ensure_ascii=False).lower()
        if "temperatura" in t and "aria" in t: lav.append((c, x.get("codseq") or x.get("CODSEQ"), x))
print("sensori di temperatura", len(lav), str(lav[:2])[:600])
def tab(l): c, q, x = l; return [c, q, x, {a: g("meteo_storici_tabella", codseq=q, anno=a) for a in (2025, 2026)}]
if lav:
    p = tab(lav[0]); print(json.dumps(p[3], ensure_ascii=False)[:1500])
    with ThreadPoolExecutor(6) as ex: T = list(ex.map(tab, lav))
    (OUT / "arpav_tabelle.json").write_text(json.dumps(T, ensure_ascii=False, separators=(",", ":")))
