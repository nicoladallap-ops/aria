"""Previsione al suolo per le 24 ore: piu' modelli, pesati ora per ora con gli errori che hanno fatto alle stazioni (come per la quota neve).

Scrive sito/dati/futuro.bin: per ogni ora temperatura (portata alla quota del terreno RUC), vapore, vento a 10 m e nuvole della miscela.
Gli errori di partenza stanno in modelli.json, misurati sulle previsioni dei giorni scorsi; a ogni giro si aggiornano confrontando con
le stazioni quello che ogni corsa aveva previsto per adesso."""
import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import fredde as ZF
import modelli as MO
import scarica_sfondo as SF
from scarica_sfondo import G, USCITA, scrivi

UTC = timezone.utc; QUI = Path(__file__).resolve().parent.parent; DATI = USCITA.parent; CACHE = Path(os.environ.get("ARIA_CACHE", QUI / "cache"))
VAR = ["temperature_2m", "relative_humidity_2m", "cloud_cover", "wind_u_component_10m", "wind_v_component_10m", "wind_speed_10m", "wind_direction_10m"]
GRAD = .0055                                    # °C/m per portare la temperatura da una quota di terreno all'altra
FASCE = [3, 6, 12, 18, 30]                      # ore di anticipo: fino a 3, 6, 12, 18, oltre
MEMORIA, PASSO = 60., .2                        # ogni confronto nuovo conta 0,2; quelli vecchi pesano sempre meno (circa 6 giorni)
ESP = {"T": 4, "Q": 4, "V": 2}                 # quanto si premia chi sbaglia meno: provato su 20 partenze dal 17 al 22 dicembre 2026
fascia = lambda h: next(i for i, f in enumerate(FASCE) if h <= f or i == len(FASCE) - 1)
saturo = lambda t: 6.112 * np.exp(17.67 * t / (t + 243.5))
pressione = lambda z: 1013.25 * (1 - 2.25577e-5 * z) ** 5.25588
vapore = lambda e, p: 622 * e / (p - .378 * e)
data = lambda s: datetime.strptime(s, "%Y%m%d%H").replace(tzinfo=UTC)


def riduci(d, hs, zr):
    """Dai campi di un modello a quello che serve: temperatura alla quota RUC, vapore, vento, nuvole."""
    T = d["temperature_2m"] + GRAD * (hs - zr); q = np.minimum(vapore(d["relative_humidity_2m"].clip(1, 100) / 100 * saturo(d["temperature_2m"]), pressione(hs)), vapore(saturo(T), pressione(zr)))
    if "wind_u_component_10m" in d: U, V = d["wind_u_component_10m"], d["wind_v_component_10m"]
    else: r = np.radians(d["wind_direction_10m"]); U, V = -d["wind_speed_10m"] * np.sin(r), -d["wind_speed_10m"] * np.cos(r)
    return {"T": T, "Q": q, "U": U, "V": V, "N": d.get("cloud_cover", np.full_like(T, 50.)).clip(0, 100)}


def dwd(m, ore, zr):
    """ICON-D2 e ICON-D2-RUC dal servizio del DWD: una corsa ogni 3 ore. Stessa griglia e stesso terreno."""
    fino = 27 if "ruc" in m else 48
    for c in [c for c in reversed(SF.corse(m)) if int(c[-2:]) % 3 == 0][:4]:
        rif = datetime.strptime(c, "%Y-%m-%dT%H").replace(tzinfo=UTC); ult = min(fino, int((ore[-1] - rif).total_seconds() // 3600))
        if SF.esiste(SF.url(m, "T_2M", c, ult)) and SF.esiste(SF.url(m, "CLCT", c, ult)): break
    else: raise RuntimeError("nessuna corsa pronta")
    gr = SF.Griglia(m, c, CACHE); dove = CACHE / "modelli" / m.replace("-", "_") / f"{rif:%Y%m%d%H}"; dove.mkdir(parents=True, exist_ok=True); out, manca = {}, []
    for t in ore:
        h = int((t - rif).total_seconds() // 3600); f = dove / f"{t:%Y%m%d%H}.npz"
        if h < 0 or h > fino: continue
        if f.exists():
            with np.load(f) as d: out[t] = {k: d[k].astype(np.float32) for k in d.files}
        else: manca.append((t, h))
    def una(l):
        (t, h), p = l
        try: return t, p, gr.porta(SF.grib(SF.prendi(SF.url(m, p, c, h)))).ravel()
        except FileNotFoundError: return t, p, None
    X = {}
    with ThreadPoolExecutor(14) as ex:
        for t, p, v in ex.map(una, [(a, p) for a in manca for p in ("T_2M", "TD_2M", "U_10M", "V_10M", "CLCT")]): X.setdefault(t, {})[p] = v
    for t, d in X.items():
        if any(v is None for v in d.values()): continue
        T = d["T_2M"] - 273.15; out[t] = r = {k: v.astype(np.float32) for k, v in {"T": T, "Q": vapore(saturo(np.minimum(T, d["TD_2M"] - 273.15)), pressione(zr)), "U": d["U_10M"], "V": d["V_10M"], "N": d["CLCT"].clip(0, 100)}.items()}; np.savez_compressed(dove / f"{t:%Y%m%d%H}.npz", **{k: v.astype(np.float16) for k, v in r.items()})
    return rif, out


def pesi(E, h, nome):
    """Pesi dei modelli: chi sbaglia meno pesa molto di piu'; l'errore e' quello all'anticipo vero di ognuno (h = ore dalla sua corsa: chi e' uscito prima pesa meno)."""
    w = np.array([1 / max(.02, E["errori"].get(m, {}).get(nome, [[0, 9.]] * len(FASCE))[fascia(x)][1]) for m, x in h.items()]) ** ESP[nome]; return w / w.sum()


def stazioni():
    """Ultima fotografia delle stazioni (l'ha salvata il giro precedente)."""
    f = sorted((DATI / "stazioni").glob("*.json"))
    if not f: return None
    j = json.loads(f[-1].read_text()); return j["t"] / 1000, [x for x in j["st"] if x.get("T") is not None and x.get("lat") and -40 < x["T"] < 46]


def impara(E, nomi, zr):
    """Confronta con le ultime letture quello che ogni corsa aveva previsto per quell'ora."""
    r = stazioni()
    if not r or r[0] <= E.get("ultima", 0) + 1500: return 0
    t, st = r; ora = datetime.fromtimestamp(t, UTC); la, lo, z, T = (np.array([s[c] for s in st], float) for c in ("lat", "lon", "z", "T")); x = (lo - G["lon0"]) / G["dlon"]; y = (la - G["lat0"]) / G["dlat"]; ok = (x > 1) & (y > 1) & (x < G["nx"] - 2) & (y < G["ny"] - 2)
    i, j = np.floor(x).astype(int).clip(0, G["nx"] - 2), np.floor(y).astype(int).clip(0, G["ny"] - 2); a, b = x - i, y - j; k = j * G["nx"] + i; nx = G["nx"]; nel = lambda v: (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + nx] * (1 - a) + v[k + nx + 1] * a) * b
    num = lambda c: np.array([s[c] if s.get(c) is not None else np.nan for s in st], float); zs = nel(zr); ok &= np.abs(zs - z) < 350; q = vapore(num("UR").clip(1, 100) / 100 * saturo(T), pressione(z)); W, gr = num("W") / 3.6, np.radians(num("gr")); u, v = (np.where(W < .15, 0, -W * f(gr)) for f in (np.sin, np.cos)); uff = np.array([bool(s.get("uff")) for s in st]); t0 = ora.replace(minute=0, second=0, microsecond=0); w = (ora - t0).total_seconds() / 3600; n = 0; fresche = {}
    for m in nomi:
        for c in sorted((CACHE / "modelli" / m).glob("??????????")):
            h = (ora - data(c.name)).total_seconds() / 3600; f = [c / f"{t0 + timedelta(hours=o):%Y%m%d%H}.npz" for o in (0, 1)]
            if h < 1 or not all(p.exists() for p in f): continue
            A, B = ({k_: d[k_].astype(np.float32) for k_ in d.files} for d in map(np.load, f)); X = {k_: nel(A[k_] + w * (B[k_] - A[k_])) for k_ in "TQUVN"}
            if h >= 2: fresche[m] = (h, X)                      # la corsa piu' recente uscita da almeno 2 ore
            for nome, d in {"T": (X["T"] + GRAD * (zs - z) - T)[ok], "Q": (X["Q"] - q)[ok], "V": np.hypot(X["U"] - u, X["V"] - v)[ok & uff]}.items():
                d = d[np.isfinite(d)]
                if d.size < 60: continue
                l = np.percentile(np.abs(d), 97); ms = float(np.mean(np.clip(d, -l, l) ** 2)); s = E["errori"].setdefault(m, {}).setdefault(nome, [[0, 9.] for _ in FASCE])[fascia(h)]; s[0] = round(min(MEMORIA, s[0] + PASSO), 1); s[1] = round(s[1] + (ms - s[1]) * PASSO / s[0], 4); n += 1
    if len(fresche) >= 3:                                       # e le zone fredde: quanto manca alla miscela per arrivare alle stazioni
        ms = list(fresche); p = {c: pesi(E, {m: fresche[m][0] for m in ms}, c) for c in "TQV"}; mis = lambda c, chi: sum(a * fresche[m][1][c] for a, m in zip(p[chi], ms)); nan = lambda v: np.where(ok, v, np.nan)
        try: ZF.impara(E, nan(T - mis("T", "T") - GRAD * (zs - z)), ZF.sporge(ZF.leggi(la, lo), z - zs), z, mis("N", "Q"), np.hypot(mis("U", "V"), mis("V", "V")), ZF.sole(ora, la, lo), t)
        except Exception as e: print(f"  zone fredde: {type(e).__name__} {str(e)[:140]}")
    E["ultima"] = t; return n


def principale(ore_avanti=26):
    t0 = time.time(); adesso = datetime.now(UTC).replace(minute=0, second=0, microsecond=0); base = json.loads((QUI / "modelli.json").read_text()); f_e = DATI / "modelli.json"; E = json.loads(f_e.read_text()) if f_e.exists() else base
    if E.get("v") != base["v"]: E = base
    with np.load(CACHE / "quote_icon-d2-ruc.npz") as d: zr = d["zs"].astype(np.float32).ravel()
    ore = [adesso + timedelta(hours=h) for h in range(-1, ore_avanti)]; D, rif = {}, {}
    for m in base["scelti"]:
        try: r, d = dwd(m.replace("_", "-"), ore, zr) if m.startswith("icon_d2") else MO.scarica(m, VAR, ore, G, CACHE, lambda c, hs: riduci(c, hs, zr))
        except Exception as e: print(f"  {m}: {type(e).__name__} {str(e)[:140]}"); continue
        if len(d) < 6 or (adesso - r).total_seconds() > 30 * 3600: print(f"  {m}: corsa {r:%d/%m %H}Z non utile"); continue
        D[m], rif[m] = d, r; print(f"  {m}: corsa {r:%d/%m %H}Z, {len(d)} ore, {time.time() - t0:.0f} s")
    if len(D) < 2: print("troppo pochi modelli"); return 1
    n = impara(E, list(base["scelti"]), zr); out, tab, forma = [], {m: [] for m in D}, (G["ny"], G["nx"]); tenute = [t for t in ore if sum(t in d for d in D.values()) >= 2]
    for i, t in enumerate(tenute):
        ms = [m for m in D if t in D[m]]; h = {m: (t - rif[m]).total_seconds() / 3600 for m in ms}
        peso = {k: pesi(E, h, k) for k in "TQV"}
        for nome, chi in (("T", "T"), ("Q", "Q"), ("U", "V"), ("V", "V"), ("N", "Q")): out.append((nome, i, sum(a * D[m][t][nome] for a, m in zip(peso[chi], ms)).reshape(forma).astype(np.float64), False))
        for m in D: tab[m].append(round(float(peso["T"][ms.index(m)]), 3) if m in ms else 0)
    creato = datetime.now(UTC); k = scrivi(DATI / "futuro.bin", {"tipo": "miscela", "creato": f"{creato:%Y-%m-%dT%H:%MZ}", "griglia": G, "ore": [f"{t:%Y-%m-%dT%H:%MZ}" for t in tenute], "modelli": {m: f"{rif[m]:%Y-%m-%dT%H:%MZ}" for m in D}, "pesi": tab, "fredde": ZF.numeri(E)}, out)
    f_e.write_text(json.dumps(E)); (DATI / "futuro.json").write_text(json.dumps({"creato": int(creato.timestamp() * 1000), "modelli": {m: [f"{rif[m]:%Y-%m-%dT%H:%MZ}", [round(s[1] ** .5, 2) for s in E["errori"].get(m, {}).get("T", [])], [tab[m][min(len(tab[m]) - 1, h + 1)] for h in (3, 12, 24)]] for m in D}}))
    # si tengono solo le ore ancora da verificare
    for f in (CACHE / "modelli").glob("*/*/*.npz"):
        if data(f.name[:10]) < adesso - timedelta(hours=2): f.unlink()
    for c in (CACHE / "modelli").glob("*/*"):
        if not any(c.iterdir()): c.rmdir()
    print(f"  miscela: {len(tenute)} ore, {len(D)} modelli, {k // 1024} kB, {n} confronti, zone fredde {ZF.numeri(E)}, {time.time() - t0:.0f} s"); return 0


if __name__ == "__main__": sys.exit(principale())
