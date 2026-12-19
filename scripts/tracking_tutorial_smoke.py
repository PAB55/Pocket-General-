"""Offline importer smoke test for the NFL's public 2017 tutorial, not a coverage fit."""
import argparse
from collections import Counter, defaultdict
import csv
import json
import math
from pathlib import Path

GAME = '2017090700'
ANCHORS = {'68': (15, 49, 70, -1), '938': (15, 43, 50, 1), '309': (15, 51, None, -1)}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def rows(file):
    with file.open(newline='', encoding='utf-8-sig') as stream:
        yield from csv.DictReader(stream)

def marker(frames, tag, optional=False):
    hits = [frame for frame, group in frames.items() if any(r['event'] == tag for r in group)]
    if optional and not hits:
        return None
    require(len(hits) == 1, f'Expected one frame for {tag}, found {hits}')
    return hits[0]

def points(group):
    teams = Counter(r['team'] for r in group)
    require(teams == {'home': 11, 'away': 11, 'ball': 1}, f'Invalid participant counts: {teams}')
    ids = {r['nflId'] for r in group if r['team'] != 'ball'}
    require(len(ids) == 22 and 'NA' not in ids, 'Missing or duplicate player ID')
    result = [(r['team'], float(r['x']), float(r['y'])) for r in group]
    require(all(0 <= x <= 120 and -.5 <= y <= 53.85 for _, x, y in result), 'Invalid coordinate')
    return result

def measure(play, game, frames):
    home, away = game['homeTeamAbbr'], game['visitorTeamAbbr']
    team, side = play['possessionTeam'], play['yardlineSide']
    yard = int(play['yardlineNumber'])
    require(team in (home, away) and side in (home, away) and 1 <= yard < 50, 'Ambiguous play spot')
    spot = yard if team == side else 100-yard
    offense = 'home' if team == home else 'away'
    snap = marker(frames, 'ball_snap')
    release = marker(frames, 'pass_forward')
    arrival = marker(frames, 'pass_arrived', optional=True)
    require(snap < release and (arrival is None or release < arrival), 'Invalid marker order')
    audited = {}
    for frame in range(snap, (arrival if arrival is not None else release) + 1):
        require(frame in frames, f'Missing frame: {frame}')
        audited[frame] = points(frames[frame])
    def ball(frame):
        return next((x, y) for k, x, y in audited[frame] if k == 'ball')
    snap_x, _ = ball(snap)
    a, b = abs(snap_x-(10+spot)), abs(snap_x-(110-spot))
    require(min(a, b) <= 3 and abs(a-b)>=3, 'Cannot resolve direction from snap/yard line')
    direction = 1 if a < b else -1
    def normalize(x, y):
        return direction*(x-(10+spot if direction==1 else 110-spot)), direction*(y-80/3)
    release_ball = normalize(*ball(release))
    gaps = [math.dist(normalize(x,y),release_ball) for k,x,y in audited[release] if k not in (offense,'ball')]
    anchors = (snap, release, arrival, direction)
    return anchors, {'snap_frame':snap, 'release_frame':release, 'arrival_frame':arrival,
                     'direction':direction, 'checked_frames':len(audited),
                     'snap_to_release_s':(release-snap)/10,
                     'release_to_arrival_s':None if arrival is None else (arrival-release)/10,
                     'release_ball_depth_yd':round(release_ball[0],2),
                     'nearest_defender_to_release_ball_yd':round(min(gaps),2)}

def main(directory):
    records = list(rows(directory/'games.csv'))
    games = [r for r in records if r['gameId'] == GAME]
    require(len(games) == 1, 'Expected a unique tutorial game')
    plays = [r for r in rows(directory/'plays.csv') if r['gameId']==GAME and r['playId'] in ANCHORS]
    require(Counter(r['playId'] for r in plays)==dict.fromkeys(ANCHORS, 1), 'Missing or duplicate plays')
    frames = {key:defaultdict(list) for key in ANCHORS}
    for row in rows(directory/f'tracking_gameId_{GAME}.csv'):
        if row['gameId']==GAME and row['playId'] in frames:
            frames[row['playId']][int(row['frame.id'])].append(row)
    output = {}
    for play in plays:
        key = play['playId']
        anchor, output[key] = measure(play, games[0], frames[key])
        require(anchor == ANCHORS[key], f'Unexpected tutorial anchors {key}: {anchor}')
    return output

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Directory with the three official tutorial CSVs')
    args=parser.parse_args()
    print(json.dumps(main(args.directory), indent=2, sort_keys=True))
