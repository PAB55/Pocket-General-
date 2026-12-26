# Open-field free arm for actual ballcarriers (V6.99.202)

The standard and helmet presentations previously tucked both arms for
every carrying frame, even a receiver or back running in the open.
The weighted 3D rig retained its right-hand ball grip, but disabled all
enhanced free-arm gait for the owner. That guard is correct for the
ball-bearing arm, the exchange, catch, tip, contact and tackle. It
remains intact; a separate, presentation-only envelope frees only
the unoccupied left arm after a confirmed non-QB skill carry.

The new envelope uses the existing causal possession/catch clock
(.32s protected, .16s fade), observed current opponents (3–5yd
clearance), pace and plant. A tackle retains its existing .24s
pose envelope plus .16s fade. No effect on QB two-hand holding or
mesh, failed catch, receiver reach, actual ball/possession/contact,
nearby opponents, tackles, reduced motion or underlying simulation.
Standard sprite and helmet use their existing ordinary arm swing
interpolated from the existing two-hand tuck, only on the left.
The weighted rig uses the same ground-synchronized free-arm solver
for that arm, with the conservative existing .145 swing and .12
rig-unit maximum correction. No extra shoulder articulation while
holding the ball. Right palm, right arm, both shoulders, feet, roots,
torso, and ball anchor remain byte-identical.

Actual frozen roster modeled dev and independent third holdout:
334+315 completed carrier clips (catches, handoffs and interceptions),
43,943 owner frames, 6,486 eligible frames; 37,457 protected unchanged.
At stable forward moving samples, grounded foot/opposing left-arm
agreement 1,650→1,774 of 2,867 and 1,486→1,572 of 2,510, respectively.
Not motion capture or a solved locomotion system. Open hand/elbow
p95/p99 improve in both blocks; global worst unchanged. Open hand peak
.10611→.10646 and .11436→.11314; open elbow peak .09038→.09705 and
.09202→.09458 rig units. Increases are below the pre-registered .01
rig-unit sub-quarter CSS pixel tolerance at 390 field scale. Actual
guard-transition correction max .002362. The first full free-sprint
variant was held for larger open-motion tails; not shipped.

Actual left-arm mesh clearance ray-envelope proxy, not a complete
intersection or biomechanics proof: dev/third 6,482 candidate changed
poses, >.025 torso sample counts 2,445→1,736 / 2,114→1,589, maximum
.04525→.05672 / .04520→.05536, within predeclared existing .012
tolerance; 71/43 individual new >.025 samples, no helmet-area
arm samples. All 233,352 non-left-arm affine rows exact. Separately
100 actual resident GPU frame palettes, 2,196 actors, 97,929
non-left rows exact, 711 left rows changed; silhouettes, actors,
streams/triangles unchanged. 600 paired CPU prep timings median
.273→.282ms, p95 .501→.503ms, not native-device FPS.

Actual LAR Cover 4 Y lob at 1.75s gained 46 yards, EPA +2.9548142,
same contact and all air/YAC frames; six paired sampled timepoints
on standard 320, resident weighted 390 and helmet 390 after real
swipe: left-hand endpoints changed, right palm/arm, other limbs and
world anchor exactly preserved; Freeze, all 15 Film alternatives
and next snap passed. Separate real SF RB carry near tackle on
helmet 390: all three sampled arm poses unchanged, 17yd gain and
EPA +1.9501578 exact. Five actual worker fixtures include handoff,
rollout, interception, open catch, and protected short run.

Existing free-arm gait/decision/failed-pass/motion/refined-motion/
ground gait/layer/rendered/sprite/causal balance/worker parity and
QB comparison tests passed. Historical arm-retarget test still
fails on exact V201 at the same elbow-ground assertion with
identical metrics; no old expectations altered. Historical
arm-twist/handoff-continuity/sprint-girdle comparisons require
their original external baseline checkout, not supplied here.
Worker bytes unchanged; native iPhone performance and broad
player-animation realism remain outstanding.
