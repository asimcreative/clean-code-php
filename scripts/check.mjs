#!/usr/bin/env node
// Checks the Markdown in this repository. No dependencies: `npm run check`.
//
// 1. Required files exist.
// 2. Every relative link [text](path) or [text](path#anchor) points to a file
//    that exists, and the #anchor matches a heading in that file
//    (GitHub-style heading slugs). Fenced code blocks and inline code are ignored.
// 3. Every fenced code block is closed and has a language.
// 4. Practices in docs/ are numbered 1, 2, 3, ... without gaps across chapters,
//    and each one has a Rule, a Why, a Bad example and a Good example,
//    each example followed by at least one code block.
// 5. Each chapter's "Contents" list links to exactly its own practices, in order.
// 6. The README links every chapter and every practice, and its practice count
//    matches the number of practices.

import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeBlocks, headings, normalize, practices, relativeLinks, scan } from './lib/markdown.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const IGNORED_DIRS = new Set(['node_modules', '.git', 'vendor']);

const CHAPTERS = [
  'docs/01-naming.md',
  'docs/02-functions.md',
  'docs/03-classes-and-objects.md',
  'docs/04-solid-principles.md',
  'docs/05-error-handling.md',
  'docs/06-types.md',
  'docs/07-immutability.md',
  'docs/08-testing.md',
  'docs/09-control-flow-and-expressions.md',
  'docs/10-comments-and-formatting.md',
];

const REQUIRED_FILES = [
  'README.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'LICENSE',
  '.gitignore',
  '.gitattributes',
  '.editorconfig',
  'package.json',
  ...CHAPTERS,
];

async function findMarkdown(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) out.push(...(await findMarkdown(join(dir, entry.name))));
    } else if (entry.name.toLowerCase().endsWith('.md')) {
      out.push(join(dir, entry.name));
    }
  }
  return out.sort();
}

const problems = [];
const toRel = (file) => relative(root, file).replaceAll('\\', '/');

// 1. Required files
for (const file of REQUIRED_FILES) {
  const info = await stat(join(root, file)).catch(() => null);
  if (!info || !info.isFile()) problems.push(`missing required file: ${file}`);
}

const files = await findMarkdown(root);
const sources = new Map();
for (const file of files) sources.set(file, normalize(await readFile(file, 'utf8')));

const slugCache = new Map();
async function slugsFor(file) {
  if (!slugCache.has(file)) {
    const source = sources.get(file) ?? normalize(await readFile(file, 'utf8'));
    slugCache.set(file, new Set(headings(source).map((heading) => heading.slug)));
  }
  return slugCache.get(file);
}

// 2 and 3. Links, anchors and fences
let linkCount = 0;
for (const file of files) {
  const rel = toRel(file);
  const source = sources.get(file);
  if (scan(source).unclosedFence) problems.push(`${rel}: a fenced code block is never closed`);
  for (const block of codeBlocks(source)) {
    if (!block.language) problems.push(`${rel}:${block.line}: code block has no language`);
  }

  for (const { target, line } of relativeLinks(source)) {
    linkCount += 1;
    const [pathPart, anchor] = target.split('#');
    const targetFile = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
    const info = await stat(targetFile).catch(() => null);
    if (!info) {
      problems.push(`${rel}:${line}: broken link "${target}" (file not found)`);
      continue;
    }
    if (anchor !== undefined && info.isFile() && targetFile.toLowerCase().endsWith('.md')) {
      const slugs = await slugsFor(targetFile);
      if (!slugs.has(decodeURIComponent(anchor).toLowerCase())) {
        problems.push(`${rel}:${line}: broken anchor "#${anchor}" in "${target}"`);
      }
    }
  }
}

// 4 and 5. Practice structure and per-chapter contents
const allPractices = [];
const perChapter = [];
let expected = 1;
for (const chapter of CHAPTERS) {
  const source = sources.get(join(root, chapter));
  if (source === undefined) continue;
  const found = practices(source);
  perChapter.push([chapter, found]);

  for (const practice of found) {
    const label = `${chapter}:${practice.line}: practice ${practice.number}`;
    if (practice.number !== expected) problems.push(`${label} should be numbered ${expected}`);
    expected = practice.number + 1;

    const proseLine = (re) => practice.body.findIndex((line) => !line.code && re.test(line.text));
    if (proseLine(/^\*\*Rule:\*\*\s+\S/) === -1) problems.push(`${label} has no "**Rule:**" line`);
    if (proseLine(/^\*\*Why:\*\*\s+\S/) === -1) problems.push(`${label} has no "**Why:**" line`);

    const bad = proseLine(/^❌ \*\*Bad\*\*/);
    const good = proseLine(/^✅ \*\*Good\*\*/);
    if (bad === -1) problems.push(`${label} has no "Bad" example`);
    if (good === -1) problems.push(`${label} has no "Good" example`);
    if (bad !== -1 && good !== -1 && bad > good) problems.push(`${label}: the "Bad" example must come before the "Good" one`);
    if (bad !== -1 && !practice.body.slice(bad + 1, good > bad ? good : undefined).some((line) => line.code)) {
      problems.push(`${label}: the "Bad" example has no code block`);
    }
    if (good !== -1 && !practice.body.slice(good + 1).some((line) => line.code)) {
      problems.push(`${label}: the "Good" example has no code block`);
    }

    const slug = headings(`### ${practice.number}. ${practice.title}`)[0].slug;
    allPractices.push({ ...practice, chapter, slug });
  }

  // The Contents list must be the chapter's own practices, in order.
  const own = relativeLinks(source)
    .map(({ target }) => target)
    .filter((target) => target.startsWith('#'))
    .map((target) => target.slice(1));
  const expectedSlugs = found.map((practice) => headings(`### ${practice.number}. ${practice.title}`)[0].slug);
  const listed = own.filter((slug) => expectedSlugs.includes(slug));
  if (listed.join() !== expectedSlugs.join()) {
    problems.push(`${chapter}: the Contents list does not match the practices (expected ${expectedSlugs.length} in order)`);
  }
}

// 6. README links every chapter and practice, and states the right total.
const readme = sources.get(join(root, 'README.md')) ?? '';
for (const chapter of CHAPTERS) {
  if (!readme.includes(`](${chapter})`)) problems.push(`README.md does not link to ${chapter}`);
}
for (const practice of allPractices) {
  if (!readme.includes(`](${practice.chapter}#${practice.slug})`)) {
    problems.push(`README.md does not link to practice ${practice.number} (${practice.chapter}#${practice.slug})`);
  }
}
const total = allPractices.length;
const claimed = [...readme.matchAll(/\b(\d+) (?:clean code |PHP )*practices\b/gi)].map((match) => Number(match[1]));
for (const number of claimed) {
  if (number !== total) problems.push(`README.md mentions ${number} practices, but there are ${total}`);
}

console.log('Practices per chapter:');
for (const [chapter, found] of perChapter) {
  const range = found.length ? `${found[0].number}-${found.at(-1).number}` : '-';
  console.log(`  ${String(found.length).padStart(3)}  ${range.padEnd(7)} ${chapter}`);
}
console.log(`  ${String(total).padStart(3)}  total\n`);

console.log(`Checked ${files.length} Markdown files and ${linkCount} relative links.`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const problem of problems) console.log(`  - ${problem}`);
  process.exit(1);
}
console.log('All links resolve, required files exist and every practice is complete.');
