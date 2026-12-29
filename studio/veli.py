"""Sotto un velo, con il sole basso: immagini d'inverno (novembre 2025 - febbraio 2026, novembre-dicembre 2026) a sei ore del giorno, METAR della pianura e temperature in quota, per tarare il giudizio con l'altezza del sole."""
import json, os, sys, time, urllib.request, gzip
from datetime import datetime, timedelta, timezone
from pathlib import Path
OUT = Path("uscita/veli"); (OUT / "foto").mkdir(parents=True, exist_ok=True); UA = {"User-Agent": "aria-3d (studio, github.com/nicoladallap-ops/aria)"}
def g(u, t=120):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e: err = e; time.sleep(4)
    print("no", u[:100], err); return None
giorni = [datetime(2025, 11, 2, tzinfo=timezone.utc) + timedelta(days=4 * k) for k in range(30)] + [datetime(2026, 11, 2, tzinfo=timezone.utc) + timedelta(days=4 * k) for k in range(12)]
ORE = [(7, 40), (8, 20), (9, 10), (10, 30), (12, 0), (13, 50), (14, 50)]
N = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPU LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIMF LIMJ LIMU LIMZ LJPZ LJLJ LOWI LOWK".split(); da = "&".join(["station=" + s for s in N] + ["data=" + d for d in ("tmpc", "dwpc", "vsby", "wxcodes", "metar")])
for a0, a1 in (((2025, 11, 1), (2026, 3, 5)), ((2026, 11, 1), (2026, 12, 19))):
    b = g(f"https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?{da}&year1={a0[0]}&month1={a0[1]}&day1={a0[2]}&year2={a1[0]}&month2={a1[1]}&day2={a1[2]}&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4", 400)
    if b: gzip.open(OUT / f"metar_{a0[0]}.csv.gz", "wb").write(b); print("metar", a0, b.count(b"\n"))
P = [(45.4, 9.2), (45.4, 11.0), (45.6, 12.3), (44.6, 11.3), (46.4, 11.3)]
for a0, a1 in (("2025-11-01", "2026-03-05"), ("2026-11-01", "2026-12-19")):
    b = g("https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=" + ",".join(str(p[0]) for p in P) + "&longitude=" + ",".join(str(p[1]) for p in P) + f"&start_date={a0}&end_date={a1}&hourly=temperature_2m,dew_point_2m,temperature_850hPa,temperature_700hPa,temperature_500hPa,cloud_cover_high,cloud_cover_low&models=icon_seamless&timezone=GMT")
    if b: (OUT / f"quota_{a0[:4]}.json").write_bytes(b); print("quota", len(b))
sys.path.insert(0, "preparazione"); import satellite as sat
n = 0; T0 = time.time()
for d in giorni:
    for h, m in ORE:
        t = d.replace(hour=h, minute=m); 
        if time.time() - T0 > 3000: break
        try: sat.scrivi(OUT / "foto" / (t.strftime("%Y%m%d%H%M") + ".bin"), t, {k: sat.chiedi(sat.STRATI[k], t) for k in ("I", "G")}); n += 1
        except Exception as e: print("foto", t, str(e)[:80])
print("foto", n, round(time.time() - T0), "s")
