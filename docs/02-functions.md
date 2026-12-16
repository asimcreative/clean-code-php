# Clean Functions in PHP

Functions are the smallest unit of behaviour you can name, test and reuse. Small functions that do one thing, with few and well-typed parameters, are the backbone of readable PHP.

[Back to the full list](../README.md#table-of-contents) | Previous: [Naming](01-naming.md) | Next: [Classes and Objects](03-classes-and-objects.md)

## Contents

- [7. Make functions small and do one thing](#7-make-functions-small-and-do-one-thing)
- [8. Keep one level of abstraction per function](#8-keep-one-level-of-abstraction-per-function)
- [9. Limit the number of parameters](#9-limit-the-number-of-parameters)
- [10. Do not use boolean flag parameters](#10-do-not-use-boolean-flag-parameters)
- [11. Avoid hidden side effects](#11-avoid-hidden-side-effects)
- [12. Separate commands from queries](#12-separate-commands-from-queries)
- [13. Use named arguments for unclear call sites](#13-use-named-arguments-for-unclear-call-sites)

---

### 7. Make functions small and do one thing

**Rule:** A function should do one thing, do it well and do only that. If you can extract a meaningful, named function from it, it was doing more than one thing.

**Why:** Long functions mix validation, calculation, persistence and notification. Each concern becomes impossible to test or reuse on its own, and a change to one of them risks breaking the others.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function placeOrder(array $cart, array $customer, PDO $db, Mailer $mailer): int
{
    if (empty($cart['items'])) {
        throw new InvalidArgumentException('Cart is empty.');
    }
    if (!filter_var($customer['email'], FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Invalid email.');
    }

    $total = 0;
    foreach ($cart['items'] as $item) {
        $total += $item['price'] * $item['quantity'];
    }
    if ($total < 500000) {
        $total += 25000;
    }

    $statement = $db->prepare('INSERT INTO orders (customer_email, total) VALUES (?, ?)');
    $statement->execute([$customer['email'], $total]);
    $orderId = (int) $db->lastInsertId();

    $mailer->send($customer['email'], 'Order received', "Your order #{$orderId} is confirmed.");

    return $orderId;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class PlaceOrder
{
    public function __construct(
        private OrderRepository $orders,
        private OrderPricing $pricing,
        private OrderMailer $mailer,
    ) {
    }

    public function handle(Cart $cart, Customer $customer): Order
    {
        $cart->assertNotEmpty();

        $order = Order::place($customer, $cart->lines(), $this->pricing->totalFor($cart));
        $this->orders->save($order);
        $this->mailer->sendConfirmation($order);

        return $order;
    }
}
```

Each collaborator now has one job and its own tests: `OrderPricing` knows the delivery rules, `OrderRepository` knows SQL, `OrderMailer` knows the email template. `Customer` validates its email when it is created, so `handle()` never sees an invalid one.

---

### 8. Keep one level of abstraction per function

**Rule:** The statements inside a function should all be at the same level of detail. Do not mix high-level steps ("charge the customer") with low-level details (string padding, array indexes).

**Why:** Mixed levels force the reader to switch between "what happens" and "how it happens" on every line. Reading a function that only calls well-named steps is like reading a table of contents.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function invoiceText(Invoice $invoice): string
{
    $text = 'INVOICE ' . str_pad((string) $invoice->number, 6, '0', STR_PAD_LEFT) . "\n";
    $text .= $invoice->customerName . "\n";

    foreach ($invoice->lines as $line) {
        $text .= sprintf("%-30s %10s\n", mb_substr($line->description, 0, 30), number_format($line->totalInPaisa / 100, 2));
    }

    $text .= 'TOTAL: Rs ' . number_format($invoice->totalInPaisa / 100, 2);

    return $text;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class InvoiceTextRenderer
{
    public function render(Invoice $invoice): string
    {
        return implode("\n", [
            $this->header($invoice),
            ...array_map($this->line(...), $invoice->lines),
            $this->footer($invoice),
        ]);
    }

    private function header(Invoice $invoice): string
    {
        return 'INVOICE ' . str_pad((string) $invoice->number, 6, '0', STR_PAD_LEFT) . "\n" . $invoice->customerName;
    }

    private function line(InvoiceLine $line): string
    {
        return sprintf('%-30s %10s', mb_substr($line->description, 0, 30), $this->rupees($line->totalInPaisa));
    }

    private function footer(Invoice $invoice): string
    {
        return 'TOTAL: Rs ' . $this->rupees($invoice->totalInPaisa);
    }

    private function rupees(int $paisa): string
    {
        return number_format($paisa / 100, 2);
    }
}
```

`$this->line(...)` is first-class callable syntax (PHP 8.1): it turns a method into a `Closure` without a string name that static analysis cannot follow.

---

### 9. Limit the number of parameters

**Rule:** Aim for zero to two parameters, accept three when they are obvious, and group anything beyond that into a parameter object.

**Why:** Long parameter lists are hard to call correctly: two adjacent `string` parameters are easy to swap and the type checker cannot help. They also signal that the function does too much or that a concept has no name yet.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function createShipment(
    string $name,
    string $phone,
    string $street,
    string $city,
    string $postalCode,
    int $weightInGrams,
    bool $isFragile,
    bool $isCashOnDelivery,
    int $codAmountInPaisa,
): Shipment {
    // ...
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class Recipient
{
    public function __construct(
        public string $name,
        public string $phone,
        public Address $address,
    ) {
    }
}

final readonly class Parcel
{
    public function __construct(
        public int $weightInGrams,
        public bool $isFragile = false,
    ) {
    }
}

function createShipment(Recipient $recipient, Parcel $parcel, ?CashOnDelivery $cashOnDelivery = null): Shipment
{
    // ...
}
```

The new types are reusable: `Recipient` and `Address` will show up in invoices and returns too. `CashOnDelivery` being `null` replaces two parameters that only made sense together.

---

### 10. Do not use boolean flag parameters

**Rule:** Do not pass `true` or `false` to switch a function between two behaviours. Write two functions with clear names instead.

**Why:** `export($orders, true)` says nothing at the call site. A flag is an admission that the function does two things, and every new flag doubles the number of paths to test.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class OrderExporter
{
    public function export(array $orders, bool $asCsv, bool $includeCancelled = false): string
    {
        if (!$includeCancelled) {
            $orders = array_filter($orders, fn (Order $order) => !$order->isCancelled());
        }

        return $asCsv ? $this->toCsv($orders) : $this->toJson($orders);
    }
}

$exporter->export($orders, true, true);
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class OrderExporter
{
    /** @param list<Order> $orders */
    public function toCsv(array $orders): string
    {
        // ...
    }

    /** @param list<Order> $orders */
    public function toJson(array $orders): string
    {
        // ...
    }
}

$exporter->toCsv($orders->withoutCancelled());
```

Filtering moved to the collection where it belongs, and each export format can now change without touching the other.

---

### 11. Avoid hidden side effects

**Rule:** A function should do what its name promises and nothing else. Do not change global state, input arguments or unrelated objects behind the caller's back.

**Why:** A function called `checkPassword()` that also starts a session will one day start a session where nobody expected it. Hidden side effects create order-dependent bugs that only show up in production.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function checkPassword(User $user, string $password): bool
{
    if (password_verify($password, $user->passwordHash)) {
        $_SESSION['user_id'] = $user->id;
        $user->lastLoginAt = new DateTimeImmutable();

        return true;
    }

    return false;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function passwordMatches(User $user, string $password): bool
{
    return password_verify($password, $user->passwordHash);
}

final class Login
{
    public function __construct(
        private Session $session,
        private UserRepository $users,
        private Clock $clock,
    ) {
    }

    public function attempt(User $user, string $password): bool
    {
        if (!passwordMatches($user, $password)) {
            return false;
        }

        $this->session->regenerate();
        $this->session->set('user_id', $user->id);
        $this->users->recordLogin($user, $this->clock->now());

        return true;
    }
}
```

The side effects did not disappear; they moved to a class whose name (`Login::attempt`) says that state will change.

---

### 12. Separate commands from queries

**Rule:** A method should either change state (a command, returns `void`) or answer a question (a query, returns a value without side effects), not both.

**Why:** When a getter also modifies state, calling it twice gives different results and calling it "just to look" in a debugger or a log changes the program. Command-query separation makes code safe to read.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Stock
{
    private int $available = 10;

    public function reserve(int $quantity): bool
    {
        if ($quantity > $this->available) {
            return false;
        }

        $this->available -= $quantity;

        return true;
    }
}

if ($stock->reserve(2)) {
    // Was it reserved, or just checked?
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Stock
{
    private int $available = 10;

    public function canReserve(int $quantity): bool
    {
        return $quantity <= $this->available;
    }

    public function reserve(int $quantity): void
    {
        if (!$this->canReserve($quantity)) {
            throw new OutOfStock($quantity, $this->available);
        }

        $this->available -= $quantity;
    }
}
```

Methods like `array_pop()` or a repository's `nextId()` are reasonable exceptions; the rule is a default, not a law. Under concurrency, use a database lock or an atomic update rather than check-then-act.

---

### 13. Use named arguments for unclear call sites

**Rule:** When a call passes literals whose meaning is not obvious, especially booleans, `null` or several values of the same type, use named arguments (PHP 8.0+).

**Why:** `new Money(150000, 'PKR', 2, true)` needs a trip to the class definition. Named arguments make the call self-documenting and let you skip optional parameters without repeating their defaults.

❌ **Bad**

```php
<?php

declare(strict_types=1);

$json = json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE, 512);

$cookie = setcookie('cart_id', $cartId, time() + 3600, '/', '', true, true);

$amount = number_format($totalInPaisa / 100, 2, '.', ',');
```

✅ **Good**

```php
<?php

declare(strict_types=1);

$json = json_encode($payload, flags: JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);

$cookie = setcookie('cart_id', $cartId, [
    'expires' => time() + 3600,
    'path' => '/',
    'secure' => true,
    'httponly' => true,
    'samesite' => 'Lax',
]);

$amount = number_format($totalInPaisa / 100, decimals: 2);
```

Parameter names become part of your public API once callers use them, so rename parameters in libraries with the same care as method names.
