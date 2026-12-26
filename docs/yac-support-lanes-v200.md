# Distinct pursuit lanes for free post-catch support (V6.99.200)

The modeled post-catch fallback sent every unassigned offensive teammate
toward one of two points based on array parity. That is not a football
assignment: linemen and receivers arriving from different sides can
converge on the same location and collide with teammates. The actual
contact solver recorded 901 and 822 same-target free/free contact samples
in independent 1,020-option blocks (846 and 766 closing).

The fallback now derives ordered lanes from actual catch-side positions,
with the existing ±5-yard inner offset and 2.65-yard formation spacing.
Shift the whole group together near a boundary to avoid clipping several
lanes onto the same sideline point. This changes only unassigned teammates
during the existing modeled completed-pass support/spacing branch. Preserve
assigned blocks, actual defender pursuit, carrier decisions, catch/pass
resolution, and the actual contact/tackle kernel. No purchased tracking or
manipulation of catch/outcome odds. Tracking, designed runs, scrambles and
interception returns retain their original branches.

Paired dev/fresh 2,040 diverse pass options: all pre-catch probe receipts
exact. 1,053 completions; team-overlap samples 10,601→6,727 and
10,481→6,528, no deep overlap. Six rounded gains changed from physical
movement (four dev, two fresh), one additional TD in the fresh lab:
actual carrier traveled to the goal with nearest defender 2.56 yards
away instead of being tackled 0.55 yards short. The pre-contact motor
limits were satisfied on both 1,020-option blocks. Contact impulses are
not free motor velocity: all 346 post-contact exceeded-motion rows had
actual sub-.72-yard contact, bounded correction and unit normal. Small
initial OL peak change .878→.897 yd/s is explained contact, not additional
motor acceleration. Neither historical momentum threshold was weakened.

Actual roster dev/fresh 1,440 full rendered passes (three pocket/rollout
directions), 701 completions. All before-catch paths, result and arrival
exact; offensive overlapping pair-frames 3,188→934, normalized rate
.2583%→.0760%, no deep overlaps, 151 plays improved, 39 worse and 511
unchanged. Six gains changed, net -13 yards, all terminal reasons/TD
unchanged; 11 terminal timestamps changed, 1,429 exact play receipts.
283/288 paired CPU agent snaps exact. Changed geometry traces showed
real assignment/contact changes before changed runner terminal outcomes.
96 flag-off fixture sequences exactly reproduced baseline. Separate
5,460 goal-line options, 2,624 completions, 351 catch-plane cases:
903 TD each, zero invalid scoring transitions, all pre-catch receipts
exact. This is modeled football, not validation against NFL tracking.

Actual SF Cover 9 lob to Y at 1.75s: 42→2 offensive overlapping pairs
in 44 YAC frames. Same 27 yards, tackle, EPA +3.4290547, catch, elapsed
time. Actual standard 320 and resident skinned 390 touch tests both
pass Freeze, every 15 Film alternatives and Next Snap. Four worker
fixture cases (GB, SF, BUF, KC) include rollout and pocket, verify before
catch, exact play, actual spacing and flag-off controls.

Worker/parity/transactions/reference, option, off-ball settle, deep
and rollout hands, YAC carrier momentum, interception support, Film
arrival, EPA, QB comparison, run contact receipt passed. Existing V199
historical catch and team-YAC peak assertion still fail at the same
checks. Historical V90 goal-line comparison requires old Git objects
not present in shallow checkout; new independent current goal-line
invariant checks passed instead. No old expectations changed.
Native iPhone render-rate and broader animation/coverage realism are
not claimed solved.

The final optimization computes the team's bounded lateral center once
per frame and uses indexed lane offsets. Verified 1,440 matched
play receipts and 288 CPU snaps exact versus the unoptimized candidate,
plus 16 complete player and ball frame arrays exactly equal.
1,152 actual roster designed runs (six concepts, both directions,
dev/fresh) remained byte-identical to V199 incl. run receipts;
all recorded terminal wraps inside the existing physical radius.
Separate actual pass-contact audit covered 1,440 modeled pass sequences
with 734 recorded wrap events and zero outside the actual tackle radius.
A paired 128+128 Node full-replay timing check after optimization gave
median 25.38→25.14 ms, p95 38.03→44.94 ms, max 84.32→68.55 ms.
This is offline workload timing with noisy tails, not evidence of
improved native FPS. No renderer draw work was added. Actual 390
skinned-team field-scale frames were captured during the same YAC tick.
Isolated post-catch compute across 675 paired modeled completions
(AB/BA, GC between jobs) median 1.382→1.368 ms, p95 5.081→4.440 ms;
no extra active-play rendering work and no native-device inference.
