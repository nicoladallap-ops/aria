"""Nebbia prevista (archivio delle corse brevi di Open-Meteo) contro le visibilita' degli aeroporti, 1-23 dicembre 2026."""
import json, csv, collections, datetime as D, urllib.request, urllib.parse, re
A = {"LIPX": (45.3957, 10.8885), "LIPO": (45.4289, 10.3306), "LIPL": (45.4322, 10.2677), "LIPS": (45.6849, 12.0829), "LIPH": (45.6484, 12.1944), "LIPZ": (45.5053, 12.3519), "LIPA": (46.0319, 12.5965), "LIPB": (46.4602, 11.3264), "LIPI": (45.9787, 13.0493), "LIPU": (45.3958, 11.8479), "LIPE": (44.5308, 11.2969), "LIPQ": (45.8275, 13.4722)}
MOD = ["icon_d2", "meteoswiss_icon_ch1", "italia_meteo_arpae_icon_2i", "meteofrance_arome_france_hd", "meteofrance_arome_france", "geosphere_arome_austria"]; V = ["weather_code", "visibility", "relative_humidity_2m", "cloud_cover_low", "wind_speed_10m", "temperature_2m", "dew_point_2m"]
out = {}
for m in MOD:
    q = dict(latitude=",".join(str(a[0]) for a in A.values()), longitude=",".join(str(a[1]) for a in A.values()), start_date="2026-12-01", end_date="2026-12-23", hourly=",".join(V), models=m, wind_speed_unit="kmh")
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","), headers={"User-Agent": "aria studio nebbia (non commerciale)"}), timeout=120)); r = r if isinstance(r, list) else [r]
        out[m] = {k: x["hourly"] for k, x in zip(A, r)}; x = out[m]["LIPX"]; print(m, len(x["time"]), {v: sum(y is not None for y in x.get(v, [])) for v in V}, flush=True)
    except Exception as e: print(m, "non letto", type(e).__name__, e, getattr(e, "read", lambda: b"")()[:300], flush=True)
json.dump(out, open("uscita/nuovi/nebbia_archivio.json", "w"))
