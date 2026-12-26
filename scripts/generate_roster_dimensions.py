"""Generate a read-only, provenance-preserving listed-dimensions sidecar.
Not gameplay attributes, mass dynamics, or an updated roster/depth chart.
"""
import argparse
import collections
import csv
import gzip
import hashlib
import json
from pathlib import Path

SOURCE_URL = 'https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_2026.csv.gz'
DICTIONARY = 'https://nflreadr.nflverse.com/articles/dictionary_rosters.html'
SOURCE_SHA = '7f3f396ed7fbef2c3d14e2a8dcd830f4d382cc916cf3119c22a364c7c6174d74'
LIVE_SHA = 'ad79a05432fc8bb98f67d6e5b4d9147adfefd894c7eea52f5609b090faeacd63'
SEASON = 2026
def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def normalize_team(team):
    return {'LA': 'LAR'}.get(team, team)

def positive_int(value):
    # Do not convert blanks, fractions, zeros or malformed strings to a body size.
    if not isinstance(value,str) or not value.isascii() or not value.isdecimal():
        return None
    n = int(value)
    return n if n > 0 else None

def index_rows(rows):
    index = collections.defaultdict(list)
    for row in rows:
        if row['season'] == str(SEASON) and row['gsis_id']:
            index[row['gsis_id']].append(row)
    return index

def match_dimensions(index, team, live):
    rows = index.get(live['id'], [])
    if len(rows) != 1:
        return {'flags': ['missingSourceId' if not rows else 'ambiguousSourceId']}
    row=rows[0]
    if normalize_team(row['team']) != team:
        return {'flags': ['sourceTeamMismatch']}
    flags=[]
    if live['name'] != row['full_name']:
        flags.append('sourceNameMismatch')
    height=positive_int(row['height'])
    weight=positive_int(row['weight'])
    if height is None: flags.append('missingOrInvalidHeight')
    if weight is None: flags.append('missingOrInvalidWeight')
    result={'sourceWeek':positive_int(row['week']), 'sourceStatus':row['status'] or None}
    # A pair is either accepted or absent; no partly specified collision body.
    if height is not None and weight is not None:
        result.update(listedHeightIn=height,listedWeightLb=weight)
    if flags:
        result['flags']=flags
    return result

def build(source, roster):
    source_sha=digest(source); roster_sha=digest(roster)
    if source_sha != SOURCE_SHA or roster_sha != LIVE_SHA:
        raise ValueError('Input hash mismatch; review source and roster, do not silently rebase')
    with gzip.open(source,'rt',encoding='utf-8') as f:
        rows=list(csv.DictReader(f))
    pack=json.loads(Path(roster).read_text())
    if pack['season'] != SEASON:
        raise ValueError('Incorrect roster season')
    index=index_rows(rows)
    records={};ids=set()
    for team,players in sorted(pack['teams'].items()):
        for player in sorted(players,key=lambda p:p['id']):
            pid=player['id']
            if pid in ids or not pid:
                raise ValueError('Missing or duplicate live identity')
            ids.add(pid)
            records[team+':'+pid]=match_dimensions(index,team,player)
    counts=collections.Counter()
    for d in records.values():
        counts['pairedListedDimensions' if 'listedHeightIn' in d else 'unavailablePair']+=1
        for flag in d.get('flags',[]):counts[flag]+=1
    return {
        'schema':1,
        'season':SEASON,
        'source':{
            'url':SOURCE_URL,'dictionary':DICTIONARY,'sha256Gzip':source_sha,
            'license':'CC BY 4.0','attribution':'NFLverse season roster data; Pocket General filtered exact identity join',
            'heightUnit':'inches','weightUnit':'pounds','sourceReadDateUtc':'2026-12-26'
        },
        'targetRoster':{'sha256':roster_sha,'repoHead':'681efc3d23fdc27984ed2e2cc5e71dbe3f898d2b9894f2b06189302b36dac879'},
        'limitations':[
            'Listed season roster measurements, not game-day tracking; source status/week do not update the target roster.',
            'sourceNameMismatch flags exact text disagreement despite exact unique GSIS and team; review before use.',
            'Unknown or ambiguous identities are not assigned dimensions; absence is not zero.',
            'No player geometry, pad width, contact dynamics, effective collision mass or gameplay ratings.'
        ],
        'counts':dict(counts),
        'players':records
    }

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source');p.add_argument('roster');p.add_argument('output')
    a=p.parse_args()
    data=build(a.source,a.roster)
    # Deterministic serialization. No update to current roster, scripts or browser.
    Path(a.output).write_text(json.dumps(data,sort_keys=True,separators=(',',':'))+'\n')
    print(json.dumps(data['counts'],sort_keys=True))
if __name__=='__main__':main()
