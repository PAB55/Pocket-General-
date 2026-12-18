# Cover 3: positioning before release (V6.99.17)

Run `node scripts/cover3_break_trace_audit.cjs` to reproduce. The audit
replays two synthetic seed splits against the shipped opt-in preview,
mirroring the route and varying the depth of the stem, release time,
teammate clear-out, and randomized lineups. An observational hook records
defender assignment and position, and every probe is checked against
the original worker (288 exact matches, including unavailable releases).

Among 30+ yard probes released after the observed turn:

- On corner completions 113/199 had no deep defender at least a yard
  farther downfield than the receiver at release, versus 82/121 of
  non-completions. These are overlapping diagnostics, not a cause or a
  claim that every corner should have top coverage.
- Only 31/199 corner completions had no deep assignment at release.
  Another 11/43 of the post completions had no deep assignment. Posts
  and corners differed in actual 'ahead' geometry and should be tested
  separately. Comparing assigned defenders at the turn and the throw
  did not show completed handoffs between two defenders in either role.
  That comparison does not prove there were no intervening assignments.
- One setup can contribute multiple pass types. Do not treat the
  observations as independent or extrapolate to NFL completion rates.

Next: use same-lineup clearing-route controls and log the outside-third
defender's depth, heading and target-vs-actual displacement when he
has the route assigned. That separates late or shallow positioning
from execution/ball placement before changing any movement rule.
No gameplay, grades, stats, or production assets modified.
