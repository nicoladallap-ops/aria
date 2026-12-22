"""Quali modelli sono pubblicati da Open-Meteo su AWS, con variabili e scadenze."""
import json, requests
S = "https://openmeteo.s3.amazonaws.com"; s = requests.Session()
import xml.etree.ElementTree as ET
r = s.get(S, params={"list-type": 2, "prefix": "data_spatial/", "delimiter": "/"}, timeout=60); n = {"a": "http://s3.amazonaws.com/doc/2006-03-01/"}; P = [x.text for x in ET.fromstring(r.content).findall("a:CommonPrefixes/a:Prefix", n)]; print(len(P), [p.split("/")[1] for p in P])
for m in ("meteoswiss_icon_ch1", "meteoswiss_icon_ch2", "italia_meteo_arpae_icon_2i", "meteofrance_arome_france0025", "meteofrance_arome_france_hd", "geosphere_claef_austria", "geosphere_arome_austria", "knmi_harmonie_arome_europe", "dmi_harmonie_arome_europe", "dwd_icon_d2", "dwd_icon_d2_ruc", "ecmwf_ifs", "ecmwf_aifs025_single", "ncep_gfs013"):
    try:
        j = s.get(f"{S}/data_spatial/{m}/latest.json", timeout=30); 
        if j.status_code != 200: print("\n", m, j.status_code); continue
        j = j.json(); v = j["valid_times"]; print("\n", m, "corsa", j["reference_time"], "completa", j.get("completed"), "scadenze", len(v), v[0], v[-1], "\n  ", [x for x in j["variables"] if "hPa" not in x], "\n   livelli:", sorted({int(x.split("_")[-1][:-3]) for x in j["variables"] if x.endswith("hPa")}))
    except Exception as e: print(m, type(e).__name__, e)
