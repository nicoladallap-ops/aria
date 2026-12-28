"""Pomeriggi d'estate sulla pianura veneta e lombarda: temperatura e vento di ICON-D2 (archivio di Open-Meteo, CC BY 4.0) dal 15 giugno al 15 agosto 2026, su una griglia di 0,05 gradi. Per vedere dove sta il punto piu' caldo rispetto alle linee di convergenza. A blocchi, dentro i limiti gratuiti."""
import json, os, time, urllib.parse, urllib.request, numpy as np
O = "uscita/brezze/"; os.makedirs(O, exist_ok=True); T0 = time.time(); LA = np.round(np.arange(44.9, 45.76, .05), 3); LO = np.round(np.arange(10.4, 12.61, .05), 3); P = [(a, o) for a in LA for o in LO]; V = ["temperature_2m", "relative_humidity_2m", "wind_speed_10m", "wind_direction_10m", "cloud_cover", "shortwave_radiation"]
X = None; N = 90; print(len(P), "punti", flush=True); peso = 0
for i in range(0, len(P), N):
    b = P[i:i + N]; q = dict(latitude=",".join(str(a) for a, _ in b), longitude=",".join(str(o) for _, o in b), elevation=",".join(["nan"] * len(b)), start_date="2026-06-15", end_date="2026-08-15", hourly=",".join(V), models="icon_d2", wind_speed_unit="ms", timezone="GMT")
    for k in range(4):
        try: r = json.loads(urllib.request.urlopen(urllib.request.Request("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","), headers={"User-Agent": "aria studio (uso personale)"}), timeout=300).read()); break
        except urllib.error.HTTPError as e: print("KO", i, e.code, e.read()[:200], flush=True); time.sleep(65); r = None
        except Exception as e: print("KO", i, repr(e)[:120], flush=True); time.sleep(65); r = None
    if r is None: break
    r = r if isinstance(r, list) else [r]
    if X is None: X = np.full((len(V), len(r[0]["hourly"]["time"]), len(P)), np.nan, np.float32); Q = np.full(len(P), np.nan, np.float32); tempi = r[0]["hourly"]["time"]
    for j, s in enumerate(r):
        Q[i + j] = s.get("elevation", np.nan) if s.get("elevation") is not None else np.nan
        for n, v in enumerate(V): X[n, :, i + j] = np.array([np.nan if z is None else z for z in s["hourly"][v]], np.float32)
    peso += len(b) * 62 / 14; print(i, round(peso), round(time.time() - T0), "s", flush=True); time.sleep(48)
np.savez_compressed(O + "icon_d2.npz", x=X.astype(np.float16), lat=LA, lon=LO, quota=Q, tempi=np.array(tempi), v=np.array(V)); print("fine", os.path.getsize(O + "icon_d2.npz") // 1024, "kB")
