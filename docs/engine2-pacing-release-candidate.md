# Opt-in matched Coach-drive pacing check

This candidate is based on production V6.99.43
(`7535a5e9fa8f7368c1ed75553a239708e06a529be99818e365d59911a981b1e8`).
It does not include any experimental 3D player, tip, mesh fallback or
ball-presentation changes.

Open the opt-in matched Coach drive, then **Drive pacing check**.
Select **Match at fixed 1.50× mobile** to test both renderers at the same
backing size. The comparison link retains the fixed setting, reloads
the page, and starts fresh evidence for the paired arm. It does not
write a renderer or resolution preference. If a drive ends early,
use **Repeat matched drive** and call the same plays again. Keep the
same camera, phone orientation and zoom in both arms.

**Read drive sample** shows the actual renderer and render size used
during the active plays. A row needs five completed snaps on that
renderer/size plus 120 retained active frame intervals before it
says **Sample ready to compare**. The readout includes p95 and intervals
over 50 ms; mixed-renderer/size snaps are not credited. Sample readiness
does not mean the device or renderer passed. Data is local to the page
and there is no telemetry upload, saved preference, or instrumentation
session on the normal game page. The fixed mode applies only to mobile
opt-in Coach drives; standard adaptive quality and paused 4K review
behavior are unchanged.

Verification commands (both renderer arms, regular-page isolation and
exact game receipts against the untouched source checkout):

```sh
node scripts/performance_diagnostics_test.cjs
node scripts/engine2_pacing_gate_test.cjs
PG_BROWSER=webkit python scripts/engine2_pacing_touch_audit.py /path/to/V6.99.43
```

Linux software-browser timing shows instrumentation function, not
physical iPhone performance or GPU/compositor timings.
