"""Che cosa succede alla temperatura quando la nebbia si dissolve di notte: METAR di 16 aeroporti della Valpadana, ottobre 2014 - dicembre 2026 (archivio dell'Iowa State University). Una richiesta alla volta. Si tengono solo i mesi freddi."""
import csv, io, os, time, urllib.request, numpy as np
O = "uscita/nebbia10/"; os.makedirs(O, exist_ok=True); T0 = time.time()
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPU LIPE LIML LIMC LIME LIMP LIMF LIMN LIMS LIPK".split()
for s in S:
    u = f"https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station={s}&data=tmpc&data=dwpc&data=drct&data=sknt&data=vsby&data=skyc1&data=wxcodes&year1=2014&month1=10&day1=1&year2=2026&month2=12&day2=28&tz=Etc/UTC&format=onlycomma&latlon=no&elev=no&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
    for k in range(3):
        try: t = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nebbia (uso personale)"}), timeout=600).read().decode(); break
        except Exception as e: print("KO", s, repr(e)[:100], flush=True); time.sleep(20); t = ""
    R = [r for r in csv.DictReader(io.StringIO(t))] if t else []; f = lambda x: float(x) if x not in ("", None) else np.nan; A = []; C = {"": 0, "CLR": 1, "NSC": 1, "SKC": 1, "NCD": 1, "CAVOK": 1, "FEW": 2, "SCT": 3, "BKN": 4, "OVC": 5, "VV": 6}
    for r in R:
        m = int(r["valid"][5:7])
        if 4 <= m <= 9: continue
        A.append((np.datetime64(r["valid"].replace(" ", "T")).astype("datetime64[m]").astype(np.int64), f(r["tmpc"]), f(r["dwpc"]), f(r["drct"]), f(r["sknt"]), f(r["vsby"]) * 1.609344, C.get((r["skyc1"] or "").strip()[:3], C.get((r["skyc1"] or "").strip(), 0)), 1 if "FG" in (r["wxcodes"] or "") else 0))
    A = np.array(A, dtype=np.float64) if A else np.zeros((0, 8)); np.savez_compressed(f"{O}{s}.npz", a=A.astype(np.float64)); print(s, len(R), A.shape, round(time.time() - T0), "s", flush=True); time.sleep(3)
