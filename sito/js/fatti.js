// I numeri che servono per capire cosa fa l'aria in un punto o lungo una sezione. Solo valori: le parole le mette chi guarda.
import { mediana, vapore } from './fisica.js';
import { sonda, coperchi, bolla, spintaPer, richardson } from './dinamica.js';
import { KM_LAT, kmLon } from './rilievo.js';
export const dist = (a, b, c, d) => Math.hypot((a - c) * KM_LAT, (b - d) * kmLon(a));
export class Luoghi {
  constructor(l) { this.l = l.map(([n, la, lo, z, t]) => ({ n, la, lo, z, t, peso: typeof t === 'number' ? Math.log10(Math.max(1000, t) / 1000) * 1.1 : t === 'a' ? -2.5 : -.2 })); }
  vicino(lat, lon, max = 7, tipi = null) { let b = null, m = 1e9; for (const p of this.l) { if (tipi && !tipi.includes(typeof p.t === 'number' ? 'n' : p.t)) continue; if (Math.abs(p.la - lat) > .1) continue; const d = dist(lat, lon, p.la, p.lo); if (d > max) continue; if (d - p.peso < m) { m = d - p.peso; b = { ...p, d }; } } return b; }
  nome(lat, lon) { const p = this.vicino(lat, lon, 9); return p ? p.n : `${lat.toFixed(2).replace('.', ',')} N, ${lon.toFixed(2).replace('.', ',')} E`; }
}
const strato = (L, a, b) => { let u = 0, v = 0, n = 0; for (const l of L) if (l.z - L.h >= a && l.z - L.h <= b) { u += l.u; v += l.v; n++; } return n ? [u / n, v / n] : [L[0].u, L[0].v]; };
/** Fino a che quota l'aria è rimescolata (temperatura a parità di quota quasi costante). */
export function rimescolata(L) { const r = L.filter(l => l.z - L.h < 120), t = r.reduce((s, l) => s + l.th, 0) / r.length; for (const l of L) if (l.z - L.h > 120 && l.th > t + .9) return l.z; return L[L.length - 1].z; }
/** Quota più alta a cui si attraversa lo zero; null se al suolo è già sotto e non risale. */
export function zeroTermico(L) { for (let i = L.length - 1; i > 0; i--) if (L[i - 1].T > 0 && L[i].T <= 0) return L[i - 1].z + (L[i].z - L[i - 1].z) * L[i - 1].T / (L[i - 1].T - L[i].T); return null; }

export function fattiPunto({ lat, lon, z, zv = z, L, indietro: P, sparsi, luoghi, R }) {
  let i0 = 0; while (i0 < L.length - 2 && L[i0 + 1].z <= zv) i0++; const f0 = Math.max(0, Math.min(1, (zv - L[i0].z) / (L[i0 + 1].z - L[i0].z))), valori = Object.fromEntries(['z', 'T', 'td', 'th', 'ur', 'q', 'u', 'v', 'w', 'conta'].map(c => [c, L[i0][c] + f0 * (L[i0 + 1][c] - L[i0][c])])), C = coperchi(L), c = C.find(k => k.a > z && k.da - z < 2500) || null, b = bolla(L), [su, sv] = strato(L, Math.max(0, z - L.h - 100), z - L.h + 350), U = Math.hypot(su, sv);
  let im = 0, zM = P[0][3], zm = P[0][3]; P.forEach((p, i) => { if (p[7] > P[im][7]) im = i; zM = Math.max(zM, p[3]); zm = Math.min(zm, p[3]); }); const f = P[P.length - 1], cresta = P[im][7] - Math.max(P[0][7], f[7]) > 250 && P[im][3] - P[im][7] < 700 ? { nome: luoghi.vicino(P[im][1], P[im][2], 4, ['c', 'v'])?.n || null, h: P[im][7] } : null;
  // il monte più alto davanti, entro 14 km nella direzione in cui va
  let ostacolo = null; if (U > .8) { let H = 0, iH = 0; const dx = su / U, dy = sv / U; for (let k = 1; k <= 28; k++) { const q = R.h(lat + dy * k * .5 / KM_LAT, lon + dx * k * .5 / kmLon(lat)); if (q > H) { H = q; iH = k; } } if (H - z > 250) ostacolo = { nome: luoghi.vicino(lat + dy * iH * .5 / KM_LAT, lon + dx * iH * .5 / kmLon(lat), 3.5, ['c', 'v'])?.n || null, h: H, serve: spintaPer(L, z, H), ha: U }; }
  let m = null; for (let i = 1; i < L.length && L[i].z - L.h < 1600; i++) { const p = L[i - 1], q = L[i], ri = richardson(p.th, q.th, p.u, p.v, q.u, q.v, q.z - p.z), dv = Math.hypot(q.u - p.u, q.v - p.v) / (q.z - p.z); if (ri < .5 && dv > .008 && q.z - L.h > 100) m = m ? { a: m.a, b: q.z } : { a: p.z, b: q.z }; }
  return { valori, coperchio: c && c.salto > 1.5 ? c : null, rimescolata: rimescolata(L), cond: b.cond, cape: b.cape, cin: b.cape > 20 ? b.cin : null, equil: b.equil, zero: zeroTermico(L), ostacolo, mescola: m, viaggio: { scesa: Math.max(0, zM - P[0][3]), salita: Math.max(0, P[0][3] - zm), cresta, dth: P[0][6] - f[6], dq: P[0][5] - f[5], sparsi, km: dist(lat, lon, f[1], f[2]), ore: (P[0][0] - f[0]) / 36e5 } };
}
/** Creste attraversate (vento da una parte all'altra e quota da cui l'aria ha la spinta per passare) e coperchi sui fondovalle. */
export function fattiSezione(S, luoghi, sond) {
  const { nx, nk, dz, zmin } = S, H = S.h, at = (c, i, z) => S[c][i * nk + Math.max(0, Math.min(nk - 1, Math.round((z - zmin) / dz)))], creste = [];
  for (let i = 3; i < nx - 3; i++) { let a = i, b = i, ma = H[i], mb = H[i]; while (a > 0 && H[a - 1] <= H[i]) { a--; ma = Math.min(ma, H[a]); } while (b < nx - 1 && H[b + 1] < H[i]) { b++; mb = Math.min(mb, H[b]); } if (H[i] - ma > 220 && H[i] - mb > 220) creste.push({ i, h: H[i], ma, mb, a, b }); }
  creste.sort((x, y) => y.h - Math.max(y.ma, y.mb) - (x.h - Math.max(x.ma, x.mb))); const fc = [];
  for (const c of creste) { if (fc.length >= 4 || fc.some(o => Math.abs(o.i - c.i) < nx * .08)) continue; let s = 0, n = 0; for (let z = c.h + 60; z < c.h + 420; z += dz) { const v = at('s', c.i, z); if (Number.isFinite(v)) { s += v; n++; } } s /= n || 1; let passa = null; if (Math.abs(s) > .8) { const d = Math.sign(s); let im = c.i, lo = c.h; for (let k = c.i; d > 0 ? k >= c.a : k <= c.b; k -= d) if (H[k] < lo) { lo = H[k]; im = k; } const L = sond(im); for (const l of L) { if (l.z > c.h) break; if (Math.max(0, at('s', im, l.z) * d) >= spintaPer(L, l.z, c.h)) { passa = l.z; break; } } } fc.push({ i: c.i, h: c.h, s, passa, nome: luoghi.vicino(S.lat[c.i], S.lon[c.i], 3.5, ['c', 'v'])?.n || null }); }
  const cp = []; for (let i = 6; i < nx - 6; i += 3) if (H[i] <= Math.min(...H.slice(Math.max(0, i - 18), i + 19)) + 15 && !cp.some(o => i - o.i < nx * .12)) { const c = coperchi(sond(i))[0]; if (c && c.salto > 1.8) cp.push({ i, da: c.da, a: c.a, salto: c.salto }); }
  return { creste: fc, coperchi: cp.sort((a, b) => b.salto - a.salto).slice(0, 4) };
}
const medP = l => { l.sort((a, b) => a[0] - b[0]); const tot = l.reduce((a, x) => a + x[1], 0); let k = 0; for (const [x, p] of l) { k += p; if (k >= tot / 2) return x; } return null; };
/** Media pesata della metà centrale dei valori. Con il föhn in una valle sì e in una no i valori fanno due gruppi, e la mediana salterebbe dall'uno all'altro. */
const mezzo = l => { l.sort((a, b) => a[0] - b[0]); const tot = l.reduce((a, x) => a + x[1], 0), da = tot * .25, a = tot * .75; let k = 0, r = 0; for (const [x, p] of l) { r += x * Math.max(0, Math.min(a, k + p) - Math.max(da, k)); k += p; } return r / (a - da); };
/** Le più calde e le più fredde a parità di quota: ogni stazione contro la media (della metà centrale) di quelle entro 60 km e a quota simile, riportate alla sua altezza (6,5 °C per km). Le vicine pesano di più, e un gruppo fitto (Verona ne ha una sessantina) conta come un posto solo.
    Fino al 27 dicembre 2026 lo scarto doveva superare anche la dispersione tra le altre: con il föhn, che rompe in una valle e nell'altra no, toglieva proprio le più estreme (Padergnone, Santa Massenza, Gargazzone). */
export function insolite(st, soglia = 4) {
  const V = st.filter(s => !s.scarto && s.T != null), out = [], km = (a, b) => dist(a.lat, a.lon, b.lat, b.lon), a_ = (a, s) => a.T + .0065 * (a.z - s.z);
  for (const s of V) {
    let l = [], pari = 150; for (; ; pari += 75) { l = V.filter(a => a !== s && Math.abs(a.z - s.z) <= pari && km(a, s) <= 60); if (l.length >= 8 || pari >= 300) break; } if (l.length < 6) continue;
    const w = l.map(a => 1 / (1 + (km(a, s) / 25) ** 2)); if (Math.abs(s.T - mezzo(l.map((a, i) => [a_(a, s), w[i]]))) < soglia - 1.5) continue;          // il conto con i gruppi è lungo: si fa solo per chi ci può arrivare
    l.forEach((a, i) => { w[i] /= l.reduce((n, b) => n + (km(a, b) < 6), 0); }); const m = mezzo(l.map((a, i) => [a_(a, s), w[i]])), d = s.T - m; if (Math.abs(d) < soglia) continue;
    const di = k => { const x = l.map((a, i) => [a[k], w[i]]).filter(y => y[0] != null); return x.length >= 3 ? medP(x) : null; }, attorno = V.filter(a => a !== s && Math.abs(a.z - s.z) <= 200).map(a => ({ s: a, km: km(a, s), d: a_(a, s) - m })).filter(a => a.km < 20).sort((a, b) => a.km - b.km), c = attorno.find(a => (s.T - m - a.d) * Math.sign(d) >= Math.max(3.5, .7 * Math.abs(d)));
    out.push({ s, tipo: d > 0 ? 'calda' : 'fredda', d, n: l.length, pari, ur: di('UR'), vento: di('W'), come: attorno.filter(a => a.d * Math.sign(d) >= .6 * Math.abs(d)).slice(0, 3).map(({ s: a, km }) => ({ nome: a.nome, km, T: a.T, UR: a.UR, W: a.W })), contro: c ? { nome: c.s.nome, km: c.km, T: c.s.mis ?? c.s.T, UR: c.s.UR, W: c.s.W } : null });
  }
  out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)); const tieni = [], zone = { calda: 0, fredda: 0 };          // di ogni zona resta la più estrema, e la seconda se le sta alla pari
  for (const x of out) { const z = tieni.find(y => y.tipo === x.tipo && km(x.s, y.s) < 12 && Math.abs(x.s.z - y.s.z) < 400); if (z ? z.pari_ || Math.abs(x.d) < .8 * Math.abs(z.d) : ++zone[x.tipo] > 8) continue; if (z) z.pari_ = true; tieni.push(x); }
  return tieni;
}
/** Cambi improvvisi: ogni stazione confrontata con sé stessa 8-40 minuti prima (ora della misura, non della lettura), togliendo quello che succede dappertutto. */
export function cambi(st, storia, adesso) {
  const v = []; for (const s of st) { if (s.scarto || s.T == null) continue; const t = (s.t || adesso) / 6e4; let p = null, min = 0; for (const h of storia) { const q = h.st[s.id]; if (!q || q[0] == null) continue; const m = t - (q[6] || h.t / 6e4); if (m >= 8 && m <= 40 && (!p || Math.abs(m - 20) < Math.abs(min - 20))) { p = q; min = Math.round(m); } } if (!p) continue;
    const dT = (s.mis ?? s.T) - p[0], q0 = p[1] && s.p ? vapore(p[0], p[1], s.p) : null, dq = q0 != null && s.q != null ? s.q - q0 : null, Tk = s.T + 273.15 + .00325 * s.z, dP = p[2] > 800 && s.PR > 800 ? s.PR - p[2] + s.PR * 9.80665 * s.z / (287.05 * Tk * Tk) * dT : null; v.push({ s, p, min, dT, dq, dP }); }   // la pressione è ridotta al mare: si toglie la parte che dipende solo dalla temperatura
  const mT = mediana(v.map(x => x.dT)) || 0, mP = mediana(v.map(x => x.dP)) || 0, out = [];
  for (const { s, p, min, dT, dq, dP } of v) { const eq = s.q != null && s.UR ? Math.max(.15, s.q * 2 / s.UR) : null, raf = s.G ?? s.W, forte = raf != null && raf >= 25 && raf >= 1.6 * Math.max(6, p[4] ?? p[3] ?? 0), a = dT - mT; let w = 0;
    const fronte = a <= -2 && (forte || dP - mP >= .6); if (fronte) w = 3; else if (a >= 1.5 && dq != null && dq <= -Math.max(.5, 2 * eq)) w = forte ? 3 : 2; else if (Math.abs(a) >= 2) w = 2; else if (dq != null && Math.abs(dq) >= Math.max(.8, 3 * eq)) w = 1; if (w) out.push({ id: s.id, fronte, nome: s.nome, lat: s.lat, lon: s.lon, z: s.z, min, dT, dq, altrove: mT, raffica: forte ? raf : null, peso: w }); }
  return out.sort((a, b) => b.peso - a.peso || Math.abs(b.dT) - Math.abs(a.dT)).slice(0, 12);
}
export { mediana, sonda };
