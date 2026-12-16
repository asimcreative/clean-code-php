# Control Flow and Expressions in Clean PHP

Most bugs hide in conditions: a nested `if` that misses a case, a `switch` without `break`, a loose `==` comparison that is true when it should not be. Modern PHP gives you `match`, the null-safe operator and strict comparisons to keep branching flat and explicit.

[Back to the full list](../README.md#table-of-contents) | Previous: [Testing](08-testing.md) | Next: [Comments and Formatting](10-comments-and-formatting.md)

## Contents

- [50. Return early instead of nesting](#50-return-early-instead-of-nesting)
- [51. Use match instead of switch to map values](#51-use-match-instead-of-switch-to-map-values)
- [52. Use the null-safe and null coalescing operators](#52-use-the-null-safe-and-null-coalescing-operators)
- [53. Avoid negative and double negative conditions](#53-avoid-negative-and-double-negative-conditions)
- [54. Name complex conditions](#54-name-complex-conditions)
- [55. Always compare strictly](#55-always-compare-strictly)

---

### 50. Return early instead of nesting

**Rule:** Handle invalid and special cases first and return (or throw, or `continue`) immediately. Keep the main path at the lowest indentation level and avoid `else` after a `return`.

**Why:** Deep nesting forces the reader to keep every enclosing condition in mind, and the `else` branch of an outer `if` ends up far from the condition it belongs to. Guard clauses read like a checklist.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function shippingLabel(?Order $order): string
{
    if ($order !== null) {
        if ($order->isPaid() || $order->isCashOnDelivery()) {
            if ($order->hasAddress()) {
                return $order->address()->toLabel();
            } else {
                throw new DomainException('Order has no address.');
            }
        } else {
            throw new DomainException('Order is not ready to ship.');
        }
    } else {
        throw new InvalidArgumentException('Order is missing.');
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function shippingLabel(Order $order): string
{
    if (!$order->isPaid() && !$order->isCashOnDelivery()) {
        throw new DomainException('Order is not ready to ship.');
    }

    if (!$order->hasAddress()) {
        throw new DomainException('Order has no address.');
    }

    return $order->address()->toLabel();
}
```

The `null` check disappeared entirely: a non-nullable parameter type moves it to the caller, where the missing order can actually be handled.

---

### 51. Use match instead of switch to map values

**Rule:** When each branch only computes a value, use a `match` expression (PHP 8.0+) instead of `switch`.

**Why:** `match` compares strictly, has no fall-through, returns a value and throws `UnhandledMatchError` when nothing matches. `switch` compares loosely, needs a `break` in every case and silently does nothing for an unknown value.

❌ **Bad**

```php
<?php

declare(strict_types=1);

function provinceCode(string $province): string
{
    switch ($province) {
        case 'Punjab':
            $code = 'PB';
            break;
        case 'Sindh':
            $code = 'SD';
        case 'Khyber Pakhtunkhwa':
            $code = 'KP';
            break;
        case 'Balochistan':
            $code = 'BA';
            break;
    }

    return $code; // undefined for unknown input, and Sindh falls through to KP
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function provinceCode(string $province): string
{
    return match ($province) {
        'Punjab' => 'PB',
        'Sindh' => 'SD',
        'Khyber Pakhtunkhwa' => 'KP',
        'Balochistan' => 'BA',
        'Gilgit-Baltistan' => 'GB',
        'Azad Kashmir' => 'AJK',
        'Islamabad Capital Territory' => 'ICT',
        default => throw new InvalidArgumentException("Unknown province: {$province}"),
    };
}
```

For conditions rather than values, `match (true)` works: `match (true) { $total >= 500_000 => 0, $isCod => 30_000, default => 25_000 }`. Keep `switch` or `if` for branches that run several statements.

---

### 52. Use the null-safe and null coalescing operators

**Rule:** Use `?->` (PHP 8.0+) to call a method on something that may be `null`, `??` to provide a default for a missing or `null` value, and `??=` to assign a default once.

**Why:** Chains of `!== null` checks and `isset()` ternaries hide a one-line idea behind five lines of noise. The operators say exactly what happens with `null`, in place.

❌ **Bad**

```php
<?php

declare(strict_types=1);

$city = null;
if ($order !== null) {
    $customer = $order->customer();
    if ($customer !== null) {
        $address = $customer->defaultAddress();
        if ($address !== null) {
            $city = $address->city;
        }
    }
}
$city = $city !== null ? $city : 'Karachi';

$perPage = isset($query['per_page']) ? (int) $query['per_page'] : 20;

if (!isset($this->cache[$key])) {
    $this->cache[$key] = $this->load($key);
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

$city = $order?->customer()?->defaultAddress()?->city ?? 'Karachi';

$perPage = (int) ($query['per_page'] ?? 20);

$this->cache[$key] ??= $this->load($key);
```

Use these operators where `null` is a legitimate state. If a value should never be `null`, make the type non-nullable instead (see [practice 34](06-types.md#34-return-an-empty-collection-or-a-null-object-instead-of-null)).

---

### 53. Avoid negative and double negative conditions

**Rule:** Name booleans and methods positively (`isActive()`, not `isNotInactive()`), and prefer `if ($x)` over `if (!$x) ... else ...` when both branches exist.

**Why:** Every `!` is a small mental step, and two of them in one condition (`!$user->isNotVerified()`) are a reliable source of inverted logic. Positive conditions read faster and are harder to get wrong.

❌ **Bad**

```php
<?php

declare(strict_types=1);

if (!$coupon->isNotExpired()) {
    $error = 'Coupon has expired.';
}

if (!$order->isUnpaid()) {
    ship($order);
} else {
    sendPaymentReminder($order);
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

if ($coupon->isExpired()) {
    $error = 'Coupon has expired.';
}

if ($order->isPaid()) {
    ship($order);
} else {
    sendPaymentReminder($order);
}
```

A single `!` in a guard clause (`if (!$order->isPaid()) { return; }`) is fine; the rule is about stacking negations.

---

### 54. Name complex conditions

**Rule:** When a condition combines several checks, move it into a well-named method or a local variable that says what it means.

**Why:** `if ($u->role === 'admin' || ($u->id === $post->authorId && $post->createdAt > $limit))` makes the reader reverse-engineer the rule. `if ($user->canEdit($post))` states it, and the rule can now be tested and reused.

❌ **Bad**

```php
<?php

declare(strict_types=1);

if (
    $cart->subtotalInPaisa() >= 500_000
    && $address->city !== 'Gwadar'
    && !in_array($address->postalCode, $remotePostalCodes, true)
    && $paymentMethod !== 'cod'
) {
    $deliveryCharge = 0;
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final readonly class FreeDeliveryPolicy
{
    private const int MINIMUM_SUBTOTAL_IN_PAISA = 500_000;

    /** @param list<string> $remotePostalCodes */
    public function __construct(private array $remotePostalCodes)
    {
    }

    public function appliesTo(Cart $cart, Address $address, PaymentMethod $method): bool
    {
        return $this->meetsMinimum($cart)
            && $this->isDeliverableArea($address)
            && $method !== PaymentMethod::CashOnDelivery;
    }

    private function meetsMinimum(Cart $cart): bool
    {
        return $cart->subtotalInPaisa() >= self::MINIMUM_SUBTOTAL_IN_PAISA;
    }

    private function isDeliverableArea(Address $address): bool
    {
        return !in_array($address->postalCode, $this->remotePostalCodes, true);
    }
}

if ($freeDelivery->appliesTo($cart, $address, $paymentMethod)) {
    $deliveryCharge = 0;
}
```

For a condition used only once, an explaining variable is enough: `$isEligibleForFreeDelivery = ...; if ($isEligibleForFreeDelivery) { ... }`.

---

### 55. Always compare strictly

**Rule:** Use `===` and `!==`, pass `true` as the third argument to `in_array()` and `array_search()`, and avoid `empty()` on values that can legitimately be `"0"` or `0`.

**Why:** Loose comparison converts types before comparing. PHP 8 fixed the worst cases (`0 == "abc"` is now `false`), but `"1" == "01"`, `"10" == "1e1"` and `null == false` are still `true`, and `empty("0")` is `true`. Strict comparisons make every check mean exactly what it says.

❌ **Bad**

```php
<?php

declare(strict_types=1);

if ($request['quantity'] == 0) {
    // true for 0, "0", "0.0" and "00"
}

if (in_array($status, ['1', '2'])) {
    // true for 1, "01" and " 1"
}

if (empty($couponCode)) {
    // a coupon literally called "0" is ignored
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

$quantity = filter_var($request['quantity'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($quantity === false) {
    throw new InvalidArgumentException('Quantity must be a whole number of at least 1.');
}

if (in_array($status, [OrderStatus::Pending, OrderStatus::Paid], true)) {
    // ...
}

if ($couponCode === null || $couponCode === '') {
    // ...
}
```
