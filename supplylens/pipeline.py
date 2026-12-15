"""Build the synthetic 2025 purchasing case study using only the standard library."""
import argparse
import calendar
import csv
import datetime as dt
import json
from pathlib import Path
import random
import sqlite3

ROOT = Path(__file__).resolve().parent
PLANTS = ["Nürnberg", "Erlangen", "München", "Leipzig", "Stuttgart"]
# Category, indicative price in cents, typical lot size, four fictional vendors.
GROUPS = [
    ("Electronics", 3240, 78, ["Nordvale Circuits", "Linden Logic", "Rivergate Sensors", "Cobalt Signal"]),
    ("Metals", 1260, 158, ["Ironfield Works", "Atlasridge Steel", "Westmere Alloys", "Helberg Metals"]),
    ("Plastics", 390, 296, ["Amberleaf Polymers", "Clearbrook Resins", "Oakline Molding", "Deltaform Plastics"]),
    ("Packaging", 123, 415, ["Pinewell Cartons", "Boxgrove Supply", "Eastbay Wrap", "Wrenfold Paper"]),
    ("Machinery", 62500, 6, ["Crestwell Drives", "Falken Motion", "Greenhill Tools", "Stonewick Systems"]),
    ("Logistics", 15700, 7, ["Northloom Freight", "Harborlane Cargo", "Peakbridge Transit", "Arrowmere Lines"]),
]
CATEGORIES = [g[0] for g in GROUPS]
SUPPLIERS = [name for *_, names in GROUPS for name in names]


def generate(count=50000, seed=2025):
    """Simulate closed orders with seasonal volumes, vendor pricing and delivery risk."""
    rng = random.Random(seed)
    months = rng.choices(range(1, 13), [82, 78, 94, 88, 104, 110, 96, 86, 119, 115, 133, 98], k=count)
    categories = rng.choices(range(6), [25, 21, 19, 15, 9, 11], k=count)
    plants = rng.choices(PLANTS, [29, 23, 20, 16, 12], k=count)
    dates = [dt.date(2025, month, rng.randint(1, calendar.monthrange(2025, month)[1])) for month in months]
    for order_id, (due, group, plant) in enumerate(zip(sorted(dates), categories, plants), 100001):
        category, base, lot, names = GROUPS[group]
        # Embedded sourcing concentration and a Q3 disruption for the case study.
        weights = [65, 18, 11, 6] if group == 0 else [39, 30, 19, 12]
        vendor = rng.choices(range(4), weights)[0]
        disruption = group == 0 and vendor == 0 and 7 <= due.month <= 9
        late = [0.115, 0.055, 0.18, 0.085][vendor] + (0.34 if disruption else 0)
        delay = rng.randint(1, 19 if disruption else 9) if rng.random() < late else rng.choice([-3, -2, -1, 0, 0, 0])
        price = round(base * [0.97, 1.07, 0.94, 1.02][vendor] * rng.uniform(.92, 1.08) * (1 + .004 * due.month))
        qty = round(lot * rng.uniform(.45, 1.55))
        received = qty
        billed = qty
        invoice_price = price
        issue = rng.random()
        if issue < .012:
            received -= max(1, qty // 10)
        elif issue < .021:
            billed += max(1, qty // 20)
        elif issue < (.095 if group == 1 and vendor == 2 else .037):
            invoice_price += max(1, price // 25)
        delivered = due + dt.timedelta(days=delay)
        yield (order_id, due.isoformat(), delivered.isoformat(), names[vendor], plant,
               category, qty, received, billed, price, invoice_price, delay)


def populate(db):
    db.executescript((ROOT / "analysis.sql").read_text(encoding="utf-8"))
    with db:
        db.executemany("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", generate())


def export(db, folder):
    """Stream the source data and compact browser projection in ID order."""
    (folder / "site").mkdir(parents=True, exist_ok=True)
    (folder / "exports").mkdir(parents=True, exist_ok=True)
    with (folder / "exports/orders.csv").open("w", newline="", encoding="utf-8") as f:
        cursor = db.execute("SELECT * FROM orders ORDER BY order_id")
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow([column[0] for column in cursor.description])
        writer.writerows(cursor)

    dimensions = dict(suppliers=SUPPLIERS, plants=PLANTS, categories=CATEGORIES)
    indexes = [{value: i for i, value in enumerate(values)} for values in dimensions.values()]
    rows = db.execute("""
        SELECT order_id, month, supplier, plant, category, ordered_qty, received_qty,
               invoiced_qty, order_unit_cents, invoice_unit_cents, delay_days
        FROM order_metrics ORDER BY order_id
    """)
    with (folder / "site/data.js").open("w", encoding="utf-8", newline="\n") as f:
        f.write("const DATA=" + json.dumps(dimensions, ensure_ascii=False)[:-1] + ',"rows":[\n')
        for i, row in enumerate(rows):
            keys = [index[value] for index, value in zip(indexes, row[2:5])]
            if i:
                f.write(",\n")
            f.write("[" + ",".join(map(str, (*row[:2], *keys, *row[5:]))) + "]")
        f.write("]};\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, help="Also retain a new SQLite database")
    args = parser.parse_args()
    if args.database:
        args.database.parent.mkdir(parents=True, exist_ok=True)
        if args.database.exists():
            parser.error("Use a new database path to avoid overwriting existing data.")
    connection = sqlite3.connect(args.database or ":memory:")
    try:
        populate(connection)
        export(connection, ROOT)
        print("Built exports/orders.csv and site/data.js")
    finally:
        connection.close()
