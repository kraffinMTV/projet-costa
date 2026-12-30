// Lecture des pages : texte brut et repérage des faits utiles. Aucun texte d'annonce n'est conservé.
export const VERSION = 4;
const ent = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', euro: '€', sup2: '²' };
export const decode = s => String(s).replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&([a-z])(acute|grave|tilde|uml|circ);/gi, (_, l, a) => (l + { acute: '\u0301', grave: '\u0300', tilde: '\u0303', uml: '\u0308', circ: '\u0302' }[a.toLowerCase()]).normalize('NFC')).replace(/&([a-z]+\d?);/gi, (m, k) => ent[k.toLowerCase()] ?? m);
export const texte = h => decode(h.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export const plat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const nombre = s => { const n = parseInt(String(s).replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : null; };
export const jsonld = h => [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m => { try { const j = JSON.parse(m[1]); return Array.isArray(j) ? j : [j]; } catch { return []; } });

export function zone(s) {
  const t = plat(s);
  for (const [k, re] of [['sanpedro', /san pedro/], ['benahavis', /benahavis/], ['estepona', /estepona|cancelada/], ['marbella', /marbella/], ['mijas', /\bmijas|calahonda/], ['fuengirola', /fuengirola|boliches/], ['benalmadena', /benalmadena|arroyo de la miel/], ['torremolinos', /torremolinos|carihuela/], ['malaga', /malaga capital|malaga ciudad|ciudad de malaga|churriana/]]) if (re.test(t)) return k;
  return null;
}
const MOTS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15 };
const num = s => MOTS[s] ?? parseInt(s, 10);
const N = '(\\d{1,2}|' + Object.keys(MOTS).filter(k => k.length > 3).join('|') + '|dos)';

// Quartiers et hameaux rattachés à leur commune.
const VM = ['velez-malaga', 'Vélez-Málaga'], QUARTIERS = { 'torre-del-mar': VM, benajarafe: VM, 'caleta-de-velez': VM, almayate: VM, chilches: VM, 'torrox-costa': ['torrox', 'Torrox'], 'san-luis-de-sabinillas': ['manilva', 'Manilva'], sabinillas: ['manilva', 'Manilva'], 'la-cala-del-moral': ['rincon-de-la-victoria', 'Rincón de la Victoria'], alora: ['alora', 'Álora'], maro: ['nerja', 'Nerja'] };
// Ville d'une annonce : une des villes de départ, sinon la commune telle que le site la donne.
export function lieu(s) {
  const k = zone(s); if (k) return { zone: k };
  const nom = decode(String(s)).replace(/^Distrito [^.]*\.\s*/i, '').replace(/\s*[(,/].*$/, '').trim(), cle = plat(nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const a = QUARTIERS[cle]; if (a) return { zone: a[0], ville: a[1] };
  return cle.length > 1 && cle.length < 40 && !/^(malaga|costa-del-sol|andalucia|espana)$/.test(cle) ? { zone: cle, ville: nom } : null;
}
export function licence(t) {
  t = plat(t).replace(/licencia de (obras?|primera ocupacion|edificacion|ocupacion|construccion)/g, ' ').replace(/restaurante con licencia/g, ' ');
  if (/licencia[^.;]{0,50}(en tramite|en tramitacion|en proceso|solicitada|pendiente)|(tramitando|en tramite|tramitacion de)[^.;]{0,30}licencia/.test(t)) return 'encours';
  if (/sin licencia|no (dispone de|tiene|cuenta con) licencia/.test(t)) return 'sans';
  if (/(posibilidad|opcion|potencial|susceptible|podria|se puede|permite)[^.;]{0,40}licencia/.test(t)) return 'inconnue';
  if (/licencia[^.;]{0,25}(turistic|hotel|hostal|hosteler|hospedaje|alojamiento|vigente|en vigor|en regla|de apertura)|(conserva\w*|dispone de|cuenta con|con) (aun |todavia )?(su |la )?licencia|registro de turismo de andalucia|categoria[^.;]{0,30}llaves/.test(t)) return 'annoncee';
  return 'inconnue';
}
export function marche(t) {
  t = plat(t);
  let m = t.match(/([\d.]+) ?km a la playa/);
  if (m) return +m[1] <= 1.2 ? 'oui' : 'non';
  m = t.match(/(\d{1,3}) ?(?:min|minutos)\b(?! en coche| en auto| conduciendo)[^.;]{0,30}(?:playa|centro|paseo maritimo|mar\b)/);
  if (m && !/coche|conduc/.test(m[0]) && !/^[^.;]{0,20}(en coche|conduc)/.test(t.slice(m.index + m[0].length))) return +m[1] <= 15 ? 'oui' : 'inconnu';
  m = t.match(/(\d{1,3}(?:\.\d{3})?) ?(?:m|mts|metros)\b(?!²|2)[^.;]{0,20}(?:playa|paseo maritimo|mar\b)/);
  if (m) return nombre(m[1]) <= 1200 ? 'oui' : 'non';
  if (/(primera|segunda|1a|2a) linea|(escasos|pocos|unos) (metros|minutos a pie|pasos)[^.;]{0,40}(playa|paseo|centro)|casco antiguo|casco historico|pleno centro/.test(t)) return 'oui';
  return 'inconnu';
}
// Les pages montrent aussi des annonces voisines : on s'arrête avant.
export const sansVoisins = t => { const i = t.search(/propiedades relacionadas|(anuncios|inmuebles|propiedades|viviendas) (similares|parecidos|parecidas)|tambi[eé]n te puede|te puede interesar|otros anuncios/i); return i > 400 ? t.slice(0, i) : t; };

export function faits(t, titre = '') {
  t = sansVoisins(t);
  const p = plat(titre + ' . ' + t), o = {};
  // Chiffres de la fiche d'abord ; sinon le texte, sans compter les pièces d'un seul appartement.
  const total = re => { let best = null; for (const x of p.matchAll(re)) if (!/(apartamento|vivienda|estudio|piso|atico|duplex|loft|planta|suite|casa)s?\b[^.;:]{0,45}$/.test(p.slice(Math.max(0, x.index - 60), x.index))) best = Math.max(best || 0, num(x[1])); return best; };
  let m = p.match(/(\d{1,3}) hab\./) || p.match(/dormitorios: (\d{1,3})/); o.ch = m ? +m[1] : total(new RegExp('\\b' + N + ' (?:habitaciones|dormitorios|suites)', 'g'));
  if (!m && o.ch < 4) o.ch = null;
  m = p.match(/hab\. (\d{1,2}) banos?\b/) || p.match(/banos: (\d{1,3})/); o.sdb = m ? +m[1] : total(new RegExp('\\b' + N + ' (?:cuartos de )?banos', 'g'));
  if (!m && o.sdb < 3) o.sdb = null;
  m = p.match(/(\d[\d.]*) ?m(?:²|2) (?:construidos|de superficie)/) || p.match(/superficie[^.;]{0,30}construida[^.;\d]{0,30}(\d[\d.]*)/) || p.match(/(\d[\d.]*) ?m(?:²|2)/); if (m && nombre(m[1]) >= 40) o.m2 = nombre(m[1]);
  o.licence = licence(t); o.marche = marche(t);
  const heb = /\bhostal|\bhotel(?!es)|\bpension\b|\bapartahotel|aparthotel|hostel\b|albergue/;
  const appart = p.match(new RegExp('\\b' + N + ' (?:lujosos |modernos |amplios |nuevos )?(?:apartamentos(?: turisticos)?|estudios turisticos|viviendas turisticas)\\b'));
  const ex = /(posibilidad|potencial|ideal para|convertir|transformar|proyecto|apto para|viabilidad)[^.;]{0,60}(hotel|hostal|apartamentos turisticos)/;
  const actif = /(en (pleno )?funcionamiento|en explotacion|actualmente[^.;]{0,60}(hostal|hotel|turistic)|booking|huespedes)/.test(p);
  const titreHeb = heb.test(plat(titre)) || /subtipo hotel/.test(p);
  o.genre = titreHeb || (actif && (heb.test(p) || /apartamentos turisticos|viviendas turisticas/.test(p))) || (heb.test(p) && !ex.test(p) && o.licence === 'annoncee') ? 'hebergement' : 'immeuble';
  if (appart && o.genre === 'hebergement' && !/habitaciones (dobles|individuales|principales|privadas)/.test(p)) { const n = num(appart[1]); if (n >= 2 && (!o.ch || n < o.ch)) o.unites = n; }
  o.bail = /(?<!no es |no se )(\btraspaso (de |del |de un )?(hostal|hotel|negocio|pension)|\bse traspasa\b)|\balquiler: ?\d/.test(p);
  o.projet = /(?:venta (?:de )?|\bun |\beste |^)solar\b|solar (?:urbano|edificable|en venta)|\bterreno (?:con|para|urbano|edificable)|proyecto (aprobado|de construccion|basico)|para construir|por construir|obra nueva en construccion|ruina|sobre plano/.test(p);
  return o;
}
