import urllib.request, time
S = "LIPX LIPO LIPL LIPS LIPH LIPZ LIPA LIPB LIPI LIPU LIPE LIVD LIVR LIVP LIPQ LIPT".split()
q = "&".join(["station=" + s for s in S] + ["data=" + d for d in ("tmpc", "dwpc", "relh", "drct", "sknt", "vsby", "wxcodes", "skyc1", "skyl1", "metar")])
u = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q + "&year1=2026&month1=12&day1=1&year2=2026&month2=12&day2=24&tz=Etc/UTC&format=onlycomma&latlon=yes&missing=empty&trace=empty&direct=no&report_type=3&report_type=4"
try:
    b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nebbia"}), timeout=120).read(); open("uscita/nuovi/metar.csv", "wb").write(b); r = b.decode().splitlines(); print("METAR", len(r)); print("\n".join(r[:4]))
    from collections import Counter; print(Counter(x.split(",")[0] for x in r[1:]))
except Exception as e: print("metar", type(e).__name__, e)
