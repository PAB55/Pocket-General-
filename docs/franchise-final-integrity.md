# One eligibility rule for recorded Franchise finals
The league scoreboard and Franchise Wire already excluded duplicated, wrong
round, impossible score, unscheduled opponent and future/current-unfinished
results. Some statistical screens independently checked only the week and
score, which could disagree with the standings and count a saved invalid
fixture's yards, QB comparisons and EPA. All context-aware team, player,
recap, call-usage, receiving, defensive and year-to-year reports now share the
same final eligibility rule. The existing score and ledger-level
reconciliation tests still apply. An unverified game slot is not a zero
statistic or a completed game. Coverage counts include withheld saved slots
where applicable.

Existing saved records are read-only. A new year archive retains the original
schedule, team, last week and pending-final flag, so its known fixture/time
evidence is still available after rollover. Older archives without that
evidence retain the previous valid-score/week/uniqueness checks; no historical
fixtures or player statistics are fabricated.

Synthetic malformed-save touch audit at 320 and 390 CSS-pixel viewports:
the prior scoreboard had one correct final, but Team Stats and QB comparison
counted 3 regular-season finals (1,923 yards, 3–0) plus a future postseason
game. Verified final only: 120 recorded yards, 1–0, regular/postseason
separation, with 55 yards from a valid legacy archive retained in career
totals. Tabs and archive serializer leave the original fixture untouched.
Valid normal game, controlled real resolver recaps, special-teams archives,
standings and career carry-over are tested separately.
