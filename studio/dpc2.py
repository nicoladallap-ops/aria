"""Le quote del radar (CAPPI) prese con calma: una richiesta ogni 2 secondi, e ci si ferma dopo 3 rifiuti di fila."""
import requests, time, io, os, sys
from datetime import datetime, timezone
import numpy as np, rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
A = "https://radar-api.protezionecivile.it"; H = {"Origin": "https://nicoladallap-ops.github.io", "User-Agent": "aria-studio (github.com/nicoladallap-ops/aria)"}; S = requests.Session(); no = 0
os.makedirs("uscita/dpc", exist_ok=True)
def prendi(p, t):
    global no
    time.sleep(2); r = S.post(f"{A}/downloadProduct", json={"productType": p, "productDate": int(t.timestamp() * 1000)}, headers=H, timeout=30)
    if r.status_code != 200:
        print(p, t, r.status_code, r.headers.get("server"), r.headers.get("retry-after"), r.text[:60].replace("\n", " "), flush=True)
        if r.status_code in (403, 429, 503):
            no += 1
            if no >= 3: print("rifiuta: mi fermo"); sys.exit()
        return None
    no = 0; q = requests.get(r.json()["url"], timeout=60)
    if not q.ok: print(p, t, "file", q.status_code); return None
    with rasterio.open(io.BytesIO(q.content)) as d:
        w = from_bounds(*transform_bounds("EPSG:4326", d.crs, 10.2, 44.6, 13.3, 47.2), d.transform).round_offsets().round_lengths(); v = d.read(1, window=w); T = d.window_transform(w)
        return v, tuple(T)[:6], d.crs.to_wkt(), d.nodata, len(q.content)
r = S.get(f"{A}/findLastProductByType", params={"type": "CAPPI_2", "lang": "it"}, headers=H, timeout=30); print(r.status_code, r.text[:200], flush=True)
tempi = [datetime(2026, 12, 24, 20, tzinfo=timezone.utc)] + [datetime(2026, 12, g, h, tzinfo=timezone.utc) for g, h in ((24, 17), (20, 12), (20, 6), (20, 0), (19, 18), (19, 12), (19, 6), (18, 18), (18, 12))]
for t in tempi:
    D = {}
    for p in [f"CAPPI_{i}" for i in range(1, 11)] + ["VMI", "SRI", "ETM", "VIL"]:
        x = prendi(p, t)
        if x: D[p] = x[0]; meta = x[1:]
    if D: np.savez_compressed(f"uscita/dpc/{t:%Y%m%d%H%M}.npz", T=np.array(meta[0]), crs=meta[1], nod=str(meta[2]), **D); print(t, list(D), meta[0], meta[2:], [(k, int((np.nan_to_num(v, nan=-99) > 5).sum())) for k, v in D.items()], flush=True)
    if not D and t == tempi[0]: break
