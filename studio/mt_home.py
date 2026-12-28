"""Il file della mappa di Meteotrentino (dati aperti, CC BY 4.0): ogni quanto si aggiorna, quanto indietro vanno le piogge, intestazioni."""
import collections, json, time, requests
U = "https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json"; H = {"user-agent": "aria studio (github.com/nicoladallap-ops/aria, poche richieste)", "Origin": "https://nicoladallap-ops.github.io"}
r = requests.get(U, headers=H, timeout=40); print(r.status_code, len(r.content), {k: v for k, v in r.headers.items() if k.lower() in ("last-modified", "date", "cache-control", "access-control-allow-origin", "etag", "server", "age", "x-cache")}); j = r.json(); F = j["features"]; print(len(F), "stazioni")
for k in ("temperature", "humidity", "wind", "precipitation", "snowgauge"):
    a = [f["properties"][k]["data"] for f in F if (f["properties"].get(k) or {}).get("data")]; print(k, len(a), "stazioni; voci", collections.Counter(len(x) for x in a).most_common(4), "ultima ora", collections.Counter(x[-1].get("datetime") for x in a).most_common(4), "prima", collections.Counter(x[0].get("datetime") for x in a).most_common(2)); print("   esempio", json.dumps(a[0][:2])[:300], "...", json.dumps(a[0][-2:])[:300])
print({k: (v if not isinstance(v, (dict, list)) else type(v).__name__) for k, v in F[0]["properties"].items()})
p = [f["properties"]["name"] if "name" in f["properties"] else f["properties"].get("staz") for f in F]; print([x for x in p if x and "ergine" in x])
v = r.headers.get("last-modified"); print(time.strftime("%H:%M:%S", time.gmtime()), "modificato", v)
for i in range(16):
    time.sleep(60); h = requests.head(U, headers=H, timeout=40); m = h.headers.get("last-modified")
    if m != v: v = m; j = requests.get(U, headers=H, timeout=40).json(); print(time.strftime("%H:%M:%S", time.gmtime()), "modificato", m, "ultime", collections.Counter(f["properties"]["temperature"]["data"][-1]["datetime"] for f in j["features"] if (f["properties"].get("temperature") or {}).get("data")).most_common(3), flush=True)
print("fine", time.strftime("%H:%M:%S", time.gmtime()))
