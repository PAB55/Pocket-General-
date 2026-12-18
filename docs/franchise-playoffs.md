# Franchise HQ: Playoffs

The Playoffs tab presents projected seeds during the regular season, then the actual campaign bracket by round. It shows the user's next pairing or first-round bye, winning teams, the champion, and which finals were recorded by the player versus simulated by the league. Later rounds appear only when the established playoff engine reseeds them. No additional simulations or save writes run when viewing the tab. The postseason engine, tiebreakers, player statistics and team saves are unchanged.

`scripts/franchise_playoffs_touch_audit.py` uses the existing playoff engine to progress a seeded campaign at two phone widths. It checks projected seeds, recorded and simulated score labels, next-round reseeding, the champion, and save equality while navigating the dashboard.
