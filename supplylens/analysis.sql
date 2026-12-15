-- One purchase order, one receipt and one invoice per row.
-- Each amount is stored in EUR cents. A negative delay means an early delivery.
CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  promised_date TEXT NOT NULL CHECK (promised_date BETWEEN '2025-01-01' AND '2025-12-31'),
  delivery_date TEXT NOT NULL,
  supplier TEXT NOT NULL,
  plant TEXT NOT NULL,
  category TEXT NOT NULL,
  ordered_qty INTEGER NOT NULL CHECK (ordered_qty > 0),
  received_qty INTEGER NOT NULL CHECK (received_qty BETWEEN 1 AND ordered_qty),
  invoiced_qty INTEGER NOT NULL CHECK (invoiced_qty > 0),
  order_unit_cents INTEGER NOT NULL CHECK (order_unit_cents > 0),
  invoice_unit_cents INTEGER NOT NULL CHECK (invoice_unit_cents > 0),
  delay_days INTEGER NOT NULL CHECK (delivery_date = date(promised_date, delay_days || ' days'))
);

CREATE VIEW order_metrics AS
SELECT *,
       CAST(strftime('%m', promised_date) AS INTEGER) AS month,
       ordered_qty * order_unit_cents AS spend_cents,
       invoiced_qty * invoice_unit_cents AS billed_cents,
       received_qty * order_unit_cents AS received_value_cents,
       CASE WHEN delay_days <= 0 THEN 1 ELSE 0 END AS on_time,
       CASE WHEN invoiced_qty <> MIN(ordered_qty, received_qty)
              OR order_unit_cents <> invoice_unit_cents THEN 1 ELSE 0 END AS mismatch
FROM orders;

-- Rank suppliers by share of the category's purchase commitments.
-- Late-only mean delay avoids netting early deliveries against late ones.
CREATE VIEW supplier_summary AS
WITH totals AS (
  SELECT category, supplier, COUNT(*) AS orders,
         SUM(spend_cents) AS spend_cents,
         SUM(on_time) AS on_time_orders,
         AVG(CASE WHEN delay_days > 0 THEN delay_days END) AS mean_late_days,
         SUM(mismatch) AS mismatches,
         SUM(MAX(0, billed_cents - received_value_cents)) AS potential_overbilling_cents
  FROM order_metrics
  GROUP BY category, supplier
)
SELECT *,
       100.0 * spend_cents / SUM(spend_cents) OVER (PARTITION BY category) AS category_share_pct,
       DENSE_RANK() OVER (PARTITION BY category ORDER BY spend_cents DESC) AS spend_rank,
       100.0 * on_time_orders / orders AS on_time_pct
FROM totals;
