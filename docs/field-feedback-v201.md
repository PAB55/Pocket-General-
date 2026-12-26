# Keep actual play feedback outside the field (V6.99.201)

The prior opaque CAUGHT / RUN AFTER CATCH banner covered the receiver,
ball and defenders during actual YAC near the end zone. It also covered
the field on interception returns and the final replay pose. Move that
same accessible live status and tone into the already reserved pocket
status strip below the field. Use an absolutely positioned single line
inside the strip while preserving the pressure label/bar footprint.
It does not affect field dimensions, control positions, pointers, game
clock, pass/coverage/animation physics, rendering, or the throwing modes.
No new layout shift, no new simulation worker. Long status detail may
visually elide on the narrowest width; the complete live semantic text
and post-play result/read report remain available.

Actual same SF Cover 9 scenario at a fixed legitimate release time:
27-yard completion and subsequent first down label; actual interception
return with negative EPA, same full result before/after. On standard
320 portrait, real skinned 390 portrait, 844 and 667 landscape the
measured feedback overlap with the arena dropped from 6,864/6,949/
8,025/8,025 CSS square pixels to zero; actual caught presentation
and record/44 run frames remained identical. Interception return
7,973 to zero, result/52 return frames identical. Actual Freeze
selection, all 15 alternate throws in Film Room, Back to Grade and
Next Snap/Next Drive verified. Same field rectangle, visible live
pocket pressure before the throw and event cleared entering film/next.
Actual side-by-side full-team 390 captures show the previously
obscured ballcarrier visible at the identical YAC instant.

Six isolated UI status/layout checks (320, 390, 667 landscape, 844
landscape, 390 helmet, 1280 desktop) verified headline, full accessible
detail, tone, no intersection with arena, no geometry change, hidden
pressure while event active, reset, no input interception or page error.
The 320 stress-case long throwaway detail elides visually; full text stays
in the accessible live region. The status is not an outcome generator.
Native iPhone rendering or broader movement quality is not claimed.

Actual helmet view verified separately after a real touch swipe to scan
toward the RB. The helmet renderer in this browser was Canvas 2D.
Bullet at 1.75s went for 17 yards, EPA +1.9501578, same catch contact,
terminal time and grading in both builds; in-flight YAC feedback
overlap 6,949→0 and final feedback 7,009→0. Freeze, Film Room and next
snap passed. Worker parity test passed (120 run cases, 56 continuations,
47 complete/64 incomplete/9 interceptions) with unchanged worker asset.
