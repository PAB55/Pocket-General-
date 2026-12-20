# V6.99.36: what the game labels a drop

Collected the five Daily Five presets for December 14–20 in touch Chromium
(390 × 844), using the live V6.99.36 HTML and its byte-matched worker. Replayed
0.82, 1.19, 1.55 and 2.07-second releases for every available receiver and pass
type. This is a grid of modeled alternatives, not real player attempts or a
representative NFL sample. Compared every diagnostic result with the
unmodified worker to confirm the extra telemetry did not affect it.

| Case | Daily Five | 64 separate synthetic setups |
|---|---:|---:|
| All available alternatives | 2,040 | 3,600 |
| Short, clean pocket, open at release | 606 | 782 |
| Incompletions in that subset (excluding picks) | 222 | 365 |
| Defender within 3 yards of receiver at recorded attempt | 143 | 289 |
| Off-target, without recorded defender contact | 21 | 21 |
| Undeflected, centered and wide-open misses | 6 | 6 |
| Engine drop labels outside that centered/wide-open definition | 5 | 0 |

Open means at least 3 yards of defender separation at release; short is
0–18 yards; clean pocket requires at least 2.5 yards of QB pocket space as
measured by the probe. The tighter routine-catch audit window uses 4.5 yards
of defender separation, no more than 0.85 yards of horizontal reach and
1.15–2.30 yards of height, and is a diagnostic definition, not the rules of
what counts as an NFL drop.

The four high-ball drop labels averaged 2.534 yards of height. Repro:
Dec 14 snap 5, SHALLOW, RB lob at 1.19s; no aim error and 5.47 yards of space,
but ball height 2.55 yards. The reducer calls it a drop because horizontal
reach and separation qualify; it does not check height in that label.
The other non-routine drop label had a defender 3–4.5 yards away.

For 546 on-target, no-contact Daily Five choices with both direct-catch
attempts recorded (plus 684 synthetic), modeled and resolved attempt time,
reach, height, and separation matched. Conversely, 7 actual placement
incompletions had 4.5 yards or more in the on-target projection. Five of those seven never produced a direct catch attempt. For example, the RB touch
in Dec 14 FLOOD at 1.19s projected 7.29 yards of space, but missed its aim
by 2.56 yards and never reached the receiver. The projected window is useful
for judging the read, not proof that the actual pass was catchable.

Next: test more specific player-facing high-ball or low-ball wording for
these recorded attempts, without changing any catch or interception odds,
play-state results, grading, EPA or replay timing. Do not retune ball physics
from the label mismatch. This audit has no production gameplay changes.

## Reproduce

Use a V6.99.36 checkout as the asset root. Mount matching Chromium libraries
locally if necessary.

```sh
AUDIT_ASSET_ROOT=/path/to/v6.99.36 AUDIT_SETTLE_ASSETS=1 CHROMIUM_PATH=/path/to/chromium \
  python scripts/open_pocket_daily_inputs.py >/tmp/daily.json
node scripts/open_pocket_catch_geometry.cjs /tmp/daily.json
node -e 'const {fixture}=require("./scripts/open_pocket_audit.cjs"); console.log(JSON.stringify(Array.from({length:64},(_,i)=>({...fixture(i,721319),day:"synthetic",snap:i}))))' >/tmp/catch-synthetic.json
node scripts/open_pocket_catch_geometry.cjs /tmp/catch-synthetic.json
```
