-- The shop's order record. One row per order created at checkout.
-- Personal details are stored here for fulfilment only; they must never be written to logs.

CREATE TABLE IF NOT EXISTS orders (
  order_id          text PRIMARY KEY,
  status            text NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'PAID', 'FAILED', 'CANCELLED')),
  amount            numeric(10, 2) NOT NULL CHECK (amount >= 0),
  currency          char(3) NOT NULL CHECK (currency IN ('INR', 'USD')),
  items             jsonb NOT NULL,
  item_summary      text NOT NULL DEFAULT '',
  customer_name     text NOT NULL DEFAULT '',
  customer_email    text NOT NULL DEFAULT '',
  customer_phone    text NOT NULL DEFAULT '',
  delivery_address  text NOT NULL DEFAULT '',
  paid_at           timestamptz,
  -- Shiprocket fields, filled in once a shipment is created (later step)
  shiprocket_order_id text,
  awb               text,
  shipment_status   text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at);

-- Every payment message received from Cashfree, recorded once. Cashfree resends a message it did not
-- get a 200 for, so the event id is the key: a repeat is recognised and does not send emails again.
CREATE TABLE IF NOT EXISTS payment_events (
  event_id     text PRIMARY KEY,
  order_id     text REFERENCES orders (order_id),
  event_type   text NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_events_order_idx ON payment_events (order_id);
