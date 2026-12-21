/*
  Browser layout gate for the site.

  It measures the Profile and publishing feed, archive rows, and issue reading grid.
*/

import { chromium } from 'playwright';
import { serveDist } from './lib/serve-dist.mjs';
import { provenanceSuffix } from './lib/provenance.mjs';
import { firstArticlePage } from './lib/archetypes.mjs';

const { server, base } = await serveDist();
const browser = await chromium.launch();
const failures = [];
let measurements = 0;

const insideViewport = (box, width, label) => {
  if (box.left < -1 || box.right > width + 1) {
    failures.push(`${label} leaves the ${width}px viewport (${box.left.toFixed(1)} to ${box.right.toFixed(1)}).`);
  }
};

for (const width of [1280, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const home = await page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const doc = document.documentElement;
    return {
      overflow: doc.scrollWidth - doc.clientWidth,
      boxes: Object.fromEntries([
        '.gh-site-tabs', '.gh-portrait', '.gh-pins', '.gh-activity-panel:first-child .gh-calendar',
        '.gh-activity-panel:first-child .gh-timeline', '.gh-footer'
      ].map((selector) => [selector, box(selector)])),
      navigation: [...document.querySelectorAll('.gh-site-tabs a')].map((link) => ({
        text: link.textContent.trim(), height: link.getBoundingClientRect().height
      }))
    };
  });

  if (home.overflow > 1) failures.push(`home scrolls sideways by ${home.overflow}px at ${width}px.`);
  for (const [name, box] of Object.entries(home.boxes)) {
    if (!box || box.width <= 0 || box.height <= 0) {
      failures.push(`home ${name} has no measurable box at ${width}px.`);
      continue;
    }
    insideViewport(box, width, `home ${name}`);
    measurements++;
  }
  for (const link of home.navigation) {
    if (link.height < 44) failures.push(`profile tab "${link.text}" is only ${link.height.toFixed(1)}px tall at ${width}px.`);
    measurements++;
  }

  await page.close();
}

for (const [label, path] of [
  ['articles', '/articles/'],
  ['videos', '/videos/'],
  ['topics', '/topics/'],
  ['topic', '/csharp/']
]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base + path, { waitUntil: 'networkidle' });
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const rows = [...document.querySelectorAll('.archive-row, .topic-directory a')].map((row) => {
      const box = row.getBoundingClientRect();
      return { left: box.left, right: box.right, width: box.width, height: box.height };
    });
    return { overflow: doc.scrollWidth - doc.clientWidth, rows };
  });
  if (result.overflow > 1) failures.push(`${label} scrolls sideways by ${result.overflow}px at 390px.`);
  if (result.rows.length === 0) failures.push(`${label} has no archive or directory rows to measure.`);
  for (const row of result.rows) {
    insideViewport(row, 390, `${label} row`);
    if (row.width <= 0 || row.height < 44) failures.push(`${label} has a collapsed row at 390px.`);
    measurements++;
  }
  await page.close();
}

const [[, articlePath] = []] = firstArticlePage();
if (!articlePath) {
  failures.push('no article page was found for the reading layout check.');
} else {
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(base + articlePath, { waitUntil: 'networkidle' });
    const reading = await page.evaluate(() => {
      const doc = document.documentElement;
      const selectors = ['.gh-issue-heading', '.gh-issue-sidebar', '.gh-issue-post', '.gh-issue-prose'];
      const card = document.querySelector('.gh-issue-post');
      const body = document.querySelector('.gh-issue-prose');
      return {
        overflow: doc.scrollWidth - doc.clientWidth,
        cardWidth: card?.clientWidth,
        bodyWidth: body?.getBoundingClientRect().width,
        boxes: selectors.map((selector) => {
          const element = document.querySelector(selector);
          if (!element) return { selector, box: null };
          const box = element.getBoundingClientRect();
          return { selector, box: { left: box.left, right: box.right, width: box.width, height: box.height } };
        })
      };
    });
    if (reading.overflow > 1) failures.push(`article scrolls sideways by ${reading.overflow}px at ${width}px.`);
    if (Math.abs(reading.bodyWidth - reading.cardWidth) > 1) {
      failures.push(`article body does not fill the issue card at ${width}px.`);
    }
    for (const { selector, box } of reading.boxes) {
      if (!box || box.width <= 0 || box.height <= 0) {
        failures.push(`article ${selector} has no measurable box at ${width}px.`);
        continue;
      }
      insideViewport(box, width, `article ${selector}`);
      measurements++;
    }
    await page.close();
  }
}

await browser.close();
server.close();

if (failures.length) {
  console.error('\nlayout problems:\n');
  failures.forEach((failure) => console.error(`  ${failure}`));
  process.exit(1);
}

console.log(`layout clean across ${measurements} measurements.${provenanceSuffix()}`);
