# Existing Cover 3 flight preview on unmodified browser layouts

Use the two date blocks from [the V6.99.42 browser arrival audit](browser-zone-arrival-audit.md),
175 distinct snapshots from the actual Daily Five browser selector, no
synthetic route replacements. Replay fixed choices with the shipped
worker, in shadow only. Enable the existing practice-flight preview
using its top-level flags; do not enable scenario-level practice behavior,
which has an independent pre-release corner adjustment. Exact equality
is required for each presnap/post-snap assignment and defender-position
trace up to release, pocket limit, release target, throw style,
off-target flag, pressure, protection release gap, separation, intended
depth, flight time and execution chance. Preserve ordinary stock
behavior for Cover 4 and Cover 3 Sim Pressure.

```sh
node scripts/browser_cover3_flight_shadow_audit.cjs /tmp/daily-v42.json /tmp/daily-v42-later.json
```

## Measured results

4,440 matched throw probes (2,580 reference; 1,860 independent later).
All pre-release traces and throw fields matched. Among 63 plain Cover 3
same-third choices at 30+ intended air yards, 57 are reference and 6 later.
The already-practice-gated pursuit had just two completion reversals and
one INT reversal, concentrated in the reference block:

| Play choice | Stock → preview | Ball contact |
| --- | --- | --- |
| Flood, Dec 14 snap 3, 2.65 s bullet, 37.19 air yd | INT → incomplete | Pick by 6 → tip by 6 |
| Flood, same snap, 3.05 s touch, 49.22 air yd | Complete → incomplete | No contact in either arm; actual gap 4.72 → 2.52 yd |
| Snag, Dec 20 snap 4, 3.40 s touch, 51.08 air yd | Incomplete → incomplete | No contact → tip by 6 |
| Snag, same snap, 3.40 s lob, 51.08 air yd | Complete → incomplete | No contact in either arm; actual gap 7.31 → 0.78 yd |

The indices are simulation defender IDs, not roster identities. The
two contact swaps were thus a tip in place of a pick by the same
defender, and a new tip on an already incomplete pass. There were no
new picks. All four rows were tight at release (<3 yd), even though
some arrived open in stock. All 3,680 short (0–18 air yd) probes were
exact. All 688 genuinely wide controls held their outcomes, including
all 19 genuinely wide deep controls. Two of those deep controls still
had different geometry/forecast receipts. Genuinely wide here requires
clean pocket, open at release, at least 4.5 yd in the projected and
actual direct windows, on target, and no contact. Cover 4 and Cover 3
Sim Pressure were exact. Every one of the 1,860 later-date receipts
stayed unchanged.

This is a sparse browser-layout check, not evidence of replicated benefit
on the independent dates and not a claim about human play or NFL
tracking. Leave the established preview practice-only and opt-in.
Do not promote it in Daily Five gameplay or use these two fixtures to
fit additional thresholds. No main changes, pilot setting changes, or
paid Actions were used.
