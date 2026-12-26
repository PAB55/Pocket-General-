'use strict';
(function(scope){
 // Original one-role asset, no external art/likeness. Canonical football rig
 // converted to static indexed vertices with two weighted joints per vertex.
 // The football simulation and causal motion remain authoritative.
 const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>add(a,mul(sub(b,a),t));
 const boneCount=15,stride=11;
 // Presentation only. Existing shoulder, hand (and ball/contact point) are
 // constraints for every pose, including ordinary running. Solve the elbow
 // circle analytically instead of changing reach or the gameplay skeleton.
 // A side/back bias keeps elbows outside the pads; preserve the existing
 // bend hint continuously rather than switching on owner/contact state.
 function armLength(r,e){return r.width>1.1?.43:e?.role==='QB'?.48:.52;}
 function retargetElbow(l,side,nominal=.52,r=null){
  const sx=l.shoulder[0],sy=l.shoulder[1],sz=l.shoulder[2],hx=l.hand[0],hy=l.hand[1],hz=l.hand[2];
  const dx=hx-sx,dy=hy-sy,dz=hz-sz,d=Math.hypot(dx,dy,dz);
  if(d<1e-5)return l.elbow;
  const ux=dx/d,uy=dy/d,uz=dz/d;
  // Cap flex to roughly 144 degrees for short tuck poses; adapt smoothly
  // for rare reaches longer than the role-specific nominal visual arm.
  const total=Math.max(d+.0001,Math.min(nominal,d/.3090169944)),a=total*(26/54),b=total-a;
  const along=(a*a-b*b+d*d)/(2*d),radial=Math.sqrt(Math.max(0,a*a-along*along));
  const project=(x,y,z)=>{const v=x*ux+y*uy+z*uz;return [x-v*ux,y-v*uy,z-v*uz];};
  let [px,py,pz]=project(side*.33,-.24,-.91);
  const [ox,oy,oz]=project(l.elbow[0]-sx,l.elbow[1]-sy,l.elbow[2]-sz);
  // Use the original bend as an unnormalized, continuous observation.
  // Near straight arms it naturally vanishes rather than flipping a sign.
  px+=ox*4;py+=oy*4;pz+=oz*4;
  // Encourage an outward direction if the first hint would point into the
  // torso. Remains on the exact IK circle even for palm/catch/tip poses.
  const [lx,ly,lz]=project(side,0,0),back=Math.max(0,-side*px);
  px+=lx*(.22+back*1.5);py+=ly*(.22+back*1.5);pz+=lz*(.22+back*1.5);
  let n=Math.hypot(px,py,pz);
  if(n<1e-5){[px,py,pz]=project(0,0,1);n=Math.hypot(px,py,pz);}
  if(n<1e-5){[px,py,pz]=project(side,0,0);n=Math.hypot(px,py,pz);}
  if(n<1e-5)return l.elbow;
  let q=radial/n,ex=sx+ux*along+px*q,ey=sy+uy*along+py*q,ez=sz+uz*along+pz*q;
  if(r){
   // Continuous clearance correction against an interior torso proxy. It
   // only changes bend-plane azimuth, never bone lengths or constraints.
   const v=(ey-r.pelvis[1])/(r.torso[1]-r.pelvis[1]||.001),c=Math.max(0,Math.min(1,v));
   const d2=(ex/((.16+.09*c)*r.width))**2+((ez-c*r.torso[2])/(.105+.03*c))**2+16*(v-c)*(v-c);
   let w=Math.max(0,Math.min(1,(1.50-d2)/.50));w=w*w*(3-2*w);
   const ln=Math.hypot(lx,ly,lz);
   if(w>0&&ln>1e-5){
    px=px/n*(1-w)+lx/ln*w;py=py/n*(1-w)+ly/ln*w;pz=pz/n*(1-w)+lz/ln*w;
    n=Math.hypot(px,py,pz)||1;q=radial/n;ex=sx+ux*along+px*q;ey=sy+uy*along+py*q;ez=sz+uz*along+pz*q;
   }
  }
  return [ex,ey,ez];
 }
 // Synchronize only uncontested, free skill-player arm swing to the
 // already-computed planted foot displacement (distance phase in local
 // facing space). Ball/contact/catch/tip/mesh actors retain exact previous
 // elbow and hand inputs; an event lead/tail guard plus continuous opponent
 // clearance envelope keeps transitions conservative. Legacy bridge lacks
 // armGuard metadata, so it intentionally retains the previous motion.
 function freeArmWeight(r,e,index,data){
  const a=data?.action,m=data?.motion,k=index*8,c=data?.contact;
  if(e.role!=='SKILL'||!a?.groundGait||!a.causalFacing||!Number.isFinite(e.armGuard)||!m||!data?.xy||
     a.owner===index||a.exchange>0&&a.exchangeWith===index||a.catchReceiver===index&&a.catchReach>0||
     a.missReceiver===index&&a.missBlend>0||a.tipDefender===index&&a.tipBlend>0||
     c?.kind[index]||c?.weight[index]>0||r.braced||r.down||r.stagger)return 0;
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  const pace=Math.hypot(m[k+2],m[k+3]);if(!Number.isFinite(pace)||pace<=1)return 0;
  let gap2=Infinity;const x=data.xy[2*index],z=data.xy[2*index+1],entities=data.timeline.entities;
  for(let j=0;j<entities.length;j++)if(entities[j].team!==e.team){
   const dx=x-data.xy[2*j],dz=z-data.xy[2*j+1];gap2=Math.min(gap2,dx*dx+dz*dz);
   if(gap2<=9)return 0;
  }
  // Accumulated travel gates the first moving sample, which can arrive
  // at full causal speed. Nearby QB/mesh/checkdown arms remain reserved
  // even before a short release identifies its actual target.
  const qbGap=Math.hypot(x-data.xy[0],z-data.xy[1]);
  return (1-Math.max(0,Math.min(1,e.armGuard)))*ease((Math.sqrt(gap2)-3)/2)*ease((pace-1)/3)*
    ease(m[k+5]/.65)*ease((qbGap-4)/3)*(1-.70*r.plant);
 }
 // Separate from the existing all-free-arm guard: only the left arm
 // of an actual non-QB owner may swing in an open, protected possession.
 // Use the same current-position and causal movement envelopes.
 function carrierFreeArmWeight(r,e,index,data){
  const a=data?.action,m=data?.motion,k=index*8,c=data?.contact;
  if(e.role!=='SKILL'||!a?.groundGait||!a.causalFacing||a.owner!==index||!Number.isFinite(e.carryFree)||e.carryFree<=0||
     !m||!data?.xy||!Number.isFinite(r.footPhase)||!r.ballPoint||a.exchange>0||a.catching>0||a.catchReach>0&&a.catchReceiver===index||
     a.missBlend>0&&a.missReceiver===index||a.tipBlend>0&&a.tipDefender===index||c?.kind[index]||c?.weight[index]>0||r.braced||r.down||r.stagger)return 0;
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  const pace=Math.hypot(m[k+2],m[k+3]);if(!Number.isFinite(pace)||pace<=1)return 0;
  let gap2=Infinity;const x=data.xy[2*index],z=data.xy[2*index+1],entities=data.timeline.entities;
  for(let j=0;j<entities.length;j++)if(entities[j].team!==e.team){
   const dx=x-data.xy[2*j],dz=z-data.xy[2*j+1];gap2=Math.min(gap2,dx*dx+dz*dz);if(gap2<=9)return 0;
  }
  return Math.max(0,Math.min(1,e.carryFree))*ease((Math.sqrt(gap2)-3)/2)*ease((pace-1)/3)*(1-.70*r.plant);
 }
 function syncFreeArms(r,e,index,data){
  const free=freeArmWeight(r,e,index,data),carrier=free>0?0:carrierFreeArmWeight(r,e,index,data),weight=free||carrier;if(weight<=0)return r;
  const k=index*8,m=data.motion,pace=Math.hypot(m[k+2],m[k+3]),forward=m[k+2]/pace;
  // Same-side arm opposes the grounded foot along the body-forward axis;
  // lateral shuffle uses a smaller counterbalance, not a forward pump.
  for(let j=0;j<(carrier?1:2);j++){
   const l=r.limbs[j],side=j===0?-1:1,stance=side*(.107+r.plant*.047)*r.width;
   const slide=l.foot[0]-stance,phase=(Number.isFinite(r.footPhase)?r.footPhase:m[k+4])+(j?.5:0);
   // The grounded foot changes forward sign at phase .25/.75. A cosine
   // shares that sign reversal but avoids the cubic foot's swing speed peak.
   const grounded=Number.isFinite(r.footPhase),range=grounded&&!carrier?.205:.145;
   const opposing=grounded?(.5*Math.tanh((l.foot[2]+.04)/.26)*Math.abs(forward)+.5*Math.cos(2*Math.PI*phase)*forward):Math.cos(2*Math.PI*phase)*forward;
   const pump=-range*opposing*Math.min(1,pace/6)*(1-.6*r.plant),counter=Math.max(-.03,Math.min(.03,-slide*.32));
   // At running pace the forward hand rises toward the chest, with
   // a flexed elbow, while the rear hand stays lower. In a shuffle
   // forward is near zero, retaining the compact lateral counterbalance.
   const desired=[side*(grounded?.255:.235)*r.width+counter,l.shoulder[1]-(grounded?.30:.285)+(grounded?.135:.055)*Math.max(0,pump/range),l.shoulder[2]+pump];
   // Bounded correction limits any unavoidable short event already
   // imminent at first release/receipt evidence. No independent clock.
   const d=sub(desired,l.hand),scale=Math.min(1,(grounded&&!carrier?.15:.12)/(len(d)||1))*weight;
   l.hand=add(l.hand,mul(d,scale));
   const hint=[l.elbow[0]+counter*.35,l.elbow[1],l.shoulder[2]+pump*.46];
   l.elbow=mix(l.elbow,hint,weight);
   // Articulate the shoulder girdle from the same actual ground-contact
   // clock, not an independent animation. The hand stays exactly at the
   // previous solved swing target; the shoulder follows reciprocal arm
   // travel and the elbow is re-fitted on its existing length circle.
   // A real foot-lock sample and the uncontested guard are required.
   if(!carrier&&Number.isFinite(r.footPhase)){
    const travel=Math.min(1,pace/6),spread=.026*travel*weight,scapular=pump*.20*weight;
    const dx=side*spread,dz=scapular;
    l.shoulder[0]+=dx;l.shoulder[2]+=dz;
    l.elbow[0]+=dx*.72;l.elbow[2]+=dz*.72;
   }
  }
  return r;
 }
 function retargetArms(r,e,index=null,data=null){
  if(Number.isInteger(index)&&data)syncFreeArms(r,e,index,data);
  const nominal=armLength(r,e);
  for(let i=0;i<r.limbs.length;i++)r.limbs[i].elbow=retargetElbow(r.limbs[i],i===0?-1:1,nominal,r);
  return r;
 }
 // Original uniform detailing reuses each existing triangle, vertex stride
 // and team palette. These are uniform material slots, not player identities.
 // 0 jersey; 1 shell; 2 trim; 3 pants; 4 skin; 5 cage; 6 rubber;
 // 7 pad cap; 8 panel seam; 9 visor; 10 glove; 11 cleat upper;
 // 12 helmet stripe; 13 pants stripe; 14 sock; 15 shoulder stripe.
 const materialsGLSL=`
 vec3 uniformMaterial(float slot,vec3 jersey,vec3 helmet,vec3 trim,vec3 pants,vec3 skin){
  if(slot<.5)return jersey;
  if(slot<1.5)return helmet;
  if(slot<2.5)return trim;
  if(slot<3.5)return pants;
  if(slot<4.5)return skin;
  if(slot<5.5)return mix(vec3(.53,.58,.62),trim,.18);
  if(slot<6.5)return vec3(.055,.075,.085);
  if(slot<7.5)return mix(jersey,trim,.50);
  if(slot<8.5)return mix(jersey,vec3(.025,.035,.045),.47);
  if(slot<9.5)return vec3(.075,.12,.15);
  if(slot<10.5)return mix(trim,vec3(.10,.13,.16),.58);
  if(slot<11.5)return mix(trim,vec3(.07,.09,.11),.58);
  if(slot<12.5)return mix(helmet,trim,.76);
  if(slot<13.5)return mix(trim,jersey,.12);
  if(slot<14.5)return mix(helmet,vec3(.08,.10,.13),.30);
  return trim;
 }
 vec3 finishMaterial(float slot,vec3 base,vec3 n){
  // Original broadcast miniature lighting: readable material boundaries
  // at field scale. Shoulder and helmet normals follow the real sculpted
  // surfaces below; illuminate the pad cap, shell, and shaded sides rather
  // than whitening the entire helmet with a broad specular bloom.
  float key=max(0.0,dot(n,vec3(-.42,.80,-.43)));
  float above=clamp(n.y*.5+.5,0.0,1.0);
  float band=.20*smoothstep(.22,.40,key)+.16*smoothstep(.65,.82,key);
  float diffuse=.59+.13*above+band;
  float shell=slot>.5&&slot<1.5||slot>11.5&&slot<12.5?1.0:0.0;
  float cage=slot>4.5&&slot<5.5||slot>8.5&&slot<9.5?1.0:0.0;
  float dark=1.0-dot(base,vec3(.2126,.7152,.0722));
  vec3 sky=vec3(.13,.16,.20)*dark*(.11+.25*above);
  float facing=abs(dot(n,vec3(0.0,.83,-.56)));
  float edge=1.0-smoothstep(.08,.40,facing);
  float l=max(0.0,dot(n,vec3(-.23,.88,-.41))),l2=l*l,l4=l2*l2;
  float gloss=.014+.18*shell+.12*cage;
  vec3 lit=base*diffuse+sky+gloss*l4*l4;
  // Tapered near-silhouette shading makes distinct gear edges readable
  // without another outline pass, fragment work, or new varying.
  lit=mix(lit,vec3(.020,.030,.041),edge*(.37+.16*shell));
  lit+=vec3(.055,.075,.10)*edge*above*shell;
  return clamp(lit,0.0,1.0);
 }`;
 function basis(a,b){
  const tang=sub(b,a),length=len(tang)||1e-5,y=mul(tang,1/length),ref=Math.abs(y[0])>.86?[0,0,1]:[1,0,0],x=unit(sub(ref,mul(y,dot(ref,y)))),z=cross(x,y);
  return {x,y,z,length};
 }
 // For an arm only, use the elbow bend plane as the longitudinal twist
 // frame. Unlike the generic basis, this never changes reference axis at
 // abs(y.x)=.86. The bind twist calibration retains the original mesh
 // orientation and normalized skin weights. No history/replay state.
 function armPlane(l,side){
  const a=sub(l.elbow,l.shoulder),b=sub(l.hand,l.elbow),n=cross(a,b),m=len(n);
  if(m>1e-8)return mul(n,1/m);
  // Degenerate external pose: project a deterministic anatomical reference
  // off the upper arm. Ordinary retargeted bends have nonzero area.
  const y=unit(a),ref=V(0,0,-side),q=sub(ref,mul(y,dot(ref,y)));
  return len(q)>1e-8?unit(q):unit(sub(V(1,0,0),mul(y,y[0])));
 }
 function armCalibration(bind,bones){
  const out=Array(boneCount).fill(null);
  for(let side=0;side<2;side++){
   const n=armPlane(bind.limbs[side],side===0?-1:1);
   for(let j=6+side*6;j<=8+side*6;j++){
    const A=basis(...bones[j]),t=cross(n,A.y);
    out[j]=[dot(A.x,n),dot(A.x,t)];
   }
  }
  return out;
 }
 function stableArmX(plane,cal,yx,yy,yz,bind=null){
  // The bend-plane normal is perpendicular to each limb axis; project
  // again against the actual normalized segment to remove roundoff.
  const d=plane[0]*yx+plane[1]*yy+plane[2]*yz;
  let nx=plane[0]-d*yx,ny=plane[1]-d*yy,nz=plane[2]-d*yz;
  const ni=1/(Math.hypot(nx,ny,nz)||1);nx*=ni;ny*=ni;nz*=ni;
  const tx=ny*yz-nz*yy,ty=nz*yx-nx*yz,tz=nx*yy-ny*yx;
  let x=nx*cal[0]+tx*cal[1],y=ny*cal[0]+ty*cal[1],z=nz*cal[0]+tz*cal[1];
  if(bind){
   // Parallel-transport the canonical frame via its shortest swing. The
   // bend-plane frame contributes a continuous anatomical roll cue; it
   // takes over as that swing approaches the antipodal singularity.
   const c=bind.y[0]*yx+bind.y[1]*yy+bind.y[2]*yz;
   if(c>-.9999){
    const kx=bind.y[1]*yz-bind.y[2]*yy,ky=bind.y[2]*yx-bind.y[0]*yz,kz=bind.y[0]*yy-bind.y[1]*yx;
    const ax=bind.x[0],ay=bind.x[1],az=bind.x[2],ux=ky*az-kz*ay,uy=kz*ax-kx*az,uz=kx*ay-ky*ax,ic=1/(1+c);
    const sx=ax+ux+(ky*uz-kz*uy)*ic,sy=ay+uy+(kz*ux-kx*uz)*ic,sz=az+uz+(kx*uy-ky*ux)*ic;
    let w=Math.max(0,Math.min(1,(-c-.84)/.15));w=.30+.70*w*w*(3-2*w);
    // Both candidate axes lie in the same perpendicular plane. Normalized
    // linear blending avoids the +/-pi branch of a signed-angle slerp.
    const px=x,py=y,pz=z;
    x=sx*(1-w)+x*w;y=sy*(1-w)+y*w;z=sz*(1-w)+z*w;
    // Only an exact opposing-axis singularity could cancel the blend.
    // Retain the anatomical direction rather than emit a zero frame.
    if(Math.hypot(x,y,z)<1e-6){x=px;y=py;z=pz;}
   }
  }
  const inv=1/(Math.hypot(x,y,z)||1);
  return [x*inv,y*inv,z*inv];
 }
 function stableArmBasis(a,b,plane,cal,bind=null){
  const tang=sub(b,a),length=len(tang)||1e-5,y=mul(tang,1/length),x=stableArmX(plane,cal,...y,bind),z=cross(x,y);
  return {x,y,z,length};
 }
 function bones(r){
  const out=[[r.pelvis,add(r.pelvis,V(0,.16,0))],[r.pelvis,r.torso],[add(r.head,V(0,-.142,0)),add(r.head,V(0,.198,0))]];
  for(const l of r.limbs){
   const wrist=mix(l.elbow,l.hand,.74);
   out.push([l.hip,l.knee],[l.knee,l.foot],[add(l.foot,V(0,-.024,-.060)),add(l.foot,V(0,-.024,.110))],[l.shoulder,l.elbow],[l.elbow,wrist],[wrist,l.hand]);
  }
  return out;
 }
 function createAsset(model,variant='qb',lod='detail'){
  const role=variant==='line'?'OL':variant==='skill'?'SKILL':'QB';
  const entity={id:role==='OL'?'OL0':role==='SKILL'?'RX0':'QB',team:'offense',role},xy=new Float32Array([0,0]),motion=new Float32Array([0,1,0,0,0,0,0,0]),bind=model.rig(entity,xy,motion,null,0,null,true,true),bindBones=bones(bind);
  const vertices=[],indices=[],map=new Map(),marks=[];
  const line=variant==='line',skill=variant==='skill',body=line?bind.width:1,limb=line?1.15:skill?1:1.03,torsoN=lod==='low'?8:16,armN=lod==='low'?6:12,shoeN=lod==='low'?6:10;
  const S=(b0,b1=b0,w1=0)=>[b0,b1,1-w1,w1];
  const vertex=(p,n,s,mat)=>{
   const v=[...p,...unit(n),mat,...s],key=v.map(x=>Math.round(x*1e6)).join(',');
   let i=map.get(key);if(i===undefined){i=vertices.length/stride;vertices.push(...v);map.set(key,i);}return i;
  };
  const point=(p,n,s)=>({p,n,s});
  const face=(a,b,c,mat)=>indices.push(vertex(a.p,a.n,a.s,mat),vertex(b.p,b.n,b.s,mat),vertex(c.p,c.n,c.s,mat));
  const strip=(a,b,mat,flip=false)=>{
   if(a.length!==b.length)throw Error('Unequal skin surface rings');
   for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length;
    const slot=typeof mat==='function'?mat(j):mat;
    if(flip){face(a[j],b[k],a[k],slot);face(a[j],b[j],b[k],slot);}
    else{face(a[j],a[k],b[k],slot);face(a[j],b[k],b[j],slot);}
   }
  };
  const cap=(ring,mat,flip=false)=>{for(let j=1;j<ring.length-1;j++)if(flip)face(ring[0],ring[j+1],ring[j],mat);else face(ring[0],ring[j],ring[j+1],mat);};
  const ringAround=(center,b,radii,count,skin,angles=null,medial=0,inner=1)=>Array.from({length:count},(_,i)=>{
   const t=angles?angles[i]:i*2*Math.PI/count,u=Math.sin(t),w=Math.cos(t),n=add(mul(b.x,u),mul(b.z,w));
   const sideScale=medial*u>0?inner:1;
   return point(add(center,add(mul(b.x,u*radii[0]*sideScale),mul(b.z,w*radii[1]))),n,skin);
  });
  const horizontal={x:V(1,0,0),z:V(0,0,1)};
  // A closed surface's tangent and vertical profile derivative give its
  // real outward normal, including the slope of the padded shoulder and
  // curved helmet. This is bind-time only: topology, rig anchors, skin
  // weights, indices and per-frame shader resources are unchanged.
  const profileNormals=rings=>{
   for(let k=0;k<rings.length;k++){const r=rings[k],a=rings[Math.max(0,k-1)],b=rings[Math.min(rings.length-1,k+1)];
    for(let j=0;j<r.length;j++){
     const tangent=sub(r[(j+1)%r.length].p,r[(j+r.length-1)%r.length].p),rise=sub(b[j].p,a[j].p),n=unit(cross(tangent,rise));
     if(len(n)>.5)r[j].n=n;
    }
   }
   return rings;
  };
  // Padded football silhouette: chest and shoulder yoke have broad, gently
  // squared face/back surfaces rather than a thin circular cylinder.
  const torsoRing=(center,w,d,skin,power=1)=>Array.from({length:torsoN},(_,i)=>{
   const t=i*2*Math.PI/torsoN,u=Math.sin(t),v=Math.cos(t),sx=Math.sign(u)*Math.pow(Math.abs(u),power),sz=Math.sign(v)*Math.pow(Math.abs(v),power);
   return point(add(center,V(sx*w,0,sz*d)),V(u,0,v),skin);
  });
  const waist=bind.pelvis,shoulder=bind.torso,head=bind.head,waistRing=torsoRing(waist,(line?.235:.174)*body,(line?.194:.136)*body,S(0,1,.25),line?.91:1);
  // Single closed jersey with connected pelvis/leg branch. The waist ring
  // is reused by jersey and pants, with identical skin weights across material seams.
  const torsoProfiles=[
   [waist[1]+.075,line?.248:.190,line?.203:.145,0,S(0,1,.65),line?.90:1],
   [shoulder[1]-.19,line?.294:.235,line?.219:.178,shoulder[2]-.020,S(1),line?.84:1],
   [shoulder[1]-(line?.062:.026),line?.380:skill?.386:.382,line?.247:.225,shoulder[2]-.006,S(1),.73],
   [shoulder[1]+(line?.036:.052),line?.314:.330,line?.245:.228,shoulder[2],S(1),.78],
   [shoulder[1]+(line?.074:.087),line?.119:.110,line?.112:.096,shoulder[2]+.012,S(1,2,.12),.95]
  ];
  const jerseyRings=torsoProfiles.map(([y,w,d,z,skin,power])=>torsoRing(V(0,y,z),w*body,d*body,skin,power));
  profileNormals([waistRing,...jerseyRings]);
  let prior=waistRing;
  for(let j=0;j<jerseyRings.length;j++){
   const r=jerseyRings[j];
   const outer=i=>[torsoN/4-1,torsoN/4,torsoN*3/4-1,torsoN*3/4].includes(i);
   // Define shoulder cap, under-pad seam and collar using existing bands.
   strip(prior,r,j===4?8:j===3?(i=>outer(i)?15:7):j===2?(i=>outer(i)?8:0):0);prior=r;
  }
  cap(prior,8);
  // Jersey shoulder flashes in the same uniform trim palette, not fictitious
  // roster numbers. Each shoulder pad/arm shares skin at the shoulder joint.
  const lower=Array.from({length:torsoN},(_,j)=>{
   const t=j*2*Math.PI/torsoN,u=Math.sin(t),v=Math.cos(t),x=(line?.249:.203)*body*u,z=(line?.192:.162)*body*v,y=waist[1]-.052-.040*(1-Math.abs(u)),side=u<0?0:1,thigh=3+side*6;
   return point(V(x,y,z),V(u,-.18,v),Math.abs(u)<.01?S(0):S(0,thigh,.50*Math.abs(u)));
  });
  strip(waistRing,lower,3,true);
  // A shared crotch point closes both half-loops, no detached thigh cylinders.
  // Front/back center vertices retain pelvis weight; the crotch center blends
  // both hip joints with a pelvis-dominant seam via the adjoining rings.
  const crotch=point(V(0,waist[1]-(line?.142:.124),0),V(0,-1,0),S(0));
  const half=torsoN/2,loops=[
   [lower[half],...lower.slice(half+1,torsoN),lower[0],crotch],
   [lower[0],...lower.slice(1,half+1),crotch]
  ];
  marks.push({kind:'joinedPants',center:[lower[0].p,lower[half].p,crotch.p]});
  for(let i=0;i<2;i++){
   const l=bind.limbs[i],b=3+i*6,th=l.hip,kn=l.knee,ft=l.foot,tb=basis(th,kn),sb=basis(kn,ft),loop=loops[i],angles=loop.map(v=>{
    const d=sub(v.p,th);
    return Math.atan2(dot(d,tb.x),dot(d,tb.z));
   });
   // Blended rings carry genuine two-bone weights at the hip and knee. Same
   // static tuples reused across adjoining rings, no independent limb meshes.
   const medial=i===0?1:-1;
   const thighMid=ringAround(mix(th,kn,.42),tb,[(line?.135:.125)*limb,(line?.128:.122)*limb],loop.length,S(b),angles,medial,.88);
   const knee=ringAround(kn,basis(mix(th,kn,.8),mix(kn,ft,.2)),[.093*limb,.092*limb],loop.length,S(b,b+1,.50),angles,medial,.83);
   const calf=ringAround(mix(kn,ft,.34),sb,[.084*limb,.082*limb],loop.length,S(b+1),angles,medial,.78);
   const ankle=ringAround(ft,sb,[.055*limb,.052*limb],loop.length,S(b+1,b+2,.25),angles,medial,.85);
   // A continuous outward seam follows each leg without moving a single
   // weighted vertex; choose one outer panel rather than blanket trim.
   const outerSegment=angles.map((a,j)=>Math.sin(a)+Math.sin(angles[(j+1)%angles.length])).reduce((best,x,j,all)=>(i===0?x<all[best]:x>all[best])?j:best,0);
   const legPanel=j=>j===outerSegment?13:3;
   strip(loop,thighMid,legPanel);strip(thighMid,knee,legPanel);
   strip(knee,calf,14);strip(calf,ankle,14);cap(ankle,14);
   marks.push({kind:'weightedKnee',point:knee[0].p,skin:knee[0].s});
   const shoeB=basis(...bindBones[b+2]),shoe0=ringAround(bindBones[b+2][0],shoeB,[.071*limb,.032],shoeN,S(b+2),null,medial,.85),shoe1=ringAround(bindBones[b+2][1],shoeB,[.080*limb,.022],shoeN,S(b+2),null,medial,.85);
   cap(shoe0,11);strip(shoe0,shoe1,j=>shoe0[j].n[1]+shoe0[(j+1)%shoeN].n[1]<-.4?6:11);cap(shoe1,11);
   // Arms are a continuous surface from the broad short jersey sleeve to
   // forearm and glove, with blended shoulder/elbow/wrist transition rings.
   const armB=basis(l.shoulder,l.elbow),wrist=mix(l.elbow,l.hand,.74),foreB=basis(l.elbow,wrist),handB=basis(wrist,l.hand);
   const sh=ringAround(l.shoulder,armB,[.139*limb,.116*limb],armN,S(1,b+3,.50));
   const sleeve=ringAround(mix(l.shoulder,l.elbow,.28),armB,[.119*limb,.104*limb],armN,S(b+3));
   const cuff=ringAround(mix(l.shoulder,l.elbow,.45),armB,[.087*limb,.078*limb],armN,S(b+3));
   const el=ringAround(l.elbow,basis(mix(l.shoulder,l.elbow,.8),mix(l.elbow,wrist,.2)),[(line?.074:.068)*limb,(line?.067:.060)*limb],armN,S(b+3,b+4,.50),null,medial,line?1:.84);
   const wr=ringAround(wrist,foreB,[(line?.054:.047)*limb,(line?.047:.041)*limb],armN,S(b+4,b+5,.45),null,medial,line?1:.84);
   const ha=ringAround(l.hand,handB,[(line?.063:.059)*limb,(line?.046:.043)*limb],armN,S(b+5),null,medial,line?1:.88);
   cap(sh,7);strip(sh,sleeve,7);strip(sleeve,cuff,15);strip(cuff,el,4);strip(el,wr,4);strip(wr,ha,j=>j===0?6:10);cap(ha,10);
   marks.push({kind:'weightedElbow',point:el[0].p,skin:el[0].s});
  }
  // Original curved football helmet. Shell profile opens to the front at
  // lower rows; dark visor and two thin face bars, with cheek guards.
  // Readable sports-miniature silhouette: slightly fuller protective dome
  // and a more pronounced cage; the head joint and skin weights are fixed.
  // Preserve lower helmet height/neck clearance and existing mesh budget.
  // Wider upper crown for non-QB field miniatures; the QB retains the
  // original shell envelope for hand/helmet throwing clearance. Lower
  // helmet and cage remain at the prior geometry for all roles.
  const hx=variant==='qb'?1.12:1.46,hz=variant==='qb'?1.10:1.30;
  const hp=[[-.142,.80,.76],[-.082,1,.94],[.012,1,1],[.112,.97,.93],[.181,.69,.62],[.199,.35,.29]],n=lod==='low'?8:16;
  const helmet=hp.map(([y,w,d],r)=>Array.from({length:n},(_,j)=>{
   const t=j*2*Math.PI/n,u=Math.sin(t),v=Math.cos(t);
   const front=Math.max(0,v),lower=r<2?(r===0?1:.50):0;
   // Actual recessed face opening and dropped temple/ear pads, not an egg.
   const yy=y+(variant!=='qb'&&y>0?y*.34:0)+lower*.064*front*front-lower*.012*Math.abs(u);
   const crown=r===0?0:r===1?.35:1,ringX=1.12+(hx-1.12)*crown,ringZ=1.10+(hz-1.10)*crown;
   const zz=(v*.208*d-.012-lower*.052*front*front)*ringZ;
   return point(add(head,V(u*.210*w*ringX,yy,zz)),V(u*w,y/.198,v*d),S(2));
  }));
  profileNormals(helmet);
  for(let r=0;r<helmet.length-1;r++)for(let j=0;j<n;j++){
   const k=(j+1)%n,front=j===0||j===n-1,back=j===n/2-1||j===n/2,
    mat=front&&r<2?(r===0?4:9):((front||back)&&r>=2||back&&r<2?12:1);
   face(helmet[r][j],helmet[r][k],helmet[r+1][k],mat);face(helmet[r][j],helmet[r+1][k],helmet[r+1][j],mat);
  }
  cap(helmet[0],1);cap(helmet.at(-1),1);
  const panel=(a,b,c,d,mat,norm)=>{const p=[a,b,c,d].map(v=>point(add(head,V(v[0]*1.12,v[1],v[2]*1.10)),norm,S(2)));face(p[0],p[1],p[2],mat);face(p[0],p[2],p[3],mat);};
  panel(V(-.152,-.052,.177),V(.152,-.052,.177),V(.136,.030,.198),V(-.136,.030,.198),9,V(0,0,1));
  // Cage with prominent forward bars and angular side returns, no flat
  // rectangular wall standing in for a real facemask.
  for(const y of [-.130,-.074]){
   panel(V(-.154,y,.266),V(.154,y,.266),V(.154,y+.030,.266),V(-.154,y+.030,.266),5,V(0,0,1));
   for(const side of [-1,1])panel(V(side*.154,y,.266),V(side*.197,y+.026,.098),V(side*.197,y+.056,.098),V(side*.154,y+.030,.266),5,V(side*.94,0,.34));
  }

  const asset={vertices:new Float32Array(vertices),indices:new Uint16Array(indices),bindBones,marks,bind,variant,lod,armCalibration:armCalibration(bind,bindBones)};
  if(asset.vertices.length/stride>65535)throw Error('Skin mesh index budget');
  return asset;
 }
 const cached=new Map();
 function asset(model,variant='qb',lod='detail'){const key=variant+':'+lod;let result=cached.get(key);if(!result){result=createAsset(model,variant,lod);cached.set(key,result);}return result;}
 function makePose(){return {matrices:new Float32Array(boneCount*16),anchor:new Float32Array(4),actor:-1};}
 function fillPose(out,asset,r,worldX,worldZ){
  const live=bones(r),m=out.matrices,planes=r.limbs.map((l,i)=>armPlane(l,i===0?-1:1));
  for(let j=0;j<boneCount;j++){
   const a=asset.bindBones[j],b=live[j],A=basis(...a),cal=asset.armCalibration[j],B=cal?stableArmBasis(...b,planes[j<9?0:1],cal,A):basis(...b),ratio=B.length/A.length,k=j*16;
   for(let c=0;c<3;c++){
    const col=add(add(mul(B.x,A.x[c]),mul(B.y,A.y[c]*ratio)),mul(B.z,A.z[c]));
    m[k+c*4]=col[0];m[k+c*4+1]=col[1];m[k+c*4+2]=col[2];m[k+c*4+3]=0;
   }
   for(let row=0;row<3;row++)m[k+12+row]=b[0][row]-(m[k+row]*a[0][0]+m[k+4+row]*a[0][1]+m[k+8+row]*a[0][2]);
   m[k+15]=1;
  }
  out.anchor[0]=worldX;out.anchor[1]=worldZ;out.anchor[2]=Math.sin(r.angle);out.anchor[3]=Math.cos(r.angle);
  return out;
 }
 function transform(m,b,p){const k=b*16;return [0,1,2].map(i=>m[k+i]*p[0]+m[k+4+i]*p[1]+m[k+8+i]*p[2]+m[k+12+i]);}
 function cpuSkin(m,v){return add(mul(transform(m,v[7],v.slice(0,3)),v[9]),mul(transform(m,v[8],v.slice(0,3)),v[10]));}
 const VS=`
 attribute vec3 aPosition;attribute vec3 aNormal;attribute float aMaterial;attribute vec4 aSkin;
 uniform mat4 uBones[15];uniform vec4 uAnchor;uniform vec2 uSize;uniform vec2 uDepth;uniform vec2 uCamera;uniform vec3 uColors[5];varying vec3 vColor;
 ${materialsGLSL}
 vec3 color(float s){return uniformMaterial(s,uColors[0],uColors[1],uColors[2],uColors[3],uColors[4]);}
 void main(){
 mat4 A=uBones[int(aSkin.x+.25)],B=uBones[int(aSkin.y+.25)];
 vec3 p=(A*vec4(aPosition,1.0)).xyz*aSkin.z+(B*vec4(aPosition,1.0)).xyz*aSkin.w;
 vec3 n=normalize((A*vec4(aNormal,0.0)).xyz*aSkin.z+(B*vec4(aNormal,0.0)).xyz*aSkin.w);
 float sn=uAnchor.z,cs=uAnchor.w,h=1.65*1.42;
 vec3 world=vec3(uAnchor.x+(cs*p.x+sn*p.z)*h,p.y,uAnchor.y+(-sn*p.x+cs*p.z)*h);
 n=normalize(vec3(cs*n.x+sn*n.z,n.y,-sn*n.x+cs*n.z));
 float u=(uCamera.x-world.z)/uCamera.y,den=1.0-.32*clamp(u,-.5,1.15),k=.70/den,v=.68*u/den;
 vec2 screen=vec2(uSize.x*.5+world.x*((uSize.x-4.0)/(160.0/3.0))*(.83+.17*v),uSize.y*v-world.y*(uSize.x/(160.0/3.0))*(.52+k*.95)*(1.12*1.18));
 float d=max(1.0,world.z-(uCamera.x-uCamera.y)+24.0-.5*world.y);
 vec2 ndc=vec2(screen.x/uSize.x*2.0-1.0,1.0-screen.y/uSize.y*2.0);gl_Position=vec4(ndc*d,uDepth.x*d+uDepth.y,d);
 vColor=finishMaterial(aMaterial,color(aMaterial),n);
 }`;
 const FS='precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.0);}';
 function createDrawer(gl,model){
  if(!gl||gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)<76)return null;
  const a=asset(model),compile=(kind,src)=>{const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);throw Error('Skin shader compile failed');}return sh;};
  const vs=compile(gl.VERTEX_SHADER,VS),fs=compile(gl.FRAGMENT_SHADER,FS),prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
  const loc=['aPosition','aNormal','aMaterial','aSkin'].map(n=>gl.getAttribLocation(prog,n));if(loc.some(x=>x<0))return null;
  const u=['uBones[0]','uAnchor','uSize','uDepth','uCamera','uColors[0]'].map(n=>gl.getUniformLocation(prog,n));if(u.some(x=>!x))return null;
  const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,a.vertices,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a.indices,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
  const attr=(i,size,offset)=>{gl.enableVertexAttribArray(loc[i]);gl.vertexAttribPointer(loc[i],size,gl.FLOAT,false,stride*4,offset);};
  return {asset:a,draw(p,cam,colors){
   gl.useProgram(prog);gl.uniformMatrix4fv(u[0],false,p.matrices);gl.uniform4fv(u[1],p.anchor);gl.uniform2f(u[2],cam.width,cam.height);gl.uniform2f(u[3],(160+cam.near)/(160-cam.near),-320*cam.near/(160-cam.near));gl.uniform2f(u[4],cam.top,cam.depth);gl.uniform3fv(u[5],new Float32Array(colors.slice(0,5).flat()));
   // A one-role prototype with connected bent surfaces; no culling until
   // the full asset winding contract passes dynamic contact/animation tests.
   gl.disable(gl.CULL_FACE);gl.bindBuffer(gl.ARRAY_BUFFER,vb);attr(0,3,0);attr(1,3,12);attr(2,1,24);attr(3,4,28);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.drawElements(gl.TRIANGLES,a.indices.length,gl.UNSIGNED_SHORT,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
   return {triangles:a.indices.length/3,staticBytes:a.vertices.byteLength+a.indices.byteLength,uniformBytes:p.matrices.byteLength+p.anchor.byteLength+5*3*4};
  }};
 }
 const api={asset,createAsset,bones,basis,armPlane,armCalibration,stableArmX,stableArmBasis,retargetArms,retargetElbow,armLength,freeArmWeight,carrierFreeArmWeight,syncFreeArms,makePose,fillPose,transform,cpuSkin,createDrawer,stride,boneCount,materialsGLSL,VS,FS};if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2SkinnedQB=api;
})(typeof window!=='undefined'?window:globalThis);
