-- The buyer's structured details, as entered at checkout. The country decides where the order is routed:
-- India orders are emailed to the owner, international orders go to the courier.
-- Personal details stay out of logs; this column is for fulfilment only.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer jsonb NOT NULL DEFAULT '{}'::jsonb;
