# Engine 2.0 run replay
Open `engine2.html` from a local HTTP server. Choose **Designed handoff**, pick a concept and direction, then **Build snap**. Replay or scrub the same snap in Canvas and WebGL. Four concepts are available: Inside Zone, Outside Zone, Power and Counter.

The V3 receipt exports existing worker output. The QB owns the ball until the handoff; after that the ball follows the running back. Gold links mark active modeled blocks. Mint marks a change in the runner's chosen lane, not a guarantee that the cut worked. Red marks a recorded tackle. Green contact marks a broken tackle. The terminal readout reports net gain, broken tackles and forward yards after the first recorded tackle attempt, when there was one; it is not an NFL charted yards-after-contact statistic.

The run/scrimmage resolver determines the outcome before playback. Visual observations do not change scoring, player movement, contact thresholds, or random draws. The V1 pocket and V2 pass contracts remain available. This is still a lab: no live engine integration, skeletal contact animation, or native iPhone performance qualification.

Local regression: `node scripts/engine2_run_timeline_test.cjs` compares rendered handoffs with the worker's normal run job and checks both directions, the handoff, actual player and ball positions, contact events, breakaways, touchdowns, a failed mesh and deterministic scrubbing.

Player contact poses are sampled at the current replay timestamp. Engaged players turn toward the recorded opponent, brace their feet, and reach into the block. A defender who misses a tackle recoils; the terminal tackle pose remains visible at the end of the run. Use **Contact guides** to hide the diagram marks without changing the poses or the replay. These are schematic poses, not additional simulation frames or skeletal animation.

### Articulated player preview

Choose **Players → Articulated 3D** and **Camera → Line detail** in the replay lab. The original Tactical markers view is still selectable. The mesh preview uses low-poly helmets, pads, hinged arms and legs, and distinct quarterback, offensive and defensive uniforms. Direction, gait and foot placement come from the motion track; active engagements brace the upper body, while recorded tackle events drive the falling pose. Close-up uses the same field coordinates rather than repositioning the simulation.

WebGL uses the existing depth-tested triangle pipeline on a transparent player layer. Canvas uses the same projected faces in painter order. The worker, replay events, possession, timing and production gameplay are unchanged. Mobile-sized software WebGL and Canvas are functional checks only; actual Safari/GPU frame pacing, higher-detail character art, and interactive play are not qualified by this preview.

The articulated view attaches the rendered football to the recorded holder's hand. The QB and back reach toward each other through the handoff, but the display changes owner only at the recorded mesh. Passes use the recorded free-flight path until arrival; only a real catch or interception gets a catch-and-tuck pose. A terminal run tackle can still show the runner protecting the ball after the whistle. These changes are visual only and do not change arrival, ownership, grades, outcomes, or the worker timeline.

### Playable QB snap

Select **Clip → Playable QB snap**, then **Build QB snap** and **Snap ball**. Read the receiver labels (X, H, Y, Z, RB) and tap a receiver button to freeze the read. Choose Bullet, Touch, or Lob, or resume the same read. The lab presents the live pocket in real time, caps browser-stall catch-up, and resolves any selected throw at the same or immediately preceding simulation tick. If you hold it until the pocket closes, it shows the actual simulated sack or dead-ball outcome. Scrubbing and Replay unlock only after the result.

The snapshot is a fixed pocket pass against a simulated defense. The other replay clips are still available. This does not add scramble, audibles or live league state to the prototype, and it does not modify the main game or worker.

### Playable QB drive

Select **Clip → Playable QB drive** and **Build drive** to start at your own 35. After each play, review it or choose **Build next snap**. The ball spot and down-and-distance advance once per result; replaying or scrubbing a snap never advances the drive. Gain the required yards for a new first down. The possession ends on a touchdown, safety, interception, or turnover on downs.

The passing concepts rotate through Mesh, Smash, Stick, Verticals, Flood and Dagger against four modeled coverage families. Each snap uses its updated field position and first-down marker. This is a lab offensive drive, not a full game with kick decisions, clock management, audibles, or opponent possessions. The regular game and worker are unchanged.

Before a drive snap, use **Drive play** to choose Pass, Inside Zone, Outside Zone, Power or Counter. Designed runs accept a left or right call, then resolve the actual handoff at the snap. Both run and pass results use the same down, distance and field-position rules. There is no manual ballcarrier control in this preview.
