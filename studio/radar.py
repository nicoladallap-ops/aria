"""Tessere a valori del radar DPC (VMI e SRI) contro i pluviometri: quanto vale davvero il numero nel canale rosso."""
import sys, os, io, json, time
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from PIL import Image
sys.path.insert(0, "studio"); import nni_dati as D
UTC = timezone.utc; S = requests.Session(); S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=24)); B = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com"
D.BBOX = (10.35, 13.12, 44.79, 47.09); adesso = datetime.now(UTC).replace(minute=0, second=0, microsecond=0); Z, X, Y = 7, [67, 68], [44, 45, 46]
def tess(p, t, x, y):
    for k in range(3):
        try:
            r = S.get(f"{B}/{p}/{t:%Y/%m/%d/%H%M}/{Z}/{x}/{y}/{p.lower()}.webp", timeout=20)
            if r.status_code != 200: return None
            return np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA"))[:, :, [0, 3]]
        except requests.RequestException: time.sleep(1)
print("fin dove arrivano le immagini:", {f"-{g} giorni": tess("SRI", adesso - timedelta(days=g), 67, 45) is not None for g in (1, 2, 3, 5, 7)})
st, os_ = {}, {}
av, oa = D.stazioni_arpav(23)
for s in av: st["a" + s["codice"]] = s
for c, o in oa.items(): os_["a" + c] = {t: v for t, v in o.get("P", {}).items()}
bz = D.stazioni_altoadige()
def una(s):
    out = {}
    try: serie = D._get_bz("timeseries", {"station_code": s["codice"], "sensor_code": "N", "output_format": "JSON", "date_from": (adesso - timedelta(days=5)).astimezone(D.TZ).strftime("%Y%m%d%H%M"), "date_to": adesso.astimezone(D.TZ).strftime("%Y%m%d%H%M")})
    except Exception: return s, out
    for v in serie if isinstance(serie, list) else []:
        t, x = D._tempo_bz(v.get("DATE")), v.get("VALUE")
        if t is not None and x is not None: h = (t + timedelta(minutes=59)).replace(minute=0); out[h] = out.get(h, 0) + float(x)
    return s, out
with ThreadPoolExecutor(6) as ex:
    for s, o in ex.map(una, bz): st["b" + s["codice"]] = s; os_["b" + s["codice"]] = o
ore = {}
for c, o in os_.items():
    for t, v in o.items():
        if v is not None and v >= .4: ore[t] = ore.get(t, 0) + 1
scelte = [t for t, n in sorted(ore.items(), key=lambda q: -q[1]) if n >= 4][:30]; print("ore con pioggia:", [(f"{t:%d %H}", ore[t]) for t in scelte])
C = list(st); la = np.array([st[c]["lat"] for c in C]); lo = np.array([st[c]["lon"] for c in C]); z = np.array([st[c]["quota"] for c in C]); n = 2 ** Z; gx = (lo + 180) / 360 * n; gy = (1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2 * n
R = {p: np.full((len(scelte), 12, len(C)), np.nan, np.float32) for p in ("SRI", "VMI")}; ob = np.full((len(scelte), len(C)), np.nan, np.float32)
for i, t in enumerate(scelte):
    for k, c in enumerate(C):
        if t in os_.get(c, {}): ob[i, k] = os_[c][t]
lav = [(p, i, m, x, y) for p in R for i in range(len(scelte)) for m in range(12) for x in X for y in Y]
with ThreadPoolExecutor(20) as ex:
    for (p, i, m, x, y), a in zip(lav, ex.map(lambda q: tess(q[0], scelte[q[1]] - timedelta(minutes=60 - 5 * q[2]), q[3], q[4]), lav)):
        if a is None: continue
        f = np.where((np.floor(gx) == x) & (np.floor(gy) == y))[0]; px = ((gx[f] - x) * 256).astype(int); py = ((gy[f] - y) * 256).astype(int)
        for k, u, v in zip(f, px, py):
            w = a[max(0, v - 1):v + 2, max(0, u - 1):u + 2]; ok = w[:, :, 1] > 0
            if ok.any(): R[p][i, m, k] = w[:, :, 0][ok].mean() if p == "SRI" else (np.where(w[:, :, 0][ok] > 0, 10 ** ((w[:, :, 0][ok] / 2 - 32) / 10), 0)).mean()
np.savez_compressed("uscita/radar.npz", ore=np.array([f"{t:%Y%m%d%H}" for t in scelte]), cod=np.array(C), lat=la, lon=lo, quota=z, oss=ob, **R)
s = np.nansum(R["SRI"], 1) / 12; f = np.isfinite(ob) & np.isfinite(R["SRI"]).sum(1).__ge__(8); print("coppie", f.sum())
for a, b in ((.05, 1), (1, 2), (2, 4), (4, 7), (7, 12), (12, 20), (20, 35), (35, 80)):
    k = f & (s >= a) & (s < b); print(f"SRI medio {a}-{b}: n {k.sum()} pluviometri media {np.nanmean(ob[k]) if k.any() else float('nan'):.2f} mm, codice medio {s[k].mean() if k.any() else float('nan'):.2f}")
