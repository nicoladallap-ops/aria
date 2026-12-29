"""Nubi alte e umidita': la cartella dati del sito adesso, le ultime immagini, e tutti i palloni di Rivolto e San Pietro Capofiume dal 22 al 29 dicembre 2026."""
import json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
O = Path("uscita/umido"); O.mkdir(parents=True, exist_ok=True); UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}; adesso = datetime.now(timezone.utc)
def g(u, prove=3, t=60):
    for k in range(prove):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e: err = e; time.sleep(4)
    print("no", u[-90:], err, flush=True); return None
s = "https://nicoladallap-ops.github.io/aria/dati/"; ix = json.loads(g(s + "indice.json")); D = O / "dati"; D.mkdir(exist_ok=True); (D / "indice.json").write_text(json.dumps(ix))
def salva(p):
    b = g(s + p)
    if b: (D / p).parent.mkdir(parents=True, exist_ok=True); (D / p).write_bytes(b)
    return len(b or b"")
h = adesso.strftime("%Y%m%d%H"); vic = [k for k in ix["sfondi"] if abs((datetime.strptime(k, "%Y%m%d%H").replace(tzinfo=timezone.utc) - adesso).total_seconds()) < 3 * 3600]
print("dati del sito", sum(map(salva, [ix["quote"]] + [f"sfondo/{k}.bin" for k in vic] + [f"nubi/{k}.bin" for k in ix["nubi"]["tempi"]] + [f"stazioni/{k}.json" for k in ix["istantanee"][-3:]] + ["qualita.json", "trentino.json"])) // 1000, "kB", flush=True)
os.environ["ARIA_CACHE"] = str(O / "cache"); sys.path.insert(0, "preparazione"); import satellite as sat
(O / "foto").mkdir(exist_ok=True); t = datetime(2026, 12, 29, 12, 20, tzinfo=timezone.utc); n = 0
while t <= adesso - timedelta(minutes=22):
    try: sat.scrivi(O / "foto" / (t.strftime("%Y%m%d%H%M") + ".bin"), t, {k: sat.chiedi(sat.STRATI[k], t) for k in sat.quali(t)}); n += 1
    except Exception as e: print("foto", t, str(e)[:80])
    t += timedelta(minutes=10)
print("foto", n, flush=True)
for st, nome in ((16045, "Rivolto"), (16144, "SanPietro")):
    for d in range(21, 30):
        for o in ("00", "12"):
            q = f"2026-12-{d:02d} {o}:00:00"; p = None
            for src in ("UNKNOWN", "BUFR", "FM35"):
                b = g("https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=q, id=st, src=src, type="TEXT:LIST")), prove=2, t=90); p = re.findall(r"<PRE>(.*?)</PRE>", (b or b"").decode("utf8", "replace"), re.S | re.I); time.sleep(1.2)
                if p: break
            if p: (O / f"pallone_{nome}_{q[:10].replace('-', '')}{o}.txt").write_text(p[0])
            print("pallone", nome, q, len(p[0]) if p else None, flush=True)
import shutil; shutil.rmtree(O / "cache", ignore_errors=True)
