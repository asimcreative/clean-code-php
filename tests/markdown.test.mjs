import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { codeBlocks, headings, headingText, practices, relativeLinks, scan, slugify } from '../scripts/lib/markdown.mjs';

describe('slugify', () => {
  it('lower-cases, drops punctuation and joins words with hyphens', () => {
    assert.equal(slugify('7. Make functions small and do one thing'), '7-make-functions-small-and-do-one-thing');
  });

  it('removes slashes and colons like GitHub does', () => {
    assert.equal(
      slugify('21. Open/closed: add behaviour without editing working code'),
      '21-openclosed-add-behaviour-without-editing-working-code',
    );
  });

  it('keeps underscores and hyphens', () => {
    assert.equal(slugify('41. Deep-clone readonly properties in __clone'), '41-deep-clone-readonly-properties-in-__clone');
  });
});

describe('headingText', () => {
  it('keeps the text of inline code, including underscores', () => {
    assert.equal(headingText('Deep-clone in `__clone`'), 'Deep-clone in __clone');
  });

  it('keeps link labels and strips emphasis', () => {
    assert.equal(headingText('Use [match](https://php.net) **always**'), 'Use match always');
  });
});

describe('headings', () => {
  it('numbers repeated slugs and ignores headings inside code', () => {
    const markdown = ['# Title', '## Notes', '```php', '# not a heading', '```', '## Notes'].join('\n');
    assert.deepEqual(
      headings(markdown).map((heading) => heading.slug),
      ['title', 'notes', 'notes-1'],
    );
  });
});

describe('scan', () => {
  it('blanks out code and inline code in the prose', () => {
    const { prose, inCode } = scan('See `[x](y.md)` here\n```js\n[a](b.md)\n```');
    assert.equal(prose[0], 'See  here');
    assert.deepEqual(inCode, [false, true, true, true]);
  });

  it('reports an unclosed fence', () => {
    assert.equal(scan('```php\necho 1;').unclosedFence, true);
    assert.equal(scan('```php\necho 1;\n```').unclosedFence, false);
  });

  it('handles CRLF line endings', () => {
    assert.equal(scan('a\r\n```php\r\nx\r\n```\r\n').unclosedFence, false);
  });
});

describe('relativeLinks', () => {
  it('returns relative targets with line numbers and skips absolute URLs', () => {
    const markdown = '[a](docs/01-naming.md#1-x)\n[b](https://example.com) [c](mailto:me@example.com)\n[d](#local)';
    assert.deepEqual(relativeLinks(markdown), [
      { target: 'docs/01-naming.md#1-x', line: 1 },
      { target: '#local', line: 3 },
    ]);
  });

  it('ignores links inside code blocks', () => {
    assert.deepEqual(relativeLinks('```md\n[a](missing.md)\n```'), []);
  });
});

describe('codeBlocks', () => {
  const markdown = ['Text', '```php', '<?php', 'echo 1;', '```', '', '```bash', 'npm test', '```'].join('\n');

  it('extracts every block with its language and starting line', () => {
    assert.deepEqual(codeBlocks(markdown), [
      { language: 'php', line: 2, code: '<?php\necho 1;' },
      { language: 'bash', line: 7, code: 'npm test' },
    ]);
  });

  it('filters by language, case-insensitively', () => {
    assert.equal(codeBlocks(markdown, 'PHP').length, 1);
  });

  it('keeps nested shorter fences inside a longer fence', () => {
    const nested = ['````md', '```php', 'x', '```', '````'].join('\n');
    assert.deepEqual(codeBlocks(nested), [{ language: 'md', line: 1, code: '```php\nx\n```' }]);
  });

  it('reads the language from an info string with more words', () => {
    const titled = ['```php title="src/Order.php"', '<?php', '```', '', 'Text', '', '```bash', 'npm test', '```'].join('\n');
    assert.deepEqual(codeBlocks(titled), [
      { language: 'php', line: 1, code: '<?php' },
      { language: 'bash', line: 7, code: 'npm test' },
    ]);
  });
});

describe('practices', () => {
  it('splits a chapter into numbered practices with their bodies', () => {
    const markdown = [
      '# Chapter',
      '### 1. First',
      '**Rule:** one',
      '```php',
      '### 9. not a practice',
      '```',
      '### 2. Second',
      '**Rule:** two',
    ].join('\n');
    const found = practices(markdown);
    assert.deepEqual(found.map((p) => [p.number, p.title, p.line]), [[1, 'First', 2], [2, 'Second', 7]]);
    assert.equal(found[0].body.filter((line) => line.code).length, 3);
  });
});
