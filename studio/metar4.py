"""METAR degli aeroporti attorno alla zona, 22-24 dicembre, per giudicare nebbia e nubi di stanotte."""
import urllib.request, os
os.makedirs("uscita/notte", exist_ok=True)
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP LIML LIMC LIME LIMP LIMS LIPE LIPC LIPK LIPR LIPQ LIPV LIPF LIMU LIPY LOWI LOWK LOWS EDDM LJLJ LJPZ LDPL LDRI".split()
q = "&".join(["station=" + s for s in S] + ["data=" + d for d in ("tmpc", "dwpc", "vsby", "wxcodes", "metar")])
u = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q + "&year1=2026&month1=12&day1=22&year2=2026&month2=12&day2=25&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nubi"}), timeout=200).read(); open("uscita/notte/metar.csv", "wb").write(b); r = b.decode().splitlines(); print(len(r)); print("\n".join(x[:200] for x in r if ",2026-12-23 23:" in x or ",2026-12-24 0" in x)[:9000])
