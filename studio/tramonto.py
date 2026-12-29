"""Quanto vale di suo, di notte e senza nubi, il segnale delle gocce (10,5 - 3,8 micron) in ogni casella: sabbia, ghiaia, città e boschi non sono uguali.
Due immagini a notte dal 1 ottobre al 21 dicembre 2026, solo la zona della mappa: verde e rosso di «Fog» e infrarosso, in un file solo."""
import sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
O = Path("uscita/fondo"); O.mkdir(parents=True, exist_ok=True); sys.path.insert(0, "preparazione"); import satellite as sat
Y0, Y1 = round((44.7 - sat.LAT0) / sat.DLAT), round((47.1 - sat.LAT0) / sat.DLAT); X0, X1 = round((10.2 - sat.LON0) / sat.DLON), round((13.2 - sat.LON0) / sat.DLON)
tempi, verde, rosso, ir = [], [], [], []; t = datetime(2026, 10, 1, 0, 30, tzinfo=timezone.utc); inizio = time.time()
while t < datetime(2026, 12, 22, tzinfo=timezone.utc) and time.time() - inizio < 40 * 60:
    for ore in (0, 3):
        u = t + timedelta(hours=ore)
        try: n, i = sat.chiedi(sat.STRATI["N"], u), sat.chiedi(sat.STRATI["I"], u)
        except Exception as e: print("no", u, str(e)[:80], flush=True); continue
        tempi.append(u.strftime("%Y%m%d%H%M")); verde.append(n[Y0:Y1, X0:X1, 1]); rosso.append(n[Y0:Y1, X0:X1, 0]); ir.append(i[Y0:Y1, X0:X1, 0])
    t += timedelta(days=1)
    if len(tempi) % 20 == 0: print(tempi[-1], len(tempi), round(time.time() - inizio), "s", flush=True)
np.savez_compressed(O / "notti.npz", tempi=np.array(tempi), verde=np.array(verde), rosso=np.array(rosso), ir=np.array(ir), lat0=sat.LAT0 + Y0 * sat.DLAT, lon0=sat.LON0 + X0 * sat.DLON, dlat=sat.DLAT, dlon=sat.DLON)
print("fatto", len(tempi), flush=True)
