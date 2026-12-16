# Naming in Clean PHP Code

Names are the first thing a reader sees and the last thing a writer thinks about. A good name removes the need for a comment, a bad one hides a bug. These practices apply to variables, functions, classes, enums and constants in PHP 8.3.

[Back to the full list](../README.md#table-of-contents) | Next: [Functions](02-functions.md)

## Contents

- [1. Use intention-revealing names](#1-use-intention-revealing-names)
- [2. Use the same word for the same concept](#2-use-the-same-word-for-the-same-concept)
- [3. Avoid abbreviations and mental mapping](#3-avoid-abbreviations-and-mental-mapping)
- [4. Replace magic numbers and strings with named constants or enums](#4-replace-magic-numbers-and-strings-with-named-constants-or-enums)
- [5. Name booleans as questions](#5-name-booleans-as-questions)
- [6. Do not add redundant context or type noise](#6-do-not-add-redundant-context-or-type-noise)

---

### 1. Use intention-revealing names

**Rule:** A name should say what a value is or what a function does, in the words of the business. If you need a comment to explain a name, choose a better name.

**Why:** Code is read far more often than it is written. `$d` forces every reader to trace where the value came from; `$daysSinceLastLogin` tells them immediately and makes wrong usage look wrong.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function calc(array $l): int
{
    $t = 0;
    foreach ($l as $i) {
        if ($i['s'] === 2) {
            $t += $i['q'] * $i['p'];
        }
    }

    return $t;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

/**
 * @param list<array{status: int, quantity: int, unit_price: int}> $orderLines
 */
function totalOfShippedLinesInPaisa(array $orderLines): int
{
    $total = 0;
    foreach ($orderLines as $line) {
        if ($line['status'] === OrderLineStatus::Shipped->value) {
            $total += $line['quantity'] * $line['unit_price'];
        }
    }

    return $total;
}

enum OrderLineStatus: int
{
    case Pending = 1;
    case Shipped = 2;
}
```

The good version is longer, but nobody has to guess what `2`, `q` or `t` mean, and the unit of the result (paisa, not rupees) is part of the name.

---

### 2. Use the same word for the same concept

**Rule:** Pick one word per concept and use it everywhere: `get`, `fetch` and `retrieve` should not all mean "load from the database" in the same codebase.

**Why:** When three names describe one idea, readers assume there are three different behaviours and go looking for the difference. A consistent vocabulary makes the codebase searchable and predictable.

❌ **Bad**

```php
<?php

declare(strict_types=1);

interface CustomerRepository
{
    public function getCustomer(int $id): ?Customer;

    public function fetchClientByEmail(string $email): ?Customer;

    public function retrieveBuyersInCity(string $city): array;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface CustomerRepository
{
    public function findById(int $id): ?Customer;

    public function findByEmail(string $email): ?Customer;

    /** @return list<Customer> */
    public function findInCity(string $city): array;
}
```

Write the vocabulary down if your team is large: `find*` returns `null` when nothing matches, `get*` throws, `create*` builds and persists, `make*` builds without persisting.

---

### 3. Avoid abbreviations and mental mapping

**Rule:** Write words out in full. Short names are fine only for tiny scopes with a well-known meaning, such as `$i` in a three-line loop.

**Why:** Abbreviations save a few keystrokes once and cost every future reader a moment of translation. `$cstmr`, `$amt` and `$usrSvc` also make search unreliable because people abbreviate differently.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function snd(array $usrs, string $msg): void
{
    foreach ($usrs as $u) {
        $ph = $u['ph'];
        $smsGw = new SmsGateway();
        $smsGw->snd($ph, $msg);
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

/**
 * @param list<array{phone: string}> $users
 */
function sendSmsToUsers(SmsGateway $smsGateway, array $users, string $message): void
{
    foreach ($users as $user) {
        $smsGateway->send($user['phone'], $message);
    }
}
```

Well-known acronyms such as `Http`, `Url`, `Id`, `Sku` and `Pdf` are fine. Treat them as words (`HttpClient`, `orderId`) for readable camel case.

---

### 4. Replace magic numbers and strings with named constants or enums

**Rule:** Give every number or string that carries business meaning a name: a class constant for fixed values, a backed enum for a closed set of options.

**Why:** `86400`, `0.17` or `'cod'` scattered through the code cannot be searched for by meaning, and changing one of them means finding every copy. A name documents the value and keeps it in one place.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function deliveryCharge(string $paymentMethod, int $subtotalInPaisa): int
{
    if ($subtotalInPaisa >= 500000) {
        return 0;
    }

    if ($paymentMethod === 'cod') {
        return 25000 + 5000;
    }

    return 25000;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

enum PaymentMethod: string
{
    case CashOnDelivery = 'cod';
    case Card = 'card';
    case BankTransfer = 'bank_transfer';
}

final class DeliveryCharge
{
    public const int FREE_DELIVERY_THRESHOLD_IN_PAISA = 500_000; // Rs 5,000
    public const int STANDARD_CHARGE_IN_PAISA = 25_000;          // Rs 250
    public const int COD_HANDLING_FEE_IN_PAISA = 5_000;          // Rs 50

    public static function for(PaymentMethod $method, int $subtotalInPaisa): int
    {
        if ($subtotalInPaisa >= self::FREE_DELIVERY_THRESHOLD_IN_PAISA) {
            return 0;
        }

        return match ($method) {
            PaymentMethod::CashOnDelivery => self::STANDARD_CHARGE_IN_PAISA + self::COD_HANDLING_FEE_IN_PAISA,
            PaymentMethod::Card, PaymentMethod::BankTransfer => self::STANDARD_CHARGE_IN_PAISA,
        };
    }
}
```

Typed class constants (`public const int ...`) are new in PHP 8.3. Numeric literal separators (`500_000`) make large numbers readable at a glance.

---

### 5. Name booleans as questions

**Rule:** Prefix boolean variables, properties and methods with `is`, `has`, `can` or `should`, and keep them positive.

**Why:** `if ($user->isActive())` reads like English. `if ($user->status())` or `if (!$notDisabled)` forces the reader to work out what `true` means, and double negatives are a classic source of inverted conditions.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Customer
{
    public function __construct(
        public bool $verify,
        public bool $notBlocked,
        public bool $orders,
    ) {
    }
}

function allowCheckout(Customer $customer): bool
{
    return $customer->verify && $customer->notBlocked && !$customer->orders === false;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Customer
{
    public function __construct(
        public bool $isVerified,
        public bool $isBlocked,
        public bool $hasPreviousOrders,
    ) {
    }

    public function canCheckOut(): bool
    {
        return $this->isVerified && !$this->isBlocked;
    }
}
```

---

### 6. Do not add redundant context or type noise

**Rule:** Do not repeat the class name in its members, and do not encode types in names (`$strName`, `$arrItems`, `IUserInterface`). Let the class and the type declarations carry that information.

**Why:** `$order->orderTotal` says "order" twice. Hungarian notation was useful before type declarations; in PHP 8.3 the type system and the editor already know the type, and the prefix goes stale when the type changes.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Invoice
{
    public function __construct(
        public string $invoiceNumber,
        public int $invoiceTotal,
        public array $arrInvoiceLines,
        public string $strInvoiceCustomerName,
    ) {
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Invoice
{
    /**
     * @param list<InvoiceLine> $lines
     */
    public function __construct(
        public string $number,
        public int $totalInPaisa,
        public array $lines,
        public string $customerName,
    ) {
    }
}
```

Keep context that adds meaning, such as units (`$totalInPaisa`, `$timeoutInSeconds`) and roles (`$billingAddress` vs `$shippingAddress`).
