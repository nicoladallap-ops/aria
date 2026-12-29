"""Nebbia al tramonto, 29 dicembre 2026: la cartella dati del sito, le immagini dalle 13:20 UTC a adesso con tutti e due i falsi colori (luce e buio), i bollettini degli aeroporti."""
import json, os, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
O = Path("uscita/tramonto"); O.mkdir(parents=True, exist_ok=True); UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}; adesso = datetime.now(timezone.utc)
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
vic = [k for k in ix["sfondi"] if -4.5 * 3600 < (datetime.strptime(k, "%Y%m%d%H").replace(tzinfo=timezone.utc) - adesso).total_seconds() < 5 * 3600]
print("dati del sito", sum(map(salva, [ix["quote"]] + [f"sfondo/{k}.bin" for k in vic] + [f"nubi/{k}.bin" for k in ix["nubi"]["tempi"]] + [f"stazioni/{k}.json" for k in ix["istantanee"][-9:]] + ["qualita.json", "trentino.json"])) // 1000, "kB", flush=True)
for nome, u in (("metar", "https://aviationweather.gov/api/data/metar?bbox=44.0,9.0,47.2,13.8&format=json&hours=8"), ("raccolta", "https://ponte-stazioni.nicola-dallap.workers.dev/arpav")):
    b = g(u, prove=2)
    if b: (O / f"{nome}.json").write_bytes(b)
    print(nome, len(b or b""), flush=True)
sys.path.insert(0, "preparazione"); import satellite as sat
(O / "foto").mkdir(exist_ok=True); t = datetime(2026, 12, 29, 13, 20, tzinfo=timezone.utc); n = 0
while t <= adesso - timedelta(minutes=21):
    f = {}
    for k in "IGN":
        try: f[k] = sat.chiedi(sat.STRATI[k], t)
        except Exception as e: print("foto", t, k, str(e)[:80], flush=True)
    if "I" in f: sat.scrivi(O / "foto" / (t.strftime("%Y%m%d%H%M") + ".bin"), t, f); n += 1; print(t, "".join(f), flush=True)
    t += timedelta(minutes=10)
print("foto", n, flush=True)
