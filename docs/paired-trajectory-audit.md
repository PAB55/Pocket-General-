# Matched bullet, touch and lob audit

Test the current resolver, not candidate tuning. Each unit matches the
same scenario, receiver, release time, and release geometry across all
three trajectories. Depth is style-specific; for the open-short group
every aim must be 0–18 yards downfield, the pocket must have at least
2.5 yards of space, and the receiver must have at least 3 yards at
release. An arrival is wide when the nominal simulated catch attempt
has at least 4.5 yards of separation. This nominal group is defined
without reading resolved outcomes. Style changes the intended lead,
flight, and deterministic rolls; the aggregate is not an estimate of
the causal effect of airtime in isolation or of an NFL catch rate.
Synthetic fixtures are repeated scenarios, not independent games.

Compare all styles before interpreting an incompletion. A receiver
can be open at release and have a tighter or higher attempt on the lob,
but that does not imply bullets are always safer. Direction and
magnitude are checked separately using tight-window, pressure, and
deep-flight controls. No engine or scoring change was made.

## Reproduction

Use the local V6.99.35 Pages assets (only the audit injection changes the
page) and the same worker bytes as live. Capture Dec 1–6 Daily Five
presnap inputs at a fixed 18:00 UTC. Release every available receiver at
0.82, 1.19, 1.55, and 2.07 seconds. Earlier page start timing could
change which hosted scenarios were ready when a snap was prepared;
for audit runs wait for the asset requests to settle before switching
to Daily Five.

```sh
AUDIT_DAYS=1,2,3,4,5,6 AUDIT_SETTLE_ASSETS=1 AUDIT_ASSET_ROOT=/path/to/live-checkout CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/daily.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs");console.log(JSON.stringify(Array.from({length:96},(_,i)=>({...fixture(i,425913),day:"synthetic",snap:i}))))' >/tmp/short-fixtures.json
node scripts/paired_trajectory_audit.cjs /tmp/daily.json /tmp/short-fixtures.json
node - <<'JS' >/tmp/deep-fixtures.json
const {fixture}=require('./scripts/open_pocket_audit.cjs');
console.log(JSON.stringify(Array.from({length:48},(_,i)=>{
 const x={...fixture(i,854021),day:'deep synthetic',snap:i};
 x.s[0]='DEEP SPACING CONTROL';
 x.s[6][0]=[[-23,0],[-23,45]];
 x.s[6][2]=[[8,-1.5],[8,16],[-9,40]];
 x.s[6][3]=[[23,0],[23,42]];
 return x;
})));
JS
PG_AUDIT_RELEASES=2.30,2.65,3.00 node scripts/paired_trajectory_audit.cjs /tmp/deep-fixtures.json
```

## Results

The two asset-settled Chromium collections produced byte-identical
inputs. The 30 Daily Five situations produced 595 complete matched
sets. The table reports counts in **bullet / touch / lob** order.

| Cohort | Matched sets | Completions | Interceptions |
| --- | ---: | ---: | ---: |
| Daily Five, open short | 157 | 102 / 96 / 83 | 4 / 3 / 4 |
| Daily Five, open short and all predicted arrivals wide | 35 | 31 / 31 / 32 | 0 / 0 / 0 |
| Daily Five, open short and all nominal attempts routine | 17 | 15 / 16 / 17 | 0 / 0 / 0 |
| Daily Five, all styles aimed at least 22 yd downfield | 25 | 11 / 8 / 12 | 1 / 0 / 1 |
| Synthetic, open short | 375 | 199 / 164 / 156 | 7 / 11 / 15 |
| Synthetic, pressure | 120 | 62 / 37 / 38 | 3 / 0 / 2 |
| Synthetic, tight at release | 1,302 | 532 / 551 / 486 | 49 / 54 / 85 |
| Designed deep spacing control, all styles at least 22 yd | 279 | 108 / 157 / 169 | 20 / 4 / 3 |

In Daily Five open-short cases, switching from bullet to lob gained 23
catches and lost 42. The same four total picks conceal three added and
three avoided. On the nominal flight, the bullet was wide at arrival
while the lob was not in 29 cases; the reverse happened twice. When
every style stayed wide into arrival, completion totals converged.

Example: Dec 2, snap 2, SNAG against Cover 4, receiver index 1,
2.07 s release. The receiver had 5.76 yd at release. Bullet took 0.36 s
and was caught with 5.79 yd of space at a modeled ball height of 1.92. Lob took
1.08 s, reached an attempted catch with 3.98 yd of space at a modeled height of 2.55,
and was incomplete. Touch completed with 6.44 yd. This is a specific
travel, depth and catch-point interaction, not proof that slower
throws always lose to the defense. No model can calibrate its own NFL
realism from this audit alone.

Decision: no global catch or trajectory adjustment. A useful next
step is to check whether Film Room can show how *this* lane's modeled
arrival changes with trajectory without conflating that forecast
with what actually happened or altering the recorded grade and EPA.
The page and worker hashes matched the already verified V6.99.35.
