"""Minime giornaliere ARPAV 2025-2026 per tutte le stazioni con la temperatura."""
import json, requests, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
s = requests.Session(); s.headers["User-Agent"] = "aria-3d (studio, uso personale)"; OUT = Path("uscita"); B = "https://api.arpa.veneto.it/REST/v1"
def g(u, **p):
    for k in range(3):
        try: return s.get(f"{B}/{u}", params=p, timeout=60).json()
        except Exception as e: err = str(e)[:100]; time.sleep(2)
    return {"success": False, "message": err}
L = g("meteo_storici", coordcd=18, anno=2026)["data"]; print(len(L)); x = g("meteo_storici_tabella", codseq=L[0]["codseq"], anno=2026); print(json.dumps(x, ensure_ascii=False)[:1800])
def tab(q): return {a: g("meteo_storici_tabella", codseq=q["codseq"], anno=a).get("data") for a in (2025, 2026)}
with ThreadPoolExecutor(6) as ex: T = list(ex.map(tab, L))
print("tabelle", sum(bool(t[2026]) for t in T)); (OUT / "arpav_tabelle.json").write_text(json.dumps([dict(st=q, t=t) for q, t in zip(L, T)], ensure_ascii=False, separators=(",", ":")))
