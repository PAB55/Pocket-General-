# Downfield tip-drill interceptions

Previously a defender's tip immediately ruled out any catch, even while the rebound was visibly airborne. This first narrow rule checks whether a second coverage defender can reach the existing rebound path after reacting. It is not a global interception boost.

- Only a coverage defender's downfield tip (at least 4 yards past the line) is eligible in competitive, modeled play. The original tipper is excluded. Batted passes at the line, receiver drops, tracked plays and beginner modes are unchanged.
- Nearby secondary defenders start at their actual positions at the tip with their current momentum. They can react after a short delay; the single earliest reachable attempt must be inside the boundary and in the air at a playable height. The receiver and initial deflection path are not moved to create the opportunity.
- One secure-or-miss attempt. A secure produces an ordinary interception and return. A miss stays incomplete. Film Room's **View tipped interception** jumps to the recovery, not the first tip.
- The pre-throw model uses the same reachable secondary branch: it moves only part of the forecast tip probability into interception probability, and does not increase the catch or first-contact probabilities.

Run `node scripts/tip_drill_test.cjs` for same-seed comparisons and replay/possession checks. Real NFL play-by-play and FTN charting used elsewhere do not consistently say who could reach a rebound or report the rebound trajectory; the simulated secondary-catch odds are a conservative game rule, not calibrated NFL tip-drill rates. This slice does not model offensive teammate catches or every kind of tip.

The [matched test receipt](../data/benchmarks/tip-drill-audit.json) contains 13,140 available throws, 458 initial defensive tips, and 232 qualifying downfield tips. Thirty-two produced a reachable second attempt, six were secured, and all six ran through the physical return replay with the correct defending owner. Direct picks and first contact were unchanged. Total simulated picks changed from 505 to 511 in this matrix, not a projection of NFL frequencies.
