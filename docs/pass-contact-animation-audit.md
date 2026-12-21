# V6.99.37 ball and player alignment at contact

Verified that the production HTML and simulation worker matched GitHub main
(`92040b8c9373`). Run `node scripts/pass_contact_animation_audit.cjs`.
The harness uses 96 deterministic synthetic setups and four release times.
It samples the exact All-22/helmet projection, flight-frame interpolation,
pose and Film Room checkpoint helpers from the live HTML. Instrumentation
exposes the resolved worker event in memory and asserts equality to all 5,400
unmodified probe outputs. This is a renderer-math check, not a screenshot or
native-device playback/performance test.

- **2,612 un-tipped missed catches**: at the recorded attempt, ball height,
  receiver reach, closest defender gap and the selected receiver's reaching
  pose matched the underlying event. 529 were above the 2.30-yard threshold.
  The receiver never carried the ball, and reduced motion suppressed the reach.
- **42 un-tipped misses without an attempt**: no reaching pose was shown.
- **208 un-recovered deflections**: Film Room's contact frame and the projected
  ball matched the recorded hit point. The intended receiver correctly did not
  make a fake catch attempt. The defender who tipped it, however, received
  no event-specific reach pose: 170 coverage defenders and 38 rushers.
- **220 direct interceptions**: the documented interceptor had the catch
  pose. The 16 secured tips were excluded from the deflection checkpoint
  comparison because their Film Room contact shortcut is the later recovery.
  The intended receiver's *missed-catch* pose was absent at the tip in those
  cases too.

Example: fixture 2, QB releases a bullet to receiver 0 at 0.82s. At
1.0033s the rusher is 0.39 yards from the ball and the engine records the
deflection, but the rusher keeps its normal running/blocking pose.
The ball path is right, but nothing on the player shows why it changed.

**Next:** try a brief, defender-only tip pose driven by the actual recorded
defender and timestamp, distinct from catching or carrying. Test both live
and Film Room on matched touch-browser snaps, including rushed batted balls,
secondary recoveries and reduced motion. Do not alter movement, interception
or catch outcomes, scoring, or physics. No production change in this audit.

## Branch-only prototype

The prototype raises one hand on the defender credited with a tip. It uses
the recorded defender index and timestamp; the windup is at most 90 ms and
recovery at most 140 ms. It never starts a catch or carry pose, animates
no other player, and is suppressed by reduced motion. The standard All-22
sprite (Canvas or WebGL batch) and Helmet Cam consume the cue; the opt-in
Engine 2.0 mesh and minimalist read tokens are unchanged.

The same 5,400-choice event check now confirms the cue on all 208
unrecovered deflections. Sixteen secured tips retain distinct first-touch
and recovery poses. Miss/catch/interception geometry and all worker
probe outputs are unchanged. No native-device performance claim.

## Release gate

`deflection_pose_touch_audit.py` compares the same play and throw under stock
and checked-out HTML. It prioritizes a real simulation-produced bat by a
rusher near the line, tests the exact Film Room contact frame and reduced
motion, and compares recorded end state, decision grade, EPA, and passer
rating. Set `AUDIT_RENDERER=gpu` for WebGL All-22 with a separate Helmet Cam
replay check or `AUDIT_RENDERER=canvas` for a forced Canvas All-22 check.
Set `AUDIT_REQUIRE_LINE_BAT=1` to require a line bat. The helmet view only
expects the credited defender to animate when included in its view.
The renderer aid does not change grades or any simulation worker code.
