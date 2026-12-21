# Routine-pass drop calibration: data feasibility

**Decision:** Keep the simulator’s catch odds unchanged. The bundled FTN/nflverse
reference can answer a broad charting question, not validate Pocket General’s
strict first-arrival, untouched, centered, physically reachable drop gate.

`python3 scripts/check_ftn_routine_proxy.py` uses only the frozen repository
aggregate `data/benchmarks/ftn-pocket-throw-reference.json`. It requires no
network, never reads/churns runtime game data, reconciles the pooled counts,
and deliberately reports the historical reference separately from the partial
2026 proxy comparison. The 2026 aggregate was already published here; this
is a partition check, not a newly blinded holdout or a fitted model.

| Proxy split | Charted in pocket | Charted out of pocket |
|---|---:|---:|
| 2024–25 reference | 692/12,672 (5.46%) | 105/1,818 (5.78%) |
| 2026 partial comparison | 275/4,770 (5.77%) | 39/723 (5.39%) |

The existing rule is regular-season, 0–18 air yards, charted catchable and
uncontested, no recorded QB hit, excluding charted screens and throwaways.
Out-of-pocket is location, not scrambling or a designed rollout. Unhit does
not mean unpressured. FTN catchable excludes balls defended away; this is a
selected charting denominator, not an independent estimate of placement,
contact or causal drop risk. The existing builder increments drops only for
explicit TRUE but does not report drop-label missingness in the routine
denominator. Do not assume every other chart value was known false.

The frozen artifact records hashes for six source snapshots, plus **61
uncharted** and **3,850 missing location/depth/hit** across all seasons in
its existing filtering order. These are pooled and not a complete missingness
audit: season-level exclusions, missing drop labels, games, receiver counts
and cluster uncertainty are not recoverable from the aggregate. The exact
pinned rows were not available in the checkout; no new extracts were acquired.
Do not assign pooled exclusions to individual years or use an independent-
throw confidence interval as if the attempts came from unrelated games.

## Source boundaries

- [FTN charting dictionary](https://nflreadr.nflverse.com/articles/dictionary_ftn_charting.html)
  and [nflverse's CC BY-SA 4.0 release description](https://nflreadr.nflverse.com/reference/load_ftn_charting.html):
  charted catchable, contested, drop and out-of-pocket flags; no exact
  arrival separation, ball/hand coordinates, or reach.
- [nflfastR fields](https://www.nflfastr.com/reference/field_descriptions.html)
  and [nflverse participation](https://nflreadr.nflverse.com/articles/dictionary_participation.html):
  identifiers, situation and selected release/pressure proxies; air yards is
  downfield distance, not flight height. The project's own scenario pack
  preserves setups, not synchronized tracking and outcomes (see DATA_SOURCES.md).
- [NFL Next Gen Stats tracking description](https://operations.nfl.com/game-operations-logistics/technology/performance-tracking-data-next-gen-stats)
  and [public game-center example](https://nextgenstats.nfl.com/stats/game-center/2026101200):
  public average separation does not provide event-level geometry joined to
  drop labels.
- [Official public Big Data Bowl sample schema](https://github.com/nfl-football-ops/Big-Data-Bowl/blob/master/schema.md):
  public 2017 sample documents horizontal tracking, not ball/hand height or
  a drop label; predates the FTN charting series (2022+).
  [2026 competition schema](https://www.kaggle.com/competitions/nfl-big-data-bowl-2026-prediction/data)
  describes horizontal tracks/landing location, not the complete strict
  opportunity gate. No product-use grant was verified under the
  [Kaggle terms](https://www.kaggle.com/terms); no gated tracking was downloaded.

## What would justify another test

For the charting proxy, first recover exact rights-checked pinned rows; audit
join uniqueness and missingness, report distinct games and receivers, and
cluster inference by game (with receiver sensitivity). Freeze the common
proxy and use a new untouched period if any fitting or gate choice follows
this report. Don't compare the proxy rate directly with the simulator’s strict
opportunity rate.

For true geometric validation, require documented usage rights, synchronized
ball XYZ at first eligible arrival, intended receiver and defender tracking,
a defensible ball-to-hand reach measure, and independently labeled drops,
tips and pressure/platform. Pre-register selection, missing-data rules and
game/session blocks. A planning floor of 20 independent blocks and about 400+
eligible observations per primary trajectory gives only about 20 drops at a
5% rate; use cluster-aware uncertainty/power before taking it as adequate.
Permissioned practice footage could help validate geometry, not NFL drop rates.
