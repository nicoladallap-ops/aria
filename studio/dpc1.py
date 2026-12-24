"""Quali prodotti della Protezione Civile esistono davvero, quanto pesano, quanto indietro vanno. Poche richieste, una alla volta."""
import requests, time, json, io, os
from datetime import datetime, timezone, timedelta
import numpy as np, rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
A = "https://radar-api.protezionecivile.it"; H = {"Origin": "https://nicoladallap-ops.github.io", "Content-Type": "application/json"}; C = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com"
os.makedirs("uscita/dpc", exist_ok=True); S = requests.Session()
def ultimo(p):
    r = S.get(f"{A}/findLastProductByType", params={"type": p}, headers=H, timeout=30); return (r.status_code, r.json() if r.ok else r.text[:200])
def scarica(p, t):
    r = S.post(f"{A}/downloadProduct", json={"productType": p, "productDate": int(t)}, headers=H, timeout=30)
    if not r.ok: return r.status_code, r.text[:150], None
    j = r.json(); q = S.get(j["url"], timeout=60); return q.status_code, j.get("key"), q.content
esito = {}
for p in ["VMI", "SRI", "SRT1", "IR_108", "TEMP", "VIL", "ETM", "POH", "HRD", "HRW", "HRT", "LTG", "AMV", "WIND", "SITES"] + [f"CAPPI_{i}" for i in range(1, 11)]:
    try:
        s, u = ultimo(p); t = u["lastProducts"][0]["time"] if s == 200 and u.get("lastProducts") else None; riga = [s, u if t is None else u["lastProducts"][0]]
        if t:
            riga.append(f"età {(time.time() - t / 1000) / 60:.0f} min")
            if p not in ("SITES", "HRD", "LTG", "AMV", "WIND"):
                s, k, b = scarica(p, t)
                if b and s == 200:
                    with rasterio.open(io.BytesIO(b)) as d:
                        bb = transform_bounds("EPSG:4326", d.crs, 10.3, 44.7, 13.2, 47.15); w = from_bounds(*bb, d.transform); v = d.read(1, window=w, boundless=False); riga += [k, len(b), str(d.crs)[:60], d.shape, d.res, str(d.dtypes), d.nodata]; x = v[np.isfinite(v)]; riga.append([float(q) for q in np.percentile(x, [0, 5, 50, 95, 100])] if x.size else None); riga.append(int((x > 0).sum()))
                else: riga += [s, k]
            tt = datetime.fromtimestamp(t / 1000, timezone.utc)
            for nome in {p.lower(), p.lower().replace("_", "")}:
                u = f"{C}/{p}/{tt:%Y/%m/%d/%H%M}/7/67/45/{nome}.webp"; r = S.get(u, headers={"Origin": H["Origin"]}, timeout=20); riga.append(f"webp {nome} {r.status_code} {len(r.content)} cors={r.headers.get('access-control-allow-origin')}")
    except Exception as e: riga = [repr(e)[:300]]
    print(p, json.dumps(riga, default=str), flush=True); time.sleep(.5)
# quanto indietro
ora = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
for g in (1, 2, 4, 5, 6, 7, 10, 30, 150):
    for p in ("CAPPI_2", "POH"):
        try: s, k, b = scarica(p, (ora - timedelta(days=g)).timestamp() * 1000); print("indietro", g, "giorni", p, s, k, len(b or b""), flush=True)
        except Exception as e: print("indietro", g, p, repr(e)[:200])
    time.sleep(.5)
