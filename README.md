# Pocket General

Mobile-first quarterback simulation and film study. Independent of McCoy AI.

## Play on iPhone
Enable GitHub Pages in Settings → Pages → Deploy from a branch → main → / (root). Open the published URL in Safari. No Python or local server is required to play the baseline game.

## Controls
Motion, audible, hot routes before snap. Select a receiver to freeze the play; choose bullet, touch or lob. Extend, scramble or throw away under pressure. Numerical coach grades and film room. All-22 and helmet views; HD/4K; Daily Five, Unlimited and Full Drive.

## Data
2018–2026 season selector, default 2026. Generic profiles until real data is imported. The labeled 2024 demo snapshot is unverified. To import locally: `python3 -m pip install nflreadpy`, then `python3 sync_data.py`. Review applicable source data terms before redistributing imported data. The importer requires all nine seasons to succeed before replacing the data slot. The live import is not yet verified. The simulation is heuristic; physical and defensive attributes are not calibrated NFL tracking measurements. Season selection does not reconstruct historical games. Player comparisons are provisional style distances, not skill ratings or probabilities.

## Local play
`python3 -m http.server 8765 --bind 0.0.0.0` from this directory, on trusted Wi-Fi only. Open the computer's LAN IP on port 8765 on your phone. Stop with Ctrl+C. Do not expose the local server to the internet.
