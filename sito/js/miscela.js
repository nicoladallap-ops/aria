// Previsione al suolo di più modelli, pesati ora per ora con i loro errori alle stazioni (preparata su GitHub).
import { leggiFile } from './sfondo.js';
import { sole } from './fisica.js';
const ORA = 36e5;
// Ore in cui la correzione delle stazioni si riduce a un terzo: provate su 20 partenze (17-22 dicembre 2026) alle stazioni a terra.
export const RIENTRO = { T: 12, q: 20, V: 8 };
export class Miscela {
  static async leggi(buf) { const t = await leggiFile(buf), m = new Miscela(); m.g = t.griglia; m.ore = t.ore.map(o => Date.parse(o)); m.c = t.c; m.pesi = t.pesi; m.modelli = t.modelli; m.creato = Date.parse(t.creato); m.fredde = t.fredde; return m; }
  copre(t) { return t >= this.ore[0] - ORA * .6 && t <= this.ore[this.ore.length - 1] + ORA * .6; }
  tra(t) { const h = (t - this.ore[0]) / ORA, i = Math.max(0, Math.min(this.ore.length - 1, Math.floor(h))), j = Math.min(this.ore.length - 1, i + 1); return [i, j, Math.max(0, Math.min(1, h - i))]; }
  /** Campo intero a un'ora qualunque. */
  campo(nome, t) { const [i, j, f] = this.tra(t), a = this.c[nome][i].f, b = this.c[nome][j].f, r = new Float32Array(a.length); for (let k = 0; k < r.length; k++) r[k] = a[k] + f * (b[k] - a[k]); return r; }
  dentro(v, lat, lon) { const g = this.g, x = Math.max(0, Math.min(g.nx - 1.001, (lon - g.lon0) / g.dlon)), y = Math.max(0, Math.min(g.ny - 1.001, (lat - g.lat0) / g.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * g.nx + i; return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + g.nx] * (1 - a) + v[k + g.nx + 1] * a) * b; }
  punto(nome, t, lat, lon) { const [i, j, f] = this.tra(t), a = this.dentro(this.c[nome][i].f, lat, lon); return f ? a + f * (this.dentro(this.c[nome][j].f, lat, lon) - a) : a; }
  /** Zone fredde nelle ore dopo: di notte crescono se il cielo è sereno e l'aria calma, di giorno calano. a0 = quanto sono accese adesso. */
  accese(F, t0, h) { const a = Float32Array.from(F.a); for (let k = 1; k <= Math.ceil(h - 1e-6); k++) { const t = t0 + Math.min(k, h) * ORA, dt = Math.min(1, h - k + 1), [N, U, V] = ['N', 'U', 'V'].map(n => this.campo(n, t)); for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const la = F.lat0 + j * F.dlat, lo = F.lon0 + i * F.dlon, e = accesaA(this.dentro(N, la, lo), Math.hypot(this.dentro(U, la, lo), this.dentro(V, la, lo)), sole(t, la, lo), this.fredde), q = j * F.nx + i; a[q] += (e - a[q]) * (1 - Math.exp(-dt / 3)); } } return { ...F, a }; }
}
/** Accensione a cui si tende: nuvole (%), vento a 10 m dei modelli (m/s), altezza del sole (gradi). Conta solo il freddo che i modelli non hanno già:
    contro 14 000 letture del 17-22 dicembre 2026 ne resta 0,1 di notte con le nuvole e 0,2 di giorno (con 0,3-0,7, il valore misurato senza modelli, la previsione peggiorava).
    Con il sereno 0,35 è una stima: in quei giorni non c'è stata una notte serena. Da qui in poi i tre numeri li corregge il giro su GitHub (preparazione/fredde.py). */
export const accesaA = (nubi, vento, s, [base, giorno, sereno] = [.1, .1, .25]) => { const n = Math.max(0, Math.min(1, nubi / 100)), g = Math.max(0, Math.min(1, (s - 2) / 15)); return base + giorno * g + sereno * Math.max(0, 1 - n / .45) * Math.exp(-((vento / 4.5) ** 2)) * (1 - .7 * g); };
