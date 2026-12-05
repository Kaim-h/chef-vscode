// SPDX-License-Identifier: GPL-3.0-only
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Predicate;

public final class Kitchen {
    enum Unit { GRAMS, MILLILITRES, PIECES }

    record Ingredient(String name, Unit unit, int quantity) {
        Ingredient {
            Objects.requireNonNull(name);
            Objects.requireNonNull(unit);
            if (quantity < 0) {
                throw new IllegalArgumentException("Negative quantity");
            }
        }

        Ingredient withQuantity(int amount) {
            return new Ingredient(name, unit, amount);
        }
    }

    record Requirement(String name, int quantity) {
        Requirement {
            Objects.requireNonNull(name);
            if (quantity <= 0) {
                throw new IllegalArgumentException("Expected positive quantity");
            }
        }
    }

    interface Inventory<T> {
        Optional<T> find(String name);
        List<T> matching(Predicate<? super T> predicate);
    }

    static final class Stockroom implements Inventory<Ingredient> {
        private final Map<String, Ingredient> stock = new LinkedHashMap<>();

        Stockroom(List<Ingredient> initial) {
            for (Ingredient item : initial) {
                if (stock.putIfAbsent(item.name(), item) != null) {
                    throw new IllegalArgumentException("Duplicate: " + item.name());
                }
            }
        }

        @Override
        public Optional<Ingredient> find(String name) {
            return Optional.ofNullable(stock.get(name));
        }

        @Override
        public List<Ingredient> matching(Predicate<? super Ingredient> predicate) {
            return stock.values().stream().filter(predicate).toList();
        }

        public synchronized void reserve(List<Requirement> requirements) {
            Map<String, Integer> totals = new LinkedHashMap<>();
            for (Requirement requirement : requirements) {
                totals.merge(requirement.name(), requirement.quantity(), Math::addExact);
            }
            var updated = new ArrayList<Ingredient>();
            for (var entry : totals.entrySet()) {
                var item = find(entry.getKey()).orElseThrow(
                    () -> new IllegalStateException("Unknown: " + entry.getKey()));
                int remaining = item.quantity() - entry.getValue();
                if (remaining < 0) {
                    throw new IllegalStateException("Insufficient: " + item.name());
                }
                updated.add(item.withQuantity(remaining));
            }
            updated.forEach(item -> stock.put(item.name(), item));
        }

        public void printReport() {
            System.out.printf("%-18s %8s %s%n", "Ingredient", "Stock", "Unit");
            for (var item : stock.values()) {
                System.out.printf("%-18s %8d %s%n",
                    item.name(), item.quantity(), item.unit());
            }
        }
    }

    private static final int LOW_STOCK = 300;

    private Kitchen() {}

    public static void main(String[] args) {
        var pantry = new Stockroom(List.of(
            new Ingredient("flour", Unit.GRAMS, 500),
            new Ingredient("milk", Unit.MILLILITRES, 750),
            new Ingredient("eggs", Unit.PIECES, 8)
        ));
        try {
            pantry.reserve(List.of(
                new Requirement("flour", 240),
                new Requirement("milk", 300),
                new Requirement("eggs", 2)
            ));
            pantry.printReport();
            pantry.matching(item -> item.unit() == Unit.GRAMS
                && item.quantity() < LOW_STOCK)
                .forEach(item -> System.out.println("Restock: " + item.name()));
        } catch (IllegalStateException error) {
            System.err.println(error.getMessage());
            System.exit(1);
        }
    }
}
