"""Ore di ICON-RUC del 28 dicembre 2026 (dalle 11 alle 21 UTC), finche' ci sono ancora: servono a rifare le nubi di ieri con la visibilita' misurata da ARPAV."""
import sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, "preparazione"); import scarica_sfondo as D
UTC = timezone.utc; O = Path("uscita/sfondi28"); D.USCITA = O / "sfondo"; cart = Path("/tmp/cachestudio"); cs = D.corse("icon-d2-ruc"); print("corse", cs[0], cs[-1], len(cs), flush=True); gr = D.Griglia("icon-d2-ruc", cs[-2], cart); liv, z = D.quote_livelli("icon-d2-ruc", cs[-2], gr, cart)
v = datetime(2026, 12, 28, 21, tzinfo=UTC)
while v >= datetime(2026, 12, 28, 10, tzinfo=UTC):
    for prima in (1, 2, 3):
        c = f"{v - timedelta(hours=prima):%Y-%m-%dT%H}"
        if c not in cs: continue
        try: a = time.time(); D.una_ora("icon-d2-ruc", c, prima, gr, liv, z); print(v, c, round(time.time() - a, 1), "s", flush=True); break
        except Exception as e: print("ora", v, c, repr(e)[:100], flush=True)
    v -= timedelta(hours=1)
