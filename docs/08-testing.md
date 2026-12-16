# Clean Tests with PHPUnit

Tests are code too, and they are read whenever something breaks. Clean tests describe behaviour, fail with a clear message and survive refactoring. The examples use PHPUnit 11 and 12, where PHP attributes such as `#[Test]` and `#[DataProvider]` replace the old doc-comment annotations.

[Back to the full list](../README.md#table-of-contents) | Previous: [Immutability](07-immutability.md) | Next: [Control Flow and Expressions](09-control-flow-and-expressions.md)

## Contents

- [44. Name tests after the behaviour they check](#44-name-tests-after-the-behaviour-they-check)
- [45. Structure every test as arrange, act, assert](#45-structure-every-test-as-arrange-act-assert)
- [46. Check one behaviour per test](#46-check-one-behaviour-per-test)
- [47. Use data providers instead of copy-paste or loops](#47-use-data-providers-instead-of-copy-paste-or-loops)
- [48. Keep logic out of tests](#48-keep-logic-out-of-tests)
- [49. Prefer simple fakes and stubs to deep mocks](#49-prefer-simple-fakes-and-stubs-to-deep-mocks)

---

### 44. Name tests after the behaviour they check

**Rule:** A test name should state the scenario and the expected outcome in plain words, such as `free_delivery_applies_from_five_thousand_rupees`. Mark it with the `#[Test]` attribute or start it with `test`.

**Why:** When a test fails in CI, its name is often the only thing you read. `testCalculate2` tells you nothing; a sentence tells you which rule broke before you open the file. Readable names also turn the test list into a specification.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class DeliveryChargeTest extends TestCase
{
    public function testCharge(): void { /* ... */ }

    public function testCharge2(): void { /* ... */ }

    /**
     * @test
     */
    public function it_works(): void { /* ... */ }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class DeliveryChargeTest extends TestCase
{
    #[Test]
    public function standard_delivery_costs_two_hundred_fifty_rupees(): void { /* ... */ }

    #[Test]
    public function cash_on_delivery_adds_a_handling_fee(): void { /* ... */ }

    #[Test]
    public function delivery_is_free_from_five_thousand_rupees(): void { /* ... */ }
}
```

Doc-comment annotations such as `@test` are deprecated in PHPUnit 11 and no longer supported in PHPUnit 12. Snake case or camel case both work; pick one per project.

---

### 45. Structure every test as arrange, act, assert

**Rule:** Split each test into three visible parts: set up the inputs (arrange), call the code under test once (act), and check the outcome (assert). Separate them with a blank line.

**Why:** When setup, actions and assertions are interleaved, it is unclear what is being tested and what is only preparation. A fixed shape makes every test in the suite quick to scan.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class CartTest extends TestCase
{
    public function testCart(): void
    {
        $cart = new Cart();
        $this->assertSame(0, $cart->count());
        $cart->add(new Product('Kurta', 350_000), 2);
        $this->assertSame(2, $cart->count());
        $cart->add(new Product('Dupatta', 120_000));
        $this->assertSame(820_000, $cart->subtotalInPaisa());
        $this->assertSame(3, $cart->count());
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class CartTest extends TestCase
{
    #[Test]
    public function subtotal_is_the_sum_of_price_times_quantity(): void
    {
        // Arrange
        $cart = new Cart();
        $cart->add(new Product('Kurta', 350_000), 2);
        $cart->add(new Product('Dupatta', 120_000));

        // Act
        $subtotal = $cart->subtotalInPaisa();

        // Assert
        $this->assertSame(820_000, $subtotal);
    }
}
```

The comments are optional once the team knows the pattern; the blank lines are what matter.

---

### 46. Check one behaviour per test

**Rule:** Each test should verify one behaviour. Several assertions are fine if they describe the same outcome, but a second scenario belongs in a second test.

**Why:** When a test that checks five things fails on the first assertion, you do not learn whether the other four still work. Small tests point straight at the broken rule and can be named precisely.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class OrderTest extends TestCase
{
    public function testOrder(): void
    {
        $order = Order::place(new CustomerId(7), [new OrderLine('SKU-1', 2, 50_000)]);
        $this->assertSame(OrderStatus::Pending, $order->status());

        $order->markAsPaid(new DateTimeImmutable('2026-12-16 10:00'));
        $this->assertSame(OrderStatus::Paid, $order->status());

        $this->expectException(DomainException::class);
        $order->markAsPaid(new DateTimeImmutable('2026-12-16 11:00'));
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class OrderTest extends TestCase
{
    #[Test]
    public function a_new_order_is_pending(): void
    {
        $order = $this->placeOrder();

        $this->assertSame(OrderStatus::Pending, $order->status());
    }

    #[Test]
    public function paying_an_order_records_the_payment_time(): void
    {
        $order = $this->placeOrder();
        $paidAt = new DateTimeImmutable('2026-12-16 10:00');

        $order->markAsPaid($paidAt);

        $this->assertSame(OrderStatus::Paid, $order->status());
        $this->assertEquals($paidAt, $order->paidAt());
    }

    #[Test]
    public function an_order_cannot_be_paid_twice(): void
    {
        $order = $this->placeOrder();
        $order->markAsPaid(new DateTimeImmutable('2026-12-16 10:00'));

        $this->expectException(DomainException::class);

        $order->markAsPaid(new DateTimeImmutable('2026-12-16 11:00'));
    }

    private function placeOrder(): Order
    {
        return Order::place(new CustomerId(7), [new OrderLine('SKU-1', 2, 50_000)]);
    }
}
```

A small private factory method (or a test data builder) keeps the arrange step short without hiding what matters.

---

### 47. Use data providers instead of copy-paste or loops

**Rule:** When the same behaviour should hold for many inputs, write one test method and feed it cases with `#[DataProvider]` (a public static method) or `#[TestWith]`. Give each case a descriptive key.

**Why:** Copy-pasted tests drift apart, and a loop inside one test stops at the first failing case without saying which one it was. A data provider runs each case as its own test and reports its name when it fails.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class PakistaniMobileNumberTest extends TestCase
{
    public function testValidNumbers(): void
    {
        foreach (['03001234567', '+92 300 1234567', '0092-300-1234567'] as $input) {
            $this->assertSame('923001234567', (new PakistaniMobileNumber($input))->international);
        }
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

final class PakistaniMobileNumberTest extends TestCase
{
    /** @return iterable<string, array{string}> */
    public static function validInputs(): iterable
    {
        yield 'local format' => ['03001234567'];
        yield 'international with plus' => ['+92 300 1234567'];
        yield 'international with 0092' => ['0092-300-1234567'];
    }

    #[Test]
    #[DataProvider('validInputs')]
    public function it_normalises_valid_numbers(string $input): void
    {
        $number = new PakistaniMobileNumber($input);

        $this->assertSame('923001234567', $number->international);
    }

    #[Test]
    #[TestWith(['0300123'])]
    #[TestWith(['02134567890'])]
    #[TestWith(['not a number'])]
    public function it_rejects_invalid_numbers(string $input): void
    {
        $this->expectException(InvalidArgumentException::class);

        new PakistaniMobileNumber($input);
    }
}
```

---

### 48. Keep logic out of tests

**Rule:** Tests should not contain `if`, loops or calculations that mirror the production code. Write expected values as literals.

**Why:** If the test computes the expected value the same way the code does, it repeats the same bug and passes. A test with branches can also take a path that asserts nothing. Literal expectations are obvious and independent.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class SalesTaxTest extends TestCase
{
    public function testTax(): void
    {
        $amount = 100_000;
        $rate = SalesTax::RATE;

        $expected = (int) round($amount * $rate);
        if ($amount > SalesTax::EXEMPT_UP_TO) {
            $this->assertSame($expected, SalesTax::on($amount));
        }
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class SalesTaxTest extends TestCase
{
    #[Test]
    public function eighteen_percent_tax_is_added_to_one_thousand_rupees(): void
    {
        $this->assertSame(18_000, SalesTax::on(100_000));
    }

    #[Test]
    public function small_amounts_are_exempt(): void
    {
        $this->assertSame(0, SalesTax::on(5_000));
    }
}
```

---

### 49. Prefer simple fakes and stubs to deep mocks

**Rule:** Replace slow or external collaborators (mailers, payment gateways, clocks) with stubs (`createStub()`) or small in-memory fakes you write once. Use mocks with expectations only when the interaction itself is the behaviour. Do not mock value objects or the class under test.

**Why:** Tests full of `expects($this->once())->method(...)->with(...)` describe how the code works today, not what it achieves, and break on every refactor. Fakes keep tests about outcomes and are reusable across the suite.

❌ **Bad**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class PlaceOrderTest extends TestCase
{
    public function testPlaceOrder(): void
    {
        $repository = $this->createMock(OrderRepository::class);
        $repository->expects($this->once())->method('nextId')->willReturn(1001);
        $repository->expects($this->once())->method('save');

        $money = $this->createMock(Money::class);
        $money->method('amountInPaisa')->willReturn(250_000);

        $mailer = $this->createMock(OrderMailer::class);
        $mailer->expects($this->once())->method('sendConfirmation');

        (new PlaceOrder($repository, $mailer))->handle($this->cart($money));
    }
}
```

✅ **Good**

```php
<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class InMemoryOrderRepository implements OrderRepository
{
    /** @var array<int, Order> */
    private array $orders = [];

    public function nextId(): int
    {
        return count($this->orders) + 1001;
    }

    public function save(Order $order): void
    {
        $this->orders[$order->id] = $order;
    }

    public function find(int $id): ?Order
    {
        return $this->orders[$id] ?? null;
    }
}

final class PlaceOrderTest extends TestCase
{
    #[Test]
    public function a_placed_order_is_saved_as_pending(): void
    {
        $orders = new InMemoryOrderRepository();
        $placeOrder = new PlaceOrder($orders, $this->createStub(OrderMailer::class));

        $order = $placeOrder->handle($this->cartWorth(new Money(250_000)));

        $this->assertSame(OrderStatus::Pending, $orders->find($order->id)?->status());
    }
}
```

The value object `Money` is used for real, the repository is a fake that behaves like the real one, and the mailer is a stub because this test is not about email. A separate test can check that a confirmation is sent.
