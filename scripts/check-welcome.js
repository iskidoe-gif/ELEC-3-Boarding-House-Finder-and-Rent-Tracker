import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Run after npm start. Uses installed Chrome, or PLAYWRIGHT_CHROME_PATH.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const report = { viewports: [], errors: [], accessibility: {}, interactions: [] };
const context = await browser.newContext();
const page = await context.newPage();
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') report.errors.push(message.text());
});
const widths = [320, 360, 375, 390, 393, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1920];
try {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    // Visit each lazy-loaded image before checking the complete page.
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewport: innerWidth,
      brokenImages: [...document.images].filter((image) => !image.complete || image.naturalWidth === 0).length,
      anchorsMissingTargets: [...document.querySelectorAll('a[href^="#"]')].filter((link) => !document.querySelector(link.getAttribute('href'))).length,
    }));
    assert.ok(layout.scrollWidth <= width, `Overflow at ${width}px`);
    assert.equal(layout.brokenImages, 0);
    assert.equal(layout.anchorsMissingTargets, 0);
    report.viewports.push({ width, ...layout, result: 'pass' });
    if ([390, 820, 1440].includes(width)) {
      const name = width === 390 ? 'mobile' : width === 820 ? 'tablet' : 'desktop';
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      report.accessibility[name] = audit.violations.map(({ id, impact, nodes }) => ({ id, impact, elements: nodes.map((node) => node.target) }));
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:3000');
  await page.getByRole('button', { name: 'Menu' }).click();
  assert.equal(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator(':focus').getAttribute('aria-controls'), 'main-nav');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Boarding houses' }).click();
  assert.equal(await page.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded'), 'false');
  assert.ok(page.url().endsWith('#boarding-houses'));
  report.interactions.push('Mobile menu opens, Escape closes and restores focus, anchor navigation closes menu.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  report.interactions.push('Reduced-motion preference disables smooth scrolling.');
  const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await noJs.goto('http://localhost:3000');
  assert.ok(await noJs.getByRole('navigation', { name: 'Main navigation' }).isVisible());
  report.interactions.push('Navigation remains visible without JavaScript.');
  await noJs.close();

  await page.goto('http://localhost:3000/login');
  await page.getByRole('button', { name: /tenant@balay\.test/ }).click();
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('http://localhost:3000/');
  assert.ok(await page.getByRole('heading', { name: /Find your home/ }).isVisible());
  report.interactions.push('Successful tenant login redirects to the Balay welcome page.');

  await page.goto('http://localhost:3000/login');
  assert.ok(await page.getByRole('heading', { name: 'Log in to your account' }).isVisible());
  assert.equal(await page.locator('#nameField').isVisible(), false);
  report.interactions.push('Opening the login page with an existing session does not redirect-loop.');

  await page.evaluate(() => sessionStorage.clear());
  await page.getByRole('button', { name: 'Create an account' }).click();
  assert.equal(await page.locator('#nameField').isVisible(), true);
  await page.getByLabel('Full name').fill('Browser Test Landlord');
  await page.getByLabel('Email address').fill(`browser-${Date.now()}@balay.test`);
  await page.locator('#password').fill('browser-test-pass');
  await page.locator('input[name="role"][value="landlord"]').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('http://localhost:3000/');
  assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('balayUser')).role), 'landlord');
  report.interactions.push('New landlord registration creates a session and redirects to the welcome page.');

  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  assert.equal(Object.values(report.accessibility).flat().length, 0, JSON.stringify(report.accessibility));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await writeFile('docs/browser-results.json', JSON.stringify(report, null, 2));
  await browser.close();
}
