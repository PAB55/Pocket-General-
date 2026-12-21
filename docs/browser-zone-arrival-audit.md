# Browser-selected deep-zone arrival, V6.99.42

This is an observational probe of the layouts selected by the released
Daily Five browser, not a hand-authored route matrix. HTML assets were
pinned to dc687312750d02b4419ddd958392d6af8edb34804e6f4745d2e0c736934f648f
and matched the served page (HTML SHA-256 beginning 96b98723b3b8). The shipped and research worker bytes matched
(SHA-256 starting 4f43457e8e26). Touch Chromium collected the settled
input of each normal Daily Five snap at simulated dates Dec 1–21, 2026.
There are no human throw outcomes and no changes to the game's selected
routes, coverage, default settings, or worker.

Trace the existing review history and examine fixed releases only while
the stock pocket remains open. At the release review, require at least 8
observed air yards and at least 15 intended air yards. A crossed route
must have actually changed lateral zones between consecutive delayed
observations that were both at least 8 yards deep. The timing subsets
require that the owning safety is geometrically responsible for the
current lane. Neighbor ownership and no ownership are logged independently;
neither alone proves a failed handoff. Follow that same safety back to
its first uninterrupted assignment and through the recorded, on-target,
uncontacted direct attempt. Strip the extra geometry and compare every
probe receipt exactly to the stock worker.

```sh
AUDIT_ASSET_ROOT=/path/to/verified-v69942 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS=1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21 \
CHROMIUM_PATH=/path/to/chromium python scripts/browser_zone_daily_inputs.py > /tmp/daily.json
node scripts/browser_zone_arrival_audit.cjs /tmp/daily.json
```

## First date block

105 distinct snapshots across 21 dates: 12 Cover 3 snaps (10 concepts),
8 Cover 3 Sim Pressure and 17 Cover 4. There were 2,580 matching
worker receipts and 50 excluded release windows at the stock deadline.

| Group | Eligible choices | Routes / source snaps | Assigned to current lane | Direct attempts | Safety gap median, release¹ → attempt | Still wide of every defender |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cover 3, crossed | 45 | 6 / 4 | 15 | 12 | 4.91 → 0.34 yd | 0 |
| Cover 3, stayed, 15–<30 air yd | 78 | 17 / 10 | 48 | 39 | 8.60 → 3.53 yd | 4 |
| Cover 3, stayed, 30+ air yd | 57 | 5 / 5 | 49 | 37 | 1.17 → 5.27 yd | 23 |
| Cover 3 Sim Pressure, crossed | 24 | 3 / 3 | 3 | 3 | 3.92 → 4.49 yd | 1 |
| Cover 4, crossed | 27 | 5 / 4 | 0 | 0 | — | — |

¹ Release medians are over all current-lane assignments; attempt
medians only over the direct subset. The latter same-third, 30+ yd
Cover 3 row grew by a paired median 2.94 yd during flight. Its five
source concepts were Drive, Flood, Mesh, Smash and Snag. The four
crossing concepts, Dragon, Flood, Pivot and Quick Game, had no 30+
intended air-yard throws. Their paired median closed by 3.92 yd during
flight. This does not generalize the constructed crossing issue to
ordinary game layouts. It identifies a candidate same-third deep-ball
problem; an independent capture block is needed before a decision.

Of the other Cover 3 crossed choices, 12 were held by a neighboring zone
and 18 were unassigned; Cover 4 had 15 and 12, respectively. These
timing cuts do not classify a play as a failed handoff. Throws within a
snap are correlated counterfactual choices. No change was shipped.

## Independent date block: December 22–January 4

Using the same exact V6.99.42 assets, the 14 later simulated dates
produced 70 additional snapshots, 10 Cover 3, 6 Sim Pressure,
and 12 Cover 4. The 1,860 modeled choices matched stock exactly,
with 44 unavailable fixed release windows. A cloud restart interrupted
the initial capture, which was discarded and rerun against the release
commit and matching page and worker bytes.

| Group | Eligible choices | Routes / source snaps | Assigned to current lane | Direct attempts | Safety gap median, release → attempt | Still wide of every defender |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cover 3, crossed | 50 | 5 / 2 | 17 | 12 | 3.60 → 0.84 yd | 0 |
| Cover 3, stayed, 15–<30 air yd | 61 | 9 / 7 | 61 | 54 | 4.56 → 2.44 yd | 5 |
| Cover 3, stayed, 30+ air yd | 6 | 3 / 2 | 6 | 5 | 2.71 → 4.24 yd | 2 |
| Cover 3 Sim Pressure, crossed | 18 | 3 / 2 | 6 | 5 | 4.22 → 6.84 yd | 0 |
| Cover 4, crossed | 42 | 6 / 4 | 12 | 10 | 3.47 → 0.44 yd | 5 |

Plain Cover 3 crossings produced no still-wide direct attempts in either
block, but all 24 were below 30 air yd. The seven same-third 30+ source
snaps from both blocks yielded 25 still-wide attempts among 42 direct
choices. The later-date evidence on deeper same-third throws is small
(five matched direct choices; two source snaps), with a median paired
flight gap growth of 0.53 yd, so it repeats an example of the issue, not
the first block's incidence. The synthetic deep-cross diagnosis does
not carry directly to the observed intermediate crosses. Study the
existing deep-flight preview only in isolated shadow evaluation
against the observed game routes rather than retuning crossing handoffs.
