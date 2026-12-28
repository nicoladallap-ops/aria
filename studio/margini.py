"""I margini della nebbia sono i posti piu' freddi? 61 istanti di 25 notti tra ottobre e dicembre 2026 con nebbia in alcuni aeroporti e cielo libero in altri: immagini MTG «Fog» e infrarosso (EUMETSAT, elaborate, CC BY 4.0) e tutte le stazioni di ARPA Lombardia alla stessa ora (dati aperti CC0). In piu' 30 notti serene e calme, per conoscere il solito di ogni stazione. Una richiesta alla volta per servizio."""
import csv, io, json, os, threading, time, urllib.parse, urllib.request, numpy as np
from PIL import Image
O = "uscita/margini/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (github.com/nicoladallap-ops/aria, uso personale)"}; T0 = time.time(); N = json.load(open("studio/notti_margini.json"))
BB = (8.3, 44.6, 12.7, 46.7); DX, DY = .02, .014; W, H = round((BB[2] - BB[0]) / DX), round((BB[3] - BB[1]) / DY)
def apri(u, t=120): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
def immagini():
    F = {}
    for t in N["nebbia"]:
        for k, lay in (("neb", "mtg_fd:rgb_fog"), ("ir", "mtg_fd:ir105_hrfi")):
            u = "https://view.eumetsat.int/geoserver/wms?" + urllib.parse.urlencode(dict(service="WMS", version="1.1.1", request="GetMap", layers=lay, styles="", srs="EPSG:4326", bbox=",".join("%.4f" % v for v in BB), width=W, height=H, format="image/png", transparent="true", time=t + ":00Z"))
            for p in range(2):
                try: a = np.asarray(Image.open(io.BytesIO(apri(u, 90))).convert("RGBA")); F[f"{k}_{t}"] = a[::-1, :, :3] if k == "neb" else a[::-1, :, 0]; break
                except Exception as e: print("KO", k, t, repr(e)[:90], flush=True); time.sleep(4)
            time.sleep(.5)
        print("immagini", t, round(time.time() - T0), flush=True)
    np.savez_compressed(O + "immagini.npz", bb=np.array(BB), dx=DX, dy=DY, **F)
def stazioni():
    S = {s["idsensore"]: s for s in json.loads(apri("https://www.dati.lombardia.it/resource/nf78-nj6b.json?$limit=5000"))}; tipi = {"Temperatura": "T", "Umidità Relativa": "U", "Velocità Vento": "V"}; R = {}
    for t in N["nebbia"] + N["serene"]:
        loc = str(np.datetime64(t) + np.timedelta64(60, "m"))[:16] + ":00"; q = {"$select": "idsensore,valore", "$where": f"data='{loc}'", "$limit": 5000}
        for p in range(3):
            try: x = apri("https://www.dati.lombardia.it/resource/647i-nhxk.csv?" + urllib.parse.urlencode(q)).decode(); break
            except Exception as e: print("KO staz", t, repr(e)[:90], flush=True); time.sleep(6); x = ""
        d = {}
        for r in csv.reader(io.StringIO(x)):
            s = S.get(r[0]) if len(r) > 1 else None
            if s and s["tipologia"] in tipi and float(r[1] or -999) > -90: d.setdefault(s["idstazione"], {})[tipi[s["tipologia"]]] = float(r[1])
        R[t] = d; print("stazioni", t, len(d), round(time.time() - T0), flush=True); time.sleep(.4)
    st = {}
    for s in S.values(): st[s["idstazione"]] = [s["nomestazione"], float(s["lat"]), float(s["lng"]), float(s.get("quota") or -1), s["provincia"]]
    json.dump(dict(st=st, letture=R, serene=N["serene"]), open(O + "stazioni.json", "w"))
T = [threading.Thread(target=f) for f in (immagini, stazioni)]; [x.start() for x in T]; [x.join() for x in T]; print("fatto", round(time.time() - T0))
