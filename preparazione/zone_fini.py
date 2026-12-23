"""Mappa fine delle zone fredde (circa 13 m) e rilievo fine per la vista 3D, dal terreno TINITALY 1.1 a 10 m (INGV, CC BY 4.0).
Le forme grandi vengono dalla mappa di tutto il territorio gia' fatta; qui si rifanno a 10 m le conche chiuse e i dossi piccoli.
Si fa una volta sola, su GitHub nel ramo studio: studio/base10.npz e' la mappa grande senza queste due forme, studio/vr10.tif la mappa di Verona (v8)."""
import gzip, heapq, io, os, re, sys, time, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
from pathlib import Path
import numpy as np, rasterio, cv2
from numba import njit
from pyproj import Transformer
from scipy import ndimage as nd
OUT = Path("uscita"); LAV = Path("/tmp/lav"); LAV.mkdir(exist_ok=True); T0 = time.time()
def dico(*a): print(f"[{time.time() - T0:5.0f} s]", *a, flush=True)
E0, E1, N0, N1 = [int(v) for v in os.environ.get("ZONA10", "600000,822000,4955000,5226000").split(",")]; NX, NY = (E1 - E0) // 10, (N1 - N0) // 10          # area di lavoro in UTM 32
clip = lambda x, a=0., b=1.: np.clip(x, a, b)
B = np.load("studio/base10.npz"); u = lambda k, s, o=0.: B[k].astype(np.float32) * s + o
BASE = {"Z": u("Z", .1, -16), "C": u("C", .05, -12), "Q": u("Q", .01, -1.5), "Vn": u("Vn", 1 / 250), "bosco": u("bosco", 1 / 250), "costr": u("costr", 1 / 250), "acqua": u("acqua", 1 / 250)}
b0 = {k: float(B[k]) for k in ("lon0", "dlon", "lat0", "dlat")}
def dabase(k, lat, lon, come=cv2.INTER_LINEAR): return cv2.remap(BASE[k], ((lon - b0["lon0"]) / b0["dlon"]).astype(np.float32), ((b0["lat0"] - lat) / b0["dlat"]).astype(np.float32), come, borderMode=cv2.BORDER_REPLICATE)

def terreno():
    h = urllib.request.urlopen("https://tinitaly.pi.ingv.it/Download_Area1_1.html", timeout=60).read().decode("latin1"); nomi = sorted(set(re.findall(r"data_1\.1/([ew]\d{5}_s10)/", h))); vuoi = []
    for n in nomi:
        a, b = int(n[1:4]), int(n[4:6]); nord, est = a * 10000, b * 10000 + (1000000 if n[0] == "e" and b < 20 else 0)          # nome = quota nord e est in decine di km
        if N0 - 60000 < nord < N1 + 60000 and (est < E1 + 60000 and est > E0 - 60000): vuoi.append(n)
    dico("riquadri", vuoi); z = np.lib.format.open_memmap(LAV / "z.npy", "w+", np.float32, (NY, NX)); z[:] = np.nan
    def uno(n):
        for k in range(3):
            try: return n, urllib.request.urlopen(f"https://tinitaly.pi.ingv.it/data_1.1/{n}/{n}.zip", timeout=300).read()
            except Exception as e: err = e; time.sleep(3)
        print("manca", n, err); return n, None
    with ThreadPoolExecutor(4) as ex:
        for n, b in ex.map(uno, vuoi):
            if b is None: continue
            Z = zipfile.ZipFile(io.BytesIO(b)); f = [x for x in Z.namelist() if x.lower().endswith((".tif", ".asc"))][0]; Z.extract(f, LAV)
            with rasterio.open(LAV / f) as d:
                a = d.read(1).astype(np.float32); a[(a < -50) | (a > 4900)] = np.nan
                if d.nodata is not None: a[a == d.nodata] = np.nan
                i, j = round((d.bounds.left - E0) / 10), round((N1 - d.bounds.top) / 10); r = d.res; crs = d.crs
            j0, j1, i0, i1 = max(0, j), min(NY, j + a.shape[0]), max(0, i), min(NX, i + a.shape[1]); dico(n, a.shape, r, str(crs)[:20], "col", i, "riga", j, f"{len(b) >> 20} MB"); os.remove(LAV / f)
            if j0 >= j1 or i0 >= i1: continue
            p = a[j0 - j:j1 - j, i0 - i:i1 - i]; s = z[j0:j1, i0:i1]; m = np.isfinite(p); s[m] = p[m]
    z.flush(); dico("terreno coperto", float(np.isfinite(z[::10, ::10]).mean())); return z

@njit(cache=True)
def riempi(z):
    ny, nx = z.shape; F = z.copy(); giu = np.full(ny * nx, -1, np.int32); fatto = np.zeros((ny, nx), np.uint8); h = [(np.float32(0), np.int32(0))]; h.pop(); A = np.ones(ny * nx, np.float32); ordine = np.empty(ny * nx, np.int32); n = 0
    for j in range(ny):
        for i in range(nx):
            if np.isnan(z[j, i]): fatto[j, i] = 1; continue
            b = j == 0 or i == 0 or j == ny - 1 or i == nx - 1
            if not b:
                for q in range(-1, 2):
                    for p in range(-1, 2):
                        if np.isnan(z[j + q, i + p]): b = True
            if b: fatto[j, i] = 1; heapq.heappush(h, (F[j, i], np.int32(j * nx + i)))
    while h:
        q, k = heapq.heappop(h); j, i = k // nx, k % nx; ordine[n] = k; n += 1
        for b in range(-1, 2):
            for a in range(-1, 2):
                if a == 0 and b == 0: continue
                v, w = j + b, i + a
                if v < 0 or w < 0 or v >= ny or w >= nx or fatto[v, w]: continue
                fatto[v, w] = 1; giu[v * nx + w] = k
                if F[v, w] < q: F[v, w] = q
                heapq.heappush(h, (F[v, w], np.int32(v * nx + w)))
    for m in range(n - 1, -1, -1):
        k = ordine[m]
        if giu[k] >= 0: A[giu[k]] += A[k]
    return F - z, A.reshape(ny, nx)

def G(a, m): s = m / 10; return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE) if s < 12 else cv2.resize(cv2.GaussianBlur(cv2.resize(a, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), s / 4, borderType=cv2.BORDER_REPLICATE), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
def geo(i0, j0, nx, ny, passo=50):
    """Latitudine e longitudine di ogni cella del blocco (calcolate rade e interpolate)."""
    x = np.arange(0, nx + passo, passo); y = np.arange(0, ny + passo, passo); X, Y = np.meshgrid(E0 + (i0 + x + .5) * 10, N1 - (j0 + y + .5) * 10); lo, la = Transformer.from_crs(32632, 4326, always_xy=True).transform(X, Y); gi, gj = np.meshgrid(np.arange(nx, dtype=np.float32) / passo, np.arange(ny, dtype=np.float32) / passo); return cv2.remap(la, gi, gj, cv2.INTER_LINEAR), cv2.remap(lo, gi, gj, cv2.INTER_LINEAR)
M = 350; L = 3700
def blocco(q):
    j, i = q; Z = np.load(LAV / "z.npy", mmap_mode="r"); a0, a1, b0, b1 = max(0, j - M), min(NY, j + L + M), max(0, i - M), min(NX, i + L + M); z = np.array(Z[a0:a1, b0:b1]); ok = np.isfinite(z); out = np.load(LAV / "extra.npy", mmap_mode="r+"); dove = (slice(j, min(NY, j + L)), slice(i, min(NX, i + L))); qui = (slice(j - a0, j - a0 + min(NY, j + L) - j), slice(i - b0, i - b0 + min(NX, i + L) - i))
    if ok[qui].mean() < .002: return j, i, 0, 0
    ny, nx = z.shape; la, lo = geo(b0, a0, nx, ny); D, A = riempi(z); zf = np.where(ok, z, 0).astype(np.float32); w = ok.astype(np.float32)
    def tpi(m): return zf - G(zf, m) / np.maximum(G(w, m), 1e-3)
    bosco, costr, acqua, Vn = (dabase(k, la, lo) for k in ("bosco", "costr", "acqua", "Vn")); mq = 1 + .8 * (1 - np.exp(-np.maximum(0, zf - 150) / 800)); t4 = tpi(400); t15 = tpi(1500)
    D = np.where(ok, D, 0); lab, n = nd.label(D > .8, np.ones((3, 3))); K = np.zeros(n + 1, np.float32); forti = 0
    if n:
        idx = np.arange(1, n + 1); c = np.bincount(lab.ravel(), minlength=n + 1)[1:]; area = c / 100.; ord_ = lab.ravel(); m_ = lambda x: np.bincount(ord_, weights=x.ravel(), minlength=n + 1)[1:] / c
        Dm = np.zeros(n + 1, np.float32); np.maximum.at(Dm, ord_, D.ravel()); Dm = Dm[1:]; Am = np.zeros(n + 1, np.float32); np.maximum.at(Am, ord_, A.ravel()); Au = Am[1:] / 100.; t15m = np.zeros(n + 1, np.float32); np.maximum.at(t15m, ord_, np.abs(t15).ravel()); t15m = t15m[1:]
        wb, wc, wa, tz, t4m, t1m = m_(bosco), m_(costr), m_(acqua), m_(zf), m_(t4), m_(t15); R = np.maximum(1, Au / area); peso = clip(np.log10(R / 10)) * clip((t15m - 10) / 30); iso = clip((t4m + Dm + 10) / 15); S = clip((np.log10(R) - .8) / 1.2) * clip(np.log10(np.maximum(Au / 100, 1e-3)) / .7 + clip((-t1m - 10) / 50)); rip = clip(Dm / np.sqrt(area * 1e4) / .08)
        k = (.8 + .3 * iso) * (1 + .6 * rip) * (1 - .55 * peso) * (1 - .5 * S) * (1 - .45 * clip(1.3 * wb)) * (1 - .9 * clip(2 * wc)) * (1 - clip(3 * wa)) * (1 - np.exp(-area / .4)); k = np.where((Dm < 2.5) & (tz < 250), k * .35, k); K[1:] = k; forti = int(((Dm > 5) & (tz > 250)).sum())
    g_ = np.where(D < 4.5, np.log1p(np.maximum(0, D - .5) / .3), 1.3 * np.sqrt(np.minimum(D, 25))); con = -1.75 * .8 * .51 * 1.15 * g_ * K[lab] * mq
    # il fondo della conca non finisce di colpo al bordo: l'aria fredda sfuma nei primi metri sopra la soglia
    con = np.minimum(con, .75 * G(con.astype(np.float32), 25)); t1 = tpi(100); p = np.clip(.18 * t1, -1.8, 1.2); p = np.where(p < 0, p * mq * (1 - .6 * Vn), p) * .75 * .56; t0 = tpi(30); f = np.clip(.25 * t0, -1.0, .6); f = np.where(f < 0, f * mq, f) * .5
    e = np.where(ok, con + p + f, 0); out[dove] = np.where(ok[qui], np.round(e[qui] * 100), 32000).astype(np.int16); return j, i, n, forti

R0 = 6378137.; Z_ = 12; LONS, LATS = eval(os.environ.get("LL10", "((10.336, 13.154), (44.739, 47.119))"))
def merc(lat): return np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))
def fatti():
    n = 2 ** Z_; x0, x1 = int((LONS[0] + 180) / 360 * n), int((LONS[1] + 180) / 360 * n); y0, y1 = int((1 - merc(LATS[1]) / np.pi) / 2 * n), int((1 - merc(LATS[0]) / np.pi) / 2 * n); W, H = (x1 - x0 + 1) * 512, (y1 - y0 + 1) * 512; dico("riquadri web", x0, x1, y0, y1, W, H)
    Z = np.zeros((H, W), np.float32); ex = np.load(LAV / "extra.npy", mmap_mode="r"); tr = Transformer.from_crs(4326, 32632, always_xy=True); peso = lambda q: clip((q - 120) / 80)
    zz = np.load(LAV / "z.npy", mmap_mode="r")
    for r in range(0, H, 512):
        yy = (y0 + (r + np.arange(0, 513, 32)) / 512) / n; lat = np.degrees(2 * np.arctan(np.exp(np.pi * (1 - 2 * yy))) - np.pi / 2); xx = (x0 + np.arange(0, W + 1, 32) / 512) / n * 360 - 180; LO, LA = np.meshgrid(xx, lat); X, Y = tr.transform(LO, LA); gi, gj = np.meshgrid((np.arange(W, dtype=np.float32) + .5) / 32, (np.arange(512, dtype=np.float32) + .5) / 32); s = lambda a: cv2.remap(a.astype(np.float64), gi, gj, cv2.INTER_LINEAR)
        c = ((s(X) - E0) / 10 - .5); d = ((N1 - s(Y)) / 10 - .5); d0, d1 = max(0, int(d.min()) - 2), min(NY, int(d.max()) + 3); la, lo = s(LA), s(LO); base = cv2.GaussianBlur(dabase("Z", la, lo, cv2.INTER_CUBIC), (0, 0), 5.5, borderType=cv2.BORDER_REPLICATE)
        if d1 - d0 > 4:
            a = np.array(ex[d0:d1]).astype(np.float32); m = (a < 31000).astype(np.float32); q = np.nan_to_num(np.array(zz[d0:d1])); A = [cv2.remap(v, c.astype(np.float32), (d - d0).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) for v in (np.where(m > 0, a, 0), m, q)]; w = (A[1] > .98) * peso(A[2]); w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 3) * (A[1] > .98)
            base = base + w * (A[0] / 100 - cv2.GaussianBlur(dabase("C", la, lo, cv2.INTER_CUBIC) + dabase("Q", la, lo, cv2.INTER_CUBIC), (0, 0), 5.5, borderType=cv2.BORDER_REPLICATE))
        Z[r:r + 512] = base
    dico("mosaico", float(Z.min()), float(Z.max()))
    # provincia di Verona: il dettaglio e' quello della mappa di Nicola (v8, terreno LiDAR), portato alla stessa scala
    with rasterio.open("studio/vr10.tif") as f: v = f.read(1).astype(np.float32); b = f.bounds; crs = f.crs
    mv = (v < 255).astype(np.float32); v = np.where(v < 255, (v * .15 - 25) * .62, 0); t2 = Transformer.from_crs(4326, crs, always_xy=True); r0, r1 = 0, H
    lo_ = (np.array([0, W]) / 512 + x0) / n * 360 - 180; ii = lambda lon: int(((lon + 180) / 360 * n - x0) * 512); jj = lambda lat: int(((1 - merc(lat) / np.pi) / 2 * n - y0) * 512); i0, i1, j0, j1 = max(0, ii(10.60)), min(W, ii(11.55)), max(0, jj(45.95)), min(H, jj(45.02)); nx, ny = i1 - i0, j1 - j0
    X = (x0 + (i0 + np.arange(0, nx + 33, 32)) / 512) / n * 360 - 180; Y = (y0 + (j0 + np.arange(0, ny + 33, 32)) / 512) / n; Y = np.degrees(2 * np.arctan(np.exp(np.pi * (1 - 2 * Y))) - np.pi / 2); LO, LA = np.meshgrid(X, Y); PX, PY = t2.transform(LO, LA); gi, gj = np.meshgrid((np.arange(nx, dtype=np.float32) + .5) / 32, (np.arange(ny, dtype=np.float32) + .5) / 32); c = (cv2.remap(PX, gi, gj, cv2.INTER_LINEAR) - b.left) / 10 - .5; d = (b.top - cv2.remap(PY, gi, gj, cv2.INTER_LINEAR)) / 10 - .5
    V, MV = (cv2.remap(q, c.astype(np.float32), d.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) for q in (v, mv)); ok = MV > .98; S = Z[j0:j1, i0:i1]; pix = 40075016.7 * np.cos(np.radians(45.5)) / n / 512; gs = lambda a, m: cv2.resize(cv2.GaussianBlur(cv2.resize(a.astype(np.float32), None, fx=1 / 16, fy=1 / 16, interpolation=cv2.INTER_AREA), (0, 0), m / pix / 16), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
    diff = np.where(ok, V - S, 0); alto = diff - gs(diff, 5000) / np.maximum(gs(ok, 5000), .05); bor = clip(cv2.resize(cv2.distanceTransform(cv2.resize(ok.astype(np.uint8), None, fx=1 / 8, fy=1 / 8, interpolation=cv2.INTER_NEAREST), cv2.DIST_L2, 5), (nx, ny), interpolation=cv2.INTER_LINEAR) * 8 * pix / 1200); prima = S.copy(); S += np.where(ok, alto * bor, 0); dico("Verona", ok.mean(), "scarto medio", float(np.abs(alto[ok]).mean()))
    # quanto si somigliano, dove ci sono tutte e due, la mia versione a 10 m e la sua: serve per dare la forza giusta alle doline
    k = ok & (bor > .9); hp = lambda a: a - gs(a, 400); a, e = hp(prima)[k][::7], hp(V)[k][::7]; dico("Verona, forme sotto 400 m: correlazione", np.corrcoef(a, e)[0, 1].round(2), "ampiezza mia/sua", (a.std() / e.std()).round(2)); 
    for so in (-3, -5, -8): kk = e < so; dico(f"  dove la sua scende sotto {so}: sua {e[kk].mean():.1f}, mia {a[kk].mean():.1f}, celle {kk.sum()}")
    for nome, la, lo in (("dolina 45,6753 11,0975", 45.67534, 11.09750), ("San Giorgio", 45.68306, 11.07332), ("Campoluzzo", 45.9933, 11.5186), ("Marcesina", 45.9494, 11.6122), ("Cansiglio", 46.0660, 12.4060), ("Val Formica", 45.9725, 11.4058)): x, y = ii(lo), jj(la); (150 < x < W - 150 and 150 < y < H - 150) and dico(f"  {nome}: minimo entro 150 m {Z[y - 11:y + 12, x - 11:x + 12].min():.1f}, media entro 2 km {Z[y - 150:y + 150, x - 150:x + 150].mean():.1f}")
    pianura = None; q = np.round((np.clip(Z, -20, 9) + 20) / .12); dico("percentili", np.percentile(Z[::9, ::9], [.01, .1, 1, 10, 50, 90, 99]).round(1)); im = q.astype(np.uint8)
    tot = 0; D_ = OUT / "zone"; peso_ = {}
    for z in range(Z_, 7, -1):
        f = 2 ** (Z_ - z); a = Z if f == 1 else None; ny_, nx_ = H, W; pad = (y0 % f) * 512, (x0 % f) * 512; g = np.pad(im, ((pad[0], (-(H + pad[0])) % (512 * f)), (pad[1], (-(W + pad[1])) % (512 * f))), mode="edge") if f > 1 else im; g = cv2.resize(g, (g.shape[1] // f, g.shape[0] // f), interpolation=cv2.INTER_AREA) if f > 1 else g; t = 0
        for yy in range(g.shape[0] // 512):
            for xx in range(g.shape[1] // 512):
                p = D_ / str(z) / str(x0 // f + xx); p.mkdir(parents=True, exist_ok=True); q_ = cv2.cvtColor(g[yy * 512:yy * 512 + 512, xx * 512:xx * 512 + 512], cv2.COLOR_GRAY2BGR); cod = lambda k: cv2.imencode(".webp", q_, [cv2.IMWRITE_WEBP_QUALITY, k])[1].tobytes(); piatto = q_[:, :, 0].std() < 9; s = cod(101) if piatto else cod(76); s = cod(90) if piatto and len(s) > 60000 else s          # in pianura senza perdita: con contrasti cosi' piccoli la compressione normale lascia dei quadretti
                (p / f"{y0 // f + yy}.webp").write_bytes(s); t += len(s)
        peso_[z] = (g.shape[0] // 512 * (g.shape[1] // 512), t >> 10)
    dico("scritti (riquadri, kB)", peso_)

def rilievo_fine():
    """Rilievo tre volte piu' fitto di quello della pagina (circa 55 m), a riquadri di 128 celle della griglia di partenza."""
    lon0, latN, dlon, dlat, nx, ny, P, S = 10.336, 47.11923076923077, .002, .0015384615384615385, 1410, 1547, 128, 3; z = np.load(LAV / "z.npy", mmap_mode="r"); tr = Transformer.from_crs(4326, 32632, always_xy=True); D_ = OUT / "rilievo"; D_.mkdir(parents=True, exist_ok=True); tot = 0; n_ = 0; q = np.arange(P * S + 1) / S
    for j in range(0, ny - P, P):
        for i in range(0, nx - P, P):
            LO, LA = np.meshgrid(lon0 + (i + q) * dlon, latN - (j + q) * dlat); X, Y = tr.transform(LO, LA); c, d = (X - E0) / 10 - .5, (N1 - Y) / 10 - .5; a0, a1, b0, b1 = max(0, int(d.min()) - 8), min(NY, int(d.max()) + 9), max(0, int(c.min()) - 8), min(NX, int(c.max()) + 9)
            if a1 - a0 < 20 or b1 - b0 < 20: continue
            a = np.array(z[a0:a1, b0:b1]); m = np.isfinite(a).astype(np.float32); a = cv2.GaussianBlur(np.nan_to_num(a), (0, 0), 1.6); m = cv2.GaussianBlur(m, (0, 0), 1.6); A, W = (cv2.remap(v, (c - b0).astype(np.float32), (d - a0).astype(np.float32), cv2.INTER_LINEAR, borderValue=0) for v in (a, m)); buono = W > .98
            if buono.mean() < .02: continue
            h = np.where(buono, np.round(A / np.maximum(W, .5) * 2), -9999).astype(np.int32); p = np.zeros_like(h); p[1:, 1:] = h[1:, :-1] + h[:-1, 1:] - h[:-1, :-1]; p[0, 1:] = h[0, :-1]; p[1:, 0] = h[:-1, 0]; r = h - p; v = np.where(r >= 0, 2 * r, -2 * r - 1).astype(np.uint32) & 65535; b = gzip.compress((v & 255).astype(np.uint8).tobytes() + (v >> 8).astype(np.uint8).tobytes(), 9, mtime=0); (D_ / f"{i}_{j}.bin").write_bytes(b); tot += len(b); n_ += 1
    dico("rilievo fine:", n_, "riquadri,", tot >> 10, "kB")

if __name__ == "__main__":
    z = terreno(); rilievo_fine(); e = np.lib.format.open_memmap(LAV / "extra.npy", "w+", np.int16, (NY, NX)); e[:] = 32000; e.flush(); del e, z
    riempi(np.zeros((5, 5), np.float32)); 
    with Pool(4) as p:
        tot = f = 0
        for j, i, n, k in p.imap_unordered(blocco, [(j, i) for j in range(0, NY, L) for i in range(0, NX, L)]): tot += n; f += k; dico("blocco", j, i, "conche", n, "profonde piu' di 5 m", k)
    dico("conche in tutto", tot, "profonde", f); fatti(); dico("fatto")
