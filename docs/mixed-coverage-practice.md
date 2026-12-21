# Mixed Coverage · Read & Reveal

Use Game Settings → Game Mode to enter the session-only drill. The
offense still shows its own pass concept, but the defensive call is
held back from the caption and scouting panel until the whistle.
Read the alignment and watch the reaction to the route release.
Film Room shows the modeled call and a cue, not an NFL replay.

A four-snap block includes each of Cover 1, Cover 2, Cover 3 and
Cover 4 exactly once. The start varies by session, then the next
block changes the entry point without a repeated adjacent shell.
Flood uses the same offensive drawing in the first block against Cover 1
and Cover 3. Later, Spacing appears against both Cover 2 and Cover 4.
Mesh, Smash, Stick, Flood and Spacing reuse existing teaching layouts. All four use standard coverage rules in the mixed mode:
dedicated practice aids and the Cover 3 deep-flight preview stay off.

The drill does not write lifetime statistics, private throw history,
historical-use receipts or Franchise saves. Daily Five and the
dedicated practice modes retain their behavior. The branch preserves
the V6.99.49 version tag and is not a release.

```sh
node scripts/mixed_coverage_rotation_test.cjs
PG_BASELINE_HTML=/path/to/unchanged-v69949/index.html \
CHROMIUM_PATH=/path/to/chromium python scripts/mixed_coverage_touch_audit.py
```
