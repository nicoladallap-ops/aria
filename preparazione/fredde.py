"""Quanto freddo in piu' tengono le conche rispetto a quello che i modelli gia' prevedono. Lo si impara a ogni giro dalle stazioni.

Accensione = base + giorno * sole + sereno * cielo sgombro e aria calma. Si parte da numeri provati sul 17-22 dicembre 2026
(base e giorno misurati, sereno stimato perche' in quei giorni non c'e' stata una notte serena) e ogni confronto li sposta un po'."""
import gzip, json, math
from datetime import timezone
from pathlib import Path
import numpy as np

PARTENZA = [.1, .1, .25]                        # base, giorno, sereno
FORZA = [80., 80., 15.]                         # quanto resistono i numeri di partenza: i primi due sono misurati, il terzo e' una stima e cambia piu' in fretta
UNA = 1 / 1000                                  # le stazioni vicine e i giri uno dopo l'altro dicono quasi la stessa cosa: ogni lettura conta poco
MEMORIA = 60.                                   # giorni
LIMITI = ((0, .6), (-.3, .5), (0, 1.))
FISSI = Path(__file__).resolve().parent.parent / "sito" / "fissi"


def sole(t, la, lo):
    """Altezza del sole in gradi (la stessa formula della pagina, fisica.js)."""
    t = t.astimezone(timezone.utc); n = t.timetuple().tm_yday; B = 2 * math.pi * (n - 81) / 364; eq = 9.87 * math.sin(2 * B) - 7.53 * math.cos(B) - 1.5 * math.sin(B)
    de = math.radians(23.45 * math.sin(2 * math.pi * (284 + n) / 365)); h = np.radians((t.hour + t.minute / 60 + (lo * 4 + eq) / 60 - 12) * 15); f = np.radians(la)
    return np.degrees(np.arcsin(np.sin(f) * math.sin(de) + np.cos(f) * math.cos(de) * np.cos(h)))


def parti(nubi, vento, s):
    """I tre pezzi dell'accensione, come in miscela.js (accesaA)."""
    n = np.clip(nubi / 100, 0, 1); g = np.clip((s - 2) / 15, 0, 1)
    return np.stack([np.ones_like(n), g, np.maximum(0, 1 - n / .45) * np.exp(-(vento / 4.5) ** 2) * (1 - .7 * g)])


def mappa():
    m = json.loads((FISSI / "luoghi.json").read_text())["terreno"]; e = np.frombuffer(gzip.decompress((FISSI / "fredde.bin").read_bytes()), np.uint8).reshape(m["ny"], m["nx"]).astype(np.int64)
    return m, ((np.cumsum(np.cumsum(e, 0), 1) & 255) * .2 - 15).astype(np.float32)


def leggi(la, lo):
    """La mappa teorica nei punti dati; NaN fuori."""
    m, Z = mappa(); x, y = (lo - m["lon0"]) / m["dlon"], (m["latN"] - la) / m["dlat"]; ok = (x >= 0) & (y >= 0) & (x < m["nx"] - 1) & (y < m["ny"] - 1); i, j = np.where(ok, x, 0).astype(int), np.where(ok, y, 0).astype(int); a, b = x - i, y - j
    return np.where(ok, (Z[j, i] * (1 - a) + Z[j, i + 1] * a) * (1 - b) + (Z[j + 1, i] * (1 - a) + Z[j + 1, i + 1] * a) * b, np.nan)


def sporge(Z, dh):
    """La parte mite non si aggiunge dove il posto sporge dal terreno del modello (la stessa regola di dinamica.js)."""
    return np.where(Z > 0, Z * np.clip(1 - dh / 300, 0, 1), Z)


def numeri(E):
    """I tre numeri da usare adesso."""
    f = E.get("fredde"); k = PARTENZA
    if f: k = np.linalg.solve(np.array(f["H"]) + np.diag(FORZA), np.array(f["y"]) + np.array(FORZA) * PARTENZA)
    return [round(float(min(b, max(a, x))), 3) for x, (a, b) in zip(k, LIMITI)]


def impara(E, r, Z, z, nubi, vento, s, t):
    """r = stazione meno previsione (degC). Tolti lo scarto comune e la pendenza con la quota, resta quello che spiega la mappa."""
    ok = np.isfinite(r) & np.isfinite(Z) & np.isfinite(nubi) & np.isfinite(vento)
    if ok.sum() < 80: return False
    r, Z, z, nubi, vento, s = (np.asarray(v, float)[ok] for v in (r, Z, z, nubi, vento, s)); X = np.stack([np.ones_like(z), z / 1000], 1); via = lambda v: v - X @ np.linalg.lstsq(X, v, rcond=None)[0]
    r = np.clip(r - np.median(r), -6, 6); y = via(r); A = np.stack([via(p * Z) for p in parti(nubi, vento, s)]); f = E.setdefault("fredde", {"H": np.zeros((3, 3)).tolist(), "y": [0, 0, 0], "t": t, "n": 0}); k = math.exp(-max(0, t - f["t"]) / 86400 / MEMORIA)
    f["H"] = (np.array(f["H"]) * k + UNA * A @ A.T).round(5).tolist(); f["y"] = (np.array(f["y"]) * k + UNA * A @ y).round(5).tolist(); f["t"] = t; f["n"] += 1; return True
