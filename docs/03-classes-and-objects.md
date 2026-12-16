# Classes and Objects in Clean PHP

A class should be a small, well-named unit that protects its own data and offers behaviour, not a bag of getters and setters. These practices use PHP 8.3 features such as constructor promotion, `readonly` and `final` to make good design the default.

[Back to the full list](../README.md#table-of-contents) | Previous: [Functions](02-functions.md) | Next: [SOLID Principles](04-solid-principles.md)

## Contents

- [14. Keep classes small and cohesive](#14-keep-classes-small-and-cohesive)
- [15. Make classes final by default](#15-make-classes-final-by-default)
- [16. Keep state private and expose behaviour](#16-keep-state-private-and-expose-behaviour)
- [17. Prefer composition over inheritance](#17-prefer-composition-over-inheritance)
- [18. Tell, do not ask](#18-tell-do-not-ask)
- [19. Talk only to your direct collaborators](#19-talk-only-to-your-direct-collaborators)

---

### 14. Keep classes small and cohesive

**Rule:** A class should have a name that fits in a few words without "And", "Manager" or "Helper", and most of its methods should use most of its properties.

**Why:** "God classes" such as `UserManager` or `Utils` collect unrelated code because there is nowhere better to put it. They grow without limit, every change touches them, and every test has to build all of their dependencies.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class UserManager
{
    public function __construct(
        private PDO $db,
        private Mailer $mailer,
        private ImageResizer $images,
        private PdfRenderer $pdf,
    ) {
    }

    public function register(array $data): User { /* ... */ }

    public function sendPasswordReset(User $user): void { /* ... */ }

    public function uploadAvatar(User $user, string $path): void { /* ... */ }

    public function exportUsersToPdf(): string { /* ... */ }

    public function formatPhoneNumber(string $phone): string { /* ... */ }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class RegisterUser
{
    public function __construct(private UserRepository $users, private PasswordHasher $hasher)
    {
    }

    public function handle(Registration $registration): User { /* ... */ }
}

final class PasswordResetMailer
{
    public function __construct(private Mailer $mailer, private ResetTokens $tokens)
    {
    }

    public function send(User $user): void { /* ... */ }
}

final class AvatarUploader
{
    public function __construct(private ImageResizer $images, private Storage $storage)
    {
    }

    public function upload(User $user, string $path): Avatar { /* ... */ }
}
```

`formatPhoneNumber()` belongs in a `PhoneNumber` value object (see [practice 42](07-immutability.md#42-wrap-primitives-in-value-objects)), and the PDF export in its own report class.

---

### 15. Make classes final by default

**Rule:** Declare classes `final` unless they are designed for extension. Remove `final` deliberately, when you have a real use case and have decided which methods are safe to override.

**Why:** Every non-final class is an invitation to extend it, and every subclass depends on implementation details you never meant to publish. `final` keeps you free to refactor; tests can still replace the class through an interface.

❌ **Bad**

```php
<?php

declare(strict_types=1);

class TaxCalculator
{
    protected float $rate = 0.18;

    public function taxFor(int $amountInPaisa): int
    {
        return (int) round($amountInPaisa * $this->rate);
    }
}

// Somewhere else, years later:
class ZeroRatedTaxCalculator extends TaxCalculator
{
    protected float $rate = 0.0;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface TaxCalculator
{
    public function taxFor(int $amountInPaisa): int;
}

final class FlatRateTax implements TaxCalculator
{
    public function __construct(private float $rate)
    {
    }

    public function taxFor(int $amountInPaisa): int
    {
        return (int) round($amountInPaisa * $this->rate);
    }
}

$standard = new FlatRateTax(0.18);
$zeroRated = new FlatRateTax(0.0);
```

The variation that used to need a subclass is now just a constructor argument, and the interface lets tests and new strategies plug in.

---

### 16. Keep state private and expose behaviour

**Rule:** Make properties `private` (or `public readonly` for immutable data) and offer methods that express what the object can do. Avoid a public setter for every property.

**Why:** Public mutable properties and blind setters let any code put the object into an invalid state, such as a paid order with no payment date. When the object guards its own rules, invalid states cannot be created.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Order
{
    public string $status = 'pending';
    public ?DateTimeImmutable $paidAt = null;

    public function setStatus(string $status): void
    {
        $this->status = $status;
    }
}

$order->setStatus('paid'); // paidAt is still null
```

✅ **Good**

```php
<?php

declare(strict_types=1);

enum OrderStatus: string
{
    case Pending = 'pending';
    case Paid = 'paid';
    case Cancelled = 'cancelled';
}

final class Order
{
    private OrderStatus $status = OrderStatus::Pending;
    private ?DateTimeImmutable $paidAt = null;

    public function markAsPaid(DateTimeImmutable $paidAt): void
    {
        if ($this->status !== OrderStatus::Pending) {
            throw new DomainException("Only pending orders can be paid, this one is {$this->status->value}.");
        }

        $this->status = OrderStatus::Paid;
        $this->paidAt = $paidAt;
    }

    public function status(): OrderStatus
    {
        return $this->status;
    }

    public function paidAt(): ?DateTimeImmutable
    {
        return $this->paidAt;
    }
}
```

---

### 17. Prefer composition over inheritance

**Rule:** Reuse behaviour by giving an object a collaborator, not by extending a base class. Use inheritance only for a true "is a" relationship that will hold as the code grows.

**Why:** Inheritance couples the child to every detail of the parent, and it is decided once at compile time. Composition lets you combine behaviours freely, swap them at runtime and test each part alone.

❌ **Bad**

```php
<?php

declare(strict_types=1);

abstract class BaseNotifier
{
    protected function log(string $message): void
    {
        file_put_contents('/var/log/app.log', $message . PHP_EOL, FILE_APPEND);
    }
}

class SmsNotifier extends BaseNotifier
{
    public function notify(string $phone, string $text): void
    {
        $this->log("SMS to {$phone}");
        // send SMS ...
    }
}

class LoggedRetryingSmsNotifier extends SmsNotifier
{
    // and the hierarchy keeps growing
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use Psr\Log\LoggerInterface;

interface Notifier
{
    public function notify(string $recipient, string $text): void;
}

final class SmsNotifier implements Notifier
{
    public function __construct(private SmsGateway $gateway, private LoggerInterface $logger)
    {
    }

    public function notify(string $recipient, string $text): void
    {
        $this->gateway->send($recipient, $text);
        $this->logger->info('SMS sent', ['recipient' => $recipient]);
    }
}

final class RetryingNotifier implements Notifier
{
    public function __construct(private Notifier $inner, private int $attempts = 3)
    {
    }

    public function notify(string $recipient, string $text): void
    {
        for ($attempt = 1; ; $attempt++) {
            try {
                $this->inner->notify($recipient, $text);

                return;
            } catch (NotificationFailed $exception) {
                if ($attempt >= $this->attempts) {
                    throw $exception;
                }
            }
        }
    }
}

$notifier = new RetryingNotifier(new SmsNotifier($gateway, $logger));
```

`RetryingNotifier` is a decorator: it wraps any `Notifier`, so retrying works for SMS, email and WhatsApp without a single subclass.

---

### 18. Tell, do not ask

**Rule:** Instead of pulling data out of an object, making a decision and pushing the result back in, tell the object what you want and let it decide.

**Why:** When the decision lives outside the object, it gets copied to every caller and the copies drift apart. Keeping data and the rules that use it together is the core idea of object-oriented design.

❌ **Bad**

```php
<?php

declare(strict_types=1);

if ($wallet->getBalance() >= $amount) {
    $wallet->setBalance($wallet->getBalance() - $amount);
} else {
    throw new RuntimeException('Insufficient balance.');
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Wallet
{
    public function __construct(private int $balanceInPaisa)
    {
    }

    public function withdraw(int $amountInPaisa): void
    {
        if ($amountInPaisa <= 0) {
            throw new InvalidArgumentException('Amount must be positive.');
        }

        if ($amountInPaisa > $this->balanceInPaisa) {
            throw new InsufficientBalance($this->balanceInPaisa, $amountInPaisa);
        }

        $this->balanceInPaisa -= $amountInPaisa;
    }
}

$wallet->withdraw($amount);
```

---

### 19. Talk only to your direct collaborators

**Rule:** A method should call methods on itself, its parameters, objects it creates and its direct properties, not on objects returned by those objects (the Law of Demeter).

**Why:** A chain like `$order->getCustomer()->getAddress()->getCity()->getName()` ties your code to the internal structure of four classes. Any change along the chain breaks the caller, and tests need deep nested mocks.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class DeliveryQuote
{
    public function chargeFor(Order $order): int
    {
        $city = $order->getCustomer()->getDefaultAddress()->getCity()->getName();

        return in_array($city, ['Karachi', 'Lahore', 'Islamabad'], true) ? 20_000 : 35_000;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Order
{
    public function __construct(private Address $shippingAddress)
    {
    }

    public function shipsToMajorCity(): bool
    {
        return $this->shippingAddress->isInMajorCity();
    }
}

final class DeliveryQuote
{
    public function chargeFor(Order $order): int
    {
        return $order->shipsToMajorCity() ? 20_000 : 35_000;
    }
}
```

Fluent builders and query builders (`$query->where(...)->orderBy(...)`) are not violations: each call returns the same kind of object, not a different object's internals.
