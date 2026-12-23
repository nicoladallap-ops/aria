"""Serie di immagini MTG (KNMI, MTG-CPP, CC BY 4.0) per provare: accordo con modello e aeroporti, moto delle nubi, quota. Una richiesta alla volta, con pausa."""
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
T, C, K, P, O = [], [], [], [], []; t0 = time.time(); fine = dt.datetime(2026, 12, 23, 20, 0); tempi = []
t = dt.datetime(2026, 12, 22, 19, 0)
while t < dt.datetime(2026, 12, 23, 9, 0): tempi.append(t); t += dt.timedelta(minutes=30)
while t < dt.datetime(2026, 12, 23, 10, 40): tempi.append(t); t += dt.timedelta(minutes=10)      # di giorno, per il moto
while t < dt.datetime(2026, 12, 23, 16, 0): tempi.append(t); t += dt.timedelta(minutes=30)
t = dt.datetime(2026, 12, 23, 16, 0)
while t <= fine: tempi.append(t); t += dt.timedelta(minutes=10)
for t in tempi:
    a = prendi("height_at_cloud_top", t); b = prendi("high_ice_water_content", t)
    if a is None or b is None: continue
    T.append(int(t.replace(tzinfo=dt.timezone.utc).timestamp())); C.append(np.round(campo(a, "cth")).astype(np.int16)); K.append(np.round(campo(b, "ctt") * 10).astype(np.int16)); P.append(campo(b, "cph").astype(np.int8)); O.append(np.round(np.clip(campo(b, "cot"), -1, 300) * 100).astype(np.int16)); print(t, "coperto", round(float((C[-1] >= 0).mean()), 3), flush=True)
np.savez_compressed("uscita/sat/serie.npz", t=np.array(T), cth=np.array(C), ctt=np.array(K), cph=np.array(P), cot=np.array(O), griglia=np.array([LON0 - M * DLON, LAT0 - M * DLAT, DLON, DLAT, M])); print(len(T), "momenti in", round(time.time() - t0), "s")
# EUMETView: quali immagini MTG ci sono, solo per confronto
try:
    s = urllib.request.urlopen(urllib.request.Request("https://view.eumetsat.int/geoserver/mtg_fd/wms?service=WMS&version=1.3.0&request=GetCapabilities", headers={"User-Agent": "aria studio nubi"}), timeout=90).read().decode("utf8", "replace"); open("uscita/sat/eumetview.xml", "w").write(s); import re
    for m in re.finditer(r"<Layer[^>]*>\s*<Name>([^<]+)</Name>\s*<Title>([^<]+)</Title>", s): print(m.group(1), "|", m.group(2))
    print(re.findall(r'<Dimension name="time"[^>]*>[^<]{0,200}', s)[:3], re.findall(r"<(?:Fees|AccessConstraints)>[^<]*", s))
except Exception as e: print("eumetview", e)
