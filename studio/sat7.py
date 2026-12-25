"""La notte e la mattina di Natale con i programmi nuovi: immagini EUMETView nel formato della pagina, ore di ICON-RUC con la copertura nuvolosa a ogni livello, METAR."""
import os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, "preparazione"); import satellite as S, scarica_sfondo as D
UTC = timezone.utc; T0 = time.time(); O = Path("uscita/oggi"); (O / "foto").mkdir(parents=True, exist_ok=True); S.PAUSA = .2
A, Z = datetime(2026, 12, 24, 21, tzinfo=UTC), datetime.now(UTC) - timedelta(minutes=23); T = []; t = Z.replace(minute=Z.minute // 10 * 10, second=0, microsecond=0)
while t >= A: T.append(t); t -= timedelta(minutes=10)
def una(t):
    try: a = time.time(); S.scrivi(O / "foto" / f"{t:%Y%m%d%H%M}.bin", t, {k: S.chiedi(S.STRATI[k], t) for k in S.quali(t)}); return 1, round(time.time() - a, 1)
    except (LookupError, urllib.error.URLError, OSError) as e: print("manca", t, S.quali(t), repr(e)[:90], flush=True); return 0, 0
with ThreadPoolExecutor(2) as ex: R = list(ex.map(una, T))
print("immagini", sum(r[0] for r in R), "di", len(T), "secondi l'una", sorted(r[1] for r in R)[len(R) // 2], "in tutto", round(time.time() - T0), flush=True)
D.USCITA = O / "sfondo"; cart = Path("/tmp/cachestudio"); cs = D.corse("icon-d2-ruc"); print("corse", cs[0], cs[-1], len(cs), flush=True); gr = D.Griglia("icon-d2-ruc", cs[-2], cart); liv, z = D.quote_livelli("icon-d2-ruc", cs[-2], gr, cart); print("fette", len(D.fette(liv, z)), flush=True)
v = datetime(2026, 12, 24, 21, tzinfo=UTC)
while v < datetime.now(UTC) + timedelta(hours=3):
    for prima in (1, 2, 3):
        c = f"{v - timedelta(hours=prima):%Y-%m-%dT%H}"
        if c not in cs: continue
        try: a = time.time(); D.una_ora("icon-d2-ruc", c, prima, gr, liv, z); print(v, c, round(time.time() - a, 1), "s", flush=True); break
        except Exception as e: print("ora", v, c, repr(e)[:100], flush=True)
    v += timedelta(hours=1)
L = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPV LIPF LIMU LIPY LOWI LOWK LOWS EDDM LJLJ LJPZ LDPL LDRI LSZS EDMO EDNY".split()
try:
    b = urllib.request.urlopen(urllib.request.Request("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + "&".join(["station=" + s for s in L] + ["data=metar"]) + "&year1=2026&month1=12&day1=22&year2=2026&month2=12&day2=26&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4", headers=S and {"User-Agent": "aria studio nubi"}), timeout=200).read(); (O / "metar.csv").write_bytes(b); print("metar", len(b.splitlines()))
except Exception as e: print("metar", repr(e)[:100])
print("fine", round(time.time() - T0), "s")
