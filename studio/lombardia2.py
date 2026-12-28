"""Umidita', temperatura e vento ogni 10 minuti in 34 stazioni di ARPA Lombardia sotto i 700 m, ottobre-dicembre 2026 (dati aperti CC0): che cosa succede alla temperatura quando di notte aria piu' secca arriva su aria satura. Due richieste alla volta, un sensore per richiesta; si ferma da solo dopo 25 minuti. In piu' l'elenco dei campi di ICON-D2."""
import csv, io, json, os, re, time, urllib.parse, urllib.request, numpy as np
from concurrent.futures import ThreadPoolExecutor
O = "uscita/lombardia/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (uso personale)"}; T0 = time.time()
K = json.load(open("studio/lomb_scelte.json")); A = np.datetime64("2026-10-01T00:00"); N = int((np.datetime64("2026-12-28T16:00") - A) / np.timedelta64(10, "m")); C = ["Umidità Relativa", "Temperatura", "Velocità Vento"]; X = np.full((len(K), 3, N), np.nan, np.float32)
def una(l):
    i, n, s = l
    if time.time() - T0 > 1500: return
    a = time.time(); q = {"$select": "data,valore", "$where": f"idsensore='{s}' AND data >= '2026-10-01T00:00:00'", "$limit": 20000}
    try: t = urllib.request.urlopen(urllib.request.Request("https://www.dati.lombardia.it/resource/647i-nhxk.csv?" + urllib.parse.urlencode(q), headers=UA), timeout=120).read().decode()
    except Exception as e: print("KO", K[i][0][1], C[n], repr(e)[:100], round(time.time() - a), "s", flush=True); time.sleep(5); return
    m = 0
    for r in csv.reader(io.StringIO(t)):
        if len(r) < 2 or not r[0][:2] == "20": continue
        x = float(r[1] or "nan"); j = int((np.datetime64(r[0][:16]) - A) / np.timedelta64(10, "m"))
        if 0 <= j < N and x > -900: X[i, n, j] = x; m += 1
    print(K[i][0][1], C[n], m, round(time.time() - a), "s, in tutto", round(time.time() - T0), flush=True); time.sleep(.5)
for u in ("https://opendata.dwd.de/weather/nwp/v1/m/icon-d2/p/", "https://opendata.dwd.de/weather/nwp/icon-d2/grib/00/"):
    try: t = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode(); print(u, " ".join(re.findall(r'href="([A-Za-z0-9_]+)/"', t)), flush=True)
    except Exception as e: print(u, repr(e)[:120], flush=True)
with ThreadPoolExecutor(2) as ex: list(ex.map(una, [(i, n, v[c]) for i, (k, v) in enumerate(K) for n, c in enumerate(C)]))
np.savez_compressed(O + "serie.npz", x=np.round(X * 10).astype(np.float32), inizio="2026-10-01T00:00 ora solare", nomi=np.array([k[1] for k, _ in K])); print("fatto", round(time.time() - T0))
