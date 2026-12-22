"""Previsioni passate dei modelli contro le stazioni: per ogni ora di partenza la corsa che era disponibile allora, a 0-24 ore."""
import sys, os, json, time, asyncio, csv, traceback
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
sys.path.insert(0, "studio"); sys.path.insert(0, "preparazione")
import nni_dati as D
from scipy.spatial import cKDTree
UTC = timezone.utc; S3 = D.S3; BB = (10.30, 13.15, 44.70, 47.15); D.BBOX = BB; os.makedirs("uscita", exist_ok=True); T0 = time.time()
adesso = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
PART = [t for t in (adesso - timedelta(hours=k) for k in range(24, 24 * 7 + 1)) if t.hour % 6 == 0][:24]; ANT = [0, 1, 2, 3, 6, 9, 12, 15, 18, 21, 24]
COMP = ["temperature_2m", "relative_humidity_2m", "precipitation", "cloud_cover", "cloud_cover_low", "wind_u_component_10m", "wind_v_component_10m", "wind_speed_10m", "wind_direction_10m"]
# nome, ogni quante ore, dopo quante ore e' pronta, ultima scadenza
MOD = {"meteoswiss_icon_ch1": (3, 3, 33), "italia_meteo_arpae_icon_2i": (12, 8, 72), "meteofrance_arome_france0025": (3, 6, 51), "geosphere_claef_austria": (3, 6, 60), "meteofrance_arome_france_hd": (3, 6, 51), "knmi_harmonie_arome_europe": (1, 4, 60), "dmi_harmonie_arome_europe": (3, 4, 60), "meteoswiss_icon_ch2": (6, 4, 120), "dwd_icon_d2_native": (3, 2, 48), "dwd_icon_d2_ruc_native": (1, 1, 27), "ecmwf_ifs": (6, 8, 144)}
# ---- stazioni e osservazioni
ST, OB = [], {}
def metti(k, v, t, x): OB.setdefault((k, t), {})[v] = x
for r in csv.DictReader(open("studio/oss/anagrafica_meteo4.csv"), delimiter=";"): ST.append(("m" + r["codice"], r["nome"], float(r["lat"]), float(r["lon"]), float(r["quota"])))
for f in sorted(os.listdir("studio/oss")):
    if f.startswith("meteo4_20"):
        for r in csv.DictReader(open("studio/oss/" + f), delimiter=";"):
            t = datetime.strptime(r["tempo_utc"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=UTC); t = (t + timedelta(minutes=30)).replace(minute=0) if abs((t + timedelta(minutes=30)).replace(minute=0) - t) <= timedelta(minutes=20) else None
            if t:
                for v in ("T", "UR", "P"):
                    if r.get(v): metti("m" + r["codice"], v, t, float(r[v]))
bz = D.stazioni_altoadige(); print("Alto Adige", len(bz), flush=True)
def una_bz(s):
    out = {}
    for sens, var in (("LT", "T"), ("LF", "UR"), ("N", "P"), ("WG", "W"), ("WR", "WD")):
        try: serie = D._get_bz("timeseries", {"station_code": s["codice"], "sensor_code": sens, "output_format": "JSON", "date_from": (PART[-1] - timedelta(hours=2)).astimezone(D.TZ).strftime("%Y%m%d%H%M"), "date_to": adesso.astimezone(D.TZ).strftime("%Y%m%d%H%M")})
        except Exception: continue
        for v in serie if isinstance(serie, list) else []:
            t, x = D._tempo_bz(v.get("DATE")), v.get("VALUE")
            if t is None or x is None: continue
            if var == "P": h = (t + timedelta(minutes=59)).replace(minute=0); out[(var, h)] = out.get((var, h), 0) + float(x)
            elif t.minute == 0: out[(var, t)] = float(x)
    return s, out
with ThreadPoolExecutor(6) as ex:
    for s, o in ex.map(una_bz, bz):
        ST.append(("b" + s["codice"], s["nome"], s["lat"], s["lon"], s["quota"])); [metti("b" + s["codice"], v, t, x) for (v, t), x in o.items()]
try:
    av, oa = D.stazioni_arpav(23)
    for s in av: ST.append(("a" + s["codice"], s["nome"], s["lat"], s["lon"], s["quota"]))
    for c, o in oa.items():
        for v, ser in o.items():
            for t, x in ser.items(): metti("a" + c, v, t, x)
except Exception as e: print("arpav", e)
print("stazioni", len(ST), "osservazioni", len(OB), round(time.time() - T0), "s", flush=True)
la = np.array([s[2] for s in ST]); lo = np.array([s[3] for s in ST]); ix = {s[0]: i for i, s in enumerate(ST)}
ORE = sorted({t + timedelta(hours=a) for t in PART for a in ANT if t + timedelta(hours=a) <= adesso}); jo = {t: i for i, t in enumerate(ORE)}
O = {v: np.full((len(ORE), len(ST)), np.nan, np.float32) for v in ("T", "UR", "P", "W", "WD")}
for (k, t), d in OB.items():
    if t in jo and k in ix:
        for v, x in d.items(): O[v][jo[t], ix[k]] = x
np.savez_compressed("uscita/ripasso_oss.npz", ore=np.array([t.strftime("%Y%m%d%H") for t in ORE]), part=np.array([t.strftime("%Y%m%d%H") for t in PART]), ant=np.array(ANT), cod=np.array([s[0] for s in ST]), nome=np.array([s[1] for s in ST]), lat=la, lon=lo, quota=np.array([s[4] for s in ST]), **O)
ses = requests.Session()
def c_e(u): 
    for _ in range(3):
        try: return ses.head(u, timeout=20).status_code == 200
        except requests.RequestException: time.sleep(1)
    return False
nome_om = lambda m, c, t: f"{S3}/data_spatial/{m}/{c:%Y/%m/%d/%H%M}Z/{t:%Y-%m-%dT%H%M}.om"
def fai(m):
    ogni, att, fine = MOD[m]; t1 = time.time(); fs = D.FsBlocchi(thread=24); meta = ses.get(f"{S3}/data_spatial/{m}/latest.json", timeout=30).json()
    nativo = m.endswith("_native"); var = [v for v in COMP if v in set(meta["variables"])]
    if nativo:
        import scarica_sfondo as SF
        dm = "icon-d2-ruc" if "ruc" in m else "icon-d2"; cc = SF.corse(dm, "CLAT") if False else SF.corse(dm); la_, lo_ = (SF.grib(SF.prendi(SF.url(dm, p, cc[-2], 0))) for p in ("CLAT", "CLON"))
        if np.nanmax(np.abs(la_)) < 1.6: la_, lo_ = np.degrees(la_), np.degrees(lo_)
        try: hs = SF.grib(SF.prendi(SF.url(dm, "HSURF", cc[-2], 0)))
        except Exception: hs = SF.grib(SF.prendi(SF.url(dm, "HHL", cc[-2], 0, 66)))
        celle = None
    else:
        g, fin = D.griglia_om({"om": m, "nome": m}, meta, fs); la_, lo_, hs = g["lat"].ravel(), g["lon"].ravel(), g["hsurf"].ravel()
    c = np.cos(np.radians(46)); tr = cKDTree(np.c_[lo_ * c, la_]); d, k = tr.query(np.c_[lo * c, la], 4); w = 1 / np.maximum(d, 1e-4) ** 2; w[d > .08] = 0; ok = w.sum(1) > 0; w /= np.maximum(w.sum(1, keepdims=True), 1e-9); st = lambda a: np.where(ok, (np.asarray(a).ravel()[k] * w).sum(1), np.nan).astype(np.float32)
    R = {v: np.full((len(PART), len(ANT), len(ST)), np.nan, np.float32) for v in var}; eta = np.full(len(PART), np.nan); lav = []
    for i, t0 in enumerate(PART):
        r = t0 - timedelta(hours=att); r -= timedelta(hours=r.hour % ogni); trov = None
        for _ in range(3):
            if c_e(nome_om(m, r, t0 + timedelta(hours=6))): trov = r; break
            r -= timedelta(hours=ogni)
        if trov is None: continue
        eta[i] = (t0 - trov).total_seconds() / 3600; lav += [(i, j, trov, t0 + timedelta(hours=a)) for j, a in enumerate(ANT) if t0 + timedelta(hours=a) <= trov + timedelta(hours=fine) and t0 + timedelta(hours=a) <= adesso]
    async def leggi(u):
        if not nativo: return await D._leggi_om(fs, u, var, fin)
        from omfiles import OmFileReaderAsync
        rad = await OmFileReaderAsync.from_fsspec(fs, u); out = {}
        for v in var:
            try: f = await rad.get_child_by_name(v); out[v] = np.asarray(await f.read_array(tuple(slice(0, n) for n in f.shape)), dtype=np.float32)
            except Exception as e: out.setdefault("_", str(e))
        rad.close(); fs.dimentica(u); return out
    async def tutte():
        sem = asyncio.Semaphore(8)
        async def una(i, j, c_, t):
            async with sem:
                try:
                    x = await asyncio.wait_for(leggi(nome_om(m, c_, t)), 120)
                    for v, a in x.items():
                        if v in R: R[v][i, j] = st(a)
                except Exception as e: err.append(f"{type(e).__name__}: {e}"[:160])
        await asyncio.gather(*[una(*l) for l in lav])
    err = []; D._esegui(tutte()); fs.chiudi()
    np.savez_compressed(f"uscita/ripasso_{m}.npz", eta=eta, hs=st(hs), **R); print(f"{m}: {len(lav)} ore, partenze {np.isfinite(eta).sum()}, eta media {np.nanmean(eta) if np.isfinite(eta).any() else float('nan'):.1f} h, celle {la_.size}, errori {len(err)} {err[:2]}, {fs.byte / 1e6:.0f} MB, {time.time() - t1:.0f} s", flush=True)
for m in MOD:
    try: fai(m)
    except Exception as e: print(m, "non riuscito:", type(e).__name__, str(e)[:300], flush=True); traceback.print_exc()
print("totale", round(time.time() - T0), "s")
