# Cover 2: which route holds the receiving safety?

Run `node scripts/cover2_vertical_conflict_audit.cjs` from the checkout. Seeds 550481 and 816273 repeat the earlier crossing fixture; seed 939457 is an additional seed for the same fixture family, not a new concept. Each seed has 20 paired variations, mirrored equally. The slot's route, the flat outlet, both safeties, rush and protection are unchanged. Only receiver #3 on the receiving side switches from a go route to a five-yard shallow route. Both arms probe the slot and flat at 2.55, 2.95, and 3.35 seconds, all three throw types. Paired releases require both simulations to permit the throw. These are synthetic engine cases, not NFL observations.

## Results on the default assignment logic

| Seed | Paired deep crossings | Both arms with four reviews | Receiving safety acquires slot, go → shallow | Slot completions / throws | Slot interceptions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 550481 | 15 | 5 | 0 → 15 | 55 → 51 / 105 | 1 → 6 |
| 816273 | 16 | 5 | 0 → 16 | 68 → 62 / 120 | 0 → 3 |
| 939457 | 16 | 4 | 0 → 16 | 58 → 56 / 114 | 1 → 3 |

The pattern replicated on both sides. The optional joint matcher had the same acquisition counts, although the detailed crossing traces differed in 24 cases. In all 47 paired crossings the receiving safety stayed on the go route for the observed window when it existed. Without it, the safety acquired the crossing slot in or before that window in all 47; the result also holds for the 14 with four full reviews. Assignment does not mean tight coverage: the safety was still roughly ten yards from the slot at the first observed acquisition around the crossing. Across the 339 slot throw pairs, 285 were open at release by at least three yards in both arms. In the seed-level reports, mean nominal arrival gap for mutually measurable attempts fell between 0.67 and 0.99 yards when the go was removed. The flat route was unchanged but neighboring defensive assignments changed, so flat throw outcomes are a scope check, not an invariance requirement: completions fell from 135 to 106 out of 339 and interceptions from 19 to 17.

This resolves the tested ambiguity: a competing vertical explains the missing Cover 2 handoff in these fixtures. It does not establish that all deep coverage is correct or that the safety's distance matches NFL tracking data. Keep default gameplay unchanged. A useful next realism check is whether repeated short open-pocket misses show a catch-point or placement mismatch in actual gameplay traces, rather than making a global coverage change based on one designed concept.
