"""Nubi osservate a terra (METAR) e radiosondaggi dentro il ritaglio del satellite, per giudicare le nubi di MTG."""
import urllib.request, urllib.parse, time, re, os
os.makedirs("uscita/verita", exist_ok=True)
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP LIML LIMC LIME LIMP LIMS LIMN LIPE LIPC LIPK LIPR LIPQ LIPV LIPF LIMU LIPY LOWI LOWK LOWS EDDM EDMA EDJA LJLJ LJPZ LJCE LDPL LDRI LSZR LSZS".split()
q = "&".join(["station=" + s for s in S] + ["data=" + d for d in ("tmpc", "dwpc", "alti", "mslp", "vsby", "wxcodes", "metar")])
u = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q + "&year1=2026&month1=12&day1=22&year2=2026&month2=12&day2=25&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
try:
    b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nubi"}), timeout=200).read(); open("uscita/verita/metar.csv", "wb").write(b); r = b.decode().splitlines(); print(len(r), sorted({x.split(",")[0] for x in r[1:]}))
except Exception as e: print("metar", e)
for st in ("16045", "16064", "16144", "10868", "14015", "11120"):
    for t in ("2026-12-23 00:00:00", "2026-12-23 12:00:00"):
        v = "https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=t, id=st, src="UNKNOWN", type="TEXT:LIST"))
        try:
            r = urllib.request.urlopen(urllib.request.Request(v, headers={"User-Agent": "aria studio (uso personale)"}), timeout=60).read().decode("utf-8", "replace"); b = re.findall(r"<PRE>(.*?)</PRE>", r, re.S | re.I)
            if b and len(b[0]) > 600: open(f"uscita/verita/sonda_{st}_{t[8:10]}{t[11:13]}.txt", "w").write(b[0]); print("ok", st, t, len(b[0]))
            else: print("vuoto", st, t, len(r))
        except Exception as e: print("errore", st, t, type(e).__name__, str(e)[:100])
        time.sleep(2)
