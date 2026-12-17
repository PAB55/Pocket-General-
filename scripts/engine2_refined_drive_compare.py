import collections,json,sys
all_arms=[]
for path in sys.argv[1:]:
 rows=[json.loads(x) for x in open(path)]
 by=collections.defaultdict(list)
 for x in rows:by[x['arm']].append(x)
 regular=by.get('regular') or by.get('copy') or by.get('shared') or by.get('classic') or []
 def receipt(x):
  o=x['after'];return [x['before'],o['record'],o['spot'],o['down'],o['need'],o['done']]
 base=[receipt(x) for x in regular if x.get('after')]
 for arm,group in by.items():
  snaps=[x for x in group if x.get('after')];complete=any(x['event']=='complete' for x in group)
  if not snaps:continue
  all_arms.append({'browser':group[0]['engine'],'arm':arm,'viewport':group[0]['size'],'complete':complete,'matchControl':complete and [receipt(x) for x in snaps]==base,'films':group[-1].get('films'),'snaps':[receipt(x) for x in snaps],'servedBackends':[x['after']['seen'] for x in snaps],'stats':snaps[-1]['after']['stats']['backends']})
print(json.dumps(all_arms,indent=1))
