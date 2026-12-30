import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const llms = readFileSync(join(root, 'llms.txt'), 'utf8');

function publishedBlogSlugs() {
  return readdirSync(join(root, 'blog'))
    .filter((name) => existsSync(join(root, 'blog', name, 'index.html')))
    .sort();
}

function llmsBlogSlugs() {
  return [...llms.matchAll(/https:\/\/news-chart\.com\/blog\/([a-z0-9-]+)\//g)].map((m) => m[1]);
}

test('llms.txt blog guides match published blog/<slug>/index.html directories 1-to-1', () => {
  const published = publishedBlogSlugs();
  const listed = llmsBlogSlugs();
  assert.equal(listed.length, new Set(listed).size, 'llms.txt must not repeat a /blog/<slug>/ URL');
  assert.deepEqual([...listed].sort(), published);
  assert.equal(published.length, 36);
});

test('llms.txt keeps News Chart branding and drops retired names', () => {
  assert.match(llms, /^# News Chart/m);
  assert.match(llms, /News Chart/);
  assert.match(llms, /港股美股早報，每朝 9 點前/);
  assert.doesNotMatch(llms, /ADRRR|News Lab|V14 Capital/i);
  assert.match(llms, /https:\/\/news-chart\.com\/about\/#contact\)/);
  assert.match(llms, /info@news-chart\.com/);
});
