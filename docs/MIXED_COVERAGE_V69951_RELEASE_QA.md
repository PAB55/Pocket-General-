# V6.99.51 Mixed Coverage release QA

- Released commit: `e3ca6115eeebece06beedbdcea95677f14d7e2abc8db5f8293dc6de0b3a3a090`.
- Downloaded directly from GitHub Pages and matched against that commit: HTML SHA-256 `23517df91f20155372cba5df892fcd5dd0d7968d8399590e9897c06cf809f829`; worker SHA-256 `4f43457e8e265fc3fa3ec7493f41df48a48cc1f63847b563c857c98cb1ca1c9d`.
- Replayed those bytes in isolated touch Chromium using the release's `scripts/mixed_coverage_touch_audit.py`. This is a production-asset browser smoke, not a physical-device timing test. The harness fixes the date and throw selection for repeatability.
- At both 390 and 320 CSS pixels, played two consecutive four-snap blocks (16 total). Each included Cover 1, Cover 2, Cover 3, and Cover 4 exactly once, with no back-to-back repeat. Round one used the same FLOOD concept against Cover 1 and Cover 3; round two used SPACING against Cover 2 and Cover 4. The call stayed hidden through throw choice, then the result and modeled Film Room showed the look and all 15 throw choices. No practice stat persistence, preview flag leakage, page errors, or horizontal overflow. Returning to Daily Five exactly matched the V6.99.50 control's outcome, release, gain, end time, and in-game EPA.
- No gameplay mechanics or forecasting change is claimed. No native iPhone, tracking-based coverage validation, or new tuning was part of this check.
