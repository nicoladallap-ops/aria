"""Accumuli della Protezione Civile su 1, 3, 6, 12 e 24 ore (tessere pubbliche) contro i pluviometri dell'Alto Adige e del Veneto, piogge del 18-21 dicembre 2026."""
import io, json, sys, time
from datetime import datetime, timedelta, timezone
import numpy as np, requests
from PIL import Image
sys.path.insert(0, "studio"); import nni_dati as D
UTC = timezone.utc; S = requests.Session(); C = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com"; X, Y = [67, 68], [44, 45, 46]; n = 128; D.BBOX = (10.35, 13.12, 44.79, 47.09)
def imm(p, t):
    M = np.zeros((768, 512), int)
    for a, x in enumerate(X):
        for b, y in enumerate(Y):
            r = S.get(f"{C}/{p}/{t:%Y/%m/%d/%H%M}/7/{x}/{y}/{p.lower()}.webp", timeout=20)
            if r.status_code != 200: return None
            q = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")); M[b * 256:b * 256 + 256, a * 256:a * 256 + 256] = np.where(q[:, :, 3] > 0, q[:, :, 0].astype(int), -1)
    return M
bz = D.stazioni_altoadige(); t0, t1 = datetime(2026, 12, 17, 6, tzinfo=UTC), datetime(2026, 12, 21, 7, tzinfo=UTC); st = []; P = []
H = [t0 + timedelta(hours=k) for k in range(int((t1 - t0).total_seconds() // 3600) + 1)]; j = {t: i for i, t in enumerate(H)}
for s in bz:
    try: r = D._get_bz("timeseries", {"station_code": s["codice"], "sensor_code": "N", "output_format": "JSON", "date_from": (t0).astimezone(D.TZ).strftime("%Y%m%d%H%M"), "date_to": t1.astimezone(D.TZ).strftime("%Y%m%d%H%M")})
    except Exception: continue
    v = np.zeros(len(H)); c = np.zeros(len(H))
    for x in r if isinstance(r, list) else []:
        t, y = D._tempo_bz(x.get("DATE")), x.get("VALUE")
        if t is None or y is None: continue
        h = (t + timedelta(minutes=59)).replace(minute=0)
        if h in j: v[j[h]] += float(y); c[j[h]] += 1
    if c.sum() > 50: st.append(s); P.append(np.where(c > 0, v, np.nan))
P = np.array(P); la = np.array([s["lat"] for s in st]); lo = np.array([s["lon"] for s in st]); z = np.array([s["quota"] for s in st]); gx = ((lo + 180) / 360 * n - X[0]) * 256; gy = ((1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2 * n - Y[0]) * 256; print("pluviometri", len(st))
for p, h in (("SRT1", 1), ("CUM3", 3), ("CUM6", 6), ("CUM12", 12), ("CUM24", 24)):
    A, B, Z = [], [], []
    for t in [datetime(2026, 12, 18, 12, tzinfo=UTC) + timedelta(hours=6 * k) for k in range(11)]:
        M = imm(p, t)
        if M is None: print(p, t, "manca"); continue
        i = j[t]; oss = P[:, i - h + 1:i + 1].sum(1); val = np.array([np.median(M[int(b) - 1:int(b) + 2, int(a) - 1:int(a) + 2]) for a, b in zip(gx, gy)]); ok = np.isfinite(oss) & (val >= 0); A += list(val[ok]); B += list(oss[ok]); Z += list(z[ok])
    A, B, Z = map(np.array, (A, B, Z)); w = (B > .5) | (A > 1); print(p, "n", len(A), "somiglianza", np.corrcoef(A[w], B[w])[0, 1].round(2), "mm per unità (somme)", (B[w].sum() / max(1, A[w].sum())).round(3))
    for a, b in ((1, 5), (5, 10), (10, 20), (20, 40), (40, 80), (80, 255)):
        q = (A >= a) & (A < b)
        if q.sum() > 4: print("   valore", a, b, "n", q.sum(), "mm mediani", np.median(B[q]).round(1), "rapporto", (np.median(B[q]) / np.median(A[q])).round(2))
    k = B[w].sum() / A[w].sum(); e = A * k; r = B > max(1, h * .2); print("   entro il doppio del vero", round(100 * np.mean((e[r] > B[r] / 2) & (e[r] < B[r] * 2))), "% su", r.sum(), "| sotto 1300 m", round(100 * np.mean((e[r & (Z < 1300)] > B[r & (Z < 1300)] / 2) & (e[r & (Z < 1300)] < B[r & (Z < 1300)] * 2))), flush=True)
