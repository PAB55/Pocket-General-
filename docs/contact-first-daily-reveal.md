# Keep Daily Five's hero detail consistent with recorded ball contact

Reproduced on the shipped V6.99.44 page with touchscreen browser inputs.
An off-target release could also be tipped before the receiver had a
catch attempt. The headline correctly displayed PASS DEFLECTED, but the
hero detail said “Off-target throw,” even when What happened and Film Room
correctly described the defender contact first. Placement remains true
and available separately in Film Room; it should not replace the recorded
first event in the reveal.

Candidate based on V6.99.45 (ce3053b168a3). Change only the Daily Five
reveal detail for an incomplete pass with a recorded defensive tip:
“Batted at the line” or “Defender got a hand on it first.” Off-target
untouched passes, all other outcomes, normal drops, completed deflections,
and interception/return results retain their labels. The worker and
gameplay functions are untouched.

Natural V6.99.44 smoke at 390 and 320 CSS px played 20 snaps via actual
touch controller actions: 12 pocket, eight rollout, 11 lob, nine touch.
Outcomes were 16 completions, three incompletions, and one interception.
The three incompletions included an accurate real drop and a separate
difficult catch, plus an off-target ball with no recorded catch attempt.
The Dec 17 snap 4 rollout touch was 5.2 yd open at release and at arrival,
0.73 yd receiver reach, on target, no tip, 94.8% modeled conditional
catch chance; it was genuinely dropped, and the reveal, What happened,
and rollout measurement were already consistent. This candidate does
not alter that outcome or its wording.

The boundary test pauses the displayed frame only after finding an
off-target-and-tipped receipt. The true touchscreen receiver and throw-type
controls commit the pass; no outcome or record is injected. At both widths
the patched reveal gave contact priority. The old and new reveal functions
were evaluated against the exact same completed record; all other fields
matched. The Film Room placement row retained the launch miss (0.9 and
1.6 yd respectively in the observed run), and the deflection jump landed on
the recorded contact time. Completion, grade, EPA, aim, and playback
are not touched by the patch.

Tests:

```sh
node scripts/daily_play_reveal_test.cjs
node scripts/teach_throw_evidence_test.cjs
node scripts/film_placement_evidence_test.cjs
node scripts/rollout_pass_evidence_test.cjs
AUDIT_ASSET_ROOT=/path/to/exact/V6.99.44 CHROMIUM_PATH=/path/to/chromium \
python scripts/controller_catch_evidence_touch_audit.py
AUDIT_BASELINE_ROOT=/path/to/exact/V6.99.44 CHROMIUM_PATH=/path/to/chromium \
python scripts/controller_contact_first_touch_audit.py
```

Chrome phone-sized viewports exercise touch controls, not actual iPhone
frame pacing. Results in the naturally timed run can vary slightly with
the browser's rendered release frame.
