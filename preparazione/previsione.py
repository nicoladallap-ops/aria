"""Previsione al suolo per le 24 ore: piu' modelli, pesati ora per ora con gli errori che hanno fatto alle stazioni (come per la quota neve).

Scrive sito/dati/futuro.bin: per ogni ora temperatura (portata alla quota del terreno RUC), vapore, vento a 10 m e nuvole della miscela.
Gli errori di partenza stanno in modelli.json (misurati sulle previsioni di una settimana); a ogni giro si aggiornano confrontando con
le stazioni quello che ogni corsa aveva previsto per adesso."""
import json, os, sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
import modelli as MO
from scarica_sfondo import G, USCITA, scrivi

UTC = timezone.utc; QUI = Path(__file__).resolve().parent.parent; DATI = USCITA.parent; CACHE = Path(os.environ.get("ARIA_CACHE", QUI / "cache"))
VAR = ["temperature_2m", "relative_humidity_2m", "cloud_cover", "cloud_cover_low", "wind_u_component_10m", "wind_v_component_10m", "wind_speed_10m", "wind_direction_10m"]
GRAD = .0055                                    # °C/m per portare la temperatura da una quota di terreno all'altra
FASCE = [3, 6, 12, 18, 30]                      # ore di anticipo: fino a 3, 6, 12, 18, oltre
MEMORIA = 400.                                  # confronti che contano: quelli vecchi pesano sempre meno
fascia = lambda h: next(i for i, f in enumerate(FASCE) if h <= f or i == len(FASCE) - 1)
saturo = lambda t: 6.112 * np.exp(17.67 * t / (t + 243.5))
pressione = lambda z: 1013.25 * (1 - 2.25577e-5 * z) ** 5.25588


def terreno():
    """Quota del terreno RUC sulla griglia (salvata insieme alle quote dei livelli)."""
    with np.load(CACHE / "quote_icon-d2-ruc.npz") as d: return d["zs"].astype(np.float32).ravel()


def campi(d, hs, zr):
    """Dai campi di un modello a temperatura alla quota RUC, vapore, vento, nuvole."""
    T = d["temperature_2m"] + GRAD * (hs - zr); p = pressione(zr); e = d["relative_humidity_2m"].clip(1, 100) / 100 * saturo(d["temperature_2m"]); q = 622 * e / (pressione(hs) - .378 * e); q = np.minimum(q, 622 * saturo(T) / (p - .378 * saturo(T)))
    if "wind_u_component_10m" in d: U, V = d["wind_u_component_10m"], d["wind_v_component_10m"]
    else: r = np.radians(d["wind_direction_10m"]); U, V = -d["wind_speed_10m"] * np.sin(r), -d["wind_speed_10m"] * np.cos(r)
    f = 1 / 3.6 if False else 1.; N = d.get("cloud_cover", d.get("cloud_cover_low", np.full_like(T, 50.))); return {"T": T, "Q": q, "U": U * f, "V": V * f, "N": N.clip(0, 100)}


def pesi(E, modelli, nome, h):
    """Peso di ogni modello: inverso del suo errore quadratico medio a quell'anticipo."""
    k = fascia(h); m = np.array([E["errori"].get(x, {}).get(nome, [[0, 9.]] * len(FASCE))[k][1] for x in modelli]); w = 1 / np.maximum(m, .05); return w / w.sum()


def stazioni():
    """Ultima fotografia delle stazioni (l'ha salvata il giro precedente)."""
    f = sorted((DATI / "stazioni").glob("*.json"));
    if not f: return None
    j = json.loads(f[-1].read_text()); s = [x for x in j["st"] if x.get("T") is not None and x.get("lat") and -40 < x["T"] < 46]; return j["t"] / 1000, s


def impara(E, corse, zr, visti):
    """Confronta quello che ogni corsa aveva previsto per l'ora delle ultime letture con le letture."""
    r = stazioni()
    if not r or r[0] <= E.get("ultima", 0) + 1500: return 0
    t, st = r; ora = datetime.fromtimestamp(t, UTC); la = np.array([s["lat"] for s in st]); lo = np.array([s["lon"] for s in st]); x = (lo - G["lon0"]) / G["dlon"]; y = (la - G["lat0"]) / G["dlat"]; ok = (x > 1) & (y > 1) & (x < G["nx"] - 2) & (y < G["ny"] - 2)
    i, j = np.floor(x).astype(int).clip(0, G["nx"] - 2), np.floor(y).astype(int).clip(0, G["ny"] - 2); a, b = x - i, y - j; k = j * G["nx"] + i; st_ = lambda v: (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + G["nx"]] * (1 - a) + v[k + G["nx"] + 1] * a) * b
    z = np.array([s["z"] for s in st], float); zs = st_(zr); ok &= np.abs(zs - z) < 350; T = np.array([s["T"] for s in st], float); UR = np.array([s.get("UR") or np.nan for s in st], float); e = UR.clip(1, 100) / 100 * saturo(T); q = 622 * e / (pressione(z) - .378 * e); W = np.array([s["W"] / 3.6 if s.get("W") is not None else np.nan for s in st], float); gr = np.radians([s.get("gr") if s.get("gr") is not None else np.nan for s in st]); uff = np.array([bool(s.get("uff")) for s in st]); u = np.where(W < .15, 0, -W * np.sin(gr)); v = np.where(W < .15, 0, -W * np.cos(gr)); n = 0
    for m, hs in corse.items():
        for c in sorted((CACHE / "modelli" / m).glob("??????????")):
            rif = datetime.strptime(c.name, "%Y%m%d%H").replace(tzinfo=UTC); h = (ora - rif).total_seconds() / 3600; t0 = ora.replace(minute=0, second=0, microsecond=0); f0, f1 = c / f"{t0:%Y%m%d%H}.npz", c / f"{t0 + timedelta(hours=1):%Y%m%d%H}.npz"
            if h < 1 or not (f0.exists() and f1.exists()): continue
            w = (ora - t0).total_seconds() / 3600; A, B = (campi({k_: d[k_].astype(np.float32) for k_ in d.files}, hs, zr) for d in (np.load(f0), np.load(f1))); X = {k_: st_(A[k_] + w * (B[k_] - A[k_])) for k_ in "TQUV"}; er = {"T": (X["T"] + GRAD * (zs - z) - T)[ok], "Q": (X["Q"] - q)[ok], "V": np.hypot(X["U"] - u, X["V"] - v)[ok & uff]}
            for nome, d in er.items():
                d = d[np.isfinite(d)]
                if d.size < 60: continue
                lim = np.percentile(np.abs(d), 97); ms = float(np.mean(np.clip(d, -lim, lim) ** 2)); s = E["errori"].setdefault(m, {}).setdefault(nome, [[0, 9.] for _ in FASCE])[fascia(h)]; peso = 1.; s[0] = min(MEMORIA, s[0] + peso); s[1] = round(s[1] + (ms - s[1]) * peso / s[0], 4); n += 1
    E["ultima"] = t; return n


def principale(ore_avanti=26):
    t0 = time.time(); adesso = datetime.now(UTC).replace(minute=0, second=0, microsecond=0); file_e = DATI / "modelli.json"; base = json.loads((QUI / "modelli.json").read_text()); E = json.loads(file_e.read_text()) if file_e.exists() else base
    if E.get("v") != base["v"]: E = base
    scelti = base["scelti"]; zr = terreno(); ore = [adesso + timedelta(hours=h) for h in range(-1, ore_avanti)]; D, corse, rif = {}, {}, {}
    for m in scelti:
        try: r, hs, d = MO.scarica(m, VAR, ore, G, CACHE)
        except Exception as e: print(f"  {m}: {type(e).__name__} {str(e)[:120]}"); continue
        if len(d) < 6 or (adesso - r).total_seconds() > 30 * 3600: continue
        D[m], corse[m], rif[m] = {t: campi(c, hs, zr) for t, c in d.items()}, hs, r; print(f"  {m}: corsa {r:%d/%m %H}Z, {len(d)} ore")
    if len(D) < 2: print("troppo pochi modelli"); return 1
    n = impara(E, corse, zr, None); out, tab, ny, nx = [], {m: [] for m in D}, G["ny"], G["nx"]; tenute = [t for t in ore if sum(t in d for d in D.values()) >= 2]
    for i, t in enumerate(tenute):
        ms = [m for m in D if t in D[m]]; W = {k: pesi(E, ms, k, (t - adesso).total_seconds() / 3600 + 0) for k in "TQV"}
        for nome, chi in (("T", "T"), ("Q", "Q"), ("U", "V"), ("V", "V"), ("N", "Q")):
            w = pesi(E, ms, chi, max(0, (t - adesso).total_seconds() / 3600)); out.append((nome, i, sum(a * D[m][t][nome] for a, m in zip(w, ms)).reshape(ny, nx).astype(np.float64), False))
        for m in D: tab[m].append(round(float(W["T"][ms.index(m)]), 3) if m in ms else 0)
    peso = scrivi(DATI / "futuro.bin", {"tipo": "miscela", "creato": f"{datetime.now(UTC):%Y-%m-%dT%H:%MZ}", "griglia": G, "ore": [f"{t:%Y-%m-%dT%H:%MZ}" for t in tenute], "modelli": {m: f"{rif[m]:%Y-%m-%dT%H:%MZ}" for m in D}, "pesi": tab}, out)
    file_e.write_text(json.dumps(E)); limite = adesso - timedelta(hours=54)
    for m in (CACHE / "modelli").glob("*"):
        for c in m.glob("??????????"):
            if datetime.strptime(c.name, "%Y%m%d%H").replace(tzinfo=UTC) < limite:
                for f in c.glob("*"): f.unlink()
                c.rmdir()
    print(f"  miscela: {len(tenute)} ore, {len(D)} modelli, {peso // 1024} kB, {n} confronti, {time.time() - t0:.0f} s"); return 0


if __name__ == "__main__": sys.exit(principale())
