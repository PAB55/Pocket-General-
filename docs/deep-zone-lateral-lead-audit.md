# A narrow pre-throw lead for the receiving third

After the [route-only test](deep-zone-route-only-audit.md) showed that
removing the post-release response was counterproductive, this tests
one specific pre-release geometry hypothesis. Keep the assigned
defender, all speed/acceleration limits and depth targets, and the
post-release logic. For an assigned Cover 3 deep defender only, watch an
already qualified 10–24-yard receiver moving across the defender's
entry boundary at >=4 yd/s with at least as much lateral as downfield
movement. Within four yards of that edge, use the existing delayed
receiver observations to lead laterally by 0.20 s, max 1.5 yards, inside
the defender's established bounds. The gate doesn't know the actual
throw recipient, intended destination, or ball result.

Test a fresh seed, 48 fixtures per shell, both orientations and the
modeled longer pockets. The straight vertical and all Cover 4 choices
must match exactly. Check fixed release, trajectory type, placement
roll, depth, pressure, timing, and execution chance. Classify short
flat controls from the original release-time geometry and compare their
outcomes without reclassifying after treatment.

```sh
node scripts/deep_zone_lateral_lead_audit.cjs 654157 48
```

## Result: no material improvement

Across all 15,330 paired throws in 192 fixtures there were zero outcome
changes, including 1,782 short, clean, open-flat controls. Cover 4 and
straight verticals kept exact stock receipts. Across the 762 treated
Cover 3 crosser selections, catches held at 449 and picks at 12. The
receiving safety gap on 613 common uncontacted, on-target, direct
attempts had median change 0.00 yd and a 10th–90th percentile interval
of -0.074 to +0.036 yd, candidate minus stock. Nearest-defender
results were similarly negligible (median 0.00 yd,
10th–90th -0.074 to +0.019 yd).

Do not ship. After two targeted mechanism tests, pause generic
reaction or anticipation tuning. The next evidence of value is a
pre-release path/role diagnosis on varied game layouts: distinguish
lateral alignment, depth cushion, and initial velocity when the third
takes over. No claim about NFL catch rates, or changes to the game or
worker.
