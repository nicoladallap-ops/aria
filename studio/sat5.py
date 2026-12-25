"""Immagini EUMETView (EUMETSAT, immagini elaborate CC BY 4.0) dal 22 al 25 dicembre 2026, per vedere se da quelle si ricavano nubi e quote bene come dal prodotto KNMI: infrarosso, Cloud Type RGB di giorno, Fog RGB di notte.
Due richieste alla volta con una pausa. In piu': ogni quanto escono davvero, le ore di ICON-RUC che mancano, la copertura nuvolosa del modello livello per livello, i METAR."""
import io, json, os, re, sys, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import numpy as np
from PIL import Image
UTC = timezone.utc; T0 = time.time(); os.makedirs("uscita/eum", exist_ok=True); UA = {"User-Agent": "aria studio nubi (github.com/nicoladallap-ops/aria, uso personale)"}
W, H, DLON, DLAT = 247, 270, .026, .018; LON0, LAT0 = 10.36 - 70 * DLON, 44.78 - 70 * DLAT; BB = (LON0 - DLON / 2, LAT0 - DLAT / 2, LON0 + (W - .5) * DLON, LAT0 + (H - .5) * DLAT); B = "https://view.eumetsat.int/geoserver/wms?"
def apri(u, t=90): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
def mappa(lay, t, fmt="image/png", w=W, h=H):
    q = dict(service="WMS", version="1.1.1", request="GetMap", layers=lay, styles="", srs="EPSG:4326", bbox=",".join("%.4f" % v for v in BB), width=w, height=h, format=fmt, transparent="true", time=t.strftime("%Y-%m-%dT%H:%M:00Z")); return B + urllib.parse.urlencode(q)
# ---- ogni quanto escono: si guarda l'elenco ogni 4 minuti mentre il resto va avanti
USCITE, basta = [], threading.Event()
def guarda():
    while not basta.is_set():
        try:
            x = apri("https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetCapabilities").decode("utf-8", "replace"); o = {}
            for m in re.finditer(r"<Layer[^>]*>\s*<Name>((?:mtg_fd|msg_rss|msg_fes):[^<]+)</Name>(.*?)</Layer>", x, re.S):
                d = re.search(r'<Dimension name="time" default="([^"]+)"', m[2])
                if d: o[m[1]] = d[1][:16]
            USCITE.append([datetime.now(UTC).isoformat()[:19], o]); json.dump(USCITE, open("uscita/eum/uscite.json", "w"))
        except Exception as e: print("elenco", repr(e)[:80], flush=True)
        basta.wait(240)
threading.Thread(target=guarda, daemon=True).start()
def sole(t, lat=45.9, lon=11.7):
    d = (t - datetime(2000, 1, 1, 12, tzinfo=UTC)).total_seconds() / 86400; g = np.radians((357.529 + .98560028 * d) % 360); l = np.radians((280.459 + .98564736 * d + 1.915 * np.sin(g) + .02 * np.sin(2 * g)) % 360); e = np.radians(23.439); ra = np.arctan2(np.cos(e) * np.sin(l), np.cos(l)); de = np.arcsin(np.sin(e) * np.sin(l)); gm = (18.697374558 + 24.06570982441908 * d) % 24; ha = np.radians(gm * 15 + lon) - ra; f = np.radians(lat); return float(np.degrees(np.arcsin(np.sin(f) * np.sin(de) + np.cos(f) * np.cos(de) * np.cos(ha))))
L = {"ir": "mtg_fd:ir105_hrfi", "tipo": "mtg_fd:rgb_cloudtype", "nebbia": "mtg_fd:rgb_fog", "vis": "mtg_fd:vis06_hrfi", "maschera": "msg_fes:clm", "geo": "mtg_fd:rgb_geocolour"}
def quali(t):
    s = sole(t); o = ["ir"]
    if s > -3: o.append("tipo")
    if s < 12: o.append("nebbia")
    if t.minute == 0: o += ["maschera", "geo"]
    return o
A, Z = datetime(2026, 12, 22, 17, tzinfo=UTC), datetime.now(UTC) - timedelta(minutes=35); Z = Z.replace(minute=Z.minute // 10 * 10, second=0, microsecond=0); LAV = []; t = A
while t <= Z: LAV += [(k, t) for k in quali(t)]; t += timedelta(minutes=10)
print("immagini da prendere", len(LAV), flush=True); FUORI, tempi, stop = {}, [], [0]
def una(l):
    k, t = l
    if stop[0] > 12: return
    for p in range(2):
        a = time.time()
        try:
            b = apri(mappa(L[k], t)); tempi.append((k, time.time() - a, len(b)))
            if b[:4] != b"\x89PNG": print(k, t, b[:160], flush=True); return
            FUORI[l] = np.asarray(Image.open(io.BytesIO(b)).convert("RGBA")); time.sleep(.25); return
        except Exception as e: print("KO", k, t, repr(e)[:80], flush=True); time.sleep(5 + 10 * p)
    stop[0] += 1
with ThreadPoolExecutor(2) as ex:
    for n, _ in enumerate(ex.map(una, LAV)):
        if n % 100 == 99: print(n + 1, round(time.time() - T0), "s", {k: (round(float(np.median([x[1] for x in tempi if x[0] == k])), 1), int(np.median([x[2] for x in tempi if x[0] == k]))) for k in L if any(x[0] == k for x in tempi)}, flush=True)
for k in L:
    v = sorted((t, a) for (q, t), a in FUORI.items() if q == k)
    if v: np.savez_compressed(f"uscita/eum/{k}.npz", t=np.array([int(x[0].timestamp()) for x in v]), a=np.array([x[1] if k not in ("ir", "vis") else x[1][:, :, [0, 3]] for x in v])); print(k, len(v), os.path.getsize(f"uscita/eum/{k}.npz") >> 10, "kB", flush=True)
# ---- altri formati, per vedere quanto pesano e quanto perdono
for f, n in (("image/jpeg", "jpg"), ("image/png; mode=8bit", "png8"), ("image/geotiff", "tif")):
    for k, t in (("ir", datetime(2026, 12, 24, 23, tzinfo=UTC)), ("nebbia", datetime(2026, 12, 24, 23, tzinfo=UTC)), ("tipo", datetime(2026, 12, 25, 9, 30, tzinfo=UTC))):
        try: b = apri(mappa(L[k], t, f)); open(f"uscita/eum/formato_{k}.{n}", "wb").write(b); print("formato", k, n, len(b), b[:4], flush=True)
        except Exception as e: print("formato", k, n, repr(e)[:80], flush=True)
# ---- leggende: scale dei colori
for k in L:
    try: b = apri("https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.1.1&request=GetLegendGraphic&format=image/png&layer=" + L[k]); open(f"uscita/eum/legenda_{k}.png", "wb").write(b)
    except Exception as e: print("legenda", k, repr(e)[:80])
# ---- ICON-RUC: le ore di oggi e la copertura livello per livello
sys.path.insert(0, "preparazione")
try:
    import scarica_sfondo as D
    from pathlib import Path
    D.USCITA = Path("uscita/eum/sfondo"); cart = Path("/tmp/cachestudio"); cs = D.corse("icon-d2-ruc"); print("corse", cs[0], "..", cs[-1], len(cs), flush=True); gr = D.Griglia("icon-d2-ruc", cs[-2], cart); liv, z = D.quote_livelli("icon-d2-ruc", cs[-2], gr, cart)
    r = D.prendi(f"{D.BASE}/icon-d2-ruc/p/CLC/lvt1/").decode("utf-8", "replace"); print("CLC lvt1", re.findall(r'href="([^"]+)"', r)[:20]); lt = [x for x in re.findall(r'href="(\d+)/"', r)]
    for x in lt: r = D.prendi(f"{D.BASE}/icon-d2-ruc/p/CLC/lvt1/{x}/lv1/").decode("utf-8", "replace"); print("CLC", x, re.findall(r'href="([^"]+)"', r)[:80], flush=True)
    ore = [datetime(2026, 12, 22, 18, tzinfo=UTC) + timedelta(hours=h) for h in range(0, 80)]; clc = {}
    for v in ore:
        if v > datetime.now(UTC) + timedelta(hours=1) or time.time() - T0 > 4300: continue
        c = f"{v - timedelta(hours=1):%Y-%m-%dT%H}"
        if c not in cs: continue
        try:
            if v >= datetime(2026, 12, 25, 0, tzinfo=UTC): D.una_ora("icon-d2-ruc", c, 1, gr, liv, z)
            with ThreadPoolExecutor(10) as ex: a = np.array(list(ex.map(lambda k: gr.porta(D.grib(D.prendi(D.url("icon-d2-ruc", "CLC", c, 1, k)))), liv)))
            s = {p: gr.porta(D.grib(D.prendi(D.url("icon-d2-ruc", p, c, 1)))) for p in ("CLCT", "CLCL", "CLCM", "CLCH", "CEILING")}
            clc[f"{v:%Y%m%d%H}"] = np.clip(np.round(a), 0, 100).astype(np.uint8); np.savez_compressed(f"uscita/eum/clc_{v:%Y%m%d%H}.npz", clc=clc[f"{v:%Y%m%d%H}"], **{k: np.nan_to_num(x, nan=-1).astype(np.float32) for k, x in s.items()}); print("clc", v, round(time.time() - T0), flush=True)
        except Exception as e: print("clc", v, repr(e)[:120], flush=True)
    np.savez_compressed("uscita/eum/livelli.npz", z=z.astype(np.float32), liv=liv, zs=gr.suolo)
except Exception as e: print("RUC", repr(e)[:300], flush=True)
# ---- METAR
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPV LIPF LIMU LIPY LOWI LOWK LOWS EDDM LJLJ LJPZ LDPL LDRI LSZS EDMO EDNY".split()
try:
    b = apri("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + "&".join(["station=" + s for s in S] + ["data=metar"]) + "&year1=2026&month1=12&day1=22&year2=2026&month2=12&day2=26&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4", 200); open("uscita/eum/metar.csv", "wb").write(b); print("metar", len(b.splitlines()))
except Exception as e: print("metar", repr(e)[:100])
while time.time() - T0 < 2700: time.sleep(30)
basta.set(); print("fine", round(time.time() - T0), "s")
