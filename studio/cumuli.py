"""Tre giornate di primavera con cumuli (20 aprile, 20 maggio, 5 giugno 2026) viste da MTG alla risoluzione piu' fine di EUMETView: si riconoscono i singoli cumuli? Una richiesta alla volta, con pausa (EUMETSAT, immagini elaborate CC BY 4.0). In piu' l'elenco dei campi di ICON-D2."""
import json, os, re, time, urllib.parse, urllib.request
O = "uscita/cumuli/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio nubi (github.com/nicoladallap-ops/aria, uso personale)"}
BB = (10.3, 45.2, 12.7, 46.9); P = .005; W, H = round((BB[2] - BB[0]) / P), round((BB[3] - BB[1]) / P)
def apri(u, t=90): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
def mappa(lay, t): return "https://view.eumetsat.int/geoserver/wms?" + urllib.parse.urlencode(dict(service="WMS", version="1.1.1", request="GetMap", layers=lay, styles="", srs="EPSG:4326", bbox=",".join("%.4f" % v for v in BB), width=W, height=H, format="image/png", transparent="false", time=t))
for g in ("2026-04-20", "2026-05-20", "2026-06-05"):
    for h in ("08:00", "10:00", "11:00", "12:00", "12:10", "12:20", "12:30", "13:00", "14:00"):
        for lay in ("vis06_hrfi",) + (("rgb_truecolour",) if h == "12:00" else ()):
            f = f"{O}{g.replace('-', '')}{h.replace(':', '')}_{lay}.png"
            for k in range(2):
                try: b = apri(mappa("mtg_fd:" + lay, f"{g}T{h}:00Z")); open(f, "wb").write(b); print(f, len(b), b[:4], flush=True); break
                except Exception as e: print("KO", f, repr(e)[:120], flush=True); time.sleep(5)
            time.sleep(.5)
for m in ("icon-d2", "icon-d2-ruc"):
    try: t = apri(f"https://opendata.dwd.de/weather/nwp/{m}/grib/12/").decode(); print(m, " ".join(re.findall(r'href="([a-z0-9_]+)/"', t)), flush=True)
    except Exception as e: print(m, repr(e)[:120], flush=True)
