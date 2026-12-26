"""Create a read-only 2026 listed jersey-number reference, not gameplay attributes."""
from pathlib import Path
import argparse,csv,gzip,hashlib,json,collections
SOURCE_SHA='ece3274b6eb5966c2fc208a4d118debb6fdce1dfb7882754870fa32c211e1c9f'
ROSTER_SHA='ad79a05432fc8bb98f67d6e5b4d9147adfefd894c7eea52f5609b090faeacd63'
DIMENSIONS_SHA="01a234d2a1c6bed231d0d74a2aa1d5d6ec9cdb56ec5449ecad80c10cb398b47a"
def build(source,roster,dimensions=None):
 if hashlib.sha256(Path(source).read_bytes()).hexdigest()!=SOURCE_SHA or hashlib.sha256(Path(roster).read_bytes()).hexdigest()!=ROSTER_SHA:raise ValueError('source/roster hash mismatch')
 index=collections.defaultdict(list)
 with gzip.open(source,'rt',encoding='utf8') as f:
  for r in csv.DictReader(f):
   if r['season']=='2026' and r['gsis_id']:index[r['gsis_id']].append(r)
 data=json.loads(Path(roster).read_text());matched={};reason=collections.Counter()
 for team,players in sorted(data['teams'].items()):
  for p in players:
   rows=index[p['id']]
   if len(rows)!=1:reason['idMissingOrAmbiguous']+=1;continue
   r=rows[0]
   if {'LA':'LAR'}.get(r['team'],r['team'])!=team:reason['teamMismatch']+=1;continue
   if r['full_name']!=p['name']:reason['nameMismatch']+=1;continue
   if r['status']!='ACT' or r['week']!='16':reason['notActiveWeek16']+=1;continue
   n=r['jersey_number']
   if not n.isascii() or not n.isdecimal() or not 0<=int(n)<=99:reason['invalidNumber']+=1;continue
   key=team+':'+p['id'];matched[key]=int(n)
 counts=collections.Counter((k.split(':')[0],n) for k,n in matched.items())
 for k in list(matched):
  if counts[(k.split(':')[0],matched[k])]>1:reason['ambiguousTeamNumber']+=1;del matched[k]
 result={'schema':1,'season':2026,'week':16,'source':{'url':'https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_2026.csv.gz','dictionary':'https://nflreadr.nflverse.com/articles/dictionary_rosters.html','sourceReadDateUtc':'2026-12-26','sha256Gzip':SOURCE_SHA,'license':'CC BY 4.0','attribution':'NFLverse 2026 season roster; Pocket General exact player/team/name active week-16 join'},'targetRosterSha256':ROSTER_SHA,'limitations':'Listed roster jersey numbers, not confirmed game-day uniforms; retain only exact active week-16 identity and unambiguous team number, no invented or reassigned numbers. Visual presentation only.','count':len(matched),'excluded':dict(reason),'players':matched}
 # Same exact roster join; dimensions are the separately audited source.
 if dimensions is None:dimensions=Path(roster).with_name('2026-listed-dimensions.json')
 dimsfile=Path(dimensions)
 if hashlib.sha256(dimsfile.read_bytes()).hexdigest()!=DIMENSIONS_SHA:raise ValueError('dimensions hash mismatch')
 dims=json.loads(dimsfile.read_text())['players'];builds={}
 for key,n in matched.items():
  v=dims.get(key)
  if not v or v['sourceStatus']!='ACT' or v['sourceWeek']!=16 or v.get('sourceNameMismatch') or v.get('sourceTeamMismatch'):continue
  h,w=v.get('listedHeightIn'),v.get('listedWeightLb')
  if not isinstance(h,(int,float)) or not isinstance(w,(int,float)) or not 65<=h<=82 or not 150<=w<=400:continue
  builds[key.split(':')[0]+':'+str(n)]=round(703*w/(h*h)*10)
 result['buildIndex']={'method':'listed weight / listed height squared, 703 conversion; tenths, visual-only stylized build proxy; unique exact listed team and jersey number; no measured body dimensions or gameplay weight','dimensionsSha256':DIMENSIONS_SHA,'count':len(builds),'byTeamNumber':dict(sorted(builds.items()))}
 return result
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('source');a.add_argument('roster');a.add_argument('out');p=a.parse_args();r=build(p.source,p.roster);Path(p.out).write_text('window.PG_JERSEY_NUMBERS='+json.dumps(r,separators=(',',':'))+';\n');print(json.dumps({'count':r['count'],'excluded':r['excluded']}))
