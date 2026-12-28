"""Umidita', temperatura e vento ogni 10 minuti in 69 stazioni di ARPA Lombardia sotto i 700 m, ottobre-dicembre 2026 (dati aperti CC0): che cosa succede alla temperatura quando di notte aria piu' secca arriva su aria satura. Una richiesta alla volta. In piu' l'elenco dei campi di ICON-D2."""
import csv, io, json, os, re, time, urllib.parse, urllib.request, numpy as np
O = "uscita/lombardia/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (uso personale)"}; T0 = time.time()
K = json.load(open("studio/lomb_scelte.json")); A = np.datetime64("2026-10-01T00:00"); N = int((np.datetime64("2026-12-28T16:00") - A) / np.timedelta64(10, "m")); C = ["Temperatura", "Umidità Relativa", "Velocità Vento"]; X = np.full((len(K), 3, N), np.nan, np.float32)
for i, (k, v) in enumerate(K):
    ids = {v[c]: n for n, c in enumerate(C)}; q = {"$select": "idsensore,data,valore", "$where": "idsensore in(" + ",".join(f"'{x}'" for x in ids) + ") AND data >= '2026-10-01T00:00:00'", "$limit": 60000}
    for p in range(3):
        try: t = urllib.request.urlopen(urllib.request.Request("https://www.dati.lombardia.it/resource/647i-nhxk.csv?" + urllib.parse.urlencode(q), headers=UA), timeout=180).read().decode(); break
        except Exception as e: print("KO", k[1], repr(e)[:120], flush=True); time.sleep(20); t = ""
    n = 0
    for r in csv.reader(io.StringIO(t)):
        if len(r) < 3 or r[0] not in ids: continue
        x = float(r[2] or "nan"); j = int((np.datetime64(r[1][:16]) - A) / np.timedelta64(10, "m"))
        if 0 <= j < N and x > -900: X[i, ids[r[0]], j] = x; n += 1
    print(i, k[1], n, round(time.time() - T0), "s", flush=True); time.sleep(1)
np.savez_compressed(O + "serie.npz", x=np.round(X * 10).astype(np.float32), inizio="2026-10-01T00:00 ora solare")
for u in ("https://opendata.dwd.de/weather/nwp/v1/m/icon-d2/p/", "https://opendata.dwd.de/weather/nwp/icon-d2/grib/00/"):
    try: t = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode(); print(u, " ".join(re.findall(r'href="([A-Za-z0-9_]+)/"', t)), flush=True)
    except Exception as e: print(u, repr(e)[:120], flush=True)
