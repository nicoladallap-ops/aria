"""Prova del nuovo scaricamento: moto verticale intero in quota. Le stesse due ore con il programma di prima e con quello nuovo: pesi, tempi, e i file per provare la pagina."""
import os, shutil, sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
O = Path("uscita/alto"); shutil.rmtree(O, ignore_errors=True); O.mkdir(parents=True); sys.path.insert(0, "preparazione"); sys.path.insert(0, "studio")
import scarica_sfondo as vecchio, scarica_nuovo as nuovo
for nome, S in (("prima", vecchio), ("nuovo", nuovo)):
    S.USCITA = O / nome; cart = Path("/tmp/cache_" + nome); c = S.corse("icon-d2-ruc")[-2]; gr = S.Griglia("icon-d2-ruc", c, cart); liv, z = S.quote_livelli("icon-d2-ruc", c, gr, cart); t = time.time()
    for v in ("2026122909", "2026122910", "2026122913", "2026122914"):
        t0 = datetime.strptime(v, "%Y%m%d%H").replace(tzinfo=timezone.utc); corse = set(S.corse("icon-d2-ruc")); L = next((L for L in (1, 2, 3) if f"{t0 - timedelta(hours=L):%Y-%m-%dT%H}" in corse), None)
        if L: S.una_ora("icon-d2-ruc", f"{t0 - timedelta(hours=L):%Y-%m-%dT%H}", L, gr, liv, z)
    print(nome, f"{time.time() - t:.0f} s", {f.name: f.stat().st_size // 1024 for f in sorted(S.USCITA.glob("*.bin"))}, flush=True)
