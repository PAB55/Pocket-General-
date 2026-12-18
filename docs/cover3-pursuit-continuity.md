# Cover 3 pursuit continuity: did not qualify

Reproduce with `node scripts/cover3_pursuit_continuity_audit.cjs`
and separately with `--known`. On a frame that narrowly misses the
existing reach test (by at most .16 yd), the model may retain the
pursuit target for up to six frames since the last strictly eligible
frame. Eligibility still requires the same defender and inferred
receiver; an extended frame cannot restart the window. Ball contact,
speed, initial eligibility, and catch odds were left unchanged.

The effect on the withheld synthetic split was zero: 642 of 1,108
fixed deep throws completed in either arm; seven interceptions in
either arm. All 4,007 shorter fixed outcomes and all 140 CPU outcomes
matched. The 58 non-preview and Cover 2 probes matched exactly.
No completed open read was lost. Multiple throws from one lineup
are not independent. In the diagnostic replays, continuity reversed
one of four pursuit-dependent regressions with the rejected early
drop enabled; it did not change any of the five current-build outcomes.

No reason to ship this change or widen the cutoff based on the known
replays. Before adjusting pursuit again, benchmark defender position
and heading at release against held-out charted tracking. Use any
tracking that ends at release only for that pre-release benchmark.
