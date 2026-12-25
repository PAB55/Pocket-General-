# Quarterback follow-through after completed rollouts

A completed lateral player rollout previously sent the noncarrier QB down the
stale scramble path in the regular game, while the renderer-neutral completed
pass export froze the QB at catch arrival. This is not a catch-probability or
yardage change. During a modeled completion, the QB starts from his actual
position and incoming movement at catch arrival. He peels laterally toward a
stopping waypoint derived from his lateral velocity and existing braking
acceleration rather than continuing upfield through the receiving play.
The fixed-step movement retains actual velocity, caps acceleration at 9 yd/s²
and uses the existing endpoint settle behavior to avoid tiny oscillations.
The same recorded QB path drives live, Film Room, and renderer-neutral replay.
Tracked plays, noncompleted throws, ordinary pocket throws, designed runs and
scrambles retain their previously modeled paths.

Two independent 720-option synthetic scenario families (16 seeds, mirrored
rollout and pocket, five receivers, three throw types and two release times)
produced 469 completed player rollouts. All play results, gain, ball positions,
other player channels and pre-arrival QB frames were exactly preserved;
971 other full receipts were identical. 3,949,428 other-player channel
comparisons and 75,173 pre-arrival QB frames were exact. Post-arrival QB
velocity change was at most 0.150108 yd/s per 60Hz step. Existing close
QB/player centers below 0.72 yd fell from seven regular-game cases to five,
and from 47 renderer-neutral cases to five; no new case and each retained
case had improved minimum clearance compared with prior regular play.
The remaining five close contacts are not claimed solved.

Local browser/worker parity, actual Coach touch control and recorded Film
Room tests include standard and weighted full-team 3D at mobile sizes.
Native iPhone performance and spatial NFL tracking are separate gates.
