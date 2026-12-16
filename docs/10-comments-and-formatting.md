# Comments and Formatting in PHP

Good code explains itself; comments explain what the code cannot: why a decision was made, what an external constraint is, what a regular expression accepts. Consistent formatting, enforced by a tool, ends style debates in code review.

[Back to the full list](../README.md#table-of-contents) | Previous: [Control Flow and Expressions](09-control-flow-and-expressions.md)

## Contents

- [56. Explain why in comments, let the code say what](#56-explain-why-in-comments-let-the-code-say-what)
- [57. Delete dead and commented-out code](#57-delete-dead-and-commented-out-code)
- [58. Follow PER Coding Style and let a tool enforce it](#58-follow-per-coding-style-and-let-a-tool-enforce-it)
- [59. Mark overriding methods with the Override attribute](#59-mark-overriding-methods-with-the-override-attribute)
- [60. Write PHPDoc only when it adds information](#60-write-phpdoc-only-when-it-adds-information)
- [61. Order class members consistently](#61-order-class-members-consistently)

---

### 56. Explain why in comments, let the code say what

**Rule:** Do not write comments that repeat the code. Rename variables or extract a function instead. Keep comments for intent, business reasons, workarounds and warnings.

**Why:** Comments that describe what the code does go stale the first time the code changes and nobody updates them. A comment that explains why ("the courier API rejects names longer than 40 characters") stays true and saves the next developer from "fixing" it.

❌ **Bad**

```php
<?php

declare(strict_types=1);

// check if user is adult
if ($u->age >= 18) {
    // set flag to true
    $f = true;
}

// loop over the items
foreach ($items as $item) {
    // add price to total
    $total += $item->price;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

$canOpenAccount = $customer->isAdult();

$total = array_sum(array_map(fn (CartLine $line): int => $line->totalInPaisa(), $lines));

// The courier API rejects consignee names longer than 40 characters
// with a generic 500 error, so we trim them before sending.
$consigneeName = mb_substr($customer->fullName, 0, 40);
```

---

### 57. Delete dead and commented-out code

**Rule:** Remove unused functions, unreachable branches and commented-out code. Version control remembers them if you ever need them back.

**Why:** Commented-out code makes readers wonder whether it is important, temporarily disabled or safe to delete, and nobody dares to remove it. Dead code still has to be read, searched and kept compiling during refactors.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class InvoiceService
{
    public function total(Invoice $invoice): int
    {
        $total = $invoice->subtotalInPaisa();
        // $total = $total * 1.16; // old GST
        // if ($invoice->customer->isVip()) {
        //     $total -= 5000;
        // }

        return $total + $invoice->taxInPaisa();
    }

    // Not used since 2023, keep just in case.
    public function legacyTotal(array $invoice): float
    {
        return $invoice['amount'] * 1.16;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class InvoiceService
{
    public function total(Invoice $invoice): int
    {
        return $invoice->subtotalInPaisa() + $invoice->taxInPaisa();
    }
}
```

Static analysers (PHPStan, Psalm) and your IDE can report unused private methods, properties and parameters. For features that come and go, use a feature flag, not comments.

---

### 58. Follow PER Coding Style and let a tool enforce it

**Rule:** Format code according to PER Coding Style (the successor of PSR-12) or your framework's preset of it, and run a fixer such as PHP CS Fixer, PHP_CodeSniffer or Laravel Pint in your editor and in CI.

**Why:** Formatting arguments in code review waste time and hide the real feedback. A shared standard makes every file look familiar, and a tool applies it in seconds without anyone thinking about it.

❌ **Bad**

```php
<?php
declare(strict_types=1);
namespace App\Billing;
use App\Orders\Order;
class invoice_builder {
    function build(Order $order) : Invoice{
        if($order->isPaid()) return new Invoice($order->id,$order->totalInPaisa());
        else
            throw new \DomainException( 'Order is not paid.' );
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

namespace App\Billing;

use App\Orders\Order;
use DomainException;

final class InvoiceBuilder
{
    public function build(Order $order): Invoice
    {
        if (!$order->isPaid()) {
            throw new DomainException('Order is not paid.');
        }

        return new Invoice($order->id, $order->totalInPaisa());
    }
}
```

A minimal PHP CS Fixer setup is a `.php-cs-fixer.dist.php` file with `->setRiskyAllowed(true)->setRules(['@PER-CS' => true, 'declare_strict_types' => true])` and a `vendor/bin/php-cs-fixer fix --dry-run --diff` step in CI.

---

### 59. Mark overriding methods with the Override attribute

**Rule:** Add `#[\Override]` (PHP 8.3+) to every method that is meant to override a parent method or implement an interface method.

**Why:** If the parent method is renamed or removed, a method that used to override it silently becomes a new, never-called method. With `#[\Override]`, PHP throws a compile-time error when no matching parent method exists, so the mistake surfaces immediately.

❌ **Bad**

```php
<?php

declare(strict_types=1);

abstract class Notification
{
    abstract public function channels(): array;

    public function shouldSend(): bool
    {
        return true;
    }
}

final class OrderShipped extends Notification
{
    public function channels(): array
    {
        return ['sms', 'mail'];
    }

    // Typo: this never overrides shouldSend(), and nothing warns you.
    public function shouldSent(): bool
    {
        return false;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

abstract class Notification
{
    abstract public function channels(): array;

    public function shouldSend(): bool
    {
        return true;
    }
}

final class OrderShipped extends Notification
{
    #[\Override]
    public function channels(): array
    {
        return ['sms', 'mail'];
    }

    #[\Override]
    public function shouldSend(): bool
    {
        return false;
    }
}
```

The check runs when PHP links the class to its parent, so a wrong `#[\Override]` fails as soon as the class is loaded, for example the first time your test suite touches it. Static analysers report it even earlier.

---

### 60. Write PHPDoc only when it adds information

**Rule:** Do not write docblocks that repeat native types and parameter names. Write them when they add something: generic or array shape types, `@throws` for exceptions callers should handle, a sentence about behaviour that is not obvious, or `@deprecated` with a replacement.

**Why:** Redundant docblocks double the size of a class, drift out of sync with the signature and train readers to skip all docblocks, including the important ones.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class CustomerRepository
{
    /**
     * Find by id.
     *
     * @param int $id The id.
     * @return Customer|null The customer.
     */
    public function findById(int $id): ?Customer { /* ... */ }

    /**
     * Get customers.
     *
     * @param string $city
     * @return array
     */
    public function inCity(string $city): array { /* ... */ }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class CustomerRepository
{
    public function findById(int $id): ?Customer { /* ... */ }

    /**
     * Customers whose default shipping address is in the given city,
     * newest first.
     *
     * @return list<Customer>
     */
    public function inCity(string $city): array { /* ... */ }

    /**
     * @throws CustomerNotFound when no customer has this phone number
     */
    public function getByPhone(PakistaniMobileNumber $phone): Customer { /* ... */ }
}
```

---

### 61. Order class members consistently

**Rule:** Use one order for class members across the project, for example: constants, properties, constructor, named constructors, public methods, then protected and private methods. Keep a private helper close to the public method that uses it.

**Why:** When every class follows the same layout, readers know where to look for the constructor or the public API. Random order turns every class into a search.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Coupon
{
    private function normalise(string $code): string
    {
        return strtoupper(trim($code));
    }

    public function isExpired(DateTimeImmutable $now): bool
    {
        return $now > $this->expiresAt;
    }

    public const int MAX_LENGTH = 20;

    public function __construct(
        public readonly string $code,
        private DateTimeImmutable $expiresAt,
    ) {
    }

    public static function fromInput(string $code, DateTimeImmutable $expiresAt): self
    {
        return new self((new self('', $expiresAt))->normalise($code), $expiresAt);
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Coupon
{
    public const int MAX_LENGTH = 20;

    public function __construct(
        public readonly string $code,
        private DateTimeImmutable $expiresAt,
    ) {
    }

    public static function fromInput(string $code, DateTimeImmutable $expiresAt): self
    {
        return new self(self::normalise($code), $expiresAt);
    }

    public function isExpired(DateTimeImmutable $now): bool
    {
        return $now > $this->expiresAt;
    }

    private static function normalise(string $code): string
    {
        return strtoupper(trim($code));
    }
}
```

PHP CS Fixer's `ordered_class_elements` rule can apply the order automatically.
