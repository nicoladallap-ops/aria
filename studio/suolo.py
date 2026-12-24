"""Quanta della pioggia vista dal radar arriva al suolo: 18-20 e 24 dicembre 2026. Radar SRI, pluviometri dell'Alto Adige (18-24), ARPAV e Meteotrentino (oggi), umidita' della colonna da ICON-D2 archiviato."""
import io, json, os, time, urllib.parse, urllib.request
T0 = __import__("time").time()
exec(open("studio/radar3.py").read().split("F = [(datetime")[0])
os.makedirs("uscita/suolo", exist_ok=True); T0 = time.time()
# tessere: quanto si puo' ingrandire il radar in dBZ
C = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com"
t = datetime.now(UTC).replace(second=0, microsecond=0) - timedelta(minutes=20); t -= timedelta(minutes=t.minute % 5)
for z in range(5, 12):
    n_ = 2 ** z; x = int((11.4 + 180) / 360 * n_); y = int((1 - np.arcsinh(np.tan(np.radians(46.8))) / np.pi) / 2 * n_)
    r = S.get(f"{C}/VMI/{t:%Y/%m/%d/%H%M}/{z}/{x}/{y}/vmi.webp", timeout=20); q = None
    if r.status_code == 200: p = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")); open(f"uscita/suolo/vmi_{z}.webp", "wb").write(r.content); q = (p.shape, [len(np.unique(p[:, :, k])) for k in range(4)], int((np.diff(p[:, :, 0].astype(int), axis=1) == 0).mean() * 100))
    print("VMI z", z, r.status_code, len(r.content), q, flush=True)
A0, A1 = datetime(2026, 12, 24, 0, tzinfo=UTC), datetime(2026, 12, 24, 22, 30, tzinfo=UTC); T = [A0 + timedelta(minutes=10 * k) for k in range(int((A1 - A0).total_seconds() / 600) + 1)]
with ThreadPoolExecutor(6) as ex: R = list(ex.map(imm, T))
ok = [i for i, r in enumerate(R) if r is not None]; np.savez_compressed("uscita/suolo/sri24.npz", t=np.array([T[i].timestamp() for i in ok]), a=np.array([R[i] for i in ok])); print("immagini", len(ok), "di", len(T), round(time.time() - T0), flush=True)
B0, B1 = datetime(2026, 12, 18, 0, tzinfo=UTC), datetime(2026, 12, 24, 23, tzinfo=UTC); ST = []
def una(s):
    o = {}
    for k in ("N", "LT", "LF"):
        try: v = D._get_bz("timeseries", {"station_code": s["codice"], "sensor_code": k, "output_format": "JSON", "date_from": B0.astimezone(D.TZ).strftime("%Y%m%d%H%M"), "date_to": B1.astimezone(D.TZ).strftime("%Y%m%d%H%M")})
        except Exception: continue
        o[k] = [[int(a.timestamp()), float(q["VALUE"])] for q in (v if isinstance(v, list) else []) if q.get("VALUE") is not None and (a := D._tempo_bz(q.get("DATE"))) is not None]
    return s, o
with ThreadPoolExecutor(4) as ex:
    for s, o in ex.map(una, D.stazioni_altoadige()):
        if o.get("N"): ST.append(dict(rete="bz", cod=s["codice"], nome=s["nome"], lat=s["lat"], lon=s["lon"], z=s["quota"], P=[x for x in o["N"] if x[1] > 0], n=len(o["N"]), T=[x for x in o.get("LT", []) if x[0] % 3600 == 0], U=[x for x in o.get("LF", []) if x[0] % 3600 == 0]))
print("bz", len(ST), flush=True)
try:
    av, oa = D.stazioni_arpav(23)
    for s in av:
        o = oa.get(s["codice"], {})
        if o.get("P"): ST.append(dict(rete="av", cod=s["codice"], nome=s["nome"], lat=s["lat"], lon=s["lon"], z=s["quota"], ora=[[int(a.timestamp()), v] for a, v in o["P"].items()], T=[[int(a.timestamp()), v] for a, v in o.get("T", {}).items()], U=[[int(a.timestamp()), v] for a, v in o.get("UR", {}).items()]))
except Exception as e: print("arpav", repr(e)[:200])
print("stazioni", len(ST), flush=True)
json.dump(ST, open("uscita/suolo/stazioni.json", "w"), separators=(",", ":")); rotti = 0
LIV = [1000, 975, 950, 925, 900, 850, 800, 700, 600]; V = [f"{a}_{p}hPa" for a in ("temperature", "relative_humidity", "geopotential_height") for p in LIV]
for s in ST:
    if rotti > 2 or time.time() - T0 > 900: break
    q = dict(latitude=s["lat"], longitude=s["lon"], hourly=",".join(V), models="icon_d2", start_date="2026-12-18", end_date="2026-12-24", timeformat="unixtime", timezone="UTC")
    for k in range(1):
        try: r = json.load(urllib.request.urlopen(urllib.request.Request("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","), headers={"User-Agent": "aria studio radar (non commerciale)"}), timeout=120))["hourly"]; break
        except Exception as e: r = None; rotti += 1; print("prof", s["nome"], repr(e)[:100], round(time.time() - T0), flush=True); time.sleep(20)
    if r: s["prof"] = {k: [None if x is None else round(x, 1) for x in v] if k != "time" else v for k, v in r.items() if k in V or k == "time"}
    time.sleep(.6)
print("profili", sum("prof" in s for s in ST), round(time.time() - T0), flush=True); json.dump(ST, open("uscita/suolo/stazioni.json", "w"), separators=(",", ":"))
