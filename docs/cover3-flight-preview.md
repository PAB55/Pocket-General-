# Cover 3 flight preview

This is an opt-in practice experiment. Add `?cover3flight=1` to the game
URL and select **Cover 3 Practice · Rotating**. The scenario label indicates when the
experiment is active. Daily Five, Elite, other drills, and all campaign modes
use ordinary behavior even when the URL includes that parameter. Preview
plays are counted in the current practice session, not in lifetime or campaign
totals.

A defender can react to a likely deep arrival using a delayed ball trajectory
and the visible movements of route runners, not the QB's intended target.
The new pursuit requires a clear match between the arrival lane and the
defender's existing route leverage. Arriving at the ball does not mean a
defender can secure it: the model distinguishes reaching and redirecting the
ball from a balanced catch. Scores and recorded EPA still come from the
settled play. The Film Room uses the same simulation for alternatives.

A synthetic CPU confirmation prevented 16 completions across 512 deep
attempts, with unchanged interceptions and no loss of catches wide open at
release. The gains were on go routes in that test, not all deep routes.
That is not NFL tracking validation or a reason to change the defaults.

Local checks: `node scripts/cover3_flight_preview_test.cjs` checks the changed
path and mode controls; `scripts/cover3_flight_touch_audit.py` exercises
practice snaps, Film Room alternatives, EPA and save isolation with and
without a Web Worker. The public preview is opt-in and does not change the default.

For an outcome-changing browser regression, run the touch audit with
`PG_DEEP_FIXTURE=1` in Chromium (390 px) and WebKit (320 px). The matched
deep bullet at 2.55 s is a completion for 47 yards without the preview and
an incompletion with it. The preview's actual outcome, whistle time and
recorded EPA match with and without the worker. The fixture is test-only.
