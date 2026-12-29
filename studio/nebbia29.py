"""Caso del 29 dicembre 2026: nebbia sotto le nubi alte. Tabelle ARPAV degli ultimi due giorni (tutti i sensori che servono, visibilita' e radiazione comprese), METAR, immagini del satellite, e la cartella dati del sito com'e' adesso."""
import json, gzip, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
OUT = Path("uscita/nebbia29"); OUT.mkdir(parents=True, exist_ok=True); UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}
def g(u, prove=3, t=60):
    for k in range(prove):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e: err = e; time.sleep(2)
    print("no", u[:120], err); return None
# ---- la cartella dati del sito
S = "https://nicoladallap-ops.github.io/aria/dati/"; ix = json.loads(g(S + "indice.json")); D = OUT / "dati"; (D / "stazioni").mkdir(parents=True, exist_ok=True); (D / "sfondo").mkdir(exist_ok=True); (D / "nubi").mkdir(exist_ok=True); (D / "indice.json").write_text(json.dumps(ix))
def salva(p):
    b = g(S + p); 
    if b: (D / p).parent.mkdir(parents=True, exist_ok=True); (D / p).write_bytes(b)
    return len(b or b"")
nomi = [ix["quote"]] + [f"sfondo/{k}.bin" for k in ix["sfondi"]] + [f"nubi/{k}.bin" for k in ix["nubi"]["tempi"]] + [f"stazioni/{k}.json" for k in ix["istantanee"]] + ["qualita.json", "trentino.json"]
with ThreadPoolExecutor(6) as ex: n = sum(ex.map(salva, nomi)); print("dati del sito", len(nomi), n // 1000, "kB")
# ---- ARPAV
A = "https://api.arpa.veneto.it/REST/v1/"; st = {}
for c in (18, 19, 12, 22, 20059, 20, 23):
    b = g(f"{A}meteo_meteogrammi?rete=MGRAMMI&coordcd={c}&orario=0")
    for x in json.loads(b)["data"] if b else []: st.setdefault(x["codseqst"], dict(cod=x["codice_stazione"], nome=x["nome_stazione"], lat=float(x["latitudine"]), lon=float(x["longitudine"]), z=float(x["quota"]), prov=x.get("provincia")))
print("stazioni ARPAV", len(st))
CHE = [("T", "Temperatura aria"), ("UR", "Umidit"), ("V", "Velocit"), ("D", "Direzione vento"), ("R", "Radiazione"), ("vis", "Visibilit"), ("mm", "Precipitazione"), ("BF", "Bagnatura"), ("P", "Pressione")]
def tab(q):
    b = g(f"{A}meteo_meteogrammi_tabella?codseqst={q}"); 
    if not b: return None
    o = {}; altri = set()
    for x in json.loads(b)["data"]:
        k = next((k for k, p in CHE if x["nome_sensore"].startswith(p)), None)
        if not k: altri.add(x["nome_sensore"].strip()); continue
        if k in ("mm",) and x["dataora"][14:16] not in ("00", "10", "20", "30", "40", "50"): pass
        o.setdefault(k, {})[x["dataora"][:16]] = x["valore"]
    return dict(st[q], seq=q, altri=sorted(altri), **o)
with ThreadPoolExecutor(5) as ex: T = [x for x in ex.map(tab, list(st)) if x]
gzip.open(OUT / "arpav.json.gz", "wt").write(json.dumps(T, ensure_ascii=False, separators=(",", ":"))); print("tabelle", len(T), "con visibilita'", sum("vis" in x for x in T), "con radiazione", sum("R" in x for x in T), "altri sensori", sorted({a for x in T for a in x["altri"]})[:40])
# ---- METAR
N = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIDB LIVD LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPF LOWI LOWK LOWS LJLJ LJPZ".split(); a = datetime.now(timezone.utc); da = a - timedelta(days=9); al = a + timedelta(days=1)
q = "&".join(["station=" + s for s in N] + ["data=" + d for d in ("tmpc", "dwpc", "vsby", "wxcodes", "metar")]); b = g(f"https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?{q}&year1={da.year}&month1={da.month}&day1={da.day}&year2={al.year}&month2={al.month}&day2={al.day}&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4", t=200)
if b: (OUT / "metar.csv").write_bytes(b); print("metar", b.count(b"\n"))
# ---- satellite: stesse immagini della pagina
os.environ["ARIA_CACHE"] = str(OUT); sys.path.insert(0, "preparazione"); import satellite as sat
(OUT / "foto").mkdir(exist_ok=True); t = datetime(2026, 12, 27, 0, 0, tzinfo=timezone.utc); fine = a - timedelta(minutes=22); n = 0
while t <= fine:
    if t.minute % 30 == 0 or t >= datetime(2026, 12, 29, 0, 0, tzinfo=timezone.utc):
        f = OUT / "foto" / (t.strftime("%Y%m%d%H%M") + ".bin")
        try: sat.scrivi(f, t, {k: sat.chiedi(sat.STRATI[k], t) for k in sat.quali(t)}); n += 1
        except Exception as e: print("foto", t, str(e)[:80])
    t += timedelta(minutes=10)
print("foto", n)
