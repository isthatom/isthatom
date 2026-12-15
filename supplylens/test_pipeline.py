"""Run with python -m unittest test_pipeline from the repository root."""
import csv
import datetime as dt
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

import pipeline


class PipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = sqlite3.connect(":memory:")
        pipeline.populate(cls.db)

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_coverage_and_rollup(self):
        self.assertEqual(self.db.execute("""
            SELECT COUNT(*), COUNT(DISTINCT month), COUNT(DISTINCT supplier),
                   COUNT(DISTINCT plant), COUNT(DISTINCT category)
            FROM order_metrics
        """).fetchone(), (50000, 12, 24, 5, 6))
        self.assertEqual(
            self.db.execute("SELECT SUM(ordered_qty * order_unit_cents) FROM orders").fetchone(),
            self.db.execute("SELECT SUM(spend_cents) FROM supplier_summary").fetchone(),
        )
        for share, leaders in self.db.execute("""
            SELECT SUM(category_share_pct), SUM(spend_rank = 1) FROM supplier_summary GROUP BY category
        """):
            self.assertAlmostEqual(share, 100)
            self.assertEqual(leaders, 1)

    def test_boundary_cases(self):
        self.db.execute("SAVEPOINT test")
        try:
            prefix = ("2025-01-01", "2025-01-01", "vendor", "plant", "category", 10, 9)
            self.db.executemany("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [
                (1, *prefix, 9, 500, 500, 0),  # short receipt billed correctly
                (2, *prefix, 10, 500, 500, 0),  # billed for full order
                (3, *prefix, 9, 500, 501, 0),  # one cent price difference
            ])
            self.assertEqual(self.db.execute("""
                SELECT mismatch, on_time, billed_cents - received_value_cents
                FROM order_metrics WHERE order_id <= 3 ORDER BY order_id
            """).fetchall(), [(0, 1, 0), (1, 1, 500), (1, 1, 9)])
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute("UPDATE orders SET delay_days = 1 WHERE order_id = 1")
        finally:
            self.db.execute("ROLLBACK TO test")
            self.db.execute("RELEASE test")

    def test_browser_and_csv_agree(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            pipeline.export(self.db, folder)
            script = (folder / "site/data.js").read_text(encoding="utf-8")
            data = json.loads(script.removeprefix("const DATA=").rstrip(";\n"))
            self.assertEqual(len(data["rows"]), 50000)
            with (folder / "exports/orders.csv").open(encoding="utf-8") as file:
                reader = csv.reader(file)
                next(reader)
                for raw, row in zip(reader, data["rows"], strict=True):
                    key, due, delivered, supplier, plant, category, *numbers = raw
                    self.assertEqual(row[:2], [int(key), int(due[5:7])])
                    self.assertEqual(data["suppliers"][row[2]], supplier)
                    self.assertEqual(data["plants"][row[3]], plant)
                    self.assertEqual(data["categories"][row[4]], category)
                    self.assertEqual(row[5:], list(map(int, numbers)))
                    self.assertEqual(row[-1], (dt.date.fromisoformat(delivered) - dt.date.fromisoformat(due)).days)


if __name__ == "__main__":
    unittest.main()
