"""Quanto si raffredda l'aria quando nevica o piove forte e i modelli non lo vedono: tre inverni, stazioni dell'Alto Adige (dati aperti) e previsioni archiviate di Open-Meteo."""
import json, os, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import numpy as np, requests
UTC = timezone.utc; s = requests.Session(); s.headers["User-Agent"] = "aria-3d (studio, uso personale)"; B = "https://geoservices.buergernetz.bz.it/services/meteo/v1"; T0 = time.time(); os.makedirs("uscita/fonde", exist_ok=True)
def g(u, **p):
    for k in range(3):
        try: r = s.get(u, params=p, timeout=90); r.raise_for_status(); return r.json()
        except Exception as e: err = e; time.sleep(3)
    raise err
st = g(f"{B}/stations"); st = st["features"] if isinstance(st, dict) else st; se = g(f"{B}/sensors"); ha = lambda k: {x["SCODE"] for x in se if x["TYPE"] == k}; ok = ha("LT") & ha("LF") & ha("N")
S = sorted([(p["SCODE"], p.get("NAME_I") or p.get("NAME_D"), float(p["LAT"]), float(p["LONG"]), float(p["ALT"])) for p in (f.get("properties", f) for f in st) if p["SCODE"] in ok and 200 <= float(p["ALT"]) <= 1750], key=lambda q: q[4]); print("stazioni", len(S), [(q[1], q[4]) for q in S], flush=True)
INV = [(datetime(a, 11, 1, tzinfo=UTC), datetime(a + 1, 4, 16, tzinfo=UTC)) for a in (2023, 2024, 2025)]; MOD = ["icon_d2", "meteofrance_arome_france", "italia_meteo_arpae_icon_2i"]; V = ["temperature_2m", "relative_humidity_2m", "precipitation"]
ORE = [a + timedelta(hours=k) for a, b in INV for k in range(int((b - a).total_seconds() // 3600))]; jo = {int(t.timestamp()): i for i, t in enumerate(ORE)}; n = len(S); m = len(ORE)
M = np.full((len(MOD), 3, m, n), np.nan, np.float32); O = np.full((3, m, n), np.nan, np.float32)
pr = []
def modelli(j):
    c, nome, la, lo, z = S[j]
    for a, b in INV:
        q = dict(latitude=la, longitude=lo, elevation=z, hourly=",".join(V), models=",".join(MOD), start_date=f"{a:%Y-%m-%d}", end_date=f"{b - timedelta(days=1):%Y-%m-%d}", timeformat="unixtime", timezone="UTC")
        for k in range(4):
            try: r = json.load(urllib.request.urlopen(urllib.request.Request("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","), headers={"User-Agent": "aria studio neve (non commerciale)"}), timeout=180))["hourly"]; break
            except Exception as e: r = None; print("modelli", nome, repr(e)[:120], flush=True); time.sleep(20 * (k + 1))
        if not r: continue
        ii = [jo.get(t) for t in r["time"]]
        for a1, mo in enumerate(MOD):
            for b1, v in enumerate(V):
                x = r.get(f"{v}_{mo}")
                if x:
                    for i, y in zip(ii, x):
                        if i is not None and y is not None: M[a1, b1, i, j] = y
        time.sleep(1.2)
for j in range(n): modelli(j)
print("modelli", round(time.time() - T0), "s", [(mo, round(float(np.isfinite(M[k, 0]).mean()), 2)) for k, mo in enumerate(MOD)], flush=True)
off = {"CET": 1, "MEZ": 1, "CEST": 2, "MESZ": 2}
def oss(l):
    j, k, a, b = l; f = lambda t: (t + timedelta(hours=1)).strftime("%Y%m%d%H%M"); out = {}
    try: r = g(f"{B}/timeseries", station_code=S[j][0], sensor_code=["LT", "LF", "N"][k], output_format="JSON", date_from=f(a), date_to=f(b))
    except Exception as e: return l, repr(e)[:80]
    for x in r:
        d = x.get("DATE") or ""; v = x.get("VALUE"); q = re.match(r"(\d{4}-\d\d-\d\dT\d\d:\d\d)(?::\d\d)?\s*([A-Z]*)", d)
        if not q or v is None: continue
        t = datetime.fromisoformat(q[1]).replace(tzinfo=timezone(timedelta(hours=off.get(q[2], 1)))).timestamp()
        if k == 2: h = int(-(-t // 3600) * 3600); out[h] = out.get(h, 0) + float(v)
        elif t % 3600 == 0: out[int(t)] = float(v)
    return l, out
L = []
for j in range(n):
    for k in range(3):
        for a, b in INV:
            t = a
            while t < b: u = min(b, t + timedelta(days=42)); L.append((j, k, t, u)); t = u
err = 0
with ThreadPoolExecutor(6) as ex:
    for (j, k, _, _), d in ex.map(oss, L):
        if isinstance(d, str): err += 1; continue
        for t, v in d.items():
            i = jo.get(t)
            if i is not None: O[k, i, j] = v
print("osservazioni", round(time.time() - T0), "s, richieste", len(L), "errori", err, np.isfinite(O).mean((1, 2)).round(2), flush=True)
np.savez_compressed("uscita/fonde/fonde.npz", ore=np.array([int(t.timestamp()) for t in ORE]), staz=np.array([q[1] for q in S]), lat=[q[2] for q in S], lon=[q[3] for q in S], z=[q[4] for q in S], mod=np.array(MOD), M=M.astype(np.float16), O=O.astype(np.float16))
