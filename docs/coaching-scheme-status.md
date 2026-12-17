# Where the coaching schemes and training are used

| Mode | What runs | What does not |
| --- | --- | --- |
| Daily Five | Seeded game situations and the shared player/ball simulator. Modeled coverages or supported chart labels when actually provided. | The optional franchise-trained coverage prior and franchise-specific opponent memory. |
| Cover 1, 2 and 3 Practice | Authored six-rep rotations, grouped into three paired lessons. Cover 1 practice deliberately contrasts man and zone. Cover 2 teaches sink versus flat; Cover 3 trains the curl/flat read. | A learned play caller changing the lesson mid-set. |
| Coach Mode | Standalone drive. Manual play calls or coordinator-selected initial play; optional AI QB uses observed positions and hand-written read scores. Call Pass offers Slants, Stick, Mesh, Smash, Flood, Dagger and Verticals. | A trained model replacing the playbook or selecting defensive rules. Standalone Coach Mode is not a franchise save. |
| Dynasty, Season, Career | Modeled game situations, usable charted opponent tendencies when enough exist, and bounded local opponent memory from completed snaps. Dynasty also supports the Coach/QB split. | Experimental features are not automatically enabled. The live engine still uses explicit movement and assignment rules, not an end-to-end model controlling 22 players. |

## What has been trained

The [million-scenario curriculum](million-scenario-training.md) trains **which
play call to choose**, not every player’s movement inside that call. The
synthetic stage reuses production-physics pilot outcomes; one million
scenario indices do not mean one million unique tracking clips or games.

In a franchise, **Game Settings → Franchise Defensive AI → Experimental ·
trained coverage prior** enables a frozen, bounded adjustment to
existing coverage-call weights. It does not add new coverages or teach a
safety whom to carry. In a franchise matchup the historical situation can
be replayed with a new simulated coverage; the original call remains
source metadata rather than the live call. The independent [240-scenario prior test](../data/benchmarks/trained-coverage-prior-v681.json)
changed 24 calls but did not establish that the defense was better, so
the switch defaults off. **CPU League Learning** is a separate optional
mode for weekly simulated possessions. These are not switches for Daily Five.

The checked-in 2026 calibration snapshot contains 25,305 play-by-play
records through week 14 and zero coverage-charting rows in that particular
calibration pack. Separate charting or imported tracking can add observations
where available; a situation with an NFL down, distance and team is not
proof of an observed assignment, footwork or route. The passes, swaps,
landmarks and pressure are modeled unless the scenario explicitly supplies
applicable observations. See [data sources](../DATA_SOURCES.md).

Work on safety leverage, seam/flat responsibilities and deep-route
handoffs is distinct from selecting a coverage. It must improve paired
play tests, preserve real offense-created openings and not merely change
an aggregate by forcing extra interceptions. The research scripts on this
branch do not change the live simulator.
