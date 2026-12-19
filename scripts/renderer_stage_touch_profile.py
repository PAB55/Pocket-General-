"""Measure where JS spends time on matched standard and 3D Coach drives."""
import json, mimetypes, os, statistics, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
from io import BytesIO
from PIL import Image, ImageChops
indexed_visual='--indexed-visual' in sys.argv
indexed_loss='--indexed-loss' in sys.argv
use_webkit='--webkit' in sys.argv
indexed=indexed_visual or indexed_loss or '--indexed' in sys.argv
cull='--cull' in sys.argv
lod_visual='--lod-visual' in sys.argv
lod=lod_visual or '--lod' in sys.argv
fault='--fault' in sys.argv
bounded=fault or '--bounded' in sys.argv
widths=[int(x) for x in sys.argv[1:] if x.isdigit()] or [390,320]
base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text()
i=raw.rindex('})();')
hook="""
let task=null,used=false,moved=false,measures={},locked=false,previousActive=null,visualProbe=false;
const nativeDraw=draw;
const active=()=>['live','flight','yac','scramble'].includes(phase)&&!physicsPending;
function sampleCall(key,fn,args,context){
 if(!active())return fn.apply(context,args);
 const at=performance.now(),value=fn.apply(context,args);
 (measures[key]??=[]).push(performance.now()-at);return value;
}
const savedP=paintEngine2Preview,savedF=field,savedL=placeReceiverTags;
window.pgRenderStage=sampleCall;
const savedBegin=beginSpriteLayer,savedTags=drawReceiverTags,savedAtmosphere=drawStadiumAtmosphere;
let spriteBatch=null,meshBatch=null,lastFaces=null,verifyIndex=false;
beginSpriteLayer=function(...a){
 const result=sampleCall('beginLayer',savedBegin,a,this);
 const batch=gpuLayers?.batch;
 if(batch&&batch!==spriteBatch){
  spriteBatch=batch;
  const fn=batch.flush;batch.flush=function(...b){return sampleCall('spriteFlush',fn,b,this);};
 }
 return result;
};
drawReceiverTags=function(...a){return sampleCall('tagsAndTargets',savedTags,a,this);};
drawStadiumAtmosphere=function(...a){return sampleCall('atmosphere',savedAtmosphere,a,this);};

paintEngine2Preview=function(...a){
 if(!locked&&window.PGEngine2Players3D){
  const shader=window.PGEngine2Players3D.buildFaces;
  window.PGEngine2Players3D.buildFaces=function(...p){
   if(visualProbe){
    const i=p[0].entities.findIndex(e=>e.team==='defense');
    p[1]=p[1].slice();p[1][i*2]=-12;p[1][i*2+1]=p[6].top-p[6].depth*.27;
   }
   const result=sampleCall('buildFaces',shader,p,this);
   if(verifyIndex)lastFaces=result.faces;
   if(active())(measures.faceCount??=[]).push(result.faces.length);
   return result;
  };
  locked=true;
 }
 const result=sampleCall('preview',savedP,a,this);
 const batch=engine2PreviewGPU?.batch;
 if(batch&&batch!==meshBatch){
  meshBatch=batch;
  for(const [key,name] of [['flush','meshFlush'],['submit','meshSubmit']]){
   const fn=batch[key];batch[key]=function(...b){return sampleCall(name,fn,b,this);};
  }
 }
 return result;
};
field=function(...a){return sampleCall('field',savedF,a,this);};
placeReceiverTags=function(...a){return sampleCall('labels',savedL,a,this);};
const nativeTick=tick;
tick=function(now){
 if(active()){
  if(previousActive!==null)(measures.activeDrawGap??=[]).push(now-previousActive);
  previousActive=now;
 }else previousActive=null;
 return nativeTick(now);
};
draw=function(){
 const ret=sampleCall('wholeDraw',nativeDraw,[],this);
 if(task==='roll'&&!moved&&phase==='live'&&t>=.56&&!physicsPending){
  moved=true;queueMicrotask(()=>{if(phase!=='live')return;t=.56;extend(1);});
 }
 if((task==='pass'||task==='roll'&&moved)&&!used&&phase==='live'&&t>=.98&&!physicsPending){
  used=true;queueMicrotask(()=>{if(phase!=='live')return;t=.98;playbackStamp=performance.now()+1000;
   choose(1);releaseSelected('touch');});
 }
 return ret;
};
let comparisonCanvases=null;
window.compareIndices=()=>{
 verifyIndex=true;draw();verifyIndex=false;
 if(!lastFaces?.length||!engine2FrameActive)throw Error('No 3D faces to compare');
 if(!comparisonCanvases)comparisonCanvases=[false,true].map(indexed=>{
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{alpha:true,depth:true,antialias:true});
  return {canvas,gl,batch:window.PGHelmetGPU.createHelmetBatch(canvas,gl,false,indexed)};
 });
 const pixels=()=>comparisonCanvases.map(({canvas,gl,batch})=>{
  if(!batch.begin(cv.width,cv.height,{width:W,height:H,near:1}))throw Error('Comparison begin failed');
  gl.clear(gl.COLOR_BUFFER_BIT);
  if(!batch.submit(lastFaces)||!batch.flush())throw Error('Comparison draw failed');
  const p=new Uint8Array(canvas.width*canvas.height*4);
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Comparison pixel read failed');
  return p;
 });
 const [a,b]=pixels();
 let painted=0,changed=0;
 for(let i=0;i<a.length;i+=4){
  if(a[i+3])painted++;
  if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;
 }
 return {painted,changed,faces:lastFaces.length};
};
window.inspectCull=()=>{
 const collect=mode=>{
  window.pgCull=mode;draw();
  if(!engine2FrameActive)throw Error('3D unavailable');
  const canvas=gpuLayers.canvas,gl=canvas.getContext('webgl'),w=canvas.width,h=canvas.height;
  const pixels=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.getError()!==gl.NO_ERROR)throw Error('readPixels failed');
  return pixels;
 };
 const original=collect(null);
 const compare=pixels=>{
  let changed=0,significant=0,max=0;
  for(let i=0;i<pixels.length;i+=4){
   const d=Math.max(Math.abs(pixels[i]-original[i]),Math.abs(pixels[i+1]-original[i+1]),
                    Math.abs(pixels[i+2]-original[i+2]),Math.abs(pixels[i+3]-original[i+3]));
   if(d){changed++;max=Math.max(max,d);if(d>16)significant++;}
  }
  return {changed,significant,max};
 };
 const results={cw:compare(collect('cw')),ccw:compare(collect('ccw')),restored:compare(collect(null))};
 return results;
};
window.pinVisualUniforms=probe=>{
 visualProbe=probe;
 const get=uniformVisual;
 uniformVisual=(_,def)=>get(def?'DEN':'BUF',def);
 draw();
};
window.armDriveAudit=mode=>{
 task=mode;used=false;moved=false;measures={};previousActive=null;
 if(task==='run')callRunBall('INSIDE ZONE',1);
};
window.driveAudit=()=>({phase,settled:!preShift,renderer:engine2FrameActive,measures,
 record:record&&{result:record.result,gain:record.gain,release:record.release,roll:record.rollVisual??null,
 epa:record.epa?.value,rating:$('vpassrating').textContent},snaps:sessionStats.snaps,
 saves:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))});
"""
source=raw[:i]+hook+raw[i:]
def run(browser, width, arm):
 context=browser.new_context(viewport={'width':width,'height':844 if width==390 else 658},
  device_scale_factor=3,has_touch=True,is_mobile=True,service_workers='block')
 requests=[]
 def asset(f):
  if f=='index.html':
   page=source
   if lod and arm:
    call='projection,data.action,false,true,equipment)'
    assert page.count(call)==1
    page=page.replace(call,'projection,data.action,false,true,equipment,true)')
   if indexed and arm:
    factory='gpuLayers.batch.mesh(window.PGHelmetGPU?.createHelmetBatch)'
    assert page.count(factory)==1
    page=page.replace(factory,'gpuLayers.batch.mesh((canvas,gl)=>window.PGHelmetGPU?.createHelmetBatch(canvas,gl,false,true))')
   if bounded and arm:
    factory='gpuLayers.batch.mesh(window.PGHelmetGPU?.createHelmetBatch)'
    assert page.count(factory)==1
    page=page.replace(factory,'gpuLayers.batch.mesh((canvas,gl)=>window.PGHelmetGPU?.createHelmetBatch(canvas,gl,true))')
   if not ((fault or indexed_loss) and arm):return page
   return page.replace('const ret=sampleCall', '''
 if(task==='run'&&active()&&engine2FrameActive&&t>=.15&&!window.pgFault){
  const gl=gpuLayers.canvas.getContext('webgl');
  if(gl){FAULT_ACTION;window.pgFault={draws:0,elapsed:null,at:performance.now()};}
 }
 const ret=sampleCall'''.replace('FAULT_ACTION',"gl.getExtension('WEBGL_lose_context').loseContext()" if indexed_loss else 'gl.enable(-1)')).replace(" if(task==='roll'", '''
 if(window.pgFault&&window.pgFault.elapsed===null){
  window.pgFault.draws++;
  if(!engine2FrameActive){window.pgFault.elapsed=performance.now()-window.pgFault.at;window.pgFault.backend=performanceBackend();}
 }
 if(task==='roll' ''')

  if f!='engine/helmet-gpu.js':return (root/f).read_bytes()
  text=(root/f).read_text()
  if cull:
   original='gl.disable(gl.CULL_FACE);'
   assert text.count(original)==1
   text=text.replace(original,original+'''if(sharedGL&&window.pgCull){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(window.pgCull==='cw'?gl.CW:gl.CCW);}''')
   original='if(sharedGL)gl.disable(gl.DEPTH_TEST);'
   assert text.count(original)==1
   text=text.replace(original,original+'''if(sharedGL&&window.pgCull){gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);}''')
  for token,name in [('gl.bufferData(gl.ARRAY_BUFFER,writer.data(),gl.STREAM_DRAW)','meshBufferData'),
                     ('gl.drawArrays(gl.TRIANGLES,0,writer.count)','meshDrawArrays'),
                     ('gl.getError()','meshGetError')]:
   assert text.count(token)==1,(name,text.count(token))
   text=text.replace(token,f"(window.pgRenderStage?window.pgRenderStage('{name}',()=>{token},[],null):{token})")
  return text
 def route(r):
  u=r.request.url
  if not u.startswith(base):return r.abort()
  f=urlsplit(u[len(base):]).path or 'index.html';requests.append(f)
  if f.endswith(('.json','.csv','.gz')):return r.abort()
  try:r.fulfill(status=200,body=asset(f),
    content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:r.abort()
 context.route('**/*',route)
 p=context.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'?drive3d=1'+('' if arm or bounded or lod or cull or indexed else '&engine2surface=regular'),wait_until='domcontentloaded')
 p.wait_for_function('driveAudit().phase==="pre"')
 if arm or bounded or lod or cull or indexed:p.wait_for_function('driveAudit().renderer')
 report=[]
 image=None
 if lod:
  field=p.locator('.field-column canvas').filter(visible=True).first
  # Capture the settled field, not the post-play report or any browser chrome.
  p.wait_for_function('driveAudit().settled')
  p.evaluate('pinVisualUniforms',lod_visual)
  p.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  image=Image.open(BytesIO(field.screenshot())).convert('RGB')
  if os.environ.get('PG_LOD_IMAGES'):image.save(Path(os.environ['PG_LOD_IMAGES'])/f'{width}-{arm}.png')
 def inspect_cull(label):
  result=p.evaluate('inspectCull()')
  assert result['restored']['changed']==0,(label,result)
  return result
 variants={}
 def compare_indices(label):
  result=p.evaluate('compareIndices()')
  assert result['painted']>200 and result['changed']==0,(label,result)
  variants[label]=result
 if indexed_visual and arm:
  p.wait_for_function('driveAudit().settled')
  compare_indices('presnap')
 if cull:
  p.wait_for_function('driveAudit().settled')
  variants['presnap']=inspect_cull('presnap')
 if lod_visual:
  assert not errors,errors
  context.close()
  return report,image
 for j,mode in enumerate(('run','pass','roll','sack')):
  p.wait_for_function('driveAudit().settled&&driveAudit().phase==="pre"')
  p.evaluate('armDriveAudit',mode)
  if mode!='run':p.get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function('driveAudit().phase==="post"',timeout=45000)
  row=p.evaluate('driveAudit()')
  assert len(row['measures']['wholeDraw'])>4 and isinstance(row['record']['epa'],(float,int)),row
  if indexed and not (indexed_loss and arm):assert row['renderer'] and len(row['measures']['faceCount'])>4,row
  if indexed_loss and arm:assert not row['renderer'],row
  if mode=='run':assert row['record']['result']=='HANDOFF',row
  if mode=='roll':assert row['record']['roll']['dir']==1 and row['record']['release']==.98,row
  if (fault or indexed_loss) and arm:
   injected=p.evaluate('window.pgFault')
   assert injected and 1<=injected['draws']<=12 and injected['backend']=='canvas-all22',injected
   if j==0:print(json.dumps({'width':width,'fault':injected}),file=sys.stderr,flush=True)
  if indexed_visual and arm:compare_indices(f'{mode}-end')
  if cull:
   variants[f'{mode}-end']=inspect_cull(mode)
  if mode in ('pass','roll'):
   p.get_by_role('button',name='TEACH TAPE',exact=True).tap()
   p.wait_for_function('driveAudit().phase==="film"')
   p.locator('#vtapeadvanced').tap()
   assert p.locator('#vscrub').is_visible()
   if cull or indexed_visual and arm:
    p.locator('#vscrub').evaluate("(e)=>{e.value=450;e.dispatchEvent(new Event('input',{bubbles:true}));}")
    if cull:variants[f'{mode}-film']=inspect_cull(f'{mode} film')
    else:compare_indices(f'{mode}-film')
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   assert p.evaluate('driveAudit().record')==row['record']
  report.append(row)
  if j<3:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  print(json.dumps({'width':width,'arm':arm,'snap':mode,'result':row['record']['result']}),file=sys.stderr,flush=True)
 assert not errors,errors
 context.close()
 if indexed_visual and arm:print(json.dumps({'width':width,'indexedVisual':variants}),file=sys.stderr,flush=True)
 if cull:print(json.dumps({'width':width,'cullVisual':variants}),flush=True)
 return report,image

with sync_playwright() as pw:
 b=pw.webkit.launch() if use_webkit else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for width in widths:
  if cull:
   run(b,width,1)
   continue
  arms=[run(b,width,arm) for arm in ((0,1) if width==390 else (1,0))]
  if width==320:arms.reverse()
  (a,ai),(c,ci)=arms
  pixels=None
  if lod:
   assert ai.size==ci.size,(ai.size,ci.size)
   diff=ImageChops.difference(ai,ci)
   pixels={'size':ai.size,'box':diff.getbbox(),'changed':sum(x!=b'\0\0\0' for x in map(bytes,zip(*(iter(diff.tobytes()),)*3)))}
   if lod_visual:assert pixels['box'] and pixels['box'][3]<ai.height*.34,pixels
  assert [(r['record'],r['snaps'],r['saves']) for r in a]==[(r['record'],r['snaps'],r['saves']) for r in c]
  def metrics(arm):
   out={}
   for key in ('activeDrawGap','faceCount','wholeDraw','labels','field','preview','buildFaces','beginLayer','tagsAndTargets','atmosphere','spriteFlush','meshSubmit','meshFlush','meshBufferData','meshDrawArrays','meshGetError'):
    t=sorted(x for row in arm for x in row['measures'].get(key,[]))
    if t:out[key]={'n':len(t),'mean':round(statistics.mean(t),3),
                   **({'over50':sum(x>50 for x in t)} if key!='faceCount' else {}),'p50':round(statistics.median(t),3),'p95':round(t[int(.95*(len(t)-1))],3)}
   return out
  print(json.dumps({'width':width,'records':[r['record'] for r in a],'baseline' if bounded or lod or indexed else 'standard':metrics(a),'indexed' if indexed else 'distantMesh' if lod else 'bounded' if bounded else 'preview':metrics(c),'visual':pixels}),flush=True)
 b.close()
