"""Dati che non cambiano: rilievo a 160 m e nomi dei luoghi. Si fa una volta sola.
   python3 preparazione/costruisci_fissi.py <dem_veneto_taa_160m.npz> <citta.json>"""
import gzip, json, struct, sys, zlib
from pathlib import Path
import numpy as np
from luoghi_monti import VALICHI, CIME, VALLI, leggi
import acque
FISSI = Path(__file__).resolve().parent.parent / "sito" / "fissi"
LON0, DLON = 10.35 - 0.015 + 0.001, 0.002                       # centro della prima colonna; passo in gradi
LAT_N, DLAT = 47.11 + 0.01 - 0.02 / 13 / 2, 0.02 / 13           # centro della prima riga (nord)

def comprimi(a):
    """Interi: differenza dal vicino di sinistra, sopra e in diagonale; byte bassi e alti separati; gzip."""
    a = a.astype(np.int32); p = np.zeros_like(a)
    p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]
    r = a - p; z = np.where(r >= 0, 2 * r, -2 * r - 1).astype(np.uint16)
    return gzip.compress((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes(), 9, mtime=0)

def principale(dem, citta):
    q = np.round(np.load(dem)["quota"]).astype(np.int32); q = np.maximum(q, -5); ny, nx = q.shape
    (FISSI / "terreno.bin").write_bytes(comprimi(q))
    lat = LAT_N - DLAT * np.arange(ny); lon = LON0 + DLON * np.arange(nx)
    def intorno(la, lo, km):
        j, i = int(round((LAT_N - la) / DLAT)), int(round((lo - LON0) / DLON)); rj, ri = int(km / 0.171) + 1, int(km / 0.155) + 1
        J, I = slice(max(0, j - rj), j + rj + 1), slice(max(0, i - ri), i + ri + 1); return q[J, I], lat[J], lon[I]
    luoghi, scarti = [], []
    for n, la, lo, h in leggi(CIME):
        z, A, O = intorno(la, lo, 1.8); k = np.unravel_index(np.argmax(z), z.shape)
        if abs(z[k] - h) > 170: scarti.append((n, h, int(z[k]))); continue
        luoghi.append([n, round(float(A[k[0]]), 4), round(float(O[k[1]]), 4), int(h), "c"])
    for n, la, lo, h in leggi(VALICHI):
        z, A, O = intorno(la, lo, 1.8); d = np.hypot((A[:, None] - la) * 111, (O[None, :] - lo) * 77)
        voto = np.abs(z - h) + 25 * d; k = np.unravel_index(np.argmin(voto), z.shape)
        if abs(z[k] - h) > 60: scarti.append((n, h, int(z[k]))); continue
        luoghi.append([n, round(float(A[k[0]]), 4), round(float(O[k[1]]), 4), int(h), "v"])
    for n, la, lo, _ in leggi(VALLI): luoghi.append([n, la, lo, int(intorno(la, lo, .2)[0].min()), "a"])
    for n, la, lo, pop in json.load(open(citta)):
        if lat[-1] < la < lat[0] and lon[0] < lo < lon[-1]: luoghi.append([n, round(la, 4), round(lo, 4), int(intorno(la, lo, .1)[0].mean()), pop])
    ij = lambda la, lo: (int(round((LAT_N - la) / DLAT)), int(round((lo - LON0) / DLON)))
    acqua = acque.laghi(q, ij) | acque.mare(q); (FISSI / "acqua.bin").write_bytes(gzip.compress(np.packbits(acqua).tobytes(), 9, mtime=0))
    fiumi = []
    for n, p in acque.FIUMI.items():
        v = np.array(acque.fiume(q, p, ij), float); k = np.ones(5) / 5
        if len(v) > 12: v = np.c_[np.convolve(np.pad(v[:, 0], 2, "edge"), k, "valid"), np.convolve(np.pad(v[:, 1], 2, "edge"), k, "valid")]
        v = v[::2]; fiumi.append([n, [[round(LAT_N - DLAT * y, 4), round(LON0 + DLON * x, 4)] for y, x in v]])
    json.dump({"fiumi": fiumi, "terreno": {"lon0": LON0, "latN": LAT_N, "dlon": DLON, "dlat": DLAT, "nx": nx, "ny": ny}, "luoghi": luoghi}, open(FISSI / "luoghi.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("terreno", (FISSI / "terreno.bin").stat().st_size // 1024, "kB; luoghi", len(luoghi), "; da controllare:", scarti)

if __name__ == "__main__": principale(sys.argv[1], sys.argv[2])
