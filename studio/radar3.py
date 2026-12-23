"""Radar ogni 5 minuti e pluviometri ogni 10, 18-20 dicembre 2026: quanto valgono gli accumuli brevi (15, 30, 45, 60 minuti)."""
import io, json, sys, time
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from PIL import Image
sys.path.insert(0, "studio"); import nni_dati as D
UTC = timezone.utc; S = requests.Session(); S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=12)); B = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com/SRI"; Z, X, Y = 7, [67, 68], [44, 45, 46]
G = dict(lon0=10.34, latN=47.12, dlon=.01, dlat=.0075, nx=281, ny=318); n = 2 ** Z; lat = G["latN"] - np.arange(G["ny"]) * G["dlat"]; lon = G["lon0"] + np.arange(G["nx"]) * G["dlon"]; gy = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n; gx = (lon + 180) / 360 * n
J = ((gy - Y[0]) * 256).astype(int).clip(0, 767); I = ((gx - X[0]) * 256).astype(int).clip(0, 511)
def imm(t):
    M = np.zeros((768, 512), np.uint8); ok = 0
    for a, x in enumerate(X):
        for b, y in enumerate(Y):
            for k in range(3):
                try:
                    r = S.get(f"{B}/{t:%Y/%m/%d/%H%M}/{Z}/{x}/{y}/sri.webp", timeout=20)
                    if r.status_code == 200: p = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")); M[b * 256:b * 256 + 256, a * 256:a * 256 + 256] = np.where(p[:, :, 3] > 0, np.minimum(p[:, :, 0], 254), 255); ok += 1
                    break
                except requests.RequestException: time.sleep(1)
    return M[np.ix_(J, I)] if ok == 6 else None
F = [(datetime(2026, 12, 18, 5, tzinfo=UTC), datetime(2026, 12, 18, 20, tzinfo=UTC)), (datetime(2026, 12, 19, 17, tzinfo=UTC), datetime(2026, 12, 20, 19, tzinfo=UTC))]
T = [a + timedelta(minutes=5 * k) for a, b in F for k in range(int((b - a).total_seconds() / 300) + 1)]
with ThreadPoolExecutor(8) as ex: R = list(ex.map(imm, T))
buoni = [i for i, r in enumerate(R) if r is not None]; A = np.array([R[i] for i in buoni]); np.savez_compressed("uscita/radar5/serie.npz", t=np.array([T[i].timestamp() for i in buoni]), a=A); print("immagini", len(buoni), "di", len(T), "fuori copertura", (A == 255).mean().round(3))
st = D.stazioni_altoadige(); print("stazioni", len(st))
def una(s):
    o = []
    try: v = D._get_bz("timeseries", {"station_code": s["codice"], "sensor_code": "N", "output_format": "JSON", "date_from": F[0][0].astimezone(D.TZ).strftime("%Y%m%d%H%M"), "date_to": F[1][1].astimezone(D.TZ).strftime("%Y%m%d%H%M")})
    except Exception as e: return s, str(e)[:80]
    for q in v if isinstance(v, list) else []:
        t, x = D._tempo_bz(q.get("DATE")), q.get("VALUE")
        if t is not None and x is not None: o.append([int(t.timestamp()), float(x)])
    return s, o
with ThreadPoolExecutor(4) as ex: P = list(ex.map(una, st))
json.dump([dict(cod=s["codice"], nome=s["nome"], lat=s["lat"], lon=s["lon"], z=s["quota"], p=o) for s, o in P if isinstance(o, list) and o], open("uscita/radar5/pluvio.json", "w")); g = [o for _, o in P if isinstance(o, list) and o]; print("pluviometri", len(g), "passo", np.bincount([(b[0] - a[0]) // 60 for o in g[:5] for a, b in zip(o, o[1:]) if 0 < b[0] - a[0] < 7200]).argmax(), "min; totale medio", np.mean([sum(x[1] for x in o) for o in g]).round(1), "mm")
