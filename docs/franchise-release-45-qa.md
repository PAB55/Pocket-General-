# V6.99.45 Franchise release QA

Tested main commit `ce3053b168a34f558c0ce7c9ec4a907a13e25eb014abca8e38bc8eba78e7281e`. The hosted page and worker matched the tested checkout by SHA-256. The touch Chromium test used the same release files with an isolated seeded Dynasty save and a fixed throw input; it did not modify production saves or measure physical iPhone performance.

| Touch viewport | Dynasty | Daily Five (normal) | Coach (normal) | Return to Dynasty |
| --- | --- | --- | --- | --- |
| 320 × 658 | Two real Start New Season taps; reload and select both same-name IDs | One resolved completion | Coach + QB, call Stick, one resolved completion | Year 4 visible; Dynasty and Career save data unchanged |
| 390 × 844 | Same; no overflow | One resolved completion | Coach + QB, call Stick, one resolved incompletion | Year 4 visible; Dynasty and Career save data unchanged |

Regular-season and playoff logs stayed separate. The comparative view excluded the archived partial playoff line, showed the other player's recorded 0-for-3, and did not infer that the absent player was retired. No actionable regression found in this path.

Reproduce: `CHROMIUM_PATH=/path/to/chromium python scripts/franchise_two_rollovers_touch_audit.py chromium`.
