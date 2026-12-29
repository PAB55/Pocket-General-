# Tilted field, V0.6.99.217

The standard field view now looks down a stadium instead of at a flat board. This is presentation only:
no route, defender, clock, grade or result changes.

- **Camera.** The far end draws at 60% of the near width (it was 83%). `all22Project` takes a camera, and
  the turf shader takes the same two numbers as `uCamera`. The 3D view and Read View keep the classic
  camera, because the 3D shaders carry its constants.
- **Stands.** Crowd rows fill both sides and move with the yard lines. `drawSideStands` paints the same
  stands when WebGL is off.
- **Players.** Rounder helmets and bodies, heavier shoes, and a face when a player turns to the camera.
  Hands, feet, ball and contact points keep their positions.
- **Letters.** Defenders wear CB, NB, LB, S or DL. The letter comes only from where the player visibly
  lines up before the snap, never from the called coverage, so a disguise stays hidden.
- **Less on screen.** Down, distance and ball spot are a chip on the field. The matchup and data lines sit
  below it and hide during the play. The pause banner is a small tag.

Checks: `scripts/tilted_field_test.cjs`, `scripts/gpu_field_test.cjs`, `scripts/qb_feel_test.cjs`,
`scripts/running_leg_visibility_test.cjs`.
