// I numeri che servono per capire cosa fa l'aria in un punto o lungo una sezione. Solo valori: le parole le mette chi guarda.
import { mediana } from './fisica.js';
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
/** Media pesata della metà centrale dei valori. Con il föhn in una valle sì e in una no i valori fanno due gruppi, e la mediana salterebbe dall'uno all'altro. */
const mezzo = l => { l.sort((a, b) => a[0] - b[0]); const tot = l.reduce((a, x) => a + x[1], 0), da = tot * .25, a = tot * .75; let k = 0, r = 0; for (const [x, p] of l) { r += x * Math.max(0, Math.min(a, k + p) - Math.max(da, k)); k += p; } return r / (a - da); };
/** Quanto una stazione spicca da quelle attorno, riportate alla sua altezza (6,5 °C per km): media del distacco dai dintorni larghi (60 km) e da quelli stretti (40 km, dove contano soprattutto le prime decine). Le vicine pesano di più e un gruppo fitto conta come un posto solo (Verona ha una sessantina di stazioni). null se le altre sono poche. */
function spicco(s, V, km) {
  const a_ = a => a.T + .0065 * (a.z - s.z), uno = (scala, fino, minimo) => { let l; for (let pari = 150; ; pari += 75) { l = V.filter(a => a !== s && Math.abs(a.z - s.z) <= pari && km(a, s) <= fino); if (l.length >= minimo + 2 || pari >= 300) break; } if (l.length < minimo) return null; return s.T - mezzo(l.map(a => [a_(a), 1 / (1 + (km(a, s) / scala) ** 2) / l.reduce((n, b) => n + (km(a, b) < 5), 0)])); };
  const largo = uno(25, 60, 6); if (largo == null || Math.abs(largo) < 1.2) return null; const stretto = uno(12, 40, 4); return stretto == null ? largo : (largo + stretto) / 2;
}
/** Le più calde e le più fredde a parità di quota: chi spicca di almeno soglia gradi. Entro 15 km resta solo la più estrema, e sono al massimo dodici per tipo.
    La sera del 27 dicembre 2026, con il föhn in alcune valli e non in altre, hanno il segno Santa Massenza, Merano, Bolzano, Galzignano, Brendola e Chioggia, e non Malcesine, che è come le vicine. */
export function insolite(st, soglia = 2.8) {
  const V = st.filter(s => !s.scarto && s.T != null), out = [], noti = new Map(V.map((s, i) => [s, i])), n = V.length, D = new Float32Array(n * n).fill(-1), km = (a, b) => { const i = noti.get(a), j = noti.get(b), k = i < j ? i * n + j : j * n + i; return D[k] >= 0 ? D[k] : D[k] = dist(a.lat, a.lon, b.lat, b.lon); };
  for (const s of V) { const d = spicco(s, V, km); if (d != null && Math.abs(d) >= soglia) out.push({ s, tipo: d > 0 ? 'calda' : 'fredda', d }); }
  out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)); const tieni = [], quanti = { calda: 0, fredda: 0 };
  for (const x of out) { if (tieni.some(y => y.tipo === x.tipo && km(x.s, y.s) < 15 && Math.abs(x.s.z - y.s.z) < 400) || ++quanti[x.tipo] > 12) continue; tieni.push(x); }
  return tieni;
}
/** Cambi improvvisi dell'ultima ora: ogni stazione confrontata con sé stessa 8-60 minuti prima (ora della misura, non della lettura), togliendo quello che intanto succede dappertutto. Vale il salto più grande, che così resta sulla mappa per un'ora: almeno 1,8 °C se in meno di 35 minuti, 2,2 °C se in più tempo. */
export function cambi(st, storia, adesso) {
  const v = [], fascia = m => m < 22 ? 0 : m < 35 ? 1 : 2, tutti = [[], [], []]; for (const s of st) { if (s.scarto || s.T == null) continue; const t = (s.t || adesso) / 6e4, visti = new Set(); for (const h of storia) { const q = h.st[s.id]; if (!q || q[0] == null) continue; const min = Math.round(t - (q[6] || h.t / 6e4)); if (min < 8 || min > 60 || visti.has(min)) continue; visti.add(min); const dT = (s.mis ?? s.T) - q[0]; v.push({ s, min, dT }); tutti[fascia(min)].push(dT); } }
  const comune = tutti.map(l => l.length > 7 ? mediana(l) : 0), out = new Map(); for (const { s, min, dT } of v) { const a = dT - comune[fascia(min)], o = out.get(s.id); if (Math.min(Math.abs(a), Math.abs(dT)) >= (min < 35 ? 1.8 : 2.2) && a * dT > 0 && (!o || Math.abs(a) > Math.abs(o.a))) out.set(s.id, { id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, z: s.z, min, dT, a }); }
  return [...out.values()].sort((x, y) => Math.abs(y.a) - Math.abs(x.a));
}
export { mediana, sonda };
