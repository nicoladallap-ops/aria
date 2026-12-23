"""Una volta al giorno aggiunge al progetto gli errori medi del giorno prima: serve a vedere se si migliora, e tiene acceso l'aggiornamento."""
import json, math, subprocess, datetime as D
from pathlib import Path
Q = Path(__file__).resolve().parent.parent; f = Q / "registro_errori.csv"; ieri = (D.datetime.now(D.timezone.utc) - D.timedelta(days=1)).date()
if f.exists() and str(ieri) in f.read_text(): raise SystemExit
r = [x for x in json.loads((Q / "sito/dati/storico.json").read_text()) if D.datetime.fromtimestamp(x["t"] / 1000, D.timezone.utc).date() == ieri]
if len(r) < 6: raise SystemExit
m = lambda c, i: f"{math.sqrt(sum(x[c][i] ** 2 for x in r) / len(r)):.2f}"
if not f.exists(): f.write_text("giorno;giri;T_modello;T_stazioni;T_aria;q_modello;q_stazioni;q_aria;V_modello;V_stazioni;V_aria;V_calma;V_senza_flusso;V_con_flusso\n")
with f.open("a") as h: h.write(";".join([str(ieri), str(len(r))] + [m("T", i) for i in range(3)] + [m("q", i) for i in range(3)] + [m("V", i) for i in range(6)]) + "\n")
import shutil
for n in ("qualita.json", "modelli.json"):          # quello che si è imparato su stazioni e modelli non va perso
    if (Q / "sito/dati" / n).exists(): shutil.copy(Q / "sito/dati" / n, Q / n)
def g(*a): return subprocess.run(["git", *a], cwd=Q).returncode
g("config", "user.name", "github-actions[bot]"); g("config", "user.email", "41898341+github-actions[bot]@users.noreply.github.com"); g("add", "registro_errori.csv"); g("add", "qualita.json", "modelli.json"); g("commit", "-m", f"registro {ieri}"); g("pull", "--rebase", "--autostash"); g("push")
