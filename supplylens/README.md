# SupplyLens · Procurement analytics

[Open the live dashboard](https://supplylens-omkar.cottonkazoo128.chatgpt.site) · [View the SQL](analysis.sql)

A bilingual purchasing dashboard for a fictional manufacturer with five plants in Germany. The 2025 simulation covers 50,000 orders, 24 suppliers and €92.16 million in commitments.

## Three questions to explore

1. **Which supplier needs a delivery review?** Filter to Q3 and Electronics. Compare Nordvale Circuits with its peers in Suppliers. Check Q2 and Q4 before interpreting the annual score.
2. **What explains an invoice variance?** Clear the filters, open Invoices and search for 100710. Compare the invoice with the accepted quantity at the contracted price. The difference is a review item, not proven loss.
3. **What if a supplier raises prices?** In Scenario lab, select Nordvale and change the price by 10%. Compare the plant impacts. Quantities stay fixed, so this is sensitivity analysis rather than a forecast.

[Management brief](docs/management-brief.md) · [SQL calculations](analysis.sql) · [Power BI model and DAX](docs/power-bi.md)

## Run locally

Use Python 3.10+ from this folder. No dependencies, accounts or API keys are needed. The source distribution on GitHub omits generated data. The downloadable bundle includes it, so you can open site/index.html directly after extracting the ZIP.

```sh
python pipeline.py
python excel.py
python -m unittest test_pipeline
python -m http.server 8080 --directory site
```

Open http://localhost:8080. To retain the SQLite database, run `python pipeline.py --database build/orders.sqlite`. The generator uses a fixed seed. The CSV export keeps prices in cents and dates in ISO format. The dashboard uses integer cents until display, and groups orders by promised delivery month.

## Design decisions

- Python builds typed SQLite records, validates the data and exports a detailed CSV and a compact browser dataset. Supplier, category and plant labels are stored once. Only filtered aggregates and paginated rows are rendered.
- The static interface has no backend or tracking. All synthetic records are public. Never replace them with confidential orders on a public host.
- Spend equals ordered quantity times order price. On-time deliveries arrive on or before the promised date. An invoice is flagged if its unit price differs or its quantity differs from the lower of ordered and received quantities.
- This model assumes one receipt and invoice per order, with no split invoices, taxes or currency conversion. Rankings and risk thresholds are illustrative. The scenario does not model changes in demand.
- Export CSV uses the current global filters. The Excel link in the footer downloads the full year. The print stylesheet supports browser PDF output.

Omkar Gunjal · [GitHub](https://github.com/isthatom)
