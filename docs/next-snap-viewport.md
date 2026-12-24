# V6.99.77 — explicit Next Snap restores the field

Observed with the exact previous game on mobile-sized browsers after actual
receiver selection, result, Film Room, Back to Grade and Next Snap. At 320
CSS pixels, the page retained enough post-play scrolling that the new
pre-snap field was at -151.97..136.03 px (only 136 of 288px visible).
The Snap button remained visible, allowing a snap with the field clipped.
At 390px the field was visible but the pre-snap scoreboard/broadcast header
was clipped above the viewport. This makes the next live read unnecessarily
harder.

On explicit Next Snap navigation, after prep/restoring the active game,
restore the broadcast and field in the mobile viewport, fitting the command
button if the screen allows. Desktop, normal viewport changes, Snap itself,
receiver selection, flight, review, and final game summaries never invoke
this scroll. The game mode, camera, physics, recording, grade, stats and save
state are unchanged. Run the viewport and helmet controls Node tests plus
the matched two-snap touch audit at mobile widths. The actual 320 candidate
put the broadcast at 8px, field at 143..431px, Snap button at 583..632px in a
658px viewport. The actual candidate second receiver was selected by tapping
the visible canvas, without scrolling while live, and returned a normal
recorded pass and Film Room. No claim of Safari physical-device measurement.
