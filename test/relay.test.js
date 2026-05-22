'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const { validateCallbackUrl, sendCallback } = require('../src/relay');

test('accepts an expected localhost OAuth callback', () => {
  const callback = validateCallbackUrl(
    'http://localhost:36335/oauth2redirect?state=test-state&code=test-code'
  );
  assert.equal(callback.port, '36335');
  assert.equal(callback.pathname, '/oauth2redirect');
});

test('accepts IPv4 loopback callbacks', () => {
  const callback = validateCallbackUrl(
    'http://127.0.0.1:42000/callback?state=s&code=c'
  );
  assert.equal(callback.hostname, '127.0.0.1');
});

test('rejects non-loopback targets', () => {
  assert.throws(
    () => validateCallbackUrl('http://example.com:36335/oauth2redirect?state=s&code=c'),
    /Only localhost/
  );
});

test('rejects HTTPS and unexpected paths', () => {
  assert.throws(
    () => validateCallbackUrl('https://localhost:36335/oauth2redirect?state=s&code=c'),
    /Only http/
  );
  assert.throws(
    () => validateCallbackUrl('http://localhost:36335/admin?state=s&code=c'),
    /not supported/
  );
});

test('rejects URLs missing OAuth state or code', () => {
  assert.throws(
    () => validateCallbackUrl('http://localhost:36335/oauth2redirect?state=s'),
    /code and state/
  );
});

test('delivers the callback to a loopback listener', async () => {
  let received = '';
  const server = http.createServer((req, res) => {
    received = req.url;
    res.writeHead(200);
    res.end('ok');
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const callback = validateCallbackUrl(
    `http://127.0.0.1:${address.port}/oauth2redirect?state=safe-state&code=safe-code`
  );

  const response = await sendCallback(callback, 5);
  server.close();

  assert.equal(response.statusCode, 200);
  assert.equal(received, '/oauth2redirect?state=safe-state&code=safe-code');
});
