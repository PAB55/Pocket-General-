import json,sys
runs=[json.loads(x) for x in open(sys.argv[1])]
style=['result','gain','epa','release','benchmark']
base=runs[0]['results'] if runs else []
rows=[]
for a in runs:
 r=a['results'][-1];backend=r['stats']['backends']['gpu-field']
 assert sum(x['frame'] is not None for x in r['stats']['backends'].values())==1 and backend['frame'] is not None,a['mode']
 assert all(z['actual']['cap']==(2.5 if a['mode']=='auto' else 1.5) for z in a['results'])
 mismatch=[{k:[x[k],y[k]] for k in style if x[k]!=y[k]} for x,y in zip(base,a['results'])]
 rows.append({'run':a['run'],'mode':a['mode'],'webkit':a['webkit'],'size':[r['actual']['width'],r['actual']['height']],'frame':backend['frame'],'draw':backend['draw'],'snapToFirstDraw':r['stats']['snapToFirstDraw'],'film':a['film'],'outcomeDifference':{i+1:z for i,z in enumerate(mismatch) if z},'playEvidence':[{'result':z['result'],'epa':z['epa'],'gain':z['gain'],'release':z['release'],'benchmark':z['benchmark']} for z in a['results']]})
print(json.dumps({'notes':'Software GPU against exact V6.96 source. Not iPhone or native Safari performance.', 'rows':rows},indent=1))
