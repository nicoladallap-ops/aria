"""Nubi osservate agli aeroporti (METAR), solo per controllare quelle ricavate dalla colonna."""
import urllib.request
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPT LIPU LIVD LIVR LIVP".split()
q = "&".join(["station=" + s for s in S] + ["data=" + d for d in ("tmpc", "dwpc", "alti", "mslp", "vsby", "wxcodes", "metar")])
u = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q + "&year1=2026&month1=12&day1=20&year2=2026&month2=12&day2=24&tz=Etc/UTC&format=onlycomma&latlon=yes&elev=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nubi"}), timeout=150).read(); open("uscita/nuovi/metar2.csv", "wb").write(b); r = b.decode().splitlines(); print(len(r), r[0], r[-1], sep="\n")
