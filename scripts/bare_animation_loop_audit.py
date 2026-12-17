import json,os,sys
from playwright.sync_api import sync_playwright
HTML='''<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#152431;color:#fff} canvas{display:block;width:100%;height:350px}button{width:100%;height:55px}main{padding:280px 0}</style>
<main><canvas width="780" height="700"></canvas><div id="toolbar"></div></main>'''
SCRIPT="""async ({paint,reset})=>{
 const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),bar=document.querySelector('#toolbar');
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const frames=[],timers=[];let p=null;
 let heartbeat=setInterval(()=>{let n=performance.now();if(p!==null)timers.push([n,n-p]);p=n;},25);
 for(let i=0;i<10;i++){
  bar.innerHTML='<button>Snap</button>';
  if(i&1)canvas.scrollIntoView({block:'center'});
  await sleep(180);
  const t=await new Promise(resolve=>{bar.firstChild.onclick=()=>{
   const started=performance.now(),rows=[];
   bar.innerHTML='<button>Throw</button><button>Roll right</button>';
   if(reset)canvas.width=canvas.width;
   let last=null;
   const tick=ts=>{if(last!==null)rows.push([ts-last,last-started,performance.now()]);last=ts;
     if(paint){ctx.fillStyle='#29713f';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff';ctx.fillRect(20+(ts-started)*.33,300,20,20);}
     if(ts-started>425)resolve({started,rows});else requestAnimationFrame(tick);
   };
   requestAnimationFrame(tick);
  };bar.firstChild.click();});
  frames.push(t);
 }
 clearInterval(heartbeat);
 return {frames:frames.map(x=>({max:Math.max(0,...x.rows.map(r=>r[0])),first:x.rows[0],n:x.rows.length})),timerMax:Math.max(0,...timers.map(r=>r[1]))};
}"""
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ['webkit','chromium']:
  browser=getattr(pw,engine).launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if engine=='chromium' else {}))
  for paint,reset in [(False,False),(True,False),(True,True)]:
   with browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2) as ctx:
    p=ctx.new_page();p.set_content(HTML)
    r=p.evaluate(SCRIPT,{'paint':paint,'reset':reset})
    print(json.dumps({'engine':engine,'paint':paint,'reset':reset,**r}),flush=True)
  browser.close()
