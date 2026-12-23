"""Radiosondaggi di Rivolto (Udine) e vicini, per controllare lo zero termico e la colonna ricostruita."""
import urllib.request, urllib.parse, time, re
for st in ("16045", "LIPD", "16144", "16064", "11120"):
    for t in ("2026-12-22 12:00:00", "2026-12-23 00:00:00", "2026-12-23 12:00:00"):
        y, m, d, h = t[:4], t[5:7], t[8:10], t[11:13]; ok = False
        for u in ("https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=t, id=st, src="UNKNOWN", type="TEXT:LIST")), "https://weather.uwyo.edu/wsgi/sounding?" + urllib.parse.urlencode(dict(datetime=t, id=st, src="FM35", type="TEXT:LIST")), f"https://weather.uwyo.edu/cgi-bin/sounding?region=europe&TYPE=TEXT%3ALIST&YEAR={y}&MONTH={m}&FROM={d}{h}&TO={d}{h}&STNM={st}"):
            try:
                r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (aria studio, uso personale)"}), timeout=60).read().decode("utf-8", "replace"); b = re.findall(r"<PRE>(.*?)</PRE>", r, re.S | re.I)
                if b and len(b[0]) > 600: print("=====", st, t, u[:60]); print("\n".join(b[0].splitlines()[:140])); ok = True; break
                else: print("vuoto", st, t, len(r), r[:120].replace("\n", " "))
            except Exception as e: print("errore", st, t, type(e).__name__, str(e)[:100])
            time.sleep(2)
        time.sleep(2)
