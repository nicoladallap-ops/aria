// Attrezzi comuni alle prove: carica rilievo, sfondo e istantanee vere dal ramo dati-prova.
import fs from 'fs';
import { Rilievo, Griglia, espandi } from '../sito/js/rilievo.js';
import { leggiFile, quote, componi, colonna, aQuota } from '../sito/js/sfondo.js';
import { pulisci } from '../sito/js/stazioni.js';
export const QUI = new URL('..', import.meta.url).pathname, DATI = process.env.DATI || '/home/claude/dati/';
export const meta = JSON.parse(fs.readFileSync(QUI + 'sito/fissi/luoghi.json')), R = new Rilievo(await espandi(fs.readFileSync(QUI + 'sito/fissi/terreno.bin')), meta.terreno);
export const REGIONE = { lon0: 10.36, lat0: 44.78, nx: 107, ny: 130, dlon: .026, dlat: .018 };
export const Q = quote(await leggiFile(fs.readFileSync(DATI + 'raccolta/sfondo/quote_icon-d2-ruc.bin')));
export const IST = JSON.parse(fs.readFileSync(DATI + 'istantanee.json')), ORE = Object.keys(IST);
const mem = {}; export async function sfondo(ora) { return mem[ora] ??= componi(Q, await leggiFile(fs.readFileSync(DATI + `raccolta/sfondo/${ora}.bin`)), null, 0); }
export const ms = o => Date.UTC(+o.slice(0, 4), +o.slice(4, 6) - 1, +o.slice(6, 8), +o.slice(8, 10));
export async function istante(ora) { const S = await sfondo(ora), c = colonna(S, 46, 11); const st = pulisci(IST[ora].map(s => ({ ...s, uff: true, t: null })), null, R, s => aQuota(colonna(S, s.lat, s.lon, c), s.z, 'p')); return { S, st, t: ms(ora) }; }
export const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length), med = a => a.reduce((s, x) => s + x, 0) / a.length;
