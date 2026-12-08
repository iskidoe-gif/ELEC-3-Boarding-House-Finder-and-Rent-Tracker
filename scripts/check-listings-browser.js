import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { migrate } from '../src/db/migrate.js';
import { seedListings } from '../src/db/seed.js';

const name = `balay_test_${randomBytes(8).toString('hex')}`;
const config = { host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD || '' };
const admin = await mysql.createConnection({ ...config, multipleStatements: true });
const report = { viewports: [], accessibility: [], workflow: [], errors: [] };
let browser, server, pool;
try {
  await admin.query((await readFile('src/db/schema.sql', 'utf8')).replaceAll('boarding_house_db', name));
  pool = mysql.createPool({ ...config, database: name });
  await migrate(pool); await seedListings(pool); await pool.end(); pool = null;
  const socket = createServer(); await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port; await new Promise((resolve) => socket.close(resolve));
  server = spawn(process.execPath, ['src/server.js'], { env: { ...process.env, DB_NAME: name, PORT: String(port) }, windowsHide: true });
  await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); server.once('exit', (code) => reject(new Error(`Server exited ${code}`))); });
  const base = `http://localhost:${port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext(); const page = await context.newPage();
  page.on('pageerror', (error) => report.errors.push(error.message));
  await page.goto(`${base}/boarding-houses`, { waitUntil: 'networkidle' });
  await page.locator('.property-card').first().waitFor();
  assert.equal(await page.locator('.property-card').count(), 20);
  assert.equal(await page.locator('.property-card .demo-note').count(), 0);
  // Provider-independent UI checks use deterministic responses; live provider
  // verification is recorded separately, avoiding repeated public requests.
  await page.route('**/api/locations/places?*', (route) => route.fulfill({ json: { data: [{ id: 'test-campus', name: 'Test campus, Pangasinan', latitude: 16.032, longitude: 120.23 }] } }));
  await page.route('**/api/locations/distance/**', (route) => route.fulfill({ json: { data: { distance_meters: 2300, duration_seconds: 260, profile: 'driving' } } }));
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  const detailTrigger = page.getByRole('button', { name: 'View details' }).first();
  await page.setViewportSize({ width: 390, height: 844 });
  await detailTrigger.scrollIntoViewIfNeeded();
  const scrollBeforeDetails = await page.evaluate(() => window.scrollY);
  await detailTrigger.click();
  await page.locator('#listing-detail[open]').waitFor();
  const detailDescription = page.locator('#listing-detail .description');
  await detailDescription.waitFor();
  assert.equal(await detailDescription.textContent(), 'Sample property for display only. This is not a real rental offer; the address and map location are examples.');
  assert.equal(await page.evaluate(() => window.scrollY), scrollBeforeDetails);
  await page.getByRole('button', { name: 'Choose a school' }).click();
  await page.locator('#listing-detail').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.id === 'school-query');
  await page.locator('#school-query').fill('Test campus');
  await page.getByRole('button', { name: 'Find school' }).click();
  await page.getByRole('button', { name: 'Test campus, Pangasinan' }).click();
  await page.locator('#listing-detail[open]').waitFor();
  await page.locator('.distance').filter({ hasText: '2.3 km driving route' }).waitFor();
  await page.getByRole('link', { name: /Open location in OpenStreetMap/ }).waitFor();
  const detailAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const detailViolations = detailAudit.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target) }));
  report.accessibility.push({ path: '/boarding-houses/details', width: 390, violations: detailViolations });
  assert.deepEqual(detailViolations, [], JSON.stringify(detailViolations));
  const dialog = page.locator('#listing-detail');
  const dialogBounds = await dialog.boundingBox();
  await page.locator('#detail-content').evaluate((node) => { node.scrollTop = node.scrollHeight; });
  const stickyBackBounds = await page.getByRole('button', { name: 'Back to listings' }).boundingBox();
  assert.ok(stickyBackBounds.y <= dialogBounds.y + 72, 'Back button should remain visible while scrolling the details dialog.');
  await page.getByRole('button', { name: 'Back to listings' }).click();
  await page.waitForFunction(() => {
    const dialog = document.querySelector('#listing-detail');
    return !dialog.open && document.activeElement?.textContent.trim() === 'View details';
  });
  assert.equal(await page.evaluate(() => window.scrollY), scrollBeforeDetails);
  await detailTrigger.click();
  await page.locator('#listing-detail[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => {
    const dialog = document.querySelector('#listing-detail');
    return !dialog.open && document.activeElement?.textContent.trim() === 'View details';
  });
  report.workflow.push('Choose a school from the details overlay, return to the same property with driving distance, keep Back fixed while scrolling, and close with Back or Escape; all work with focus/scroll restoration and mocked providers.');
  await page.goto(`${base}/manage-listings`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Go to sign in' }).waitFor();
  const login = await context.request.post(`${base}/api/auth/login`, { data: { email: 'landlord@balay.test', password: 'landlord123', role: 'landlord' } });
  const session = await login.json();
  await page.evaluate(({ token, user }) => { sessionStorage.setItem('balayToken', token); sessionStorage.setItem('balayUser', JSON.stringify(user)); }, session);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#listing-form:not([hidden])').waitFor();
  for (const [field, value] of Object.entries({ title: 'Browser test room', description: 'Temporary isolated browser test', address: 'Test Street', barangay: 'Test barangay', city: 'Lingayen', monthly_rent: '3200', available_spaces: '2', latitude: '16.02', longitude: '120.23' })) await page.locator(`#${field}`).fill(value);
  await page.getByLabel('Wi-Fi', { exact: true }).check();
  await page.locator('#photo-upload').setInputFiles('public/assets/balay-private-room.jpg');
  await page.getByRole('button', { name: 'Upload photo', exact: true }).click();
  await page.locator('#upload-status').filter({ hasText: 'Photo uploaded.' }).waitFor();
  await page.getByRole('button', { name: 'Publish listing' }).click();
  await page.locator('#form-message').filter({ hasText: 'Listing saved successfully.' }).waitFor();
  const card = page.locator('.manage-item').filter({ hasText: 'Browser test room' });
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('[name="images"]:checked').count(), 1);
  await page.locator('#monthly_rent').fill('3500');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.locator('#form-message').filter({ hasText: 'Listing saved successfully.' }).waitFor();
  await card.getByText('₱3,500.00 / month', { exact: true }).waitFor();
  page.once('dialog', (dialog) => dialog.accept());
  await card.getByRole('button', { name: 'Archive', exact: true }).click();
  await card.waitFor({ state: 'detached' });
  report.workflow.push('Unauthenticated access is blocked; landlord upload, publish, edit, retained image selection and archive succeed against isolated MySQL.');
  for (const width of [320, 360, 375, 390, 393, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/boarding-houses', '/manage-listings']) {
      await page.goto(base + path, { waitUntil: 'networkidle' });
      await page.locator(path === '/boarding-houses' ? '.property-card' : '#listing-form:not([hidden])').first().waitFor();
      for (const image of await page.locator('img').all()) { await image.scrollIntoViewIfNeeded(); await image.evaluate((node) => node.decode()); }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow: ${path} ${width}`);
      report.viewports.push({ path, width, result: 'pass' });
      if ([390, 820, 1440].includes(width)) {
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        const violations = audit.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target) }));
        report.accessibility.push({ path, width, violations });
        await page.screenshot({ path: join(tmpdir(), `balay-${path.slice(1)}-${width}.png`), fullPage: true });
        assert.deepEqual(violations, [], JSON.stringify(violations));
      }
    }
  }
  assert.deepEqual(report.errors, []);
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (browser) await browser.close();
  if (server && server.exitCode === null) { server.kill(); await new Promise((resolve) => server.once('exit', resolve)); }
  if (pool) await pool.end();
  assert.match(name, /^balay_test_[a-f0-9]+$/);
  await admin.query(`DROP DATABASE \`${name}\``); await admin.end();
  await writeFile('docs/listing-browser-results.json', JSON.stringify(report, null, 2));
}
