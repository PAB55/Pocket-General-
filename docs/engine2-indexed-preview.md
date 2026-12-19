# Shared 3D indexed preview (V6.99.28)

The ordinary game, default 3D preview, and standalone Helmet Cam are
unchanged. The indexed variant requires `?drive3d=1&engine2mesh=indexed`
on the shared 3D surface. The existing regular-renderer comparison and
Canvas fallback remain available.

The preview reuses duplicated corner data without changing the triangle
stream, color, winding, camera, motion, timing, physics, or grading.
The expanded stream matched across 132 sampled pass and run scenes and
the two tested WebGL paths drew the same pixels in 14 Chromium frames.
Geometry data fell 22.7% including indices; this is not a frame-rate
claim.

Matched phone-sized four-snap drives:

| Software browser and width | Baseline callback p95 | Indexed callback p95 | Gaps >50 ms, before → after |
| --- | ---: | ---: | ---: |
| Chromium 390 px | 33.3 ms | 16.8 ms | 6/565 → 0/585 |
| Chromium 320 px | 16.8 ms | 16.7 ms | 0/604 → 0/602 |
| Linux WebKit 390 px | 35 ms | 32 ms | 8/476 → 9/495 |
| Linux WebKit 320 px | 27 ms | 28 ms | 9/568 → 7/569 |

The WebKit timing was broadly similar rather than a repeat of the wider
Chromium gain. Both WebKit viewport tests forced a GL context loss during
the handoff and switched to Canvas on the next draw. The handoff and
following pocket completion, rollout completion and sack preserved
results, release timing, EPA, passer rating, saves and Film Room.

Keep this opt-in. None of these tests ran on a physical iPhone.
