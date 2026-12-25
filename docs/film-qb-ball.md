# Film Room: the quarterback's recorded pre-release ball marker

The advanced recorded replay previously omitted the football between the
snap and the throw or handoff, even though the live QB marker appeared.
The existing marker now follows the recorded QB at those same times.
The recorded snap exchange, pass trajectory, carried ball and alternate
throw previews still draw through their own existing paths, with no
second QB marker at or after those transitions. No new trajectory or
possession evidence is invented for unresolved or unsupported plays.

This is presentation-only. No live input, player coordinates, worker,
catch/interception decision, grade, EPA, passer rating, or saved stats
change. Guided film coverage cues and read-view graphics stay unchanged.
It does not add a new snap animation when one was not recorded.

Validation: `node scripts/film_qb_ball_test.cjs` covers recorded event
boundaries and exclusions. The two `film_held_ball_*_touch_audit.py`
tests use actual phone-sized browser receiver/throw/Coach/Dynasty controls
and the actual advanced Film Room scrubber. With fixed isolated deck
clocks, compare the result, EPA, rating, frames and saved statistics
against the prior build; inspect only the added pre-release marker.
Desktop software-browser results do not establish native iPhone FPS.
