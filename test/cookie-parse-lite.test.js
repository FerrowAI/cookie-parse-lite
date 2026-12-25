const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parse, serialize, parseSetCookie } = require('../dist/index.js');

test('a value cannot add attributes or header lines', () => {
  for (const bad of ['x; Domain=evil.com', 'x\r\nSet-Cookie: a=b', 'a b', 'ü']) {
    assert.throws(() => serialize('n', bad), /encode it first/);
    assert.equal(serialize('n', encodeURIComponent(bad)), 'n=' + encodeURIComponent(bad));
  }
  for (const bad of ['', 'a b', 'a=b', 'a;b']) assert.throws(() => serialize(bad, 'x'), /cookie name/);
  assert.throws(() => serialize('n', 'x', { path: '/; Domain=evil.com' }), /cookie path/);
  assert.throws(() => serialize('n', 'x', { domain: 'a\r\nb' }), /cookie domain/);
  assert.throws(() => serialize('n', 'x', { maxAge: NaN }), /Max-Age/);
});

test('ordinary values pass, also base64 and JSON-like text', () => {
  assert.equal(serialize('id', 'abc=='), 'id=abc==');
  assert.equal(serialize('j', '{"a":1}'), 'j={"a":1}');
});

test('the first of two cookies with one name wins', () => {
  assert.deepEqual([...parse('a=1; b=x=y; a=2')], [['a', '1'], ['b', 'x=y']]);
});

test('Set-Cookie round trip', () => {
  const attributes = { maxAge: 60, path: '/', secure: true, httpOnly: true, sameSite: 'None' };
  assert.deepEqual(parseSetCookie(serialize('n', 'v', attributes)), { name: 'n', value: 'v', attributes });
});

test('sameSite and expires are checked too', () => {
  for (const bad of ['Lax; Domain=evil.com', 'Lax\r\nX-Other: 1', 'lax', 'x']) {
    assert.throws(() => serialize('n', 'v', { sameSite: bad }), /SameSite must be/);
  }
  assert.throws(() => serialize('n', 'v', { expires: new Date('no date') }), /valid Date/);
  assert.throws(() => serialize('n', 'v', { expires: { toUTCString: () => 'x; Domain=evil.com' } }), /valid Date/);
  assert.equal(serialize('n', 'v', { sameSite: 'Lax', expires: new Date(0) }), 'n=v; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax');
});

test('a Set-Cookie header without "=" is refused', () => {
  assert.throws(() => parseSetCookie('abc; Path=/'), /no "="/);
  assert.equal(parseSetCookie('a=; Path=/').value, '');
});
