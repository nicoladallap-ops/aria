"""Temperature dell'Alto Adige nelle notti passate (serie a 10 minuti) e prova degli archivi di ARPAV e Meteotrentino."""
import json, re, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
OUT = Path("uscita"); OUT.mkdir(exist_ok=True); s = requests.Session(); s.headers["User-Agent"] = "aria-3d (studio, uso personale)"
B = "https://geoservices.buergernetz.bz.it/services/meteo/v1"
def g(u, **p):
    for k in range(3):
        try: r = s.get(u, params=p, timeout=60); r.raise_for_status(); return r
        except Exception as e: err = e; time.sleep(2)
    raise err
try:
    st = g(f"{B}/stations").json(); st = st["features"] if isinstance(st, dict) else st; se = g(f"{B}/sensors").json(); lt = {x["SCODE"] for x in se if x["TYPE"] == "LT"}; print("stazioni BZ", len(st), "con T", len(lt)); out = {"staz": {}, "min": {}}
    for f in st:
        p = f.get("properties", f); c = p["SCODE"]
        if c in lt: out["staz"][c] = [p.get("NAME_I") or p.get("NAME_D"), float(p["LAT"]), float(p["LONG"]), float(p["ALT"])]
    PER = [("202601010000", "202602010000"), ("202602010000", "202603010000"), ("202610150000", "202611150000"), ("202611150000", "202612100000"), ("202612100000", "202612230000")]
    def serie(l):
        c, (a, b) = l
        try: r = g(f"{B}/timeseries", station_code=c, sensor_code="LT", output_format="JSON", date_from=a, date_to=b).json()
        except Exception as e: return c, {}
        d = {}
        for x in r:
            m = re.match(r"(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)", x["DATE"])
            if m and x["VALUE"] is not None: d.setdefault("".join(m.groups()[:3]), {}).setdefault(int(m[4]), []).append(float(x["VALUE"]))
        return c, {k: [round(sum(v) / len(v), 1) if (v := h.get(i)) else None for i in range(24)] for k, h in d.items()}
    with ThreadPoolExecutor(6) as ex:
        for c, d in ex.map(serie, [(c, p) for c in out["staz"] for p in PER]): out["min"].setdefault(c, {}).update(d)
    print("giorni letti", sum(len(v) for v in out["min"].values())); (OUT / "bz_orarie.json").write_text(json.dumps(out, separators=(",", ":")))
except Exception as e: print("BZ non riuscito", type(e).__name__, e)
for u in ("https://www.arpa.veneto.it/bollettini/storico/Mappa_2026_TEMP.htm", "https://www.arpa.veneto.it/bollettini/storico/Mappa_2025_TEMP.htm", "https://www.arpa.veneto.it/bollettini/storico/precipitazioni.htm", "https://www.arpa.veneto.it/bollettini/storico/2025/0123_2025_TEMP.htm", "https://www.arpa.veneto.it/dati-ambientali/dati-storici/meteo-idro-nivo/ultimi_anni", "https://archivio.meteotrentino.it/", "https://dati.meteotrentino.it/service.asmx"):
    try: r = s.get(u, timeout=40); t = r.text; print("\n###", u, r.status_code, len(t)); print(re.sub(r"\s+", " ", t)[:1500])
    except Exception as e: print("\n###", u, type(e).__name__, str(e)[:200])
