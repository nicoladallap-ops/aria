"""Immagini MTG (KNMI, MTG-CPP, CC BY 4.0) attorno all'alba e al tramonto: quando la maschera delle nubi basse non funziona. Una richiesta alla volta, con pausa."""
import urllib.request, urllib.parse, time, os, sys, io, datetime as dt, numpy as np, h5py
B = "https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?"
LON0, LAT0, DLON, DLAT, NX, NY, M = 10.36, 44.78, .026, .018, 107, 130, 70
W, H = NX + 2 * M, NY + 2 * M; X0, Y0 = LON0 - (M + .5) * DLON, LAT0 - (M + .5) * DLAT; BB = (X0, Y0, X0 + W * DLON, Y0 + H * DLAT)
os.makedirs("uscita/sat", exist_ok=True)
def prendi(cov, t):
    q = dict(DATASET="mtg_cpp_products_1.0", SERVICE="WCS", REQUEST="GetCoverage", COVERAGE=cov, CRS="EPSG:4326", FORMAT="NetCDF4", BBOX=",".join("%.4f" % x for x in BB), WIDTH=W, HEIGHT=H, TIME=t.strftime("%Y-%m-%dT%H:%M:00Z"))
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(B + urllib.parse.urlencode(q), headers={"User-Agent": "aria studio nubi (github.com/nicoladallap-ops/aria)"}), timeout=90).read(); time.sleep(1.2)
            if b[:4] != b"\x89HDF": print("non netcdf", t, b[:200]); return None
            return h5py.File(io.BytesIO(b))
        except Exception as e: print("KO", t, cov[:12], e, flush=True); time.sleep(6)
def campo(h, v):
    a = np.asarray(h[v])[0]; y = np.asarray(h["y"]); return a[::-1] if y[0] > y[-1] else a
tempi = [dt.datetime(2026, 12, 23, 6, 40) + dt.timedelta(minutes=10 * k) for k in range(11)]
for g in range(17, 23):
    for h, m in ((6, 40), (7, 0), (7, 20), (7, 30), (7, 40), (8, 0), (8, 30), (14, 40), (15, 10), (15, 30), (15, 50), (16, 10), (16, 40)): tempi.append(dt.datetime(2026, 12, g, h, m))
T, C = [], []; t0 = time.time()
for t in tempi:
    a = prendi("height_at_cloud_top", t)
    if a is None: continue
    T.append(int(t.replace(tzinfo=dt.timezone.utc).timestamp())); C.append(np.round(campo(a, "cth")).astype(np.int16)); print(t, "coperto", round(float((C[-1] >= 0).mean()), 3), "basse", round(float(((C[-1] >= 0) & (C[-1] < 3500)).mean()), 3), flush=True)
np.savez_compressed("uscita/sat/crepuscolo.npz", t=np.array(T), cth=np.array(C)); print(len(T), "momenti in", round(time.time() - t0), "s")
