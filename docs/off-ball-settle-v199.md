# Stationary off-ball receivers during pass flight (V6.99.199)

After release the generalized follower maintained a nonzero through
speed even if a non-target receiver's already modeled route remained
at exactly the same landmark across consecutive samples. This made
seated receivers wander and reverse instead of staying ready. The
correction is limited to an unblocked, non-target modeled receiver
whose planned landmark is unchanged for two preceding 60 Hz samples,
whose observed position/velocity is already within the existing
ordinary-route stopping envelope, and whose next bounded step fits
the existing route bounds. Use the same receiver braking helper;
do not snap the position, change the target receiver's pursuit, alter
a moving receiver, or change catch/pressure/contact formulas. Tracked
trajectories and existing disabled settle flag are untouched.

Actual modeled roster dev/fresh (48+48, three pocket/roll directions,
four release times and all eligible receiver/trajectory alternatives):
3,857 matched stationary windows, 2,713→42 direction reversals and
376.66→2.60 simulated yards of unnecessary travel. Every matched
window reduced or retained its travel; peak observed departure
from the landmark and speed decreased in both sets. All 16,560
feasible throw alternatives retained exact outcomes, contact and
availability, 16,558 byte-identical full probe receipts, two small
diagnostic differences without changed result. Flag-off reproduced
baseline on 96 sampled full probe jobs. Additional 1,440 complete
rendered pass/return/YAC sequences had identical result, gain,
arrival, terminal time and scoring outcome; 288 CPU snaps byte-exact.

Actual DEN Cover 2 Man touchscreen: X/Slot/Y/Z/RB receiver labels,
Z lob release 2.75 s, non-target H's observed in-flight travel
2.7867→0.00259 yards and 14→0 reversals; exact attempted catch,
result, gain, EPA and 181 air frames. Both standard and real resident
full-team 3D verified on phone-size layout, freeze, Film Room all 15
and Next Snap. Four exact actual roster fixtures include completed
passes with YAC and incompletions, retaining pre-release trajectory,
pass result and gain. This corrects a distinct physical visual
continuity defect without manipulating catch odds or providing a
native FPS or NFL tracking claim. The broader slow-cut gait problem
remains open.

Regression caveat: the existing team-YAC momentum test fails its peak
velocity-step limit on both V198 and V199. Paired 510-option execution
(255 completions) found identical peak velocity jumps for all four
roles (RX 1.979, OL 1.624, CV 2.440, RU 1.750 yd/s) and identical
outcome-change counts for that test's separate momentum toggle.
The existing historical current-catch fixture also fails on V198.
Neither expectation was weakened or removed. The separate YAC momentum,
interception support, worker parity, Film Room, deep/rollout catch and
QB-style regressions passed.
