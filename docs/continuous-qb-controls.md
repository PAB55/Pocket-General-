# Continuous QB throws (preview)

In **Game Settings → Throw Timing**, choose **Continuous · rush keeps coming**. The default still freezes on receiver selection. The preference works in both Focus and Full QB controls. It does not change Daily Five, Elite, or plays where the AI runs the quarterback.

Select a receiver, then tap **Bullet**, **Touch**, or **Lob**. You can change targets before throwing. Selecting a receiver no longer locks the release window: routes and the rush continue moving and the game evaluates the selected throw when you press the trajectory button. An input before the QB receives the snap waits for the exchange; changing your target cancels that queued throw. Waiting until the pocket closes can still result in a sack. The existing throwing physics, ratings, and Film Room calculations are unchanged.

Checks: `node scripts/continuous_qb_test.cjs` covers layout and mode isolation, queued inputs, retargeting, sack timing and coach-only play. Elite Daily, snap exchange, Cover 2 drill, worker parity, Every Throw and Coach/Dynasty checks also ran locally. Touch-enabled Chromium at 390×844 and 320×658 exercised Freeze, Continuous Focus and Continuous Full. The checks verified actual release timestamps and all 15 Film Room options, not just the setting label. No paid CI or physical iPhone test.
