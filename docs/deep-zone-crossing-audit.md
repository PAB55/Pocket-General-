# Deep zone crossings before the whistle

This follow-up changes only the research fixtures. A slot stems to
10 yd and takes a diagonal crossing route; its matched control
continues vertical. Both have outside vertical threats and the same
short flat route. Run both field orientations against landmark Cover
2, 3 and 4, before the actual simulated pocket closes. Use the delayed
positions consumed by the coverage solver to identify the midpoint
crossing, then track which safety carries the receiver and whether
the receiving safety is already assigned to another route. Distinguish
early adoption, direct handoff, a gap, and an abbreviated trace before
the whistle. The physical defender-to-receiver gap uses contemporaneous
positions, not the delayed recognition point.

The simulation worker and browser remain byte-identical to V6.99.36.
Only the test's instrumented copy exposes the internal review frames.
Default and joint coordination are paired at 2.55, 2.95, and 3.35 s,
all styles on the crosser and on the same flat. No assignments are
inferred from the sampled interceptions.

```sh
node scripts/deep_zone_crossing_audit.cjs 550481 30
node scripts/deep_zone_crossing_audit.cjs 816273 30
```

## Results

The design exercised 53 deep boundary crossings across two seed
blocks. Straight verticals had none. The joint matcher produced
the same summarized handoffs, crosser/vertical catch and pick counts
on 738 matched target choices, and clean-short-flat completion totals.

| Shell | Live crossings | Direct handoff | Already carrying before crossing | No new owner in observed horizon |
| --- | ---: | ---: | ---: | ---: |
| Cover 2 | 15 | 0 | 0 | 15 |
| Cover 3 | 19 | 5 | 14 | 0 |
| Cover 4 | 19 | 16 | 0 | 3 |

All 15 receiving Cover 2 safeties stayed assigned to another live
threat; 11 had fewer than four post-crossing review instants before
the clip or pocket ended. In one full trace the source safety stopped
carrying an approximately 16.6-yard crosser at midfield while the
receiving safety stayed on the outside vertical for all four
reviews. That is a two-threat bind, not evidence of a broken
one-to-one matcher. All three unhanded Cover 4 examples were
time-censored. Cover 3 often assigned the route to the receiving
third early; its new owner's mean physical gap was about 8.9 yd
when observed, versus 3.3 yd in Cover 4. Early assignment does not
mean the player has reached the lane and these are not measured NFL
coverage rates.

Keep the default. Next isolate the Cover 2 bind by holding the
crosser fixed and replacing only the receiving-side vertical with
a shallow route. Keep the vertical-stress arm as a control; judge
both the defender target and the crosser's physical arrival window.
