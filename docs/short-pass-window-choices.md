# Pocket General: neighboring short-pass windows
Baseline V6.99.30. GitHub Pages HTML and worker match the checkout. No changes to live rules.

For a modeled 0–18 air-yard pass, require at least 3 yards of release
separation, at least 2.5 yards of pocket space, and an on-target original
throw. Classify the recorded catch attempt as contested at arrival
(<1.4 yards), open at arrival (>=3 yards), or between/no attempt. Before
looking at outcomes, compare the same receiver at 150 ms earlier/later with
the same pass type, and a bullet at the same release for lobs or touch
passes. An alternative counts only with a modeled arrival separated by
>=3 yards and within 1.05 yards of the receiver, >=12 percentage points of
additional forecast catch chance and <=0.5 points of extra pick chance.
The actual alternate outcome is not used as a qualification criterion.

The two synthetic cohorts covered 4,785 fixed choices (3,698 outside the
specified gate). Of 349 open-at-release throws contested at arrival, only
7 met the alternative gate (all flatter passes); none met it by a 150 ms
timing change alone. This test does not rule out different routes, reads,
wider timing windows, or losses from placement. It does rule against a
generic "throw sooner" recommendation under these test conditions.

In 25 browser-collected Daily Five snaps across five dates, the same
audit scored 1,095 choices. There were 261 eligible throws, 49 contested at
arrival. Only two passed the alternative gate, both lob-to-bullet changes
(Shallow vs Cover 4 and Scissors vs Cover 9); none passed by moving release
alone. By contrast, nearby alternatives did qualify for 28 of 141 already
open-at-arrival throws. Thus the lack of rescue specifically in the
contested group is not because the audit never admits an alternative.

These are simulated decisions, not NFL tracking data. The result is
conditional on the same receiver, these release offsets and a conservative
catch/pick threshold. Do not change the default rule or coach a universal
earlier throw based on this test. Next examine the recorded receiver
trajectory and ball lead on closed-window cases across route families,
especially short bullets where trajectory switching cannot help.

To reproduce:
```sh
node scripts/short_pass_window_choices.cjs
CHROMIUM_PATH=/path/to/chromium python scripts/short_zone_daily_inputs.py > /tmp/daily-window-inputs.json
node scripts/short_pass_window_choices.cjs /tmp/daily-window-inputs.json
```
