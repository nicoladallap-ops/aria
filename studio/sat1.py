"""Nubi da MTG (KNMI, MTG-CPP, CC BY 4.0): che cosa si riesce a leggere e in che forma. Accesso anonimo: non piu' di una richiesta al secondo."""
import urllib.request, urllib.parse, time, os, re, sys, datetime as dt
B = "https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?"
LON0, LAT0, DLON, DLAT, NX, NY, M = 10.36, 44.78, .026, .018, 107, 130, 70
W, H = NX + 2 * M, NY + 2 * M; X0, Y0 = LON0 - (M + .5) * DLON, LAT0 - (M + .5) * DLAT; BB = (X0, Y0, X0 + W * DLON, Y0 + H * DLAT)
os.makedirs("uscita/sat", exist_ok=True)
def chiedi(q, f=None, tenta=2):
    u = B + urllib.parse.urlencode(q); t = time.time()
    for k in range(tenta):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "aria studio nubi (github.com/nicoladallap-ops/aria)"}), timeout=90); b = r.read(); print("ok", r.status, len(b), round(time.time() - t, 1), "s", dict(r.headers).get("Content-Type"), {k: v for k, v in r.headers.items() if "limit" in k.lower() or "allow-origin" in k.lower()}, flush=True)
            if f: open("uscita/sat/" + f, "wb").write(b)
            time.sleep(1.3); return b
        except urllib.error.HTTPError as e: print("KO", e.code, e.read()[:300], u[:300], flush=True); time.sleep(5)
        except Exception as e: print("KO", e, flush=True); time.sleep(5)
D = "mtg_cpp_products_1.0"
c = chiedi(dict(DATASET=D, SERVICE="WMS", REQUEST="GetCapabilities")); s = c.decode() if c else ""; m = re.search(r'<Dimension name="time"[^>]*>([^<]*)', s) or re.search(r"(2026-12-\d\dT[\d:]+Z)/(2026[^/]+)/(PT\w+)", s); print("tempo", m.group(0)[:300] if m else None, "| adesso", dt.datetime.utcnow())
w = chiedi(dict(DATASET=D, SERVICE="WCS", REQUEST="GetCapabilities")); print(w[:1500] if w else None)
w = chiedi(dict(DATASET=D, SERVICE="WCS", REQUEST="DescribeCoverage", COVERAGE="height_at_cloud_top")); print(w[:2500] if w else None)
T = "2026-12-23T18:40:00Z"
for v in ("height_at_cloud_top", "cloud_area_fraction", "air_temperature_at_cloud_top", "thermodynamic_phase_of_cloud_water_particles_at_cloud_top_defined_by_near_infrared_radiance", "mask", "high_ice_water_content", "lwe_precipitation_rate_ir"):
    b = chiedi(dict(DATASET=D, SERVICE="WCS", REQUEST="GetCoverage", COVERAGE=v, CRS="EPSG:4326", FORMAT="NetCDF4", BBOX=",".join("%.4f" % x for x in BB), WIDTH=W, HEIGHT=H, TIME=T), f"{v[:24]}.nc")
    if b and b[:4] in (b"\x89HDF", b"CDF\x01", b"CDF\x02"):
        try:
            import h5py, numpy as np
            with h5py.File(f"uscita/sat/{v[:24]}.nc") as h:
                def giu(n, o):
                    print(n, getattr(o, "shape", ""), {k: (str(x)[:120]) for k, x in o.attrs.items() if k not in ("DIMENSION_LIST", "REFERENCE_LIST", "CLASS", "NAME", "_Netcdf4Dimid", "_NCProperties")})
                    if hasattr(o, "shape") and o.ndim >= 2: a = np.asarray(o); print("   ", a.dtype, np.nanmin(a), np.nanmax(a), np.unique(a)[:12])
                h.visititems(giu)
        except Exception as e: print("lettura", e)
    elif b: print(b[:500])
