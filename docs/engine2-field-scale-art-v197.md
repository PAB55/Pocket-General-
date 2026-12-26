# Original full-team 3D field-scale art, V6.99.197

Actual user-facing 3D link selects the resident full-team weighted
renderer. At phone scale, original helmets and shoulder-pad materials
were relatively hard to distinguish. The weighted asset now uses a
broader, more prominent upper protective dome for the non-QB role
groups, a deeper shoulder-cap silhouette and better visual contrast.
The QB retains the original helmet shell geometry after a clearance
audit, and all lower helmet/cage geometry stays at the previous size.
Helmet width for skill/line groups is 0.4704→0.6132 bind units, while
pad width, mesh vertex/index counts, bone weights, rig anchors, hand
endpoints, root positions, and ball physics are unchanged. No new
render pass or triangle added. Standard player graphics are not
changed; this is the normal full-team 3D visual asset, not another
opt-in style switch.

The paired pose audit covers 5,962 rendered actor poses and 11,924
glove/helmet side checks. Same actor-hand intersections (6), exact
same triangle crossings (90), no new intersections, maximum bounding
overlap unchanged. The comparative geometry/affine test covers 132
rendered frames, 2,865 actors, 128,925 bone rows and 5,730 exact hand
endpoints. Actual browser touch and Film checks use the real resident
skinned-team backend, not the packed fallback. Native iPhone performance
remains a separate matched-device acceptance gate; this art pass is
not a claim of solved locomotion or equivalence to any other game.

Earlier V194–196 standalone paired scripts used the packed 3D path;
their earlier actual public smoke tests exercised the resident skinned
team. The three paired test routes now select and explicitly assert
the actual weighted team renderer, in addition to standard graphics.
