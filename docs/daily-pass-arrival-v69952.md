# Pinned Daily Five pass-arrival audit (V6.99.52)

Gameplay baseline and Pages HTML verified at main 6e1f2b8814c1. No production edits.
Used 80 shipped game states (eight fixed UTC dates, five Standard and five Elite each)
with the settled visible pre-snap formation, the bundled QB settings and loaded calibration.
The worker offered 11,940 candidate throws at 0.72/0.95/1.19/1.50/1.93 s; matched
pocket and right-rollout inputs (roll at 0.48 s) were available in 396/400 pairs.
These are not equally likely player choices or independent real NFL observations.

A release-open probe is on the 0–18 yard depth band, with at least 3 yards each of
receiver separation and pressure gap. Routine attempts are also on-target/uncontested
by contact flag, with at least 4.2 yards of arrival separation, at most 0.85 yards to the
ball, and height 1.1–2.45 yards. The same clean arrival screen with reach above 0.85
is a different cohort. All units are simulated yard positions.

| Group | Pocket | Rollout |
|---|---:|---:|
| Release-open candidate throws | 1,512 | 1,189 |
| Contested misses | 190 | 113 |
| Difficult catch misses | 228 | 216 |
| Routine drops / attempts | 20 / 423 | 10 / 229 |
| Sum of modeled routine miss probabilities | 21.93 | 11.05 |
| Wide-reach misses / open-at-arrival attempts | 13 / 72 | 14 / 93 |
| Deep control choices | 157 | 60 |
| Tight or pressured control choices | 3,060 | 3,138 |

The 30 routine drops are not above the sum predicted by the current catch model.
This is an internal consistency check, not proof the model agrees with NFL receivers.
No catch-floor adjustment. On later work, check whether the ball gets materially
closer a frame or two after wide attempts and whether that could be shown or modeled
without helping contested reads. Keep contact, off-target, pressure and deep controls.

Actual touch-browser examples (went through Film Room):

- Dec 6, second snap, CURL FLAT/Cover 2, receiver index 1, bullet at 1.93 s:
  pocket recorded a drop (5.84 yd arrival separation, 0.71 yd reach, 96.7% conditional
  catch chance), while rollout had a difficult reach (4.44 yd separation, 1.17 yd reach).
  The settled rollout worker input exactly matched the live browser input and catch attempt.
- Dec 8, second snap, SHALLOW/Cover 9, receiver index 2, bullet at 1.50 s: the receiver
  stayed open; both pocket and rollout were difficult reaches (0.98/1.17 yd reach),
  not routine drops. A 3-yard gap at release does not describe the catch itself.

Do not use the raw unshifted preview in place of the settled formation. In the Dec 6
rollout, omitting the actual pre-snap alignment mislabeled a difficult reach as a drop.

```sh
CHROMIUM_PATH=/path/to/chromium python scripts/collect_pinned_daily_for_pass_audit.py /tmp/pinned-daily-inputs.json
node scripts/daily_release_depth_audit.cjs /tmp/pinned-daily-inputs.json > /tmp/pinned-daily-audit.json
```
