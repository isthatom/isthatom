# Rebuild the procurement view in Power BI

The browser demo works independently of Power BI. This optional exercise uses the same synthetic orders. It includes DAX definitions and checks for a local build. No native Power BI workbook is included.

## Import

1. If the CSV is missing, run `python pipeline.py` from the project root.
2. In Power BI Desktop import `exports/orders.csv` as **Text/CSV**, with UTF-8 encoding and a comma delimiter. Choose **Transform Data** and name the query **Orders**.
3. Set `order_id`, `supplier`, `plant` and `category` to Text. Set `promised_date` and `delivery_date` to Date. Use Whole Number for quantities, prices in cents and signed delays. Do not aggregate identifiers. Check that Nürnberg displays correctly.
4. Apply the query. The table has one row per purchase order. Use the **promised date** for purchasing cohorts. A supplier who delivers a December order in January still belongs to the December cohort.

## Measures

Create each measure separately. Use your installation's argument separator if it differs. Format spend as euro currency and rates as percentages.

```dax
Order Count = COUNTROWS(Orders)

Ordered Spend EUR =
    DIVIDE(
        SUMX(Orders, Orders[ordered_qty] * Orders[order_unit_cents]),
        100
    )

On Time % =
    VAR OnTimeRows =
        COUNTROWS(FILTER(Orders, Orders[delay_days] <= 0))
    RETURN DIVIDE(COALESCE(OnTimeRows, 0), [Order Count])

Invoice Exceptions =
    VAR Flagged =
        FILTER(
            Orders,
            Orders[invoiced_qty] <> MIN(Orders[ordered_qty], Orders[received_qty])
                || Orders[invoice_unit_cents] <> Orders[order_unit_cents]
        )
    RETURN COALESCE(COUNTROWS(Flagged), 0)

Exception Rate = DIVIDE([Invoice Exceptions], [Order Count])

Mean Days Late =
    AVERAGEX(FILTER(Orders, Orders[delay_days] > 0), Orders[delay_days])
```

**Why the denominator matters.** An order delivered four days early cannot offset another delivered four days late in the on-time rate. Mean days late includes only delayed orders, so a blank means there were no late orders in the slice.

## Report layout

- Show ordered spend, order count, on-time rate and flagged invoices as cards.
- Plot ordered spend by promised month, sorted chronologically. Use plant and category slicers.
- Add a supplier matrix with order count, ordered spend, exception rate and mean days late. Sort by exception count to see where a review team would have the largest queue. Switch to rate to compare frequency across suppliers.
- For a detail page, include order ID, ordered quantity, received quantity, invoice quantity and both prices. Filter the visual to **Invoice Exceptions > 0**. A row with two discrepancies counts once.

## Reconcile

With all filters cleared, compare the cards with the [management brief](management-brief.md). Check that the distinct count of order IDs and the row count both equal 50,000. If either count diverges, inspect delimiters, joins and data types before interpreting the KPIs.

Run `python pipeline.py --database build/orders.sqlite` with a new database path. Check one supplier using the following SQLite query on that database. Replace the parameter with a bound supplier name. The column names refer to the exported table.

```sql
SELECT supplier,
       COUNT(*) AS orders,
       SUM(ordered_qty * order_unit_cents) / 100.0 AS ordered_eur,
       SUM(CASE WHEN delay_days <= 0 THEN 1 ELSE 0 END) * 1.0 / COUNT(*) AS on_time
FROM orders
WHERE supplier = ?
GROUP BY supplier;
```
