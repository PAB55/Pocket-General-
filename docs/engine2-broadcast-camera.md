# Engine 2.0 broadcast follow camera

The opt-in live 3D drive uses a tapered, causal blend of observed camera
targets over 300 ms. The camera holds the pre-snap/pocket framing, then
eases into a downfield pan and back to a stationary view when the play
stops. It does not read future positions, widen the field or modify
projection, physics, controls, outcomes or EPA. The standard game,
Helmet Cam, read view, static alternative-throw comparison and users
requesting reduced motion keep the existing camera path.

`?drive3d=1&engine2camera=classic` compares with the original camera
using the same 3D renderer. `node scripts/engine2_broadcast_camera_test.cjs`
checks exact pocket framing, field bounds, no catch overshoot and
deterministic seeks. In a 214-frame test motion, peak frame-to-frame
change in pan speed fell about 45%; this is camera motion, not frame rate.

A matched four-snap browser drive passed at 390×844 in Chromium and
320×658 in Linux WebKit. A deep post-snap lob panned by about five yards
in both versions; the handoff, rollout completion and sack stayed
locked to pre-snap framing. Outcomes, drive progression and EPA matched. Run
replay and all 15 Film Room pass alternatives were available in both. The browser
trials do not establish iPhone frame pacing.
