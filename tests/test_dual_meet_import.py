import importlib.util
import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("dual_meet", ROOT / "scripts/import-dual-meet.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class DualMeetTests(unittest.TestCase):
    def test_pdf_import_matches_reviewed_individual_finals(self):
        results = module.extract(ROOT / "assets/results/interlake-vs-bellevue-2026-12-01.pdf")
        expected = {
            ("Noah Bird", "Y:200:1"): 12030, ("Archer Shaw", "Y:200:5"): 14322,
            ("Kevin Liu", "Y:200:5"): 14400, ("Max Tang", "Y:50:1"): 2388,
            ("Ray Tang", "Y:50:1"): 2556, ("Elliot Lei", "Y:50:1"): 2617,
            ("Hanjun Wang", "Y:50:1"): 2505, ("Thomas Mi", "Y:50:1"): 2548,
            ("Noah Bird", "Y:50:1"): 2651, ("Adam Yang", "Y:50:1"): 2815,
            ("Andrew Liang", "Y:100:4"): 6021, ("Max Tang", "Y:100:1"): 5287,
            ("Hanjun Wang", "Y:100:1"): 5584, ("Thomas Mi", "Y:100:1"): 5908,
            ("Elliot Lei", "Y:500:1"): 33194, ("Adam Yang", "Y:500:1"): 38981,
            ("Andrew Liang", "Y:100:2"): 6335, ("Archer Shaw", "Y:100:2"): 6346,
            ("Kevin Liu", "Y:100:3"): 6252, ("Ray Tang", "Y:100:3"): 6879,
        }
        self.assertEqual(len(results), 20)
        self.assertEqual({(r["name"], r["event"]): r["centiseconds"] for r in results}, expected)
        stored = json.loads((ROOT / "data/interlake-dual-meets.json").read_text())
        self.assertEqual(results, stored["meets"][0]["results"])
        self.assertEqual(len(stored["swimmers"]), 10)

    def test_no_relay_split_disqualification_or_no_show_becomes_pb(self):
        results = module.parse_columns([(1, """#4 Boys 50 Yard Free
2 Tang, Max SO INT 23.88 3AK
--- Tang, Ray FR INT X25.56
--- Bird, Noah SO INT XDQ 22.00
--- Lei, Elliot FR INT NS
#9 Boys 200 Yard Free Relay
1 INT A 1:39.95
Tang, Max SO INT 22.00
""")])
        self.assertEqual([r["name"] for r in results], ["Max Tang", "Ray Tang"])
        self.assertTrue(results[1]["exhibition"])

    def test_best_across_meets_keeps_correct_date_and_original_meet(self):
        meet = {"id": "first", "title": "First meet", "date": "2026-12-01", "pdf": "first.pdf",
                "results": [{"name": "Max Tang", "event": "Y:50:1", "centiseconds": 2388, "page": 1}]}
        later = {**meet, "id": "later", "title": "Later meet", "date": "2026-12-10", "pdf": "later.pdf",
                 "results": [{**meet["results"][0], "centiseconds": 2400}]}
        best = next(iter(module.rebuild([meet, later]).values()))["bests"]["Y:50:1"]
        self.assertEqual((best["centiseconds"], best["date"], best["source"]), (2388, "2026-12-01", "first.pdf"))
        later["results"][0]["centiseconds"] = 2300
        best = next(iter(module.rebuild([meet, later]).values()))["bests"]["Y:50:1"]
        self.assertEqual((best["centiseconds"], best["date"]), (2300, "2026-12-10"))


if __name__ == "__main__":
    unittest.main()
