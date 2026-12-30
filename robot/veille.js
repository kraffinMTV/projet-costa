// Robot quotidien : cherche, trie, enregistre docs/data/biens.json et prévient les téléphones.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { SOURCES } from './sources.js';
import { texte, faits, zone, VERSION } from './lecture.js';
import { notifier } from './notifier.js';
import { calc, calculable, reglages, signaux, unites, ZONES } from '../docs/calc.js';

const FICHIER = new URL('../docs/data/biens.json', import.meta.url), TEST = process.argv.includes('--test');
const CRIT = { prixMin: 200000, prixMax: 2500000, uMin: 5, uMax: 22 };
const jour = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(new Date());
const pause = ms => new Promise(r => setTimeout(r, ms));
// Pour les essais : CACHE_DIR garde une copie des pages déjà lues.
async function get(url) {
  const f = process.env.CACHE_DIR && `${process.env.CACHE_DIR}/${createHash('md5').update(url).digest('hex')}.html`;
  if (f) try { return await readFile(f, 'utf8'); } catch {}
  const t = await telecharger(url); if (f) await writeFile(f, t); return t;
}
async function telecharger(url) {
  for (let essai = 0; ; essai++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; veille-immo/1.0)', 'accept-language': 'es' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) { const t = await r.text(); await pause(900); return t; }
      if (r.status < 500 || essai) throw Object.assign(new Error('refus ' + r.status), { fin: true });
    } catch (e) { if (e.fin || essai) throw e; }
    await pause(3000);
  }
}
let ancien = { biens: [], sites: {} };
try { ancien = JSON.parse(await readFile(FICHIER, 'utf8')); } catch {}
// Les notifications ne concernent que les villes suivies : celles de départ, ou celles envoyées par l'application.
const demande = (process.env.VILLES || '').split(',').map(x => x.trim().toLowerCase()).filter(x => /^[a-z0-9-]{2,40}$/.test(x)).slice(0, 80);
const suivies = demande.length ? [...new Set(demande)] : ancien.suivies || Object.keys(ZONES), suivi = b => suivies.includes(b.zone);
const premier = !ancien.biens.length, avant = new Map(ancien.biens.flatMap(b => [[b.id, b], ...(b.aussi || []).map(x => [x.id, { ...b, ...x, copie: true }])]));

const nomPropre = b => { const u = unites(b), z = b.ville || ZONES[b.zone]?.[0] || b.zone; const quoi = b.genre === 'hebergement' ? (b.unites ? 'Appartements touristiques' : 'Hôtel ou hostal') : 'Immeuble'; return `${quoi}${u.n && !u.estime ? `, ${u.n} ${b.unites ? 'logements' : 'chambres'}` : b.m2 ? `, ${b.m2} m²` : ''}, ${z}`; };

async function site(cle, S) {
  const info = { nom: S.nom, date: jour, vues: 0, retenus: 0, ecartes: {}, erreur: null }, out = [], ec = k => { info.ecartes[k] = (info.ecartes[k] || 0) + 1; };
  try {
    let der = 'aucune';
    const L = await S.liste(async u => { const t = await get(u); der = `${t.length} caractères, titre « ${texte(t.match(/<title[^>]*>([^<]{0,90})/i)?.[1] || 'absent')} »`; return t; }, suivies), vus = new Set(); info.vues = L.vues ?? L.length;
    if (!info.vues) throw new Error(`aucune annonce lue (dernière page : ${der})`);
    for (const a of L) {
      if (!a.ref || vus.has(a.ref)) continue; vus.add(a.ref);
      const id = cle + '-' + a.ref, v = avant.get(id);
      if (!a.zone && !L.zoneDansFiche) { ec('hors zone'); continue; }
      if (a.prix && !S.bail && ((a.prix < CRIT.prixMin && !S.mixte) || a.prix > CRIT.prixMax)) { ec('hors budget'); continue; }
      let b = v && v.version === VERSION && a.prix && v.prix === a.prix ? { ...v } : null;
      if (!b) {
        let t; try { t = S.corps(texte(await get(a.url))); } catch (e) { if (v) out.push({ ...v, dernier: jour, absent: 0 }); else ec('fiche illisible'); continue; }
        const pub = t.match(/publicado (\d\d)\/(\d\d)\/(\d{4})/i);
        if (pub && Date.now() - Date.parse(`${pub[3]}-${pub[2]}-${pub[1]}`) > 548 * 864e5) { ec('annonce trop ancienne'); continue; }
        const f = faits(t, a.titre), bail = !!S.bail || f.bail, z = a.zone || zone(t);
        if (!z) { ec('hors zone'); continue; }
        b = { id, site: S.nom, url: a.url, zone: z, ville: a.zone === z ? a.ville : undefined, prix: a.prix || S.prix?.(t) || null, ch: a.ch || f.ch || null, unites: f.unites || null, sdb: f.sdb ?? null, m2: a.m2 || f.m2 || null, licence: f.licence, marche: f.marche, genre: bail ? 'hebergement' : f.genre, projet: f.projet, bail, version: VERSION, lu: jour };
      }
      if (!b.prix && !b.bail) { ec('prix absent'); continue; }
      if (!b.bail && (b.prix < CRIT.prixMin || b.prix > CRIT.prixMax)) { ec('hors budget'); continue; }
      const u = unites(b);
      if (u.n && (u.n < CRIT.uMin || u.n > CRIT.uMax)) { ec(u.n < CRIT.uMin ? 'trop petit' : 'trop grand'); continue; }
      b.nom = nomPropre(b); b.premier = v?.premier || jour; b.dernier = jour; b.absent = 0; b.actif = true;
      b.histo = v?.histo || [[jour, b.prix]]; if (b.prix && b.histo.at(-1)[1] !== b.prix) b.histo = [...b.histo, [jour, b.prix]];
      out.push(b);
    }
    info.retenus = out.length;
  } catch (e) { info.erreur = String(e.message || e); }
  return { cle, info, out };
}
const R = await Promise.all(Object.entries(SOURCES).map(([k, S]) => site(k, S)));

// Fusion : biens lus, puis biens connus non revus.
let biens = R.flatMap(r => r.out); const lus = new Set(biens.map(b => b.id)), sites = {};
for (const r of R) sites[r.cle] = { ...r.info, panne: r.info.erreur ? (ancien.sites?.[r.cle]?.panne || 0) + 1 : 0 };
for (const b of avant.values()) if (!lus.has(b.id) && !(b.copie && !sites[b.id.split('-')[0]]?.erreur)) {
  const s = sites[b.id.split('-')[0]], ab = s && !s.erreur ? (b.absent || 0) + 1 : b.absent || 0;
  if ((Date.now() - Date.parse(b.dernier)) / 864e5 < 90) biens.push({ ...b, absent: ab, actif: ab < 3 });
}
// Doublons entre sites : même zone, même prix, surface ou chambres proches.
const richesse = b => (b.sdb != null) + !!b.ch + !!b.m2 + (b.licence !== 'inconnue') + (b.marche === 'oui') + (b.genre === 'hebergement');
biens.sort((a, b) => a.premier.localeCompare(b.premier) || richesse(b) - richesse(a) || a.id.localeCompare(b.id));
const uniques = [];
for (const b of biens) {
  delete b.aussi; delete b.copie;
  const j = b.prix && uniques.find(x => x.zone === b.zone && x.prix === b.prix && x.bail === b.bail && x.actif === b.actif && ((x.m2 && b.m2 && Math.abs(x.m2 - b.m2) / x.m2 < .04) || (x.ch && x.ch === b.ch)));
  if (j) { (j.aussi ||= []).push({ id: b.id, site: b.site, url: b.url }); for (const k of ['ch', 'sdb', 'm2', 'unites']) j[k] ??= b[k]; if (j.licence === 'inconnue') j.licence = b.licence; if (j.marche === 'inconnu') j.marche = b.marche; if (b.genre === 'hebergement') j.genre = b.genre; j.nom = nomPropre(j); } else uniques.push(b);
}
const rend = b => calculable(b) ? calc(reglages(b), b.prix) : null;
const connus = new Set(ancien.biens.flatMap(b => [b.id, ...(b.aussi || []).map(x => x.id)]));
const nouveaux = uniques.filter(b => b.actif && suivi(b) && ![b.id, ...(b.aussi || []).map(x => x.id)].some(i => connus.has(i)));
const baisses = uniques.filter(b => b.actif && suivi(b) && !nouveaux.includes(b) && b.histo.length > 1 && b.prix < avant.get(b.id)?.prix);

const eur = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, ' ') + ' €';
const lien = process.env.GITHUB_REPOSITORY ? `https://${process.env.GITHUB_REPOSITORY.split('/')[0].toLowerCase()}.github.io/${process.env.GITHUB_REPOSITORY.split('/')[1]}/` : 'https://example.com/';
const ligne = b => { const c = rend(b); return `${b.nom} : ${b.prix ? eur(b.prix) : 'prix non indiqué'}${c ? `, ${(c.y * 100).toFixed(1).replace('.', ',')} % par an` : ''}`; };
const tri = L => [...L].sort((a, b) => (b.genre === 'hebergement') - (a.genre === 'hebergement') || (rend(b)?.y ?? -1) - (rend(a)?.y ?? -1));
const compte = (n, un, plus) => n ? `${n} ${n > 1 ? plus : un}` : '';
function message() {
  const pannes = Object.values(sites).filter(s => s.panne === 3).map(s => s.nom);
  if (premier) return { titre: `${uniques.filter(suivi).length} biens à trier`, corps: tri(uniques.filter(suivi)).slice(0, 3).map(ligne).join('\n') };
  const L = [...tri(baisses).map(b => `Baisse : ${ligne(b)}, au lieu de ${eur(b.histo.at(-2)[1])}`), ...tri(nouveaux).map(ligne)];
  const titre = [compte(nouveaux.length, 'nouveau bien', 'nouveaux biens'), compte(baisses.length, 'baisse de prix', 'baisses de prix')].filter(Boolean).join(', ');
  const corps = [...L.slice(0, 4), L.length > 4 ? `Et ${L.length - 4} de plus dans l'application.` : '', pannes.length ? `Site illisible depuis 3 passages : ${pannes.join(', ')}.` : ''].filter(Boolean).join('\n');
  if (corps) return { titre: titre || 'Un site ne répond plus', corps, nombre: L.length };
  return process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? { titre: 'Recherche terminée', corps: 'Rien de nouveau. Les notifications marchent.' } : null;
}
const msg = message(), codes = [process.env.PUSH_1, process.env.PUSH_2, process.env.PUSH_3].filter(x => x?.trim());
let etats = [];
if (msg && !TEST) etats = await Promise.all(codes.map(c => notifier(c, msg, lien)));
const notif = msg && !TEST ? { ok: etats.filter(e => e === 'ok').length, perdus: etats.filter(e => e !== 'ok').length } : ancien.notif || { ok: 0, perdus: 0 };
if (etats.some(e => e !== 'ok')) process.exitCode = 1;
await writeFile(FICHIER, JSON.stringify({ maj: new Date().toISOString(), suivies, notif, sites, biens: uniques }, null, 1));
console.log(Object.values(sites).map(s => `${s.nom}: ${s.erreur ? 'ERREUR ' + s.erreur : `${s.vues} vues, ${s.retenus} retenus ${JSON.stringify(s.ecartes)}`}`).join('\n'));
console.log(`\n${uniques.length} biens uniques dont ${uniques.filter(suivi).length} dans les villes suivies, ${nouveaux.length} nouveaux, ${baisses.length} baisses. Notifications : ${etats.join(', ') || 'aucune envoyée'}\n\n${msg ? msg.titre + '\n' + msg.corps : 'Rien à signaler'}`);
if (Object.values(sites).every(s => s.erreur)) process.exitCode = 1;
