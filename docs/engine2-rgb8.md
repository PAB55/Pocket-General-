# Engine 2.0 opt-in RGB packing

Use `?drive3d=1&engine2rgb8=1` to compare a compact vertex layout with the default 3D preview. The same 32-bit position and depth components are followed by three normalized 8-bit channels and one alignment byte instead of three 32-bit color components. Action, geometry, draw order, shading quantization, and render size are unchanged. The regular renderer, standalone Helmet Cam mesh and default shared 3D preview still use their previous formats.

The CPU regression compares all decoded colors, positions and depth exactly across 80 pass and run snapshots, including all 256 color values and buffer rollback on invalid input. This removes one third of player-mesh upload bytes; it does not remove triangles or draw calls. It is not proof of lower callback latency or native iPhone performance.

Test commands:
```sh
node scripts/engine2_rgb8_test.cjs
node scripts/helmet_gpu_test.cjs
python scripts/engine2_rgb8_browser_test.py chromium
python scripts/engine2_rgb8_browser_test.py webkit
```
The browser test renders all 256 channel levels through both layouts and verifies raw framebuffer pixels and WebGL attribute types.
