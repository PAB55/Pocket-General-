# What makes the first rollout outlet unavailable?

Baseline V6.99.31. In the existing rollout trace, log the two short
styles at each frozen release (.35/.55/.70/.85/1.05 seconds after the
command). Preserve the original viability thresholds and record every
failed constraint, not just the first. “First failure” is a consistent
reporting order: missing option, out of the short depth band, no modeled
catch path, too little arrival separation, too much interception risk,
then insufficient forecast catch probability. It is not a causal label.
A low catch forecast often co-occurs with separation and lane failures.

Only summarize setups in which the assigned outlet never qualified.
Count separately whether another receiver offered a viable short throw
within the same five samples. Do not use realized catches to rank reads.
The rollout decisions are simulated on browser-origin setups, not
real player or NFL outcomes.

## Synthetic comparison

Of 108 frozen setups, 28 had no qualifying assigned outlet. Another
short receiver qualified in 27 of those 28, including 25 by 0.70s.
Of the 280 assigned-release/throw-style combinations in those 28 cases,
258 failed first on arrival separation, 14 on catch odds, 6 on depth
and 2 on interception risk. Arrival separation and forecast probability
frequently failed together; 14 odds failures were the only failed gate.
No global catch or route change follows from those zero-safe-outlet
counts alone.

## Browser-origin Daily Five comparison

Six of 25 sampled setups had no qualifying assigned outlet at any
release. Five still offered a different safe short receiver within
0.70 seconds. The one exception was SHALLOW / Cover 0 blitz (Dec 14,
snap 1). For the 60 assigned bullet/touch options in these six cases,
47 failed first on arrival separation and the other 13 failed only on
catch forecast; every option had a modeled catch path and was in the
short depth band. Two of the contested options also exceeded the risk
cutoff. This does not establish whether 2.5 yards is an NFL-calibrated
boundary or whether any individual incompletion was wrong.

**Decision:** Do not make the default outlet artificially safe or favor
another receiver just because the initial outlet is covered. Next audit
the specific no-short-option SHALLOW blitz: whether risk reflects the
actual play's leverage, and whether another football-valid response
(e.g. a medium window or throwaway) remains. Keep the normal rollout
and release untouched meanwhile.

```sh
python scripts/rollout_pressure_daily_inputs.py >/tmp/rollout-inputs.json
node scripts/rollout_first_outlet_trace.cjs /tmp/rollout-inputs.json >/tmp/rollout-trace.json
node scripts/summarize_rollout_outlet_blockers.cjs /tmp/rollout-trace.json
```
