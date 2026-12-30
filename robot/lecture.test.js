import test from 'node:test';
import assert from 'node:assert/strict';
import { licence, marche, faits, zone, lieu } from './lecture.js';
import { calc, DEFAUTS, reglages, unites, signaux, note } from '../docs/calc.js';
test('licence', () => {
  for (const [t, r] of [['Hostal con licencia en trámite para alojamiento turístico', 'encours'], ['conservando aún su licencia', 'annoncee'], ['dispone de licencia turística en vigor', 'annoncee'], ['Con licencia para hostal', 'annoncee'], ['Se vende sin licencia', 'sans'], ['posibilidad de obtener licencia turística', 'inconnue'], ['Restaurante con licencia', 'inconnue'], ['licencia de obras concedida', 'inconnue'], ['con licencia de primera ocupación', 'inconnue'], ['Edificio reformado', 'inconnue'], ['inscrito en el Registro de Turismo de Andalucía', 'annoncee']]) assert.equal(licence(t), r, t);
});
test('distance', () => {
  for (const [t, r] of [['a solo 5 minutos a pie de la playa', 'oui'], ['a tan solo 500 metros de la playa', 'oui'], ['a 20 minutos en coche de la playa', 'inconnu'], ['a 10 minutos en coche de la playa', 'inconnu'], ['a 3.000 metros de la playa', 'non'], ['primera línea de playa', 'oui'], ['Bonito edificio', 'inconnu']]) assert.equal(marche(t), r, t);
});
test('zones', () => {
  assert.deepEqual(lieu('Distrito Centro. Málaga Capital'), { zone: 'malaga' }); assert.deepEqual(lieu('Rincón de la Victoria'), { zone: 'rincon-de-la-victoria', ville: 'Rincón de la Victoria' });
  assert.deepEqual(lieu('Vélez-Málaga'), { zone: 'velez-malaga', ville: 'Vélez-Málaga' }); assert.equal(lieu('Málaga'), null); assert.equal(lieu('La Cala del Moral').zone, 'rincon-de-la-victoria'); assert.deepEqual(lieu('Torre del Mar'), { zone: 'velez-malaga', ville: 'Vélez-Málaga' }); assert.equal(lieu('Alora').ville, 'Álora'); assert.equal(lieu('Distrito San Pedro de Alcántara. Marbella').zone, 'sanpedro'); assert.equal(zone('San Pedro de Alcántara, Marbella'), 'sanpedro'); assert.equal(zone('Vélez-Málaga'), null); assert.equal(zone('Ronda'), null); });
test('faits', () => {
  const a = faits('605 m² 13 hab. 13 baños Hipoteca Descripción HOSTAL EN VENTA. Este hostal en pleno funcionamiento. 4 estudios completos, 7 habitaciones dobles', 'Edificio residencial de 605 m²');
  assert.deepEqual([a.ch, a.sdb, a.m2, a.genre, a.unites], [13, 13, 605, 'hebergement', undefined]);
  assert.equal(faits('edificio de 3 plantas con 9 apartamentos. Negocio en funcionamiento. licencia para aparthotel. 16 habitaciones', 'Edificio').unites, 9);
  assert.equal(faits('7 habitaciones principales. 3 estudios independientes', 'Hostal de 10 habitaciones').unites, undefined);
  assert.equal(faits('Traspaso de hostal 250.000 € Alquiler: 3.000 €', 'Hotel de 18 habitaciones').bail, true);
  assert.equal(faits('Hotel rústico. Hay nueve suites', 'Hotel').ch, 9);
  const v = faits('Descripción '+'Hostal tranquilo. '.repeat(30)+' 0.5km a la playa Características dormitorios: 10 baños: 8 superficie: 2 m² Propiedades relacionadas Hostal de 32 habitaciones con licencia turística');
  assert.deepEqual([v.ch, v.sdb, v.m2, v.licence, v.marche], [10, 8, undefined, 'inconnue', 'oui']);
  assert.equal(faits('Hostal con luz solar todo el día', 'Hostal').projet, false);
  assert.equal(faits('Terreno con proyecto aprobado', 'Hotel').projet, true);
  assert.equal(faits('Apartamentos turísticos. Primera planta: apartamento de 2 dormitorios', 'Edificio').ch, null);
  const b = faits('727 m² 9 hab. Subtipo Hotel Descripción 7 apartamentos turísticos en funcionamiento', 'Edificio hotelero de 727 m²');
  assert.deepEqual([b.ch, b.unites, b.genre], [9, 7, 'hebergement']);
  assert.equal(faits('Edificio ideal para convertir en hotel boutique', 'Edificio de 300 m²').genre, 'immeuble');
});
test('calcul', () => {
  const s = { ...DEFAUTS, r: 10, miss: 7, adr: 100, occ: 70 }, c = calc(s, 990000);
  assert.equal(Math.round(c.inv), 1323000); assert.equal((c.y * 100).toFixed(1), '10.2');
  assert.ok(Math.abs(calc(s, c.max).y - .08) < 1e-9);
  assert.deepEqual(unites({ m2: 350 }), { n: 10, estime: true });
  assert.equal(reglages({ zone: 'marbella', genre: 'hebergement', ch: 10, sdb: 3 }).miss, 7);
  assert.equal(signaux({ zone: 'marbella', genre: 'immeuble', m2: 350, prix: 9e5 })[0][0], 'Licence inconnue');
});
test('note de potentiel', () => {
  const marbella = { zone: 'marbella', genre: 'hebergement', ch: 10, sdb: 3, prix: 990000, licence: 'annoncee', marche: 'oui' };
  const a = note(marbella); assert.deepEqual([a.n, a.verdict, a.limite], [93, 'Vaut le coup', null]);
  assert.equal(a.lignes.reduce((s, l) => s + l[2], 0), 100);
  const f = note({ zone: 'fuengirola', genre: 'hebergement', ch: 13, sdb: 13, prix: 1650000, licence: 'inconnue', marche: 'oui' });
  assert.deepEqual([f.n, f.verdict], [69, 'À négocier']);
  assert.equal(note({ ...marbella, prix: 3e6 }).verdict, 'À écarter');
  assert.equal(note(marbella, { ...DEFAUTS, budget: 1e6 }).n, 49);
  assert.equal(note({ ...marbella, marche: 'non' }).verdict, 'À écarter');
  assert.equal(note(marbella, { ...DEFAUTS, target: 12 }).verdict, 'À négocier');
  assert.equal(note({ zone: 'malaga', genre: 'immeuble', m2: 467, prix: 750000, licence: 'inconnue', marche: 'inconnu' }).verdict, 'À vérifier');
  assert.equal(note({ ...marbella, genre: 'immeuble' }).verdict, 'À vérifier');
  assert.equal(note({ ...marbella, bail: true }), null);
  assert.equal(unites({ m2: 350 }, { ...DEFAUTS, m2: 50 }).n, 7);
});
