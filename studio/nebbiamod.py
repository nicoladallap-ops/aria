"""Quanto il modello sa della nebbia: ICON-D2 ora per ora agli aeroporti per due inverni (Open-Meteo, archivio delle previsioni), da confrontare con i METAR. Serve a non tarare la nebbia su un episodio solo."""
import json, time, urllib.request
from pathlib import Path
OUT = Path("uscita/nebbiamod"); OUT.mkdir(parents=True, exist_ok=True)
P = dict(LIPX=(45.3957, 10.8885), LIPO=(45.4289, 10.3306), LIPL=(45.4322, 10.2677), LIPH=(45.6484, 12.1944), LIPS=(45.6849, 12.0829), LIPZ=(45.5053, 12.3519), LIPA=(46.0319, 12.5965), LIPI=(45.9787, 13.0493), LIPQ=(45.8275, 13.4722), LIPB=(46.4603, 11.3264), LIPE=(44.5308, 11.2969), LIPU=(45.3958, 11.8478), LIML=(45.4451, 9.2767), LIMC=(45.6306, 8.7281), LIME=(45.6739, 9.7042), LIPR=(44.0203, 12.6117), LIPK=(44.1948, 12.0701), LIPC=(44.2242, 12.3072), LIMP=(44.8245, 10.2964), LIMS=(44.9131, 9.7233), LJLJ=(46.2237, 14.4576), LOWK=(46.6425, 14.3377), LOWI=(47.2602, 11.344))
LIV = [1000, 975, 950, 925, 900, 850, 800]
V = ["temperature_2m", "dew_point_2m", "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "weather_code", "visibility", "wind_speed_10m", "precipitation", "shortwave_radiation", "surface_pressure"] + [f"{k}_{p}hPa" for p in LIV for k in ("cloud_cover", "relative_humidity", "geopotential_height")]
n = list(P)
for a0, a1 in (("2025-11-01", "2025-12-31"), ("2026-01-01", "2026-03-05"), ("2026-11-01", "2026-12-28")):
    for i in range(0, len(n), 6):
        l = n[i:i + 6]; u = "https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=" + ",".join(str(P[x][0]) for x in l) + "&longitude=" + ",".join(str(P[x][1]) for x in l) + f"&start_date={a0}&end_date={a1}&hourly=" + ",".join(V) + "&models=icon_d2&timezone=GMT"
        for k in range(4):
            try:
                j = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria-3d (studio)"}), timeout=300).read()); j = j if isinstance(j, list) else [j]
                for x, q in zip(l, j): q["id"] = x
                (OUT / f"{a0[:7]}_{i:02d}.json").write_text(json.dumps(j, separators=(",", ":"))); print(a0, l, len(j), "ok"); break
            except Exception as e: print(a0, l, k, str(e)[:200], getattr(e, "read", lambda: b"")()[:200]); time.sleep(65)
        time.sleep(35)
