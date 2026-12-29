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
    out["CLC"] = np.array([np.clip(np.nan_to_num(nubi[k]), 0, 100) for k in alti]).astype("uint8"); np.savez_compressed(f, **out)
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

# ---- satellite: le immagini della pagina che mancavano, e il vapore
cap = (g("https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetCapabilities", t=120) or b"").decode("utf8", "replace"); nomi = sorted(set(re.findall(r"<Name>((?:mtg|msg)[^<]+)</Name>", cap))); print("strati", len(nomi), [n for n in nomi if re.search(r"wv|water|vap|amv|airmass|cth|ctt|cloud", n, re.I)][:80], flush=True)
(O / "foto").mkdir(exist_ok=True); t = datetime(2026, 12, 29, 9, 40, tzinfo=timezone.utc); n = 0
while t <= adesso - timedelta(minutes=22):
    try: sat.scrivi(O / "foto" / (t.strftime("%Y%m%d%H%M") + ".bin"), t, {k: sat.chiedi(sat.STRATI[k], t) for k in sat.quali(t)}); n += 1
    except Exception as e: print("foto", t, str(e)[:80])
    t += timedelta(minutes=10)
print("foto", n, flush=True)
vap = [x for x in nomi if re.fullmatch(r"(mtg_fd|msg_fes|msg_rss):(wv.*|.*wv\d+.*)", x)]; print("vapore", vap)
for lay in vap[:5]:
    d = O / "vapore" / lay.replace(":", "_"); d.mkdir(parents=True, exist_ok=True); t = datetime(2026, 12, 28, 21, 0, tzinfo=timezone.utc); n = 0; err = 0
    while t <= adesso - timedelta(minutes=30) and err < 5:
        try: a = sat.chiedi(lay, t); np.savez_compressed(d / (t.strftime("%Y%m%d%H%M") + ".npz"), a=a[:, :, :3] if (a[:, :, 0] != a[:, :, 1]).any() else a[:, :, 0]); n += 1
        except Exception as e: err += 1; print(lay, t, str(e)[:80])
        t += timedelta(minutes=60)
    print(lay, n, flush=True)

# ---- palloni
for st, nome in ((16045, "Rivolto"), (11120, "Innsbruck"), (16064, "Novara"), (10868, "Monaco"), (16144, "S.Pietro Capofiume")):
    for q in ("2026-12-28 12:00:00", "2026-12-29 00:00:00", "2026-12-29 12:00:00"):
        b = g("https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=q, id=st, src="UNKNOWN", type="TEXT:LIST")), prove=2, t=90); p = re.findall(r"<PRE>(.*?)</PRE>", (b or b"").decode("utf8", "replace"), re.S | re.I)
        if p: (O / f"pallone_{nome}_{q[:13].replace(' ', '_')}.txt").write_text(p[0])
        print("pallone", nome, q, len(p[0]) if p else None, flush=True); time.sleep(1.5)

# ---- che cosa tiene Open-Meteo delle corse passate
for pre in ("data_spatial/", "data_spatial/dwd_icon_d2/", "data_spatial/dwd_icon_d2/2026/12/", "data_run/", "data_spatial/dwd_icon_d2_ruc/"):
    b = g("https://openmeteo.s3.amazonaws.com/?list-type=2&delimiter=/&max-keys=300&prefix=" + pre) or b""; print(pre, re.findall(r"<Prefix>([^<]+)</Prefix>", b.decode("utf8", "replace"))[:70], re.findall(r"<Key>([^<]+)</Key>", b.decode("utf8", "replace"))[:10], flush=True)

# ---- la cartella dati del sito
s = "https://nicoladallap-ops.github.io/aria/dati/"; ix = json.loads(g(s + "indice.json")); D = O / "dati"; D.mkdir(exist_ok=True); (D / "indice.json").write_text(json.dumps(ix))
def salva(p):
    b = g(s + p)
    if b: (D / p).parent.mkdir(parents=True, exist_ok=True); (D / p).write_bytes(b)
    return len(b or b"")
print("dati del sito", sum(map(salva, [ix["quote"]] + [f"sfondo/{k}.bin" for k in ix["sfondi"]] + [f"nubi/{k}.bin" for k in ix["nubi"]["tempi"]] + [f"stazioni/{k}.json" for k in ix["istantanee"]] + ["qualita.json", "trentino.json"])) // 1000, "kB")
import shutil; shutil.rmtree(cart, ignore_errors=True)
