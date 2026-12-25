// Le icone dei livelli: di che cosa si parla (il disegno) e con che colori è sulla mappa (la striscia sotto).
import { tavolozza } from './colori.js';
const NUVOLA = 'M7.2 13.6a3.9 3.9 0 0 1-.3-7.8 5.2 5.2 0 0 1 9.9 1.1 3.4 3.4 0 0 1 .4 6.7z', ASSI = 'M4.5 3.5V20H21';
/** Disegni su una griglia di 24. a: tratto colorato, p: pieno colorato; il colore è il primo valore. */
const DISEGNI = {
  T: ['#d8362c', '<path d="M9.4 14.1V5.6a2.6 2.6 0 0 1 5.2 0v8.5a4.5 4.5 0 1 1-5.2 0z"/><path class="a" d="M12 8.6V17"/><circle class="p" cx="12" cy="17.8" r="2.2"/>'],
  td: ['#1784c4', '<path d="M4.4 13.2C4.4 7 10 3.6 19.6 3.6c0 7.6-4.2 12-10.2 12-3 0-5-.8-5-2.4z"/><path d="M3.6 19.6C6 14.2 9.6 10.6 14 8.4"/><path class="p" d="M18 14.6c1.7 2.1 2.4 3.2 2.4 4.2a2.4 2.4 0 0 1-4.8 0c0-1 .7-2.1 2.4-4.2z"/>'],
  ur: ['#1784c4', '<path d="M12 2.8c4.3 5.2 6.6 8.4 6.6 11.5a6.6 6.6 0 0 1-13.2 0c0-3.1 2.3-6.3 6.6-11.5z"/><path class="a" d="M9.6 17.2l4.9-5.8"/><circle class="p" cx="9.6" cy="12.3" r="1.35"/><circle class="p" cx="14.5" cy="16.4" r="1.35"/>'],
  V: ['#1784c4', '<path d="M3 8.6h10.2a2.7 2.7 0 1 0-2.5-3.7"/><path class="a" d="M3 12.6h15.2a2.7 2.7 0 1 1-2.5 3.7"/><path d="M3 16.6h7.2a2.1 2.1 0 1 1-1.9 3"/>'],
  p: ['#d8362c', '<circle cx="12" cy="12" r="8.9"/><path d="M12 5.4v1.7M5.4 12h1.7M16.9 12h1.7M7.3 7.3l1.2 1.2M16.7 7.3l-1.2 1.2"/><path class="a" d="M12 13l3.5-5.1"/><circle class="p" cx="12" cy="13" r="1.5"/><path d="M9.4 17.6h5.2"/>'],
  pr: ['#1f6fd0', `<path d="${NUVOLA}"/><path class="a" d="M8.4 16.8l-1.2 3.4M12.4 16.8l-1.2 3.4M16.4 16.8l-1.2 3.4"/>`],
  dbz: ['#12a53a', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><path class="a" d="M12 12l6.3-6.4"/><path class="p" d="M7.2 12.8c1.2-.9 2.7-.3 2.8 1 .1 1.5-1 2.7-2.3 2.5-1.6-.2-1.9-2.5-.5-3.5z"/>'],
  nubi: ['#8fa3b5', '<path class="v" d="M6.8 18.6a4.5 4.5 0 0 1-.4-9 6.1 6.1 0 0 1 11.6 1.5 3.8 3.8 0 0 1 .3 7.5z"/><path d="M13.6 5a4.3 4.3 0 0 1 7.2 4.4"/>'],
  strati: ['#6d47c4', '<path class="v" d="M8.2 9.4a2.7 2.7 0 0 1-.1-5.4 3.9 3.9 0 0 1 7.3.8 2.4 2.4 0 0 1 .4 4.6z"/><path d="M4 13.4h7.4M13.6 13.4H20"/><path class="a" d="M3 17.4h10.6M15.8 17.4H21M4.6 21h5M11.8 21h7.6"/>'],
  base: ['#1f6fd0', '<path class="v" d="M7.2 10.4a3.4 3.4 0 0 1-.2-6.8 4.8 4.8 0 0 1 9.1.9 3 3 0 0 1 .5 5.9z"/><path class="a" d="M12 13.2v6.4M10 15.1l2-2 2 2M10 17.7l2 2 2-2"/><path d="M4.4 22h15.2"/>'],
  tetto: ['#e2622a', '<path class="v" d="M7.2 20.6a3.4 3.4 0 0 1-.2-6.8 4.8 4.8 0 0 1 9.1.9 3 3 0 0 1 .5 5.9z"/><path class="a" d="M12 10.4V4.4M9.4 7L12 4.4 14.6 7"/><path d="M4.4 2.2h15.2"/>'],
  neve: ['#3f8fe0', '<path d="M2.4 20.4L9.4 7.8l4.1 7 2-2.9 6.1 8.5z"/><path class="p" d="M9.4 7.8l-3 5.4 1.9-.8 1.4 1.5 1.5-1.6 1.3.6z"/><path class="a" d="M18.2 2.6v6M15.6 4.1l5.2 3M20.8 4.1l-5.2 3"/>'],
  z0: ['#1784c4', '<ellipse cx="8.6" cy="7.4" rx="2.7" ry="4.4"/><circle cx="15.2" cy="4.6" r="1.5"/><path class="a" d="M2.6 15.4h3M8.2 15.4h3M13.8 15.4h3M19.4 15.4h2"/><path d="M2.6 21.4l4.2-3.2 3.4 2 5-6.4 6.2 7.6"/>'],
  tw: ['#1784c4', '<path d="M6.3 13.7V5.4a2.3 2.3 0 0 1 4.6 0v8.3a4.2 4.2 0 1 1-4.6 0z"/><circle class="p" cx="8.6" cy="17.4" r="2"/><path class="a" d="M8.6 9v7"/><path class="p" d="M17.8 8c2.1 2.8 3 4.3 3 5.7a3 3 0 0 1-6 0c0-1.4.9-2.9 3-5.7z"/>'],
  cape: ['#e2622a', '<path d="M7.2 20.6a3.4 3.4 0 0 1-.7-6.7 3.3 3.3 0 0 1 1.3-5.3 4.7 4.7 0 0 1 8.4-.2 3.4 3.4 0 0 1 1.5 5.4 3.5 3.5 0 0 1-.6 6.8z"/><path class="a" d="M12 17.6V8.4M9 11.4l3-3 3 3"/>'],
  cin: ['#2f62c4', '<path class="a g" d="M3.4 8h17.2"/><path d="M6 4l1.5 3.2M11 4l1.5 3.2M16 4l1.5 3.2"/><path d="M12 21v-9M8.7 15.3L12 12l3.3 3.3"/>'],
  li: ['#e2622a', '<path d="M2.4 20.4c5.2 0 6-9.6 9.6-9.6s4.4 9.6 9.6 9.6"/><circle class="p" cx="12" cy="7" r="3"/><path d="M17 6.2c1.9.6 3 1.9 3.3 3.9M18.2 9l2.2 1.4 1.4-2.2"/>'],
  te: ['#e2622a', '<ellipse cx="9.4" cy="11.4" rx="4.7" ry="8"/><path d="M4.9 11.4h9"/><path class="a" d="M16 18.4h5a2.6 2.6 0 1 0-.8 1.8"/>'],
  conv: ['#1f6fd0', '<path d="M2.6 15h6M6.4 12.7L8.7 15l-2.3 2.3M21.4 15h-6M17.6 12.7L15.3 15l2.3 2.3"/><path class="a" d="M12 17.4V4.6M8.9 7.7L12 4.6l3.1 3.1"/><path d="M3 21h18"/>'],
  lcl: ['#1784c4', '<path class="v" d="M8.4 8.4a2.6 2.6 0 0 1-.1-5.2 3.7 3.7 0 0 1 6.9.7 2.3 2.3 0 0 1 .4 4.5z"/><path class="a" d="M2.6 11.6h2.8M8 11.6h2.8M13.4 11.6h2.8M18.8 11.6h2.6"/><path d="M12 20.8v-6.2M9.5 17.1l2.5-2.5 2.5 2.5M5 21.6h14"/>'],
  shear: ['#1f6fd0', '<path class="a" d="M4 5.4h15.6M16.8 2.6l2.9 2.8-2.9 2.8"/><path d="M4 12.4h9.6M11 9.8l2.7 2.6-2.7 2.6"/><path d="M4 19h4.4M6.4 17l2.1 2-2.1 2"/>'],
  srh: ['#8b2fb0', '<path class="a" d="M5.6 5c0-2 12.8-2 12.8 0S5.6 7.8 5.6 10.4s12.8 1.4 12.8 4-12.8 1.8-12.8 4.2c0 1.6 5 2.2 8.8 1.5"/><path class="a" d="M12.4 17.6l2.4 2.4-2.4 2"/>'],
  wms: ['#d9920a', '<path d="M7 13a3.8 3.8 0 0 1-.2-7.6 5.1 5.1 0 0 1 9.7 1.1 3.3 3.3 0 0 1 .6 6.5"/><path class="p" d="M13.4 8.6l-5 7.2h3.4l-1.5 5.8 5.6-7.8h-3.5z"/>'],
  grad: ['#d8362c', `<path d="${ASSI}"/><path class="s" d="M9.6 8.6v7h6.8"/><path class="a" d="M7.4 4.6l12 11.6"/>`],
  acqua: ['#3f8fe0', '<path class="p" d="M8 12.4h8v4.8a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z"/><path d="M5.8 3.6h12.4M7.2 3.6v13.6a3.6 3.6 0 0 0 3.6 3.6h2.4a3.6 3.6 0 0 0 3.6-3.6V3.6M13.8 7h3M14.8 9.8h2"/>'],
  th: ['#e2622a', '<ellipse cx="12" cy="12" rx="5.6" ry="8.8"/><path class="a" d="M6.6 12h10.8"/>'],
  q: ['#1d9a8c', '<path class="a" d="M6.6 18.6c-2.8-2.8 2.8-4.2 0-7s2.8-4.2 0-7M12 18.6c-2.8-2.8 2.8-4.2 0-7s2.8-4.2 0-7M17.4 18.6c-2.8-2.8 2.8-4.2 0-7s2.8-4.2 0-7"/><path d="M3.4 21.6h17.2"/>'],
  inv: ['#d8362c', `<path d="${ASSI}"/><path class="a" d="M11.6 18.6l-3.4-4.4 9.4-4L13.8 4"/>`],
  w: ['#1f6fd0', '<path class="a" d="M7.6 20.4V4M4 7.6L7.6 4l3.6 3.6"/><path class="g2" d="M16.4 3.6V20M12.8 16.4l3.6 3.6 3.6-3.6"/>'],
  conta: ['#23734f', '<path d="M12 21.6c-4.6-5-6.9-8.6-6.9-11.8a6.9 6.9 0 0 1 13.8 0c0 3.2-2.3 6.8-6.9 11.8z"/><circle class="p" cx="12" cy="9.8" r="2.9"/>'],
  '': ['#8a9aa0', '<path class="v" d="M2.4 19.4L9 7.6l4 6.8 2.4-3.4 6.2 8.4z"/>'],
};
const striscia = n => { if (!n) return 'none'; const t = tavolozza(n), c = []; for (let k = 0; k <= 8; k++) { const o = Math.round((.03 + .94 * k / 8) * 255) * 4; c.push(`rgba(${t[o]},${t[o + 1]},${t[o + 2]},${Math.max(.22, t[o + 3] / 255)})`); } return `linear-gradient(90deg,${c.join(',')})`; };
/** Riquadro con il disegno e, sotto, i colori della scala. */
export function icona(n, classe = '') { const [c, d] = DISEGNI[n] || DISEGNI[''], i = document.createElement('i'); i.className = ('ico ' + classe).trim(); i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--c', c); i.innerHTML = `<svg viewBox="0 0 24 24">${d}</svg>`; if (n) { const s = document.createElement('b'); s.style.backgroundImage = striscia(n); i.append(s); } return i; }
export const haIcona = n => n in DISEGNI;
