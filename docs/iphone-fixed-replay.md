# Matched replay frame pacing

Open the regular game with `?pacingab=1`, finish one All-22 snap, and select **Run matched replays** below the field. The comparison uses that exact snap in the current renderer at fixed 2.00× and 1.75× CSS pixel densities. It warms each buffer before that pass, randomizes ABBA or BAAB order, and shows the actual canvas sizes. It preserves the play, outcome, grade, EPA, and saved progress. Normal rendering is restored when the comparison finishes or is canceled. Use **Copy report** to copy the on-device text; nothing is uploaded.

The report includes idle callback cadence, per-replay startup to the first drawn frame, draw cost, and frame intervals by segment. A gap crossing the release or catch boundary is counted as a transition; long gaps are not filtered out. A hidden tab, changed screen width, or mixed backend/buffer invalidates the session. For a better comparison, use the same Safari device, orientation and power mode and keep the field visible. Re-run if the two passes at the same setting vary more than the difference between settings.

**Limits:** this tests recorded replay rendering, not tap-to-snap or physics worker latency in live gameplay. Browser tests validate the comparison plumbing and are not physical iPhone measurements. This is opt-in, not a resolution or 3D rollout.
