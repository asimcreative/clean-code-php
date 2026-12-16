# Types in Modern PHP 8.3

PHP's type system has grown from optional hints into a real safety net: scalar and return types, union and intersection types, enums, `never`, DNF types and, in PHP 8.3, typed class constants. Types are documentation the engine checks for you.

[Back to the full list](../README.md#table-of-contents) | Previous: [Error Handling](05-error-handling.md) | Next: [Immutability](07-immutability.md)

## Contents

- [31. Declare strict types in every file](#31-declare-strict-types-in-every-file)
- [32. Type every parameter, property and return value](#32-type-every-parameter-property-and-return-value)
- [33. Use union, intersection and DNF types precisely](#33-use-union-intersection-and-dnf-types-precisely)
- [34. Return an empty collection or a null object instead of null](#34-return-an-empty-collection-or-a-null-object-instead-of-null)
- [35. Model closed sets of values with enums](#35-model-closed-sets-of-values-with-enums)
- [36. Give class constants a type](#36-give-class-constants-a-type)
- [37. Describe array shapes and generics in PHPDoc](#37-describe-array-shapes-and-generics-in-phpdoc)

---

### 31. Declare strict types in every file

**Rule:** Start every PHP file with `declare(strict_types=1);` right after the opening tag.

**Why:** Without it, PHP converts scalars for you: `"42"` passed to an `int` parameter becomes `42`, `true` becomes `1`, and `"2.9"` becomes `2` with only a deprecation notice. Strict mode turns those conversions into a `TypeError` at the call site, where the bug is.

❌ **Bad**

```php
<?php

function addToCart(int $productId, int $quantity): void
{
    // ...
}

addToCart('42', '2.9'); // quantity becomes 2, with only a deprecation notice
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function addToCart(int $productId, int $quantity): void
{
    // ...
}

addToCart((int) $request['product_id'], (int) $request['quantity']); // convert once, at the boundary
```

The declaration affects calls made from the file that declares it. Add it to every file (PHP CS Fixer and PHP_CodeSniffer can enforce this) and convert raw input explicitly where it enters the system.

---

### 32. Type every parameter, property and return value

**Rule:** Declare types for all parameters, properties and return values, including `void`, `never`, `static` and `self`. Reach for `mixed` only when a value really can be anything.

**Why:** Native types are checked at runtime and understood by every IDE and static analyser. Untyped code pushes type checks into the reader's head and into ad hoc `is_array()` calls.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Cart
{
    private $items = [];

    public function add($product, $quantity = 1)
    {
        $this->items[] = ['product' => $product, 'quantity' => $quantity];

        return $this;
    }

    public function count()
    {
        return count($this->items);
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class Cart
{
    /** @var list<CartLine> */
    private array $lines = [];

    public function add(Product $product, int $quantity = 1): static
    {
        $this->lines[] = new CartLine($product, $quantity);

        return $this;
    }

    public function count(): int
    {
        return count($this->lines);
    }
}
```

---

### 33. Use union, intersection and DNF types precisely

**Rule:** Use a union type (`int|string`) when a value can be one of several types, an intersection type (`Countable&Traversable`) when it must satisfy several interfaces, and a DNF type (`(Countable&Traversable)|null`, PHP 8.2+) to combine both. Keep unions short.

**Why:** A precise type replaces a `mixed` plus a comment and a manual check. But a long union such as `int|string|array|bool|null` is a sign that the function does too much; split it instead.

❌ **Bad**

```php
<?php

declare(strict_types=1);

/**
 * @param mixed $items an array, or something countable and iterable, or null
 */
function summarize($items): string
{
    if ($items === null) {
        return 'No items';
    }
    if (!is_array($items) && !($items instanceof Countable && $items instanceof Traversable)) {
        throw new TypeError('Unsupported items.');
    }

    return count($items) . ' items';
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

function summarize(array|(Countable&Traversable)|null $items): string
{
    if ($items === null) {
        return 'No items';
    }

    return count($items) . ' items';
}

function orderReference(int|string $id): string
{
    return 'ORD-' . str_pad((string) $id, 6, '0', STR_PAD_LEFT);
}
```

---

### 34. Return an empty collection or a null object instead of null

**Rule:** Functions that return many things should return an empty array or collection when there is nothing, never `null`. For a single optional collaborator, consider a null object that does nothing safely.

**Why:** Every nullable return forces every caller to add a null check, and the one caller who forgets gets a `TypeError` in production. An empty list can be looped over, and a null object can be called.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class OrderRepository
{
    /** @return list<Order>|null */
    public function forCustomer(int $customerId): ?array
    {
        $rows = $this->query($customerId);

        return $rows === [] ? null : array_map(Order::fromRow(...), $rows);
    }
}

final class Checkout
{
    public function __construct(private ?DiscountPolicy $discounts = null)
    {
    }

    public function total(Cart $cart): int
    {
        $discount = $this->discounts !== null ? $this->discounts->for($cart) : 0;

        return $cart->subtotal() - $discount;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

final class OrderRepository
{
    /** @return list<Order> */
    public function forCustomer(int $customerId): array
    {
        return array_map(Order::fromRow(...), $this->query($customerId));
    }
}

interface DiscountPolicy
{
    public function for(Cart $cart): int;
}

final class NoDiscount implements DiscountPolicy
{
    public function for(Cart $cart): int
    {
        return 0;
    }
}

final class Checkout
{
    public function __construct(private DiscountPolicy $discounts = new NoDiscount())
    {
    }

    public function total(Cart $cart): int
    {
        return $cart->subtotal() - $this->discounts->for($cart);
    }
}
```

`new` in initializers (PHP 8.1) lets the null object be the default parameter value. Nullable types are still right when "missing" is a real answer, such as `findById(): ?User`.

---

### 35. Model closed sets of values with enums

**Rule:** When a value can only be one of a fixed list (statuses, roles, payment methods, provinces), use a backed enum and put the related behaviour on the enum.

**Why:** String constants can be misspelt, compared case-insensitively by accident or extended with an invalid value. An enum type makes impossible values impossible, and `match` on an enum is checked for completeness by static analysers.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Order
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_SHIPPED = 'shipped';
    public const STATUS_DELIVERED = 'delivered';

    public function __construct(public string $status)
    {
    }
}

function statusLabel(string $status): string
{
    if ($status === 'pending') {
        return 'Pending';
    } elseif ($status === 'shipped') {
        return 'On the way';
    }

    return 'Delivered';
}

$order = new Order('shiped'); // typo accepted
```

✅ **Good**

```php
<?php

declare(strict_types=1);

enum OrderStatus: string
{
    case Pending = 'pending';
    case Shipped = 'shipped';
    case Delivered = 'delivered';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pending',
            self::Shipped => 'On the way',
            self::Delivered => 'Delivered',
        };
    }

    public function canBeCancelled(): bool
    {
        return $this === self::Pending;
    }
}

final class Order
{
    public function __construct(public OrderStatus $status)
    {
    }
}

$order = new Order(OrderStatus::from($row['status'])); // throws ValueError on unknown values
```

Use `tryFrom()` when an unknown value is expected and should become `null`, and `from()` when it is a bug.

---

### 36. Give class constants a type

**Rule:** Declare a type on class, interface, trait and enum constants (PHP 8.3+), and mark constants `final` when subclasses must not override them.

**Why:** Before PHP 8.3, a child class or an implementation could redefine a constant with a value of a completely different type. Typed constants make that a compile-time error and document the value's type where it is declared.

❌ **Bad**

```php
<?php

declare(strict_types=1);

interface PaymentLimits
{
    const MAX_COD_AMOUNT = 5000000;
}

class SmallShopLimits implements PaymentLimits
{
    const MAX_COD_AMOUNT = 'fifty thousand'; // allowed, and wrong
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

interface PaymentLimits
{
    public const int MAX_COD_AMOUNT_IN_PAISA = 5_000_000;
}

class SmallShopLimits implements PaymentLimits
{
    public const int MAX_COD_AMOUNT_IN_PAISA = 2_000_000; // must stay an int

    final public const string CURRENCY = 'PKR';
}
```

PHP 8.3 also lets you fetch constants dynamically with `SmallShopLimits::{$name}`, which is cleaner than `constant(SmallShopLimits::class . '::' . $name)`.

---

### 37. Describe array shapes and generics in PHPDoc

**Rule:** When a native type is not precise enough (`array`, `iterable`, `Closure`), add a PHPDoc type for static analysers: `list<Order>`, `array<string, int>`, `array{id: int, name: string}`, `Closure(Order): bool`. Use `@template` for generic containers.

**Why:** `array` can mean a list, a map or a record. PHPStan and Psalm read PHPDoc types and catch wrong keys and element types before the code runs. When an array shape grows past a few keys, replace it with a class.

❌ **Bad**

```php
<?php

declare(strict_types=1);

final class Collection
{
    public function __construct(private array $items)
    {
    }

    public function filter(callable $callback): self
    {
        return new self(array_values(array_filter($this->items, $callback)));
    }

    public function first(): mixed
    {
        return $this->items[0] ?? null;
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

/**
 * @template T
 */
final class Collection
{
    /**
     * @param list<T> $items
     */
    public function __construct(private array $items)
    {
    }

    /**
     * @param Closure(T): bool $callback
     * @return self<T>
     */
    public function filter(Closure $callback): self
    {
        return new self(array_values(array_filter($this->items, $callback)));
    }

    /**
     * @return T|null
     */
    public function first(): mixed
    {
        return $this->items[0] ?? null;
    }
}

/** @var Collection<Order> $orders */
$unpaid = $orders->filter(fn (Order $order): bool => !$order->isPaid())->first();
```
