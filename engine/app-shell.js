'use strict';
(function(){
 const root=document.getElementById('pg5'),button=document.getElementById('vappscreen'),help=document.getElementById('vapphelp'),close=document.getElementById('vappclose');
 if(!root||!button||!help||!close)return;
 const media=window.matchMedia('(display-mode: standalone)');
 let manual=false;
 function installed(){return media.matches||window.navigator.standalone===true;}
 function sync(){const standalone=installed(),active=standalone||!!document.fullscreenElement||manual;root.dataset.appShell=active?'on':'off';button.hidden=standalone;button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',active?'Exit app view':'Enter full-screen app view');button.textContent=active?'×':'⛶';}
 function fallback(){manual=true;sync();if(typeof help.showModal==='function'&&!help.open)help.showModal();}
 button.addEventListener('click',async()=>{if(['live','choose','flight','yac','scramble','motion','opponent'].includes(root.dataset.phase))return;
  if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}manual=false;sync();return;}
  if(manual){manual=false;sync();return;}
  if(document.fullscreenEnabled&&typeof document.documentElement.requestFullscreen==='function'){try{await document.documentElement.requestFullscreen();sync();return;}catch{}}
  fallback();
 });
 close.addEventListener('click',()=>help.close());document.addEventListener('fullscreenchange',sync);media.addEventListener?.('change',sync);sync();
})();
