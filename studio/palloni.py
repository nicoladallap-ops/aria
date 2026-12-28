"""Radiosondaggi della Valpadana e del Friuli dall'archivio IGRA della NOAA: con la nebbia al suolo, a che quota e' il punto piu' freddo dei primi 600 m? Si tengono solo i livelli sotto gli 880 hPa, da ottobre a marzo, dal 2000."""
import io, json, os, time, urllib.request, zipfile, numpy as np
O = "uscita/palloni2/"; os.makedirs(O, exist_ok=True); T0 = time.time()
for st, nome in (("ITM00016144", "San Pietro Capofiume"), ("ITM00016064", "Novara Cameri"), ("ITM00016080", "Milano Linate"), ("ITM00016045", "Rivolto"), ("ITM00016044", "Udine"), ("ITM00016113", "Cuneo Levaldigi")):
    b = None
    for base in ("https://www.ncei.noaa.gov/data/integrated-global-radiosonde-archive/access/data-por/", "https://www.ncei.noaa.gov/pub/data/igra/data/data-por/"):
        try: b = urllib.request.urlopen(urllib.request.Request(f"{base}{st}-data.txt.zip", headers={"User-Agent": "aria studio (uso personale)"}), timeout=300).read(); break
        except Exception as e: print("KO", st, base[:40], repr(e)[:100], flush=True)
    if not b: continue
    z = zipfile.ZipFile(io.BytesIO(b)); R = []; tieni = False; n = 0
    with z.open(z.namelist()[0]) as f:
        for l in io.TextIOWrapper(f, "ascii", "replace"):
            if l[0] == "#":
                a, m, g, h = int(l[13:17]), int(l[18:20]), int(l[21:23]), int(l[24:26]); tieni = a >= 2000 and m in (10, 11, 12, 1, 2, 3); n += tieni
                if tieni: R.append([f"{a:04d}{m:02d}{g:02d}{h:02d}", []])
            elif tieni:
                p = int(l[9:15]); 
                if p < 88000: continue
                R[-1][1].append([p, int(l[16:21]), int(l[22:27]), int(l[28:33]), int(l[34:39]), int(l[40:45]), int(l[46:51]), int(l[0])*10+int(l[1])])
    json.dump(R, open(f"{O}{st}.json", "w"), separators=(",", ":")); print(nome, st, len(b) // 1024, "kB", n, "sondaggi", R[-1][0] if R else None, "livelli in media", round(float(np.mean([len(r[1]) for r in R[-800:]])), 1) if R else None, round(time.time() - T0), "s", flush=True)
