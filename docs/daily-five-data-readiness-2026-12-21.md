# Daily Five reproductions depend on the scenario pack

V6.99.51, unchanged index and worker bytes checked against GitHub Pages. The touch browser is an isolated Chromium context, not a native iPhone result.

## Same-day cold/warm reproduction

The December 19 first-snap Daily Five key stayed identical in four clean browser contexts. With the supplemental scenario JSON unavailable, both attempts picked the first row below. After awaiting the supplemental archive, both picked the second. Do not compare those two plays as if only the QB command changed.

| Source condition | Eligible pool | Historical scenario ID | Physics seed |
|---|---:|---|---:|
| Bundled, supplemental unavailable | 3,107 | SHIELD:2026_02_CLE_TB:1113 | 3611995510 |
| Supplemental archive loaded | 14,431 | SHIELD:2026_06_BUF_LV:1962 | 2036811949 |

During the initial unforced audit, one of the 15 pocket/rollout scenario pairs differed at the first snap. The harness excluded it. The current Daily key is deterministic, but the input pool is not pinned to it. The selector also filters previously used IDs, and loading the supplemental archive can clear the scenario cache. This is a reproduction problem, not proof that loading data alters the catch of one identical throw.

Run the proof with `CHROMIUM_PATH=/path/to/chromium python scripts/daily_source_loading_touch_audit.py`. For physics comparisons, record the scenario ID/seed, and track the archive state; do not match on date/concept alone. A player-facing fix should define how Daily Five chooses one stable set across reloads and database readiness, without cutting live data out of Season, Coach or Franchise. Test cold start, delayed archive, reload after one snap and the regular/Elite distinction before release.

## Independent routine-catch screen

Three date pairs (Dec 18/19/22, app clock set explicitly), 14 same-seed pocket/rollout pairs after exclusion, offered 420 choices; 8 interceptions. The preloaded-archive repeat for Dec 18/19 gave 10/10 matched pairs, 300 choices and 10 interceptions. At release 0.95 s, only four choices in these two blocks passed the narrow screen: release gap ≥3 yd, forward distance from QB ≤24 yd, rusher gap ≥3 yd, no off-target/contact flag, catch gap ≥4.2 yd, ball reach ≤0.85 yd, height 1.1–2.45 yd. All four completed. This is too small a qualifying sample to estimate the drop rate or contradict the earlier Mills reproduction; no catch-odds changes. Future audit should vary release times and include more fully loaded real game contexts before drawing a rate conclusion.
