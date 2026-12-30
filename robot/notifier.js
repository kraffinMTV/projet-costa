// Notifications Web Push (RFC 8291 et 8292), sans bibliothèque.
import crypto from 'node:crypto';
const u = b => Buffer.from(b).toString('base64url'), d = s => Buffer.from(s, 'base64url');
const hkdf = (sel, cle, info, n) => Buffer.from(crypto.hkdfSync('sha256', cle, sel, info, n));
export function chiffrer(texte, { p256dh, auth }, ecdh, sel = crypto.randomBytes(16)) {
  if (!ecdh) { ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); }
  const tel = d(p256dh), pub = ecdh.getPublicKey();
  const ikm = hkdf(d(auth), ecdh.computeSecret(tel), Buffer.concat([Buffer.from('WebPush: info\0'), tel, pub]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(sel, ikm, 'Content-Encoding: aes128gcm\0', 16), hkdf(sel, ikm, 'Content-Encoding: nonce\0', 12));
  const tete = Buffer.alloc(5); tete.writeUInt32BE(4096); tete[4] = pub.length;
  return Buffer.concat([sel, tete, pub, c.update(Buffer.concat([Buffer.from(texte), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
export function jeton(endpoint, cle, contact) {
  const corps = u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contact }));
  const sig = crypto.sign('sha256', Buffer.from(corps), { key: crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', ...cle }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${corps}.${u(sig)}, k=${u(Buffer.concat([Buffer.from([4]), d(cle.x), d(cle.y)]))}`;
}
// Renvoie 'ok', 'perdu' (téléphone désabonné ou code illisible) ou 'echec' (problème passager).
export async function notifier(code, contenu, contact) {
  let c; try { c = JSON.parse(d(code.trim()).toString()); if (!c.sub.endpoint || !c.cle.d) throw 0; } catch { return 'perdu'; }
  try {
    const body = chiffrer(JSON.stringify(contenu), c.sub.keys), headers = { authorization: jeton(c.sub.endpoint, c.cle, contact), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' };
    for (let essai = 0; ; essai++) {
      const r = await fetch(c.sub.endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(20000) });
      if (r.ok) return 'ok'; if ([401, 403, 404, 410].includes(r.status)) return 'perdu'; if (essai) return 'echec';
      await new Promise(f => setTimeout(f, 3000));
    }
  } catch { return 'echec'; }
}
