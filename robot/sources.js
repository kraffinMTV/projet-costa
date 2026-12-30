// Une fonction par site : renvoie la liste brute des annonces de la zone.
import { decode, texte, jsonld, zone, nombre, plat } from './lecture.js';
const VILLES = ['estepona', 'marbella', 'mijas', 'fuengirola', 'benalmadena', 'torremolinos'];
const plusieurs = async (n, f) => { const out = []; for (let i = 1; i <= n; i++) { const r = await f(i); out.push(...r.items); if (!r.suite) break; } return out; };

export const SOURCES = {
  thinkspain: { nom: 'thinkSPAIN', mixte: true, async liste(get) {
    const out = [];
    for (const cat of ['hoteles', 'pensiones-hostales']) out.push(...await plusieurs(6, async i => {
      const h = await get(`https://www.thinkspain.com/es/venta-viviendas/malaga/${cat}${i > 1 ? '?numpag=' + i : ''}`);
      const L = (jsonld(h).find(j => j['@type'] === 'ItemList')?.itemListElement || []).map(x => x.item).filter(x => x?.url);
      return { suite: L.length >= 16, items: L.map(x => { const lieu = decode(x.name).match(/ en (.+?) en venta/)?.[1] || ''; return { ref: String(x.productID), url: x.url, titre: decode(x.name).replace(/\s*\(Ref.*$/, '').replace(/ - [\d.]+ €$/, ''), prix: nombre(x.offers?.price), zone: zone(/m[aá]laga/i.test(lieu) && !/v[eé]lez/i.test(lieu) ? 'malaga ciudad' : lieu), ch: +(x.name.match(/de (\d+) habitaciones/)?.[1] || 0) || null }; }) };
    }));
    return out;
  } , corps: t => { const i = t.lastIndexOf('Descripción'); return i > 0 ? t.slice(i, i + 6000) : t.slice(-6000); } },

  habitaclia: { nom: 'Habitaclia', async liste(get) {
    const out = [];
    for (const v of [...VILLES, 'malaga-capital']) out.push(...await plusieurs(5, async i => {
      const h = await get(`https://www.habitaclia.com/comprar/inversiones/malaga-provincia/${v}/s${i > 1 ? '/' + i : ''}`);
      const L = (jsonld(h).find(j => j['@type'] === 'ItemList')?.itemListElement || []).map(x => x.item).filter(x => x?.url);
      return { suite: L.length >= 25, items: L.map(x => ({ ref: x.url.match(/([0-9a-f-]{36})\/d/)?.[1], url: x.url, titre: decode(x.name), prix: nombre(x.offers?.price), m2: nombre(x.name.match(/de ([\d.]+) m²/)?.[1] || ''), zone: /san-pedro/.test(x.url) ? 'sanpedro' : zone(x.address?.addressLocality || v) })) };
    }));
    return out;
  }, corps: t => { const i = t.indexOf('Características del inmueble'); const j = t.search(/ m² (\d+ hab|Hipoteca|\d+ baño)/); return (j > 0 ? t.slice(Math.max(0, j - 10), j + 60) + ' . ' : '') + t.slice(Math.max(0, i), i + 6000); } },

  pisos: { nom: 'Pisos.com', async liste(get) {
    const out = [];
    for (const v of [...VILLES, 'malaga_capital']) out.push(...await plusieurs(4, async i => {
      const h = await get(`https://www.pisos.com/venta/edificios-${v}/${i > 1 ? i + '/' : ''}`);
      const blocs = h.split(/<div id="[\d.]+"\s+class="ad-preview/).slice(1);
      return { suite: blocs.length >= 30, items: blocs.map(b => { const url = b.match(/data-lnk-href="([^"]+)"/)?.[1] || ''; const lieu = texte(b.match(/ad-preview__subtitle[^>]*>([\s\S]*?)<\/p>/)?.[1] || ''); return { ref: url.match(/-(\d+)_\d+\/$/)?.[1], url: 'https://www.pisos.com' + url, titre: texte(b.match(/ad-preview__title[^>]*>([\s\S]*?)<\/a>/)?.[1] || ''), prix: nombre(texte(b.match(/ad-preview__price[^>]*>([\s\S]*?)<\/span>/)?.[1] || '')), m2: nombre(b.match(/([\d.]+)\s*m(?:²|&#xB2;)/i)?.[1] || ''), zone: zone(lieu) }; }).filter(x => /\/edificio/.test(x.url)) };
    }));
    return out;
  }, corps: t => { const i = t.indexOf('Descripción'); return t.slice(Math.max(0, i), i + 6000); } },

  oi: { nom: 'Oi Real Estate', async liste(get) {
    const vus = new Set();
    for (let i = 1; i <= 15; i++) {
      const h = await get(`https://www.oirealestate.net/venta/hoteles${i > 1 ? '/page-' + i : ''}`), avant = vus.size;
      for (const m of h.matchAll(/href="(?:https:\/\/www\.oirealestate\.net)?(\/propiedad\/\d+\/[^"]+)"/g)) vus.add(m[1]);
      if (vus.size === avant || !h.includes(`/venta/hoteles/page-${i + 1}"`)) break;
    }
    const U = [...vus];
    return Object.assign(U.map(u => ({ ref: u.match(/\d+/)[0], url: 'https://www.oirealestate.net' + u, titre: u.split('/').pop().replace(/-/g, ' '), zone: zone(u.replace(/-/g, ' ')) })).filter(x => x.zone), { vues: U.length });
  }, corps: t => t.slice(0, 9000), prix: t => nombre(t.match(/([\d.]{6,}) ?€/)?.[1] || '') },

  traspasobar: { nom: 'Traspasobar', bail: true, async liste(get) {
    const h = await get('https://www.traspasobar.com/anuncios-malaga/traspasos/hoteles-hostales/');
    const U = [...new Set([...h.matchAll(/href="(https:\/\/www\.traspasobar\.com\/anuncio\/malaga\/[^"]+-(\d+)\.html)"/g)].map(m => m[1]))];
    return Object.assign(U.map(u => ({ ref: u.match(/-(\d+)\.html/)[1], url: u, titre: 'Traspaso hostal', zone: null })), { vues: U.length, zoneDansFiche: true });
  }, corps: t => t.slice(0, 5000), prix: t => nombre(t.match(/([\d.]{4,}) ?(?:€|EUR)/)?.[1] || '') },

  negocios: { nom: 'Negociosenventa', bail: true, async liste(get) {
    const out = []; let vues = 0;
    for (let i = 1; i <= 5; i++) {
      const h = await get(`https://www.negociosenventa.es/traspaso/hosteleria/malaga${i > 1 ? '?page=' + i : ''}`);
      const U = [...new Set([...h.matchAll(/href="(?:https:\/\/www\.negociosenventa\.es)?(\/[a-z0-9-]+-\d+)"/g)].map(m => m[1]))]; vues += U.length;
      out.push(...U.filter(u => /hostal|hotel(?!er)|apartament|pension/.test(u)).map(u => ({ ref: u.match(/\d+$/)[0], url: 'https://www.negociosenventa.es' + u, titre: plat(u.slice(1).replace(/-\d+$/, '').replace(/-/g, ' ')), zone: zone(u.replace(/-/g, ' ')) })));
      if (!U.length) break;
    }
    return Object.assign(out, { vues, zoneDansFiche: true });
  }, corps: t => t.slice(0, 5000), prix: t => nombre(t.match(/([\d.]{4,}) ?€/)?.[1] || '') }
};
