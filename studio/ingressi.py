"""Terreno e copertura del suolo a 2 secondi (circa 62 x 43 m) su tutto il territorio, da GLO-30 e WorldCover."""
import gzip, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
OUT = Path("uscita"); OUT.mkdir(exist_ok=True)
LATN, LONO, P, NY, NX = 47.16, 10.30, 1 / 1800, 4392, 5148; T = from_origin(LONO, LATN, P, P)
def comprimi(a, nome):
    a = a.astype(np.int32); p = np.zeros_like(a); p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]
    r = a - p; z = np.where(r >= 0, 2 * r, -2 * r - 1).astype(np.uint16); b = gzip.compress((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes(), 9, mtime=0); (OUT / nome).write_bytes(b); print(nome, len(b) // 1024, "kB")
t0 = time.time(); z = np.zeros((NY, NX), np.float32); n = np.zeros((NY, NX), np.float32)
for la in range(44, 48):
    for lo in range(10, 14):
        s = f"Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM"; u = f"https://copernicus-dem-30m.s3.amazonaws.com/{s}/{s}.tif"
        try:
            with rasterio.open(u) as d:
                a = np.full((NY, NX), np.nan, np.float32); reproject(d.read(1).astype(np.float32), a, src_transform=d.transform, src_crs=d.crs, dst_transform=T, dst_crs="EPSG:4326", resampling=Resampling.average, src_nodata=None, dst_nodata=np.nan)
            m = np.isfinite(a); z[m] += a[m]; n[m] += 1
        except Exception as e: print("manca", s, type(e).__name__, e)
z = np.where(n > 0, z / np.maximum(n, 1), 0); print("DEM", z.min(), z.max(), (n == 0).mean(), f"{time.time() - t0:.0f} s"); comprimi(np.round((z + 20) * 10), "dem_2s.bin")
# WorldCover: frazione di bosco (10), arbusti (20), prato (30), campi (40), costruito (50), nudo/neve (60, 70), acqua (80), zone umide (90, 95)
C = {"bosco": (10,), "arbusti": (20,), "prato": (30, 90, 95, 100), "campi": (40,), "costruito": (50,), "nudo": (60, 70), "acqua": (80,)}; F = {k: np.zeros((NY, NX), np.float32) for k in C}
for tile in ("N45E009", "N45E012", "N42E009", "N42E012"):
    u = f"https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif"
    with rasterio.open(u) as d:
        w0, s0, e0, n0 = d.bounds; w, e, s, nn = max(w0, LONO), min(e0, LONO + NX * P), max(s0, LATN - NY * P), min(n0, LATN)
        if w >= e or s >= nn: continue
        win = d.window(w, s, e, nn).round_offsets().round_lengths(); a = d.read(1, window=win); tr = d.window_transform(win); print(tile, a.shape)
    for k, cl in C.items():
        b = np.zeros((NY, NX), np.float32); reproject(np.isin(a, cl).astype(np.float32), b, src_transform=tr, src_crs="EPSG:4326", dst_transform=T, dst_crs="EPSG:4326", resampling=Resampling.average); F[k] += b
for k, v in F.items(): comprimi(np.round(np.clip(v, 0, 1) * 20), f"wc_{k}.bin")
print(f"fatto in {time.time() - t0:.0f} s")
