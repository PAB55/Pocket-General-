# Pocket General: realistic-arcade release checklist

Keep the game on the regular GitHub Pages URL. Use separate branches for
unvalidated movement or defensive changes. Run local tests instead of paid
GitHub Actions. Do not move unqualified 3D into the default game.

| Priority | Acceptance |
| --- | --- |
| Continuous QB input | **Live.** Direct release timing outside standard Daily Five, visible center exchange, buffered early inputs, retargeting and sacks verified. Continuous Focus has direct left/right rolls and step-up with fixed throw controls; six browser snaps verified the chosen motion and Film Room EPA at two touch sizes. |
| Game flow after the whistle | **Implemented and checked in two touch viewports.** Continuous Focus shows the recorded result, EPA and Next Snap/Results in a compact bottom dock. Before the change, Next Snap began about 332–419 px below the viewport; it is now visible without an automatic scroll. Teach Tape and Film Room exit back to the dock; Freeze, Daily Five and Full controls retain their original layout. |
| Multiple snaps and coverage | Verified 18 rotating Cover 1, 2 and 3 reps with the new controls and a drive playing motion, an audible and a throw with the game clock advancing. Still compare observed post-snap defender handoffs to the coached responsibilities. |
| Mobile render smoothness | Profiled both cameras. Removed duplicate mesh work in Helmet Cam; see [pacing evidence](helmet-mobile-pacing.md). Immediate snaps can reuse an exact unchanged timeline; see [startup evidence](snap-startup-pacing.md). Animated shifts now reuse fixed landmarks without changing trajectories. Small-screen Helmet Cam stalls and physical iPhone pacing still need separate verification. |
| Engine 2.0 defaults | Keep optional until a real iPhone Safari pass and run replay/interactive parity and acceptable frame pacing. If this is the only open gate, pause automatic work and ask once for that specific test. |

This workstream is release-focused, not a promise of 24/7 execution or a
claim that all football physics are NFL-calibrated. Keep standard Daily
Five/Elite, regular saves, and the verified recorded EPA and Film Room
shaping intact. Stop the ongoing task when the named release gates pass or
when the remaining gates genuinely require external evidence.

Post-whistle regressions: `node scripts/post_play_dock_test.cjs` covers campaign summaries, result and EPA text, and exclusion of other modes. Touch tests at 390×844 and 320×658 check that Next Snap is visible before scrolling, the dock does not overlap film and disappears on the next snap, and standard Daily Five remains unchanged.

### Daily Five incompletion debrief (V6.99.25)

The completed-play card now surfaces the recorded cause on incompletions
without opening Film Room, and separately describes the modeled decision.
It reports an actual recorded drop, deflection, placement miss, or difficult
attempt as appropriate; it does not infer a drop from an incomplete result.
Other modes, outcomes, scoring, saved forecasts, and controls are unchanged.

`node scripts/daily_incompletion_coaching_test.cjs` exercises recorded
drop, miss, batted ball, and difficult-catch evidence. The Chromium touch
audit at 390×844 and 320×658 uses five settled Daily Five plays at each size,
checks the inline explanation and Film Room return, and verifies no change
in actual results, release times, recorded EPA or passer rating.

### Recorded Film Room checkpoints (V6.99.27)

Advanced Film Room now jumps directly to the release/decision, known
catch attempt or contact, and end of the recorded play. A contact is
not inferred from an incompletion. A recorded contact at the same time
as the whistle is shown as a single jump. Selecting a recorded frame
clears a hypothetical comparison lane and stops replay, but does not
change the stored result, grade, EPA, or save. Touch checks use the
existing Daily Five route into Film Room at 320×658 and 390×844.

### Show recorded missed catches on the field (V6.99.31)

The targeted receiver briefly raises both hands around a recorded failed
catch attempt during the throw and in Film Room. The pose is timed to the
attempt, not the ground impact or whistle. Defender tips and passes without
a recorded attempt get no new animation. This applies to animated players,
not the compact read tokens or optional Engine 2.0 3D preview. The new motion
is suppressed with reduced motion. No physics, catch odds, ball placement,
possession, control, worker, or stat changes.

Run `node scripts/missed_catch_pose_test.cjs` for event gates. The matched
`scripts/missed_catch_touch_audit.py` uses the same five Daily Five
decisions at each phone viewport. It compares recorded outcomes, release
times, EPA, passer rating and catch evidence; it checks that the target
moves during live flight and at the recorded Film Room catch-attempt jump
without moving the football or changing the release pose. These are
browser tests, not a physical iPhone result.

### Recorded rollout context in Film Room (V6.99.32)

A targeted manual rollout pass now shows one compact evidence line:
which way the QB rolled, time from the rollout command to release, the
nearest rusher's distance from the QB at release, and the receiver's
nearest-defender gap at release and at a recorded catch attempt. A miss
without a catch attempt shows no invented arrival gap. The two closest
defenders may differ; the display does not assume one defender's path
or blame release pressure for a particular pass result. Normal pocket
throws, live hints, grades, game physics, and the worker are not modified.

`node scripts/rollout_pass_evidence_test.cjs` checks display and evidence
gates. The matched touch audit compares three rollout throws and two
pocket controls per phone width, including Film Room release and back
navigation, with unchanged results and recorded stats.

### Separate Daily Five QB style from the box score (V6.99.33)

After the fifth snap, the QB style headline now uses release time,
intended depth and the existing tight-window proxy. A touchdown or pick
no longer feeds the headline through the five-play passer-rating
comparison. If other style candidates are within 0.20 normalized
distance of the leader, show up to three close references without a
single-player portrait. The side-by-side metric bars clearly label
that the first reference is shown. No invented match without profiles.

Passer rating and decision grade remain visible as the player's own
stats, separate from real-season style references. No gameplay, stat,
worker, saved history, or rating-calculation changes. The ranker unit
test and matched Daily Five touch audit cover the five-snap gate,
reference labels and unchanged outcomes/rating at two phone widths.

### Repeatable 2026 Daily Five sets (V6.99.52)

Standard and Elite use separate, deterministic same-day sets based on the
historical game situations already bundled for 2026. Supplemental downloads
and previously played IDs no longer replace the original five setups. An
in-progress set keeps its UTC day; a new set uses the current UTC day. Elite
still finishes at fourth-and-seven on the opponent's 25. Other source years,
Coach, Season, and Franchise keep their existing scenario selection.

This stabilizes the game situations, not throws across different player,
difficulty, calibration, or renderer settings. No catch, EPA, grading, roster,
or save changes. "Historical" continues to denote the source game state;
routes and coverage may be modeled.

`daily_pinned_deck_touch_audit.py` covers full Standard and Elite setups at two
phone widths with no supplemental archive, a loaded archive and used IDs, and
archive arrival after opening the set. `daily_touch_outcome_parity.py` checks
same-input outcomes and Film Room navigation through five played snaps;
compare cold and warm JSON output with the same width and QB controls.

### Resolve an open catch at the reachable frame (V6.99.53)

The existing clean on-target catch window can wait briefly for a better
two-hand opportunity. That narrow wait now also recognizes a slower
closing ball if it projects into normal reach at chest height and the
receiver remains clear. It is bounded to the existing three-frame window;
the game uses the same draw and probability formula, with the geometry of
the frame where the attempt is actually made. Contact remains live during
the wait. Ball placement, contested catches, pressure gates, scoring,
and replay formats are unchanged. Existing recorded throws require their
matching worker version for exact reproduction.

The paired shadow audit found 11 repairs across 23,880 candidate throws,
with no changes to interceptions or the tight/pressured/deep controls.
This is a simulation regression check, not validation against NFL tracking.

In integration, the old one-frame fringe wait and any newly admitted
two-hand wait share the same budget so they cannot stack. At 375 and
390 CSS px, a fixed Shallow rollout caught the ball at 2.0667 s instead
of missing at 2.0500 s. Film Room jumped to the same recorded frame; the
exported event replays exactly on worker 717. A separate ordinary drop
kept its outcome, grade and EPA. The 23,880-choice matrix was rerun
against the integrated code, not only the scratch version.
For the retimed Shallow throw, forcing only its actual catch draw produced
the same decision grade (181) and the same review frame, while its recorded
EPA changed. The historical tip-study fixture still has its pre-existing
contact-probability mismatch versus an older source (also reproduced on
V6.99.52); it is separate from this pass-timing change.

### Take the next catch frame on a closing rollout pass (V6.99.54)

A short, on-target manually rolled pass may wait one frame when the
receiver is separated at release, the nearest defender is still clear,
and the ball is projected to get substantially closer at chest height.
The existing wide-open rule is separate. The added wait cannot stack,
does not change pass aim or catch-rate parameters, and uses the same
catch draw. Defender contacts remain active on the next frame.

On 16,350 matched options from 61 sampled Coach setups, three catches
were repaired: one in each of three scenario blocks. All 14,118 controls
and recorded defensive contacts matched. This is a simulation audit,
not NFL tracking calibration. Two repairs were reproduced through the
Coach controls and Film Room at 375 and 390 CSS pixels and replayed from
the saved throw on worker 718. The initiating MESH throw remained
incomplete despite a better catch frame.

### Combined candidate QA checkpoint (December 22–23, V6.99.56)

V6.99.55 (weekly offensive usage and coaching storylines) was committed to
main on December 23. V6.99.56 adds year-to-year offense, better opt-in 3D
receiver/defender animation and scalar mesh computation, and Daily Five QB
reference range/sensitivity explanations. No gameplay or worker change.
The previous QA compared the combined build to V6.99.54; V6.99.56 is the
same candidate with its version and release checkpoint updated.

Local: 57 production/Franchise/Engine 2.0 regression commands and eight
additional control/grade-specific checks pass. Two full matched Coach
drives (12 paired snaps) preserve every gameplay and stat receipt, with
same worker 718. The normal Daily Five and Elite actual touch audit
(`scripts/combined_challenge_touch_audit.py`) completes five snaps in each
mode at 320 and 390 CSS px, comparing the same fixed releases and exact
receipts to production: 20 paired snaps. Standard motion and audible
used on first snap; Elite direct selection, one timeout and final
fourth-and-seven are verified. All 15 Film Room throw choices remain
available after each pass. No paid CI. The physical iPhone renderer
qualification, rights-cleared tracking/arrival calibration and
authorized deployment remain release gates.
