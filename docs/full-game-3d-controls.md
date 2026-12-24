# Full-game 3D controls (V6.99.71)

The previous matched-drive comparison URL deliberately selected Coach mode, but it also overwrote the saved throw-timing choice with Continuous. That made a receiver tap keep the play moving instead of freezing to choose Bullet, Touch or Lob. The graphics layer must not change those rules.

- Normal full-game preview: `?engine2=1&engine2surface=shared&engine2mesh=packed`. It follows the existing startup mode, mode selection, saved settings, gameplay, stats, and Film Room. The settings link explicitly reloads and is intended before a new drive.
- Matched diagnostic practice: `?drive3d=1&drivepacing=fixed&engine2mesh=packed` versus `?drive3d=1&engine2surface=regular&drivepacing=fixed`. Both honor the same saved throw-timing setting (Freeze by default; Continuous remains an explicit preference). The diagnostic controls are beneath the normal gameplay controls.
- Elite retains its existing intentional continuous timing. Standard Daily Five always freezes. No changes to physics or grading formulas, NFL data, worker, snap sampling, clocks, or saved campaign schema.
- Shared All-22 3D uses the same production football positions, normal camera in full-game mode, existing packed color geometry, enlarged shoulder width/presentation height and existing directional pose bridge. The physical field and entity ground anchors do not change. When 3D cannot draw, the regular directional sprite path remains available.
- 3D is still a preview pending physical iPhone acceptance; browser tests establish functional parity, not iPhone GPU throughput.

Run `scripts/engine2_full_game_freeze_touch_audit.py` with `CHROMIUM_PATH` set. It holds a matched release frame for real canvas touches, waits after selecting the receiver, checks all three pass choices, then taps the actual trajectory control and inspects recorded outcomes, EPA, grade, stats and all 15 Film Room options. Both render arms use the same deterministic reference fallback for the matched audit; it does not rewrite production grading.
