# Clean Code PHP: Principles and Best Practices for PHP 8.3

Clean Code PHP is a free, open-source guide for PHP developers with **61 clean code practices for modern PHP 8.3**, each with a one-line rule, a short explanation of why it matters, a ❌ bad example and a ✅ good example. It covers naming, functions, classes, SOLID principles, error handling, types, immutability, testing with PHPUnit, control flow, comments and formatting. Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev).

**Start reading: [Chapter 1, Naming](docs/01-naming.md)** · Get a local copy: `git clone https://github.com/asimcreative/clean-code-php.git`

[![CI](https://github.com/asimcreative/clean-code-php/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/clean-code-php/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![PHP 8.3](https://img.shields.io/badge/PHP-8.3-777BB4.svg?logo=php&logoColor=white)](https://www.php.net/releases/8.3/en.php) [![Practices: 61](https://img.shields.io/badge/practices-61-success.svg)](#table-of-contents) [![PHP blocks: php -l](https://img.shields.io/badge/code%20blocks-php%20--l%20checked-informational.svg)](#checks) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

Clean code is code that the next developer can read, change and trust. This guide takes the ideas behind clean code and SOLID and rewrites them for the PHP we write today: strict types, constructor promotion, `readonly` classes, enums, `match`, the null-safe operator, typed class constants and the `#[\Override]` attribute. The examples use everyday domains such as orders, invoices, carts, PKR prices in paisa and Pakistani phone numbers, so they look like code you would actually review.

> **Looking for jupeter/clean-code-php?** That is a different, much older and more widely used project with a similar name. This guide is independent and not affiliated with it. See [See also](#see-also).

## Table of contents

- [Who this is for](#who-this-is-for)
- [How each practice is written](#how-each-practice-is-written)
- [Chapters](#chapters)
- [All 61 clean code PHP practices](#all-61-clean-code-php-practices)
- [How to use this guide](#how-to-use-this-guide)
- [Checks](#checks)
- [FAQ](#faq)
- [Contributing](#contributing)
- [Credits](#credits)
- [See also](#see-also)
- [License](#license)
- [Author](#author)

## Who this is for

- **PHP developers** who know the language and want their code to pass a strict code review.
- **Laravel, Symfony and WordPress developers** who want framework-independent design habits that carry across projects.
- **Team leads** who need a shared reference to link to in pull request comments ("see practice 42").
- **Developers upgrading from PHP 7** who want to see which PHP 8.x features replace old workarounds.

## How each practice is written

Every practice follows the same format:

- **Rule:** what to do, in one or two sentences.
- **Why:** the problem it prevents.
- ❌ **Bad:** realistic code that shows the problem.
- ✅ **Good:** the fix, using plain PHP 8.3.

Most examples are complete PHP files with `declare(strict_types=1);`. Classes they use but do not define (`Order`, `Cart`, `Customer`) stand for your own domain classes. Every PHP block in this repository passes `php -l` on PHP 8.3 (see [Checks](#checks)).

## Chapters

| # | Chapter | Practices | Topics |
| --- | --- | --- | --- |
| 1 | [Naming](docs/01-naming.md) | 1-6 | Intention-revealing names, consistent vocabulary, abbreviations, magic numbers, boolean names, redundant context |
| 2 | [Functions](docs/02-functions.md) | 7-13 | Small functions, levels of abstraction, parameter objects, flag arguments, side effects, command-query separation, named arguments |
| 3 | [Classes and Objects](docs/03-classes-and-objects.md) | 14-19 | Cohesion, `final` by default, encapsulation, composition over inheritance, tell don't ask, Law of Demeter |
| 4 | [SOLID Principles](docs/04-solid-principles.md) | 20-24 | Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion |
| 5 | [Error Handling](docs/05-error-handling.md) | 25-30 | Exceptions vs error codes, exception hierarchies, swallowed exceptions, wrapping with `previous`, `finally`, `never` |
| 6 | [Types](docs/06-types.md) | 31-37 | `strict_types`, full type coverage, union, intersection and DNF types, null objects, enums, typed class constants, PHPDoc generics |
| 7 | [Immutability](docs/07-immutability.md) | 38-43 | `readonly` properties and classes, withers, deep cloning in PHP 8.3, value objects, `DateTimeImmutable` |
| 8 | [Testing](docs/08-testing.md) | 44-49 | Test names, arrange-act-assert, one behaviour per test, data providers, logic-free tests, fakes and stubs |
| 9 | [Control Flow and Expressions](docs/09-control-flow-and-expressions.md) | 50-55 | Early return, `match`, null-safe and null coalescing operators, positive conditions, named conditions, strict comparison |
| 10 | [Comments and Formatting](docs/10-comments-and-formatting.md) | 56-61 | Comments that explain why, dead code, PER Coding Style, `#[\Override]`, useful PHPDoc, member order |

## All 61 clean code PHP practices

### 1. Naming

- [1. Use intention-revealing names](docs/01-naming.md#1-use-intention-revealing-names)
- [2. Use the same word for the same concept](docs/01-naming.md#2-use-the-same-word-for-the-same-concept)
- [3. Avoid abbreviations and mental mapping](docs/01-naming.md#3-avoid-abbreviations-and-mental-mapping)
- [4. Replace magic numbers and strings with named constants or enums](docs/01-naming.md#4-replace-magic-numbers-and-strings-with-named-constants-or-enums)
- [5. Name booleans as questions](docs/01-naming.md#5-name-booleans-as-questions)
- [6. Do not add redundant context or type noise](docs/01-naming.md#6-do-not-add-redundant-context-or-type-noise)

### 2. Functions

- [7. Make functions small and do one thing](docs/02-functions.md#7-make-functions-small-and-do-one-thing)
- [8. Keep one level of abstraction per function](docs/02-functions.md#8-keep-one-level-of-abstraction-per-function)
- [9. Limit the number of parameters](docs/02-functions.md#9-limit-the-number-of-parameters)
- [10. Do not use boolean flag parameters](docs/02-functions.md#10-do-not-use-boolean-flag-parameters)
- [11. Avoid hidden side effects](docs/02-functions.md#11-avoid-hidden-side-effects)
- [12. Separate commands from queries](docs/02-functions.md#12-separate-commands-from-queries)
- [13. Use named arguments for unclear call sites](docs/02-functions.md#13-use-named-arguments-for-unclear-call-sites)

### 3. Classes and Objects

- [14. Keep classes small and cohesive](docs/03-classes-and-objects.md#14-keep-classes-small-and-cohesive)
- [15. Make classes final by default](docs/03-classes-and-objects.md#15-make-classes-final-by-default)
- [16. Keep state private and expose behaviour](docs/03-classes-and-objects.md#16-keep-state-private-and-expose-behaviour)
- [17. Prefer composition over inheritance](docs/03-classes-and-objects.md#17-prefer-composition-over-inheritance)
- [18. Tell, do not ask](docs/03-classes-and-objects.md#18-tell-do-not-ask)
- [19. Talk only to your direct collaborators](docs/03-classes-and-objects.md#19-talk-only-to-your-direct-collaborators)

### 4. SOLID Principles

- [20. Single responsibility: one reason to change](docs/04-solid-principles.md#20-single-responsibility-one-reason-to-change)
- [21. Open/closed: add behaviour without editing working code](docs/04-solid-principles.md#21-openclosed-add-behaviour-without-editing-working-code)
- [22. Liskov substitution: subtypes must keep the promises of their parent](docs/04-solid-principles.md#22-liskov-substitution-subtypes-must-keep-the-promises-of-their-parent)
- [23. Interface segregation: small interfaces for specific clients](docs/04-solid-principles.md#23-interface-segregation-small-interfaces-for-specific-clients)
- [24. Dependency inversion: depend on abstractions you own](docs/04-solid-principles.md#24-dependency-inversion-depend-on-abstractions-you-own)

### 5. Error Handling

- [25. Throw exceptions instead of returning error codes or false](docs/05-error-handling.md#25-throw-exceptions-instead-of-returning-error-codes-or-false)
- [26. Build a small exception hierarchy for your domain](docs/05-error-handling.md#26-build-a-small-exception-hierarchy-for-your-domain)
- [27. Never swallow exceptions](docs/05-error-handling.md#27-never-swallow-exceptions)
- [28. Wrap low-level exceptions and keep the previous one](docs/05-error-handling.md#28-wrap-low-level-exceptions-and-keep-the-previous-one)
- [29. Release resources in finally](docs/05-error-handling.md#29-release-resources-in-finally)
- [30. Fail fast with guard clauses and the never type](docs/05-error-handling.md#30-fail-fast-with-guard-clauses-and-the-never-type)

### 6. Types

- [31. Declare strict types in every file](docs/06-types.md#31-declare-strict-types-in-every-file)
- [32. Type every parameter, property and return value](docs/06-types.md#32-type-every-parameter-property-and-return-value)
- [33. Use union, intersection and DNF types precisely](docs/06-types.md#33-use-union-intersection-and-dnf-types-precisely)
- [34. Return an empty collection or a null object instead of null](docs/06-types.md#34-return-an-empty-collection-or-a-null-object-instead-of-null)
- [35. Model closed sets of values with enums](docs/06-types.md#35-model-closed-sets-of-values-with-enums)
- [36. Give class constants a type](docs/06-types.md#36-give-class-constants-a-type)
- [37. Describe array shapes and generics in PHPDoc](docs/06-types.md#37-describe-array-shapes-and-generics-in-phpdoc)

### 7. Immutability

- [38. Make properties readonly when they should not change](docs/07-immutability.md#38-make-properties-readonly-when-they-should-not-change)
- [39. Use readonly classes for value objects and DTOs](docs/07-immutability.md#39-use-readonly-classes-for-value-objects-and-dtos)
- [40. Return a new instance from with methods](docs/07-immutability.md#40-return-a-new-instance-from-with-methods)
- [41. Deep-clone readonly properties in `__clone`](docs/07-immutability.md#41-deep-clone-readonly-properties-in-__clone)
- [42. Wrap primitives in value objects](docs/07-immutability.md#42-wrap-primitives-in-value-objects)
- [43. Use DateTimeImmutable instead of DateTime](docs/07-immutability.md#43-use-datetimeimmutable-instead-of-datetime)

### 8. Testing

- [44. Name tests after the behaviour they check](docs/08-testing.md#44-name-tests-after-the-behaviour-they-check)
- [45. Structure every test as arrange, act, assert](docs/08-testing.md#45-structure-every-test-as-arrange-act-assert)
- [46. Check one behaviour per test](docs/08-testing.md#46-check-one-behaviour-per-test)
- [47. Use data providers instead of copy-paste or loops](docs/08-testing.md#47-use-data-providers-instead-of-copy-paste-or-loops)
- [48. Keep logic out of tests](docs/08-testing.md#48-keep-logic-out-of-tests)
- [49. Prefer simple fakes and stubs to deep mocks](docs/08-testing.md#49-prefer-simple-fakes-and-stubs-to-deep-mocks)

### 9. Control Flow and Expressions

- [50. Return early instead of nesting](docs/09-control-flow-and-expressions.md#50-return-early-instead-of-nesting)
- [51. Use match instead of switch to map values](docs/09-control-flow-and-expressions.md#51-use-match-instead-of-switch-to-map-values)
- [52. Use the null-safe and null coalescing operators](docs/09-control-flow-and-expressions.md#52-use-the-null-safe-and-null-coalescing-operators)
- [53. Avoid negative and double negative conditions](docs/09-control-flow-and-expressions.md#53-avoid-negative-and-double-negative-conditions)
- [54. Name complex conditions](docs/09-control-flow-and-expressions.md#54-name-complex-conditions)
- [55. Always compare strictly](docs/09-control-flow-and-expressions.md#55-always-compare-strictly)

### 10. Comments and Formatting

- [56. Explain why in comments, let the code say what](docs/10-comments-and-formatting.md#56-explain-why-in-comments-let-the-code-say-what)
- [57. Delete dead and commented-out code](docs/10-comments-and-formatting.md#57-delete-dead-and-commented-out-code)
- [58. Follow PER Coding Style and let a tool enforce it](docs/10-comments-and-formatting.md#58-follow-per-coding-style-and-let-a-tool-enforce-it)
- [59. Mark overriding methods with the Override attribute](docs/10-comments-and-formatting.md#59-mark-overriding-methods-with-the-override-attribute)
- [60. Write PHPDoc only when it adds information](docs/10-comments-and-formatting.md#60-write-phpdoc-only-when-it-adds-information)
- [61. Order class members consistently](docs/10-comments-and-formatting.md#61-order-class-members-consistently)

## How to use this guide

- **Read one chapter at a time.** Each chapter is short and stands on its own; start with [Naming](docs/01-naming.md) and [Functions](docs/02-functions.md) if you are new to the topic.
- **Link practices in code review.** Every practice has a stable anchor, for example `docs/05-error-handling.md#27-never-swallow-exceptions`.
- **Treat rules as defaults, not laws.** Each practice explains its reason. When the reason does not apply to your situation, the rule probably does not either.
- **Automate what you can.** Formatting (PHP CS Fixer, PHP_CodeSniffer, Laravel Pint) and type checks (PHPStan, Psalm) enforce many of these practices for free, which leaves code review for design.

## Checks

The repository has no runtime dependencies. With Node.js 22+ and PHP 8.3 or newer on your `PATH` (CI runs them on PHP 8.3 and 8.4):

```bash
npm test
```

This runs three checks:

| Command | What it checks |
| --- | --- |
| `npm run check` | Required files exist; every relative link and `#anchor` resolves; code fences are closed and have a language; practices are numbered 1 to 61 without gaps; every practice has a Rule, a Why, a Bad and a Good example with code; each chapter's contents list matches its practices; the README links every chapter and practice. |
| `npm run lint:php` | Runs `php -l` on every ```` ```php ```` block in the README and `docs/`. Set `PHP_BINARY` to use a different PHP executable. If PHP is missing, the lint is skipped with a warning. |
| `npm run test:unit` | Unit tests for the Markdown helpers in `scripts/lib/` (`node --test`). |

## FAQ

### Is this the same as the book *Clean Code*?

No. It is an independent guide inspired by the ideas in the book, written from scratch for PHP 8.3 with new examples. See [Credits](#credits).

### Which PHP version do I need?

The examples target PHP 8.3. Most practices apply to PHP 8.1 and 8.2 too; the ones that need 8.3 say so (typed class constants, `#[\Override]`, reinitialising readonly properties in `__clone`). Everything also works on PHP 8.4 and later.

### Does this apply to Laravel or Symfony projects?

Yes. The practices are framework-independent. Framework features such as Form Requests or Doctrine entities change how you apply them, not whether they apply. For Laravel-specific advice, see [Laravel Best Practices](https://github.com/asimcreative/laravel-best-practices).

### Why are amounts stored in paisa as integers?

Floating-point numbers cannot represent most decimal fractions exactly, so `0.1 + 0.2` is not `0.3`. Storing money as an integer number of the smallest unit (paisa for PKR, cents for USD) avoids rounding errors. The examples follow that habit.

### Do the examples run?

Every PHP block passes `php -l`, so the syntax is valid PHP 8.3. Classes that a snippet uses but does not define (`Order`, `Cart`, `Customer`) stand for your own code, so most examples are not meant to be executed on their own.

### Can I translate or reuse this guide?

Yes, under the MIT license. Please keep the copyright notice and link back to this repository.

## Contributing

Corrections, better examples and new practices are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; `npm test` must pass before a pull request is merged.

## Credits

The ideas in this guide build on *Clean Code* and *Clean Architecture* by Robert C. Martin, *Refactoring* by Martin Fowler, the [PHP-FIG](https://www.php-fig.org/) standards and the [PHP manual](https://www.php.net/manual/en/). This is an independent work with its own text and examples; it is not affiliated with or endorsed by those authors or publishers.

## See also

- [jupeter/clean-code-php](https://github.com/jupeter/clean-code-php): the well-known adaptation of Robert C. Martin's *Clean Code* for PHP, with many community translations. It existed long before this repository and is much more widely used.

The two share a similar name and topic, but this repository is an independent guide with its own text, structure and examples. It is not a fork, translation or continuation of that project, and it is not affiliated with or endorsed by its authors.

## License

[MIT](LICENSE). Copyright (c) 2026 Muhammad Asim Saleem.

## Author

Built by [Asim Saleem](https://www.asimsaleem.dev), a Laravel and PHP developer from Karachi, Pakistan.
