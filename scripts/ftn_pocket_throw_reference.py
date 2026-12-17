#!/usr/bin/env python3
"""Aggregate already downloaded FTN / nflverse files; never infer release motion."""
import argparse
import csv
import gzip
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source_dir', type=Path)
parser.add_argument('--years', nargs='+', type=int, default=[2024, 2025, 2026])
args = parser.parse_args()
groups, routine, inputs, missing = defaultdict(Counter), defaultdict(Counter), {}, Counter()
for season in args.years:
    ftn = args.source_dir / f'ftn_charting_{season}.csv'
    pbp = args.source_dir / f'play_by_play_{season}.csv.gz'
    for file in (ftn, pbp):
        with file.open('rb') as stream:
            inputs[file.name] = hashlib.file_digest(stream, 'sha256').hexdigest()
    with ftn.open(newline='') as f:
        chart = {}
        for row in csv.DictReader(f):
            key = row['nflverse_game_id'], row['nflverse_play_id']
            if key in chart:
                raise ValueError(f'Duplicate charted play: {key}')
            chart[key] = row
    with gzip.open(pbp, 'rt', newline='') as f:
        for row in csv.DictReader(f):
            if row['season_type'] != 'REG' or row['pass_attempt'] != '1':
                continue
            card = chart.get((row['game_id'], row['play_id']))
            if not card:
                missing['uncharted'] += 1
                continue
            if card['is_throw_away'] != 'FALSE' or card['is_screen_pass'] != 'FALSE':
                continue
            if row['qb_hit'] not in ('0', '1') or not row['air_yards'] or card['is_qb_out_of_pocket'] not in ('TRUE', 'FALSE'):
                missing['missing_location_depth_or_hit'] += 1
                continue
            yards = float(row['air_yards'])
            depth = 'behind LOS' if yards < 0 else '0–9' if yards < 10 else '10–19' if yards < 20 else '20+'
            pocket = 'out' if card['is_qb_out_of_pocket'] == 'TRUE' else 'in'
            hit = 'hit' if row['qb_hit'] == '1' else 'not recorded hit'
            if (0 <= yards <= 18 and row['qb_hit'] == '0'
                    and card['is_catchable_ball'] == 'TRUE' and card['is_contested_ball'] == 'FALSE'):
                for year in (str(season), 'pooled'):
                    g = routine[year, pocket]
                    g['catchable_uncontested'] += 1
                    g['chart_drops'] += card['is_drop'] == 'TRUE'
                    g['completed'] += row['complete_pass'] == '1'
                    g['interceptions'] += row['interception'] == '1'
            for year in (str(season), 'pooled'):
                g = groups[year, pocket, hit, depth]
                g['attempts'] += 1
                g['completed'] += row['complete_pass'] == '1'
                g['interceptions'] += row['interception'] == '1'
                g['known_catchability'] += card['is_catchable_ball'] in ('TRUE', 'FALSE')
                g['catchable'] += card['is_catchable_ball'] == 'TRUE'
                g['chart_drops'] += card['is_drop'] == 'TRUE'
report = {
    'scope': 'Regular season only, joined FTN charting and nflverse play-by-play. Excludes screens and throwaways. 2026 is partial in the locked source snapshot.',
    'limits': 'Out of pocket is charted location, not a planned rollout or measured speed at release. QB not hit does not imply clean protection. Descriptive split; does not identify the effect of motion.',
    'inputs_sha256': inputs, 'excluded': dict(missing),
    'routine_reference_scope': '0–18 air yards, catchable, uncontested, no recorded QB hit (not a pressure or movement label).',
    'routine_reference': [{'season': year, 'pocket': pocket, **dict(g)} for (year, pocket), g in sorted(routine.items())],
    'groups': [{'season': year, 'pocket': pocket, 'qb_hit': hit, 'air_yards': depth, **dict(g)}
               for (year, pocket, hit, depth), g in sorted(groups.items())],
}
print(json.dumps(report, indent=2, ensure_ascii=False))
