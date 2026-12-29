'use strict';
(function(scope){
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const meshPalettes={
  qb:[[233,178,65],[248,227,155],[50,57,70],[52,65,84],[242,209,178]],
  offense:[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],
  defense:[[194,51,65],[112,28,51],[248,178,183],[76,32,49],[185,126,102]]
 };
 const sphereRings=Array.from({length:5},(_,i)=>{
  const a=Math.PI*i/4;
  return Array.from({length:8},(_,j)=>{
   const b=Math.PI*j/4;
   return [Math.sin(a)*Math.sin(b),-Math.cos(a),Math.sin(a)*Math.cos(b)];
  });
 });
 const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
 // Possession is a replay decoration fixed by the recorded mesh, release and arrival.
 // Prep poses reference event times, but never advance the ball or read future positions.
 function ballPose(timeline,time){
  if(!timeline?.play||!Number.isFinite(time))return {owner:-1,qb:0,exchangeWith:-1,exchange:0,throwing:0,catching:0};
  const p=timeline.play,t=clamp(time,0,timeline.limit);
  const out={owner:-1,qb:0,exchangeWith:-1,exchange:0,throwing:0,catching:0};
  if(timeline.blocksAt){
   const m=p.mesh;
   out.owner=m===null||t<m?0:p.owner;
   if(m!==null){
    out.exchange=smooth((t-(m-.23))/.23)*(1-smooth((t-m)/.19));
    out.exchangeWith=p.owner;
   }
   return out;
  }
  if(p.release!==null){
   const age=t-p.release,extension=smooth((age+.07)/.17);
   out.qb=smooth((age+.22)/.15)*(1-extension);
   out.throwing=extension*(1-smooth((age-.10)/.18));
  }
  if(p.release===null||t<p.release){
   out.owner=0;
  }else{
   if(p.owner>=0&&t>=p.arrival){
    out.owner=p.owner;out.catching=1-smooth((t-p.arrival)/.22);
   }
  }
  return out;
 }
 // A stance foot travels opposite the body along its observed motion axis.
 // Swing returns with matching endpoint velocity and no ground penetration.
 // Drawn lift only: the shared gait still decides when and where each foot lands.
 const STRIDE_LIFT=1.7;
 function groundStep(cycles,side,pace,plant,weight,lineman){
  const phase=((cycles+(side>0?.5:0))%1+1)%1,u=phase<.5?phase*2:(phase-.5)*2;
  const cycle=1.20+Math.min(pace,10)*.115,amp=cycle*.25*smooth(pace/.95)*(1-.70*plant)*weight;
  const z=phase<.5?amp*(1-2*u):amp*(-1-2*u+12*u*u-8*u*u*u);
  const lift=phase<.5?0:Math.sin(Math.PI*u)**2*(lineman?.11:.19)*smooth(pace/2)*weight*(1-.62*plant);
  return {z,lift,phase};
 }
 // Smooth forward knee fold avoids singularities at extension.
 // Verify segment lengths against the unchanged presentation baseline.
 function fitGroundLeg(leg,foot){
  const H=leg.hip,dx=foot[0]-H[0],dy=foot[1]-H[1],dz=foot[2]-H[2],d=Math.hypot(dx,dy,dz);if(d<1e-6)return leg.knee;
  const ux=dx/d,uy=dy/d,uz=dz/d,px=Math.sign(H[0])*.04,scalar=px*ux+uz,bx=px-ux*scalar,by=-uy*scalar,bz=1-uz*scalar,bendLen=Math.hypot(bx,by,bz)||1;
  const height=(.075+.25*clamp(foot[1]-.065,0,.22))/bendLen;
  return [H[0]+dx*.50+bx*height,H[1]+dy*.50+by*height,H[2]+dz*.50+bz*height];
 }
 // All lengths are presentation units in yards. No coordinate is written back into the timeline.
 function rig(entity,positions,locomotion,contact,index,action=null,equipment=false,refinedMotion=false,groundScale=1){
  const j=index*2,k=index*8,kind=contact?.kind[index]||0,partner=contact?.partner[index]??-1;
  const weight=clamp(contact?.weight[index]||0,0,1),tackling=kind===4?weight:0,braced=kind===1||kind===4?weight:0,down=kind===6?weight:0,stagger=kind===3?weight:0;
  const hx=locomotion?.[k]??0,hz=locomotion?.[k+1]??0;
  let angle=Math.hypot(hx,hz)>.01?Math.atan2(hx,hz):entity.team==='offense'?0:Math.PI;
  const palm=action?.owner===index,mesh=action?.exchange||0;
  const qb=index===0,qbThrow=qb?(action?.throwing||0):0,qbLoad=qb?(action?.qb||0):0;
  const receiving=mesh>0&&action.exchangeWith===index;
  const awaitingCatch=!palm&&!qb&&!receiving&&(entity.team==='defense'||entity.role==='SKILL')&&action?.catchReceiver===index?clamp(action.catchReach||0,0,1):0;
  const catching=palm&&!qb?(action?.catching||0):awaitingCatch;
  const miss=!palm&&!qb&&entity.team==='offense'&&entity.role==='SKILL'&&action?.missReceiver===index?clamp(action.missBlend||0,0,1):0;
  const tip=!palm&&entity.team==='defense'&&action?.tipDefender===index?clamp(action.tipBlend||0,0,1):0;
  const meshMate=mesh&&(qb||receiving)?(qb?action.exchangeWith:0):-1;
  const face=meshMate>=0?meshMate:partner;
  // Causal heading already includes the retained blocker/rusher facing.
  // Do not turn the whole rig instantly toward a raw contact or mesh partner.
  // The handoff reach remains animated; explicit tackle/fall poses may turn.
  if(face>=0&&face!==index&&(!action?.causalFacing||kind===4||kind===6||kind===3)){
   const dx=positions[2*face]-positions[j],dz=positions[2*face+1]-positions[j+1];
   if(Math.hypot(dx,dz)>1e-5){
    const want=Math.atan2(dx,dz)+(down||stagger?Math.PI:0);
    angle+=Math.atan2(Math.sin(want-angle),Math.cos(want-angle))*(meshMate>=0?mesh*.84:weight);
   }
  }
  const plant=clamp(Math.max(locomotion?.[k+6]||0,kind===2?weight:0,braced*.8),0,1);
  const stride=clamp(locomotion?.[k+7]||0,0,1)*(1-.88*Math.max(braced,down,stagger));
  const gait=(locomotion?.[k+5]||0)*2*Math.PI/2.2;
  const lineman=entity.id?.startsWith('OL')||entity.id?.startsWith('RUSH')||entity.role==='OL'||entity.role==='RUSH';
  const useGround=!!(refinedMotion&&action?.groundGait&&action?.causalFacing),locks=useGround&&groundScale>1.4?action?.footLocks?.[index]:null;
  // Synchronize the free runner's shoulder swing and small vertical bob to
  // the same contact clock. Preserve reserved football hand/ball and contact
  // poses; the existing causal event guard fades the transition.
  const freeSync=locks&&Number.isFinite(locks.phase)&&entity.role==='SKILL'&&Number.isFinite(entity.armGuard)&&!palm&&!receiving&&!catching&&!miss&&!tip&&!qbThrow&&!qbLoad&&!kind?
   (1-clamp(entity.armGuard,0,1))*smooth((locomotion[k+5]-.65)/1.2)*smooth((stride-.12)/.40)*(1-.7*plant):0;
  const contactPhase=locks?locks.phase*2*Math.PI:gait;
  const swing=(Math.sin(gait)*(1-freeSync)+Math.sin(contactPhase)*freeSync)*stride*(refinedMotion?1-.60*plant:1),bounce=Math.abs(Math.cos(gait))*(1-freeSync)+Math.abs(Math.cos(contactPhase))*freeSync;
  const width=lineman?(equipment?1.28:1.22):1,base=.89-(equipment?(lineman?.095:.045):0)-.14*plant-.24*braced-.64*down-.10*stagger+bounce*stride*.045;
  const lean=(equipment&&lineman?.055:0)+braced*.27+down*.62-stagger*.22+stride*.11;
  const shoulderY=base+(equipment?.47:.44)*(1-down*.73),headY=shoulderY+.24*(1-down*.68);
  const pelvis=[0,base,0],torso=[0,shoulderY,lean],head=[stagger*.08,headY,lean+.035];
  const long=useGround?locomotion[k+2]:0,lateral=useGround?locomotion[k+3]:0,pace=Math.hypot(long,lateral);
  const localForward=pace>.01?long/pace:1,localRight=pace>.01?lateral/pace:0;
  const limbs=[-1,1].map(side=>{
   const step=useGround?groundStep(locomotion[k+4],side,pace,plant,1-.88*Math.max(braced,down,stagger),lineman):null;
   // GroundStep is measured in field yards. Rendering enlarges the rig
   // about its world anchor, so convert gait travel to rig space before
   // the GPU/Canvas applies that display scale. Static stance and body
   // size remain unchanged; the planted shoe no longer overtravels.
   const footTravel=step?step.z/Math.max(1,groundScale):0;
   const slide=step?(.085*width)*Math.tanh(footTravel*localRight/(.085*width)):0;
   const phase=side*swing,stance=side*(.107+plant*.047+(equipment&&lineman?.018:0))*width;
   return {
    hip:[side*.10*width,base,0],knee:[stance+slide*.52,.11+(base-.11)*.47+(step?step.lift*.25:0),(step?footTravel*localForward*.52:phase*.24)+.075+braced*.14+down*.18],
    foot:step?[stance+slide,.065+step.lift*STRIDE_LIFT,footTravel*localForward-.04+down*.21]:[stance,.065+Math.max(0,phase)*.115,phase*.44-.04+down*.21],
    shoulder:[side*(equipment?.255:.225)*width,shoulderY-.025,lean],
    elbow:[side*(.258*width+down*.10),shoulderY-.17+braced*.12,lean-phase*.13+braced*.17],
    hand:[side*(.220*width+down*.18),Math.max(.12,shoulderY-.31+braced*.30),lean-phase*.23+braced*.31]
   };
  });
  const blend=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
  if(locks?.feet?.length===2){
   const c=Math.cos(angle),s=Math.sin(angle),eventWeight=Math.max(down,stagger,tackling);
   for(let i=0;i<2;i++){
    const l=limbs[i],f=locks.feet[i],dx=f.x-positions[j],dz=f.z-positions[j+1],x=(dx*c-dz*s)/groundScale,z=(dx*s+dz*c)/groundScale;
    // A recorded hit/fall may explicitly lift or twist the feet; blend only
    // this event pose, never two different locomotion clocks.
    if(![x,z,f.y].every(Number.isFinite))continue;
    const side=i===0?-1:1,xSafe=side*Math.max(.04,side*x),maxZ=Math.sqrt(Math.max(.005,.44*.44-xSafe*xSafe)),local=[xSafe,.065+Math.max(0,f.y-.065)*STRIDE_LIFT,clamp(z,-maxZ,maxZ)];
    const foot=blend(local,l.foot,eventWeight),knee=fitGroundLeg(l,foot);
    l.foot=foot;l.knee=blend(knee,l.knee,eventWeight);
   }
  }
  let ballPoint=null;
  for(let i=0;i<limbs.length;i++){
   const l=limbs[i],side=i===0?-1:1;
   if(tackling){
    l.elbow=blend(l.elbow,[side*.24,shoulderY-.12,lean+.21],tackling);
    l.hand=blend(l.hand,[side*.20,shoulderY-.23,lean+.46],tackling);
   }
   // A confirmed mesh has an approach and a release, not a one-frame
   // owner switch. Keep the carrying hand exactly as before; ease the
   // unoccupied hands into/out of the existing exchange target.
   const releasing=qb&&!palm&&mesh>0&&action?.exchangeWith>=0;
   if(palm||receiving||awaitingCatch||releasing){
    const qbSet=qb?1:0;
    const guard=[side*(qbSet?.085:.167),Math.max(.16,shoulderY-.18),lean+(qbSet?.22:.18)];
    const tuck=releasing?mesh:palm?(i===1||qb?1:receiving?mesh:catching):receiving?mesh:awaitingCatch;
    l.elbow=blend(l.elbow,[side*.244,Math.max(.15,shoulderY-.28),lean+.09],tuck);
    l.hand=blend(l.hand,guard,tuck);
    const reach=Math.max((qb||receiving)?mesh:0,catching);
    l.hand=blend(l.hand,[side*.115,Math.max(.19,shoulderY-.16+catching*.13),lean+.24+.20*reach],reach);
   }
   if(miss){
    // An unsuccessful attempt: reach with open hands, do not tuck/carry.
    l.elbow=blend(l.elbow,[side*.27,shoulderY-.045,lean+.18],miss);
    l.hand=blend(l.hand,[side*.15,shoulderY+.10,lean+.42],miss);
   }
   if(tip&&i===1){
    l.elbow=blend(l.elbow,[.26,shoulderY+.17,lean+.14],tip);
    l.hand=blend(l.hand,[.19,headY+.28,lean+.24],tip);
   }
   if(i===1&&qb&&(qbLoad||qbThrow)){
    l.elbow=blend(l.elbow,[.285,shoulderY+.085,lean-.08],qbLoad);
    l.hand=blend(l.hand,[.205,headY-.035,lean-.10],qbLoad);
    l.elbow=blend(l.elbow,[.195,shoulderY+.10,lean+.18],qbThrow);
    l.hand=blend(l.hand,[.05,shoulderY+.075,lean+.37],qbThrow);
   }
   if(i===1&&palm)ballPoint=[l.hand[0],l.hand[1],l.hand[2]+.055];
  }
  // Ready stance comes from the actual snap clock, never anticipated
  // gameplay. A hip-hinge rotates the upper-body rig as a unit. Foot,
  // knee, hip, ground anchor and all football data stay untouched.
  // Preserve the existing ball/contact poses; do not fabricate a snap.
  const ready=equipment&&refinedMotion&&!palm&&!receiving&&!awaitingCatch&&!miss&&!tip&&!qbLoad&&!qbThrow&&!tackling&&!down&&!stagger?
   clamp(action?.readyStance||0,0,1)*smooth(1-stride)*(1-braced):0;
  if(ready>0){
   const hinge=(lineman?.40:qb?.13:entity.team==='defense'?.26:.19)*ready,co=Math.cos(hinge),si=Math.sin(hinge);
   const rotate=v=>{const y=v[1]-pelvis[1],z=v[2];v[1]=pelvis[1]+co*y-si*z;v[2]=si*y+co*z;};
   rotate(torso);rotate(head);
   for(let i=0;i<limbs.length;i++){
    const l=limbs[i],side=i===0?-1:1;
    rotate(l.shoulder);rotate(l.elbow);rotate(l.hand);
    // Compact, ready hands facing the play, rather than flared elbows.
    // The existing arm solver will satisfy the shoulder/hand targets.
    const reach=lineman?.15:qb?.19:entity.team==='defense'?.12:.045;
    const lower=lineman?.32:qb?.25:.33,spread=(lineman?.23:qb?.13:.205)*width;
    l.hand=blend(l.hand,[side*spread,l.shoulder[1]-lower,l.shoulder[2]+reach],ready*.75);
    l.elbow=blend(l.elbow,[side*(lineman?.25:.225)*width,l.shoulder[1]-.17,l.shoulder[2]+reach*.40],ready*.75);
   }
  }
  // Lean through the hips as a rigid upper-body group. World support
  // estimate is bounded and independently gated away from football actions.
  // Legs, hip anchors, ball point and underlying motion are untouched.
  if(freeSync>0&&Number.isFinite(locks.balanceX)&&Number.isFinite(locks.balanceZ)){
   const c=Math.cos(angle),s=Math.sin(angle),roll=clamp((locks.balanceX*c-locks.balanceZ*s)*freeSync,-.17,.17),pitch=clamp((locks.balanceX*s+locks.balanceZ*c)*freeSync,-.17,.17);
   const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
   const tilt=v=>{const x=v[0],y=v[1]-pelvis[1],z=v[2],py=cp*y-sp*z;v[0]=cr*x+sr*py;v[1]=pelvis[1]+cr*py-sr*x;v[2]=sp*y+cp*z;};
   tilt(torso);tilt(head);for(const l of limbs){tilt(l.shoulder);tilt(l.elbow);tilt(l.hand);}
  }
  return {angle,plant,stride,braced,down,stagger,width,pelvis,torso,head,limbs,ballPoint,...(locks?{footPhase:locks.phase}:{})};
 }
 function buildFaces(timeline,positions,locomotion,contact,width,height,camera,project,action=null,frontOnly=false,packedColor=false,appearance=null,displayScale=null){
  // Live All-22 presentation may enlarge the rig around its unchanged ground anchor.
  // The standalone replay lab and all football coordinates retain original dimensions.
  let carryPalm=null;
  const faces=[],silhouettes=[],refinedMotion=appearance==='pads-motion',equipment=appearance==='pads'||refinedMotion,horizontal=(equipment?1.65:1.44)*clamp(displayScale?.horizontal??1,1,1.45),vertical=(equipment?1.12:1.25)*clamp(displayScale?.vertical??1,1,1.35);
  const pixel=(x,y,z)=>{
   const p=project(x,z,width,height,camera);
   return {x:p.x,y:p.y-y*(width/(160/3))*(.52+p.scale*.95)*vertical,depth:Math.max(1,camera.top-z+24-.5*y)};
  };
  const add=(a,b,c,material,verts)=>{
   const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area=Math.hypot(nx,ny,nz);
   if(area<.000001)return;
   if(frontOnly){
    // Opaque model surfaces facing away from the camera cannot contribute to Canvas.
    // The signed area is in screen space, after camera perspective.
    let area2=0;
    for(let i=0;i<verts.length;i++){const a=verts[i],b=verts[(i+1)%verts.length];area2+=a.x*b.y-b.x*a.y;}
    if(area2<=1e-7)return;
   }
   const ambient=equipment?.74:.72,s=ambient+(1-ambient)*clamp((nx*-.35+ny*.82+nz*-.44)/area,0,1);
   const r=Math.round(material[0]*s),g=Math.round(material[1]*s),blue=Math.round(material[2]*s);
   const color=packedColor?(r<<16)|(g<<8)|blue:'rgb('+r+','+g+','+blue+')';
   let depth=0;for(const v of verts)depth+=v.depth;
   faces.push({points:verts,color,depth:depth/verts.length});
  };
  for(const [i,e] of timeline.entities.entries()){
   const x=positions[2*i],z=positions[2*i+1];
   if(z>camera.top+4||z<camera.top-camera.depth-4)continue;
   const ground=project(x,z,width,height,camera);
   if(ground.x< -24||ground.x>width+24||ground.y< -24||ground.y>height+24)continue;
   const a=rig(e,positions,locomotion,contact,i,action,equipment,refinedMotion,horizontal),sn=Math.sin(a.angle),cs=Math.cos(a.angle),p=e.palette||(meshPalettes[e.id==='QB'?'qb':e.team]||meshPalettes.offense);
   const vertices=new Map();
   const vertex=p=>{
    let v=vertices.get(p);
    if(!v){
     const [u,y,w]=p,world=[x+(cs*u+sn*w)*horizontal,y,z+(-sn*u+cs*w)*horizontal];
     const screen=pixel(world[0],world[1],world[2]);
     const outside=(screen.x<0?1:0)|(screen.x>width?2:0)|(screen.y<0?4:0)|(screen.y>height?8:0);
     v={world,screen,outside};vertices.set(p,v);
    }
    return v;
   };
   const face=(pts,mat)=>{
    const a=vertex(pts[0]),b=vertex(pts[1]),c=vertex(pts[2]);
    // Vertices already share projection. Reuse the offscreen tests too and
    // avoid three temporary arrays per face before the unchanged depth sort.
    const d=pts.length===4?vertex(pts[3]):null;
    if(a.outside&b.outside&c.outside&(d?.outside??15))return;
    add(a.world,b.world,c.world,mat,d?[a.screen,b.screen,c.screen,d.screen]:[a.screen,b.screen,c.screen]);
   };
   // Tapered rectangular equipment/limbs. Four fast faces plus end caps.
   function segment(from,to,w0,d0,w1,d1,mat,cap=mat){
    let dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
    const len=Math.hypot(dx,dy,dz);if(len<1e-5)return;
    dx/=len;dy/=len;dz/=len;
    const alongZ=Math.abs(dx)>.86,rx=alongZ?0:1,rz=alongZ?1:0;
    const dot=0+dx*rx+dy*0+dz*rz;
    let hx=rx-dx*dot,hy=0-dy*dot,hz=rz-dz*dot;
    const hl=Math.hypot(hx,hy,hz);hx/=hl;hy/=hl;hz/=hl;
    const nx=hy*dz-hz*dy,ny=hz*dx-hx*dz,nz=hx*dy-hy*dx;
    // Same arithmetic and vertex order as the array implementation. Avoid
    // allocating directions, reference vectors and per-coordinate callbacks
    // for each limb, pad, cleat and face mask each frame.
    const ring=(p,w,d)=>[
     [p[0]-hx*w-nx*d,p[1]-hy*w-ny*d,p[2]-hz*w-nz*d],
     [p[0]+hx*w-nx*d,p[1]+hy*w-ny*d,p[2]+hz*w-nz*d],
     [p[0]+hx*w+nx*d,p[1]+hy*w+ny*d,p[2]+hz*w+nz*d],
     [p[0]-hx*w+nx*d,p[1]-hy*w+ny*d,p[2]-hz*w+nz*d]
    ];
    const l=ring(from,w0,d0),r=ring(to,w1,d1);
    face(l,mat);face(r.slice().reverse(),cap);
    for(let j=0;j<4;j++){const k=(j+1)%4;face([l[k],l[j],r[j],r[k]],mat);}
   }
   function helmet(){
    const rx=equipment?.178:.147,ry=equipment?.181:.165,rz=equipment?.183:.157;
    const sphere=sphereRings.map(r=>r.map(([x,y,z])=>[a.head[0]+x*rx,a.head[1]+y*ry,a.head[2]+z*rz]));
    for(let r=0;r<4;r++)for(let j=0;j<8;j++){
     const k=(j+1)%8,l=sphere[r],u=sphere[r+1];
     const v=r===0?[l[j],u[k],u[j]]:r===3?[l[j],l[k],u[j]]:[l[j],l[k],u[k],u[j]];
     face(v,j===3||j===7?p[2]:p[1]);
    }
    for(const y of [-.07,-.107]){
     const [x,h,z]=a.head;
     const bill=equipment?.121:.104,edge=equipment?.159:.127;
     segment([x-bill,h+y,z+edge],[x+bill,h+y,z+edge],equipment?.019:.015,.011,.015,.011,p[3]);
    }
   }
   segment([0,a.pelvis[1]-.094,0],a.pelvis,.166*a.width,.124,.177*a.width,.13,p[3]);
   segment(a.pelvis,a.torso,(equipment?.172:.154)*a.width,.10,(equipment?.280:.247)*a.width,equipment?.161:.145,p[0]);
   segment([0,a.torso[1]-.10,a.torso[2]-.035],a.torso,(equipment?.30:.26)*a.width,equipment?.16:.138,(equipment?.275:.235)*a.width,equipment?.147:.136,p[0],equipment?p[2]:p[0]);
   for(const l of a.limbs){
    segment(l.hip,l.knee,(equipment?.096:.082)*a.width,.076,equipment?.071:.068,.067,p[3]);
    segment(l.knee,l.foot,equipment?.068:.067,.063,.048,.047,p[2]);
    segment([l.foot[0],.059+(l.foot[1]-.065),l.foot[2]-.063],[l.foot[0],.059+(l.foot[1]-.065),l.foot[2]+.095],.052,.036,.048,.030,p[3]);
    segment(l.shoulder,l.elbow,.086*a.width,.083,.056,.053,p[0]);
    segment(l.elbow,l.hand,.053,.043,.040,.034,p[4]);
   }
   helmet();
   if(action?.showBall===false&&action.owner===i&&i>0&&a.ballPoint?.every(Number.isFinite)){
    const palm=vertex(a.ballPoint);carryPalm={rootX:x,rootZ:z,x:palm.screen.x,y:palm.screen.y,worldX:palm.world[0],worldZ:palm.world[2],worldY:palm.world[1],vertical};
   }
   if(a.ballPoint&&action?.showBall!==false){
    const [bx,by,bz]=a.ballPoint,leather=[148,74,36],stripe=[248,230,204];
    const r=sphereRings.map(r=>r.map(([x,y,z])=>[bx+x*.074,by+y*.076,bz+z*.142]));
    for(let row=0;row<4;row++)for(let j=0;j<8;j++){
     const k=(j+1)%8,l=r[row],u=r[row+1];
     face(row===0?[l[j],u[k],u[j]]:row===3?[l[j],l[k],u[j]]:[l[j],l[k],u[k],u[j]],leather);
    }
    segment([bx,by+.063,bz-.041],[bx,by+.063,bz+.045],.012,.008,.012,.008,stripe);
   }
   silhouettes.push(ground);
  }
  // Canvas approximates the GPU Z-buffer with stable far-to-near face ordering.
  faces.sort((a,b)=>b.depth-a.depth);
  return {faces,silhouettes,...(carryPalm?{carryPalm}:{})};
 }
 function paintFaces(ctx,faces){
  for(const f of faces){
   ctx.fillStyle=f.color;ctx.beginPath();ctx.moveTo(f.points[0].x,f.points[0].y);
   for(let j=1;j<f.points.length;j++)ctx.lineTo(f.points[j].x,f.points[j].y);
   ctx.closePath();ctx.fill();
  }
 }
 const api={ballPose,rig,groundStep,buildFaces,paintFaces};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2Players3D=api;
})(typeof window!=='undefined'?window:globalThis);
