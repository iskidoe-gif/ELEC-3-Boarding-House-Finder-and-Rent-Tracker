import { describe, test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';

describe('Welcome page HTTP delivery', () => {
  let server;
  let base;
  before(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  test('serves the welcome page and local assets with correct media types', async () => {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const html = await response.text();
    assert.match(html, /Find your home/);
    assert.doesNotMatch(html, /Log in to your account/);
    assert.match(html, /class="nav-cta" href="\/login">Log in/);
    for (const [path, type] of [['/styles.css', 'text/css'], ['/welcome.js', 'javascript'], ['/assets/mark.svg', 'image/svg+xml']]) {
      const asset = await fetch(`${base}${path}`);
      assert.equal(asset.status, 200, path);
      assert.ok(asset.headers.get('content-type').includes(type), path);
    }
  });
  test('returns a clean 404 for unimplemented routes and private files', async () => {
    for (const path of ['/api/not-implemented', '/.env', '/src/app.js']) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 404, path);
      assert.deepEqual(await response.json(), { error: 'Page not found.' });
    }
  });
  test('serves the role-based login page at /login', async () => {
    const response = await fetch(`${base}/login`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const html = await response.text();
    assert.match(html, /Log in to your account/);
    assert.match(html, /<a class="guest-link" href="\/">Continue as guest<\/a>/);
  });
  test('serves the student account page', async () => {
    const response = await fetch(`${base}/student/account`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const html = await response.text();
    assert.match(html, /Student dashboard/);
    assert.match(html, /id="logoutButton"/);
    assert.match(html, /student-account\.js/);
    assert.match(html, /DEMO DATA/);
    for (const section of ['Available boarding houses', 'Recent inquiries', 'Current rental information', 'Upcoming rent due dates', 'Payment history']) {
      assert.match(html, new RegExp(section));
    }
  });
  test('sends restrictive security headers without advertising the framework', async () => {
    const response = await fetch(base);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  });
});
