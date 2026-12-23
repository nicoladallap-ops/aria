"""Radiosondaggio di Rivolto (Udine) intero, sfoltito ogni 40 m, per controllare zero termico e colonna ricostruita."""
import urllib.request, urllib.parse, time, re
for t in ("2026-12-23 12:00:00", "2026-12-23 00:00:00"):
    u = "https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=t, id="16045", src="UNKNOWN", type="TEXT:LIST"))
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio (uso personale)"}), timeout=90).read().decode("utf-8", "replace"); b = re.findall(r"<PRE>(.*?)</PRE>", r, re.S | re.I); print("=====", t); ult = -1e9
        for l in (b[0] if b else "").splitlines():
            a = l.split()
            try: v = [float(x) for x in a]
            except ValueError: continue
            if len(v) >= 11 and v[1] - ult >= 40 and v[1] < 13000: print(*a[:8]); ult = v[1]
    except Exception as e: print("errore", t, type(e).__name__, str(e)[:100])
    time.sleep(3)
