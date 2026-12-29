"""Quattordici notti d'autunno con la nebbia a pezzi e il cielo aperto sopra: le immagini «Fog» ogni 20 minuti (verde = gocce, rosso = veli, blu = temperatura) e i bollettini degli aeroporti.
Serve a misurare, su notti mai usate, quando una nube bassa che il satellite non vede più c'è ancora e quando si è sciolta."""
import sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
O = Path("uscita/autunno"); O.mkdir(parents=True, exist_ok=True); sys.path.insert(0, "preparazione"); import satellite as sat
N = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIDB LIVD LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPF LIMN LIMF LOWI LOWK LOWS LJLJ LJPZ LJMB".split()
q = "&".join(["station=" + s for s in N] + ["data=metar"]); u = f"https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?{q}&year1=2026&month1=11&day1=5&year2=2026&month2=12&day2=18&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
try: b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria-3d (github.com/nicoladallap-ops/aria)"}), timeout=300).read(); (O / "metar.csv").write_bytes(b); print("metar", b.count(b"\n"), flush=True)
except Exception as e: print("metar no", e, flush=True)
Y0, Y1 = round((43.95 - sat.LAT0) / sat.DLAT), round((46.2 - sat.LAT0) / sat.DLAT); X0, X1 = 0, round((13.9 - sat.LON0) / sat.DLON)
NOTTI = ["1105", "1107", "1113", "1119", "1120", "1123", "1127", "1202", "1203", "1204", "1209", "1211", "1212", "1215"]; ore = []
for g in NOTTI:
    t = datetime(2026, int(g[:2]), int(g[2:]), 16, 0, tzinfo=timezone.utc)
    while t <= datetime(2026, int(g[:2]), int(g[2:]), 6, 40, tzinfo=timezone.utc) + timedelta(days=1): ore.append(t); t += timedelta(minutes=20)
inizio = time.time()
def una(t):
    if time.time() - inizio > 60 * 60: return None
    for _ in range(2):
        try: return t, sat.chiedi(sat.STRATI["N"], t)[Y0:Y1, X0:X1, :3].copy()
        except Exception as e: err = str(e)[:60]; time.sleep(3)
    print("no", t, err, flush=True); return None
with ThreadPoolExecutor(2) as ex: R = []
with ThreadPoolExecutor(2) as ex:
    for i, r in enumerate(ex.map(una, ore)):
        if r: R.append(r)
        if i % 60 == 0: print(i, "di", len(ore), round(time.time() - inizio), "s", flush=True)
np.savez_compressed(O / "notti.npz", tempi=np.array([t.strftime("%Y%m%d%H%M") for t, _ in R]), rgb=np.array([a for _, a in R]), lat0=sat.LAT0 + Y0 * sat.DLAT, lon0=sat.LON0 + X0 * sat.DLON, dlat=sat.DLAT, dlon=sat.DLON)
print("fatto", len(R), flush=True)
