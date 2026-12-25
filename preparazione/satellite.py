"""Immagini del satellite MTG, una ogni 10 minuti: infrarosso sempre, «Cloud Type» con la luce, «Fog» al buio (EUMETSAT, servizio EUMETView; immagini elaborate, CC BY 4.0). Che cosa ci si vede lo decide sito/js/foto.js, lo stesso programma della pagina.

La pagina legge da sola le immagini più nuove; qui si tiene la storia delle ore prima, che serve per il moto delle nubi alte e per ricordare che cosa c'era sotto quando le basse vengono coperte.
Una richiesta alla volta, mai la stessa due volte. Un'immagine è pronta una ventina di minuti dopo la sua ora. Se EUMETSAT non risponde si va avanti con quelle che ci sono, e poi con il solo modello.
Formato: come lo sfondo, gzip( lunghezza testata + testata JSON + byte dei canali ), righe da sud a nord."""
import gzip, io, json, math, os, shutil, struct, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np

VISTA = "https://view.eumetsat.int/geoserver/wms?"
STRATI = {"I": "mtg_fd:ir105_hrfi", "G": "mtg_fd:rgb_cloudtype", "N": "mtg_fd:rgb_fog"}          # infrarosso, con la luce (giorno), al buio (notte)
CARTELLA = Path(os.environ.get("ARIA_CACHE", Path(__file__).resolve().parent.parent / "cache")) / "foto"
# stessa griglia di RETE in foto.js: la mappa con 70 caselle in più per lato, serve l'aria che arriva
DLON, DLAT, W, H, LON0, LAT0 = .026, .018, 247, 270, 8.54, 43.52
PAUSA, RITARDO, FINO, TEMPO = .4, 20, 250, 170          # secondi tra due richieste; minuti prima che un'immagine sia pronta; minuti da coprire; secondi al massimo


def sole(t, lat, lon):
    """Altezza del sole in gradi: la stessa formula di fisica.js."""
    n = (datetime(t.year, t.month, t.day) - datetime(t.year - 1, 12, 31)).days; b = 2 * math.pi * (n - 81) / 364; eq = 9.87 * math.sin(2 * b) - 7.53 * math.cos(b) - 1.5 * math.sin(b)
    de = math.radians(23.45 * math.sin(2 * math.pi * (284 + n) / 365)); h = math.radians((t.hour + t.minute / 60 + (lon * 4 + eq) / 60 - 12) * 15); f = math.radians(lat)
    return math.degrees(math.asin(math.sin(f) * math.sin(de) + math.cos(f) * math.cos(de) * math.cos(h)))


def quali(t):
    """All'alba e al tramonto servono tutte e due: a est è già giorno e a ovest ancora notte."""
    s = [sole(t, LAT0 + a * (H - 1) * DLAT, LON0 + b * (W - 1) * DLON) for a in (0, 1) for b in (0, 1)]
    return ["I"] + (["G"] if max(s) > 4.4 else []) + (["N"] if min(s) < 6.5 else [])


def chiedi(strato, t):
    q = dict(service="WMS", version="1.1.1", request="GetMap", layers=strato, styles="", srs="EPSG:4326", width=W, height=H, format="image/png", transparent="true", time=t.strftime("%Y-%m-%dT%H:%M:00Z"),
             bbox=",".join("%.4f" % v for v in (LON0 - DLON / 2, LAT0 - DLAT / 2, LON0 + (W - .5) * DLON, LAT0 + (H - .5) * DLAT)))
    r = urllib.request.Request(VISTA + urllib.parse.urlencode(q), headers={"User-Agent": "aria-3d (github.com/nicoladallap-ops/aria, nubi ogni 10 minuti)"})
    try: b = urllib.request.urlopen(r, timeout=40).read()
    finally: time.sleep(PAUSA)
    if b[:4] != b"\x89PNG": raise LookupError("immagine non ancora pronta")
    from PIL import Image
    a = np.asarray(Image.open(io.BytesIO(b)).convert("RGBA"))[::-1]
    if a.shape != (H, W, 4) or (a[:, :, 3] == 0).mean() > .02: raise LookupError("immagine incompleta")
    return a


def differenze(q):
    q = q.astype(np.int32); p = np.zeros_like(q); p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]
    return ((q - p) & 255).astype(np.uint8).tobytes()


def scrivi(file, t, foto):
    c = [("IR", foto["I"][:, :, 0])] + [(k + n, foto[k][:, :, i]) for k in "GN" if k in foto for i, n in enumerate("RGB")]
    testa = json.dumps({"tipo": "foto", "t": int(t.timestamp() * 1000), "griglia": {"lon0": LON0, "lat0": LAT0, "dlon": DLON, "dlat": DLAT, "nx": W, "ny": H}, "campi": [[n, -1, W, H, 0, 1, 0] for n, _ in c]}, separators=(",", ":")).encode()
    tmp = file.with_suffix(".tmp"); tmp.write_bytes(gzip.compress(struct.pack("<I", len(testa)) + testa + b"".join(differenze(v) for _, v in c), 6, mtime=0)); tmp.replace(file)


def principale(adesso=None):
    adesso = adesso or datetime.now(timezone.utc); CARTELLA.mkdir(parents=True, exist_ok=True); t0, chiave = time.time(), "%Y%m%d%H%M"
    for f in CARTELLA.glob("2*.bin"):
        if (adesso - datetime.strptime(f.stem, chiave).replace(tzinfo=timezone.utc)).total_seconds() > (FINO + 60) * 60: f.unlink()
    shutil.rmtree(CARTELLA.parent / "satellite", ignore_errors=True)          # le immagini di KNMI, usate fino al 25 dicembre 2026
    ult = adesso - timedelta(minutes=RITARDO); ult = ult.replace(minute=ult.minute // 10 * 10, second=0, microsecond=0)
    vuote_f = CARTELLA / "vuote.json"; vuote = json.loads(vuote_f.read_text()) if vuote_f.exists() else {}
    # un'ora e mezza a passi di 10 minuti, per vedere le nubi muoversi; prima basta una ogni mezz'ora
    voluti = [t for t in (ult - timedelta(minutes=10 * k) for k in range(FINO // 10)) if (ult - t).total_seconds() <= 5400 or t.minute % 30 == 0]
    prese = falliti = 0
    for t in voluti:
        n = t.strftime(chiave); f = CARTELLA / f"{n}.bin"
        if f.exists() or vuote.get(n, 0) >= 3: continue
        if time.time() - t0 > TEMPO or falliti >= 3: break
        try: scrivi(f, t, {k: chiedi(STRATI[k], t) for k in quali(t)}); prese += 1
        except urllib.error.HTTPError as e:
            print(f"  {n}: EUMETView risponde {e.code}")
            if e.code in (404, 500, 502): vuote[n] = vuote.get(n, 0) + (t < ult)          # l'ultima può essere solo in ritardo
            else: falliti += 1
        except LookupError as e: vuote[n] = vuote.get(n, 0) + (t < ult); print(f"  {n}: {e}")
        except (urllib.error.URLError, TimeoutError, OSError) as e: falliti += 1; print(f"  {n}: EUMETView non risponde ({type(e).__name__} {e})")
    vuote_f.write_text(json.dumps({k: v for k, v in vuote.items() if k > (adesso - timedelta(hours=6)).strftime(chiave)})); print(f"satellite: {prese} immagini nuove in {time.time() - t0:.0f} s, ultima {max((f.stem for f in CARTELLA.glob('2*.bin')), default='nessuna')}"); return 0


if __name__ == "__main__": sys.exit(principale())
