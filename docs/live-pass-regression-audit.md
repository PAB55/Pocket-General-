# Live passing regression check · December 19, 2026

Compared the V6.99.29 worker with b63096a, before the rollout cache and recent presentation changes. Fixed releases at 0.82, 1.19 and 1.74 seconds; compared actual and forecast geometry, cause and outcome.

* Four-coverage pocket/rollout matrix: 252 paired probes, 3,585 throws, zero changes.
* Shipped Daily Five decks for Dec 17–19 from the browser at 390×844: 15 pre-snap inputs, 45 paired probes, 645 throws, zero changes.
* Within 178 Daily Five pocket throws to receivers open at release (>=3 yd separation, >=2.5 yd pocket space, 0–18 air yards): 93 completed, 36 difficult incompletions, 28 contested incompletions, 6 labeled drops, 7 placement misses, 5 deflections, 3 interceptions. In the stricter arrival sample (on target, >=4.5 yd defender separation, <=0.74 yd reach, 1.15–2.30 yd height), 3 drops in 31 attempts. Correlated samples, not NFL drop-rate estimates or real iPhone tests.
* Reproduction: Dec 17 Daily Five #3, Quick Game, Cover 3, Slot bullet at 0.82s. Defender distance grew from 4.56 to 8.73 yards. Ball was 0.62 yards from receiver at 1.96 yards high. Simulated catch probability 93.57%; true recorded drop.
* Relaxed early routine catch recheck: one retiming across 8,040 synthetic throws, no outcome changes. Wait for open high lobs to descend: two retimings in 645 Daily Five throws, none in 4,215 fresh synthetic throws, no outcome gains. Not shipped.

Do not roll back presentation or globally increase completions based on these results. Next: test defender closing timing on short/intermediate throws and expand the sample of verified wide-open arrivals. Separately, evaluate a narrower routine-catch adjustment only with pressure, contested, and long-pass controls. No production changes for this investigation.
