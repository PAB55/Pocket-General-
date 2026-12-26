# Option route settle (V6.99.198)

The endpoint of a receiver's option route used a generic movement
integrator on every tick, even after the receiver had selected the
option target and arrived at the same near-rest stopping envelope
used by ordinary capped routes. That produced thousands of visible
velocity sign reversals while the player was almost motionless.

This change uses the existing bounded endpoint brake for a selected
option target within the same 0.13 yard, 0.65 yd/s envelope. No new
speed or odds parameters; the route/read decision, momentum on the
approach, scramble behavior and tracked trajectories are unchanged.
No position is snapped. Non-option routes and the existing disabled
settle flag remain unchanged. This is a specific receiver motion
correction, not a complete gait or NFL tracking model.

Two fixed modeled actual-roster matrices (240 option hot routes each)
verified 351 routes with at least 12 ticks after entering the envelope.
Post-near travel fell from 63.51 to 2.19 simulated yards (96.56%).
Observed velocity reversals fell from 13,515 to 10 (99.93%). All 351
test contexts reduced travel, identical actual prior path. One fresh
case carried through and returned slightly farther from the target
while retaining lower total travel and no direction reversal. This
is not a claim that all receivers now settle instantly.

Same actual roster throw-probe matrices: 28,305 available options,
23,698 byte-exact, 112 changed outcomes, net -4 completions and -3
interceptions. The existing release/contact model, odds and
off-target flags are unchanged. Some physical target or responder
locations changed causally even for other receivers in that play, so
those contact changes are reported rather than claimed identical.
All 480 option-flag-disabled clips and 288 ordinary-route probes
were exact. Available release windows did not change. Real local
touch use of HOT ROUTE → OPTION in the Season game, same modeled
Tampa 2 case, demonstrated 62→1 position-derived direction reversals
and .351→.169 yards of wandering; both standard and actual resident
full-team 3D used the same corrected route, freeze, pass and Film
Room/next snap. Four actual roster regression fixtures include the
old, flagged-off route and the corrected route.

No actual NFL tracking or native iPhone performance claims; the
source data represents our modeled roster and scenario trajectories.
