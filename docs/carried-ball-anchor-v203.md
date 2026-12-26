# Carried football alignment (V6.99.203)

This is a renderer-only correction. In the preceding release the carried marker was offset from the player's ground anchor, not the displayed right hand. On a roster-pinned 46-yard LAR completion the weighted 3D hand was 16.32–17.09 internal pixels (7.09–7.43 ball radii) from the marker during stable possession.

The displayed pose now supplies a frame-local right-hand anchor. The standard sprite uses its rendered hand; the helmet camera projects the real mesh hand; weighted, rigid resident and packed 3D use the same transforms as their actual geometry. Stale or unmatched player roots, no possession, and special goal-line/pick-six catches do not adopt the anchor. Existing contact-point interpolation is preserved, including the beginning of handoff. For world-aware rendering the marker's position is constrained to the authoritative boundary planes while retaining its hand height. The standard screen-only marker fades to its prior location when approaching a boundary or terminal tackle. This intentionally prevents a large presentation rig from visually awarding a score or leaving the field early. A clipped marker can still be separated from the schematic palm in a boundary tackle.

Validation:
- Actual roster-pinned touch controls, Freeze, pass selection, Film Room, and continuation. LAR completion (46 yards), inside-zone handoff, SF interception return, SF near-goal tackle, BUF secured-ball goal-line crossing, and MIA sideline completion. Exact football results/clock/EPA compared with the preceding release.
- Weighted, rigid and packed projection validated on 35 modeled receipt frames, including 30 owner anchors in each path, five cleared frames, and 34,650 unchanged weighted palette values. With the previous checkout, active geometry streams and faces are identical.
- Native handset performance, player-model artistry, and tracking-calibrated movement remain separate acceptance gates. This does not change football probabilities, player paths, contact outcomes, model calibration or graphics defaults.

Run:
```sh
node scripts/carried_ball_anchor_test.cjs
node scripts/carried_ball_mesh_anchor_test.cjs
BASELINE_ROOT=/path/to/previous/checkout node scripts/carried_ball_mesh_anchor_test.cjs
```
