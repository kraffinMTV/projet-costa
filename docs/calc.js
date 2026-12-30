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
export const DEFAUTS = { buy: 10, works: 15000, conv: 45000, bath: 12000, comm: 16, mgmt: 10, clean: 28, stay: 3, fixed: 3000, target: 8, ltv: 30, rate: 4, years: 15, budget: 0 };
export function calc(s, price) {
  const inv = price * (1 + s.buy / 100) + s.r * s.works + s.miss * s.bath;
  const nights = s.r * 365 * s.occ / 100, rev = nights * s.adr;
  const noi = rev * (1 - (s.comm + s.mgmt) / 100) - nights / Math.max(s.stay, .5) * s.clean - s.fixed * s.r;
  const max = (noi / (s.target / 100) - s.r * s.works - s.miss * s.bath) / (1 + s.buy / 100);
  const loan = inv * s.ltv / 100, i = s.rate / 1200, m = Math.max(1, s.years * 12);
  const pay = 12 * (i ? loan * i / (1 - (1 + i) ** -m) : loan / m);
  return { inv, rev, noi, y: inv > 0 ? noi / inv : 0, max, cash: noi - pay, own: inv - loan };
}
// Nombre de logements à louer : annoncé, sinon estimé à 1 pour 35 m².
export function unites(b) {
  if (b.unites) return { n: b.unites, estime: false };
  if (b.ch) return { n: b.ch, estime: false };
  return { n: b.m2 ? Math.min(40, Math.floor(b.m2 / 35)) : 0, estime: true };
}
// Pas de rendement pour un bail, un projet à construire ou une taille inconnue.
export const calculable = b => !b.bail && !b.projet && !!b.prix && unites(b).n > 0;
export function reglages(b, S = DEFAUTS) {
  const z = ZONES[b.zone] || ZONES.fuengirola, [adr, occ] = S.zones?.[b.zone] || [z[1], z[2]], u = unites(b);
  const heberg = b.genre === 'hebergement';
  return { ...S, adr, occ, r: u.n, works: heberg ? S.works : S.conv, miss: heberg && b.sdb != null ? Math.max(0, u.n - b.sdb) : 0 };
}
export function signaux(b, S = DEFAUTS) {
  const f = [], u = unites(b), s = reglages(b, S), c = calc(s, b.prix);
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
  if (!b.bail && S.budget && c.inv > S.budget) f.push(['Dépasse votre budget, tout compris', 1]);
  return f;
}
