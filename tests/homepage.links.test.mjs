import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SITE } from '../src/config/site.ts';

test('the profile portrait stays within its image budget', () => {
  const portrait = path.join('public', SITE.authorAvatar);
  assert.ok(fs.statSync(portrait).size <= 45_000, 'profile portrait is over 45 KB');
});
