import { ZONES, DEFAUTS, calc, calculable, unites, reglages, signaux } from './calc.js';
const $ = i => document.getElementById(i), nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(Math.round(n)) + '\u00a0€', pc = n => (n * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '\u00a0%', dec = n => n.toLocaleString('fr-FR');
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const CLE = 'hotel-costa'; // Ne jamais changer : c'est là que vivent le tri et les notes.
const STAT = [['nouveau', 'À trier'], ['interesse', 'Intéressé'], ['visite', 'Visité'], ['rejete', 'Rejeté']];
const CLES = [['target', 'Rendement visé (% par an)', .5], ['budget', 'Budget total (€)', 50000]];
const COUTS = [['works', 'Travaux par chambre (€)', 1000], ['conv', 'Transformation par logement (€)', 1000], ['bath', 'Salle de bain créée (€)', 500], ['buy', "Frais d'achat (%)", .5], ['comm', 'Commission des sites (%)', 1], ['mgmt', 'Gestion (% des recettes)', 1], ['clean', 'Ménage par séjour (€)', 1], ['stay', 'Séjour moyen (nuits)', .5], ['fixed', 'Charges par chambre et par an (€)', 100], ['ltv', 'Part à crédit (%)', 5], ['rate', 'Taux du crédit (%)', .1], ['years', 'Durée du crédit (années)', 1]];
const PRE = [['Prix bas', 70, 83], ['Prix doux', 85, 82], ['Prix du marché', 95, 75], ['Prudent', 85, 65]];
let M = { avis: {}, manuels: [], couts: {}, zones: {}, filtre: 'actifs' }, D = { biens: [], sites: {} }, max = 20, vue = 'biens';
try { M = { ...M, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch {}
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(M)); return true; } catch { return false; } };
const C = () => ({ ...DEFAUTS, ...M.couts, zones: M.zones });
let S = { ...C(), bien: '', nom: 'Exemple libre', prix: 100, ask: 1300000, r: 10, miss: 0, adr: 95, occ: 75 };
const cles = b => [b.id, ...(b.aussi || []).map(x => x.id)], avis = b => { for (const k of cles(b)) if (M.avis[k]) return M.avis[k]; return {}; };
const stat = b => avis(b).statut || 'nouveau', tous = () => [...M.manuels, ...D.biens];
const fin = b => calculable(b) ? calc(reglages(b, C()), b.prix) : null;
const noter = (b, ch) => { const a = { ...avis(b), ...ch, maj: new Date().toISOString() }; for (const k of cles(b)) M.avis[k] = a; return garder(); };
const dateFr = s => new Date(s + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

function carte(b) {
  const c = fin(b), a = avis(b), h = b.histo || [], baisse = h.length > 1 && h.at(-1)[1] < h.at(-2)[1], jours = b.premier ? (Date.now() - Date.parse(b.premier)) / 864e5 : 99, msg = el('span', { className: 'small soft' }); msg.setAttribute('role', 'status');
  const sel = el('select', { id: 'st-' + b.id }); STAT.forEach(s => sel.append(new Option(s[1], s[0]))); sel.value = stat(b);
  sel.onchange = () => { msg.textContent = noter(b, { statut: sel.value }) ? 'Enregistré' : 'Non enregistré : mémoire du téléphone indisponible'; filtres(); };
  const note = el('textarea', { id: 'n-' + b.id, rows: 2, maxLength: 1000, value: a.note || '' }); note.oninput = () => { msg.textContent = noter(b, { note: note.value }) ? 'Enregistré' : 'Non enregistré : mémoire du téléphone indisponible'; };
  const sim = el('button', { type: 'button', className: 'pri', textContent: 'Simuler' }); sim.onclick = () => simuler(b);
  const liens = [b, ...(b.aussi || [])].filter(x => /^https:\/\//.test(x.url || '')).map(x => el('a', { className: 'btn', href: x.url, target: '_blank', rel: 'noopener noreferrer', textContent: b.aussi?.length ? x.site : "Voir l'annonce" }));
  const need = c && 1 - c.max / b.prix, d = c ? [[b.genre === 'hebergement' ? 'Rendement estimé' : 'Rendement si transformable', pc(c.y)], ['Prix cible', c.max > 0 ? eur(Math.floor(c.max / 1000) * 1000) : 'Aucun'], ['Remise à obtenir', c.max <= 0 ? 'Impossible' : need <= 0 ? 'Aucune' : Math.ceil(need * 100) + '\u00a0%']] : [['Rendement', 'Non calculé']];
  const k = el('article', { className: 'bien' });
  if (b.actif === false) k.append(el('span', { className: 'tag', textContent: "N'est plus en ligne" })); else if (baisse) k.append(el('span', { className: 'tag', textContent: `Baisse : ${eur(h.at(-2)[1])} avant` })); else if (jours < 4 && stat(b) === 'nouveau' && b.site) k.append(el('span', { className: 'tag', textContent: 'Nouveau' }));
  k.append(el('h3', { textContent: b.nom }), el('p', { className: 'soft', style: 'margin:4px 0 0', textContent: [b.prix ? eur(b.prix) : 'Prix non indiqué', b.unites ? b.unites + ' logements' : b.ch ? b.ch + ' chambres' : '', b.sdb != null ? b.sdb + ' salles de bain' : '', b.m2 ? nf.format(b.m2) + ' m²' : '', b.premier ? 'vu le ' + dateFr(b.premier) : 'ajouté à la main'].filter(Boolean).join(' · ') }),
    el('ul', { className: 'flags' }, ...signaux(b, C()).map(f => el('li', { textContent: f[0], className: f[1] ? 'bad' : '' }))),
    el('dl', {}, ...d.map(x => el('div', {}, el('dt', { textContent: x[0] }), el('dd', { textContent: x[1] })))),
    el('div', { className: 'stackg' }, el('div', { className: 'row' }, ...(c ? [sim] : []), ...liens), el('label', { htmlFor: sel.id }, 'Statut', sel), el('label', { htmlFor: note.id }, 'Commentaire', note), msg));
  if (!b.site) { const x = el('button', { type: 'button', textContent: 'Supprimer ce bien' }); x.onclick = () => { if (x.dataset.ok) { M.manuels = M.manuels.filter(m => m.id !== b.id); garder(); liste(); } else { x.dataset.ok = 1; x.textContent = 'Toucher encore pour supprimer'; } }; k.lastChild.append(x); }
  return k;
}
const passe = (b, f) => f === 'tous' || (f === 'actifs' ? stat(b) !== 'rejete' && b.actif !== false : stat(b) === f);
function filtres() {
  const T = tous();
  $('f-stat').replaceChildren(...[['actifs', 'En cours'], ...STAT, ['tous', 'Tous']].map(([k, n]) => { const x = el('button', { type: 'button', textContent: `${n} (${T.filter(b => passe(b, k)).length})` }); x.setAttribute('aria-pressed', k === M.filtre); x.onclick = () => { M.filtre = k; garder(); max = 20; liste(); }; return x; }));
}
function liste() {
  filtres();
  const g = $('f-genre').value, z = $('f-zone').value, t = $('f-tri').value;
  const L = tous().filter(b => passe(b, M.filtre) && (!z || b.zone === z) && (!g || (g === 'bail' ? b.bail : !b.bail && b.genre === g))).map(b => ({ b, y: fin(b)?.y ?? -9 }))
    .sort((p, q) => t === 'date' ? String(q.b.premier || '9').localeCompare(p.b.premier || '9') : t === 'prix' ? (p.b.prix || 1e12) - (q.b.prix || 1e12) : (q.b.genre === 'hebergement') - (p.b.genre === 'hebergement') || q.y - p.y);
  $('compte').textContent = L.length ? `${L.length} bien${L.length > 1 ? 's' : ''}` + (t === 'rend' && !g ? ', hôtels et hostals en premier' : '') : 'Aucun bien avec ces filtres.';
  $('liste').replaceChildren(...L.slice(0, max).map(x => carte(x.b))); $('plus').hidden = L.length <= max;
}
function simuler(b) { const s = reglages(b, C()); S = { ...S, ...s, bien: b.id, nom: b.nom, prix: 100, ask: b.prix }; aller('simuler'); }
function dessiner() {
  const T = tous().filter(b => fin(b) && b.actif !== false), sb = $('s-bien');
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
function villes() {
  $('villes').replaceChildren(...Object.entries(ZONES).map(([k, z]) => {
    const v = M.zones[k] || [z[1], z[2]], prix = el('b');
    const maj = () => { const m = calc({ ...C(), adr: v[0], occ: v[1], r: 10, miss: 0 }, 0).max; prix.textContent = m > 0 ? eur(Math.round(m / 10000) * 1000) : 'Trop bas'; }; maj();
    const champ = (i, nom, hi) => { const e = el('input', { type: 'number', id: `z-${k}-${i}`, min: 1, max: hi, inputMode: 'numeric', value: v[i] }); e.oninput = () => { const n = parseFloat(e.value); if (n > 0 && n <= hi) { v[i] = n; M.zones[k] = [...v]; garder(); maj(); } }; return el('label', { htmlFor: e.id, className: 'small' }, nom, e); };
    return el('div', { className: 'li' }, prix, el('strong', { textContent: z[0] }), el('div', { className: 'soft small', textContent: z[3], style: 'margin:2px 0 8px' }), el('div', { className: 'g2' }, champ(0, 'Prix par nuit (€)', 1000), champ(1, 'Remplissage (%)', 100)));
  }));
}
function sites() { $('sites').replaceChildren(...Object.values(D.sites).map(s => el('div', { className: 'li' }, el('b', { textContent: s.erreur ? 'En panne' : s.retenus + ' retenus' }), el('strong', { textContent: s.nom }), el('div', { className: 'soft small', textContent: s.erreur ? 'Le robot n\'a pas pu lire ce site au dernier passage.' : `${s.vues} annonces lues. ` + (Object.entries(s.ecartes).map(([k, n]) => `${n} ${k}`).join(', ') || 'Aucune écartée') + '.' })))); }
function aller(v, hash = true) {
  vue = ['biens', 'simuler', 'villes', 'reglages'].includes(v) ? v : 'biens';
  for (const b of $('nav').querySelectorAll('[data-v]')) { const o = b.dataset.v === vue; $('v-' + b.dataset.v).hidden = !o; o ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }
  if (hash) history.replaceState(null, '', '#' + vue); scrollTo(0, 0);
  ({ biens: liste, simuler: dessiner, villes, reglages: () => { sites(); notifs(); $('sauv').value = JSON.stringify(M); for (const c of [...CLES, ...COUTS]) $('c-' + c[0]).value = C()[c[0]]; } })[vue]();
}
const Z = Object.entries(ZONES).map(([k, z]) => [z[0], k]); Z.forEach(z => { $('f-zone').append(new Option(...z)); $('a-zone').append(new Option(...z)); });
for (const [boite, L] of [['cles', CLES], ['couts', COUTS]]) $(boite).replaceChildren(...L.map(c => { const i = el('input', { type: 'number', id: 'c-' + c[0], min: 0, step: c[2], inputMode: 'decimal' }); i.oninput = () => { const v = parseFloat(i.value); if (v >= 0) { M.couts[c[0]] = v; $('c-msg').textContent = garder() ? 'Enregistré' : 'Non enregistré : mémoire du téléphone indisponible'; const { works, ...r } = C(); Object.assign(S, r); } }; return el('label', { htmlFor: i.id }, c[1], i); }));
$('defaut').onclick = () => { M.couts = {}; M.zones = {}; $('c-msg').textContent = garder() ? 'Valeurs de départ remises' : 'Non enregistré'; Object.assign(S, DEFAUTS); aller('reglages'); };
$('presets').replaceChildren(...PRE.map(p => { const b = el('button', { type: 'button', textContent: p[0] }); b.onclick = () => { S.adr = p[1]; S.occ = p[2]; dessiner(); }; return b; }));
for (const k of ['prix', 'adr', 'occ', 'ask', 'r', 'works', 'miss']) $('s-' + k).oninput = e => { const v = parseFloat(e.target.value); if (!(v >= 0)) return; S[k] = k === 'r' ? Math.min(60, Math.max(1, Math.round(v))) : v; dessiner(); };
$('s-bien').onchange = e => { const b = tous().find(x => x.id === e.target.value); e.target.blur(); if (b) simuler(b); else { S = { ...S, ...C(), bien: '', prix: 100 }; dessiner(); } };
for (const k of ['genre', 'zone', 'tri']) $('f-' + k).onchange = () => { max = 20; liste(); };
$('plus').onclick = () => { max += 20; liste(); };
$('nav').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.v) aller(b.dataset.v); else if (b) { for (const d of $('aide').querySelectorAll('details')) d.open = false; const d = $('aide').querySelector(`[data-a=${vue}]`); if (d) d.open = true; $('aide').showModal(); $('aide').scrollTop = 0; } }; onhashchange = () => aller(location.hash.slice(1), false);
$('add').onsubmit = e => { e.preventDefault(); const n = k => $('a-' + k).value === '' ? null : +$('a-' + k).value; M.manuels = [{ id: 'main-' + Date.now(), nom: $('a-nom').value.trim(), zone: $('a-zone').value, prix: n('prix'), ch: n('ch'), sdb: n('sdb'), genre: $('a-genre').value, licence: $('a-lic').value, url: $('a-url').value.trim(), marche: 'inconnu' }, ...M.manuels]; const ok = garder(); e.target.reset(); $('a-msg').textContent = ok ? 'Bien ajouté à la liste.' : 'Non enregistré : mémoire du téléphone indisponible.'; $('sauv').value = JSON.stringify(M); };
$('copier').onclick = async () => { $('sauv').value = JSON.stringify(M); try { await navigator.clipboard.writeText($('sauv').value); $('s-msg').textContent = 'Copié'; } catch { $('sauv').select(); $('s-msg').textContent = 'Copiez le texte sélectionné.'; } };
$('restaurer').onclick = () => { try { const x = JSON.parse($('sauv').value); if (typeof x.avis !== 'object' || !Array.isArray(x.manuels)) throw 0; M = { ...M, avis: { ...M.avis, ...x.avis }, manuels: [...x.manuels.filter(m => !M.manuels.some(k => k.id === m.id)), ...M.manuels], couts: x.couts || M.couts, zones: x.zones || M.zones }; $('s-msg').textContent = garder() ? 'Restauré' : 'Non enregistré'; } catch { $('s-msg').textContent = "Ce texte n'est pas une sauvegarde valide."; } };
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
$('x-aide').onclick = () => $('aide').close();
async function charger() {
  navigator.clearAppBadge?.().catch(() => {});
  try { const r = await fetch('data/biens.json', { cache: 'no-store' }); if (!r.ok) throw 0; const d = await r.json(); if (d.maj === D.maj) return; D = d; const j = new Date(D.maj), h = (Date.now() - j) / 36e5; $('etat').textContent = `Dernière recherche : ${j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${j.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` + (h > 60 ? '. Le robot semble arrêté.' : ''); if (vue !== 'reglages' && !/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName)) aller(vue, false); }
  catch { if (!D.maj) $('etat').textContent = 'Biens non chargés. Vérifiez la connexion Internet.'; }
}
aller(location.hash.slice(1) || 'biens', false); charger(); document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
navigator.storage?.persist?.(); navigator.serviceWorker?.register('sw.js').catch(() => {});
