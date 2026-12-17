# Physical iPhone: Daily Five All-22 pacing

An iPhone Safari report on V6.94 recorded 394 active WebGL field intervals:
41 ms median, 51 ms p95, 100 ms max, about 24.8 frames/s. The JavaScript
draw was 2 ms median and 3 ms p95 for that same backend. Five snap-to-draw
samples were 41 ms median and 75 ms p95. The actual active backend was
`gpu-field`; there were no Helmet Cam or Engine 2.0 samples. The old
diagnostics hard-coded an older build label. The build badge and updated
report now use the same label.

Short draw calls measure frame submission, not GPU work or screen
presentation. The 2.50× active density supports a controlled test of GPU
load; it does not by itself establish the cause of the stutter. The phone
showed the yellow battery icon (Low Power Mode); hold that setting fixed
when comparing resolution options. Test it separately rather than changing
both at once. A software Chromium trace in a separate session is not
evidence of the cause on this phone.

**Lower pixel load** is an optional 1.5× mobile ceiling in Game Settings →
Performance Diagnostics → Live resolution. Auto is unchanged, and the
lower setting never increases a pre-existing more conservative cap.
The option does not change the renderer, viewport framing, football
simulation, or 4K paused review. The report names the actual active pixel
dimensions; selecting another setting resets measurements so samples
aren't mixed.

For an on-device comparison, play five All-22 snaps per setting with
the same game mode, renderer and power settings. Compare active
`gpu-field` frame intervals and counts above 50 ms. A lower JavaScript
draw time alone does not qualify as a fix. Do not qualify Engine 2.0
defaults from this report.
