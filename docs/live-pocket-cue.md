# Read the pocket during the play

The regular game shows **Pocket clear**, **Closing**, or **Pressure** while
you can make a passing decision. In All-22 and Read View it outlines the
rusher responsible for the current cue. Helmet Cam shows the same label;
left and right are relative to the QB looking downfield. Selecting a receiver
freezes the cue with the rest of the play. Film Room does not show this live
helper; its sack marker still shows the defender who recorded the tackle.

The cue uses current QB, rusher and blocker positions plus up to 120 ms of
already-observed movement. It discounts an established blocker between a
rusher and the QB, but still flags a rusher who gets within 1.1 yards.
Direction describes the present pressure, not where a sack will happen or
which escape direction is safest. No future sack timer or throw result is
used. The cue changes neither the pressure applied by the simulator nor
the physics or throw odds.
