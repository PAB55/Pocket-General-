"""Descriptive audit only, no release change. Official 2026 clean normal kickoffs."""
import csv,gzip,hashlib,re,json,statistics,collections,sys
source=sys.argv[1]
sha=hashlib.sha256(open(source,'rb').read()).hexdigest()
assert sha=='299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c'
# Track only predeclared eligible outcomes and exact next same-game scrimmage.
rows=list(csv.DictReader(gzip.open(source,'rt',encoding='utf-8-sig')))
reasons=collections.Counter()
selected=[]
def yes(row,k):return row.get(k) in ('1','1.0')
def num(s):
 try:return int(float(s))
 except (TypeError,ValueError):return None
for i,r in enumerate(rows):
 if r['season_type']!='REG' or not yes(r,'kickoff_attempt') or not 1<=num(r['week'])<=15:continue
 reasons['total']+=1
 if any(yes(r,k) for k in ('penalty','fumble_lost','own_kickoff_recovery','own_kickoff_recovery_td','return_touchdown','kickoff_out_of_bounds')) or r['play_type']!='kickoff':
  reasons['nonclean']+=1;continue
 # Ordinary kick from own35, not safety kick or penalty-shifted/on-side.
 m=re.search(r'kicks (\d+) yards from ([A-Z]{2,3}) 35\b',r['desc'])
 if not m or m.group(2)==r['return_team'] or 'onside' in r['desc'].lower():
  reasons['not_ordinary']+=1;continue
 team=r['return_team'];q=r['qtr']
 n=None
 for t in rows[i+1:i+12]:
  if t['game_id']!=r['game_id'] or t['qtr']!=q or yes(t,'penalty') or yes(t,'kickoff_attempt') or t['play_type'] in ('punt','field_goal','extra_point'):break
  if t['play_type'] in ('run','pass','qb_kneel','qb_spike'):
   n=t;break
 if not n or not team or n['posteam']!=team or num(n['down'])!=1 or num(n['yardline_100']) is None:
  reasons['no_linked_scrimmage']+=1;continue
 spot=100-num(n['yardline_100'])
 if not 1<=spot<=99:reasons['invalid_spot']+=1;continue
 if yes(r,'touchback'):
  # 2026 rule ordinary kickoff touchback 20/35, actual PBP must say same.
  if spot not in (20,35) or not re.search(r'Touchback to the '+re.escape(team)+r' '+str(spot)+r'\b',r['desc'],re.I):
   reasons['unreconciled_touchback']+=1;continue
  kind='touchback'
 else:
  ret=num(r['return_yards'])
  if ret is None or not yes(r,'kickoff_attempt') or 65-int(m.group(1))+ret!=spot:
   reasons['unreconciled_return']+=1;continue
  kind='return'
 # Pooled model, not a pick-six-specific fit. Count only the last preceding scoring play.
 after_pick_six=False
 for prior in reversed(rows[max(0,i-10):i]):
  if prior['game_id']!=r['game_id'] or yes(prior,'kickoff_attempt'):break
  if yes(prior,'touchdown') and not yes(prior,'extra_point_attempt') and not yes(prior,'two_point_attempt'):
   after_pick_six=yes(prior,'interception') and yes(prior,'return_touchdown');break
 selected.append({'game':r['game_id'],'week':num(r['week']),'play':num(r['play_id']),'nextPlay':num(n['play_id']),'kind':kind,'afterPickSix':after_pick_six,'halfStart':r['qtr'] in ('1','3') and num(r['quarter_seconds_remaining'])==900,'spot':spot,'kickDistance':int(m.group(1)),'returnYards':num(r['return_yards'])})
 reasons[kind]+=1
def report(rows):
 spots=[r['spot'] for r in rows]
 return {'n':len(rows),'touchback':sum(r['kind']=='touchback' for r in rows),'return':sum(r['kind']=='return' for r in rows),'mean':statistics.mean(spots),'median':statistics.median(spots),'spot25':spots.count(25),'maeFixed25':statistics.mean(abs(x-25) for x in spots),'histogram':sorted(collections.Counter(spots).items()),'byKind':{k:sorted(collections.Counter(r['spot'] for r in rows if r['kind']==k).items()) for k in ('touchback','return')}}
train=[r for r in selected if r['week']<=12];test=[r for r in selected if r['week']>=13]
tr,te=report(train),report(test)
h=tr['histogram'];n=tr['n']
pair=sum(c*d*abs(x-y) for x,c in h for y,d in h)/n**2
crps=sum(d*(sum(c*abs(x-y) for x,c in h)/n-.5*pair) for y,d in te['histogram'])/te['n']
openingTest=[r for r in test if r['halfStart']]
openingCRPS=statistics.mean(sum(c*abs(x-r['spot']) for x,c in h)/n-.5*pair for r in openingTest)
out={'pickSixSubgroup':{'train':sum(r['afterPickSix'] for r in train),'heldout':sum(r['afterPickSix'] for r in test)},'openingHeldout':{'n':len(openingTest),'mean':statistics.mean(r['spot'] for r in openingTest),'fixed25CRPS':statistics.mean(abs(r['spot']-25) for r in openingTest),'empiricalCRPS':openingCRPS},'sourceSHA256':sha,'exclusions':dict(reasons),'train':tr,'test':te,'heldoutEvaluation':{'fixed25CRPS':te['maeFixed25'],'empiricalCRPS':crps,'fixed25MeanBias':25-te['mean'],'empiricalMeanBias':tr['mean']-te['mean']},'rows':selected}
open(sys.argv[2],'w').write(json.dumps(out,indent=2))
print(json.dumps({k:v for k,v in out.items() if k!='rows'},indent=2))
