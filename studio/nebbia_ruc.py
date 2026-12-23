"""La nebbia prevista da ICON-D2-RUC (codice del tempo, acqua di nube al primo livello) agli aeroporti, ora per ora: serve a confrontarla con le visibilita' misurate."""
import sys, json, datetime as D, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
sys.path.insert(0, "preparazione")
from scarica_sfondo import prendi, corse, url, grib
M = "icon-d2-ruc"; T0 = time.time()
A = {"LIPX": (45.3957, 10.8885), "LIPO": (45.4289, 10.3306), "LIPL": (45.4322, 10.2677), "LIPS": (45.6849, 12.0829), "LIPH": (45.6484, 12.1944), "LIPZ": (45.5053, 12.3519), "LIPA": (46.0319, 12.5965), "LIPB": (46.4602, 11.3264), "LIPI": (45.9787, 13.0493), "LIPU": (45.3958, 11.8479), "LIPE": (44.5308, 11.2969), "LIPQ": (45.8275, 13.4722), "LIVP": (46.1458, 11.0394)}
C = corse(M, "WW"); print("corse", len(C), C[:2], C[-2:], flush=True)
la, lo = (grib(prendi(url(M, p, C[-1], 0))) for p in ("CLAT", "CLON"))
if np.nanmax(np.abs(la)) < 1.6: la, lo = np.degrees(la), np.degrees(lo)
V = {k: np.where(np.hypot((la - a) * 111.2, (lo - o) * 77.8) < 5)[0] for k, (a, o) in A.items()}; print({k: len(v) for k, v in V.items()})
def campo(p, c, s, l=None):
    try: return grib(prendi(url(M, p, c, s, l)))
    except Exception as e: return None
def uno(q):
    c, s = q; r = {}; F = {"WW": campo("WW", c, s), "QC": campo("QC", c, s, 65), "QC63": campo("QC", c, s, 63), "RH": campo("RELHUM_2M", c, s), "CLCL": campo("CLCL", c, s), "CEIL": campo("CEILING", c, s), "U": campo("U_10M", c, s), "V": campo("V_10M", c, s)}
    for k, v in V.items():
        d = {}
        if F["WW"] is not None: w = F["WW"][v]; d["fg"] = float(np.isin(np.round(w), (45, 48)).mean()); d["ww"] = [int(x) for x in np.unique(np.round(w[np.isfinite(w)]))][:8]
        for n in ("QC", "QC63"):
            if F[n] is not None: d[n] = float(np.nanmean(F[n][v]) * 1000); d[n + "f"] = float((F[n][v] * 1000 > .01).mean())
        for n in ("RH", "CLCL", "CEIL"):
            if F[n] is not None: d[n] = float(np.nanmean(F[n][v]))
        if F["U"] is not None and F["V"] is not None: d["W"] = float(np.nanmean(np.hypot(F["U"][v], F["V"][v])) * 3.6)
        r[k] = d
    t = D.datetime.strptime(c, "%Y-%m-%dT%H") + D.timedelta(hours=s); return dict(corsa=c, passo=s, t=t.strftime("%Y-%m-%dT%H:00Z"), a=r)
Q = [(c, s) for c in C[-44:] for s in (1, 6)]
with ThreadPoolExecutor(6) as ex: R = [x for x in ex.map(uno, Q)]
Path("uscita/nuovi").mkdir(parents=True, exist_ok=True); json.dump(R, open("uscita/nuovi/nebbia_ruc.json", "w")); print("fatto", len(R), f"{time.time() - T0:.0f} s"); print(json.dumps(R[-2])[:1500])
