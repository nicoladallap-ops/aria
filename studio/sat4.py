"""Immagini MTG (KNMI, MTG-CPP, CC BY 4.0) attorno all'ora dei radiosondaggi di una settimana, per misurare la quota delle nubi ricavata da temperatura e moto. Una richiesta alla volta, con pausa."""
import urllib.request, urllib.parse, time, os, sys, io, datetime as dt, numpy as np, h5py
B = "https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?"
DLON, DLAT, W, H, X0, Y0 = .026, .018, 404, 361, 6.0, 43.0; BB = (X0, Y0, X0 + W * DLON, Y0 + H * DLAT)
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
import re
T, C, K, KT = [], [], [], []; t0 = time.time()
for g in range(17, 24):
    for h in (0, 12):
        z = dt.datetime(2026, 12, g, h)
        for d in (70, 60, 50, 40, 30, 20):
            t = z - dt.timedelta(minutes=d); a = prendi("height_at_cloud_top", t)
            if a is None: continue
            T.append(int(t.replace(tzinfo=dt.timezone.utc).timestamp())); C.append(np.round(campo(a, "cth")).astype(np.int16))
            if d in (40, 20):
                b = prendi("high_ice_water_content", t)
                if b is not None: KT.append(T[-1]); K.append(np.round(campo(b, "ctt") * 10).astype(np.int16))
        print(z, len(T), len(KT), round(time.time() - t0), "s", flush=True)
np.savez_compressed("uscita/sat/palloni.npz", t=np.array(T), cth=np.array(C), tk=np.array(KT), ctt=np.array(K), griglia=np.array([X0 + DLON / 2, Y0 + DLAT / 2, DLON, DLAT]))
os.makedirs("uscita/palloni", exist_ok=True); n = 0
for st in ("10868", "16064", "16045", "16144", "16113", "06610", "10739", "11035", "14240", "11120"):
    persi = 0
    for g in range(17, 24):
        for h in (0, 12):
            if persi >= 3 and n == 0 or persi >= 5: continue
            q = "2026-12-%02d %02d:00:00" % (g, h); u = "https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=q, id=st, src="UNKNOWN", type="TEXT:LIST"))
            try:
                r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio (uso personale)"}), timeout=60).read().decode("utf-8", "replace"); b = re.findall(r"<PRE>(.*?)</PRE>", r, re.S | re.I)
                if b and len(b[0]) > 600:
                    ult = -1e9; o = []
                    for l in b[0].splitlines():
                        try: v = [float(x) for x in l.split()]
                        except ValueError: continue
                        if len(v) >= 8 and v[1] - ult >= 15 and v[1] < 16000: o.append(" ".join(l.split()[:8])); ult = v[1]
                    open("uscita/palloni/%s_%02d%02d.txt" % (st, g, h), "w").write("\n".join(o)); n += 1
                else: persi += 1
            except Exception as e: persi += 1; print("errore", st, q, type(e).__name__, str(e)[:60], flush=True)
            time.sleep(1.5)
    print(st, "fatto,", n, "in tutto", flush=True)
print("fine", round(time.time() - t0), "s")
