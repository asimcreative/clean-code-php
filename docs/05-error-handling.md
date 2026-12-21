# Error Handling in Clean PHP

Good error handling makes failures loud, specific and easy to trace, while keeping the happy path readable. PHP 8 turned most engine warnings into `Error` exceptions and added the `never` return type; these practices build on that.

[Back to the full list](../README.md#table-of-contents) | Previous: [SOLID Principles](04-solid-principles.md) | Next: [Types](06-types.md)

## Contents

- [25. Throw exceptions instead of returning error codes or false](#25-throw-exceptions-instead-of-returning-error-codes-or-false)
- [26. Build a small exception hierarchy for your domain](#26-build-a-small-exception-hierarchy-for-your-domain)
- [27. Never swallow exceptions](#27-never-swallow-exceptions)
- [28. Wrap low-level exceptions and keep the previous one](#28-wrap-low-level-exceptions-and-keep-the-previous-one)
- [29. Release resources in finally](#29-release-resources-in-finally)
- [30. Fail fast with guard clauses and the never type](#30-fail-fast-with-guard-clauses-and-the-never-type)

---

### 25. Throw exceptions instead of returning error codes or false

**Rule:** When a function cannot do its job, throw an exception. Do not return `false`, `-1`, `null` or an error string that every caller has to remember to check.

**Why:** Return codes are easy to ignore, and the error and the valid result share one return type (`int|false`). Exceptions cannot be ignored silently, carry a message and a stack trace, and keep the calling code free of `if ($result === false)` checks.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function transferFunds(Account $from, Account $to, int $amountInPaisa): int
{
    if ($amountInPaisa <= 0) {
        return -1;
    }
    if ($from->balance() < $amountInPaisa) {
        return -2;
    }

    $from->debit($amountInPaisa);
    $to->credit($amountInPaisa);

    return 0;
}

$result = transferFunds($from, $to, 150_000);
// Callers forget to check, or check for the wrong code.
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function transferFunds(Account $from, Account $to, int $amountInPaisa): void
{
    if ($amountInPaisa <= 0) {
        throw new InvalidArgumentException("Transfer amount must be positive, got {$amountInPaisa}.");
    }
    if ($from->balance() < $amountInPaisa) {
        throw InsufficientFunds::forTransfer($from, $amountInPaisa);
    }

    $from->debit($amountInPaisa);
    $to->credit($amountInPaisa);
}

try {
    transferFunds($from, $to, 150_000);
} catch (InsufficientFunds $exception) {
    // show a friendly message
}
```

Use the same approach with built-in functions that still return `false`: pass `JSON_THROW_ON_ERROR` to `json_decode()` and `json_encode()`, and check `file_get_contents()` or `fopen()` results immediately and throw.

---

### 26. Build a small exception hierarchy for your domain

**Rule:** Create specific exception classes for failures callers may want to handle (`OrderNotFound`, `InsufficientFunds`), give them a common base or marker interface, and add named constructors for consistent messages.

**Why:** Catching `\Exception` catches everything, including programming errors you wanted to see. Specific types let callers react to exactly the failures they understand, and named constructors keep messages consistent across the code.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function findOrder(int $id): Order
{
    $order = loadOrder($id);
    if ($order === null) {
        throw new Exception('Error!');
    }

    return $order;
}

try {
    $order = findOrder($id);
} catch (Exception $exception) {
    // Was it "not found", a database outage or a TypeError? No way to tell.
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

namespace App\Orders\Exceptions;

interface OrderException extends \Throwable
{
}

final class OrderNotFound extends \RuntimeException implements OrderException
{
    public static function withId(int $id): self
    {
        return new self("Order #{$id} was not found.");
    }
}

final class OrderAlreadyShipped extends \LogicException implements OrderException
{
    public static function cannotCancel(int $id): self
    {
        return new self("Order #{$id} has already shipped and cannot be cancelled.");
    }
}

// Usage: catch one specific failure, or every order failure at once.
// catch (OrderNotFound $e) { ... }
// catch (OrderException $e) { ... }
```

Extend `RuntimeException` for failures that depend on the outside world (data not found, network down) and `LogicException` for misuse that better code would avoid.

---

### 27. Never swallow exceptions

**Rule:** Do not write an empty `catch` block or catch an exception only to return a default. Catch an exception only when you can handle it, and then log it, translate it or recover from it deliberately.

**Why:** A swallowed exception turns a clear failure into a silent wrong result: an order that was never saved, an email that was never sent. Hours of debugging later, there is no log line to explain why.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class ExchangeRates
{
    public function __construct(private RateProvider $provider)
    {
    }

    public function rateFor(string $currency): float
    {
        try {
            return $this->provider->fetch($currency);
        } catch (Exception $e) {
            return 1.0; // PKR prices silently become USD prices
        }
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use Psr\Log\LoggerInterface;

final class ExchangeRates
{
    public function __construct(
        private RateProvider $provider,
        private RateCache $cache,
        private LoggerInterface $logger,
    ) {
    }

    public function rateFor(string $currency): float
    {
        try {
            $rate = $this->provider->fetch($currency);
            $this->cache->put($currency, $rate);

            return $rate;
        } catch (RateProviderUnavailable $exception) {
            $this->logger->warning('Rate provider unavailable, using cached rate.', [
                'currency' => $currency,
                'exception' => $exception,
            ]);

            return $this->cache->get($currency) ?? throw $exception;
        }
    }
}
```

The fallback is a deliberate, logged business decision, it only applies to one specific failure, and when there is no cached rate the original exception is rethrown. `throw` as an expression (`?? throw`) is available since PHP 8.0.

---

### 28. Wrap low-level exceptions and keep the previous one

**Rule:** At a layer boundary, catch infrastructure exceptions (`PDOException`, HTTP client errors) and rethrow an exception that makes sense to the caller, passing the original as `previous`.

**Why:** Callers of `OrderRepository` should not need to know it uses PDO. Wrapping keeps your abstractions honest, while the `previous` chain keeps the original stack trace for debugging.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class PdoOrderRepository implements OrderRepository
{
    public function save(Order $order): void
    {
        try {
            $this->insert($order);
        } catch (PDOException $e) {
            throw new RuntimeException('Could not save order.');
        }
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class CouldNotSaveOrder extends RuntimeException
{
    public static function because(Order $order, Throwable $previous): self
    {
        return new self("Could not save order {$order->number()}.", previous: $previous);
    }
}

final class PdoOrderRepository implements OrderRepository
{
    public function save(Order $order): void
    {
        try {
            $this->insert($order);
        } catch (PDOException $exception) {
            throw CouldNotSaveOrder::because($order, $exception);
        }
    }
}
```

Most error trackers and log handlers print the whole `getPrevious()` chain, so the real SQL error is still one click away.

---

### 29. Release resources in finally

**Rule:** When code acquires something that must be released (a lock, a file handle, a database transaction, a temporary file), release it in a `finally` block or use an API that does it for you.

**Why:** An exception thrown between "open" and "close" skips the close. Leaked locks block other requests and open transactions hold database rows until the connection dies.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function importPrices(PDO $db, string $csvPath): void
{
    $handle = fopen($csvPath, 'r');
    $db->beginTransaction();

    while (($row = fgetcsv($handle, escape: '')) !== false) {
        updatePrice($db, $row); // may throw
    }

    $db->commit();
    fclose($handle);
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function importPrices(PDO $db, string $csvPath): void
{
    $handle = fopen($csvPath, 'r');
    if ($handle === false) {
        throw new RuntimeException("Cannot open {$csvPath}.");
    }

    $db->beginTransaction();
    try {
        while (($row = fgetcsv($handle, escape: '')) !== false) {
            updatePrice($db, $row);
        }
        $db->commit();
    } catch (Throwable $exception) {
        $db->rollBack();
        throw $exception;
    } finally {
        fclose($handle);
    }
}
```

Pass `escape: ''` to `fgetcsv()`. The default, a backslash, is not part of the CSV format: a quoted field that ends in one, such as `"C:\exports\"`, swallows the fields after it. PHP 8.4 and later also report a deprecation when the argument is missing, because the default will change.

`SplFileObject` closes its file when it goes out of scope, and frameworks offer helpers such as `DB::transaction(fn () => ...)` that commit or roll back for you.

---

### 30. Fail fast with guard clauses and the never type

**Rule:** Check preconditions at the top of a function and throw immediately. For helpers that always throw or exit, declare the `never` return type (PHP 8.1+).

**Why:** Invalid data that travels deep into the system fails far from its source, with a confusing message. Guard clauses stop it at the door. `never` tells both readers and static analysers that code after the call is unreachable.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function applyDiscount(Order $order, int $percent): void
{
    if ($percent > 0) {
        if ($percent <= 50) {
            if (!$order->isPaid()) {
                $order->reduceTotalBy($percent);
            }
        }
    }
    // Invalid input is silently ignored.
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function applyDiscount(Order $order, int $percent): void
{
    if ($percent < 1 || $percent > 50) {
        invalidDiscount($percent);
    }
    if ($order->isPaid()) {
        throw new LogicException("Cannot discount paid order {$order->number()}.");
    }

    $order->reduceTotalBy($percent);
}

function invalidDiscount(int $percent): never
{
    throw new InvalidArgumentException("Discount must be between 1 and 50 percent, got {$percent}.");
}
```
