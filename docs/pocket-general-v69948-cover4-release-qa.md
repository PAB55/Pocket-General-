# V6.99.48 Cover 4 release smoke

Verification: December 21, 2026, 00:54 ET. Release commit
a626c72cd41225941d4e2eebdfa41499c1d53a07ec5d659a2980f881f194d290.

Independent Pages GET at `?v=6.99.48` matched the release asset and the
checked-out staged release document:
- HTML SHA-256: 25ac49573061374f181cbd44442532923763e5072d06c70d65526f7956b41114
- Simulation worker SHA-256: 4f43457e8e265fc3fa3ec7493f41df48a48cc1f63847b563c857c98cb1ca1c9d

Used exact downloaded files in a clean 390×844, touch-enabled Chromium
profile (direct Chromium networking returned an empty response; this
was not a physical iPhone test). Verified stock Broadcast field / Auto
resolution and that user-selected Read View / Lower Pixel Load settings
persisted through switching in and out of the drill. Selected **Cover 4
Practice · Quarters**, played Spacing reps 1 and 2 plus Dagger rep 1,
and opened the model-labeled Quarters notes in full Film Room after each.
The URL included `cover3flight=1`; the mode stayed ordinary Cover 4
practice and explicit navigation returned to regular Daily Five.

The previous paired RC browser test covered all six authored reps at
320 and 390 px, 15 throw choices in each Film Room, save isolation,
and identical matched Daily Five seed/outcome/time/EPA. This release
smoke did not alter or redeploy the worker. No main write by QA.
