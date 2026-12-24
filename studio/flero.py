"""Prova: che cosa c'è nei volumi del radar di Flero pubblicati da ARPA Lombardia. Pochi file, uno alla volta."""
import gzip, io, json, os, sys, time, urllib.request, re
import numpy as np, h5py
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
U = "https://radarlive.arpalombardia.it/Volumi/FLE/"; D = "uscita/flero"; os.makedirs(D, exist_ok=True)
def get(u):
    time.sleep(1); return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio (prova di fattibilita, pochi file)"}), timeout=60).read()
el = get(U).decode("utf8", "replace"); f = re.findall(r'href="(Flero\.(\d{8}T\d{6})Z_(\w+)\.h5\.gz)"', el); tempi = sorted({x[1] for x in f}); dim = {m[0]: int(m[1]) for m in re.findall(r'href="(Flero[^"]+)".*?\s(\d+)\s*$', el, re.M)}
print(len(f), "file; prima", tempi[0], "ultima", tempi[-1], "scansioni", len(tempi), "variabili", sorted({x[2] for x in f})); print("ora", time.strftime("%FT%TZ", time.gmtime()))
# le scansioni con piu' echi: i file di DBZH piu' pesanti
p = sorted(((v, k) for k, v in dim.items() if "_DBZH" in k), reverse=True)[:6]; print("DBZH piu' pesanti", p); print("tipici", {v: dim.get(f"Flero.{tempi[-1]}Z_{v}.h5.gz") for v in ("DBZH", "VRADH", "CLASS", "ZDR", "KDP", "RHOHV", "TH", "WRADH", "PHIDP")})
scelte = [p[0][1].split(".")[1].split("Z")[0], tempi[-1]] if p else [tempi[-1]]; out = {}
for T in scelte:
    fig, ax = plt.subplots(1, 3, figsize=(21, 7)); c = 0
    for v in ("DBZH", "VRADH", "CLASS"):
        b = get(U + f"Flero.{T}Z_{v}.h5.gz"); open(f"{D}/{T}_{v}.h5.gz", "wb").write(b); h = h5py.File(io.BytesIO(gzip.decompress(b)), "r"); w = {k: (x.decode() if isinstance(x, bytes) else np.asarray(x).tolist()) for k, x in h["where"].attrs.items()}
        r = []; ds = sorted((k for k in h if k.startswith("dataset")), key=lambda k: int(k[7:]))
        for k in ds:
            a = dict(h[k]["where"].attrs); q = dict(h[k]["data1"]["what"].attrs) if "what" in h[k]["data1"] else dict(h[k]["what"].attrs); ho = dict(h[k]["how"].attrs) if "how" in h[k] else {}
            r.append(dict(elev=float(a.get("elangle", -9)), bins=int(a.get("nbins", 0)), passo=float(a.get("rscale", 0)), raggi=int(a.get("nrays", 0)), NI=float(np.ravel(ho.get("NI", -1))[0]), gain=float(q["gain"]), off=float(q["offset"])))
        out[f"{T}_{v}"] = dict(dove=w, scansioni=r); print(T, v, "kB", len(b) // 1024, w, "attributi", {k: str(x)[:60] for k, x in dict(h["how"].attrs).items()} if "how" in h else ""); [print("   ", x) for x in r]
        k = ds[min(1, len(ds) - 1)]; d = h[k]["data1"]["data"][()].astype(float); q = dict(h[k]["data1"]["what"].attrs); a = dict(h[k]["where"].attrs); nd, un = float(q.get("nodata", 255)), float(q.get("undetect", 0)); z = np.where((d == nd) | (d == un), np.nan, d * float(q["gain"]) + float(q["offset"])); print("    presi", np.isfinite(z).mean().round(3), "min/max", np.nanmin(z) if np.isfinite(z).any() else None, np.nanmax(z) if np.isfinite(z).any() else None)
        az = np.deg2rad(np.arange(z.shape[0] + 1) * 360 / z.shape[0]); rr = np.arange(z.shape[1] + 1) * float(a["rscale"]) / 1000; X, Y = rr * np.sin(az)[:, None], rr * np.cos(az)[:, None]; lim = dict(DBZH=(0, 55, "turbo"), VRADH=(-25, 25, "RdBu_r"), CLASS=(0, 12, "tab20"))[v]
        m = ax[c].pcolormesh(X, Y, z, vmin=lim[0], vmax=lim[1], cmap=lim[2]); fig.colorbar(m, ax=ax[c], shrink=.7); ax[c].set_aspect("equal"); ax[c].set_title(f"Flero {T} {v} elev {float(a['elangle']):.1f}"); c += 1
        for n, la, lo in (("Verona", 45.44, 10.99), ("Brescia", 45.54, 10.22), ("Mantova", 45.16, 10.79), ("Vicenza", 45.55, 11.55), ("Riva", 45.89, 10.84), ("Milano", 45.46, 9.19)): xx, yy = (lo - w["lon"]) * 111.2 * np.cos(np.deg2rad(45.5)), (la - w["lat"]) * 111.2; ax[c - 1].plot(xx, yy, "k+"); ax[c - 1].text(xx, yy, n, fontsize=8)
    plt.tight_layout(); plt.savefig(f"{D}/{T}.png", dpi=60); plt.close()
json.dump(out, open(f"{D}/flero.json", "w"))
