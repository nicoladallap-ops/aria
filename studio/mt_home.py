"""Le stazioni di Meteotrentino che stanno sia in Meteo4 sia nel file aperto di Meteotrentino: di quanto è più fresca la lettura del file, e se a parità di ora i valori sono gli stessi."""
import collections, json, math, re, sys, time, datetime as dt, unicodedata, requests
U = "https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json"; M4 = "https://meteo4-proxy.paolo-pao71.workers.dev/"; H = {"user-agent": "aria studio (github.com/nicoladallap-ops/aria, poche richieste)"}
def leggi(u):
    for k in range(3):
        try: r = requests.get(u, headers=H, timeout=30); r.raise_for_status(); return r
        except Exception as e: print("  non risponde:", u[:45], type(e).__name__, flush=True); time.sleep(15)
num = lambda v: None if v in (None, "", "-") else float(str(v).replace(",", "."))
ch = lambda n: re.sub(r"[^a-z]", "", re.sub(r"\bloc\b", "", unicodedata.normalize("NFD", n).lower()))
def giro(primo):
    r = leggi(U); q = leggi(M4)
    if not r or not q: return
    F = r.json()["features"]; adesso = dt.datetime.now(dt.timezone.utc); print("\n==", adesso.strftime("%H:%M:%S"), "UTC; file modificato", r.headers.get("last-modified"), "stazioni", len(F))
    if primo:
        for k in ("temperature", "humidity", "wind", "precipitation", "snowgauge"):
            a = [f["properties"][k]["data"] for f in F if (f["properties"].get(k) or {}).get("data")]; print(k, len(a), "stazioni; voci", collections.Counter(map(len, a)).most_common(3), json.dumps(a[0][-2:])[:260] if a else "")
    dirette = [s for s in q.json()["rete"] if "METEOTRENTINO" in (s.get("Strumentazione") or "").upper()]; righe = []
    for s in dirette:
        la, lo, z = num(s["Lat"]), num(s["Long"]), num(s["Altezza"]); b = None
        for f in F:
            p = f["properties"]; x, y = map(float, f["geometry"]["coordinates"][:2]); d = math.hypot((y - la) * 111.2, (x - lo) * 77.4)
            if (d < .25 and abs(float(p["elevation"]) - z) < 60) or (d < 4 and ch(p["staz"]) == ch(s["Paese"])): b = p; break
        if not b: print("  senza riscontro:", s["Paese"]); continue
        g, me, a = map(int, s["Giorno"].split("/")); o, mi = map(int, re.split("[.:]", s["Ora"])); t4 = dt.datetime(2000 + a, me, g, o, mi, tzinfo=dt.timezone(dt.timedelta(hours=1)))
        per = {k: {dt.datetime.fromisoformat(re.sub(r"([+-]\d\d)$", r"\1:00", e["datetime"])): e for e in (b.get(k) or {}).get("data", [])} for k in ("temperature", "humidity", "wind")}; T = per["temperature"]
        if not T: continue
        u = max(T); e, h, v = T.get(t4), per["humidity"].get(t4), per["wind"].get(t4); righe.append(((u - t4).total_seconds() / 60, None if not e or num(s["T"]) is None else num(e["avg"]) - num(s["T"]), None if not h or num(s["UR"]) is None else num(h["avg"]) - num(s["UR"]), None if not v or num(s["WIND"]) is None else num(v["avg"]) * 3.6 - num(s["WIND"]), None if not v or num(s["RAFF"]) is None else num(v["max"]) * 3.6 - num(s["RAFF"]), (adesso - u).total_seconds() / 60, (adesso - t4).total_seconds() / 60, s["Paese"]))
    med = lambda l: sorted(l)[len(l) // 2] if l else None
    print("in tutte e due:", len(righe), "| minuti di vantaggio del file", collections.Counter(round(x[0]) for x in righe).most_common(6)); print("eta mediana: file %.0f min, Meteo4 %.0f min" % (med([x[5] for x in righe]), med([x[6] for x in righe])))
    for i, n in ((1, "T"), (2, "UR"), (3, "vento km/h"), (4, "raffica km/h")):
        d = [(x[i], x[7]) for x in righe if x[i] is not None]; print("  a parita di ora,", n, ":", len(d), "confronti, uguali", sum(abs(x) < .11 if i != 2 else abs(x) < 1.01 for x, _ in d), "scarto massimo", max(d, key=lambda x: abs(x[0])) if d else None)
    sys.stdout.flush()
for i in range(3):
    giro(i == 0)
    if i < 2: time.sleep(420)
