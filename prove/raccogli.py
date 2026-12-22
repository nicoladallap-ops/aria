"""Raccoglie le ultime 24 ore vere (ICON-RUC in 3D e stazioni con il vento) per provare il motore. Uso interno."""
import json, os, re, sys, time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "preparazione"))
import scarica_sfondo as S
OUT = Path(os.environ.get("USCITA", "raccolta")); OUT.mkdir(parents=True, exist_ok=True)
ora = lambda t: t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
def num(x):
    try: v = float(str(x).replace(",", "."))
    except (TypeError, ValueError): return None
    return v if v == v else None
def get(u, **k):
    for i in range(3):
        try:
            r = S.sess.get(u, timeout=60, **k)
            if r.ok: return r
        except Exception as e: err = e
        time.sleep(2)
    return None
def dentro(la, lo): return la and lo and 44.72 < la < 47.14 and 10.32 < lo < 13.17

def meteotrentino():
    B = "https://dati.meteotrentino.it/service.asmx"; nome = lambda t: t.rsplit("}", 1)[-1]; r = get(f"{B}/getListOfMeteoStations"); out = {}
    if not r: print("meteotrentino: elenco non letto"); return out
    st = []
    for el in ET.fromstring(r.content).iter():
        if nome(el.tag) == "pointOfMeasureInfo":
            d = {nome(f.tag): (f.text or "").strip() for f in el}; la, lo, z = num(d.get("latitude")), num(d.get("longitude")), num(d.get("elevation"))
            if dentro(la, lo) and not d.get("enddate"): st.append((d["code"], d.get("name"), la, lo, z))
    print("meteotrentino stazioni", len(st)); mostrato = []
    def una(s):
        r = get(f"{B}/getLastDataOfMeteoStation", params={"codice": s[0]}); o = {}
        if not r: return s, o
        if not mostrato: mostrato.append(1); (OUT / "esempio_mt.xml").write_bytes(r.content[:6000])
        for el in ET.fromstring(r.content).iter():
            f = {nome(x.tag): (x.text or "").strip() for x in el}
            if "date" not in f: continue
            t = f["date"]; t = re.sub(r"([+-]\d\d)$", r"\1:00", t)
            try: t = datetime.fromisoformat(t)
            except ValueError: continue
            if t.tzinfo is None: t = t.replace(tzinfo=timezone(timedelta(hours=1)))
            o.setdefault(ora(t), {}).update({nome(el.tag) + "." + k: num(v) for k, v in f.items() if k != "date" and num(v) is not None})
        return s, o
    with ThreadPoolExecutor(6) as ex:
        for s, o in ex.map(una, st):
            if o: out[s[0]] = {"rete": "MT", "nome": s[1], "lat": s[2], "lon": s[3], "z": s[4], "oss": o}
    return out

def bolzano():
    B = "https://geoservices.buergernetz.bz.it/services/meteo/v1"; r, q = get(f"{B}/stations"), get(f"{B}/sensors"); out = {}
    if not r or not q: print("bolzano: non letto"); return out
    sens = {}
    for s in q.json(): sens.setdefault(str(s["SCODE"]), set()).add(s["TYPE"])
    st = []
    for f in r.json()["features"]:
        p = f["properties"]; la, lo, z = num(p["LAT"]), num(p["LONG"]), num(p["ALT"])
        if dentro(la, lo): st.append((str(p["SCODE"]), p.get("NAME_I") or p.get("NAME_D"), la, lo, z))
    print("bolzano stazioni", len(st), "sensori", sorted(set().union(*sens.values())))
    loc = timezone(timedelta(hours=1)); a = datetime.now(loc); da = a - timedelta(hours=26)
    def una(l):
        s, c = l; r = get(f"{B}/timeseries", params={"station_code": s[0], "sensor_code": c, "output_format": "JSON", "date_from": da.strftime("%Y%m%d%H%M"), "date_to": a.strftime("%Y%m%d%H%M")})
        try: return s, c, r.json() if r else []
        except ValueError: return s, c, []
    lav = [(s, c) for s in st for c in ("LT", "LF", "WG", "WR", "WG.BOE", "LD.RED") if c in sens.get(s[0], ())]
    with ThreadPoolExecutor(6) as ex:
        for s, c, serie in ex.map(una, lav):
            d = out.setdefault(s[0], {"rete": "BZ", "nome": s[1], "lat": s[2], "lon": s[3], "z": s[4], "oss": {}})
            for v in serie:
                m = re.match(r"(\d{4}-\d\d-\d\dT\d\d:\d\d)", str(v.get("DATE")))
                if m and num(v.get("VALUE")) is not None: d["oss"].setdefault(ora(datetime.fromisoformat(m[1]).replace(tzinfo=loc)), {})[c] = num(v["VALUE"])
    return {k: v for k, v in out.items() if v["oss"]}

def arpav():
    B = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi"; out, codici = {}, {}
    def chiedi(c, o):
        r = get(B, params={"rete": "MGRAMMI", "coordcd": c, "orario": -o})
        try: return (r.json().get("data") or []) if r else []
        except ValueError: return []
    with ThreadPoolExecutor(8) as ex:
        for c, d in zip(range(1, 120), ex.map(lambda c: chiedi(c, 1), range(1, 120))):
            if d: codici[c] = (d[0].get("nome_sensore") or d[0].get("descrizione") or str({k: d[0][k] for k in list(d[0])[:14]}), len(d)); 
    print("arpav codici:", codici); (OUT / "arpav_codici.json").write_text(json.dumps(codici, ensure_ascii=False))
    vuoi = [c for c, (n, k) in codici.items() if re.search(r"vent|temper.*2|umid|direz|raff", str(n), re.I)] or [18, 19]
    print("arpav scelti:", {c: codici.get(c) for c in vuoi})
    with ThreadPoolExecutor(8) as ex:
        lav = [(c, o) for c in vuoi for o in range(0, 24)]
        for (c, o), righe in zip(lav, ex.map(lambda l: chiedi(*l), lav)):
            for x in righe:
                la, lo, z, v = num(x.get("latitudine")), num(x.get("longitudine")), num(x.get("quota")), num(x.get("valore"))
                try: t = datetime.fromisoformat(str(x.get("dataora"))).replace(tzinfo=timezone(timedelta(hours=1)))
                except ValueError: continue
                if dentro(la, lo): out.setdefault(str(x["codice_stazione"]), {"rete": "ARPAV", "nome": x.get("nome_stazione"), "lat": la, "lon": lo, "z": z, "oss": {}})["oss"].setdefault(ora(t), {})[str(c)] = v if v is not None else x.get("valore")
    return out

def meteo4():
    for u in ("https://www.meteo4.com/stazioni/rete/MappaLeaflet/online_json.json", "https://meteo4-proxy.paolo-pao71.workers.dev/"):
        r = get(u)
        try:
            if r: j = r.json(); print("meteo4", u, len(j["rete"])); return {"letto": ora(datetime.now(timezone.utc)), "rete": [{k: s.get(k) for k in ("ID", "Paese", "Provincia", "Lat", "Long", "Altezza", "Strumentazione", "Ora", "Giorno", "T", "UR", "PR", "RAIN", "RAINR", "WIND", "RAFF", "WIND_DIR")} for s in j["rete"]]}
        except (ValueError, KeyError) as e: print("meteo4", u, e)
    return {}

def ventose(files, soglia=3.0):
    """Ore delle ultime 24 in cui almeno una stazione ufficiale su cinque supera la soglia (m/s): sono quelle utili per imparare il vento."""
    v = {}
    for f in files:
        for s in json.loads(f.read_text()).values():
            for t, o in s["oss"].items():
                if not t.endswith(":00Z"): continue
                w = o.get("wind10m.speed_value", o.get("WG")); w = json.loads(o["12"]).get("VELOCITA") if w is None and isinstance(o.get("12"), str) else w
                if w is not None: v.setdefault(t, []).append(w)
    return sorted(t for t, l in v.items() if len(l) > 60 and sorted(l)[int(.8 * len(l))] >= soglia)

if __name__ == "__main__":
    adesso = datetime.now(timezone.utc)
    if "--ventose" in sys.argv: OUT = OUT / f"{adesso:%Y%m%d}"; OUT.mkdir(parents=True, exist_ok=True)
    for f, n in ((meteo4, "meteo4"), (meteotrentino, "mt"), (bolzano, "bz"), (arpav, "arpav")):
        try: d = f()
        except Exception as e: print(n, "errore", type(e).__name__, e); continue
        (OUT / f"{n}_{adesso:%Y%m%d%H%M}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"))); print(n, len(d))
    if "--solo-stazioni" in sys.argv: sys.exit()
    scelte = None
    if "--ventose" in sys.argv:
        scelte = ventose([f for f in OUT.glob("*.json") if f.name.split("_")[0] in ("mt", "bz", "arpav") and "codici" not in f.name]); print("ore ventose:", scelte)
        if len(scelte) < 3:
            import shutil; shutil.rmtree(OUT); print("giornata calma: non serve tenerla"); sys.exit()
        scelte = set(scelte[:: max(1, len(scelte) // 9)])
    S.USCITA = OUT / "sfondo"; S.USCITA.mkdir(exist_ok=True); cart = Path("cache"); m = "icon-d2-ruc"; tutte = S.corse(m, "V_10M"); print("corse RUC", len(tutte), tutte[0], tutte[-1])
    gr = S.Griglia(m, tutte[-2], cart); liv, z = S.quote_livelli(m, tutte[-2], gr, cart); print("livelli", liv, [round(float(x.mean())) for x in z])
    ogni = int(os.environ.get("OGNI", "1"))
    for c in tutte[-2::-ogni]:
        if scelte is not None and (datetime.strptime(c, "%Y-%m-%dT%H") + timedelta(hours=1)).strftime("%Y-%m-%dT%H:00Z") not in scelte: continue
        t = time.time()
        try: S.una_ora(m, c, 1, gr, liv, z); print("   ", round(time.time() - t), "s")
        except Exception as e: print("  corsa", c, type(e).__name__, e)
