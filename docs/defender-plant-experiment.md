# Defender foot plant after release: shadow test

**Frozen before the comparison:** after the existing reaction delay, a coverage player moving at least 5 yards/s and facing at least 120° away from their pursuit point can brake in place of trying to redirect at full speed. The plant uses the existing 18 yd/s² acceleration cap and releases the defender as soon as the predicate clears. This is a simplified test of the movement rule, not a measured NFL parameter. Do not edit pre-release responsibilities, ball speed, player reaction delays or catch probabilities. Keep targets, pressures and sack clocks identical. Compare a fresh 64-scenario diverse split with fixed releases at 1.25 and 1.75 seconds and 15 counterfactual throws at each legal release. Report actual changes, turnovers, incompletions, and sign of paired catch-window change; do not deploy a blanket offense boost or behavior with no measurable changes.

## Result

1,920 matched throws. Completions 960 → 962 (nine gained, seven lost); interceptions 104 → 107; off-target count 143 in both. The 167 clean/open lobs stayed at 102 completions and seven picks, and mean separation across paired catch attempts fell from baseline by 0.043 yards for those lobs. Flight, release geometry, and sack timing were identical. The fixed-angle plant is not a candidate for production: it did not improve the targeted catch-window problem. Next compare actual acceleration and turning by starting heading and measured defender movement; do not repeat global reaction-delay tuning.

Reproduce: `node scripts/short_pass_timing_audit.cjs plant`.
