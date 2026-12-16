# SOLID Principles in PHP with Examples

SOLID is five design principles that keep object-oriented code easy to change: Single responsibility, Open/closed, Liskov substitution, Interface segregation and Dependency inversion. Each one below has a realistic PHP 8.3 example of the problem and the fix.

[Back to the full list](../README.md#table-of-contents) | Previous: [Classes and Objects](03-classes-and-objects.md) | Next: [Error Handling](05-error-handling.md)

## Contents

- [20. Single responsibility: one reason to change](#20-single-responsibility-one-reason-to-change)
- [21. Open/closed: add behaviour without editing working code](#21-openclosed-add-behaviour-without-editing-working-code)
- [22. Liskov substitution: subtypes must keep the promises of their parent](#22-liskov-substitution-subtypes-must-keep-the-promises-of-their-parent)
- [23. Interface segregation: small interfaces for specific clients](#23-interface-segregation-small-interfaces-for-specific-clients)
- [24. Dependency inversion: depend on abstractions you own](#24-dependency-inversion-depend-on-abstractions-you-own)

---

### 20. Single responsibility: one reason to change

**Rule:** A class should have one reason to change, which usually means it serves one actor: finance, the warehouse, marketing, the database administrator.

**Why:** When a class serves several actors, a change requested by one of them can break the others. Splitting along the lines of who asks for changes keeps those changes isolated.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Invoice
{
    public function __construct(private array $lines, private string $customerEmail)
    {
    }

    public function total(): int
    {
        return array_sum(array_column($this->lines, 'amount'));
    }

    public function toPdf(): string
    {
        // layout rules from the design team
        return '...';
    }

    public function save(PDO $db): void
    {
        // SQL from the database team
    }

    public function email(Mailer $mailer): void
    {
        $mailer->send($this->customerEmail, 'Your invoice', $this->toPdf());
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Invoice
{
    /** @param list<InvoiceLine> $lines */
    public function __construct(public readonly InvoiceNumber $number, private array $lines)
    {
    }

    public function totalInPaisa(): int
    {
        return array_sum(array_map(fn (InvoiceLine $line): int => $line->amountInPaisa, $this->lines));
    }
}

final class InvoicePdf
{
    public function render(Invoice $invoice): string { /* ... */ }
}

interface InvoiceRepository
{
    public function save(Invoice $invoice): void;
}

final class InvoiceMailer
{
    public function __construct(private Mailer $mailer, private InvoicePdf $pdf)
    {
    }

    public function send(Invoice $invoice, string $email): void { /* ... */ }
}
```

---

### 21. Open/closed: add behaviour without editing working code

**Rule:** Design modules so that new variants (a new payment method, a new export format) are added by writing a new class, not by adding another `case` to a central `switch`.

**Why:** Every edit to tested, working code is a chance to break it. A growing `switch` or `if`/`elseif` chain on a type code also has to be repeated wherever the type matters.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class PaymentProcessor
{
    public function pay(string $method, int $amountInPaisa): string
    {
        switch ($method) {
            case 'card':
                return $this->chargeCard($amountInPaisa);
            case 'jazzcash':
                return $this->chargeJazzCash($amountInPaisa);
            case 'easypaisa':
                return $this->chargeEasypaisa($amountInPaisa);
            default:
                throw new InvalidArgumentException("Unknown method {$method}.");
        }
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface PaymentGateway
{
    public function supports(string $method): bool;

    public function charge(int $amountInPaisa): PaymentReceipt;
}

final class PaymentProcessor
{
    /** @param iterable<PaymentGateway> $gateways */
    public function __construct(private iterable $gateways)
    {
    }

    public function pay(string $method, int $amountInPaisa): PaymentReceipt
    {
        foreach ($this->gateways as $gateway) {
            if ($gateway->supports($method)) {
                return $gateway->charge($amountInPaisa);
            }
        }

        throw new UnsupportedPaymentMethod($method);
    }
}
```

Adding a new wallet is now one new class registered in the container. `PaymentProcessor` and the existing gateways stay untouched.

---

### 22. Liskov substitution: subtypes must keep the promises of their parent

**Rule:** Any implementation of an interface, or any subclass, must work wherever the parent type is expected: accept at least the same inputs, return the promised type and not throw surprising exceptions.

**Why:** If callers have to check `instanceof` before using an object, polymorphism is broken and the abstraction only adds noise. Violations usually show up as methods that throw "not supported".

❌ **Bad**

```php
<?php

declare(strict_types=1);

interface FileStorage
{
    public function read(string $path): string;

    public function write(string $path, string $contents): void;
}

final class ReadOnlyArchiveStorage implements FileStorage
{
    public function read(string $path): string
    {
        return '...';
    }

    public function write(string $path, string $contents): void
    {
        throw new LogicException('Archive is read-only.');
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface ReadableStorage
{
    public function read(string $path): string;
}

interface WritableStorage extends ReadableStorage
{
    public function write(string $path, string $contents): void;
}

final class ArchiveStorage implements ReadableStorage
{
    public function read(string $path): string
    {
        return '...';
    }
}

final class LocalStorage implements WritableStorage
{
    public function read(string $path): string
    {
        return (string) file_get_contents($path);
    }

    public function write(string $path, string $contents): void
    {
        file_put_contents($path, $contents);
    }
}
```

Code that only reads asks for `ReadableStorage` and works with both; code that writes asks for `WritableStorage` and can never receive the archive.

---

### 23. Interface segregation: small interfaces for specific clients

**Rule:** Do not force a class to implement methods it does not need. Split wide interfaces into small ones defined by what each client actually uses.

**Why:** Fat interfaces lead to empty or throwing implementations, and every change to the interface forces changes in classes that do not care about it. Small interfaces are also easy to fake in tests.

❌ **Bad**

```php
<?php

declare(strict_types=1);

interface Product
{
    public function price(): int;

    public function weightInGrams(): int;

    public function downloadUrl(): string;

    public function licenceKey(): string;
}

final class Ebook implements Product
{
    public function price(): int { return 99_900; }

    public function weightInGrams(): int { return 0; } // meaningless

    public function downloadUrl(): string { return 'https://example.com/ebook.pdf'; }

    public function licenceKey(): string { return 'ABC-123'; }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface Priced
{
    public function priceInPaisa(): int;
}

interface Shippable
{
    public function weightInGrams(): int;
}

interface Downloadable
{
    public function downloadUrl(): string;
}

final class Ebook implements Priced, Downloadable
{
    public function priceInPaisa(): int { return 99_900; }

    public function downloadUrl(): string { return 'https://example.com/ebook.pdf'; }
}

final class PrintedBook implements Priced, Shippable
{
    public function priceInPaisa(): int { return 149_900; }

    public function weightInGrams(): int { return 450; }
}

final class ShippingCalculator
{
    public function chargeFor(Shippable ...$items): int { /* ... */ }
}
```

---

### 24. Dependency inversion: depend on abstractions you own

**Rule:** High-level policy (placing an order) should depend on interfaces that describe what it needs, and low-level details (a specific SMS vendor, MySQL, an HTTP client) should implement them. Inject dependencies through the constructor.

**Why:** When business code creates its own dependencies with `new` or static calls, you cannot test it without the real vendor, and switching vendors means editing business rules.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class OrderConfirmation
{
    public function send(Order $order): void
    {
        $client = new \Vendor\Sms\Client('api-key-123');
        $client->sendMessage($order->customerPhone(), "Order {$order->number()} confirmed.");

        Logger::getInstance()->info('Confirmation sent');
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use Psr\Log\LoggerInterface;

interface TextMessenger
{
    public function send(string $phone, string $message): void;
}

final class OrderConfirmation
{
    public function __construct(
        private TextMessenger $messenger,
        private LoggerInterface $logger,
    ) {
    }

    public function send(Order $order): void
    {
        $this->messenger->send($order->customerPhone(), "Order {$order->number()} confirmed.");
        $this->logger->info('Confirmation sent', ['order' => $order->number()]);
    }
}

// Infrastructure layer: the only place that knows about the vendor.
final class VendorSmsMessenger implements TextMessenger
{
    public function __construct(private \Vendor\Sms\Client $client)
    {
    }

    public function send(string $phone, string $message): void
    {
        $this->client->sendMessage($phone, $message);
    }
}
```

The API key moves to configuration, the vendor class can be swapped without touching `OrderConfirmation`, and tests pass in a simple in-memory `TextMessenger`.
