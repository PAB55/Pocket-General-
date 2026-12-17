# Pocket closure and individual tackle contact

The previous pocket-close check used only the nearest rusher and one shared wrap timer. A covered rusher could hide a slightly farther free rusher who was also in tackling range. Conversely, the shared timer could count alternating contact from different defenders as though one defender had secured the quarterback.

Competitive modeled snaps now track each rusher independently. A blocker in the lane shields only that rusher. Each unblocked rusher has to sustain his own wrap; leaving range or being shielded causes his clock to decay. An immediate close-body collision still ends the play. The reach and hold thresholds, player coordinates, pass-placement model and tracked NFL clips are unchanged. This isn't a global pass-rush speed or sack-rate increase.

The controlled tests exercise a hidden free rusher, alternating brushes, immediate body contact, and a protected rush. In a reproduced step-up, the earlier release at 2.45s is legal, but a release at 2.48s is a sack because the free rusher has already finished the tackle at 2.47s. Same-seed comparisons use hold-without-release deadlines, not NFL sack frequencies or the probability of being sacked on a throw.

Run `SACK_HOLDOUT=1 node scripts/per_rusher_contact_test.cjs` for the matched normal-physics cases. The paired comparison freezes the previous worker version by Git commit and checks the entire player trajectory as well as the throw/sack boundary.

The [matched receipt](../data/benchmarks/per-rusher-contact-audit.json) covers 480 snaps, including a fourth separately run seed. Four pockets closed one to three simulation frames earlier when a free rusher was no longer masked; 476 deadlines were identical. No cases in this sample moved later or flipped whether a QB who held indefinitely would eventually be sacked. The alternating-contact case is covered by a controlled geometry test, not claimed as an observed rate.

## Sack replay attribution

The contact decision records the rusher's identity in the worker receipt. **View sack contact** in Teach Tape and Film Room freezes that frame and highlights that defender. The 3D lab also uses the recorded defender to animate the tackle, rather than facing the quarterback toward whichever defender happens to be closest. Legacy or tracked sacks without attribution do not display a claimed identity. The tackle label is a modeled rusher position, not an official player stat.

Run `node scripts/sack_contact_replay_test.cjs` for the replay proof: the defender credited with the tackle is not the closest defender in the final frame. The replay and recorded positions preserve that distinction, and legacy clips continue without the added attribution.
