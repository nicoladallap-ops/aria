// Meccanica dell'aria ricostruita: cosa c'è in un punto, da dove arriva, cosa la trattiene, dove si scontra o si mescola.
import { G as g0, theta, daTheta, virtuale, umidita, rugiada, vapore, solleva, thetaE } from './fisica.js';
import { kmLon, KM_LAT } from './rilievo.js';

/** Valori interpolati in un punto. Il vento usa solo celle d'aria libera. o: oggetto riusato. */
export function sonda(A, lat, lon, z, o = {}) {
  const G = A.G, nz = G.nz, x = Math.max(0, Math.min(G.nx - 1.001, (lon - G.lon0) / G.dlon)), y = Math.max(0, Math.min(G.ny - 1.001, (lat - G.lat0) / G.dlat)), i = x | 0, j = y | 0, fx = x - i, fy = y - j;
  let k = 0; if (z >= G.zc[nz - 1]) k = nz - 2; else { let a = 0, b = nz - 1; while (b - a > 1) { const m = (a + b) >> 1; if (G.zc[m] <= z) a = m; else b = m; } k = a; } const fz = Math.max(0, Math.min(1, (z - G.zc[k]) / (G.zc[k + 1] - G.zc[k])));
  let T = 0, q = 0, p = 0, th = 0, ct = 0, u = 0, v = 0, w = 0, sw = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const h = (a ? fx : 1 - fx) * (b ? fy : 1 - fy); if (h === 0) continue; const c = ((j + b) * G.nx + i + a) * nz + k; for (let m = 0; m < 2; m++) { const f = h * (m ? fz : 1 - fz), e = c + m; T += f * A.T[e]; q += f * A.q[e]; p += f * A.p[e]; th += f * A.th[e]; ct += f * A.conta[e]; const l = f * Math.min(1, G.vol[e] * 3); if (l > 0) { u += l * A.u[e]; v += l * A.v[e]; w += l * A.w[e]; sw += l; } } }
  o.T = T; o.q = q; o.p = p; o.th = th; o.conta = ct; o.aria = sw; if (sw > 1e-3) { o.u = u / sw; o.v = v / sw; o.w = w / sw; } else { const c = Math.round(y) * G.nx + Math.round(x), e = c * nz + G.k0[c]; o.u = A.u[e]; o.v = A.v[e]; o.w = 0; } return o;
}
/** Solo la temperatura potenziale: la traiettoria la chiede molto più spesso del resto. */
function soloTh(A, lat, lon, z) {
  const G = A.G, nz = G.nz, x = Math.max(0, Math.min(G.nx - 1.001, (lon - G.lon0) / G.dlon)), y = Math.max(0, Math.min(G.ny - 1.001, (lat - G.lat0) / G.dlat)), i = x | 0, j = y | 0, fx = x - i, fy = y - j; let k = 0; if (z >= G.zc[nz - 1]) k = nz - 2; else { let a = 0, b = nz - 1; while (b - a > 1) { const m = (a + b) >> 1; if (G.zc[m] <= z) a = m; else b = m; } k = a; }
  const fz = Math.max(0, Math.min(1, (z - G.zc[k]) / (G.zc[k + 1] - G.zc[k]))), c = (j * G.nx + i) * nz + k, d = c + nz, e = c + G.nx * nz, f = e + nz, H = A.th, v = q => H[q] * (1 - fz) + H[q + 1] * fz; return (v(c) * (1 - fx) + v(d) * fx) * (1 - fy) + (v(e) * (1 - fx) + v(f) * fx) * fy;
}
/** Campi in ordine di tempo: [{ t, reg, det }]. Dà il vento al tempo voluto, dal dettaglio se il punto è dentro la finestra. */
export class Tempo {
  constructor(serie) { this.s = serie.sort((a, b) => a.t - b.t); this.a = {}; this.b = {}; }
  a_(e, lat, lon, z, o) { const d = e.det; return sonda(d && d.G.dentro(lat, lon, 2) ? d : e.reg, lat, lon, z, o); }
  in(t, lat, lon, z, o = {}) {
    const s = this.s; if (t >= s[s.length - 1].t || s.length === 1) return Object.assign(o, this.a_(s[s.length - 1], lat, lon, z, this.a)); if (t <= s[0].t) return Object.assign(o, this.a_(s[0], lat, lon, z, this.a));
    let i = 0; while (s[i + 1].t < t) i++; const f = (t - s[i].t) / (s[i + 1].t - s[i].t), A = this.a_(s[i], lat, lon, z, this.a), B = this.a_(s[i + 1], lat, lon, z, this.b); for (const k of ['T', 'q', 'p', 'th', 'conta', 'u', 'v', 'w']) o[k] = A[k] + f * (B[k] - A[k]); return o;
  }
  th(t, lat, lon, z) {
    const s = this.s, n = s.length, uno = e => soloTh(e.det && e.det.G.dentro(lat, lon, 2) ? e.det : e.reg, lat, lon, z); if (n === 1 || t >= s[n - 1].t) return uno(s[n - 1]); if (t <= s[0].t) return uno(s[0]);
    let i = 0; while (s[i + 1].t < t) i++; const f = (t - s[i].t) / (s[i + 1].t - s[i].t); return uno(s[i]) * (1 - f) + uno(s[i + 1]) * f;
  }
}
/** L'aria attraversa uno strato stabile solo se ha slancio (U/N: con 3 km/h una trentina di metri, con 30 qualche centinaio) o se intanto cambia temperatura potenziale.
    Quanto può cambiarla, in °C all'ora: calma = irraggiamento, senza vento; vento = in più per ogni m/s oltre "da", quando la turbolenza la rimescola. fermo = °C di scarto dal suo livello concessi comunque. */
export const SCAMBIO = { calma: .2, vento: 2, da: 2, fermo: .3 };
const GT = .035 /* g/θ */, GIRI = [15, -15, 30, -30, 45, -45, 60, -60, 75, -75].map(g => [Math.cos(g * Math.PI / 180), Math.sin(g * Math.PI / 180)]), verso0 = (x, k) => Math.sign(x) * Math.max(0, Math.abs(x) - k);
/** Segue una bolla d'aria. ore < 0: indietro. Ritorna un punto ogni 5 minuti: [t, lat, lon, z, T, q, θ, suolo].
    Il vento da solo la farebbe tuffare dai valichi nel cuscino freddo del fondovalle (Sella di Terlago, notte del 31 dicembre 2026): così invece ci galleggia sopra, e quella del fondovalle gira attorno ai versanti restando alla sua quota. */
export function segui(tempo, R, limiti, lat, lon, z, t, ore, dt = 60) {
  const passo = Math.sign(ore) * dt, n = Math.round(Math.abs(ore) * 3600 / dt), P = [], o = {}, e = {}, H = dt / 3600; let h = R.h(lat, lon); z = Math.max(z, h + 12); let s = tempo.in(t, lat, lon, z, o), fuori = 0; P.push([t, lat, lon, z, s.T, s.q, s.th, h]);
  for (let i = 1; i <= n; i++) {
    const kx = 1 / (kmLon(lat) * 1000), ky = 1 / (KM_LAT * 1000), la = lat + s.v * passo * .5 * ky, lo = lon + s.u * passo * .5 * kx, zz = Math.max(R.h(la, lo) + 12, z + s.w * passo * .5), m = tempo.in(t + passo * 500, la, lo, zz, e), dx = m.u * passo, dy = m.v * passo;
    let la1 = lat + dy * ky, lo1 = lon + dx * kx, h1 = R.h(la1, lo1), z1 = Math.min(11800, Math.max(h1 + 12, z + m.w * passo)), v = 0, a = 0; const d = z1 - z;
    // lo strato si attraversa davvero (v, in °C) solo se la temperatura potenziale cambia sia lungo la strada sia nella colonna sopra il punto più basso: nel föhn, nell'aria rimescolata o dietro aria più fredda no
    if (Math.abs(d) > .02) { const b = tempo.th(t, la1, lo1, z1) - s.th; a = d > 0 ? tempo.th(t, lat, lon, z1) - s.th : tempo.th(t, la1, lo1, z1) - tempo.th(t, la1, lo1, z); if (a * b > 0 && a * d > 0) v = Math.sign(b) * Math.min(Math.abs(a), Math.abs(b)); }
    if (!v) fuori = verso0(fuori, SCAMBIO.calma * H); else {
      const U = Math.hypot(m.u, m.v), gr = Math.max(1e-4, a / d), ri = GT * gr * Math.max(50, z - h) ** 2 / Math.max(.01, U * U), max = SCAMBIO.fermo + U * Math.sqrt(gr / GT); fuori = verso0(fuori, H * (SCAMBIO.calma + SCAMBIO.vento * Math.max(0, U - SCAMBIO.da) * Math.max(0, Math.min(1, (1 - ri) / .75))));
      if (Math.abs(fuori + v) <= max) fuori += v; else {
        const resto = Math.max(0, max - Math.sign(v) * fuori); z1 = z + Math.sign(d) * Math.min(Math.abs(d), resto / gr); fuori += Math.sign(v) * Math.min(resto, Math.abs(v));
        // davanti il terreno è più alto della quota a cui può stare: gira di lato, il meno possibile
        if (z1 < h1 + 12) { let passa = false; for (const [c, q] of GIRI) { la1 = lat + (dy * c + dx * q) * c * ky; lo1 = lon + (dx * c - dy * q) * c * kx; h1 = R.h(la1, lo1); if (passa = h1 + 12 <= z1) break; } if (!passa) { la1 = lat; lo1 = lon; h1 = h; z1 = Math.max(z1, h + 12); } }
      }
    }
    lat = la1; lon = lo1; z = z1; h = h1; t += passo * 1000; if (lat < limiti.lat[0] || lat > limiti.lat[1] || lon < limiti.lon[0] || lon > limiti.lon[1]) { P.fuori = true; break; }
    s = tempo.in(t, lat, lon, z, o); if (i % Math.round(300 / dt) === 0) P.push([t, lat, lon, z, s.T, s.q, s.th, h]);
  }
  return P;
}
/** Colonna d'aria sopra un punto, dal suolo in su, con i valori della ricostruzione e, più in alto, del modello. */
/** Una costa o una cima che sporge dal terreno liscio del modello è già nella sua aria libera, più mite del fondovalle: lì la parte mite della mappa teorica non si aggiunge.
    dh = metri sopra il terreno del modello. Provato sulle stazioni nascoste nella notte del 23 dicembre 2026: da 1,17 a 1,15 °C, oltre i 2000 m da 1,24 a 1,16. */
export const sporge = (z, dh) => z > 0 ? z * Math.max(0, Math.min(1, 1 - dh / 300)) : z;
/** Gradi in più o in meno al suolo rispetto ai campi 3D: la mappa delle zone fredde per quanto è accesa adesso. hs = quota del terreno nel modello. */
export function fondo(F, R, lat, lon, hs) {
  if (!F || !R.f) return 0; const x = Math.max(0, Math.min(F.nx - 1.001, (lon - F.lon0) / F.dlon)), y = Math.max(0, Math.min(F.ny - 1.001, (lat - F.lat0) / F.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * F.nx + i;
  return ((F.a[k] * (1 - a) + F.a[k + 1] * a) * (1 - b) + (F.a[k + F.nx] * (1 - a) + F.a[k + F.nx + 1] * a) * b) * sporge(R.fredda(lat, lon), R.h(lat, lon) - hs);
}
const PELLE = 45;                      // spessore tipico (m) dello strato freddo appoggiato al suolo
/** Applica d gradi al suolo, sempre meno salendo: l'aria che si raffredda oltre la saturazione perde vapore. */
export function raffredda(o, d, alt, dq = 0) { const f = Math.exp(-Math.max(0, alt) / PELLE); if (f < .01) return o; d *= f; o.th *= (o.T + d + 273.15) / (o.T + 273.15); o.T += d; o.q = Math.max(.02, Math.min(o.q + dq * f, vapore(o.T, 100, o.p))); return o; }
export function sondaggio(A, R, lat, lon, modello, aQuota, giu = 0, giuQ = 0, cima = 12000) {
  const h = R.h(lat, lon), L = [], o = {}; let z = h + 10; const top = A.G.zc[A.G.nz - 1];
  // sopra i 4300 m le stazioni non contano: temperatura, vapore e vento direttamente dal modello, senza passare dalle celle
  while (z < cima) { sonda(A, lat, lon, Math.min(z, top), o); if (giu || giuQ) raffredda(o, giu, z - h - 10, giuQ); const Tm = aQuota(modello, z, 'T'), qm = aQuota(modello, z, 'q'); if (z < 4300) L.push({ z, T: o.T, q: o.q, p: o.p, u: o.u, v: o.v, w: o.w, th: o.th, conta: o.conta, Tm, qm }); else { const p = aQuota(modello, z, 'p'); L.push({ z, T: Tm, q: qm, p, u: aQuota(modello, z, 'u'), v: aQuota(modello, z, 'v'), w: o.w, th: virtuale(theta(Tm, p), qm), conta: 0, Tm, qm }); } z += z - h < 600 ? 40 : z < 4000 ? 100 : 250; }
  for (const l of L) { l.ur = Math.min(100, umidita(l.T, l.q, l.p)); l.td = Math.min(l.T, rugiada(l.q, l.p)); } L.h = h; return L;
}
/** Valori della colonna a una quota qualsiasi. */
export const allaQuota = (L, z) => { let i = 1; while (i < L.length - 1 && L[i].z < z) i++; const a = L[i - 1], b = L[i], f = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z))), o = { z }; for (const k of ['T', 'td', 'Tm', 'ur', 'u', 'v']) o[k] = a[k] + f * (b[k] - a[k]); return o; };
/** Strati stabili (dove la temperatura a parità di quota cresce in fretta): base, cima, salto. Il più forte sotto i 3000 m è il coperchio. */
export function coperchi(L) {
  const out = []; let s = null;
  for (let i = 1; i < L.length && L[i].z < L.h + 3200; i++) { const gr = (L[i].th - L[i - 1].th) / (L[i].z - L[i - 1].z) * 1000; if (gr > 6.5) { s ??= { da: L[i - 1].z, th0: L[i - 1].th }; s.a = L[i].z; s.salto = L[i].th - s.th0; } else if (s) { if (s.salto > 1.2) out.push(s); s = null; } } if (s && s.salto > 1.2) out.push(s); return out.sort((a, b) => b.salto - a.salto);
}
/** Velocità (m/s) che serve per salire da z0 a z1 contro la stabilità: l'aria spinta su diventa più fredda e pesante di quella attorno. */
export function spintaPer(L, z0, z1) { let e = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], m = (a.z + b.z) / 2; if (m < z0 || m > z1) continue; const N2 = g0 / a.th * (b.th - a.th) / (b.z - a.z); e += Math.max(-2e-5, N2) * (z1 - m) * (b.z - a.z); } return Math.sqrt(Math.max(0, 2 * e)); }
/** Bolla che sale dal suolo: quota di condensazione, spinta disponibile (CAPE) e freno (CIN), in J/kg. */
export function bolla(L) {
  const b = L.filter(l => l.z < L.h + 400), T0 = b.reduce((s, l) => s + (l.T + 9.76e-3 * (l.z - L.h)), 0) / b.length, q0 = b.reduce((s, l) => s + l.q, 0) / b.length; let t = T0, q = q0, z = L.h, cape = 0, cin = 0, cond = null, equil = null; const traccia = [[z, t]];
  for (const l of L) { const r = solleva(t, q, z, l.z, 40); if (cond == null && r.cond != null) cond = r.cond; t = r.t; q = r.q; const dz = l.z - z; z = l.z; traccia.push([z, t]); const gal = g0 * (virtuale(t + 273.15, q) - virtuale(l.T + 273.15, l.q)) / (l.T + 273.15) * dz; if (gal > 0 && z > L.h + 150) { cape += gal; equil = z; } else if (cape < 5) cin -= Math.min(0, gal); }
  return { cape, cin, cond, equil, traccia, T0, q0 };
}
/** Rimescolamento tra due strati: rapporto tra stabilità e differenza di vento (sotto ~0,5 l'aria si arrotola). */
export function richardson(th1, th2, u1, v1, u2, v2, dz) { const s = ((u2 - u1) ** 2 + (v2 - v1) ** 2) / (dz * dz); return g0 / th1 * (th2 - th1) / dz / Math.max(s, 1e-6); }

/** Taglio verticale lungo una linea [[lat, lon], ...]: griglia nx × nk con tutto quello che serve per disegnarla e raccontarla. */
export function taglio(e, R, linea, { nx = 260, zmax = null, sopra = null, nk = 90, suolo = null } = {}) {
  const cum = [0]; for (let i = 1; i < linea.length; i++) cum.push(cum[i - 1] + Math.hypot((linea[i][0] - linea[i - 1][0]) * KM_LAT, (linea[i][1] - linea[i - 1][1]) * kmLon(linea[i][0]))); const lungo = cum[cum.length - 1], n = nx * nk, S = { nx, nk, lungo, lat: new Float32Array(nx), lon: new Float32Array(nx), h: new Float32Array(nx) };
  const dir = []; for (let i = 0; i < nx; i++) { const d = lungo * i / (nx - 1); let s = 0; while (s < linea.length - 2 && cum[s + 1] < d) s++; const f = (d - cum[s]) / Math.max(1e-6, cum[s + 1] - cum[s]); S.lat[i] = linea[s][0] + f * (linea[s + 1][0] - linea[s][0]); S.lon[i] = linea[s][1] + f * (linea[s + 1][1] - linea[s][1]); const ex = (linea[s + 1][1] - linea[s][1]) * kmLon(S.lat[i]), ey = (linea[s + 1][0] - linea[s][0]) * KM_LAT, m = Math.hypot(ex, ey) || 1; dir.push([ex / m, ey / m]); S.h[i] = R.h(S.lat[i], S.lon[i]); }
  const hM = Math.max(...S.h), hm = Math.min(...S.h); S.zmin = Math.max(-20, Math.floor(hm / 100) * 100 - 40); S.zmax = sopra ? Math.max(hm, 0) + sopra : zmax || Math.min(6000, Math.max(hM + 900, hm + 1800)); const dz = S.dz = (S.zmax - S.zmin) / (nk - 1);
  for (const c of ['T', 'th', 'q', 'ur', 's', 'w', 'n', 'conta', 'ri', 'thp']) S[c] = new Float32Array(n).fill(NaN); const o = {}, det = e.det;
  for (let i = 0; i < nx; i++) { const A = det && det.G.dentro(S.lat[i], S.lon[i], 1) ? det : e.reg, [sT, sQ, hs] = suolo ? suolo(S.lat[i], S.lon[i]) : [0, 0, S.h[i]], giu = fondo(e.F, R, S.lat[i], S.lon[i], hs) + sT; let pu = 0, pv = 0; for (let k = 0; k < nk; k++) { const z = S.zmin + k * dz, q = i * nk + k; if (z < S.h[i] - dz) continue; sonda(A, S.lat[i], S.lon[i], Math.max(z, S.h[i] + 5), o); if (giu || sQ) raffredda(o, giu, z - S.h[i] - 5, sQ); S.T[q] = o.T; S.th[q] = o.th; S.q[q] = o.q; S.ur[q] = umidita(o.T, o.q, o.p); S.thp[q] = o.T + .0065 * (z - 0); S.s[q] = o.u * dir[i][0] + o.v * dir[i][1]; S.n[q] = -o.u * dir[i][1] + o.v * dir[i][0]; S.w[q] = o.w; S.conta[q] = o.conta; if (k && z < A.G.zc[A.G.nz - 1] && Number.isFinite(S.th[q - 1])) S.ri[q] = richardson(S.th[q - 1], S.th[q], pu, pv, o.u, o.v, dz); pu = o.u; pv = o.v; } }
  return S;
}
export { daTheta, thetaE };
