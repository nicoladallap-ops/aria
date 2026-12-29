"""Nubi d'onda del 29 dicembre 2026. La stessa ora di ICON-RUC vista da corse vecchie e nuove, livelli alti a piena risoluzione; immagini del satellite (infrarosso, vapore); palloni sonda; la cartella dati del sito com'e' adesso.
Serve a capire se le nubi viste dal satellite dicono qualcosa di utile su vento, moto verticale, temperatura e umidita' in quota: si corregge una corsa vecchia con le nubi e si guarda se si avvicina alla corsa piu' nuova."""
import io, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
O = Path("uscita/onda"); O.mkdir(parents=True, exist_ok=True); os.environ["ARIA_CACHE"] = str(O / "cache"); sys.path.insert(0, "preparazione")
import scarica_sfondo as S, satellite as sat
UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}; adesso = datetime.now(timezone.utc)
def g(u, prove=3, t=60):
    for k in range(prove):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e: err = e; time.sleep(2)
    print("no", u[:140], err); return None

# ---- modello
M = "icon-d2-ruc"; S.USCITA = O / "sfondo"; cart = O / "cache"; corse = S.corse(M); print("corse", corse[0], corse[-1], len(corse), flush=True)
gr = S.Griglia(M, corse[-2], cart); liv, z = S.quote_livelli(M, corse[-2], gr, cart); alti = [k for k in range(len(liv)) if 2300 < np.median(z[k]) < 13600]; fetta = {j: n for j, n in S.fette(liv, z).items() if n in alti}
print("livelli", [(liv[k], int(np.median(z[k]))) for k in alti], "fette", len(fetta), flush=True)
np.savez_compressed(O / "quote.npz", z=z[alti].astype("float32"), hs=gr.suolo.astype("float32"), liv=np.array([liv[k] for k in alti]))
SCALA = {"T": 100, "QV": 2000, "U": 50, "V": 50, "W": 1000}
def una(corsa, passo, f):
    lav = [(p, k, liv[k]) for p in SCALA for k in alti] + [("CLC", j, j) for j in fetta]
    def fai(l):
        try: return l, gr.porta(S.grib(S.prendi(S.url(M, l[0], corsa, passo, l[2]))))
        except FileNotFoundError: return l, None
    with ThreadPoolExecutor(12) as ex: r = dict(ex.map(fai, lav))
    out, nubi = {}, {}
    for (p, k, lv), v in r.items():
        if v is None: continue
        if p == "CLC": n = fetta[lv]; nubi[n] = np.maximum(nubi[n], v) if n in nubi else v
    for p, s in SCALA.items():
        c = [r[(p, k, liv[k])] for k in alti]
        if any(x is None for x in c): raise FileNotFoundError(p)
        c = np.array(c); c = c - 273.15 if p == "T" else 1000 * c if p == "QV" else c; q = np.clip(np.round(c * s), -32000, 32000).astype("int16"); out[p] = np.diff(q, axis=-1, prepend=np.int16(0))
    out["CLC"] = np.array([np.clip(np.nan_to_num(nubi.get(k, np.zeros((S.G["ny"], S.G["nx"])))), 0, 100) for k in alti]).astype("uint8"); np.savez_compressed(f, **out)
note = set(corse); t0 = time.time(); fatti = 0; V0 = datetime(2026, 12, 28, 21, tzinfo=timezone.utc)
for v in (V0 + timedelta(hours=h) for h in range(0, 17)):
    if v > adesso + timedelta(hours=1): break
    for L in (1, 3, 6, 9, 12):
        if L > 1 and v.hour % 3 and v.hour not in (8, 10, 11): continue
        c = f"{v - timedelta(hours=L):%Y-%m-%dT%H}"
        if c not in note: continue
        try: una(c, L, O / f"{v:%Y%m%d%H}_{L:02d}.npz"); fatti += 1
        except Exception as e: print("manca", v, L, type(e).__name__, str(e)[:80])
print("ore di modello", fatti, f"in {time.time() - t0:.0f} s", flush=True)

# ---- che cosa tiene Open-Meteo delle corse passate, sui livelli del modello
def elenco(pre, n=1000):
    b = (g(f"https://openmeteo.s3.amazonaws.com/?list-type=2&delimiter=/&max-keys={n}&prefix=" + pre) or b"").decode("utf8", "replace"); return re.findall(r"<Prefix>([^<]+)</Prefix>", b)[1:], re.findall(r"<Key>([^<]+)</Key>", b)
for m in ("dwd_icon_d2_ruc_native_model_level", "dwd_icon_d2_native_model_level", "dwd_icon_d2_ruc_native", "italia_meteo_arpae_icon_2i", "meteoswiss_icon_ch1"):
    q = f"data_spatial/{m}/"; giu = []
    for _ in range(4):
        d, f = elenco(q); giu.append((q, [x[len(q):] for x in d][:40], [x[len(q):] for x in f][:6]))
        if not d: break
        q = d[-1]
    for x in giu: print(*x, flush=True)
    d, f = elenco(f"data_run/{m}/"); print("data_run", m, [x.split("/")[-2] for x in d][:400], flush=True)
import shutil; shutil.rmtree(cart, ignore_errors=True)
