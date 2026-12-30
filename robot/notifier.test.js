import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { chiffrer, notifier } from './notifier.js';
const d = s => Buffer.from(s, 'base64url');
test('exemple officiel RFC 8291', () => {
  const e = crypto.createECDH('prime256v1'); e.setPrivateKey(d('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
  assert.equal(chiffrer('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, e, d('DGv6ra1nlYgDCS1FRnbzlw')).toString('base64url'),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('envoi signé, et téléphone désabonné', async () => {
  let recu, statut = 201; const s = http.createServer((q, r) => { recu = q.headers; q.resume(); r.writeHead(statut).end(); }).listen(0); await new Promise(f => s.on('listening', f));
  const k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), { d: priv, x, y } = k.privateKey.export({ format: 'jwk' }), t = crypto.createECDH('prime256v1'); t.generateKeys();
  const code = Buffer.from(JSON.stringify({ sub: { endpoint: `http://127.0.0.1:${s.address().port}/x`, keys: { p256dh: t.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }, cle: { d: priv, x, y } })).toString('base64url');
  assert.equal(await notifier(code, { titre: 'a' }, 'https://exemple.test/'), 'ok');
  const [, jwt] = recu.authorization.match(/t=([^,]+), k=/), [h, p, sig] = jwt.split('.');
  assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key: k.publicKey, dsaEncoding: 'ieee-p1363' }, d(sig)));
  statut = 410; assert.equal(await notifier(code, {}, 'https://exemple.test/'), 'perdu');
  assert.equal(await notifier('abc', {}, 'https://exemple.test/'), 'perdu'); s.close();
});
