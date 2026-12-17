# Reference-worker start vs All-22 pacing

Control: verified public V6.96, worker 713, commit b75bbe01dd5686ce783e8a10a9dd39e5d06f82f619c42cae65a545c9459172d6. Five Daily Five plays per arm at 320×658 and 390×844 under 3× CPU throttling, touch Chromium and software WebGL. Arm order reversed across sizes. Hold the same receiver, touch pass and 1.34 s release. Compare existing speculative reference worker start with computing the same locked reference after the first live draw. No runtime code is shipped in this branch.

| Mobile viewport | Warm first draw (base → deferred) | During-play p95 frame interval | Post-play median |
| --- | --- | --- | --- |
| 320×658 | 182.3 → 144.4 ms | 20.8 → 20.0 ms | 151.5 → 193.6 ms |
| 390×844 | 171.1 → 154.1 ms | 23.3 → 21.1 ms | 205.5 → 213.9 ms |

The worker launched after the first draw in all 10 deferred trials. Median frame interval stayed 16.6 ms both widths. Outcomes, gains, recorded EPA and the benchmark's expected value matched all 10 pairs. The final grade differed on one 390-wide snap (138 vs 130); tolerance is exact parity, so this does not qualify for release. The wall-clock results are directional, not an actual iPhone Safari result. An ordinary user reported 41 ms median at the higher iPhone resolution, and we did not reproduce that symptom in this emulator. A real-device same-settings comparison still takes priority over changing reference scheduling.

Reproduce using `CHROMIUM_PATH=/path/to/headless-shell python scripts/reference_pacing_browser_audit.py > observations.jsonl`, then `python scripts/reference_pacing_summary.py observations.jsonl`. Host tooling needs Playwright and an available Chromium. Tests serve the selected local checkout under an intercepted URL.
