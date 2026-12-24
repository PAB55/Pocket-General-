# V6.99.76 — possession handoff continuity

## Shared playback

When a complete pass or interception ended flight, tickFrame drew the first
return/YAC frame at the catch time and reset the playback clock to null. The
next animation callback drew the already-visible catch frame again before
advancing the play. The old physical replay data shows duplicate catch-time
draws in the standard renderer as well as in the 3D preview. Anchor the
continuation to the current presentation clock after the continuation is
ready; the next callback can advance. The existing elapsed-step cap remains,
and actual user receiver Freeze, tap/hold, motion and audible, throw
animation start, and designed-run snap exchange are unchanged. Processing time
spent constructing the continuation is not charged to the subsequent play.

## Caught-pass locomotion

The old receiver ballcarrier initial velocity was a 100ms backward-looking
average of its flight motion, clamped independently per velocity component.
Straight routes often matched already, but turns in that period lost or
gained velocity at the catch. Use the actually observed final flight-frame
velocity, with vector magnitude bounded by the existing receiver's speed
rating. This keeps the first run-after-catch step constrained to the existing
13yd/s² acceleration envelope. Do not change the catch point, pass odds,
decision grading, receiver availability, pursuit, tackling, handoff,
designed QB movement, scramble or imported positional tracking. The worker
and synchronous browser use the same code. Diagnostic query yacmomentum=0
explicitly selects the legacy calculation and preserves that setting in
the recorded throw receipt; ordinary play defaults to the new model.

Two independent 72-scenario synthetic field-position / coverage blocks
(6120 legal alternatives, 3075 completions, 3045 exact non-catches) had
2854 continuations with a subsequent frame. Old arrival velocity-change
p95 1.102/1.124 yd/s became 0.217/0.217, equal to the modeled maximum
acceleration times one 60Hz step. Old worst jump 1.175 yd/s. Same incoming
position, catch time and pre-catch throw results. 213 completed throws
had changed gain or terminal reason due the new physical starting momentum;
aggregate YAC decreased about 0.024yd/completion, 20+ YAC count stayed 112,
touchdowns 417→413. No catch odds or target risk tuning; no claim of NFL
positional calibration. Default vs tested shadow exact on the second
block. The separate actual touch regression compares decision score,
catch position, arrival time and recorded Film Room against the legacy
flag at both phone widths.
