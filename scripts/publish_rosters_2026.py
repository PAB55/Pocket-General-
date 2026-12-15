"""Publish 2026 active roster identities independently of PBP and NGS.
Run in a clean main clone: python scripts/publish_rosters_2026.py --publish
Without --publish, prepare files locally for review.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from datetime import datetime, timezone
import refresh_2026_franchise_data as src
import bundle_preloaded_2026 as bundle

ROOT = Path(__file__).resolve().parents[1]
ROSTER = "data/rosters/2026.json"
MANIFEST = "data/rosters/manifest-2026.json"
URL = src.ROOT + "/rosters/roster_2026.csv.gz"

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    if args.publish:
        if git("remote", "get-url", "origin") not in ("https://github.com/PAB55/Pocket-General-.git", "https://github.com/PAB55/Pocket-General-", "git@github.com:PAB55/Pocket-General-.git"):
            raise RuntimeError("Wrong repository")
        if git("branch", "--show-current") != "main" or git("status", "--porcelain"):
            raise RuntimeError("Use a clean main checkout")
        git("pull", "--ff-only", "origin", "main")
    # Capture the exact decompressed source bytes used by the roster builder.
    raw = src.download(URL)
    original = src.download
    def downloaded(url):
        if url != URL:
            raise ValueError("Unexpected source")
        return raw
    src.download = downloaded
    try:
        pack = src.rosters()
    finally:
        src.download = original
    teams = pack["teams"]
    if pack["season"] != 2026 or len(teams) != 32:
        raise ValueError("Incomplete 2026 roster")
    ids = set()
    for team, players in teams.items():
        if len(players) < 15:
            raise ValueError("Incomplete roster: " + team)
        for player in players:
            if not player["id"] or not player["name"] or player["status"] not in ("ACT", "ACTIVE"):
                raise ValueError("Invalid active player identity")
            key = (team, player["id"])
            if key in ids:
                raise ValueError("Duplicate identity")
            ids.add(key)
    src.write(ROOT / ROSTER, pack)
    digest = hashlib.sha256((ROOT / ROSTER).read_bytes()).hexdigest()
    src.write(ROOT / MANIFEST, {"schema": 1, "season": 2026, "generated_at": datetime.now(timezone.utc).isoformat(), "source_url": URL, "source_sha256_decompressed": hashlib.sha256(raw).hexdigest(), "source_license": "CC BY 4.0; NFLverse", "teams": len(teams), "identities": len(ids), "file": ROSTER, "sha256": digest})
    if all((ROOT / f).is_file() for f in ("data/profiles/2026.json", "data/scenarios/2026.json")):
        bundle.build(ROOT)
    print(json.dumps({"teams": len(teams), "identities": len(ids), "sha256": digest}))
    if args.publish:
        git("add", "--", ROSTER, MANIFEST, *([bundle.BUNDLE] if (ROOT / bundle.BUNDLE).is_file() else []))
        if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode:
            git("commit", "-m", "Publish validated 2026 NFLverse roster identities")
            git("push", "origin", "main")

if __name__ == "__main__":
    main()
