# V6.99.64: field readability, touch targets and pocket cue

The owner reported that the game still did not feel like QB Dimes after
the movement upgrade. Played both public games on December 23, 2026.
The comparison is observational: different scenarios, no competitor code,
assets, outcome probabilities or private information were copied.

The competing game presents more compact figures, strongly identified
receiver colors, and an at-QB pressure cue. Pocket General's prior oversized
sprites obscured the spacing between blockers and coverage and visually
resembled sliding pieces; receiver button fills also disagreed with several
of their field tag colors. The fullscreen control inadvertently consumed
an entire header row.

Changes to Pocket General's own design:
- Standard All-22 sprite radius 12.2→8.5 logical units (30.3% smaller);
  no player positions, field boundaries, camera transform, labels or tap
  tolerance change. Retain team helmets, uniforms and directional footwork.
  Helmet and optional 3D mesh sizes are unchanged.
- Match receiver marker and control hues; add a small same-color ground
  outline. Read order and actual routes remain intact.
- Mirror the existing observed-frame pressure level at the quarterback.
  This is not a future sack countdown; no new hidden information or
  changes to pocket mechanics are introduced.
- Put the existing fullscreen control in the header, retain 44×44 CSS
  pixel target, move the field up about 42 CSS px on tested mobile sizes.
- Show the actual resolved incompletion reason and sack loss in the
  existing result banner, not a new outcome algorithm.

Validate via 320/390 mobile browsers, actual canvas label taps, pocket
and rollout results, worker parity and Film Room. No claim of real-device
fps, NFL positional calibration, or QB Dimes gameplay parity.
