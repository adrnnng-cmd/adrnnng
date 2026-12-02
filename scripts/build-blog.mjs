// Write the public /blog/ pages from blog/posts/<slug>/.
//   node scripts/build-blog.mjs --site <dir> [--posts <blog/posts>] [--check]
// Assemble points --posts at the repo source when the upload folder omits blog/posts.
// post.json topics (and optional keywords) are string arrays. The loader rejects
// anything else; published topics become index pills and card badges on write.

import { resolve } from 'node:path';
import { blogDrift, writeBlog } from './blog.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
function flag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : '';
}

const site = resolve(flag('--site') || '.');
const posts = flag('--posts');
const opts = posts ? { postsDir: resolve(posts) } : {};

if (check) {
  const problems = blogDrift(site, opts);
  if (problems.length) {
    console.error(problems.map((problem) => `  ✗ ${problem}`).join('\n'));
    process.exit(1);
  }
  console.log(`blog check passed (${site})`);
} else {
  try {
    const files = writeBlog(site, opts);
    console.log(`wrote ${files.size} blog files (${site})`);
  } catch (error) {
    console.error(`  ✗ ${error.message}`);
    process.exit(1);
  }
}
