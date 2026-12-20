# Does the Daily Five QB comparison distinguish decisions?

Baseline: live V6.99.32. Use the currently bundled 2026 profiles, not
reference names selected by hand. Use 25 browser-origin Daily Five
setups across five dates. Before viewing outcomes, select choices either
for a quick short read (.90s, prioritizing forecast catch probability and
penalizing interception risk and depth) or a deeper read (1.76s, higher
depth value, still charging for risk). The worker resolves the modeled
throw. These are counterfactual policies, not player or NFL results.

Apply the real QB-style ranker to each five-snap sample, omitting any
snap where the chosen release is past an ending contact. Check
leave-one-throw-out rank stability. Separately keep style constant and
change one box-score result to test the presentation's current
performance comparator. The existing test checks only two extremes:
perfect vs poor ratings. This audit does not recalibrate the references
or assert actual player skill.

## Findings

- The style ranker distinguished the two decision policies on all five
  matched dates. Quick reads averaged 1.9–4.5 yards; the deeper policy
  averaged 16.1–23.4 yards and had only three available 1.76s releases
  on one date. The top name changed in 4 of 48 leave-one-out runs, but
  remained in the top three every time. Six of ten samples had a leading
  margin under 0.20 normalized distance; do not force a definitive name.
- The current style implementation uses arrival separation for a catch,
  but falls back to separation from coverage defenders at release on a
  miss. Seven tracked decisions had release/attempt measurements on
  opposite sides of its one-yard threshold. A fixed release-only
  comparison did not change the leading name in these ten sessions, so
  this is a measurement caveat, not evidence that it drove the ranking.
- With identical pass tendencies, flipping an incompletion to a pick
  moved the user's 82.1 rating to 42.5 and changed the headline
  comparison from Penix to Jones. Changing one completion to a TD moved
  106.7 to 146.3 and shifted the name from Goff to Purdy. The bundled
  season-reference range is 65.4–120.3 (38 references), so those two
  tails can show an especially misleading person comparison even with
  the existing small-sample footnote.

**Decision:** Keep exact passer rating and decision grade as descriptive
stats. Prototype separating them from the headline style similarities,
including when two or three references are near-tied. Do not manufacture
rank churn or call a five-snap result a skill estimate. No live change
in this audit.

```sh
python scripts/qb_style_daily_inputs.py >/tmp/qb-style-inputs.json
node scripts/qb_style_decisions_audit.cjs /tmp/qb-style-inputs.json
node scripts/qb_five_comparison_test.cjs
```
