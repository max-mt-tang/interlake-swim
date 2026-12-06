# Relay planner

`relays.html` uses `relay-engine.js` in the visitor's browser. It needs no new
server, database credentials, or login. Source observations are public race
times, names, teams, and result links; birth dates and membership numbers are
never exported. The eligible roster comes from imported Interlake dual meets.

## Data refresh

```sh
python3 scripts/fetch-pns-results.py --cache /tmp/interlake-relay-pns-cache \
  --start 2026-01-01 --end 2026-12-07
python3 scripts/build-relay-data.py --cache /tmp/interlake-relay-pns-cache \
  --through 2026-12-05
node --test tests/relay-engine.test.js
```

Update the date bounds for each refresh. The builder reads public search and
detail shards, restricts candidates to the school roster, and adds actual SCY
observations from PNS SDIF archives. The raw cache must remain outside Git.
Review ambiguous identities rather than selecting based on a fast time. Kevin
P Liu / Pacific Dragons and Andrew Liang / PRO-Bayclub were explicitly confirmed
by the site owner. The team confirms its PRO Swimming-to-Bayclub rename at
https://www.gomotionapp.com/team/pnsps/page/news/578786/2627-season-kickoff-information.
Other unique club-name matches are clearly marked for review in the UI. Visitors
can change club matches locally or choose school results only.

Original dual-meet finals live in `data/interlake-dual-meets.json`. Separately
reviewed relay splits live in `data/interlake-relay-splits.json`, with source PDF,
page, relay name/team, leg, cumulative time and leg time. These relay splits do
not enter the individual PB database. For new reports, verify all names and
cumulative differences against the original PDF before adding relay legs.

## Prediction model

The model includes only SCY swims at/before the selected race date and no more
than 730 days old. It uses the newest six observations for each source event.
Weights decay exponentially with the selected half-life (default 90 days).
Direct event observations have weight 1; same-stroke distance estimates 0.35.
Exact duplicate event/date/time/meet/type observations are counted once.

50-yard predictions may use same-stroke 100s times a recent personal 50/100
ratio, bounded to 0.40–0.55; otherwise the editable fallback is 0.46. A 100 FR
may use 200 FR × 0.47; a 50 FR divided by the ratio is a last fallback if no
100/200 FR observation exists. No inference from unsplit IMs or other strokes,
and no meter conversions. Distance ratios are modeling assumptions.

Recorded flying-start legs get the selected gain added back before estimation;
the target leg then gets that gain subtracted only if it is leg 2–4. The default
0.30 seconds is an editable assumption, not a measured athlete exchange value.

Confidence is a heuristic evidence-quality score, not a success probability.
Base 88 for a direct primary source, 65 for a derived primary source; subtract
min(30, age-days/10), add min(7, observation-count minus 1), and subtract
min(20, weighted coefficient of variation × 150). Bound to 20–95 and round.
Sources and every weight remain inspectable for each predicted leg. Historical
PBs are explicitly labeled, so they are not represented as a complete history.

## Optimizer and standards

The exact min-cost circulation minimizes the summed estimated time of all 12
legs. Source-to-athlete capacity is 2 in Meet rules mode, 3 otherwise. Each
athlete-to-relay edge has capacity 1, and each leg has capacity 1. Membership
and exact-leg locks are lower bounds; exclusions remove permitted edges.
Contradictions and infeasibility produce an error, never a partial/illegal lineup.
Freestyle leg ordering has ties because the gain is shared; the planner does not
claim to model each swimmer's actual exchange skill, fatigue, or pacing tactics.

School comparison uses `schoolExtras[classification].M` in the existing standards
file. The official 2026–27 WIAA 3A boys SCY relay cuts were verified: 1:40.00
medley, 1:29.90 200 FR, 3:19.50 400 FR. KingCo/District relay entries in the
workbook are counts rather than individual swim time cuts. This optional
two-relay cap is the requested planner constraint, not a full meet-eligibility
checker. Individual event entries and other meet rules are not modeled.

Tests compare the global optimum against exhaustive enumeration, exercise locks
and exclusions, verify recency/future-date behavior and flying-start accounting,
and check every stored relay total and the owner-confirmed club mappings.
