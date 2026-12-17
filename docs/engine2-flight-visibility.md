# Engine 2.0: pass visibility

Only the shared opt-in Coach + QB 3D drive uses the outlined football and
higher-contrast trail. Its center, angle and ground position still come from
the resolved ball trajectory. The larger art replaces the translucent halo,
keeps the same eight trail segments and uses a bounded five-frame sprite cache
for the new variant. Helmet Cam, Read View, standard sprites and Canvas fallback
keep their original flight treatment. There is no change to the ball in hand,
the snap exchange, or play resolution.

Use `?drive3d=1&engine2ball=classic` to compare the prior ball in the same camera
and renderer. `node scripts/engine2_ball_visibility_test.cjs` exercises the
rendering branch, trace position, cached sprites and exclusion of other modes.
The cue is for readability, not a fix or measurement of mobile frame pacing.
