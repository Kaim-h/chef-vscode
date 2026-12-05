# SPDX-License-Identifier: GPL-3.0-only
"""A small, in-memory kitchen inventory and reservation report."""

from collections import Counter
from dataclasses import dataclass, replace
from decimal import Decimal
from enum import Enum
from typing import Iterable


class Unit(Enum):
    GRAMS = "g"
    MILLILITRES = "ml"
    PIECES = "pcs"


class StockError(ValueError):
    """A reservation cannot be fulfilled."""


@dataclass(frozen=True)
class Ingredient:
    name: str
    unit: Unit
    quantity: int
    minimum: int
    unit_cost: Decimal

    def __post_init__(self) -> None:
        if not self.name.strip():
            raise ValueError("An ingredient needs a name")
        if min(self.quantity, self.minimum) < 0 or self.unit_cost < 0:
            raise ValueError("Stock and cost must be nonnegative")

    @property
    def shortage(self) -> int:
        return max(0, self.minimum - self.quantity)


@dataclass(frozen=True)
class Requirement:
    name: str
    quantity: int

    def __post_init__(self) -> None:
        if self.quantity <= 0:
            raise ValueError("A requirement must be positive")


class Stockroom:
    def __init__(self, ingredients: Iterable[Ingredient]) -> None:
        self._stock: dict[str, Ingredient] = {}
        for item in ingredients:
            if item.name in self._stock:
                raise StockError(f"Duplicate ingredient: {item.name}")
            self._stock[item.name] = item

    def find(self, name: str) -> Ingredient | None:
        return self._stock.get(name)

    def reserve(self, requirements: Iterable[Requirement]) -> Decimal:
        totals: Counter[str] = Counter()
        for requirement in requirements:
            totals[requirement.name] += requirement.quantity

        updates: dict[str, Ingredient] = {}
        cost = Decimal("0.00")
        # Validate all requirements before changing the stockroom.
        for name, amount in totals.items():
            item = self.find(name)
            if item is None:
                raise StockError(f"Unknown ingredient: {name}")
            if amount > item.quantity:
                raise StockError(
                    f"Insufficient {name}: need {amount}, have {item.quantity}"
                )
            updates[name] = replace(item, quantity=item.quantity - amount)
            cost += item.unit_cost * amount

        self._stock.update(updates)
        return cost

    def shopping_list(self) -> list[Ingredient]:
        return sorted(
            (item for item in self._stock.values() if item.shortage),
            key=lambda item: (-item.shortage, item.name),
        )

    def report(self) -> str:
        header = f"{'Ingredient':<18} {'Stock':>8} {'Unit':<5}"
        rows = [
            f"{item.name:<18} {item.quantity:>8} {item.unit.value:<5}"
            for item in sorted(self._stock.values(), key=lambda item: item.name)
        ]
        return "\n".join([header, "-" * len(header), *rows])


def main() -> int:
    pantry = Stockroom(
        [
            Ingredient("flour", Unit.GRAMS, 500, 300, Decimal("0.002")),
            Ingredient("milk", Unit.MILLILITRES, 750, 250, Decimal("0.001")),
            Ingredient("eggs", Unit.PIECES, 8, 4, Decimal("0.30")),
        ]
    )
    recipe = [
        Requirement("flour", 240),
        Requirement("milk", 300),
        Requirement("eggs", 2),
    ]

    try:
        cost = pantry.reserve(recipe)
    except StockError as error:
        print(f"Reservation failed: {error}")
        return 1

    print(pantry.report())
    print(f"Reservation cost: {cost:.2f}")
    print("Restock:")
    for item in pantry.shopping_list():
        print(f"  {item.name}: {item.shortage} {item.unit.value}")

    assert {name: pantry.find(name).quantity for name in ("flour", "milk", "eggs")} == {
        "flour": 260,
        "milk": 450,
        "eggs": 6,
    }
    assert cost == Decimal("1.38")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
