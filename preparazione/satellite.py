"""Nubi viste da MTG: dove ci sono e quanto è fredda la loro cima, un'immagine ogni 10 minuti (KNMI, prodotto MTG-CPP, CC BY 4.0; contiene dati EUMETSAT).

Il servizio è libero e di tutti: una richiesta per immagine, mai la stessa due volte, una alla volta e con una pausa. Se KNMI rifiuta (403 o 429, quota finita)
ci si ferma e si riprova dopo un'ora. Con una chiave propria, gratuita, messa tra i segreti di GitHub come KNMI_KEY, la quota non è più quella comune.
Le immagini restano nella cartella cache; le raddrizza e le interpreta nubi.mjs. Se mancano si va avanti con quelle che ci sono, e poi con il solo modello.
Formato: come lo sfondo, gzip( lunghezza testata + testata JSON + byte del campo ). CTT in mezzi gradi, 0 = sereno."""
import gzip, io, json, os, struct, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np

CHIAVE = os.environ.get("KNMI_KEY", "").strip()
KNMI = f"https://{'' if CHIAVE else 'anonymous.'}api.dataplatform.knmi.nl/wms/adaguc-server?"
CARTELLA = Path(os.environ.get("ARIA_CACHE", Path(__file__).resolve().parent.parent / "cache")) / "satellite"
# stessa griglia della mappa di Aria, con 70 caselle in più per lato: serve l'aria che arriva
DLON, DLAT, NX, NY, M = .026, .018, 107, 130, 70
W, H = NX + 2 * M, NY + 2 * M
LON0, LAT0 = 10.36 - M * DLON, 44.78 - M * DLAT
PAUSA, RITARDO, FINO, TEMPO = 1.5, 20, 250, 150          # secondi tra due richieste; minuti prima che un'immagine sia pronta; minuti da coprire; secondi al massimo


def chiedi(campo, t):
    q = dict(DATASET="mtg_cpp_products_1.0", SERVICE="WCS", REQUEST="GetCoverage", COVERAGE=campo, CRS="EPSG:4326", FORMAT="NetCDF4", WIDTH=W, HEIGHT=H, TIME=t.strftime("%Y-%m-%dT%H:%M:00Z"),
             BBOX=",".join("%.4f" % v for v in (LON0 - DLON / 2, LAT0 - DLAT / 2, LON0 + (W - .5) * DLON, LAT0 + (H - .5) * DLAT)))
    r = urllib.request.Request(KNMI + urllib.parse.urlencode(q), headers={"User-Agent": "aria-3d (github.com/nicoladallap-ops/aria, nubi ogni 10 minuti)", **({"Authorization": CHIAVE} if CHIAVE else {})})
    try: b = urllib.request.urlopen(r, timeout=45).read()
    finally: time.sleep(PAUSA)
    if b[:4] != b"\x89HDF": raise LookupError("immagine non disponibile")
    return b


def leggi(b, nome):
    import h5py
    with h5py.File(io.BytesIO(b)) as h: a, y = np.asarray(h[nome])[0].astype(np.float64), np.asarray(h["y"])
    if a.shape != (H, W): raise ValueError(f"griglia inattesa: {a.shape}")
    return a[::-1] if y[0] > y[-1] else a


def differenze(q):
    p = np.zeros_like(q); p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]
    return ((q - p) & 255).astype(np.uint8).tobytes()


def scrivi(file, t, ctt):
    nube = ctt > 100; k = np.where(nube, np.clip(np.round((ctt - 183.15) * 2), 1, 255), 0).astype(np.int32)
    testa = json.dumps({"tipo": "immagine", "t": int(t.timestamp() * 1000), "griglia": {"lon0": round(LON0, 4), "lat0": round(LAT0, 4), "dlon": DLON, "dlat": DLAT, "nx": W, "ny": H}, "campi": [["CTT", -1, W, H, -90, .5, 0]]}, separators=(",", ":")).encode()
    tmp = file.with_suffix(".tmp"); tmp.write_bytes(gzip.compress(struct.pack("<I", len(testa)) + testa + differenze(k), 9, mtime=0)); tmp.replace(file); return nube.mean()


def principale(adesso=None):
    adesso = adesso or datetime.now(timezone.utc); CARTELLA.mkdir(parents=True, exist_ok=True); t0, chiave = time.time(), "%Y%m%d%H%M"
    for f in CARTELLA.glob("2*.bin"):
        if (adesso - datetime.strptime(f.stem, chiave).replace(tzinfo=timezone.utc)).total_seconds() > (FINO + 60) * 60: f.unlink()
    ult = adesso - timedelta(minutes=RITARDO); ult = ult.replace(minute=ult.minute // 10 * 10, second=0, microsecond=0)
    rifiuto = CARTELLA / "rifiuto.txt"
    if rifiuto.exists() and (adesso - datetime.fromisoformat(rifiuto.read_text())).total_seconds() < 3600: print("satellite: KNMI ha detto basta da meno di un'ora, si aspetta"); return 0
    vuote_f = CARTELLA / "vuote.json"; vuote = json.loads(vuote_f.read_text()) if vuote_f.exists() else {}
    # un'ora e mezza a passi di 10 minuti, per vedere le nubi muoversi; prima basta una ogni mezz'ora
    voluti = [t for t in (ult - timedelta(minutes=10 * k) for k in range(FINO // 10)) if (ult - t).total_seconds() <= 5400 or t.minute % 30 == 0]
    prese = falliti = 0
    for t in voluti:
        n = t.strftime(chiave); f = CARTELLA / f"{n}.bin"
        if f.exists() or vuote.get(n, 0) >= 3: continue
        if time.time() - t0 > TEMPO or falliti >= 3: break
        try:
            c = scrivi(f, t, leggi(chiedi("high_ice_water_content", t), "ctt")); prese += 1; print(f"  {n}: coperto {100 * c:.0f} %")
        except urllib.error.HTTPError as e:
            print(f"  {n}: KNMI risponde {e.code}"); falliti += 1
            if e.code in (401, 403, 429): rifiuto.write_text(adesso.isoformat()); break
        except (LookupError, KeyError, ValueError) as e: vuote[n] = vuote.get(n, 0) + 1; print(f"  {n}: {e}")
        except (urllib.error.URLError, TimeoutError, OSError) as e: falliti += 1; print(f"  {n}: KNMI non risponde ({type(e).__name__} {e})")
    vuote_f.write_text(json.dumps({k: v for k, v in vuote.items() if k > (adesso - timedelta(hours=6)).strftime(chiave)})); print(f"satellite: {prese} immagini nuove in {time.time() - t0:.0f} s"); return 0


if __name__ == "__main__": sys.exit(principale())
