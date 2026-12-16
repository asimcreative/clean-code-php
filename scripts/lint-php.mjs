#!/usr/bin/env node
// Runs `php -l` on every fenced ```php block in README.md and docs/.
//
// Most examples in this guide are complete files. Short snippets are tried in up
// to three forms, and a block fails only if none of them is valid PHP:
//   1. as a file (with `<?php` added when it is missing),
//   2. inside a class, for snippets that show one or more methods,
//   3. inside an array, for snippets that show array entries.
//
// PHP 8.3+ lints many files in one process; older versions are called once per
// file. If `php` is not available, the script warns and exits 0.
// Set PHP_BINARY to use a specific PHP executable.

import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { codeBlocks } from './lib/markdown.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const PHP = process.env.PHP_BINARY || 'php';

let versionId;
try {
  const { stdout } = await run(PHP, ['-r', 'echo PHP_VERSION_ID;']);
  versionId = Number(stdout.trim());
} catch {
  console.warn(`Skipping PHP lint: "${PHP}" was not found. Install PHP 8.3+ or set PHP_BINARY.`);
  process.exit(0);
}

if (versionId < 80300) {
  console.warn('Warning: the examples use PHP 8.3 syntax (typed class constants, #[\\Override]); older versions will report errors.');
}

const FORMS = [
  ['file', (code) => (/^\s*<\?php/.test(code) ? code : `<?php\n${code}\n`)],
  ['class', (code) => `<?php\nclass LintWrapper__\n{\n${code}\n}\n`],
  ['array', (code) => `<?php\n$lintWrapper__ = [\n${code}\n];\n`],
];

async function markdownFiles() {
  const docs = (await readdir(join(root, 'docs')))
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => join(root, 'docs', name));
  return [join(root, 'README.md'), ...docs];
}

const dir = await mkdtemp(join(tmpdir(), 'lint-php-'));

/** Lints the given sources. Returns one entry per source: null when valid, else the error. */
async function lintAll(sources, pass) {
  const names = sources.map((_, i) => `p${pass}-${i}.php`);
  await Promise.all(sources.map((source, i) => writeFile(join(dir, names[i]), source)));

  const lint = async (files) => {
    try {
      const { stdout, stderr } = await run(PHP, ['-d', 'display_errors=1', '-l', ...files], { cwd: dir, maxBuffer: 16 * 1024 * 1024 });
      return `${stdout}\n${stderr}`;
    } catch (error) {
      return `${error.stdout || ''}\n${error.stderr || ''}`;
    }
  };

  const output = versionId >= 80300
    ? await lint(names)
    : (await Promise.all(names.map((name) => lint([name])))).join('\n');

  const lines = output.split(/\r?\n/);
  return names.map((name) => {
    if (lines.some((line) => line.trim() === `No syntax errors detected in ${name}`)) return null;
    const message = lines.find((line) => line.includes(` in ${name} on line `));
    return (message || `could not lint ${name}`).replace(` in ${name}`, '').trim();
  });
}

const jobs = [];
for (const file of await markdownFiles()) {
  const rel = relative(root, file).replaceAll('\\', '/');
  const source = await readFile(file, 'utf8');
  for (const block of codeBlocks(source, 'php')) jobs.push({ rel, line: block.line, code: block.code, errors: [] });
}

const passedAs = Object.fromEntries(FORMS.map(([name]) => [name, 0]));
let pending = jobs;
try {
  for (const [pass, [name, wrap]] of FORMS.entries()) {
    if (!pending.length) break;
    const results = await lintAll(pending.map((job) => wrap(job.code)), pass);
    const stillFailing = [];
    pending.forEach((job, i) => {
      if (results[i] === null) {
        passedAs[name] += 1;
      } else {
        job.errors.push(`${name.padEnd(5)}: ${results[i]}`);
        stillFailing.push(job);
      }
    });
    pending = stillFailing;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}

const summary = FORMS.map(([name]) => `${passedAs[name]} as ${name}`).join(', ');
console.log(`Linted ${jobs.length} PHP code blocks with php -l (PHP ${Math.floor(versionId / 10000)}.${Math.floor(versionId / 100) % 100}): ${summary}.`);
if (pending.length) {
  console.log(`\n${pending.length} block(s) are not valid PHP:`);
  for (const job of pending) {
    console.log(`  - ${job.rel}:${job.line}`);
    for (const error of job.errors) console.log(`      ${error}`);
  }
  process.exit(1);
}
console.log('Every PHP code block is syntactically valid.');
