"""Previsioni al suolo di piu' modelli (file .om di Open-Meteo su AWS), lette solo sulla nostra zona e portate sulla griglia dello sfondo.
Il lettore a blocchi e' quello della mappa della neve."""
import asyncio, os, threading, time
from concurrent.futures import Future, ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import requests

S3 = "https://openmeteo.s3.amazonaws.com"
sess = requests.Session(); sess.headers["User-Agent"] = "aria-3d (uso personale)"
tempo = lambda s: datetime.fromisoformat(s.replace("Z", "+00:00"))


class FsBlocchi:
    """Accesso ai file .om via HTTP: i tanti pezzetti chiesti dal lettore diventano poche richieste di blocchi da 32 KB."""
    def __init__(self, blocco=32 * 1024, thread=32):
        self.B, self.ex = blocco, ThreadPoolExecutor(thread); self.loc, self.lock = threading.local(), threading.Lock(); self.blocchi, self.dim, self.byte = {}, {}, 0

    def _s(self):
        if not hasattr(self.loc, "s"): self.loc.s = requests.Session(); self.loc.s.headers["User-Agent"] = sess.headers["User-Agent"]
        return self.loc.s

    def _scarica(self, path, b):
        a, z = b * self.B, b * self.B + self.B - 1
        if path in self.dim: z = min(z, self.dim[path] - 1)
        for prova in range(4):
            try:
                r = self._s().get(path, headers={"Range": f"bytes={a}-{z}"}, timeout=60); r.raise_for_status()
                with self.lock: self.byte += len(r.content)
                return r.content
            except requests.RequestException:
                if prova == 3: raise
                time.sleep(1.5 * (prova + 1))

    def _blocco(self, path, b):
        with self.lock:
            f = self.blocchi.get((path, b)); nuovo = f is None
            if nuovo: f = Future(); self.blocchi[(path, b)] = f
        if nuovo:
            try: f.set_result(self._scarica(path, b))
            except Exception as err:
                f.set_exception(err)
                with self.lock: self.blocchi.pop((path, b), None)
        return f.result()

    def _leggi(self, path, start, end):
        start = start or 0; end = self.dim[path] if end is None else end
        if end <= start: return b""
        b0 = start // self.B; dati = b"".join(self._blocco(path, b) for b in range(b0, (end - 1) // self.B + 1)); return dati[start - b0 * self.B:end - b0 * self.B]

    def _misura(self, path):
        if path not in self.dim:
            r = self._s().head(path, timeout=30); r.raise_for_status(); self.dim[path] = int(r.headers["Content-Length"])
        return self.dim[path]

    async def _cat_file(self, path, start=None, end=None, **kw): return await asyncio.get_running_loop().run_in_executor(self.ex, self._leggi, path, start, end)
    async def _size(self, path): return await asyncio.get_running_loop().run_in_executor(self.ex, self._misura, path)

    def dimentica(self, path):
        with self.lock:
            for k in [k for k in self.blocchi if k[0] == path]: del self.blocchi[k]

    def chiudi(self): self.ex.shutdown(wait=False)


async def leggi_om(fs, url, variabili, fin):
    from omfiles import OmFileReaderAsync
    radice = await OmFileReaderAsync.from_fsspec(fs, url)
    async def una(v):
        try: f = await radice.get_child_by_name(v)
        except Exception: return v, None
        return v, np.asarray(await f.read_array((slice(fin[0], fin[1]), slice(fin[2], fin[3]))), dtype=np.float32)
    try: return {v: a for v, a in await asyncio.gather(*[una(v) for v in variabili]) if a is not None}
    finally: radice.close(); fs.dimentica(url)


def griglia(m, meta, fs, G, cartella):
    """Finestra sul modello, quota del suo terreno e pesi per portarlo sulla griglia G (da sud a nord); si calcola una volta."""
    f = Path(cartella) / f"om_{m}.npz"
    if f.exists():
        d = np.load(f)
        if str(d["crs"]) == meta["crs_wkt"]: return {k: d[k] for k in ("fin", "vert", "pesi", "hs")}
    from omfiles import OmFileReaderAsync
    from omfiles.grids import OmGrid
    from scipy.spatial import Delaunay
    url = f"{S3}/data_spatial/{m}/{tempo(meta['reference_time']):%Y/%m/%d/%H%M}Z/{tempo(meta['valid_times'][0]):%Y-%m-%dT%H%M}.om"; lon = G["lon0"] + G["dlon"] * np.arange(G["nx"]); lat = G["lat0"] + G["dlat"] * np.arange(G["ny"])
    async def tutto():
        r = await OmFileReaderAsync.from_fsspec(fs, url); forma = tuple(int(x) for x in (await r.get_child_by_name("temperature_2m")).shape); r.close()
        g = OmGrid(meta["crs_wkt"], forma); la, lo = np.asarray(g.latitude), np.asarray(g.longitude)
        if la.ndim == 1: lo, la = np.meshgrid(lo, la)
        rr, cc = np.where((lo > lon[0] - .12) & (lo < lon[-1] + .12) & (la > lat[0] - .12) & (la < lat[-1] + .12)); fin = (int(rr.min()), int(rr.max()) + 1, int(cc.min()), int(cc.max()) + 1); h = await OmFileReaderAsync.from_fsspec(fs, f"{S3}/data/{m}/static/HSURF.om"); arr = h if h.is_array else await h.get_child_by_index(0)
        return la[fin[0]:fin[1], fin[2]:fin[3]], lo[fin[0]:fin[1], fin[2]:fin[3]], fin, np.asarray(await arr.read_array((slice(fin[0], fin[1]), slice(fin[2], fin[3]))), dtype=np.float32)
    la, lo, fin, hs = esegui(tutto()); c = np.cos(np.radians(45.9)); X, Y = np.meshgrid(lon * c, lat); Q = np.c_[X.ravel(), Y.ravel()]; tri = Delaunay(np.c_[lo.ravel() * c, la.ravel()]); s = tri.find_simplex(Q)
    if (s < 0).any(): raise RuntimeError("zona fuori dal modello")
    T = tri.transform[s]; b = np.einsum("nij,nj->ni", T[:, :2], Q - T[:, 2]); d = {"fin": np.array(fin), "vert": tri.simplices[s].astype(np.int32), "pesi": np.c_[b, 1 - b.sum(1)].astype(np.float32)}; d["hs"] = (np.nan_to_num(hs).ravel()[d["vert"]] * d["pesi"]).sum(1).astype(np.float32)
    Path(cartella).mkdir(parents=True, exist_ok=True); np.savez_compressed(f, crs=np.array(meta["crs_wkt"]), **d); return d


def esegui(coro):
    with ThreadPoolExecutor(1) as ex: return ex.submit(asyncio.run, coro).result()


def scarica(m, variabili, ore, G, cartella, riduci, meta=None):
    """Le ore chieste dell'ultima corsa di un modello: (corsa, {ora: campi sulla griglia G}). riduci(campi, quota del terreno del modello) decide cosa tenere."""
    fs = FsBlocchi()
    try:
        meta = meta or sess.get(f"{S3}/data_spatial/{m}/latest.json", timeout=30).json(); g = griglia(m, meta, fs, G, cartella); rif = tempo(meta["reference_time"]); valide = {tempo(v) for v in meta["valid_times"]}; var = [v for v in variabili if v in set(meta["variables"])]
        dove = Path(cartella) / "modelli" / m / f"{rif:%Y%m%d%H}"; dove.mkdir(parents=True, exist_ok=True); out, manca = {}, []
        for t in ore:
            if t not in valide: continue
            f = dove / f"{t:%Y%m%d%H}.npz"
            if f.exists():
                with np.load(f) as d: out[t] = {k: d[k].astype(np.float32) for k in d.files}
            else: manca.append(t)
        async def tutte():
            sem = asyncio.Semaphore(6)
            async def una(t):
                async with sem:
                    try: return t, await asyncio.wait_for(leggi_om(fs, f"{S3}/data_spatial/{m}/{rif:%Y/%m/%d/%H%M}Z/{t:%Y-%m-%dT%H%M}.om", var, g["fin"]), 150)
                    except Exception as e: print(f"    {m} {t:%d/%m %H}Z non letto: {type(e).__name__}"); return t, None
            return await asyncio.gather(*[una(t) for t in manca])
        for t, d in esegui(tutte()) if manca else []:
            if not d: continue
            out[t] = d = riduci({k: (v.ravel()[g["vert"]] * g["pesi"]).sum(1).astype(np.float32) for k, v in d.items()}, g["hs"]); np.savez_compressed(dove / f"{t:%Y%m%d%H}.npz", **{k: v.astype(np.float16) for k, v in d.items()})
        return rif, out
    finally: fs.chiudi()
