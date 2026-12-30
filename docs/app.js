import { ZONES, AUTRE, DEFAUTS, calc, calculable, unites, reglages, signaux, note } from './calc.js';
const $ = i => document.getElementById(i), nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(Math.round(n)) + '\u00a0€', pc = n => (n * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '\u00a0%', dec = n => n.toLocaleString('fr-FR');
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const at = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); return e; };
const CLE = 'hotel-costa'; // Ne jamais changer : c'est là que vivent le tri et les notes.
const STAT = [['nouveau', 'À trier'], ['interesse', 'Intéressé'], ['visite', 'Visité'], ['rejete', 'Rejeté']];
const NIV = [['haut', 'Vaut le coup'], ['moyen', 'À négocier ou vérifier'], ['', 'Tous']];
const PARAMS = {
  cles: [['target', 'Rendement visé (% par an)', .5], ['budget', 'Budget total (€)', 50000], ['remise', 'Remise maximale espérée (%)', 1], ['m2', 'Surface par logement si le nombre est inconnu (m²)', 5], ['chMin', 'Taille idéale : au moins (chambres)', 1], ['chMax', 'Taille idéale : au plus (chambres)', 1]],
  notes: [['haut', 'Vaut le coup à partir de', 5], ['bas', 'À écarter en dessous de', 5]],
  couts: [['works', 'Travaux par chambre (€)', 1000], ['conv', 'Transformation par logement (€)', 1000], ['bath', 'Salle de bain créée (€)', 500], ['buy', "Frais d'achat (%)", .5], ['comm', 'Commission des sites (%)', 1], ['mgmt', 'Gestion (% des recettes)', 1], ['clean', 'Ménage par séjour (€)', 1], ['stay', 'Séjour moyen (nuits)', .5], ['fixed', 'Charges par chambre et par an (€)', 100], ['ltv', 'Part à crédit (%)', 5], ['rate', 'Taux du crédit (%)', .1], ['years', 'Durée du crédit (années)', 1]]
};
const PRE = [['Prix bas', 70, 83], ['Prix doux', 85, 82], ['Prix du marché', 95, 75], ['Prudent', 85, 65]];
let M = { avis: {}, manuels: [], couts: {}, zones: {}, filtre: 'actifs', f: {} }, D = { biens: [], sites: {} }, max = 20, vue = 'biens';
try { M = { ...M, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch {}
M.f = { genre: '', zone: '', tri: 'note', pot: '', ...M.f };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(M)); return true; } catch { return false; } };
const C = () => { const c = { ...DEFAUTS, ...M.couts, zones: M.zones }; c.target = Math.max(.5, c.target); c.m2 = Math.max(10, c.m2); c.haut = Math.min(100, Math.max(c.haut, c.bas + 1)); return c; };
let S = { ...C(), bien: '', nom: 'Exemple libre', prix: 100, ask: 1300000, r: 10, miss: 0, adr: 95, occ: 75 };
const cles = b => [b.id, ...(b.aussi || []).map(x => x.id)], avis = b => { for (const k of cles(b)) if (M.avis[k]) return M.avis[k]; return {}; };
// Villes suivies : celles de départ tant que rien n'a été coché. Le robot lit toute la province, l'application ne montre que ces villes.
const suivies = () => Array.isArray(M.villes) ? M.villes : Object.keys(ZONES), nomVille = k => ZONES[k]?.[0] || D.biens.find(b => b.zone === k && b.ville)?.ville || M.noms?.[k] || k;
const memeListe = (a, b) => [...a].sort().join() === [...b].sort().join(), aJour = () => memeListe(suivies(), D.suivies || Object.keys(ZONES));
const stat = b => avis(b).statut || 'nouveau', tous = () => { const s = suivies(); return [...M.manuels, ...D.biens.filter(b => s.includes(b.zone))]; };
const fin = b => calculable(b, C()) ? calc(reglages(b, C()), b.prix) : null;
const noter = (b, ch) => { const a = { ...avis(b), ...ch, maj: new Date().toISOString() }; for (const k of cles(b)) M.avis[k] = a; return garder(); };
const dateFr = s => new Date(s + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

function carte(b) {
  const P = C(), c = fin(b), nt = note(b, P), a = avis(b), h = b.histo || [], baisse = h.length > 1 && h.at(-1)[1] < h.at(-2)[1], jours = b.premier ? (Date.now() - Date.parse(b.premier)) / 864e5 : 99;
  const msg = at(el('span', { className: 'small soft' }), { role: 'status' }), dit = ok => { msg.textContent = ok ? 'Enregistré' : 'Non enregistré : mémoire du téléphone indisponible'; };
  const seg = at(el('div', { className: 'seg' }), { role: 'group', 'aria-label': 'Statut' });
  seg.append(...STAT.map(([k, n]) => { const x = at(el('button', { type: 'button', textContent: n }), { 'aria-pressed': stat(b) === k }); x.onclick = () => { dit(noter(b, { statut: k })); for (const y of seg.children) y.setAttribute('aria-pressed', y === x); entete(); }; return x; }));
  const com = el('textarea', { id: 'n-' + b.id, rows: 2, maxLength: 1000, value: a.note || '' }); com.oninput = () => dit(noter(b, { note: com.value }));
  const sim = el('button', { type: 'button', className: 'pri', textContent: 'Simuler' }); sim.onclick = () => simuler(b);
  const src = [b, ...(b.aussi || [])].filter(x => /^https:\/\//.test(x.url || '')), noms = [...new Set([b, ...(b.aussi || [])].map(x => x.site).filter(Boolean))];
  const liens = src.map(x => el('a', { className: 'btn', href: x.url, target: '_blank', rel: 'noopener noreferrer', textContent: x.site ? 'Voir sur ' + x.site : "Voir l'annonce" }));
  const need = c && 1 - c.max / b.prix, d = c ? [[b.genre === 'hebergement' ? 'Rendement estimé' : 'Rendement si transformable', pc(c.y)], ...(need <= 0 ? [['Coût total estimé', eur(c.inv)], [`Objectif de ${dec(P.target)}\u00a0%`, 'Atteint', 'bon']] : [[`Prix maximum pour ${dec(P.target)}\u00a0%`, c.max > 0 ? eur(Math.floor(c.max / 1000) * 1000) : 'Aucun'], ['Remise à obtenir', c.max <= 0 ? 'Impossible' : Math.ceil(need * 100) + '\u00a0%']])] : null;
  const tags = el('div', { className: 'tags' }, el('span', { className: 'verd ' + (nt?.niveau || 'nul'), textContent: nt ? nt.verdict : 'Non noté' }));
  if (b.actif === false) tags.append(el('span', { className: 'tag', textContent: "N'est plus en ligne" })); else if (baisse) tags.append(el('span', { className: 'tag', textContent: `Baisse : ${eur(h.at(-2)[1])} avant` })); else if (jours < 4 && stat(b) === 'nouveau' && b.premier) tags.append(el('span', { className: 'tag', textContent: 'Nouveau' }));
  const k = el('article', { className: 'bien' },
    el('div', { className: 'top' }, at(el('div', { className: 'ring ' + (nt?.niveau || 'nul') }, el('b', { textContent: nt ? nt.n : '–' })), { role: 'img', 'aria-label': nt ? `Note ${nt.n} sur 100` : 'Non noté', style: `--n:${nt ? nt.n : 0}` }),
      el('div', {}, el('h3', { textContent: b.nom }), el('div', { className: 'soft small', textContent: noms.length ? 'Trouvé sur ' + noms.join(' et ') : 'Ajouté à la main' }), tags)),
    el('div', { className: 'cap', textContent: b.premier ? "Dans l'annonce" : 'Vos informations' }), el('p', { className: 'prix', textContent: b.prix ? eur(b.prix) : 'Prix non indiqué' }),
    el('div', { className: 'soft small', textContent: [b.unites ? b.unites + ' logements' : b.ch ? b.ch + ' chambres' : '', b.sdb != null ? b.sdb + ' salles de bain' : '', b.m2 ? nf.format(b.m2) + ' m²' : '', b.premier ? 'vu le ' + dateFr(b.premier) : ''].filter(Boolean).join(' · ') }));
  if (d) {
    const s = reglages(b, P), R = (t, v, cl = '') => el('div', { className: cl }, el('span', { textContent: t }), el('b', { textContent: v }));
    k.append(el('div', { className: 'cap', textContent: "Estimé par l'application" }), el('dl', {}, ...d.map(x => el('div', {}, el('dt', { textContent: x[0] }), el('dd', { textContent: x[1], className: x[2] || '' })))),
      el('details', {}, el('summary', { textContent: 'Détail du calcul' }), el('div', { className: 'pq' },
        R("Prix demandé, dans l'annonce", eur(b.prix)), R(`Frais d'achat (${dec(s.buy)} %)`, eur(b.prix * s.buy / 100)), R(`${b.genre === 'hebergement' ? 'Travaux' : 'Transformation'} (${s.r} × ${eur(s.works)})`, eur(s.r * s.works)), ...(s.miss ? [R(`Salles de bain à créer (${s.miss} × ${eur(s.bath)})`, eur(s.miss * s.bath))] : []), R('Coût total', eur(c.inv), 'tot'),
        R(`Recettes par an (${dec(s.adr)} € la nuit, ${dec(s.occ)} % de remplissage)`, eur(c.rev)), R('Dépenses par an (sites, gestion, ménage, charges)', '−' + eur(c.rev - c.noi)), R('Bénéfice par an, avant impôts et crédit', eur(c.noi), 'tot'), R('Rendement : bénéfice ÷ coût total', pc(c.y), 'tot'),
        el('p', { className: 'expl', textContent: (need <= 0 ? `L'objectif de ${dec(P.target)} % est atteint au prix demandé.` : c.max > 0 ? `Pour atteindre ${dec(P.target)} %, il faudrait payer au plus ${eur(Math.floor(c.max / 1000) * 1000)}, soit ${Math.ceil(need * 100)} % de remise.` : `Aucun prix n'atteint ${dec(P.target)} %.`) + ` Seuls le prix, les chambres, les salles de bain et la surface viennent de l'annonce : tout le reste est estimé avec vos paramètres.` }))));
  }
  k.append(el('ul', { className: 'flags' }, ...signaux(b, P).map(f => el('li', { textContent: f[0], className: f[1] ? 'bad' : '' }))));
  if (nt) k.append(el('details', {}, el('summary', { textContent: 'Pourquoi cette note ?' }), el('div', { className: 'pq' }, ...nt.lignes.map(l => el('div', {}, el('span', { textContent: l[0] }), el('b', { textContent: `${l[1]} sur ${l[2]}` }))), ...(nt.limite ? [el('p', { textContent: `Note limitée à ${nt.n} : ${nt.limite}.` })] : []))));
  k.append(el('div', { className: 'act' }, ...(c ? [sim] : []), ...liens), el('div', { className: 'stackg' }, el('div', {}, el('span', { className: 'small', style: 'font-weight:650', textContent: 'Statut' }), seg), el('label', { htmlFor: com.id }, 'Commentaire', com), msg));
  if (!b.premier) { const x = el('button', { type: 'button', textContent: 'Supprimer ce bien' }); x.onclick = () => { if (x.dataset.ok) { M.manuels = M.manuels.filter(m => m.id !== b.id); garder(); liste(); } else { x.dataset.ok = 1; x.textContent = 'Toucher encore pour supprimer'; } }; k.lastChild.append(x); }
  return k;
}
const passe = (b, f) => f === 'tous' || (f === 'actifs' ? stat(b) !== 'rejete' && b.actif !== false : stat(b) === f);
// Biens qui passent les filtres de statut, de type et de ville, avec leur note.
function base() { const P = C(), f = M.f; return tous().filter(b => passe(b, M.filtre) && (!f.zone || b.zone === f.zone) && (!f.genre || (f.genre === 'bail' ? b.bail : !b.bail && b.genre === f.genre))).map(b => ({ b, nt: note(b, P), y: fin(b)?.y ?? -9 })); }
function entete(B = base()) {
  const T = tous();
  $('tiles').replaceChildren(...NIV.map(([k, n]) => { const x = at(el('button', { type: 'button', className: k || 'tout' }, el('b', { textContent: B.filter(v => !k || v.nt?.niveau === k).length }), n), { 'aria-pressed': M.f.pot === k }); x.onclick = () => { M.f.pot = k; garder(); max = 20; liste(); }; return x; }));
  $('f-stat').replaceChildren(...[['actifs', 'En cours'], ...STAT, ['tous', 'Tout']].map(([k, n]) => { const x = at(el('button', { type: 'button', textContent: `${n} · ${T.filter(b => passe(b, k)).length}` }), { 'aria-pressed': k === M.filtre }); x.onclick = () => { M.filtre = k; garder(); max = 20; liste(); }; return x; }));
}
function liste() {
  const B = base(), f = M.f, t = f.tri; entete(B);
  const L = B.filter(v => !f.pot || v.nt?.niveau === f.pot).sort((p, q) => t === 'date' ? String(q.b.premier || '9').localeCompare(p.b.premier || '9') : t === 'prix' ? (p.b.prix || 1e12) - (q.b.prix || 1e12) : t === 'rend' ? q.y - p.y : (q.nt?.n ?? -1) - (p.nt?.n ?? -1) || q.y - p.y);
  $('compte').textContent = L.length ? `${L.length} bien${L.length > 1 ? 's' : ''}` : '';
  $('liste').replaceChildren(...(L.length ? L.slice(0, max).map(x => carte(x.b)) : [el('p', { className: 'vide', textContent: !D.maj && !M.manuels.length ? 'Chargement des biens…' : f.pot === 'haut' ? 'Aucun bien ne vaut le coup avec ces filtres et vos paramètres. Regardez « À négocier ou vérifier ».' : 'Aucun bien avec ces filtres.' })])); $('plus').hidden = L.length <= max;
}
function simuler(b) { const s = reglages(b, C()); S = { ...S, ...s, bien: b.id, nom: b.nom, prix: 100, ask: b.prix }; aller('simuler'); }
function dessiner() {
  const T = tous().filter(b => fin(b) && b.actif !== false).sort((p, q) => (note(q, C())?.n ?? -1) - (note(p, C())?.n ?? -1)), sb = $('s-bien');
  if (sb !== document.activeElement) { sb.replaceChildren(new Option('Exemple libre', ''), ...T.map(b => new Option(`${b.nom} (${eur(b.prix)})`, b.id))); sb.value = S.bien; if (sb.selectedIndex < 0) sb.value = ''; }
  for (const k of ['prix', 'adr', 'occ', 'ask', 'r', 'works', 'miss']) { const e = $('s-' + k); if (e !== document.activeElement || e.type === 'range') e.value = S[k]; }
  const p = S.ask * S.prix / 100, c = calc(S, p), off = 100 - S.prix;
  $('o-prix').textContent = eur(p) + (off ? ` (−${off} %)` : ''); $('o-adr').textContent = S.adr + ' €'; $('o-occ').textContent = S.occ + ' %';
  $('phrase').textContent = `À ${eur(p)}, ce bien rapporte ${pc(c.y)} par an` + (c.y * 100 >= S.target ? ', objectif atteint.' : c.max > 0 ? `. Il faut viser ${eur(Math.floor(c.max / 1000) * 1000)}.` : ". Aucun prix n'atteint l'objectif.");
  $('nums').replaceChildren(...[['Prix par logement', eur(p / Math.max(1, S.r))], ['Coût total', eur(c.inv)], ['Recettes par an', eur(c.rev)], ['Bénéfice avant impôts et crédit', eur(c.noi)], ['Reste après crédit', eur(c.cash)], ['Apport nécessaire', eur(c.own)]].map(x => el('div', {}, el('dt', { textContent: x[0] }), el('dd', { textContent: x[1] }))));
  const R = [0, 5, 10, 15, 20, 25, 30], Y = R.map(d => calc(S, S.ask * (1 - d / 100)).y), top = Math.max(...Y, S.target / 100) * 1.2 || 1, need = S.ask ? 1 - c.max / S.ask : 0;
  $('bars').replaceChildren(...R.map((d, i) => { const b = el('button', { type: 'button', className: Y[i] * 100 >= S.target ? 'ok' : '', ariaLabel: `Remise ${d} %, rendement ${pc(Y[i])}` }, pc(Y[i]).replace(/\s%/, ''), el('i', { style: `height:${Math.max(0, Y[i] / top * 100)}%` })); b.onclick = () => { S.prix = 100 - d; dessiner(); }; return b; }), el('hr', { style: `bottom:${S.target / 100 / top * 100}%` }));
  $('x').replaceChildren(...R.map(d => el('span', { textContent: d ? `−${d} %` : 'Demandé' })));
  $('t-bars').textContent = c.max <= 0 ? 'Aucune remise ne suffit' : need <= 0 ? `Le prix demandé atteint déjà ${dec(S.target)} %` : `Il faut ${Math.ceil(need * 100)} % de remise pour ${dec(S.target)} %`;
  [...$('presets').children].forEach((b, i) => b.setAttribute('aria-pressed', PRE[i][1] === S.adr && PRE[i][2] === S.occ));
}
function etatVilles() {
  const s = suivies(); $('v-resume').textContent = s.length ? `${s.length} ville${s.length > 1 ? 's' : ''} suivie${s.length > 1 ? 's' : ''} : ${s.map(nomVille).sort((a, b) => a.localeCompare(b, 'fr')).join(', ')}.` : 'Aucune ville suivie : cochez-en au moins une.';
  $('v-notif').textContent = aJour() ? 'Les notifications suivent ces villes.' : lire(CLEG) ? 'Touchez « Chercher » en haut de l\'écran : le robot recevra cette liste et ses notifications la suivront.' : `Les notifications suivent encore l'ancienne liste (${(D.suivies || Object.keys(ZONES)).map(nomVille).join(', ')}). Pour qu'elles suivent la vôtre, enregistrez une clé GitHub dans Paramètres, puis touchez « Chercher ».`;
}
function villesPrix() {
  $('villes').replaceChildren(...suivies().map(k => {
    const z = ZONES[k] || [nomVille(k), AUTRE[1], AUTRE[2], AUTRE[3]], v = M.zones[k] || [z[1], z[2]], prix = el('b'), retour = el('button', { type: 'button', textContent: 'Revenir aux estimations' });
    const maj = () => { const m = calc({ ...C(), adr: v[0], occ: v[1], r: 10, miss: 0 }, 0).max; prix.textContent = m > 0 ? eur(Math.round(m / 10000) * 1000) : 'Trop bas'; retour.hidden = !M.zones[k]; }; maj();
    const champ = (i, nom, hi, u) => { const e = el('input', { type: 'number', id: `z-${k}-${i}`, min: 1, max: hi, inputMode: 'numeric', value: v[i] }); e.oninput = () => { const n = parseFloat(e.value); if (n > 0 && n <= hi) { v[i] = n; M.zones[k] = [...v]; garder(); maj(); } }; return el('label', { htmlFor: e.id, className: 'small' }, nom, e, el('span', { className: 'soft est', textContent: `Estimation de départ : ${z[i + 1]} ${u}` })); };
    retour.onclick = () => { delete M.zones[k]; garder(); villesPrix(); };
    return el('div', { className: 'li' }, prix, el('strong', { textContent: z[0] }), el('div', { className: 'soft small', textContent: 'Prix maximum par chambre. ' + z[3], style: 'margin:2px 0 8px' }), el('div', { className: 'g2' }, champ(0, 'Prix par nuit (€)', 1000, '€'), champ(1, 'Remplissage (%)', 100, '%')), retour);
  }));
}
function villes() {
  const s = suivies(), n = {}; for (const b of D.biens) if (b.actif !== false) n[b.zone] = (n[b.zone] || 0) + 1;
  const T = [...new Set([...Object.keys(ZONES), ...s, ...Object.keys(n)])].map(k => [k, nomVille(k)]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  $('v-som').textContent = `Ajouter ou retirer des villes (${T.length} possibles)`;
  $('choix').replaceChildren(...T.map(([k, nom]) => { const c = el('input', { type: 'checkbox', id: 'vc-' + k, checked: s.includes(k) }); c.onchange = () => { M.villes = [...suivies().filter(x => x !== k), ...(c.checked ? [k] : [])]; (M.noms ||= {})[k] = nom; optionsVilles(); garder(); etatVilles(); villesPrix(); }; return el('label', { htmlFor: c.id, className: 'coche' }, c, el('span', { textContent: nom }), el('small', { className: 'soft', textContent: n[k] ? `${n[k]} bien${n[k] > 1 ? 's' : ''}` : 'aucun bien' })); }));
  etatVilles(); villesPrix();
}
function optionsVilles() {
  const Z = suivies().map(k => new Option(nomVille(k), k)), a = $('a-zone').value;
  $('f-zone').replaceChildren(new Option('Toutes les villes', ''), ...Z); $('f-zone').value = M.f.zone; if ($('f-zone').selectedIndex < 0) $('f-zone').value = M.f.zone = '';
  $('a-zone').replaceChildren(...Z.map(o => o.cloneNode(true))); $('a-zone').value = a; if ($('a-zone').selectedIndex < 0) $('a-zone').selectedIndex = 0;
}
function sites() { $('sites').replaceChildren(...Object.values(D.sites).map(s => el('div', { className: 'li' }, el('b', { textContent: s.erreur ? 'En panne' : s.retenus + ' retenus' }), el('strong', { textContent: s.nom }), el('div', { className: 'soft small', textContent: s.erreur ? 'Le robot n\'a pas pu lire ce site au dernier passage.' : `${s.vues} annonces lues. ` + (Object.entries(s.ecartes).map(([k, n]) => `${n} ${k}`).join(', ') || 'Aucune écartée') + '.' })))); }
function aller(v, hash = true) {
  vue = ['biens', 'simuler', 'villes', 'reglages'].includes(v) ? v : 'biens';
  for (const b of $('nav').querySelectorAll('[data-v]')) { const o = b.dataset.v === vue; $('v-' + b.dataset.v).hidden = !o; o ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }
  if (hash) history.replaceState(null, '', '#' + vue); scrollTo(0, 0);
  ({ biens: liste, simuler: dessiner, villes, reglages: () => { sites(); notifs(); etatCle(); $('sauv').value = JSON.stringify(M); for (const c of Object.values(PARAMS).flat()) $('c-' + c[0]).value = { ...DEFAUTS, ...M.couts }[c[0]]; } })[vue]();
}
optionsVilles();
for (const [boite, L] of Object.entries(PARAMS)) $(boite).replaceChildren(...L.map(c => { const i = el('input', { type: 'number', id: 'c-' + c[0], min: 0, step: c[2], inputMode: 'decimal' }); i.oninput = () => { const v = parseFloat(i.value); if (v >= 0) { M.couts[c[0]] = v; $('c-msg').textContent = garder() ? 'Enregistré' : 'Non enregistré : mémoire du téléphone indisponible'; const { works, ...r } = C(); Object.assign(S, r); } }; return el('label', { htmlFor: i.id }, c[1], i); }));
$('defaut').onclick = () => { M.couts = {}; M.zones = {}; $('c-msg').textContent = garder() ? 'Valeurs de départ remises' : 'Non enregistré'; Object.assign(S, DEFAUTS); aller('reglages'); };
$('presets').replaceChildren(...PRE.map(p => { const b = el('button', { type: 'button', textContent: p[0] }); b.onclick = () => { S.adr = p[1]; S.occ = p[2]; dessiner(); }; return b; }));
for (const k of ['prix', 'adr', 'occ', 'ask', 'r', 'works', 'miss']) $('s-' + k).oninput = e => { const v = parseFloat(e.target.value); if (!(v >= 0)) return; S[k] = k === 'r' ? Math.min(60, Math.max(1, Math.round(v))) : v; dessiner(); };
$('s-bien').onchange = e => { const b = tous().find(x => x.id === e.target.value); e.target.blur(); if (b) simuler(b); else { S = { ...S, ...C(), bien: '', prix: 100 }; dessiner(); } };
for (const k of ['genre', 'zone', 'tri']) { $('f-' + k).value = M.f[k]; if ($('f-' + k).selectedIndex < 0) $('f-' + k).value = M.f[k] = k === 'tri' ? 'note' : ''; $('f-' + k).onchange = e => { M.f[k] = e.target.value; garder(); max = 20; liste(); }; }
$('plus').onclick = () => { max += 20; liste(); };
$('nav').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.v) aller(b.dataset.v); else if (b) { for (const d of $('aide').querySelectorAll('details')) d.open = false; const d = $('aide').querySelector(`[data-a=${vue}]`); if (d) d.open = true; $('aide').showModal(); $('aide').scrollTop = 0; } }; onhashchange = () => aller(location.hash.slice(1), false);
$('add').onsubmit = e => { e.preventDefault(); const n = k => $('a-' + k).value === '' ? null : +$('a-' + k).value; M.manuels = [{ id: 'main-' + Date.now(), nom: $('a-nom').value.trim(), zone: $('a-zone').value, prix: n('prix'), ch: n('ch'), sdb: n('sdb'), genre: $('a-genre').value, licence: $('a-lic').value, url: $('a-url').value.trim(), marche: $('a-marche').value, site: $('a-site').value.trim() }, ...M.manuels]; const ok = garder(); e.target.reset(); $('a-msg').textContent = ok ? 'Bien ajouté à la liste.' : 'Non enregistré : mémoire du téléphone indisponible.'; $('sauv').value = JSON.stringify(M); };
$('copier').onclick = async () => { $('sauv').value = JSON.stringify(M); try { await navigator.clipboard.writeText($('sauv').value); $('s-msg').textContent = 'Copié'; } catch { $('sauv').select(); $('s-msg').textContent = 'Copiez le texte sélectionné.'; } };
$('restaurer').onclick = () => { try { const x = JSON.parse($('sauv').value); if (typeof x.avis !== 'object' || !Array.isArray(x.manuels)) throw 0; M = { ...M, avis: { ...M.avis, ...x.avis }, manuels: [...x.manuels.filter(m => !M.manuels.some(k => k.id === m.id)), ...M.manuels], couts: x.couts || M.couts, zones: x.zones || M.zones, villes: Array.isArray(x.villes) ? x.villes : M.villes, noms: { ...M.noms, ...x.noms } }; optionsVilles(); aller('reglages', false); $('s-msg').textContent = garder() ? 'Restauré' : 'Non enregistré'; } catch { $('s-msg').textContent = "Ce texte n'est pas une sauvegarde valide."; } };
// Notifications : le téléphone fabrique sa clé et son abonnement ; le code obtenu permet seulement de lui écrire.
const CLEP = 'projet-costa-notif', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), oct = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const lireCle = () => { try { return JSON.parse(localStorage.getItem(CLEP)); } catch { return null; } };
async function notifs() {
  const ios = /iPhone|iPad/.test(navigator.userAgent), pose = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const pret = 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
  let etat = 'Une notification arrive dès qu\'un bien apparaît ou baisse de prix.', code = '';
  if (ios && !pose) etat = 'Sur iPhone, ouvrez d\'abord ce lien dans Safari, touchez Partager puis « Sur l\'écran d\'accueil ». Revenez ici depuis la nouvelle icône.';
  else if (!pret) etat = 'Ce navigateur ne reçoit pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent.';
  else if (Notification.permission === 'denied') etat = 'Les notifications sont bloquées. Autorisez-les pour Projet Costa dans les réglages du téléphone.';
  else { const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(), cle = lireCle(); if (s && cle) { const j = s.toJSON(); code = b64(new TextEncoder().encode(JSON.stringify({ v: 1, sub: { endpoint: j.endpoint, keys: j.keys }, cle }))); etat = 'Activées sur ce téléphone. Il reste à coller le code dans GitHub si ce n\'est pas fait.' + (D.notif?.perdus ? ' Au dernier envoi, un téléphone n\'a pas pu être joint : recollez ce code.' : ''); } }
  $('p-etat').textContent = etat; $('p-on').hidden = !!code || !pret || (ios && !pose) || Notification.permission === 'denied'; $('p-bloc').hidden = !code; $('p-code').value = code;
}
$('p-on').onclick = async () => {
  try {
    if (await Notification.requestPermission() !== 'granted') return notifs();
    const reg = await navigator.serviceWorker.ready; let cle = lireCle(); const vieux = await reg.pushManager.getSubscription();
    if (!cle || !vieux) { await vieux?.unsubscribe(); const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), { d, x, y } = await crypto.subtle.exportKey('jwk', k.privateKey); cle = { d, x, y }; localStorage.setItem(CLEP, JSON.stringify(cle)); await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from([4, ...oct(x), ...oct(y)]) }); }
    await reg.showNotification('Projet Costa', { body: 'Les notifications sont autorisées sur ce téléphone.', icon: 'icone-192.png' }); await notifs();
  } catch { $('p-etat').textContent = 'Activation impossible. Vérifiez la connexion Internet, puis réessayez.'; }
};
$('p-copier').onclick = async () => { try { await navigator.clipboard.writeText($('p-code').value); $('p-msg').textContent = 'Copié'; } catch { $('p-code').select(); $('p-msg').textContent = 'Copiez le texte sélectionné.'; } };
// Recherche à la demande : la clé GitHub reste sur le téléphone, hors de la sauvegarde, et n'est envoyée qu'à api.github.com.
const CLEG = 'projet-costa-github';
const lire = k => { try { return localStorage.getItem(k); } catch { return null; } };
const depot = () => { const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i), r = location.pathname.split('/')[1]; return lire('projet-costa-depot') || (m && r ? `${m[1]}/${r}` : null); }; // la première valeur sert aux essais
const etatCle = () => { $('g-etat').textContent = lire(CLEG) ? 'Une clé est enregistrée sur ce téléphone.' : 'Aucune clé enregistrée.'; $('g-non').hidden = !lire(CLEG); };
$('g-ok').onclick = () => { const v = $('g-cle').value.trim(); if (!/^(github_pat_|ghp_)\w{20,}$/.test(v)) { $('g-msg').textContent = 'Cette clé ne ressemble pas à une clé GitHub.'; return; } try { localStorage.setItem(CLEG, v); $('g-msg').textContent = 'Clé enregistrée.'; } catch { $('g-msg').textContent = 'Non enregistrée : mémoire du téléphone indisponible.'; } $('g-cle').value = ''; etatCle(); };
$('g-non').onclick = () => { try { localStorage.removeItem(CLEG); } catch {} $('g-msg').textContent = 'Clé effacée.'; etatCle(); };
let suivi = 0;
$('b-maj').onclick = async () => {
  const cle = lire(CLEG), d = depot(), dire = t => { $('etat').textContent = t; }, b = $('b-maj');
  if (!d) return dire("La recherche à la demande marche dans l'application en ligne, pas dans cet essai.");
  if (!cle) { aller('reglages'); $('g-msg').textContent = "Enregistrez d'abord une clé GitHub ici."; $('g-cle').scrollIntoView({ block: 'center' }); return; }
  if (aJour() && D.maj && Date.now() - Date.parse(D.maj) < 9e5) return dire('La dernière recherche a moins de 15 minutes. Réessayez un peu plus tard.');
  b.disabled = true; dire('Lancement de la recherche…');
  try {
    const r = await fetch(`https://api.github.com/repos/${d}/actions/workflows/veille.yml/dispatches`, { method: 'POST', headers: { authorization: 'Bearer ' + cle, accept: 'application/vnd.github+json', 'content-type': 'application/json' }, body: JSON.stringify({ ref: 'main', inputs: { villes: suivies().filter(k => /^[a-z0-9-]{2,40}$/.test(k)).slice(0, 80).join(',') } }) });
    if (!r.ok) { b.disabled = false; return dire([401, 403, 404].includes(r.status) ? 'GitHub a refusé la clé. Vérifiez-la dans Paramètres.' : 'GitHub ne répond pas. Réessayez plus tard.'); }
    dire('Recherche lancée. La liste se mettra à jour dans quelques minutes.');
    const avant = D.maj, limite = Date.now() + 6e5; clearInterval(suivi);
    suivi = setInterval(async () => { await charger(); if (D.maj !== avant) { clearInterval(suivi); b.disabled = false; } else if (Date.now() > limite) { clearInterval(suivi); b.disabled = false; dire("La recherche prend plus de temps que prévu. Rouvrez l'application un peu plus tard."); } }, 20000);
  } catch { b.disabled = false; dire('Pas de connexion. Réessayez plus tard.'); }
};
$('x-aide').onclick = () => $('aide').close();
async function charger() {
  navigator.clearAppBadge?.().catch(() => {});
  try { const r = await fetch('data/biens.json', { cache: 'no-store' }); if (!r.ok) throw 0; const d = await r.json(); if (d.maj === D.maj) return; D = d; const j = new Date(D.maj), h = (Date.now() - j) / 36e5; $('etat').textContent = `Dernière recherche : ${j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${j.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` + (h > 60 ? '. Le robot semble arrêté.' : ''); if (vue !== 'reglages' && !/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName)) aller(vue, false); }
  catch { if (!D.maj) $('etat').textContent = 'Biens non chargés. Vérifiez la connexion Internet.'; }
}
aller(location.hash.slice(1) || 'biens', false); charger(); document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
navigator.storage?.persist?.(); navigator.serviceWorker?.register('sw.js').catch(() => {});
