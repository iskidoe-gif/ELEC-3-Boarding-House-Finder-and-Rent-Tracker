import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

// Run after npm start. Uses installed Chrome, or PLAYWRIGHT_CHROME_PATH.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const output = resolve('docs/screenshots');
await mkdir(output, { recursive: true });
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
    // Visit lazy-loaded photographs before inspecting or capturing the full page.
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
      await page.screenshot({ path: `${output}/welcome-${name}.png`, fullPage: true });
      await page.screenshot({ path: `${output}/welcome-${name}-viewport.png` });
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

  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  assert.equal(Object.values(report.accessibility).flat().length, 0, JSON.stringify(report.accessibility));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await writeFile('docs/browser-results.json', JSON.stringify(report, null, 2));
  await browser.close();
}
