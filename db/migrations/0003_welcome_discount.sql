-- Email addresses that signed up for the welcome discount, and the discount given on each order.
-- Run each statement on its own in the Neon SQL editor.

CREATE TABLE IF NOT EXISTS subscribers (
  email       text PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount numeric(10, 2) NOT NULL DEFAULT 0;
