# Daily Five release-to-arrival audit, Dec 21

Live baseline: V6.99.51, GitHub Pages index and simulation worker bytes match the checked-out gameplay. This is targeted browser reproduction using the authored Daily Five rotations, not a completion-rate sample, an NFL calibration result, or a native iPhone test.

## Method

- Two dates (Dec 20 and Dec 21), both five-snap sets in Chromium touch contexts, 375 and 390 CSS px respectively. Repeat the same seeds in the pocket and moving right (roll command at 0.48 s; release at 0.95 s). The audit pins only these command times; it does not override random draws or the physics.
- Probe all 15 same-time choices per snap, including tight and deeper controls. "Open short/intermediate" means at least three yards of release separation and no more than 24 yards of downfield distance from the QB to the intended point. Deliberately pick a diagnostic miss if available, not a model of how people play.
- Commit the selected throw through the game controls. Check receiver/style/release, completion or turnover status, recorded catch geometry and credited contact against the isolated probe; final gain/reason after YAC can differ from the catch result. Incompletions also go through Film Room and back to grade.
- 20 selected browser snaps, 300 resolved choices, 59 met the open-at-release and depth screen. In that screen: 42 completions, six difficult reaches, six contested breakups, three off-target reaches, one deflection, one routine drop; no picks. Across all 300 diagnostic choices, eight interceptions. These are counts, not population rates.

| Actual browser example | Gap at release → attempt | Reach | Matched control |
|---|---:|---:|---|
| Dec 20 Slot Fade, pocket touch | 5.72 → 9.83 yd | 1.43 yd | Same receiver/time pocket bullet completed, 0.82 yd reach. |
| Dec 20 Slot Fade, rollout touch | 5.82 → 5.77 yd | 1.41 yd | Same receiver/time rollout bullet completed, 0.78 yd reach. |
| Dec 20 Comeback, pocket vs rollout lob | 3.95 → 3.04 vs 3.73 → 0.95 yd | 1.28 vs 1.39 yd | Same seed, target, style and release. The rollout miss was contested; the pocket miss was a difficult reach. |
| Dec 21 Mills, rollout lob | 6.51 → 3.93 yd | 1.24 yd | Same receiver/time rollout bullet and touch completed, 0.74 and 0.68 yd reach. |

Separately replayed three complete five-snap sets to confirm the routine-drop candidate, forcing this same receiver and style only on the fifth snap. The rollout dropped at both 375 and 390 CSS px with identical geometry; the 390 px pocket control was a contested breakup (0.90 yd arrival separation). The reproducible open drop is Dec 21 Mills: rollout right, receiver index 2, bullet. Its catch attempt was 4.95 yd clear, with a 0.52 yd reach and no off-target or contact flag. The 96.4% number is conditional on that physical catch attempt, not the pre-release completion estimate. This single event is not evidence that all open catches should be guaranteed.

No production change. Next: test an independent set of routine drops and the ball-to-hands/defender geometry with late and pressured controls; tune only if consistent excess appears.

```sh
CHROMIUM_PATH=/path/to/chromium DAILY_WINDOW_REPORT=/tmp/daily-window.json python scripts/daily_live_window_touch_audit.py 21 390 roll
CHROMIUM_PATH=/path/to/chromium DAILY_WINDOW_REPORT=/tmp/daily-mills.json python scripts/daily_live_window_touch_audit.py 21 390 roll mills
```
