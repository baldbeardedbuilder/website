import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SITE } from '../src/config/site.ts';
import { GITHUB_BLOG_SAMPLE } from '../src/lib/github-preview.ts';
import { isPublished } from '../src/lib/publish.ts';

const dist = new URL('../dist/', import.meta.url);
const hasBuild = existsSync(new URL('index.html', dist));
const skip = !hasBuild && !process.env.REQUIRE_DIST && 'no dist, run the build first';
const prefix = 'designs/github/';
const html = (path) => readFileSync(new URL(`${path}index.html`, dist), 'utf8');

test('articles are built at /blog/ with matching canonical and share URLs', { skip }, () => {
  const path = `blog/${GITHUB_BLOG_SAMPLE}/`;
  const canonical = `https://baldbeardedbuilder.com/${path}`;
  for (const root of ['', prefix]) {
    const body = html(`${root}${path}`);
    assert.ok(body.includes(`rel="canonical" href="${canonical}"`));
    assert.ok(body.includes(`data-url="${canonical}"`));
    assert.equal(body.includes('name="robots" content="noindex, nofollow"'), Boolean(root));
    assert.match(body, /aria-labelledby="gh-related-title"/);
  }
  assert.ok(!existsSync(new URL(`csharp/${GITHUB_BLOG_SAMPLE}/index.html`, dist)));
});

test('Profile is the only preview homepage and Topics and About are removed', { skip }, () => {
  const body = html(prefix);
  assert.match(body, /gh-profile-layout/);
  assert.doesNotMatch(body, /Homepage layouts|preview-switcher|github-dark/);
  assert.match(body, /name="robots" content="noindex, nofollow"/);
  assert.match(body, /rel="canonical" href="https:\/\/baldbeardedbuilder\.com\/"/);
  for (const path of ['homepage/workbench/', 'homepage/activity/', 'about/', 'topics/', 'all/', 'articles/', 'videos/']) {
    assert.ok(!existsSync(new URL(`${prefix}${path}index.html`, dist)), path);
  }
  assert.doesNotMatch(html(`${prefix}search/`), /data-filter-group="topic"/);
  assert.match(html('search/'), /data-filter-group="topic"/);
});

test('the public homepage uses the profile and keeps existing archive URLs', { skip }, () => {
  const body = html('');
  assert.match(body, /gh-profile-layout/);
  assert.ok(body.includes(`class="gh-portrait" src="${SITE.authorAvatar}"`));
  assert.match(body, /href="\/#publishing-activity"/);
  assert.doesNotMatch(body, /name="robots" content="noindex|href="\/designs\//);
  const header = body.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.doesNotMatch(header, /href="\/(?:about|topics|uses)\//);
  for (const archive of ['all/', 'articles/', 'videos/', 'topics/', 'about/']) {
    assert.ok(existsSync(new URL(`${archive}index.html`, dist)), archive);
  }
});

test('the profile links to X, then GitHub with its logo, immediately before The .NET Drip', { skip }, () => {
  assert.ok(existsSync(new URL('images/icons/x.svg', dist)));
  assert.ok(existsSync(new URL('images/icons/github.svg', dist)));
  for (const root of ['', prefix]) {
    const links = html(root).match(/<ul class="gh-person-links">([\s\S]*?)<\/ul>/)?.[1];
    assert.ok(links);
    assert.match(links, /<a href="https:\/\/x\.com\/michaeljolley" aria-label="@michaeljolley on X">\s*<span class="gh-home-icon gh-icon-x" aria-hidden="true"><\/span>@michaeljolley\s*<\/a>\s*<\/li>\s*<li>\s*<a href="https:\/\/github\.com\/michaeljolley" aria-label="@michaeljolley on GitHub">\s*<span class="gh-home-icon gh-icon-github" aria-hidden="true"><\/span>@michaeljolley\s*<\/a>\s*<\/li>\s*<li><a href="https:\/\/dotnetdrip\.com\/?"/);
  }
});

test('Organizations opens employers separately in order and serves the logo tiles locally', { skip }, () => {
  const employers = html('').match(/<section\b[^>]*aria-labelledby="gh-employers-title"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(employers);
  assert.match(employers, /<h2 id="gh-employers-title">Organizations<\/h2>/);
  const links = [...employers.matchAll(/<a href="([^"]+)" aria-label="([^"]+)"([^>]*)>/g)];
  assert.deepEqual(links.map(([, href, label]) => [label, href]), [
    ['Moultrie', 'https://www.moultrie.com/'],
    ['Microsoft', 'https://www.microsoft.com/'],
    ['Deepgram', 'https://deepgram.com/'],
    ['Vonage', 'https://www.vonage.com/']
  ]);
  for (const [, , label, attributes] of links) {
    assert.match(attributes, /\btarget="_blank"/, label);
    assert.match(attributes, /\brel="noopener noreferrer"/, label);
  }
  const logos = [...employers.matchAll(/\/images\/employers\/([\w-]+\.svg)/g)].map(([, filename]) => filename);
  assert.deepEqual(logos, ['moultrie.svg', 'microsoft.svg', 'deepgram.svg', 'vonage.svg']);
  for (const logo of logos) assert.ok(existsSync(new URL(`images/employers/${logo}`, dist)), logo);
});

test('pinned articles and videos expose a like count as card metadata', { skip }, () => {
  const pins = [...html('').matchAll(/<li class="gh-home-panel gh-pin">([\s\S]*?)<\/li>/g)].map(([, card]) => card);
  for (const kind of ['Article', 'Video']) {
    const cards = pins.filter((card) => card.includes(`<span>${kind}</span>`));
    assert.ok(cards.some((card) => /class="gh-pin-likes"[^>]*><svg\b[\s\S]*?<\/svg>[\d,]+<span class="vh">\s+likes?<\/span>/.test(card)), kind);
  }
});

test('related cards can link directly to YouTube as well as to articles', { skip }, () => {
  const path = 'blog/adding-command-aliases-to-power-shell/';
  const related = html(path).match(/<section\b[^>]*aria-labelledby="gh-related-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(related);
  const cards = [...related.matchAll(/<li class="gh-home-panel gh-pin">([\s\S]*?)<\/li>/g)].map(([, card]) => card);
  assert.ok(cards.length <= 3);
  const article = cards.find((card) => card.includes('<span>Article</span>'));
  const video = cards.find((card) => card.includes('<span>YouTube</span>'));
  assert.ok(article && video);
  assert.match(article, /href="\/blog\/[^"]+\/"/);
  assert.ok(!related.includes(`href="/${path}"`));
  assert.match(video, /href="https:\/\/www\.youtube\.com\/[^"]+"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
});

test('pages open The .NET Drip separately without collecting email addresses', { skip }, () => {
  for (const path of ['', prefix, 'about/', 'articles/', 'videos/', 'privacy/']) {
    const body = html(path);
    const links = [...body.matchAll(/<a\b[^>]*\bhref="https:\/\/dotnetdrip\.com\/?"[^>]*>/g)];
    assert.ok(links.length, path || 'homepage');
    for (const [link] of links) {
      assert.match(link, /\btarget="_blank"/, link);
      assert.match(link, /\brel="[^"]*\bnoopener\b/, link);
    }
    assert.doesNotMatch(body, /<input\b[^>]*(?:type|name)="email"|data-hookdeck-webhook/, path);
  }
});

test('search keeps its local filters and links while using the GitHub-style results layout', { skip }, () => {
  const body = html('search/');
  assert.match(body, /<h1>Search<\/h1>/);
  assert.match(body, /aria-label="Search filters"/);
  assert.match(body, /class="search-layout"/);
  assert.match(body, /class="search-sidebar"/);
  assert.match(body, /class="search-main"/);
  assert.match(body, /id="site-search"/);
  assert.match(body, /data-filter-group="kind"/);
  assert.match(body, /data-filter-group="topic"/);
  assert.match(body, /id="search-results"/);
  assert.match(body, /class="search-more"[^>]*>Show more results/);
  assert.match(html(`${prefix}search/`), /data-filter-group="kind"/);
  assert.doesNotMatch(html(`${prefix}search/`), /data-filter-group="topic"/);
});

test('the 404 page offers a native form that searches the current site', { skip }, () => {
  for (const [body, search] of [
    [readFileSync(new URL('404.html', dist), 'utf8'), '/search/'],
    [html(`${prefix}404/`), `/${prefix}search/`]
  ]) {
    assert.match(body, /name="robots" content="noindex, nofollow"/);
    const form = body.match(/<form class="not-found-search"[^>]*>[\s\S]*?<\/form>/)?.[0];
    assert.ok(form, search);
    assert.ok(form.includes(`method="get" action="${search}"`), search);
    assert.match(form, /<input\b[^>]*\bname="q"[^>]*\brequired\b/);
  }
});

test('Privacy, Conduct, and Terms use an issue layout with working section links', { skip }, () => {
  for (const [route, updated] of [
    ['privacy/', SITE.privacyUpdated],
    ['conduct/', SITE.conductUpdated],
    ['terms/', SITE.termsUpdated]
  ]) {
    for (const root of ['', prefix]) {
      const path = `${root}${route}`;
      const body = html(path);
      assert.match(body, /class="gh-issue-post"/, path);
      assert.ok(body.includes(`<time datetime="${updated}"`), path);
      assert.equal(/<article\b[^>]*data-pagefind-body/.test(body), !root, path);
      assert.match(body, /data-pagefind-filter="kind:page"/, path);
      const outline = body.match(/<nav class="gh-issue-outline"[^>]*>[\s\S]*?<\/nav>/)?.[0];
      assert.ok(outline, path);
      const headings = [...body.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => id);
      const links = [...outline.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
      assert.ok(links.length > 0, path);
      assert.deepEqual(links, headings, path);
    }
  }
});

test('the preview header uses one appearance button and no original-page link', { skip }, () => {
  const header = html(prefix).match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.match(header, /<button\b[^>]*id="gh-appearance"[^>]*aria-label="Appearance: System"/);
  assert.match(header, /gh-icon-monitor/);
  assert.match(header, /gh-icon-moon/);
  assert.match(header, /gh-icon-sun/);
  assert.doesNotMatch(header, /Original page|<select\b/);
});

test('Profile shows recent activity below the calendar and expands to older posts', { skip }, () => {
  const body = html(prefix);
  assert.match(body, /href="\/designs\/github\/#publishing-activity"/);
  assert.match(body, /aria-label="Publishing years"/);
  assert.match(body, /Show more activity/);
  const panels = body.split('<div class="gh-activity-panel" id="activity-').slice(1);
  assert.ok(panels.length > 1);
  for (const panel of panels) {
    const year = panel.slice(0, 4);
    assert.ok(body.includes(`href="#activity-${year}"`));
    assert.match(panel, /class="gh-calendar-weekdays"/);
    assert.match(panel, /class="gh-timeline"/);
    if (panel.includes(`id="older-activity-${year}"`)) {
      const more = panel.indexOf(`aria-controls="older-activity-${year}"`);
      assert.ok(more > panel.lastIndexOf('class="gh-timeline-month"'), `load more follows every month in ${year}`);
    }
    const dates = [...panel.matchAll(/<time datetime="([^"]+)">/g)].map(([, date]) => date);
    assert.ok(dates.every((date) => date.startsWith(`${year}-`)));
    const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
    assert.deepEqual(months, months.toSorted().reverse());
  }
  const article = body.match(/class="gh-timeline-entry">\s*<a href="\/(?!designs\/github\/)([^"]+)"/)?.[1];
  assert.ok(article, 'an activity entry opens the published article');
  assert.ok(html(article).includes('data-pagefind-body'));
  assert.ok(!existsSync(new URL(`${prefix}${article}index.html`, dist)));
  assert.match(body, /class="gh-timeline-entry">\s*<a href="https:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//);
});

test('published .NET Drip editions link to their archive and count in the activity calendar', { skip }, () => {
  for (const path of ['', prefix]) {
    const body = html(path);
    const panel = body.split('<div class="gh-activity-panel" id="activity-2026">')[1]?.split('<div class="gh-activity-panel"')[0];
    assert.ok(panel, path);
    assert.match(panel, /Published \d+ \.NET Drip editions?/);

    const editions = [...body.matchAll(/class="gh-timeline-entry">\s*<a href="https:\/\/dotnetdrip\.com\/archive\/(\d{4}-\d{2}-\d{2})\/"([^>]*)>[^<]+<\/a>\s*<time datetime="([^"]+)">/g)];
    assert.ok(editions.length > 1, path);
    assert.equal(new Set(editions.map(([, slug]) => slug)).size, editions.length, path);
    for (const [, slug, attributes, date] of editions) {
      assert.match(attributes, /\btarget="_blank"/, slug);
      assert.equal(date, `${slug}T00:00:00.000Z`, path);
      assert.ok(isPublished(new Date(date)), `${slug} is still scheduled`);
    }
    assert.ok(editions.some(([, slug]) => slug === '2026-01-12'), path);

    const count = [...panel.matchAll(/<time datetime="2026-01-12T/g)].length;
    assert.ok(count > 0, path);
    assert.match(panel, new RegExp(`title="${count} posts? on Jan 12, 2026"`));
  }
});

test('one blog detail preview opens from Activity and its outline links to rendered headings', { skip }, () => {
  const links = [...html(prefix).matchAll(/class="gh-timeline-entry">\s*<a href="\/(designs\/github\/[^"]+)"/g)];
  assert.equal(links.length, 1);
  const previewPath = links[0][1];
  const original = previewPath.slice(prefix.length);
  const body = html(previewPath);
  assert.ok(body.includes(`rel="canonical" href="https://baldbeardedbuilder.com/${original}"`));
  assert.match(body, /name="robots" content="noindex, nofollow"/);
  assert.match(body, /data-pagefind-ignore="all"/);
  assert.doesNotMatch(body, /data-pagefind-body/);
  assert.match(body, /href="\/designs\/github\/#publishing-activity"/);
  assert.equal(body.match(/class="gh-issue-byline"[^>]*>\s*<img\b[^>]*\bsrc="([^"]+)"/)?.[1], SITE.authorAvatar);
  assert.match(body, /Michael Jolley<\/strong> published on <time\b[^>]*datetime="2026-12-07"[^>]*>December 7, 2026<\/time>/);
  const details = body.match(/<aside\b[^>]*aria-label="Article details"[^>]*>[\s\S]*?<\/aside>/)?.[0];
  assert.ok(details);
  assert.match(details, /<li[^>]*>dotnet<\/li>/);
  assert.match(details, /<li[^>]*>csharp<\/li>/);
  assert.ok(details.includes(`data-url="https://baldbeardedbuilder.com/${original}"`));
  assert.match(details, /<button\b[^>]*class="like\b[^"]*"[^>]*>[\s\S]*?likes on this article/);
  assert.match(body, /class="expressive-code"/);
  const outline = body.match(/<nav\b[^>]*aria-label="On this page"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(outline);
  const anchors = [...outline.matchAll(/href="#([^"]+)"/g)].map(([, slug]) => slug);
  assert.ok(anchors.length > 1);
  for (const slug of anchors) assert.ok(body.includes(`id="${slug}"`), slug);
});

test('published articles use the issue layout without changing their public URLs or search metadata', { skip }, () => {
  const timeline = html('').match(/class="gh-timeline-entry">[\s\S]*/)?.[0] ?? '';
  const urls = [...timeline.matchAll(/class="gh-timeline-entry">\s*<a href="\/([^"]+)"/g)].map(([, path]) => path);
  assert.ok(urls.length > 1);
  for (const url of urls) {
    assert.ok(!url.startsWith(prefix), url);
    const body = html(url);
    assert.match(body, /class="gh-issue-post"/, url);
    assert.match(body, /data-pagefind-body[^>]*data-pagefind-meta="kind:article"[^>]*data-pagefind-filter="topic:/, url);
    assert.doesNotMatch(body, /name="robots" content="noindex/, url);
    assert.ok(body.includes(`data-url="https://baldbeardedbuilder.com/${url}"`), url);
    assert.match(body, /href="\/#publishing-activity"/, url);
  }
});

test('the preview is still excluded from search indexing and the sitemap', { skip }, () => {
  assert.match(html(prefix), /data-pagefind-ignore="all"/);
  for (const file of readdirSync(dist).filter((name) => /^sitemap-\d+\.xml$/.test(name))) {
    assert.doesNotMatch(readFileSync(new URL(file, dist), 'utf8'), /\/designs\/github\//);
  }
});

test('the flat footer links to legal pages in the current layout', { skip }, () => {
  const footer = (path) => html(path).match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
  for (const path of [prefix, `${prefix}terms/`]) {
    const preview = footer(path);
    assert.match(preview, /class="gh-footer"/);
    assert.match(preview, /href="\/designs\/github\/terms\/"/);
    assert.match(preview, /href="\/designs\/github\/privacy\/"/);
    assert.doesNotMatch(preview, /class="footer-column"|href="\/designs\/github\/uses\/"/);
  }
  assert.match(footer(''), /class="gh-footer"/);
  assert.match(footer(''), /href="\/terms\/"/);
  assert.match(footer(''), /href="\/privacy\/"/);
  assert.doesNotMatch(footer(''), /href="\/uses\/"/);
});

test('links inside the preview only point to built preview pages', { skip }, () => {
  const files = readdirSync(new URL(prefix, dist), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === 'index.html');
  const missing = new Set();
  for (const file of files) {
    const body = readFileSync(join(file.parentPath, file.name), 'utf8');
    for (const [, href] of body.matchAll(/href="\/(designs\/github\/[^"#?]*)/g)) {
      if (!existsSync(new URL(`${href}index.html`, dist))) missing.add(href);
    }
  }
  assert.deepEqual([...missing], []);
});
