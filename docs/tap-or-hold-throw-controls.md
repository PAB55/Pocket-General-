# Tap or Hold throw controls

Pocket General retains Freeze as the default and the existing Continuous controls (outside Daily Five). In regular Daily Five and other QB-controlled game modes, use the compact **Tap or Hold** pre-snap option or Game Settings → Throw Timing. A saved preference persists locally. Elite Daily Five continues to use its own timed-preview/live-selection rules. Coach-only AI remains in control of its quarterback.

* Tap a receiver on the field or a receiver button: lob after a 0.22-second double-tap window.
* Hold the receiver for 0.25 seconds or tap that same receiver a second time within the window: bullet.
* Keyboard or assistive activation: Enter/Space (or native button activation) releases a lob, Shift+Enter or Shift+Space releases a bullet.
* To choose Touch, use Freeze or the existing Continuous controls.

The rush **keeps moving** through the gestures; the timers use the presented live football clock. The clock, target availability, pocket limit, possession, pass-worker input, recorded actual release, flags, play grade, EPA, passer rating and 15-way Film Room continue to use the existing game path. A gesture cannot release after the whistle or cause a wall-clock catch-up throw. Another receiver supersedes a pending tap; dragging, a canceled pointer, moving the QB, camera changes and a hidden/backgrounded tab cancel uncommitted input. The blocking snap-exchange path buffers an early committed pass until the QB secures the ball. Freeze, Continuous, and Elite are independent.

Run `node scripts/tap_hold_throw_test.cjs` for pure gesture transitions. Run `CHROMIUM_PATH=/path/to/chromium python scripts/tap_hold_touch_audit.py` for matched-entry actual touch and Film Room evidence (320/390, regular and 3D preview). `PG_WIDTHS`, `PG_CASES`, and `PG_BOTH` permit smaller independent runs. The browser test holds a reproducible setup decision clock, then releases the football clock for the single and hold gestures. Double tap is delivered as two real touch activations while the test holds the setup anchor. These are phone-sized Chromium checks, not iPhone performance or NFL-model calibration. `python scripts/tap_hold_freeze_control.py` checks the preserved Freeze behavior at both widths.
