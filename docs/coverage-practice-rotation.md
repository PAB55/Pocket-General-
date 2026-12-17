# Coverage practice rotation

Choose a practice mode in **Game Settings → Game Mode**. Each mode has three two-rep sets. Next Snap advances from the first rep to its matched comparison, then to the next concept and defensive presentation. After six reps the rotation restarts.

| Mode | Set 1 | Set 2 | Set 3 |
| --- | --- | --- | --- |
| Cover 1 Practice · Man vs. Zone | Flood, base look | Mesh, press/inside look | Dagger, disguised rotation |
| Cover 2 Practice · Rotating | Vertical Stretch, base look | Smash, off/bail look | Spacing, press/inside look |
| Cover 3 Practice · Rotating | Flood, base look | Stick, off/bail look | Curl Flat, disguised rotation |

In Cover 1 Practice the whole offensive call stays fixed inside each pair, while the defense switches from Cover 1 man to Cover 3 zone. In Cover 2 and Cover 3 Practice, the four primary routes and the coverage call stay fixed while the back changes from an inside check to an outside outlet, or the reverse. The pair uses the same field position, down, distance, four-man front and simulation seed. Between sets, those situations and defensive presentations vary.

Film Room explains the read for the current set and still shows all eligible throws at your release. Audibles and motion are available; new concept-specific notes are hidden if you change the prescribed routes or formation. These are modeled reps, not a claim to cover every NFL adjustment. Practice does not alter the Daily Five or campaign play selection.

Coaching examples: [USA Football: Mesh from North Central College](https://blogs.usafootball.com/blog/7735/play-of-the-day-mesh-from-north-central-college), [USA Football: The Spacing Pass Concept](https://blogs.usafootball.com/blog/7433/the-spacing-pass-concept/1000).

## Cover 2 Practice · Read the Break (preview)

This separate six-snap drill holds the front, formation, situation and seed fixed within each pair and changes only one route. The first and third sets work right; the second works left.

| Set | Rep 1 | Rep 2 | QB read |
| --- | --- | --- | --- |
| 1 | Slot seam, back checks underneath | Slot curls, same back | See what the corner and half-field safety do when a second vertical disappears. |
| 2 | Slot seam, back checks underneath | Same seam, back widens to the flat | Read the corner's depth. If he drives down, check the space behind him and the safety over it. |
| 3 | Slot curl, back checks underneath | Same curl, back widens to the flat | With only one vertical, see whether the curl or the flat opens underneath. |

Receivers start on identical paths within each pair. Their frames begin to differ only when the changing route starts to turn or slow; the defense uses delayed observed movement, not the future route. Film Room describes corner movement and safety depth at your actual release and still shows the 15 receiver/throw-type combinations. It does not assume the named route was the best pass.

`node scripts/cover_two_read_test.cjs` checks all three pairs on both sides: exact opening frames, no earlier defensive reaction, matched rush/blocking, separation between corner depths at the comparison frame, safety depth and all 15 throw choices. With the test roster, the largest contrast is Set 2: the corner is 7.22 yards shallower with the flat outlet at 2.67 seconds. These are authored practice reps using the existing practice defense, not a newly trained coverage model or a change to normal gameplay.
