"""Quanto passato c'e' per addestrare una correzione di ICON-RUC? Solo elenchi di file, 28 dicembre 2026: archivio Open-Meteo su S3 (CC BY 4.0) e archivio radar DPC/FBK."""
import json, os, re, datetime as D, urllib.request, urllib.parse, xml.etree.ElementTree as ET
O = "uscita/archivi_ia/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (github.com/nicoladallap-ops/aria, uso personale)"}; S = "https://openmeteo.s3.amazonaws.com/"; N = {"a": "http://s3.amazonaws.com/doc/2006-03-01/"}; out = {}
def elenco(prefix, delim="/", n=1000, dopo=None):
    q = {"list-type": 2, "prefix": prefix, "max-keys": n}; 
    if delim: q["delimiter"] = delim
    if dopo: q["start-after"] = dopo
    r = ET.fromstring(urllib.request.urlopen(urllib.request.Request(S + "?" + urllib.parse.urlencode(q), headers=UA), timeout=60).read()); return [x.text for x in r.findall("a:CommonPrefixes/a:Prefix", N)], [(x.find("a:Key", N).text, int(x.find("a:Size", N).text), x.find("a:LastModified", N).text[:16]) for x in r.findall("a:Contents", N)]
for radice in ("data/", "data_run/", "data_spatial/"):
    p, _ = elenco(radice); out[radice] = [x[len(radice):-1] for x in p if re.search(r"icon_d2|icon_2i|ch1|ch2|arome|ruc", x)]; print(radice, len(p), out[radice], flush=True)
for m in [x for x in out["data/"] if "ruc" in x or x == "dwd_icon_d2" or "2i" in x]:
    p, f = elenco(f"data/{m}/"); var = [x.split("/")[-2] for x in p]; print("\n==", m, len(var), "grandezze", " ".join(var)[:1800], [x[0] for x in f][:5], flush=True)
    for v in ("precipitation", "wind_u_component_10m", "temperature_2m", "cape", "wind_u_component_950hPa", "lightning_potential", "vertical_velocity_850hPa"):
        if v not in var: continue
        _, f = elenco(f"data/{m}/{v}/"); k = sorted(f); print(" ", v, len(k), "file, primo", k[0][0].split("/")[-1], k[0][1] // 1000, "kB", k[0][2], "ultimo", k[-1][0].split("/")[-1], k[-1][2], flush=True)
for m in out["data_run/"]:
    a, _ = elenco(f"data_run/{m}/"); r = [m, [x.split("/")[-2] for x in a]]
    if a: b, _ = elenco(a[0]); r += [[x.split("/")[-2] for x in b][:3]]; c, _ = elenco(b[0]) if b else ([], []); r += [[x.split("/")[-2] for x in c][:2]]; d, _ = elenco(c[0]) if c else ([], []); r += [[x.split("/")[-2] for x in d][:4]]
    print("data_run", r, flush=True)
json.dump(out, open(O + "esito.json", "w"))
