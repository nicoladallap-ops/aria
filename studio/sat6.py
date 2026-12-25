"""Le stesse immagini EUMETView in tutte le stagioni: due giorni al mese dal giugno 2025 al dicembre 2026, una ogni ora, con i METAR di una quarantina di aeroporti. Serve a scegliere e controllare le soglie fuori da dicembre.
Due richieste alla volta con una pausa; un'immagine piccola (247 x 270) per tutta la zona."""
import io, json, os, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import numpy as np
from PIL import Image
UTC = timezone.utc; T0 = time.time(); os.makedirs("uscita/stagioni", exist_ok=True); UA = {"User-Agent": "aria studio nubi (github.com/nicoladallap-ops/aria, uso personale)"}
W, H, DLON, DLAT = 247, 270, .026, .018; LON0, LAT0 = 10.36 - 70 * DLON, 44.78 - 70 * DLAT; BB = (LON0 - DLON / 2, LAT0 - DLAT / 2, LON0 + (W - .5) * DLON, LAT0 + (H - .5) * DLAT); B = "https://view.eumetsat.int/geoserver/wms?"
def apri(u, t=90): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
def mappa(lay, t): return B + urllib.parse.urlencode(dict(service="WMS", version="1.1.1", request="GetMap", layers=lay, styles="", srs="EPSG:4326", bbox=",".join("%.4f" % v for v in BB), width=W, height=H, format="image/png", transparent="true", time=t.strftime("%Y-%m-%dT%H:%M:00Z")))
def sole(t, lat=45.9, lon=11.7):
    d = (t - datetime(2000, 1, 1, 12, tzinfo=UTC)).total_seconds() / 86400; g = np.radians((357.529 + .98560028 * d) % 360); l = np.radians((280.459 + .98564736 * d + 1.915 * np.sin(g) + .02 * np.sin(2 * g)) % 360); e = np.radians(23.439); ra = np.arctan2(np.cos(e) * np.sin(l), np.cos(l)); de = np.arcsin(np.sin(e) * np.sin(l)); gm = (18.697374558 + 24.06570982441908 * d) % 24; ha = np.radians(gm * 15 + lon) - ra; f = np.radians(lat); return float(np.degrees(np.arcsin(np.sin(f) * np.sin(de) + np.cos(f) * np.cos(de) * np.cos(ha))))
L = {"ir": "mtg_fd:ir105_hrfi", "tipo": "mtg_fd:rgb_cloudtype", "nebbia": "mtg_fd:rgb_fog"}
G = []; a = datetime(2025, 6, 20, tzinfo=UTC)
while a < datetime(2026, 12, 21, tzinfo=UTC): G.append(a); a = a.replace(day=20) if a.day == 5 else (a.replace(day=5, month=a.month % 12 + 1, year=a.year + (a.month == 12)))
print("giorni", len(G), flush=True); FUORI, tempi, rotti = {}, [], [0]
def una(l):
    k, t = l
    if rotti[0] > 60 or time.time() - T0 > 4600: return
    for p in range(2):
        a = time.time()
        try:
            b = apri(mappa(L[k], t)); tempi.append((k, time.time() - a, len(b)))
            if b[:4] != b"\x89PNG": return
            x = np.asarray(Image.open(io.BytesIO(b)).convert("RGBA")); FUORI[l] = x[:, :, 0] if k == "ir" else x[:, :, :3]
            if (x[:, :, 3] == 0).mean() > .5: del FUORI[l]
            time.sleep(.2); return
        except urllib.error.HTTPError as e:
            if e.code in (404, 500, 502): rotti[0] += 1; time.sleep(1); return
            time.sleep(5 + 10 * p)
        except Exception as e: print("KO", k, t, repr(e)[:80], flush=True); time.sleep(5 + 10 * p)
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPV LIPF LIMU LIPY LOWI LOWK LOWS EDDM LJLJ LJPZ LDPL LDRI LSZS EDMO EDNY LIRQ LJMB LIMJ".split(); righe = []
for n, g in enumerate(G):
    LAV = []
    for h in range(24):
        t = g + timedelta(hours=h); s = sole(t); LAV += [("ir", t)] + ([("tipo", t)] if s > -3 else []) + ([("nebbia", t)] if s < 12 else [])
    with ThreadPoolExecutor(2) as ex: list(ex.map(una, LAV))
    f = {}
    for k in L:
        v = sorted((t, a) for (q, t), a in FUORI.items() if q == k)
        if v: f["t_" + k] = np.array([int(x[0].timestamp()) for x in v]); f["a_" + k] = np.array([x[1] for x in v])
    np.savez_compressed(f"uscita/stagioni/{g:%Y%m%d}.npz", **f); FUORI.clear()
    try:
        d = g + timedelta(days=1); b = apri("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + "&".join(["station=" + s for s in S] + ["data=metar"]) + f"&year1={g.year}&month1={g.month}&day1={g.day}&year2={d.year}&month2={d.month}&day2={d.day}&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4", 200).decode(); r = b.splitlines(); righe += r if not righe else r[1:]
    except Exception as e: print("metar", g, repr(e)[:80], flush=True)
    print(f"{g:%Y-%m-%d}", {k: len(f.get("t_" + k, [])) for k in L}, "righe metar", len(righe), "rotti", rotti[0], round(time.time() - T0), "s", {k: round(float(np.median([x[1] for x in tempi if x[0] == k])), 1) for k in L if any(x[0] == k for x in tempi)}, flush=True); open("uscita/stagioni/metar.csv", "w").write("\n".join(righe))
print("fine", round(time.time() - T0), "s")
