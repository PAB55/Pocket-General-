# Cover 3 early depth: rejected

Run `node scripts/cover3_early_bail_audit.cjs` at this checkout.
The candidate temporarily gives the outside third more depth in
response to a wide receiver's sustained vertical movement. It uses
delayed position samples, not the play name, the eventual break,
or where the QB throws. The candidate has an eased onset and exit.
This is a script-local experiment; the shipping worker is unmodified.

On two fresh seed splits, 312 lineups and 781 matched fixed 30+ yard
throw options produced 470/781 completions under the shipped preview
versus 475/781 with earlier depth. Corner routes went 100/154 to
102/154; posts stayed 11/20. Deep CPU results went 12/22 to 13/22
when grouping by the baseline target depth (not enough CPU deep
throws to make a rate claim). Deep picks were unchanged, 5 to 5.
No completed clean-open read was lost; 2 of 3,149 sub-30-yard
outcomes changed, including an additional interception. All 44
non-preview and Cover 2 control probes matched exactly. Multiple
throws from one lineup are not independent.

The improvement gate failed; do not ship the movement change.

On the five changed deep throws, turning off only the preview's
extra in-flight pursuit made both arms complete on four; the fifth
still differed. This shows the measured loss usually interacted
with the preview's existing pursuit, but does not identify which
pursuit eligibility check failed. Next isolate that check on these
five replays before adjusting movement again.
