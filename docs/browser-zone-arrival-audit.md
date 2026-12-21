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
