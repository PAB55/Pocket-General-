# V6.96 All-22 resolution A/B on WebKit

Public release baseline: b75bbe01dd5686ce783e8a10a9dd39e5d06f82f619c42cae65a545c9459172d6, worker 713. Playwright Linux WebKit 27.2 at 390×844, device scale factor 3 and touch input. Software rendering host, not an Apple device. All four runs employed the same `gpu-field` backend as the reported iPhone screenshot, and the same five Daily Five snaps rather than five unrelated plays. Release fixed at 1.34 s. Order Auto, Lower pixel load, Lower pixel load, Auto. The harness holds the higher ceiling at 2.5× as in the original report, so the verified resolutions are 975×878 and 585×527. This is not evidence for the Auto controller when it has already selected a lower resolution.

| Run | Setting | Retained frames | Median | p95 | Max | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Auto | 541 | 18 ms | 39 ms | 620 ms | 16 |
| 2 | Lower pixel load | 600 | 16 ms | 25 ms | 54 ms | 2 |
| 3 | Lower pixel load | 600 | 16 ms | 22 ms | 83 ms | 4 |
| 4 | Auto | 593 | 17 ms | 31 ms | 527 ms | 5 |

The lower setting rasterizes about 64% fewer pixels. All four runs reproduced the same outcomes, yardage, EPA, benchmark value, and release time for every matched snap and showed 15 Film Room alternatives. The tail intervals improved in both Lower runs; the snap-to-first-draw metric was mixed. This did not reproduce the iPhone's 41 ms median and does not establish the root cause or that its performance gate passes. Leave Auto as default and compare on a physical iPhone with the same camera, difficulty, mode, and power state (five snaps per setting, compare the active `gpu-field` rows). No gameplay or production changes in this audit.

Reproduce with `python -m playwright install webkit` where host runtime dependencies are available, then `python scripts/webkit_all22_pacing.py > runs.jsonl` and `python scripts/webkit_all22_pacing_summary.py runs.jsonl`. The harness serves the selected local checkout under an intercepted URL.
