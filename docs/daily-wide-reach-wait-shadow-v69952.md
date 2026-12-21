# Wide-reach catch timing shadow (V6.99.52)

Research only. The production core and the browser build are unchanged.
Using settled inputs from the 80-snap pinned Daily audit, compare a single
in-memory horizon rule. An on-target pass in the existing clean-window gate
may continue for up to three frames only when the next frame is getting
closer and a chest-height ball projects within 0.85 yd. The old window
still applies. No probability formula, random draw, or defender contact
rule changed; defenders still react every frame. The right rollout starts
at 0.48 s and all release times are identical between arms.

| Slice | Choices | Retimed | Closer | Retimed into ≤0.85 yd | Results changed | Net completions |
|---|---:|---:|---:|---:|---:|---:|
| standard/pocket | 2,970 | 18 | 18 | 15 | 1 | +1 |
| standard/rollout | 3,000 | 25 | 25 | 21 | 2 | +2 |
| elite/pocket | 2,970 | 25 | 25 | 23 | 1 | +1 |
| elite/rollout | 3,000 | 22 | 22 | 22 | 0 | +0 |

Tight/pressured/deep guard changes: 0 / 9,080. Changed forecast outputs: 97. Defensive contact changes: 0; interception changes: 0; new completion losses: 0.

### Different dates and touch-browser replay

The independent date block (Dec 5/7/9/11/13/15/24/25, simulated app dates)
also included 80 settled setups. Seven more incompletions became catches across
11,940 choices, with 79 closer attempts, 76 into normal reach. No changes to
9,066 tight/pressured/deep controls, defender contact or interceptions, and no
previous completion became a miss. Total across both blocks: 11 repairs in
23,880 choices. The release-estimated probabilities change only where an attempt
is retimed; this does not validate those numbers against external NFL data.

At both 375 and 390 CSS px, replayed the Dec 8 Shallow rollout and the earlier
Yankee drop, using the same receiver inputs within each pair. The Shallow throw
changed from a difficult miss (ball 1.17 yd away) to a catch one 60-Hz frame
later (0.64 yd away). Its earlier ordinary drop, catch geometry, grade and EPA
stayed identical. Scratch browser and worker copies only. Before release, port
the same gate to both runtimes and check grade/forecast/Film Room and non-Daily
adverse controls without modifying source odds or fallback timing.

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/collect_pinned_daily_for_pass_audit.py /tmp/daily-window-inputs.json
node scripts/daily_wide_reach_wait_shadow.cjs /tmp/daily-window-inputs.json
# Set PG_DAILY_DATES=5,7,9,11,13,15,24,25 for the independent date block.
CHROMIUM_PATH=/path/to/chromium python scripts/daily_wide_wait_browser_replay.py 8 390 roll shadow
```
