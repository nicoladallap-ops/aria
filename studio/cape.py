"""Giornate di temporali: profili verticali previsti da ICON-D2 (archivio Open-Meteo) su una griglia larga, con il CAPE e lo zero termico calcolati dal modello stesso.
Servono a controllare i conti di Aria (sito/js/temporali.js) e a vedere le mappe con valori estivi."""
import json, time, urllib.request, urllib.parse, sys
LIV = [1000, 975, 950, 925, 900, 850, 800, 700, 600, 500, 400, 300, 250, 200, 150, 100]
SUP = ["temperature_2m", "dew_point_2m", "surface_pressure", "wind_speed_10m", "wind_direction_10m", "cape", "convective_inhibition", "lifted_index", "freezing_level_height", "precipitation"]
V = SUP + [f"{v}_{l}hPa" for l in LIV for v in ("temperature", "relative_humidity", "wind_speed", "wind_direction", "geopotential_height")]
LA = [round(44.7 + .25 * j, 3) for j in range(11)]; LO = [round(10.3 + .32 * i, 3) for i in range(10)]; P = [(a, o) for a in LA for o in LO]
def chiedi(m, giorno, pts):
    q = dict(latitude=",".join(str(a) for a, _ in pts), longitude=",".join(str(o) for _, o in pts), start_date=giorno, end_date=giorno, hourly=",".join(V), models=m, wind_speed_unit="ms", timezone="GMT")
    for k in range(4):
        try: r = json.load(urllib.request.urlopen(urllib.request.Request("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","), headers={"User-Agent": "aria studio temporali (non commerciale)"}), timeout=180)); return r if isinstance(r, list) else [r]
        except Exception as e: print("  ", type(e).__name__, getattr(e, "read", lambda: b"")()[:200], flush=True); time.sleep(20 * (k + 1))
    return None
out = {}
for m in ("icon_d2", "icon_eu"):
    for g in ("2026-07-15", "2026-07-16", "2025-07-06", "2023-07-24"):
        tutto = []
        for k in range(0, len(P), 22):
            r = chiedi(m, g, P[k:k + 22])
            if r is None: tutto = None; break
            tutto += [dict(la=x["latitude"], lo=x["longitude"], z=x.get("elevation"), h={v: [None if y is None else round(y, 2) for y in x["hourly"][v][6:22]] for v in V if v in x["hourly"]}) for x in r]; time.sleep(3)
        if not tutto: print(m, g, "non letto"); continue
        out[f"{m} {g}"] = dict(ora0=6, punti=tutto, chiesti=P[:len(tutto)]); c = [max((y for y in x["h"].get("cape", []) if y is not None), default=None) for x in tutto]; d = [y for y in c if y is not None]
        print(m, g, len(tutto), "punti, CAPE massimo", max(d) if d else None, "livelli", sum(any(y is not None for y in tutto[0]["h"].get(f"temperature_{l}hPa", [])) for l in LIV), "zero", tutto[0]["h"].get("freezing_level_height", [None])[8], "cin", tutto[50]["h"].get("convective_inhibition", [None] * 9)[8], "li", tutto[50]["h"].get("lifted_index", [None] * 9)[8], flush=True)
json.dump(out, open("uscita/nuovi/cape.json", "w"), separators=(",", ":"))
