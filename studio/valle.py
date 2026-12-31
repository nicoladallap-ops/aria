"""Aria che scende dalla Sella di Terlago, notte sul 31 dicembre 2026: la cartella dati del sito com'è adesso, con tutte le ore passate."""
import json, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
O = Path("uscita/valle"); O.mkdir(parents=True, exist_ok=True); UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}; adesso = datetime.now(timezone.utc)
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
ore = [k for k in ix["sfondi"] if (datetime.strptime(k, "%Y%m%d%H").replace(tzinfo=timezone.utc) - adesso).total_seconds() < 3 * 3600]
print("sfondi", ore, "istantanee", len(ix["istantanee"]), ix["istantanee"][:1], ix["istantanee"][-1:], flush=True)
print(sum(map(salva, [ix["quote"]] + [f"sfondo/{k}.bin" for k in ore] + [f"nubi/{k}.bin" for k in ix["nubi"]["tempi"][-3:]] + [f"stazioni/{k}.json" for k in ix["istantanee"]] + ["qualita.json", "trentino.json"])) // 1000, "kB", flush=True)
