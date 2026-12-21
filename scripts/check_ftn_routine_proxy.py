#!/usr/bin/env python3
"""Reproduce the frozen FTN routine-catch proxy split from bundled totals only."""
import json
from pathlib import Path

BENCHMARK = Path(__file__).resolve().parents[1] / 'data/benchmarks/ftn-pocket-throw-reference.json'
SPLITS = {'2024–25 reference': ('2024', '2025'), '2026 partial comparison': ('2026',)}
EXPECTED = {
    ('2024–25 reference', 'in'): (692, 12672),
    ('2024–25 reference', 'out'): (105, 1818),
    ('2026 partial comparison', 'in'): (275, 4770),
    ('2026 partial comparison', 'out'): (39, 723),
}


def main():
    report = json.loads(BENCHMARK.read_text(encoding='utf-8'))
    rows = {}
    for row in report['routine_reference']:
        key = row['season'], row['pocket']
        if key in rows:
            raise SystemExit(f'Duplicate aggregate: {key}')
        rows[key] = row['chart_drops'], row['catchable_uncontested']
    if set(rows) != {(year, pocket) for year in ('2024', '2025', '2026', 'pooled')
                    for pocket in ('in', 'out')}:
        raise SystemExit('Unexpected seasons or pocket split in frozen benchmark')
    for split, years in SPLITS.items():
        for pocket in ('in', 'out'):
            counts = tuple(sum(rows[year, pocket][i] for year in years) for i in range(2))
            if counts != EXPECTED[split, pocket]:
                raise SystemExit(f'Frozen aggregate changed for {split}, {pocket}: {counts}')
            drops, eligible = counts
            print(f'{split}, {pocket} pocket: {drops}/{eligible} ({drops / eligible:.2%})')
    for pocket in ('in', 'out'):
        if rows['pooled', pocket] != tuple(
            sum(EXPECTED[split, pocket][i] for split in SPLITS) for i in range(2)
        ):
            raise SystemExit(f'Pooled totals do not reconcile for {pocket} pocket')
    exclusions = report['excluded']
    print(f"Pooled exclusions: uncharted={exclusions['uncharted']}; "
          f"missing location/depth/hit={exclusions['missing_location_depth_or_hit']}")
    print('Unavailable from published aggregates: split exclusions, missing drop labels, '
          'distinct games, distinct players, and cluster uncertainty.')


if __name__ == '__main__':
    main()
