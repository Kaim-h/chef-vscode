-- SPDX-License-Identifier: GPL-3.0-only
-- SQLite 3.35+ demonstration: run against a new, disposable database.
PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

CREATE TABLE ingredients (
    ingredient_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL CHECK (unit IN ('g', 'ml', 'pcs')),
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    minimum_stock INTEGER NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0)
);

CREATE TABLE recipes (
    recipe_id INTEGER PRIMARY KEY,
    title TEXT NOT NULL UNIQUE,
    portions INTEGER NOT NULL CHECK (portions > 0)
);

CREATE TABLE recipe_ingredients (
    recipe_id INTEGER NOT NULL REFERENCES recipes(recipe_id),
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(ingredient_id),
    amount INTEGER NOT NULL CHECK (amount > 0),
    PRIMARY KEY (recipe_id, ingredient_id)
);

CREATE TABLE orders (
    order_id INTEGER PRIMARY KEY,
    recipe_id INTEGER NOT NULL REFERENCES recipes(recipe_id),
    batches INTEGER NOT NULL CHECK (batches > 0),
    state TEXT NOT NULL CHECK (state IN ('pending', 'ready', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX orders_state_idx ON orders(state, recipe_id);

INSERT INTO ingredients (name, unit, quantity, minimum_stock) VALUES
    ('flour', 'g', 500, 300),
    ('milk', 'ml', 750, 250),
    ('eggs', 'pcs', 8, 4),
    ('tomatoes', 'g', 900, 300);

INSERT INTO recipes (title, portions) VALUES
    ('Pancakes', 4), ('Tomato soup', 3);

INSERT INTO recipe_ingredients VALUES
    (1, 1, 240), (1, 2, 300), (1, 3, 2), (2, 4, 400);

INSERT INTO orders (recipe_id, batches, state) VALUES
    (1, 1, 'pending'), (2, 2, 'pending'), (1, 1, 'cancelled');

COMMIT;

CREATE VIEW pending_requirements AS
SELECT ri.ingredient_id, SUM(ri.amount * o.batches) AS required
FROM orders AS o
JOIN recipe_ingredients AS ri ON ri.recipe_id = o.recipe_id
WHERE o.state = 'pending'
GROUP BY ri.ingredient_id;

-- Calculate shortages without changing inventory.
WITH demand AS (
    SELECT i.name, i.unit, i.quantity,
           COALESCE(pr.required, 0) AS required
    FROM ingredients AS i
    LEFT JOIN pending_requirements AS pr USING (ingredient_id)
)
SELECT name, unit, quantity, required,
       CASE WHEN required > quantity THEN required - quantity ELSE 0 END AS shortage
FROM demand
ORDER BY shortage DESC, name;

-- Reserve the first order only if every ingredient is available.
BEGIN IMMEDIATE TRANSACTION;
UPDATE orders
SET state = 'ready'
WHERE order_id = 1 AND state = 'pending'
  AND NOT EXISTS (
      SELECT 1 FROM recipe_ingredients AS ri
      JOIN ingredients AS i USING (ingredient_id)
      WHERE ri.recipe_id = orders.recipe_id
        AND i.quantity < ri.amount * orders.batches
  );

UPDATE ingredients
SET quantity = quantity - (
    SELECT ri.amount * o.batches
    FROM recipe_ingredients AS ri
    JOIN orders AS o ON o.recipe_id = ri.recipe_id
    WHERE o.order_id = 1 AND ri.ingredient_id = ingredients.ingredient_id
)
WHERE changes() = 1 AND ingredient_id IN (
    SELECT ri.ingredient_id FROM recipe_ingredients AS ri
    JOIN orders AS o ON o.recipe_id = ri.recipe_id
    WHERE o.order_id = 1 AND o.state = 'ready'
);
COMMIT;

-- Rank recipes by total portions requested.
SELECT r.title, COUNT(o.order_id) AS orders_received,
       SUM(r.portions * o.batches) AS portions_requested,
       DENSE_RANK() OVER (ORDER BY SUM(r.portions * o.batches) DESC) AS popularity
FROM recipes AS r
JOIN orders AS o USING (recipe_id)
WHERE o.state <> 'cancelled'
GROUP BY r.recipe_id, r.title
ORDER BY popularity, r.title;

SELECT name, quantity, unit FROM ingredients
WHERE quantity < minimum_stock ORDER BY name;
