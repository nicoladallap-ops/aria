"""Immagini SRI di due perturbazioni sulla griglia della pagina, per provare lo spostamento degli echi."""
import io, time
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from PIL import Image
S = requests.Session(); S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=24)); B = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com/SRI"; Z, X, Y = 7, [67, 68], [44, 45, 46]; UTC = timezone.utc
G = dict(lon0=10.34, latN=47.12, dlon=.01, dlat=.0075, nx=281, ny=318); n = 2 ** Z; lat = G["latN"] - np.arange(G["ny"]) * G["dlat"]; lon = G["lon0"] + np.arange(G["nx"]) * G["dlon"]; gy = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n; gx = (lon + 180) / 360 * n
J = ((gy - Y[0]) * 256).astype(int).clip(0, 767); I = ((gx - X[0]) * 256).astype(int).clip(0, 511)
def imm(t):
    M = np.zeros((768, 512), np.uint8); ok = 0
    for a, x in enumerate(X):
        for b, y in enumerate(Y):
            for k in range(3):
                try:
                    r = S.get(f"{B}/{t:%Y/%m/%d/%H%M}/{Z}/{x}/{y}/sri.webp", timeout=20)
                    if r.status_code == 200: p = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")); M[b * 256:b * 256 + 256, a * 256:a * 256 + 256] = np.where(p[:, :, 3] > 0, p[:, :, 0], 0); ok += 1
                    break
                except requests.RequestException: time.sleep(1)
    return M[np.ix_(J, I)] if ok == 6 else None
T = [datetime(2026, 12, 18, 6, tzinfo=UTC) + timedelta(minutes=10 * k) for k in range(78)] + [datetime(2026, 12, 19, 18, tzinfo=UTC) + timedelta(minutes=10 * k) for k in range(145)]
with ThreadPoolExecutor(16) as ex: R = list(ex.map(imm, T))
buoni = [i for i, r in enumerate(R) if r is not None]; A = np.array([R[i] for i in buoni]); np.savez_compressed("uscita/radar_serie.npz", t=np.array([T[i].timestamp() for i in buoni]), a=A); print(len(buoni), "di", len(T), A.shape, "con eco", (A > 1).mean((1, 2)).round(3)[::12])
