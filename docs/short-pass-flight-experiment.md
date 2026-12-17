# Short-pass flight experiment

The live engine currently imposes a 1.08 s minimum on every lob, even at very short range. Catch resolution uses both the approaching ball and moving defenders, so lowering catch difficulty by hand cannot distinguish a genuine closing window from a flight-time artifact.

## Frozen before running

- Development uses open-pocket fixtures 278181 and 315615; evaluation uses new route combinations, formations, personnel, weather, and four coverages (Cover 1, Cover 2, Cover 3, Cover 4) from the diverse lab. Each arm sees identical inputs and releases. The fixture distribution is not NFL or human-play frequency.
- Flight arm: for lobs only, ease the 1.08 s floor to 0.84 s from 25 to 12 yards of horizontal release-to-aim distance, using the legacy 1.08-second aim as the distance reference. Restrict to throws pinned to the old floor and keep the original if the recomputed trajectory is not shorter. The first blanket change shifted the intercept solver’s search grid and failed the unchanged-throw check; this guard corrects that before evaluation. Do not touch catch odds or the ball trajectory law. Reference distances outside the effect window retain the original kernel.
- Coverage arm (diagnosis only): add 0.12 s before the existing post-release pursuit reaction; preserve pre-release coverage and physical speed. Cross both arms to measure interaction. The delay is a sensitivity probe, not a measured NFL parameter.
- Before considering production: exact baseline equivalence for unchanged throws, sack clock and pre-release geometry; passes must retain usable distinct styles; flag any new modeled picks or easy-lob bias, and report open / tight and depth splits rather than trusting overall completion rate. A shorter flight is not promoted solely because more passes complete. Compare separately against observed release-to-arrival evidence before calling the result NFL-calibrated.

## Follow-up: a catchable ball still closing

Keep flight and pursuit exactly as shipped. Test a single-frame wait only on otherwise eligible clean throws with receiver-to-ball reach above 1.05 yards, at least 3 yards of defender separation, and a prediction of a centered ball (reach <= 0.90 yards, gain >= 0.20 yards) on the next live physics tick. Require both ball heights within the contact zone and use the actual next frame for the catch; normal defensive contact still resolves first. Preserve the same catch RNG and probabilities. Consider promotion only if the new holdout shows no lost routine completions, no new modeled picks among the affected clean throws, and a repeatable benefit not concentrated in the prior example. The first held-out split informed this experiment and is not a fresh validation split.

## Results and release decision

| Arm | Development | Held-out |
| --- | --- | --- |
| Short lob only | 522 → 531 completions; 51 → 48 interceptions | 961 → 970 completions; 82 → 80 interceptions |
| Defender delay only | 522 → 534 completions; 51 → 40 interceptions | 961 → 950 completions; 82 → 65 interceptions |
| Both | 522 → 535 completions; 51 → 36 interceptions | 961 → 963 completions; 82 → 65 interceptions |

3,240 matched candidate throws across the two splits. The flight arm affected 543 lobs; bullets, touch passes, and 30+ air-yard throws were identical under this treatment. It introduced no touch/lob travel crossover. The reproduced slot lob was 160 ms shorter but still incomplete: the catch attempt moved 150 ms earlier, yet the defender was 1.76 yd from the receiver instead of 1.87. A shorter ball flight does not preserve the exact receiver cut or catch geometry. On throws classified clean/open at release (at least 3 yards of separation and 2.5 yards of modeled pocket space), the flight treatment lost one completion and added two picks in development; it added three completions and changed no picks in holdout. The global defender delay substantially reduced interceptions but did not improve held-out total or clean-lob completions.

The one-frame receiver guard was then tested against a fresh split of 1,920 candidate throws. It changed diagnostics on 38 throws and changed no catches or picks (958 and 74 respectively). Not promoted. None of these variants alters live physics; the harness compiles local shadow kernels only.

## Next evidence required

An engine-level target should be a distribution of horizontal QB-to-ball distance vs actual flight time, plus defender movement from release to arrival conditioned on initial heading, speed, and cushion. Air yards from the line and snap-to-release time do not substitute for either. The NFL's [2026 Big Data Bowl](https://www.kaggle.com/competitions/nfl-big-data-bowl-2026-analytics) is directly relevant but its [data page](https://www.kaggle.com/competitions/nfl-big-data-bowl-2026-analytics/data) lists CC BY-NC; no raw data was acquired or packaged for the app. Published [tracking research](https://link.springer.com/article/10.1186/s40537-026-01416-6) supports explicitly separating defender approach by initial direction and speed. It does not calibrate these game parameters. Use legally cleared observations for absolute targets; before then, work on traceable mechanics and retain the existing weights unless the isolated change improves both precision and play.
