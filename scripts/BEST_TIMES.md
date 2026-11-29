# Best Times data refresh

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
