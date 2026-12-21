# Immutability and Value Objects in PHP

An object that cannot change after it is built is easy to reason about: you can pass it anywhere, cache it and share it between requests without defensive copies. PHP 8.1 added `readonly` properties, PHP 8.2 added `readonly` classes, and PHP 8.3 made it possible to deep-clone them.

[Back to the full list](../README.md#table-of-contents) | Previous: [Types](06-types.md) | Next: [Testing](08-testing.md)

## Contents

- [38. Make properties readonly when they should not change](#38-make-properties-readonly-when-they-should-not-change)
- [39. Use readonly classes for value objects and DTOs](#39-use-readonly-classes-for-value-objects-and-dtos)
- [40. Return a new instance from with methods](#40-return-a-new-instance-from-with-methods)
- [41. Deep-clone readonly properties in `__clone`](#41-deep-clone-readonly-properties-in-__clone)
- [42. Wrap primitives in value objects](#42-wrap-primitives-in-value-objects)
- [43. Use DateTimeImmutable instead of DateTime](#43-use-datetimeimmutable-instead-of-datetime)

---

### 38. Make properties readonly when they should not change

**Rule:** If a property is set in the constructor and never changes afterwards, declare it `readonly`. Combine it with constructor promotion to remove boilerplate.

**Why:** A `readonly` property can be written once, from inside the class. PHP throws an `Error` on any later write, so "this ID never changes" becomes a guarantee instead of a convention, and you can drop the getter.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Customer
{
    private int $id;
    private string $email;

    public function __construct(int $id, string $email)
    {
        $this->id = $id;
        $this->email = $email;
    }

    public function getId(): int
    {
        return $this->id;
    }

    public function setId(int $id): void
    {
        $this->id = $id; // nothing should ever call this
    }

    public function getEmail(): string
    {
        return $this->email;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Customer
{
    public function __construct(
        public readonly int $id,
        public readonly string $email,
        private bool $isBlocked = false,
    ) {
    }

    public function block(): void
    {
        $this->isBlocked = true;
    }
}
```

Mixing is fine: identity and contact data are `readonly`, while state that legitimately changes stays private and is changed through behaviour.

---

### 39. Use readonly classes for value objects and DTOs

**Rule:** When every property of a class should be immutable, declare the class itself `readonly` (PHP 8.2+). Use it for value objects, DTOs, commands, events and configuration.

**Why:** A `readonly` class makes every declared property readonly and forbids dynamic properties, so nobody can add a mutable property later by mistake. It also removes the repeated keyword from every property.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class OrderPlaced
{
    public int $orderId;
    public int $totalInPaisa;
    public string $city;

    public function __construct(int $orderId, int $totalInPaisa, string $city)
    {
        $this->orderId = $orderId;
        $this->totalInPaisa = $totalInPaisa;
        $this->city = $city;
    }
}

$event = new OrderPlaced(1001, 250_000, 'Lahore');
$event->totalInPaisa = 0; // a listener just changed history
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class OrderPlaced
{
    public function __construct(
        public int $orderId,
        public int $totalInPaisa,
        public string $city,
        public DateTimeImmutable $occurredAt,
    ) {
    }
}
```

Readonly protects the property, not the object inside it. Keep the values inside immutable too: scalars, enums, `DateTimeImmutable` and other readonly objects.

---

### 40. Return a new instance from with methods

**Rule:** To "change" an immutable object, add `with*` methods that return a new instance and leave the original untouched.

**Why:** A setter on a shared object changes it for every holder of a reference. A wither makes the change explicit at the call site (`$price = $price->withDiscount(10)`) and the old value stays valid for whoever still uses it.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Price
{
    public function __construct(private int $amountInPaisa)
    {
    }

    public function applyDiscount(int $percent): self
    {
        $this->amountInPaisa -= intdiv($this->amountInPaisa * $percent, 100);

        return $this;
    }
}

$listPrice = new Price(100_000);
$salePrice = $listPrice->applyDiscount(20);
// $listPrice is now 80,000 too
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class Price
{
    public function __construct(public int $amountInPaisa)
    {
        if ($amountInPaisa < 0) {
            throw new InvalidArgumentException('A price cannot be negative.');
        }
    }

    public function withDiscount(int $percent): self
    {
        return new self($this->amountInPaisa - intdiv($this->amountInPaisa * $percent, 100));
    }
}

$listPrice = new Price(100_000);
$salePrice = $listPrice->withDiscount(20); // $listPrice is still 100,000
```

Calling the constructor from the wither also re-runs validation, so every instance is valid. Do not try `clone $this` followed by an assignment: a readonly property is copied to the clone already initialised, so the assignment throws `Cannot modify readonly property`. PHP 8.3 allows reassignment only inside `__clone()` itself (see the next practice).

PHP 8.5 adds a second argument to `clone` for exactly this case: `return clone($this, ['amountInPaisa' => $amount]);` copies the object and sets the listed properties, readonly ones included, as long as the call is made inside the class. It is handy when an object has many properties, but it does not run the constructor, so the check for a negative price above is skipped. Repeat the validation in the wither, or keep calling the constructor.

---

### 41. Deep-clone readonly properties in `__clone`

**Rule:** When a readonly object holds a mutable object, re-initialise that property with a copy inside `__clone()`. PHP 8.3 allows readonly properties to be reassigned during cloning.

**Why:** `clone` is shallow: the copy and the original share the same inner objects. Before PHP 8.3 a readonly property could not be reassigned in `__clone()`, so deep copies of readonly objects were impossible without reflection tricks.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final readonly class Report
{
    public function __construct(
        public string $title,
        public ArrayObject $rows,
    ) {
    }
}

$original = new Report('Sales', new ArrayObject(['Karachi' => 120]));
$copy = clone $original;
$copy->rows['Karachi'] = 0; // also changes $original->rows
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class Report
{
    public function __construct(
        public string $title,
        public ArrayObject $rows,
    ) {
    }

    public function __clone()
    {
        $this->rows = clone $this->rows; // allowed in PHP 8.3+
    }
}

$original = new Report('Sales', new ArrayObject(['Karachi' => 120]));
$copy = clone $original;
$copy->rows['Karachi'] = 0; // $original->rows is unchanged
```

Better still, avoid mutable inner objects altogether (arrays are copied by value, `DateTimeImmutable` instead of `DateTime`); use this technique when a mutable type comes from a library you cannot change.

---

### 42. Wrap primitives in value objects

**Rule:** When a string or integer carries rules (an email address, a phone number, an amount of money, a CNIC), wrap it in a small immutable class that validates itself in the constructor.

**Why:** Passing raw `string $phone` around means validating it in many places, or nowhere. A value object is validated once, cannot be invalid afterwards, and gives the concept a name and a home for related behaviour such as formatting.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function sendOtp(string $phone, string $code): void
{
    $phone = preg_replace('/\D+/', '', $phone);
    if (str_starts_with($phone, '0')) {
        $phone = '92' . substr($phone, 1);
    }
    if (strlen($phone) !== 12) {
        throw new InvalidArgumentException('Bad phone');
    }
    // ...
}

function whatsappLink(string $phone): string
{
    // The same normalisation, copied and slightly different.
    return 'https://wa.me/' . preg_replace('/\D+/', '', $phone);
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class PakistaniMobileNumber
{
    public string $international;

    public function __construct(string $input)
    {
        $digits = preg_replace('/\D+/', '', $input) ?? '';
        $digits = preg_replace('/^(?:0092|92|0)/', '', $digits) ?? '';

        if (preg_match('/^3\d{9}$/', $digits) !== 1) {
            throw new InvalidArgumentException("\"{$input}\" is not a valid Pakistani mobile number.");
        }

        $this->international = '92' . $digits;
    }

    public function local(): string
    {
        return '0' . substr($this->international, 2, 3) . ' ' . substr($this->international, 5);
    }

    public function whatsappLink(): string
    {
        return 'https://wa.me/' . $this->international;
    }

    public function equals(self $other): bool
    {
        return $this->international === $other->international;
    }
}

function sendOtp(PakistaniMobileNumber $phone, string $code): void
{
    // $phone is guaranteed to be valid here
}

$phone = new PakistaniMobileNumber('0300 0000000');
echo $phone->local();        // 0300 0000000
echo $phone->whatsappLink(); // https://wa.me/923000000000
```

Compare value objects by value with an `equals()` method, not with `===`, which compares object identity.

---

### 43. Use DateTimeImmutable instead of DateTime

**Rule:** Use `DateTimeImmutable` (and `DateTimeInterface` in type declarations) for every date and time. Avoid `DateTime`, whose `modify()`, `add()` and `setTime()` change the object in place.

**Why:** With `DateTime`, computing a due date can silently move the invoice date too, because both variables point at the same object. `DateTimeImmutable` returns a new object from every modifier.

❌ **Bad**

```php
<?php

declare(strict_types=1);

$issuedAt = new DateTime('2026-12-01');
$dueAt = $issuedAt->modify('+15 days');

echo $issuedAt->format('Y-m-d'); // 2026-12-16, the issue date moved
```

✅ **Good**

```php
<?php

declare(strict_types=1);

$issuedAt = new DateTimeImmutable('2026-12-01', new DateTimeZone('Asia/Karachi'));
$dueAt = $issuedAt->modify('+15 days');

echo $issuedAt->format('Y-m-d'); // 2026-12-01
echo $dueAt->format('Y-m-d');    // 2026-12-16
```

Inject a clock (for example a PSR-20 `ClockInterface`) instead of calling `new DateTimeImmutable()` inside business code, so tests can freeze time.
