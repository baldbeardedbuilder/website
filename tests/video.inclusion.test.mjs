import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const content = fs.readFileSync('src/lib/content.ts', 'utf8');

test('videos always leave the site for YouTube', () => {
  assert.match(content, /url: null/);
  assert.match(content, /href: video\.data\.link/);
  assert.match(content, /offsite: true/);
});
