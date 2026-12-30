// Calculs partagés par le robot et l'application.
export const ZONES = {
  estepona: ['Estepona', 90, 68, "Règles de la mairie à vérifier."],
  benahavis: ['Benahavís', 85, 62, "Village dans les terres : distance et règles à vérifier."],
  sanpedro: ['San Pedro de Alcántara', 90, 70, "Commune de Marbella : nouveau plan d'urbanisme depuis novembre 2026."],
  marbella: ['Marbella', 100, 70, "Nouveau plan d'urbanisme depuis novembre 2026, à vérifier parcelle par parcelle."],
  mijas: ['Mijas', 85, 70, "Règles de la mairie à vérifier."],
  fuengirola: ['Fuengirola', 85, 75, "Mesures annoncées contre les nouvelles locations touristiques, portée à confirmer."],
  benalmadena: ['Benalmádena', 78, 75, "Règles de la mairie à vérifier."],
  torremolinos: ['Torremolinos', 78, 77, "Règles de la mairie à vérifier."],
  malaga: ['Málaga ville', 90, 78, "Nouvelles licences largement gelées : viser un bien déjà licencié."]
};
// Ville sans chiffres propres : hypothèse prudente, à corriger dans l'onglet Villes.
export const AUTRE = [null, 75, 58, "Hypothèse générale : remplacez-la par de vrais chiffres."];
export const DEFAUTS = { buy: 10, works: 15000, conv: 45000, bath: 12000, comm: 16, mgmt: 10, clean: 28, stay: 3, fixed: 3000, target: 8, ltv: 30, rate: 4, years: 15, budget: 0, remise: 20, chMin: 8, chMax: 12, haut: 70, bas: 50, m2: 35 };
export function calc(s, price) {
  const inv = price * (1 + s.buy / 100) + s.r * s.works + s.miss * s.bath;
  const nights = s.r * 365 * s.occ / 100, rev = nights * s.adr;
  const noi = rev * (1 - (s.comm + s.mgmt) / 100) - nights / Math.max(s.stay, .5) * s.clean - s.fixed * s.r;
  const max = (noi / (s.target / 100) - s.r * s.works - s.miss * s.bath) / (1 + s.buy / 100);
  const loan = inv * s.ltv / 100, i = s.rate / 1200, m = Math.max(1, s.years * 12);
  const pay = 12 * (i ? loan * i / (1 - (1 + i) ** -m) : loan / m);
  return { inv, rev, noi, y: inv > 0 ? noi / inv : 0, max, cash: noi - pay, own: inv - loan };
}
// Nombre de logements à louer : annoncé, sinon estimé selon la surface (1 pour 35 m² au départ).
export function unites(b, S = DEFAUTS) {
  if (b.unites) return { n: b.unites, estime: false };
  if (b.ch) return { n: b.ch, estime: false };
  return { n: b.m2 ? Math.min(40, Math.floor(b.m2 / (S.m2 || 35))) : 0, estime: true };
}
// Pas de rendement pour un bail, un projet à construire ou une taille inconnue.
export const calculable = (b, S = DEFAUTS) => !b.bail && !b.projet && !!b.prix && unites(b, S).n > 0;
export function reglages(b, S = DEFAUTS) {
  const z = ZONES[b.zone] || AUTRE, [adr, occ] = S.zones?.[b.zone] || [z[1], z[2]], u = unites(b, S);
  const heberg = b.genre === 'hebergement';
  return { ...S, adr, occ, r: u.n, works: heberg ? S.works : S.conv, miss: heberg && b.sdb != null ? Math.max(0, u.n - b.sdb) : 0 };
}
export function signaux(b, S = DEFAUTS) {
  const f = [], u = unites(b, S), s = reglages(b, S), c = calc(s, b.prix);
  f.push({ annoncee: ['Licence annoncée, à vérifier', 0], encours: ['Licence en cours', 1], sans: ['Sans licence', 1] }[b.licence] || ['Licence inconnue', 1]);
  if (b.bail) f.push(['Bail ou traspaso : on n\'achète pas les murs', 1]);
  if (b.projet) f.push(['Projet ou terrain, à construire', 1]);
  if (!u.n) f.push(['Nombre de chambres inconnu', 1]);
  else if (u.estime) f.push([`Environ ${u.n} logements estimés selon la surface`, 1]);
  if (u.n > 15) f.push(['Plus de 15 unités : réception', 1]);
  if (b.genre !== 'hebergement') f.push(['Immeuble à transformer', 1]);
  else if (b.sdb == null) f.push(['Salles de bain à vérifier', 1]);
  else if (s.miss) f.push([`${s.miss} salle${s.miss > 1 ? 's' : ''} de bain à créer`, 1]);
  f.push({ oui: ['Moins de 15 min à pied', 0], non: ['Plus de 15 min à pied', 1] }[b.marche] || ['Distance à pied à vérifier', 1]);
  if (!ZONES[b.zone] && !S.zones?.[b.zone]) f.push(['Prix par nuit supposé : à régler dans Villes', 1]);
  if (!b.bail && S.budget && c.inv > S.budget) f.push(['Dépasse votre budget, tout compris', 1]);
  return f;
}
// Note de potentiel sur 100, selon les paramètres choisis. Rendement 50, licence 15, bains 10, distance 10, taille 10, type 5.
export function note(b, S = DEFAUTS) {
  if (!calculable(b, S)) return null;
  const u = unites(b, S), c = calc(reglages(b, S), b.prix), heb = b.genre === 'hebergement', L = [];
  const fr = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), ratio = c.y * 100 / S.target;
  L.push([`Rendement de ${fr(c.y * 100)} % pour ${fr(S.target)} % visés` + (u.estime ? ', taille estimée' : ''), Math.max(0, Math.min(50, 40 * ratio)) * (u.estime ? .7 : 1), 50]);
  L.push({ annoncee: ['Licence annoncée', 15, 15], encours: ['Licence en cours', 9, 15], sans: ['Sans licence', 0, 15] }[b.licence] || ['Licence inconnue', 6, 15]);
  L.push(!heb ? ['Salles de bain à créer', 4, 10] : b.sdb == null ? ['Salles de bain inconnues', 5, 10] : [`${Math.min(b.sdb, u.n)} salles de bain pour ${u.n} logements`, 10 * Math.min(1, b.sdb / u.n), 10]);
  L.push({ oui: ['Moins de 15 min à pied', 10, 10], non: ['Plus de 15 min à pied', 0, 10] }[b.marche] || ['Distance inconnue', 5, 10]);
  L.push(u.estime ? ['Taille inconnue', 3, 10] : u.n >= S.chMin && u.n <= S.chMax ? ['Taille idéale', 10, 10] : u.n > 15 ? ['Plus de 15 logements : réception', 3, 10] : ['Taille hors de votre idéal', 6, 10]);
  L.push(heb ? ['Déjà un hébergement', 5, 5] : ['Immeuble à transformer', 0, 5]);
  const lignes = L.map(([t, p, m]) => [t, Math.round(p), m]);
  let n = lignes.reduce((a, l) => a + l[1], 0), limite = null;
  const plafond = (v, t) => { if (n > v) { n = v; limite = t; } };
  if (ratio < 1) (c.max > 0 ? 1 - c.max / b.prix : 1) * 100 > S.remise ? plafond(S.bas - 1, `il faudrait plus de ${fr(S.remise)} % de remise`) : plafond(S.haut - 1, 'objectif non atteint au prix demandé');
  if (!heb) plafond(S.haut - 1, 'transformation à faire autoriser par la mairie');
  if (!ZONES[b.zone] && !S.zones?.[b.zone]) plafond(S.haut - 1, 'prix par nuit supposé : réglez cette ville dans Villes');
  if (b.marche === 'non') plafond(S.bas - 1, 'trop loin à pied');
  if (S.budget && c.inv > S.budget) plafond(S.bas - 1, 'dépasse votre budget');
  const niveau = n >= S.haut ? 'haut' : n >= S.bas ? 'moyen' : 'bas';
  return { n, niveau, verdict: niveau === 'haut' ? 'Vaut le coup' : niveau === 'bas' ? 'À écarter' : ratio < 1 ? 'À négocier' : 'À vérifier', lignes, limite };
}
