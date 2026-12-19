# Short/intermediate defender closing · December 19
V6.99.30 (a47bc09) remains the production baseline; Pages HTML and worker matched the checkout. This audit changes no runtime code.

## Isolate the mechanism
On short/intermediate modeled zone throws, shorten only the lead used by underneath zone defenders to steer toward the ball. Preserve defender speed, recognition delay, rush/contact odds formulas, routes, decision rules and the V6.99.30 routine-catch rule. This is a sensitivity test of pursuit lead, not a proposed general nerf or an NFL calibration.

On 4,830 fixed synthetic choices, man, deep/behind-the-line, and Pro controls matched on all 2,796 choices. Open at release, 328→329 completions over 617 choices and picks unchanged at 2. Tight at release, 566→660 completions over 1,417 choices, interceptions 92→84 and paired contested arrivals 467→255. The rule primarily made inherently tight throws easier, not the issue it was meant to solve. Do not deploy.

The arrival trace follows the winning nearest defender's identity from the release snapshot. It separates change in gap from the receiver's route and change from the defender's movement. This is a geometric decomposition, not causal NFL evidence. It checks that stripping diagnostics gives exactly the original worker output.

## Shipped Daily Five decks
Captured 25 presnap inputs from five Daily Five decks at 390×844 in touch Chromium, then audited 1,095 fixed throws. The shorter lead changed short/intermediate clean-pocket open-at-release completions from 152 to 165 of 236 and picks from 4 to 1. In the tight-at-release group, completions rose 167→212 of 443 but picks rose 19→31; pressure controls changed too. The tight-throw/pick impact also disagreed with the synthetic sample. Reject this release candidate.

Of 264 on-target clean-pocket short/intermediate throws that were open at release, 251 recorded a catch attempt; 47 had a defender within 1.4 yards at arrival. Defender movement contributed more in 30 and the receiver's route more in 17. Mean contributions to the closing gap were 3.14 and 1.52 yards respectively. The arrival defender's mean straight-line displacement per second was 4.42 yd/s over the full flight; this is not peak speed or a field measurement. One of the 47 finished without a recorded ball-reaction turn by that defender. The evidence does not support a blanket speed change. Next, inspect the receiver leverage and defender pursuit cue on the closed-window plays separately, testing matched route and timing controls.

## Re-run
```sh
node scripts/short_zone_closing_audit.cjs
CHROMIUM_PATH=/path/to/chromium python scripts/short_zone_daily_inputs.py > /tmp/daily-closing-inputs.json
node scripts/short_zone_closing_audit.cjs /tmp/daily-closing-inputs.json
node scripts/short_zone_arrival_trace.cjs /tmp/daily-closing-inputs.json
```
