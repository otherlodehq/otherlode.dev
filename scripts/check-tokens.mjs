// Fails when a built page holds a `{{agentVersion}}` the build did not
// replace. Prism splits the braces into spans and URLs encode them, so
// this looks for the bare word, which no correct page contains.
import { access, readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const word = 'agentVersion';
const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

try {
  await access(distDir);
} catch {
  console.error('check:tokens: dist/ does not exist. Run astro build first.');
  process.exit(1);
}

const found = [];
for (const entry of await readdir(distDir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
  const file = join(entry.parentPath, entry.name);
  if ((await readFile(file, 'utf8')).includes(word)) found.push(relative(distDir, file));
}

if (found.length > 0) {
  console.error(`check:tokens: {{${word}}} is left in ${found.length} page(s):`);
  for (const file of found) console.error(`  ${file}`);
  process.exit(1);
}
console.log(`check:tokens: no page holds {{${word}}}.`);
