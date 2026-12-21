# Cover 4 Practice · Quarters

Use Game Settings → Game Mode to select the separate practice. Six
modeled snaps rotate through two repetitions of three concepts:

- **Spacing:** check the underneath windows below four deep defenders.
- **Dagger:** use the seam to occupy a deep defender; verify that the
  dig clears underneath help before choosing it.
- **Scissors:** read the post and corner against the two-high
  presentation; keep the short outlet if both are capped.

Each pair retains its offensive structure and defensive variation.
Only the back's route changes, from checkdown to flat. The next concept
has a different defensive presentation; after the six snaps it loops.
The concepts use the existing route builder, standard Cover 4 rules,
ordinary pass resolution and grading, not a new defensive model. Film
Room explains the modeled decision only on the authored setup, not
after an audible, motion, or hot route, and compares the existing
throw options without replacing the settled result.

This mode is separate from Daily Five and does not activate the
experimental Cover 3 flight logic, even when its URL flag is present.
Its ordinary session totals are visible while practicing, but it does
not add to lifetime, personal throw history, used historical snaps,
or Franchise saves. It does not change persistence in other modes.
The branch leaves the build tag unchanged for safe integration by the
release owner; no production publication was performed.

```sh
node scripts/coverage_rotation_test.cjs
PG_BASELINE_HTML=/path/to/unchanged-v69946/index.html \
CHROMIUM_PATH=/path/to/chromium python scripts/cover4_practice_touch_audit.py
```
