# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## 1.0.2 - 2026-12-21

### Added

- Practice 40: a note on `clone` with a property list in PHP 8.5, and why it skips the validation in the constructor.

### Fixed

- Practice 29: the CSV import example now passes `escape: ''` to `fgetcsv()`. Without it PHP 8.4 and later report a deprecation, and a quoted field that ends in a backslash swallows the fields after it.
- `npm run lint:php` skipped a PHP example whose opening fence had more than the language in its info string (for example ` ```php title="src/Order.php" `), and read the text after it as code. The language is now the first word of the info string.

## 1.0.1 - 2026-12-16

### Changed

- README: added a "See also" section and a short note near the top that acknowledge [jupeter/clean-code-php](https://github.com/jupeter/clean-code-php), the older and better-known project with a similar name, and state that this guide is independent and not affiliated with it.

## 1.0.0 - 2026-12-16

### Added

- 61 clean code practices for PHP 8.3 in 10 chapters, each with a rule, a short explanation and bad vs good code examples: naming, functions, classes and objects, SOLID principles, error handling, types, immutability, testing, control flow and expressions, comments and formatting.
- Coverage of PHP 8.x features where they make code cleaner: enums, `readonly` properties and classes, `match`, the null-safe operator, DNF types, `never`, typed class constants, `#[\Override]` and deep cloning of readonly properties.
- Testing chapter using PHPUnit 11 and 12 attributes (`#[Test]`, `#[DataProvider]`, `#[TestWith]`).
- README with a chapter table, an index linking to every practice and an FAQ.
- `scripts/check.mjs`: validates required files, relative links and heading anchors, code fences, practice numbering, the Rule / Why / Bad / Good structure, chapter contents lists and README coverage.
- `scripts/lint-php.mjs`: runs `php -l` on every PHP code block.
- Unit tests for the shared Markdown helpers (`node --test`).
- Contributing guide.
