import urllib.request, re
def prova(u, n=1500):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 aria studio"}), timeout=60); b = r.read(4_000_000); print("OK", u, r.status, r.headers.get("content-type"), len(b)); return b
    except Exception as e: print("NO", u, type(e).__name__, e); return b""
h = prova("https://tinitaly.pi.ingv.it/Download_Area1_1.html").decode("latin1"); l = sorted(set(re.findall(r'(?:href|HREF)\s*=\s*["\']([^"\']+)["\']', h))); print(len(l), [x for x in l if "s10" in x or "zip" in x][:400])
for p in ("https://tinitaly.pi.ingv.it/wcs_service.html", "https://tinitaly.pi.ingv.it/wms_service.html"):
    h = prova(p).decode("latin1"); print(sorted(set(re.findall(r'https?://[^"\'<> ]+', h)))[:60])
for u in ("https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs?service=WCS&version=2.0.1&request=GetCapabilities", "http://tinitaly.pi.ingv.it/TINItaly_1_1/ows?service=WCS&version=2.0.1&request=GetCapabilities"):
    b = prova(u).decode("latin1"); print(b[:300]); print(re.findall(r"<wcs:CoverageId>([^<]+)", b)[:40])
