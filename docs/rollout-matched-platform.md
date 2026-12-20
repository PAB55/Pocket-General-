# Stay in the pocket vs. roll out: matched release audit

Baseline: V6.99.36 live page and worker. This compares two paths for the
same scenario with the same receiver, pass type, and release clock, not
two policies that choose targets differently. Trigger the manual rollout
at 1.10 or 1.55 seconds and sample .25 and .55 seconds later. Its direction
is fixed before looking at outcomes, balanced across synthetic fixtures.
If the original pocket already closed before the command, count it
separately rather than giving the rollout a fictional escape. For
same-throw pairs require both plays to remain available at release.
These are modeled alternatives, not observed NFL or player attempts.

The diagnostic treats release geometry as matched when effective rusher
distance differs by at most .50 yd, receiver separation by .75 yd, and
intended depth by 1.5 yd. The clean open-short subset requires at least
2.2 yd of effective rusher space, at least 3 yd of receiver separation,
and 0–18 yd intended depth in both paths. A stricter subgroup also
requires both nominal direct catch windows to have at least 4.5 yd of
separation. Movement is the current resolver's observed 0–1 multiplier.
It contributes up to six percentage points of aim probability before
clamps, not a second penalty to WR hands after the ball arrives. Matching
the pre-release summaries does not freeze the receiver path or defender
response after release.

Only the in-memory audit adds a diagnostic field. Eight checks per run
compare instrumented and uninstrumented worker output, excluding just
that field. No deployment, game parameter, grade, EPA, or control change.

## Reproduction

Use the repository's V6.99.36 checkout; obtain the browser collector from
the paired-trajectory audit commit 9dc228a4cf58. It serves local assets,
waits for their requests to settle, and freezes the date.

```sh
git show 9dc228a4cf5829e59f73566bdeec38244b94fe636defeab4184e52dff741441f:scripts/open_pocket_daily_inputs.py >/tmp/pg-roll-daily-reader.py
AUDIT_ASSET_ROOT=$PWD AUDIT_SETTLE_ASSETS=1 AUDIT_DAYS=7,8,9,10,11,12,13 CHROMIUM_PATH=/path/to/chromium python /tmp/pg-roll-daily-reader.py >/tmp/pg-roll-daily.json
node - <<'JS' >/tmp/pg-roll-fixtures.json
const {fixture}=require('./scripts/open_pocket_audit.cjs');
const out=[];
for(let i=0;i<144;i++){
 const x={...fixture(i,563551),day:'synthetic',snap:i};
 x.scenarioInfo.rushStrength=i%3;
 x.blockRatings=Array(5).fill(i%4===0?-.35:.20);
 if(i>=96){x.s[0]='DEEP CONTROL';x.s[6][0]=[[-23,0],[-23,44]];x.s[6][3]=[[23,0],[23,42]];x.s[6][2]=[[8,-1.5],[8,17],[-9,37]];}
 out.push(x);
}
console.log(JSON.stringify(out));
JS
node scripts/rollout_matched_platform_audit.cjs /tmp/pg-roll-daily.json /tmp/pg-roll-fixtures.json
```

## Results

| Cohort | Pairs | Catch % pocket / roll | Pick % pocket / roll | On-target model % pocket / roll |
| --- | ---: | ---: | ---: | ---: |
| Daily Five, all both-live | 2,070 | 45.12 / 46.38 | 4.69 / 3.24 | 92.86 / 86.68 |
| Daily Five, matched release geometry | 218 | 43.58 / 43.12 | 3.21 / 2.75 | 93.47 / 87.45 |
| Daily Five, matched clean open-short | 83 | 65.06 / 61.45 | 0.00 / 4.82 | 93.89 / 87.92 |
| Daily Five, both modeled direct arrivals wide | 20 | 95.00 / 95.00 | 0.00 / 0.00 | 94.03 / 88.04 |
| Synthetic, matched clean open-short | 210 | 62.86 / 62.38 | 1.90 / 3.81 | 94.43 / 88.43 |
| Synthetic, both modeled direct arrivals wide | 59 | 94.92 / 89.83 | 0.00 / 0.00 | 94.44 / 88.44 |
| Synthetic, rollout escaped stress threshold | 270 | 39.26 / 52.96 | 1.11 / 4.07 | 82.80 / 86.98 |

Of 140 fixed Daily Five snap/command/release settings, 138 remained
available both ways and two were available only with the rollout. Of
576 synthetic settings, 508 remained available both ways, 21 only on
the rollout, and 47 in neither. These are scheduled releases, not
individual players or observed sack rates. Matched deep counts were only
three Daily Five and two synthetic; matched pressure was six and 31.
Do not use these thin slices to calibrate deep or stressed throws.

The clean open-short comparison covers 17 browser-origin snaps and 60
synthetic fixtures, with correlated receiver/style alternatives. The
rollout was fully moving at both sampled offsets. When pressure and pre-
release geometry were roughly matched, the wide-short completion
difference stayed small in both sources; it did not reproduce a blanket
rollout catch defect. In the synthetic subset that escaped pressure, the
reduction in rush stress could more than offset the release movement
cost, but the pick rate went up. Don't collapse those trade-offs into a
single bonus or penalty.

Trace the higher-risk short cases before proposing any adjustment. The
four added Daily Five picks all target receiver index 4 (RB); three
were on-target and one was off-target. Their nominal catch windows were
within 2.34 yards of a defender despite the matched release spacing.
All came at the .25 s sample against Cover 1, Cover 1 Robber, or Cover 2 Man. This is a
small, clustered result, not a reason to lower picks or raise catch
rates generally. Next compare the RB's route break and nearest
defender's leverage on those reps with matched other receivers,
opposite rollout sides, and fresh man/zone controls.
