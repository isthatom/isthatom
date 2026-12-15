# Procurement review · 2025

**Decision for the purchasing team**  
Review delivery continuity with Nordvale Circuits and investigate price records at Westmere Alloys. Those two conversations address different risks. The largest supplier creates the biggest queue, while another supplier has a much higher frequency of invoice issues.

This is a simulation across five German plants. The [generator](../pipeline.py) deliberately introduces a third-quarter disruption and a pricing anomaly. All suppliers are fictional.

| Full-year measure | Result |
|---|---:|
| Orders with a 2025 promised date | 50,000 |
| Ordered spend | €92,163,589.63 |
| Delivered on or before promise | 43,862 (87.72%) |
| Invoices requiring review | 1,931 (3.86%) |

## Delivery continuity

Nordvale accounted for **63.9% of electronics spend** and 1,623 of the 6,138 late deliveries across all categories. Its late rate rose from 11.5% in Q2 to 44.6% in Q3, then fell to 13.1% in Q4. A full-year ranking hides the recovery.

Ask the supplier to document its contingency plan and check which components have qualified alternatives. A 10% price increase on Nordvale's €20.41 million annual volume would add **€2.04 million** at unchanged quantities. This sensitivity test says nothing about whether a competing supplier can take the work. Check component compatibility, capacity and qualification costs before switching.

## Invoice review

Nordvale generated 304 exceptions from 8,099 invoices (3.8%). Westmere generated 196 from 1,901 (10.3%). **151 of Westmere's 196 flags involved unit price.** Check agreed effective dates and price amendments before challenging the invoices. Recheck the price mismatch rate after corrections.

For a quantity example, search for **100710**. Nürnberg ordered and received 224 units. Westmere billed 235 at €12.36, leaving 11 units or €135.96 to verify. No recovered savings are assumed.

## Reproduction

Clear all filters for the annual figures. For Nordvale, compare quarters within Electronics. For Westmere, select Metals. The [SQL views](../analysis.sql) define spend from order quantities and agreed prices. Each invoice counts once if its price differs or its quantity differs from the lower of ordered and received units.
