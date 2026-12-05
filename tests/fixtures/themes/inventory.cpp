// SPDX-License-Identifier: GPL-3.0-only
// A small stockroom with atomic reservations and a printable inventory report.
#include <algorithm>
#include <concepts>
#include <iomanip>
#include <iostream>
#include <map>
#include <memory>
#include <numeric>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

namespace kitchen {

enum class Unit { grams, millilitres, pieces };

constexpr std::string_view label(Unit unit) noexcept {
    switch (unit) {
        case Unit::grams: return "g";
        case Unit::millilitres: return "ml";
        case Unit::pieces: return "pcs";
    }
    return "?";
}

struct Ingredient {
    std::string name;
    Unit unit;
    int quantity;
    int minimum;
};

struct Requirement {
    std::string name;
    int quantity;
};

template<class T>
concept Printable = requires(const T& value, std::ostream& out) {
    { out << value } -> std::same_as<std::ostream&>;
};

template<Printable T>
void printLine(std::ostream& out, const T& value) {
    out << value << '\n';
}

class Stockroom {
public:
    explicit Stockroom(std::vector<Ingredient> initial) {
        for (auto& item : initial) {
            if (item.quantity < 0 || item.minimum < 0) {
                throw std::invalid_argument("Negative stock quantity");
            }
            const auto name = item.name;
            if (!stock_.emplace(name, std::move(item)).second) {
                throw std::invalid_argument("Duplicate ingredient: " + name);
            }
        }
    }

    [[nodiscard]] const Ingredient* find(const std::string& name) const {
        const auto found = stock_.find(name);
        return found == stock_.end() ? nullptr : &found->second;
    }

    void reserve(const std::vector<Requirement>& requirements) {
        std::map<std::string, long long> totals;
        for (const auto& requirement : requirements) {
            if (requirement.quantity <= 0) {
                throw std::invalid_argument("Reservation must be positive");
            }
            totals[requirement.name] += requirement.quantity;
        }
        // Validate every requirement before mutating any stock.
        for (const auto& [name, quantity] : totals) {
            const auto* item = find(name);
            if (!item || item->quantity < quantity) {
                throw std::runtime_error("Insufficient stock: " + name);
            }
        }
        for (const auto& [name, quantity] : totals) {
            stock_.at(name).quantity -= static_cast<int>(quantity);
        }
    }

    [[nodiscard]] std::vector<Ingredient> shoppingList() const {
        std::vector<Ingredient> result;
        for (const auto& [name, item] : stock_) {
            if (item.quantity < item.minimum) result.push_back(item);
        }
        std::sort(result.begin(), result.end(), [](const auto& a, const auto& b) {
            return a.minimum - a.quantity > b.minimum - b.quantity;
        });
        return result;
    }

    void report(std::ostream& out) const {
        out << std::left << std::setw(18) << "Ingredient"
            << std::right << std::setw(8) << "Stock" << '\n';
        for (const auto& [name, item] : stock_) {
            out << std::left << std::setw(18) << name
                << std::right << std::setw(8) << item.quantity
                << ' ' << label(item.unit) << '\n';
        }
    }

private:
    std::map<std::string, Ingredient> stock_;
};

} // namespace kitchen

int main() {
    using namespace kitchen;
    auto pantry = std::make_unique<Stockroom>(std::vector<Ingredient>{
        {"flour", Unit::grams, 500, 300},
        {"milk", Unit::millilitres, 750, 250},
        {"eggs", Unit::pieces, 8, 4}
    });
    try {
        pantry->reserve({{"flour", 240}, {"milk", 300}, {"eggs", 2}});
        pantry->report(std::cout);
        printLine(std::cout, "Restock:");
        for (const auto& item : pantry->shoppingList()) {
            std::cout << item.name << ": " << item.minimum - item.quantity
                      << ' ' << label(item.unit) << '\n';
        }
        return 0;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
