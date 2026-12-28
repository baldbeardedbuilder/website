import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

const config = read('src', 'config', 'site.ts');
const base = read('src', 'layouts', 'Base.astro');

test('standalone pages use the ograph for their own route', () => {
  const pages = [
    [['src', 'components', 'GitHubHomepage.astro'], 'home', ''],
    [['src', 'pages', '404.astro'], 'notFound', '404/'],
    [['src', 'pages', 'accountability.astro'], 'accountability', 'accountability/'],
    [['src', 'pages', 'conduct.astro'], 'conduct', 'conduct/'],
    [['src', 'pages', 'privacy.astro'], 'privacy', 'privacy/'],
    [['src', 'pages', 'search.astro'], 'search', 'search/'],
    [['src', 'pages', 'terms.astro'], 'terms', 'terms/']
  ];

  for (const [file, key, route] of pages) {
    const url = new RegExp(`\\b${key}: 'https://res\\.cloudinary\\.com/[^']+/upload/v\\d+/${route}ograph\\.png'`);
    assert.match(config, url, key);
    assert.match(read(...file), new RegExp(`image=\\{SOCIAL_IMAGES\\.${key}\\}`), file.at(-1));
  }
  assert.match(read('src', 'components', 'GitHubPolicy.astro'), /<Base \{title\} \{description\} \{image\}>/);
  assert.match(base, /image = SOCIAL_IMAGES\.misc/);
});

test('blog posts use the image from their front matter', () => {
  const article = read('src', 'components', 'GitHubBlogDetail.astro');
  assert.match(article, /<Base\b[^>]*image=\{post\.data\.image\}/);
});

test('Open Graph and Twitter publish the same large image', () => {
  assert.match(base, /property="og:image" content=\{socialImage\}/);
  assert.match(base, /property="og:image:alt" content=\{pageTitle\}/);
  assert.match(base, /name="twitter:image" content=\{socialImage\}/);
  assert.match(base, /name="twitter:image:alt" content=\{pageTitle\}/);
});