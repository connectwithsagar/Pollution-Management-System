import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionCodec, resolveJwtSecret } from '../backend/session.ts';

const payload = { uid: 'test-user', email: 'test@example.com', displayName: 'Test', role: 'user' as const };
const secret = resolveJwtSecret(undefined, false);
const session = createSessionCodec(secret);

test('production requires a configured strong secret', () => {
  assert.throws(() => resolveJwtSecret(undefined, true));
  assert.throws(() => resolveJwtSecret('change-me-in-production', true));
  assert.equal(resolveJwtSecret(secret, true), secret);
  assert.notEqual(resolveJwtSecret(undefined, false), secret);
});

test('valid tokens round-trip and tokens signed with other keys are rejected', () => {
  const token = session.signJwt(payload);
  assert.equal(session.verifyLocalJwt(token)?.uid, payload.uid);
  const different = createSessionCodec(resolveJwtSecret(undefined, false));
  assert.equal(different.verifyLocalJwt(token), null);
});

test('expired and tampered tokens are rejected', () => {
  assert.equal(session.verifyLocalJwt(session.signJwt(payload, -1)), null);
  const [header, body, signature] = session.signJwt(payload).split('.');
  const changed = Buffer.from(JSON.stringify({ ...payload, role: 'admin', exp: Date.now() })).toString('base64url');
  assert.equal(session.verifyLocalJwt([header, changed, signature].join('.')), null);
  assert.equal(session.verifyLocalJwt('not-a-token'), null);
  assert.equal(session.verifyLocalJwt([header, body, 'invalid'].join('.')), null);
});
