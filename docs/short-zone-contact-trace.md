# Why the release-gated short-zone break created picks

Offline follow-up to the [open-release audit](short-zone-open-release.md).
The same 4,140 V6.99.38 Daily Five choices are replayed with outcome-neutral
tracing. The trace asserts that its unmodified-control outcomes, probabilities,
and contact diagnostics still match the untouched worker precisely. The script
records the relevant defender's body gap to the ball, down-flight lead and
cross-flight offset, speed, approach aim, and modeled time to arrival at the
same moments in both arms. The relevant defender is the recorded contact actor
if any; otherwise it is the nearest defender to the receiver in the completing
arm at the recorded attempt. This is analysis only, not a new selection rule.

## Seven newly created picks

All seven had the same ball and receiver positions between arms through first
contact. At the candidate's contact frame, each relevant defender's body had
closed from outside the 1.05 yd cutoff in live to inside it in the candidate.
Five of seven had **no prior opportunity for that defender in the live arm**;
the other two are same-defender tips moved 83 and 50 ms earlier into a pick.
These are not new random rolls on unchanged trajectories. Contact speed was
higher for all seven, though the nominal maximum speed, acceleration formula
and underlying possession rolls were unchanged.

| Simulated fixture | Live result | Gap at candidate's pick frame, live → candidate (yd) | Speed, live → candidate (yd/s) | Time until intended arrival (s) |
| --- | --- | ---: | ---: | ---: |
| Dec 25 snap 4, Quick Game touch | catch | 2.52 → 0.82 | 1.50 → 6.46 | 0.12 |
| Jan 1 snap 2, Stick lob | same-defender tip | 2.44 → 0.83 | 6.01 → 8.22 | 0.16 |
| Jan 3 snap 1, Curl Flat lob | catch | 2.69 → 0.85 | 1.07 → 6.21 | 0.18 |
| Jan 4 snap 2, Quick Out lob | incomplete | 2.75 → 0.76 | 0.42 → 4.70 | 0.12 |
| Jan 4 snap 2, Quick Out touch | incomplete | 2.09 → 0.93 | 1.15 → 4.02 | 0.08 |
| Jan 6 snap 3, Double Out lob, 0.82 release | incomplete | 2.86 → 0.64 | 3.60 → 6.88 | 0.16 |
| Jan 6 snap 3, Double Out lob, 2.07 release | same-defender tip | 1.85 → 0.43 | 4.43 → 8.26 | 0.22 |

The observed pursuit's rolling aim moved defenders toward the arriving ball
rather than keeping their body around the final receiver window. This cuts
both ways: away from the receiver on gains, but into the flight lane on new
picks. The candidate aim can pass beyond the initial aim coordinate when
little time remains; a short projection horizon is **not** a guarantee that
defenders move less or get to the flight lane later.

## Matched gains and losses

All 57 new catches and six lost catches had paired defender geometry at the
comparison frame and before it. At one frame before the anchor, median
body-to-ball distance moved 1.39→3.26 yd among gains and 3.16→1.59 yd
among losses. When both trajectories reached a receiver catch attempt, median
receiver separation moved +2.20 yd among 46 gains and -0.46 yd among three
losses. The remaining cases had no paired direct attempt and are not imputed.
The shared outcome samples overlap (two lost catches are new picks).

An identified pre-outcome check is that entering reach and possessing the
ball are different. Test the **same already shipping opt-in Cover 3
setup/balance formula**, without changing its constants, when an underneath
defender actually used observed pursuit. It uses the prior two frame
positions, current ball height and distance, and velocity across the ball.
The removed pick probability becomes tip probability, preserving each
defender's total contact chance. No realized outcome, selected RNG roll, or
next-frame measurement chooses eligibility. This is a research control for
possession security; it does not repair underlying aim trajectories.

```sh
node scripts/short_zone_contact_trace.cjs /tmp/daily.json >/tmp/trace.json
# Collect the new dates from exact V6.99.38 index + worker assets first.
AUDIT_ASSET_ROOT=/path/to/V6.99.38 AUDIT_SETTLE_ASSETS=1 \
AUDIT_DAYS=2027-01-08,2027-01-09,2027-01-10,2027-01-11,2027-01-12,2027-01-13,2027-01-14 \
CHROMIUM_PATH=/path/to/chromium python scripts/open_pocket_daily_inputs.py >/tmp/fresh.json
node scripts/short_zone_setup_control.cjs /tmp/fresh.json /tmp/mixed.json
```

## Held-out setup result

35 browser-origin states from Jan 8–14, 2,040 matched choices. The
1,713 protected choices matched exactly in both variants. On 327
eligible choices the plain observed pursuit created 19 catches, lost
two, and introduced three picks (including one prior completion).
The pre-contact setup control kept the same 19 gains and two losses
but introduced **zero** new picks and removed eight live picks. On
110 eligible baseline-wide-at-forecast-arrival throws it gained one
catch and lost none. Compared with plain observed pursuit, exactly
five outcomes changed, all from picks to incompletions.

The separate mixed synthetic suite (180 states, a distinct seed from
the first stress run) had 9,196 exact protected choices and no outcome
changes in 659 eligible choices. Thus the synthetic result verifies
scope, not a general efficacy claim.

This is a candidate, not a release. It did not fix the pursuit path;
it made possession depend on the defender preparing for contact.
Before promotion, independently replicate on a fresh calendar of
reps with warm-start/motion and real Coach input, and check catch and
pick forecasts and minimum-risk widths. Preserve both halves of the
contact mass, and review the two lost catches individually rather
than relying only on net completions. No gameplay files changed.
