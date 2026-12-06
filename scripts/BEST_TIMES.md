# Best Times data refresh

## Interlake dual meets

Best Times defaults to **Interlake dual meets**. Its persistent, versioned JSON
database is `data/interlake-dual-meets.json`; the original PDF reports are under
`assets/results`. The PNS / club source remains available in the source selector,
and old swimmer links continue to open the PNS profile.

To add a reviewed three-column HY-TEK PDF (requires `pip install pymupdf`):

```sh
python3 scripts/import-dual-meet.py --pdf assets/results/interlake-vs-bellevue-2026-12-01.pdf \
  --database data/interlake-dual-meets.json --meet-id interlake-bellevue-2026-12-01 \
  --date 2026-12-01 --title 'Interlake vs. Bellevue (12/1)' \
  --source-url assets/results/interlake-vs-bellevue-2026-12-01.pdf
python3 -m unittest discover -s tests -p 'test_dual_meet_import.py'
node --test tests/practice-reminders.test.js
```

Use a new meet ID for each new meet. Reimporting the same ID replaces that meet
and recomputes all bests, preserving the date and PDF source of the fastest swim.
Add its public result announcement to `LOCAL_MEET_RESULTS` in `team-data.js`.
Review every imported final against the PDF before publishing. Individual
exhibition finishes count; relay legs, DQ and no-shows do not. Names identify
school athletes; resolve any same-name athlete manually before an import.
These school bests are kept separate from club profiles to avoid uncertain
identity matches. Grade labels are not treated as ages. Cut comparisons use
the existing standards workbook; a numerical cut is not a determination of
meet eligibility.

Meet signup links have no automatic expiration. The latest supplied meet signup
replaces the previous one in the reminder banner.

## PNS / club results

The public Best Times page reads small JSON shards from the existing Firebase
Firestore project. The source is Pacific Northwest Swimming's published meet
results ZIP files, not PaceClock. Only names, sex, latest team, age at the latest
recorded meet (with that meet date), event bests, meet names and swim dates are
imported. Birth dates and USA Swimming membership numbers are not imported.
The collection rules allow public reads and block
browser writes.

After signing in to the Firebase CLI on a trusted computer:

```sh
python3 scripts/fetch-pns-results.py --cache /private/tmp/interlake-pns-cache --end 2028-01-01
python3 scripts/build-pns-bests.py --cache /private/tmp/interlake-pns-cache --output /private/tmp/interlake-pns-bests.json
python3 scripts/shard-bests.py --input /private/tmp/interlake-pns-bests.json --output /private/tmp/interlake-pns-shards
python3 scripts/import-bests.py --shards /private/tmp/interlake-pns-shards --standards data/best-standards.json
```

To refresh ages after rebuilding and sharding, without rewriting the search
index or standards, use `--details-only` with `scripts/import-bests.py`.

The cache and intermediate files must stay outside Git. Review new official
qualifying tables before changing `data/best-standards.json`; each standard is
one entry in `catalog` and `cuts`, so adding another meet does not change the
swimmer data shape. The source page and official PDF URL are stored with each
standard. Best Times compares an all-time PB with the cut; it does not decide
meet eligibility or qualifying-period compliance.

For school cuts, use the supplied workbook's **Qual Times** worksheet:

```sh
python3 scripts/add-school-standards.py --workbook '/path/to/qualifying-times.xlsx' --standards data/best-standards.json
python3 scripts/import-bests.py --shards /private/tmp/interlake-pns-shards --standards data/best-standards.json --standards-only
```

The school cutoff table defaults to Interlake's 3A classification. The user can
select 1A/2A or 4A. The workbook has numeric cuts for individual events in
short course yards. Its relay, diving and 1A/2A KingCo entry limits are not
personal best times; the page explains those limits separately.
