"""Quanto brilla da solo il suolo nudo, di notte, nella differenza tra 10,5 e 3,8 micron: è la stessa che al satellite fa riconoscere le gocce di nebbia. Non serve ai giri di GitHub, si lancia una volta sola:
   python3 preparazione/suolo_nudo.py [notti.npz]   →   sito/js/nudo.js
Sabbia, ghiaia e campi asciutti a 3,8 micron emettono meno che a 10,5, l'acqua e le città quasi uguale: sulle colline moreniche del Garda il suolo sereno somiglia già a una nube sottile, sul lago a niente.
Due immagini a notte (00:30 e 03:30 UTC) dal 1 ottobre al 21 dicembre 2026. Per ogni notte si trova il livello del suolo in un raggio di 45 km, senza contare nubi alte e basse, e ogni casella vale il rapporto con quel livello: la mediana delle notti serene lì attorno.
Quanto è affidabile lo dicono due metà indipendenti delle notti: attorno al Garda e nelle valli si somigliano al 90-95 %, nella bassa pianura al 45-80. Dove si ripete meno il valore è portato verso 1."""
import sys, time, warnings
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter as gf
import satellite as sat
warnings.filterwarnings("ignore")
QUI = Path(__file__).resolve().parent; ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; PASSO = .04
Y0, Y1 = round((44.7 - sat.LAT0) / sat.DLAT), round((47.1 - sat.LAT0) / sat.DLAT); X0, X1 = round((10.2 - sat.LON0) / sat.DLON), round((13.2 - sat.LON0) / sat.DLON)
KX, KY = sat.DLON * 77.4, sat.DLAT * 111.2


def scarica(file):
    tempi, verde, rosso, ir = [], [], [], []; t = datetime(2026, 10, 1, 0, 30, tzinfo=timezone.utc)
    while t < datetime(2026, 12, 22, tzinfo=timezone.utc):
        for ore in (0, 3):
            u = t + timedelta(hours=ore)
            try: n, i = sat.chiedi(sat.STRATI["N"], u), sat.chiedi(sat.STRATI["I"], u)
            except Exception as e: print("no", u, str(e)[:80], flush=True); continue
            tempi.append(u.strftime("%Y%m%d%H%M")); verde.append(n[Y0:Y1, X0:X1, 1]); rosso.append(n[Y0:Y1, X0:X1, 0]); ir.append(i[Y0:Y1, X0:X1, 0])
        t += timedelta(days=1)
    np.savez_compressed(file, tempi=np.array(tempi), verde=np.array(verde), rosso=np.array(rosso), ir=np.array(ir))


def liscio(x, m, km):
    """Media dei valori buoni (m) attorno, pesata con la distanza; e quanti ce ne sono."""
    s = (km / KY, km / KX); num = gf(np.where(m, x, 0).astype(float), s, mode="constant"); den = gf(m.astype(float), s, mode="constant")
    return np.where(den > 1e-3, num / np.maximum(den, 1e-9), np.nan), den


def stima(V, vista, giri=7):
    H, W = V.shape[1:]; g = np.ones((H, W)); tutto = np.ones((H, W), bool)
    for _ in range(giri):
        X = []
        for v, l in zip(V, vista):
            m = l & (g > .4); y = v / np.maximum(g, .4); w = m & (y < 75); a, _ = liscio(y, w, 45.)
            for _ in range(4): w = m & (y < a + 22) & (y > a - 28); a, _ = liscio(y, w, 45.)
            tanta, _ = liscio((l & (v > a * g + 38)).astype(float), l, 9.); aperto, _ = liscio(l.astype(float), tutto, 12.)
            X.append(np.where(l & (a > 24) & (a < 70) & (tanta < .12) & (aperto > .75) & (v < a * g + 45), v / a, np.nan))
        X = np.array(X); c = np.isfinite(X).sum(0); g = np.where(c >= 4, np.nanmedian(X, 0), np.nan); f, _ = liscio(np.where(np.isfinite(g), g, 0), np.isfinite(g), 6.)
        g = np.clip(np.where(np.isfinite(g), g, np.where(np.isfinite(f), f, 1.)), 0, 2.6)
    return g


def somiglia(a, b, km):
    m = np.ones(a.shape, bool); ma, mb = liscio(a, m, km)[0], liscio(b, m, km)[0]; va, vb, ab = (liscio(x, m, km)[0] for x in ((a - ma) ** 2, (b - mb) ** 2, (a - ma) * (b - mb)))
    r = ab / np.sqrt(np.maximum(va * vb, 1e-6)); return np.clip(2 * r / (1 + r), 0, 1), ma, mb


def principale(file):
    if not file.exists(): scarica(file)
    d = np.load(file); V, R, I = (d[k].astype(np.float32) for k in ("verde", "rosso", "ir")); T = 26.85 - I * 100 / 255; n = len(V)
    solita = np.array([np.nanpercentile(T[max(0, k - 16):k + 17], 75, axis=0) for k in range(n)]); vista = (T > solita - 5) & (I > 0) & (R > 45)
    k = np.arange(n); g = stima(V, vista); a, b = (stima(V[q], vista[q]) for q in (k % 4 < 2, k % 4 > 1))
    vicino, ma, mb = somiglia(a, b, 12.); largo, _, _ = somiglia(ma, mb, 45.); base, _ = liscio(g, np.ones(g.shape, bool), 12.); G = 1 + (base - 1) * largo + (g - base) * vicino
    q = np.clip(np.round(G / PASSO), 0, 63).astype(int); righe = ["".join(ALFABETO[v] for v in r) for r in q]
    (QUI.parent / "sito/js/nudo.js").write_text("// Quanto brilla da solo il suolo nudo, di notte, nella differenza tra 10,5 e 3,8 micron: 0 l'acqua, 1,3 un suolo comune, 2,5 le colline moreniche del Garda. Lo scrive preparazione/suolo_nudo.py, che dice come si ricava.\n"
        f"const g = {{ lon0: {sat.LON0 + X0 * sat.DLON:.3f}, lat0: {sat.LAT0 + Y0 * sat.DLAT:.3f}, dlon: {sat.DLON}, dlat: {sat.DLAT}, W: {q.shape[1]}, H: {q.shape[0]} }}, PASSO = {PASSO}, ALFABETO = '{ALFABETO}';\n"
        "/** Un suolo comune. */\nexport const COMUNE = 1.3;\n// righe da sud a nord\nconst R = [\n" + ",\n".join(f"  '{r}'" for r in righe) + "\n];\n"
        "const N = Float32Array.from(R.join(''), c => ALFABETO.indexOf(c) * PASSO);\n"
        "/** fuori: che cosa vale oltre la zona della mappa. */\nexport function nudo(lat, lon, fuori = COMUNE) { const x = Math.round((lon - g.lon0) / g.dlon), y = Math.round((lat - g.lat0) / g.dlat); return x < 0 || y < 0 || x >= g.W || y >= g.H ? fuori : N[y * g.W + x]; }\n")
    print("caselle", q.size, "valori", np.percentile(G, [1, 25, 50, 75, 99]).round(2), "si ripete: vicino", np.median(vicino).round(2), "largo", np.median(largo).round(2))


if __name__ == "__main__": principale(Path(sys.argv[1]) if len(sys.argv) > 1 else QUI.parent / "cache/notti.npz")
