// Fisica dell'aria: poche formule, tutte in unità leggibili (°C, hPa, g/kg, m, m/s).
export const G = 9.80665, RD = 287.05, CP = 1004.7, LV = 2.5e6, K = RD / CP;
export const saturo = t => 6.112 * Math.exp(17.67 * t / (t + 243.5));                                  // hPa
export const gelo = t => 6.112 * Math.exp(22.46 * t / (t + 272.62));                                 // hPa, sopra il ghiaccio
/** Umidità rispetto al ghiaccio (%), da quella rispetto all'acqua. Conta con il freddo: a −27 °C un'aria al 77 % è già satura per una nube di ghiaccio. Sopra −10 °C null. */
export const sulGhiaccio = (t, ur) => t > -10 ? null : Math.min(100, ur * saturo(t) / gelo(t));
export const vapore = (t, ur, p) => { const e = Math.min(ur, 100) / 100 * saturo(t); return 622 * e / (p - 0.378 * e); };   // g/kg
export const umidita = (t, q, p) => 100 * q * p / (622 + 0.378 * q) / saturo(t);                       // %
export const rugiada = (q, p) => { const l = Math.log(Math.max(1e-4, q) * p / (622 + 0.378 * q) / 6.112); return 243.5 * l / (17.67 - l); };
export const pressioneStd = z => 1013.25 * Math.pow(1 - 2.25577e-5 * z, 5.25588);
/** Bulbo umido: la temperatura a cui l'aria scende se la pioggia o la neve ci evaporano dentro fino a saturarla. */
export function bulboUmido(t, ur, p) { const e = Math.min(ur, 100) / 100 * saturo(t); let w = t - (100 - Math.min(ur, 100)) / 100 * (4 + .25 * Math.max(0, t + 10)); for (let i = 0; i < 5; i++) { const s = saturo(w); w -= (s - e - 6.6e-4 * p * (t - w)) / (s * 4302.6 / (w + 243.5) ** 2 + 6.6e-4 * p); } return w; }
export const theta = (t, p) => (t + 273.15) * Math.pow(1000 / p, K);                                   // K, temperatura a parità di pressione
export const daTheta = (th, p) => th * Math.pow(p / 1000, K) - 273.15;
export const virtuale = (th, q) => th * (1 + 0.000608 * q);                                            // tiene conto che l'aria umida è più leggera
/** Punto di rugiada da temperatura (°C) e umidità (%). */
export const rugiadaUR = (t, u) => { const l = Math.log(Math.max(.3, u) / 100) + 17.67 * t / (t + 243.5); return 243.5 * l / (17.67 - l); };
export const thetaE = (t, q, p) => { const td = rugiada(q, p) + 273.15, tk = t + 273.15, tl = 56 + 1 / (1 / (td - 56) + Math.log(tk / td) / 800), r = q / (1000 - q) * 1000;
  return tk * Math.pow(1000 / p, 0.2854 * (1 - 0.00028 * r)) * Math.exp((3.376 / tl - 0.00254) * r * (1 + 0.00081 * r)); };

/** La stessa quando si conosce la temperatura potenziale virtuale (K) al posto della pressione. */
export const thetaEda = (t, q, thv) => thetaE(t, q, 1000 * Math.pow((t + 273.15) * (1 + .000608 * q) / thv, 1 / K));

/** Sale di dz metri senza scambiare calore: secca finché non condensa, poi satura. Ritorna {t, q} (q = vapore rimasto). */
export function solleva(t, q, z0, z1, passo = 50) {
  let z = z0, cond = null; const s = Math.sign(z1 - z0) || 1;
  while (s * (z1 - z) > 1e-6) {
    const dz = s * Math.min(passo, Math.abs(z1 - z)), p = pressioneStd(z), qs = vapore(t, 100, p);
    if (q >= qs - 1e-6 && s > 0) { if (cond == null) cond = z; const tk = t + 273.15, r = qs / 1000; t -= G * (1 + LV * r / (RD * tk)) / (CP + LV * LV * r * 0.622 / (RD * tk * tk)) * dz; z += dz; q = Math.min(q, vapore(t, 100, pressioneStd(z))); }
    else { t -= G / CP * dz; z += dz; }
  }
  return { t, q, cond };
}
/** Dove finisce l'aria presa a quota z senza scambiare calore: scende fino al suolo h, sale fino a cima. */
export function muovi(p, h, cima) {
  const q = vapore(p.td, 100, pressioneStd(p.z)), giu = solleva(p.T, q, p.z, h), su = [[p.T, p.z]]; let t = p.T, r = q, cond = null;
  for (let z = p.z; z < cima - 1; z += 50) { const a = solleva(t, r, z, Math.min(cima, z + 50)); if (cond == null && a.cond != null) cond = z; t = a.t; r = a.q; su.push([t, Math.min(cima, z + 50)]); }
  return { suolo: { T: giu.t, ur: Math.min(100, umidita(giu.t, q, pressioneStd(h))) }, su, cond };
}
export const nord = g => ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'][Math.round(((g % 360) + 360) % 360 / 45) % 8];
/** Direzione da cui soffia (gradi) a partire dalle componenti. */
export const daDove = (u, v) => (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360;
export const mediana = a => { const b = a.filter(x => x != null && Number.isFinite(x)).sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
/** Altezza del sole in gradi. */
export function sole(ms, lat, lon) {
  const d = new Date(ms), n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, B = 2 * Math.PI * (n - 81) / 364, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const de = 23.45 * Math.sin(2 * Math.PI * (284 + n) / 365) * Math.PI / 180, h = ((d.getUTCHours() + d.getUTCMinutes() / 60 + (lon * 4 + eq) / 60) - 12) * 15 * Math.PI / 180, f = lat * Math.PI / 180;
  return Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(h)) * 180 / Math.PI;
}
