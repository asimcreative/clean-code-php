# Contributing

Thanks for helping to improve Clean Code PHP. Fixes for typos, wrong facts and broken examples are always welcome, and so are new practices that fit the existing chapters.

## Before you start

- For a small fix (typo, wording, a bug in an example), open a pull request directly.
- For a new practice or a new chapter, open an issue first so we can agree on the scope and where it fits.

## Writing a practice

Each practice lives in one chapter file in `docs/` and uses this exact structure, which `npm run check` verifies:

````markdown
### 62. Short imperative title

**Rule:** What to do, in one or two sentences.

**Why:** The problem it prevents, in plain words.

❌ **Bad**

```php
<?php

declare(strict_types=1);

// realistic code that shows the problem
```

✅ **Good**

```php
<?php

declare(strict_types=1);

// the fix
```

Optional notes, caveats or links to related practices.
````

Guidelines:

- **Numbers are global and continuous.** Practices are numbered 1, 2, 3, ... across all chapters. If you insert one, renumber the following practices and update their anchors in the chapter's Contents list, in the README index and in any cross-links (`npm run check` lists every link that breaks).
- **Target PHP 8.3.** Use `declare(strict_types=1);`, native types and current syntax. Mention the PHP version when a feature is newer than 8.1.
- **Keep examples realistic and short.** Orders, invoices, carts and customers work better than `Foo` and `Bar`. Store money as integers in the smallest unit (paisa).
- **Bad examples must still be valid PHP.** They show a design problem, not a syntax error; `npm run lint:php` runs `php -l` on every block.
- **Use placeholder data.** Use `example.com` addresses and numbers like `0300 0000000`; never real people's details.
- **Write plainly.** Short sentences, British or American spelling consistently within a chapter, no jargon without an explanation.

## Running the checks

You need Node.js 22+ and PHP 8.3+:

```bash
npm test
```

All three checks (structure, PHP lint and unit tests) must pass before a pull request is merged.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
