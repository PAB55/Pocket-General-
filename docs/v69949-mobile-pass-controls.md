# V6.99.49 mobile passing controls QA
Baseline: release commit `94a09973398c14c7192924c35e2dcd517900f8ba4e3e186c90e6846a339966b1`;
production HTML byte-identical on fetch. Touch browser: Linux Chromium 156,
simulated mobile 320×658 and 390×844, All-22. No native iPhone or Helmet Cam claim.

- Daily Five freeze and Cover 4 Quarters Practice continuous passed at both
  widths on baseline: one audible preserved coverage, one motion settled, five
  numbered field reads were in the field, one snap and one rollout, one target
  tap and one pass-type tap. Standard eligibility remained 5/5 after rollout.
  Freeze retained the selected rendered time. Continuous did not freeze, and
  release advanced after selection. Direct Touch was disabled until selection.
- A 390px Check / Release control exposed a real affordance mismatch. The RB
  button appeared bright/enabled while the .75s outlet was physically ineligible.
  An actual tap at ~.517s was correctly rejected, leaving the target unselected
  and the pass type disabled. After rollout and release eligibility at ~.80s,
  one RB tap and one Touch completed a pass (model release ~1.495s).
- Candidate changes presentation only: live All-22/Read delayed RB shows
  “WAIT · RELEASE” and a muted field marker, reverting to the same active label
  and team color on the eligible frame. Existing engine, snap, timing, receiver
  gates, blocker and Helmet Camera logic are unchanged; the usual non-delayed
  button path skips the new target DOM query. The common marker keeps its read
  number and existing hit-testing/selection guard.
- Candidate touch regression at 320 and 390 checked disabled tip, muted
  marker, RB still unavailable immediately after early rollout, then enabled
  button/marker, one RB selection tap, and a later Touch release with the
  expected target. 390px standard (non-delayed) audible/motion, five reads and
  rollout also passed. Different live clock timings are not outcome comparisons.
  Check / Release was exercised; Screen and RPO share the existing
  `availableReceiver` predicate but were not separately played here.

Re-run with a Playwright-compatible Chromium executable:
`CHROMIUM_PATH=/path/to/chromium python scripts/delayed_back_affordance_touch_audit.py`.
The touch actions are real browser events; the injected QA hook reads state
only. No GitHub Actions needed.
