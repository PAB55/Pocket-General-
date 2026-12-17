# Reproducing a reported throw

For a targeted pass in the regular modeled game, open **Teach Tape**, then
**Full film analysis** and **Save throw evidence** before starting the next
snap. Share the downloaded JSON when reporting a questionable throw, rather
than trying to match the play from a screenshot.

The file contains the release event, exact on-field positions fed to the pass
solver, the effective QB/receiver simulation values (without their names),
the recorded result, and the displayed decision grade and odds. It does not
include account data, browser storage, or a franchise save. The game keeps
only the current throw in memory and makes no network request for the export.
Passes using imported player-tracking data are excluded.

From this repository, with the matching engine checked out:

```sh
node scripts/replay_throw_evidence.cjs path/to/pocket-general-throw.json
```

For older evidence, use the worker from that release as the optional second
argument. Use a trusted repository copy for the worker; the evidence file is
read as JSON, not as code.

The verifier compares the physical result, placement, contact/attempt geometry,
end time, and yards including any continuation. It does not rerun the
pre-release search or re-grade the decision. The recorded odds are model
estimates, not independently measured NFL odds.
