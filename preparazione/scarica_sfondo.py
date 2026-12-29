"""Sfondo 3D: ICON-D2-RUC (se manca, ICON-D2) su livelli del modello, ridotto alla zona e compresso.

Per ogni ora valida scrive sito/dati/sfondo/AAAAMMGGhh.bin; una volta sola scrive sito/dati/sfondo/quote_<modello>.bin
con le quote dei livelli. Formato: gzip( lunghezza testata (uint32) + testata JSON + byte dei campi ).
Ogni campo e' in 8 bit con scala propria: errore massimo circa 0,05 °C, 0,02 g/kg, 0,1 m/s.
La pressione al suolo cambia di 300 hPa tra pianura e cime: in 8 bit perderebbe piu' di mezzo hPa. Si scrive ridotta al mare con
l'atmosfera standard (PSR), e l'errore scende sotto 0,1 hPa; la pagina la riporta alla quota del suolo con la stessa formula."""
import gzip, json, os, re, struct, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import requests

BASE = "https://opendata.dwd.de/weather/nwp/v1/m"
USCITA = Path(__file__).resolve().parent.parent / "sito" / "dati" / "sfondo"
G = {"lon0": 10.32, "dlon": 0.03, "nx": 96, "lat0": 44.72, "dlat": 0.02, "ny": 122}      # griglia regolare, da sud a nord
QUOTE = [10, 36, 76, 126, 185, 250, 322, 402, 490, 586, 688, 798, 915, 1040, 1170, 1310, 1600, 1900, 2250, 2650, 3100, 3700, 4400, 5200, 6100, 7100, 8100, 9200, 10400, 11800, 13400, 15200]
PASSO_ALTO = 3                       # sopra i 4000 m bastano un punto ogni tre; fino a 15 km perché i temporali estivi arrivano lì
NUBI_FINO = 13000                    # più in alto non si cercano nubi
ONDA_FINO = 14000                    # il moto verticale si tiene intero fin qui, a tutte le quote: le onde sopra le Alpi sono strisce larghe 10-15 km, e un punto ogni tre le sbiadiva e le metteva fuori posto
SUPERFICIE = ["T_2M", "TD_2M", "U_10M", "V_10M", "PS", "CLCT", "CLCL"]
sess = requests.Session(); sess.headers["User-Agent"] = "aria-3d (uso personale, un giro all'ora)"
sess.mount("https://", requests.adapters.HTTPAdapter(pool_connections=16, pool_maxsize=16))


def prendi(url, prove=4):
    for k in range(prove):
        try:
            r = sess.get(url, timeout=60)
            if r.status_code == 404: raise FileNotFoundError(url)
            r.raise_for_status(); return r.content
        except FileNotFoundError: raise
        except requests.RequestException:
            if k == prove - 1: raise
            time.sleep(2 * (k + 1))


def corse(modello, param="T_2M"):
    t = prendi(f"{BASE}/{modello}/p/{param}/r/").decode("utf-8", "replace")
    return sorted(set(re.findall(r'href="(\d{4}-\d{2}-\d{2}T\d{2})(?:%3A|:)00/"', t)))


def url(modello, param, corsa, passo, livello=None):
    liv = f"/lvt1/150/lv1/{livello}" if livello else ""
    return f"{BASE}/{modello}/p/{param}{liv}/r/{corsa}%3A00/s/PT{passo:03d}H00M.grib2"


def esiste(u):
    for k in range(3):
        try: return sess.head(u, timeout=30).status_code == 200
        except requests.RequestException: time.sleep(2)
    return False


def grib(contenuto):
    import eccodes
    g = eccodes.codes_new_from_message(contenuto)
    try:
        v = np.array(eccodes.codes_get_values(g), dtype=np.float64)
        if eccodes.codes_get(g, "bitmapPresent"): v[v == eccodes.codes_get(g, "missingValue")] = np.nan
    finally: eccodes.codes_release(g)
    return v


class Griglia:
    """Celle del modello nella zona e pesi per portarle sulla griglia regolare."""
    def __init__(self, modello, corsa, cartella):
        f = cartella / f"griglia_{modello}.npz"
        if f.exists():
            d = np.load(f); self.idx, self.n, self.vert, self.pesi = d["idx"], int(d["n"]), d["vert"], d["pesi"]; return
        from scipy.spatial import Delaunay
        la, lo = (grib(prendi(url(modello, p, corsa, 0))) for p in ("CLAT", "CLON"))
        if np.nanmax(np.abs(la)) < 1.6: la, lo = np.degrees(la), np.degrees(lo)
        lon = G["lon0"] + G["dlon"] * np.arange(G["nx"]); lat = G["lat0"] + G["dlat"] * np.arange(G["ny"])
        self.idx = np.where((lo > lon[0] - .1) & (lo < lon[-1] + .1) & (la > lat[0] - .1) & (la < lat[-1] + .1))[0]; self.n = la.size
        c = np.cos(np.radians(45.9)); P = np.c_[lo[self.idx] * c, la[self.idx]]; X, Y = np.meshgrid(lon * c, lat); Q = np.c_[X.ravel(), Y.ravel()]
        tri = Delaunay(P); s = tri.find_simplex(Q); T = tri.transform[s]; b = np.einsum("nij,nj->ni", T[:, :2], Q - T[:, 2])
        self.vert = tri.simplices[s].astype(np.int32); self.pesi = np.c_[b, 1 - b.sum(1)].astype(np.float32)
        assert (s >= 0).all(), "zona fuori dal modello"
        cartella.mkdir(parents=True, exist_ok=True); np.savez_compressed(f, idx=self.idx, n=self.n, vert=self.vert, pesi=self.pesi)

    def porta(self, v):
        if v.size != self.n: raise ValueError(f"numero di celle inatteso: {v.size}")
        return (v[self.idx][self.vert] * self.pesi).sum(1).reshape(G["ny"], G["nx"])


def scegli_livelli(z_pianura):
    """Indice (1 = in alto) del livello del modello piu' vicino a ciascuna quota voluta."""
    out = []
    for q in QUOTE:
        k = int(np.argmin(np.abs(z_pianura - q))) + 1
        if k not in out: out.append(k)
    return out


def otto_bit(v, quadratico=False):
    """Campo -> byte con scala propria, poi differenza dai vicini (si comprime meglio)."""
    v = np.where(np.isfinite(v), v, np.nanmean(v))
    if quadratico: v = np.sign(v) * np.sqrt(np.abs(v))
    a, b = float(v.min()), float(v.max()); s = (b - a) / 255 or 1.0
    q = np.clip(np.round((v - a) / s), 0, 255).astype(np.int32)
    p = np.zeros_like(q); p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]
    return ((q - p) & 255).astype(np.uint8).tobytes(), a, s


def scrivi(file, testata, campi):
    corpo, elenco = b"", []
    for nome, liv, v, quad in campi:
        b, a, s = otto_bit(v, quad); elenco.append([nome, liv, v.shape[1], v.shape[0], round(a, 6), float(f"{s:.8g}"), int(quad)]); corpo += b
    t = json.dumps({**testata, "campi": elenco}, separators=(",", ":")).encode()
    file.parent.mkdir(parents=True, exist_ok=True); tmp = file.with_suffix(".tmp"); tmp.write_bytes(gzip.compress(struct.pack("<I", len(t)) + t + corpo, 9, mtime=0)); tmp.replace(file)
    return file.stat().st_size


def quote_livelli(modello, corsa, gr, cartella):
    """Quote dei livelli scelti (m) sulla griglia regolare; si calcolano una volta e si tengono."""
    f, npz = USCITA / f"quote_{modello}_{len(QUOTE)}.bin", cartella / f"quote_{modello}.npz"          # il numero di livelli nel nome: chi ha la pagina aperta si accorge che sono cambiati
    if npz.exists() and f.exists():
        d = np.load(npz); gr.suolo = np.round(d["zs"]); return list(map(int, d["liv"])), d["z"]
    with ThreadPoolExecutor(12) as ex: hhl = np.array(list(ex.map(lambda k: grib(prendi(url(modello, "HHL", corsa, 0, k)))[gr.idx], range(1, 67))))
    zf = (hhl[:-1] + hhl[1:]) / 2; suolo = hhl[-1]; piana = np.argsort(suolo)[: max(50, suolo.size // 50)]
    liv = scegli_livelli(np.median(zf[:, piana] - suolo[piana], axis=1))
    reg = lambda v: (v[gr.vert] * gr.pesi).sum(1).reshape(G["ny"], G["nx"])
    zs = reg(suolo); gr.suolo = np.round(zs); z = np.array([reg(zf[k - 1]) for k in liv]); np.savez_compressed(npz, liv=liv, z=z, zs=zs)
    # ogni livello segue il terreno: basta salvare l'altezza sul suolo con la sua scala, il suolo a 16 bit in due meta'
    h = np.round(zs).astype(np.int32) + 100
    scrivi(f, {"tipo": "quote", "modello": modello, "griglia": G, "livelli": liv, "passo_alto": PASSO_ALTO},
           [("HSa", 0, (h >> 8).astype(float), False), ("HSb", 0, (h & 255).astype(float), False)] + [("Z", k, z[k] - zs, False) for k in range(len(liv))])
    return liv, z


def fette(liv, z):
    """Per la copertura nuvolosa si leggono tutti i livelli del modello, non uno ogni due o tre: uno strato sottile tra due livelli scelti andrebbe perso. Livello del modello -> livello scelto più vicino."""
    fine = [k for k in range(len(liv)) if np.median(z[k]) <= NUBI_FINO]
    return {j: min(fine, key=lambda k: abs(liv[k] - j)) for j in range(liv[fine[-1]], 66)}


def una_ora(modello, corsa, passo, gr, liv, z):
    inizio = datetime.strptime(corsa, "%Y-%m-%dT%H").replace(tzinfo=timezone.utc); valida = inizio + timedelta(hours=passo)
    bassi = [k for k in range(len(liv)) if np.median(z[k]) - np.median(z[0]) < 4000]; onda = [k for k in range(len(liv)) if k not in bassi and np.median(z[k]) <= ONDA_FINO]
    lavori = [(p, k, liv[k]) for p in ("T", "QV", "U", "V") for k in range(len(liv))] + [("W", k, liv[k]) for k in bassi[4::3] + onda] + [(p, None, None) for p in SUPERFICIE]
    fetta = fette(liv, z); lavori += [("CLC", ("clc", j), j) for j in fetta]
    def fai(l):
        p, k, lv = l
        try: return l, gr.porta(grib(prendi(url(modello, p, corsa, passo, lv))))
        except FileNotFoundError:
            if k is None or p == "CLC": return l, None
            raise
    with ThreadPoolExecutor(14) as ex: ris = dict(ex.map(fai, lavori))
    campi, nubi = [], {}
    for (p, k, lv), v in ris.items():
        if v is None: continue
        if p == "CLC": n = fetta[lv]; nubi[n] = np.maximum(nubi[n], v) if n in nubi else v; continue          # nella fetta conta il livello più coperto
        if p in ("T", "T_2M", "TD_2M"): v = v - 273.15
        elif p == "QV": v = 1000 * np.clip(v, 0, None)
        elif p == "PS": p, v = "PSR", v / 100 / (1 - 2.25577e-5 * gr.suolo) ** 5.25588
        if k is not None and k not in bassi and p != "W": v = v[::PASSO_ALTO, ::PASSO_ALTO]
        campi.append((p, -1 if k is None else k, v, p == "W"))
    campi += [("CLC", k, np.round(np.clip(v, 0, 100) / 4) * 4, False) for k, v in sorted(nubi.items())]          # copertura di ogni livello (%), a passi di 4: basta, e il file resta piccolo
    nome = USCITA / f"{valida:%Y%m%d%H}.bin"
    n = scrivi(nome, {"tipo": "sfondo", "modello": modello, "corsa": f"{inizio:%Y-%m-%dT%H:%MZ}", "valida": f"{valida:%Y-%m-%dT%H:%MZ}", "griglia": G, "passo_alto": PASSO_ALTO}, campi)
    print(f"  {nome.name}: {len(campi)} campi, {n // 1024} kB"); return nome


def ultima_corsa(modello, passi, adesso, eta_max):
    for c in reversed(corse(modello)):
        inizio = datetime.strptime(c, "%Y-%m-%dT%H").replace(tzinfo=timezone.utc); eta = (adesso - inizio).total_seconds() / 3600
        if eta > eta_max: return None
        if all(esiste(url(modello, p, c, max(passi), l)) for p, l in (("V", 65), ("T", 65), ("QV", 65), ("U_10M", None))): return c
    return None


def lontane(adesso, gr, liv, z, cartella, ogni=3, fino=26):
    """Le 24 ore successive: uno sfondo ogni 3 ore, rifatto ogni 3 ore con la corsa RUC piu' recente che ci arriva."""
    segno = cartella / "ultima_lontana.txt"; quando = datetime.fromisoformat(segno.read_text()) if segno.exists() else None
    ore = [t for t in (adesso.replace(minute=0, second=0, microsecond=0) + timedelta(hours=h) for h in range(5, fino + 1)) if t.hour % ogni == 0]
    if quando and (adesso - quando).total_seconds() < (ogni - .4) * 3600 and all((USCITA / f"{t:%Y%m%d%H}.bin").exists() for t in ore[:-1]): return
    for c in list(reversed(corse("icon-d2-ruc")))[:5]:
        inizio = datetime.strptime(c, "%Y-%m-%dT%H").replace(tzinfo=timezone.utc); ult = int((ore[-1] - inizio).total_seconds() // 3600)
        if ult > 27: ult = max(int((t - inizio).total_seconds() // 3600) for t in ore if (t - inizio).total_seconds() <= 27 * 3600)
        if all(esiste(url("icon-d2-ruc", p, c, ult, l)) for p, l in (("V", 65), ("T", 65), ("U_10M", None))): break
    else: print("  nessuna corsa arriva a 24 ore"); return
    t0, n = time.time(), 0
    for t in ore:
        passo = int((t - inizio).total_seconds() // 3600)
        if passo > 27: continue
        try: una_ora("icon-d2-ruc", c, passo, gr, liv, z); n += 1
        except FileNotFoundError as e: print("  manca", e)
    segno.write_text(adesso.isoformat()); print(f"  24 ore: {n} scadenze dalla corsa {c} in {time.time() - t0:.0f} s")


def principale(ore_avanti=4, ore_tenute=12):
    adesso = datetime.now(timezone.utc); cartella = Path(os.environ.get("ARIA_CACHE", USCITA.parent.parent.parent / "cache")); USCITA.mkdir(parents=True, exist_ok=True)
    # file scritti con un altro elenco di livelli o di campi: non si possono mescolare, si ricomincia
    formato, segno_f = f"{len(QUOTE)} livelli, pressione ridotta, nubi per livello", cartella / "formato.txt"
    if not segno_f.exists() or segno_f.read_text() != formato:
        for f in [*USCITA.glob("*.bin"), *cartella.glob("quote_*.npz"), *cartella.glob("ultima_corsa.txt")]: f.unlink()
        cartella.mkdir(parents=True, exist_ok=True); segno_f.write_text(formato)
    corsa = modello = None
    for m, eta in (("icon-d2-ruc", 4), ("icon-d2", 12)):
        try: corsa = ultima_corsa(m, [ore_avanti], adesso, eta)
        except Exception as e: print(m, "non raggiungibile:", type(e).__name__, e)
        if corsa: modello = m; break
    if not corsa: print("nessuna corsa utile: tengo lo sfondo che c'e'"); return 1
    inizio = datetime.strptime(corsa, "%Y-%m-%dT%H").replace(tzinfo=timezone.utc); print("modello", modello, "corsa", corsa)
    segno = cartella / "ultima_corsa.txt"; mancano = [h for h in range(ore_avanti + 1) if not (USCITA / f"{adesso + timedelta(hours=h):%Y%m%d%H}.bin").exists()]
    gr = Griglia(modello, corsa, cartella); liv, z = quote_livelli(modello, corsa, gr, cartella); t0 = time.time()
    fatta = f"{modello} {corsa}, moto verticale intero"          # corsa e contenuto: se cambia il contenuto si riscaricano le ore vicine, e quelle passate restano, perché la pagina legge anche i file di prima
    if segno.exists() and segno.read_text() == fatta and not mancano:
        print("già scaricata")
        if modello == "icon-d2-ruc":
            try: lontane(adesso, gr, liv, z, cartella)
            except Exception as e: print("  ore lontane non aggiornate:", type(e).__name__, e)
        return 0
    da = max(0, int((adesso - inizio).total_seconds() // 3600))                       # dall'ora in corso in avanti
    for passo in range(da, da + ore_avanti + 1):
        # l'ora in corso e le due dopo si rinfrescano a ogni corsa (la corsa nuova arriva 45 minuti dopo l'ora); le altre si scaricano solo se mancano
        if passo > da + 2 and (USCITA / f"{inizio + timedelta(hours=passo):%Y%m%d%H}.bin").exists(): continue
        try: una_ora(modello, corsa, passo, gr, liv, z)
        except FileNotFoundError as e: print("  manca", e)
    # se mancano le ore appena passate (prima accensione, giri saltati) si recuperano dalle corse di allora
    if modello == "icon-d2-ruc":
        note = set(corse(modello))
        for h in range(1, 5):
            v = adesso - timedelta(hours=h); c = f"{v - timedelta(hours=1):%Y-%m-%dT%H}"
            if (USCITA / f"{v:%Y%m%d%H}.bin").exists() or c not in note: continue
            try: una_ora(modello, c, 1, gr, liv, z)
            except Exception as e: print("  ora passata non recuperata:", v, type(e).__name__)
    if modello == "icon-d2-ruc":
        try: lontane(adesso, gr, liv, z, cartella)
        except Exception as e: print("  ore lontane non aggiornate:", type(e).__name__, e)
    print(f"  scaricato in {time.time() - t0:.0f} s")
    cartella.mkdir(parents=True, exist_ok=True); segno.write_text(fatta)
    for f in USCITA.glob("??????????.bin"):
        if datetime.strptime(f.stem, "%Y%m%d%H").replace(tzinfo=timezone.utc) < adesso - timedelta(hours=ore_tenute + 1): f.unlink()
    return 0


if __name__ == "__main__": sys.exit(principale())
