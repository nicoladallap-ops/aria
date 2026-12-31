// Vista dall'alto: una mappa stradale piatta (OpenStreetMap) mossa da Leaflet, come quelle di tutti i giorni.
// La scena 3D le sta sopra, guardata a perpendicolo: a ogni fotogramma si mette nello stesso punto e alla stessa scala.
import { KM_LAT } from './rilievo.js';

const GIRO = 2 * Math.PI, RAD = Math.PI / 180, TAN = 2 * Math.tan(17 * RAD);          // apertura della camera 3D: 34 gradi
/** Mercatore: tutto il mondo tra 0 e 1, y verso sud. */
export const MX = lon => lon / 360 + .5, MY = lat => .5 - Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) / GIRO, LON = x => (x - .5) * 360, LAT = y => (Math.atan(Math.exp((.5 - y) * GIRO)) - Math.PI / 4) * 2 / RAD;
/** Punti dello schermo per un giro del mondo a un certo ingrandimento, e il contrario. */
export const punti = z => 256 * 2 ** z, zoomDi = s => Math.log2(s / 256);
/** Andamento dell'ingrandimento animato di Leaflet: cubic-bezier(0, 0, .25, 1). */
export function andamento(x) { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 24; i++) { const t = (a + b) / 2; if (.75 * (1 - t) * t * t + t ** 3 < x) a = t; else b = t; } const t = (a + b) / 2; return 3 * (1 - t) * t * t + t ** 3; }
/** Quello che deve inquadrare la scena per combaciare con la mappa: centro, punti per chilometro verso est (kx) e verso nord (kz),
    e di quanti punti va alzata (su). La mappa si allunga andando verso nord e la scena no: tra il bordo basso e quello alto della regione
    che si vede si prende la retta che sbaglia meno, e lo scarto resta sotto i 3 punti anche su uno schermo grande. */
export function combacia({ x, y, s }, h, kmLon) {
  const lat = LAT(y), Y = f => (y - MY(f)) * s; let a = Math.max(44.75, LAT(y + h / 2 / s)), b = Math.min(47.12, LAT(y - h / 2 / s)); if (!(b - a > 1e-4)) { a = lat - .01; b = lat + .01; }
  const p = (Y(b) - Y(a)) / (b - a), corda = f => Y(a) + (f - a) * p, c = (a + b) / 2; return { lat, lon: LON(x), kx: s / 360 / kmLon, kz: p / KM_LAT, su: corda(lat) - (corda(c) - Y(c)) / 2 };
}
/** Ingrandimento della mappa che mostra la stessa altezza di terreno vista da una camera a d chilometri, e il contrario. */
export const zoomPer = (d, h, lat) => zoomDi(h * 360 * KM_LAT * Math.cos(lat * RAD) / (d * TAN)), distanzaPer = (z, h, lat) => h * 360 * KM_LAT * Math.cos(lat * RAD) / (punti(z) * TAN);

let L = null;
async function libreria() {
  if (L) return L; const css = new Promise(si => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../fissi/leaflet.css', import.meta.url); l.onload = l.onerror = si; document.head.append(l); });
  const [m] = await Promise.all([import('../fissi/leaflet.js'), css]); return L = m;
}

export class Piana {
  /** prima: l'elemento sopra al quale la mappa non deve andare. dillo: tocco, fermo, muta. */
  static async crea(el, prima, dillo) { await libreria(); return new Piana(el, prima, dillo); }
  constructor(el, prima, dillo) {
    const c = this.c = document.createElement('div'); c.className = 'stradale'; el.insertBefore(c, prima); this.el = el;
    const m = this.m = new L.Map(c, { zoomControl: false, attributionControl: false, center: [45.93, 11.6], zoom: 9, minZoom: 7, maxZoom: 16, maxBounds: [[44, 9.2], [47.9, 14.3]], maxBoundsViscosity: .7, wheelPxPerZoomLevel: 80 });
    this.t = new L.TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, keepBuffer: 1 }).addTo(m); let rotti = 0, presi = 0; this.t.on('tileload', () => { presi++; }).on('tileerror', () => { if (++rotti === 6 && !presi) dillo('muta'); });
    m.on('zoomanim', e => { this.salto = { t0: document.timeline?.currentTime ?? performance.now(), da: this.ultimo, a: { x: MX(e.center.lng), y: MY(e.center.lat), s: punti(e.zoom) } }; }); m.on('click', e => dillo('tocco', { x: e.containerPoint.x, y: e.containerPoint.y, lat: e.latlng.lat, lon: e.latlng.lng })); m.on('moveend', () => dillo('fermo'));
    this.salto = null; this.ultimo = null; this.stato(0);
  }
  /** Dov'è la mappa adesso: centro in Mercatore e scala. Durante l'ingrandimento animato fa la stessa strada dei riquadri. */
  stato(t) {
    const q = this.m.getCenter(), o = { x: MX(q.lng), y: MY(q.lat), s: punti(this.m.getZoom()) }, a = this.salto; if (a) { const n = this.corsa(), e = a.da ? andamento((n ? n.currentTime ?? 0 : t - a.t0 - 16) / 250) : 1; if (e >= 1) this.salto = null; else { o.s = (1 - e) * a.da.s + e * a.a.s; for (const k of ['x', 'y']) o[k] = ((1 - e) * a.da[k] * a.da.s + e * a.a[k] * a.a.s) / o.s; } }
    return this.ultimo = o;
  }
  /** L'animazione vera dei riquadri: parte un fotogramma dopo il comando, quindi il tempo si legge da lì. */
  corsa() { for (const c of this.c.querySelectorAll('.leaflet-tile-container')) { const n = c.getAnimations?.().find(n => n.transitionProperty === 'transform'); if (n) return n; } return null; }
  /** Punto della mappa sotto un punto dello schermo. */
  qui(x, y) { const q = this.m.containerPointToLatLng([x, y]); return { lat: q.lat, lon: q.lng }; }
  zoom() { return this.m.getZoom(); }
  intero(z) { return Math.max(this.m.getMinZoom(), Math.min(this.m.getMaxZoom(), Math.round(z))); }
  vai(lat, lon, z = this.m.getZoom(), dolce = false) { this.salto = null; this.m.stop(); if (dolce) this.m.flyTo([lat, lon], this.intero(z), { duration: .7 }); else this.m.setView([lat, lon], this.intero(z), { animate: false }); }
  /** Come abbraccia di Vista, vista dall'alto. bordi: quanti punti sono coperti a sinistra, in alto, a destra e in basso. */
  abbraccia(l, [a, b, c, d], dolce) {
    const M = 14, D = this.m.getSize(), z0 = this.m.getZoom(); if (l.every(p => { const q = this.m.latLngToContainerPoint([p[0], p[1]]); return q.x > a + M && q.x < D.x - c - M && q.y > b + M && q.y < D.y - d - M; })) return;
    const B = L.latLngBounds(l.map(p => [p[0], p[1]])), z = l.length < 2 ? z0 : Math.min(z0, this.m.getBoundsZoom(B, false, [a + c + 2 * M, b + d + 2 * M])), q = this.m.unproject(this.m.project(B.getCenter(), z).add([(c - a) / 2, (d - b) / 2]), z); this.vai(q.lat, q.lng, z, dolce);
  }
  avvicina(k) { this.m.setZoom(this.intero(this.m.getZoom() + k)); }
  /** La regione deve starci tutta: su uno schermo grande l'ingrandimento più piccolo è uno in più che sul telefono. */
  misura(w, h) { this.m.invalidateSize({ animate: false }); this.m.setMinZoom(Math.max(7, Math.min(9, Math.floor(Math.log2(Math.min(w / 1.95, h / 2.36)) + .15)))); }
}
