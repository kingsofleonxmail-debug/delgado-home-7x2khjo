/* Delgado house inside: the dollhouse view of all three floors, one floor at a time.
 * HouseInside(canvas, { onFloor }) -> { set({people, doors, motion, night}), floor('2'|'1'|'b'), pause(bool) }
 * Rooms and Bluetooth listeners are placed from the floor plans (28 x 32 ft), in the same coordinates as house3d.js. */
window.HouseInside=function(canvas,opt){

const T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z),FT=.3048;
opt=opt||{};
const R=new T.WebGLRenderer({canvas,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,1.6));
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.3,400);

/* textures */
function cv(w,h,d){const c=document.createElement('canvas');c.width=w;c.height=h;d(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const wood=cv(256,256,(g,w,h)=>{for(let y=0;y<h;y+=32)for(let x=-(y%64?60:0);x<w;x+=120){const l=150+Math.random()*30|0;g.fillStyle=`rgb(${l},${l*.72|0},${l*.48|0})`;g.fillRect(x,y,120,32);g.fillStyle='rgba(60,35,20,.35)';g.fillRect(x,y+31,120,1);g.fillRect(x,y,1,32);for(let i=0;i<6;i++){g.fillStyle='rgba(90,55,30,.15)';g.fillRect(x+Math.random()*110,y+Math.random()*30,30,1)}}});
const tile=cv(128,128,(g,w,h)=>{g.fillStyle='#dcd9d3';g.fillRect(0,0,w,h);g.fillStyle='#bdb9b2';for(let i=0;i<=w;i+=32){g.fillRect(i,0,2,h);g.fillRect(0,i,w,2)}});
const carpet=cv(128,128,(g,w,h)=>{g.fillStyle='#7d8590';g.fillRect(0,0,w,h);for(let i=0;i<1500;i++){g.fillStyle=Math.random()<.5?'#737b86':'#87909b';g.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}});
const conc=cv(128,128,(g,w,h)=>{g.fillStyle='#9a9a96';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=Math.random()<.5?'#8e8e8a':'#a6a6a2';g.fillRect(Math.random()*w,Math.random()*h,2,2)}});
const siding=cv(64,128,(g,w,h)=>{g.fillStyle='#8f8c8e';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){g.fillStyle='#a19ea0';g.fillRect(0,y,w,3);g.fillStyle='#6f6c6e';g.fillRect(0,y+14,w,2)}});
const dot=cv(32,32,g=>{const r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,32,32)});
const M=o=>new T.MeshStandardMaterial(Object.assign({roughness:.85},o));
const fm={wood:(...t)=>{const x=wood.clone();x.needsUpdate=true;x.repeat.set(t[0]/6,t[1]/6);return M({map:x})},tile:(...t)=>{const x=tile.clone();x.needsUpdate=true;x.repeat.set(t[0]/2.5,t[1]/2.5);return M({map:x,roughness:.4})},carpet:(...t)=>{const x=carpet.clone();x.needsUpdate=true;x.repeat.set(t[0]/3,t[1]/3);return M({map:x})},conc:(...t)=>{const x=conc.clone();x.needsUpdate=true;x.repeat.set(t[0]/4,t[1]/4);return M({map:x})}};
const wallIn=M({color:'#ece8e1'}),cap=M({color:'#ffffff',roughness:.5}),slab=M({color:'#e7e5e0'});
const sidM=M({map:siding});siding.repeat.set(1,1.4);
const C=h=>M({color:h});
const fab={sofa:C('#4d5a66'),wood:C('#8a5a3a'),dark:C('#2b2d31'),white:C('#f4f3ef'),steel:M({color:'#c9ccce',metalness:.6,roughness:.35}),screen:M({color:'#0d1014',roughness:.2,emissive:'#1b2a3a',emissiveIntensity:.4}),green:M({color:'#2f6b3a',flatShading:true}),rug:C('#6b4f45'),rugB:C('#3f5566')};

/* layout in feet: x 0..28 left→right (carport side → alley), y 0..32 back→front */
const P=(x,y)=>[-4+x*FT,-6.75+y*FT];   // same coordinates as the outside model
const FOOT=[[0,0],[28,0],[28,16],[20,16],[20,32],[0,32]];
const floors={},order=['b','1','2'],GAP=4.2;
const earTags=[],people=[],roomsGlow={},labels=[],ears=[],nightLights=[];
function mk(geo,mat,x,y,z,g){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
function boxF(g,x0,y0,w,d,h,mat,base=0){const [cx,cz]=P(x0+w/2,y0+d/2);return mk(new T.BoxGeometry(w*FT,h,d*FT),mat,cx,base+h/2,cz,g)}
function wall(g,a,b,h,ext,gaps=[]){ // a,b in feet; gaps = [[from,to] in feet along the wall]
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,th=ext?.7:.4;let s=0;const cuts=[...gaps].sort((p,q)=>p[0]-q[0]).concat([[L,L]]);
  for(const [g0,g1] of cuts){if(g0>s+.05){const m0=s,m1=g0,cx=a[0]+dx*(m0+m1)/2,cy=a[1]+dy*(m0+m1)/2,len=(m1-m0);const [x,z]=P(cx,cy);
    const w=mk(new T.BoxGeometry(len*FT+(ext?th*FT:0),h,th*FT),ext?sidM:wallIn,x,h/2,z,g);w.rotation.y=-Math.atan2(dy,dx);
    const c=mk(new T.BoxGeometry(len*FT+(ext?th*FT:0),.035,th*FT+.01),cap,x,h+.017,z,g);c.rotation.y=w.rotation.y;c.castShadow=false}
    s=Math.max(s,g1)}}
const doorRefs={};
function doorGlow(g,a,b,name){const [x0,z0]=P(...a),[x1,z1]=P(...b);const m=new T.Mesh(new T.BoxGeometry(Math.hypot(x1-x0,z1-z0),.05,.16),new T.MeshBasicMaterial({color:'#5dd39e',toneMapped:false}));m.position.set((x0+x1)/2,.03,(z0+z1)/2);m.rotation.y=-Math.atan2(z1-z0,x1-x0);g.add(m);
  let s=null;const put=open=>{if(s)g.remove(s);s=tag(name,open?'#e5484d':'#5dd39e',open?'Open':'Closed',.75);s.material.depthTest=true;s.position.set((x0+x1)/2,.9,(z0+z1)/2);g.add(s);m.material.color.set(open?'#e5484d':'#5dd39e')};put(false);doorRefs[name]={set:put}}
function floorText(g,txt,x,y,size=1){const c=document.createElement('canvas');c.width=512;c.height=96;const k=c.getContext('2d');k.font='600 54px Inter, sans-serif';k.fillStyle='rgba(255,255,255,.78)';k.textAlign='center';k.fillText(txt,256,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(2.6*size,.49*size),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;const [px,pz]=P(x,y);m.position.set(px,.04,pz);g.add(m);return m}
function tag(name,color,sub,scale=1){const c=document.createElement('canvas');c.width=360;c.height=100;const g=c.getContext('2d');g.fillStyle='rgba(10,12,13,.85)';g.beginPath();g.roundRect(4,8,352,84,42);g.fill();g.fillStyle=color;g.beginPath();g.arc(50,50,17,0,7);g.fill();g.fillStyle='#f4f4f2';g.font='700 36px Inter, sans-serif';g.fillText(name,82,sub?47:62);if(sub){g.fillStyle='#b9c0bd';g.font='500 24px Inter, sans-serif';g.fillText(sub,82,77)}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(1.9*scale,.53*scale,1);s.renderOrder=9;labels.push(s);return s}
function room(g,fk,name,rects,mat,txtAt){for(const r of rects){const [x0,y0,x1,y1]=r;const m=boxF(g,x0,y0,x1-x0,y1-y0,.02,mat(x1-x0,y1-y0),0);m.castShadow=false;
    const gl=boxF(g,x0+.15,y0+.15,x1-x0-.3,y1-y0-.3,.012,new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,toneMapped:false}),.03);gl.castShadow=false;(roomsGlow[name]=roomsGlow[name]||[]).push(gl)}
  floorText(g,name,txtAt[0],txtAt[1]);const [lx,lz]=P(...txtAt);const pl=new T.PointLight('#ffcf8f',0,7,1.6);pl.position.set(lx,1.9,lz);g.add(pl);nightLights.push({pl,name})}
function slabOf(g,thick=.28){const sh=new T.Shape();FOOT.forEach(([x,y],i)=>{const [px,pz]=P(x,y);i?sh.lineTo(px,-pz):sh.moveTo(px,-pz)});const geo=new T.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false});geo.rotateX(-Math.PI/2);const m=mk(geo,slab,0,-thick,0,g);return m}
function shell(g,h,gaps){const segs=FOOT.map((p,i)=>[p,FOOT[(i+1)%FOOT.length]]);segs.forEach(([a,b],i)=>wall(g,a,b,h,true,gaps[i]||[]))}
function stairs(g,x0,y0,w,len,steps,up){for(let i=0;i<steps;i++){const d=len/steps;boxF(g,x0,up?y0+len-(i+1)*d:y0+i*d,w,d,.12+i*.13,fab.wood)}}
function ear(g,x,y,h=.9,name){const [px,pz]=P(x,y);const m=new T.Mesh(new T.SphereGeometry(.09,12,8),new T.MeshBasicMaterial({color:'#5fb8ff',toneMapped:false}));m.position.set(px,h,pz);g.add(m);const s=new T.Sprite(new T.SpriteMaterial({map:dot,color:'#5fb8ff',transparent:true,depthWrite:false,opacity:.6}));s.scale.set(.7,.7,1);m.add(s);ears.push(s);if(name){const t=tag(name,'#5fb8ff','',.55);t.material.depthTest=true;t.position.set(px,h+.45,pz);g.add(t);earTags.push(t)}}
const H=.85; // cut wall height

/* ---------- basement ---------- */
{const g=new T.Group();floors.b=g;scene.add(g);slabOf(g);
 room(g,'b','Basement',[[0,0,28,16],[0,16,20,32]],fm.conc,[10,18]);
 shell(g,H,{5:[[21,25]]});                       // basement door on the carport-side wall
 doorGlow(g,[0,7],[0,11],'Basement');
 boxF(g,18,2,3,3,1.6,fab.steel);boxF(g,22,2.2,2,2,1.5,fab.white);          // furnace, water heater
 boxF(g,9,.6,2.4,2.4,.95,fab.white);boxF(g,11.8,.6,2.4,2.4,.95,fab.white);  // washer, dryer
 for(const x of [4,9,14])boxF(g,x,30.2,4.5,1.4,1.3,fab.wood);                // shelves
 for(const [x,y] of [[5,30.4],[10,30.4],[15.5,30.4]])boxF(g,x,y,1.4,1,.5,C('#b08a5a'),1.3);
 // the e-bike by the basement door, on the charger plug
 {const b=new T.Group();const [bx,bz]=P(3.2,4.2);b.position.set(bx,0,bz);g.add(b);for(const z of [-.55,.55]){const w=mk(new T.TorusGeometry(.3,.05,8,20),fab.dark,0,.33,z,b);w.rotation.y=Math.PI/2}
  mk(new T.BoxGeometry(.08,.08,1.1),C('#2f6fd6'),0,.55,0,b);mk(new T.BoxGeometry(.1,.25,.45),C('#1c1c1f'),0,.6,-.05,b);mk(new T.BoxGeometry(.5,.05,.06),fab.dark,0,.9,.5,b)}
 ear(g,.35,6.4,.4,'Bike plug');stairs(g,16.5,20,3.5,11,8,true)}

/* ---------- first floor ---------- */
{const g=new T.Group();floors['1']=g;scene.add(g);slabOf(g);
 room(g,'1','Kitchen',[[0,0,28,10.75]],fm.tile,[8,5.6]);
 room(g,'1','Dining room',[[14,10.75,28,16]],fm.wood,[22.5,14]);
 room(g,'1','Living room',[[0,10.75,14,16],[0,16,20,32]],fm.wood,[7,19]);
 shell(g,H,{0:[[20.7,23.8]],2:[[1.7,6.4]],4:[[11.2,15.3]]});
 doorGlow(g,[20.7,0],[23.8,0],'Slider');doorGlow(g,[21.7,16],[26.4,16],'Side porch');doorGlow(g,[4.7,32],[8.8,32],'Front');
 wall(g,[0,10.75],[28,10.75],H,false,[[5,9.5],[16,20]]);wall(g,[14,10.75],[14,16],H,false,[[1,4.5]]);
 // kitchen
 boxF(g,2,0,16,2,.9,fab.white);boxF(g,2,0,16,2,.05,C('#3a3c40'),.9);boxF(g,0,2,2,7,.9,fab.white);
 boxF(g,7,4.5,6,3,.9,fab.wood);boxF(g,7,4.5,6,3,.06,C('#e9e6df'),.9);
 // dining
 // living: sectional, TV, rug, tree
 boxF(g,1.6,19,9,6,.02,fab.rugB,.02);
 boxF(g,.4,18,2.8,10,.45,fab.sofa);boxF(g,.4,18,1,10,.85,fab.sofa);boxF(g,.4,25.2,8,2.8,.45,fab.sofa);boxF(g,.4,27,8,1,.85,fab.sofa);
 boxF(g,4.5,20.5,3.5,2.2,.4,fab.wood);
 boxF(g,13.4,19.5,1.6,6,.55,fab.dark);{const [x,z]=P(14.1,22.5);const tv=mk(new T.BoxGeometry(.06,.75,1.35),fab.screen,x,1.0,z,g)}
 {const [x,z]=P(17.6,13.2);/* placeholder */}
 {const [x,z]=P(2.2,30.3);const tr=new T.Group();tr.position.set(x,0,z);g.add(tr);mk(new T.ConeGeometry(.42,1.5,9),fab.green,0,.85,0,tr);for(let i=0;i<10;i++){const a=i*2.3,y=.35+i*.11,r=.38*(1-(y-.1)/1.5)+.04;const b=new T.Mesh(new T.SphereGeometry(.035,6,5),new T.MeshBasicMaterial({color:['#ff3b30','#ffd54f','#42a5f5'][i%3],toneMapped:false}));b.position.set(Math.cos(a)*r,y,Math.sin(a)*r);tr.add(b)}}
 stairs(g,16.5,20,3.5,11,8,false);
 ear(g,15.6,.6,.95,'Kitchen ear');ear(g,27.6,12.3,.5,'Dining dongle');ear(g,.35,24.5,.4,'Lights plug');ear(g,6.2,21.6,.5,'Pablo Show')}

/* ---------- second floor ---------- */
{const g=new T.Group();floors['2']=g;scene.add(g);slabOf(g);
 room(g,'2',"Julien's room",[[0,0,13.25,15]],fm.carpet,[6.6,10.8]);
 room(g,'2',"Vinny's room",[[13.25,0,28,16]],fm.carpet,[19.5,11.6]);
 room(g,'2','Master bedroom',[[0,15,13.25,32]],fm.wood,[6.6,19]);
 room(g,'2','Bath',[[13.25,16,20,23]],fm.tile,[16.6,21.6]);
 room(g,'2','Hall',[[13.25,23,20,32]],fm.wood,[16.6,30.4]);
 shell(g,H,{});
 wall(g,[13.25,0],[13.25,15],H,false);wall(g,[0,15],[13.25,15],H,false,[[9,11.6]]);wall(g,[13.25,16],[20,16],H,false);
 wall(g,[13.25,15],[13.25,32],H,false,[[10,12.6]]);wall(g,[13.25,23],[20,23],H,false,[[1.8,4.4]]);
 // Julien
 boxF(g,1,1.2,7,10,.02,C('#4b4466'),.02);boxF(g,1.5,.6,4.6,6.6,.5,fab.wood);boxF(g,1.6,1.4,4.4,5.6,.12,C('#8f74d6'),.5);boxF(g,1.8,.7,4,1,.16,fab.white,.55);
 boxF(g,9,.4,3.6,2,.75,fab.wood);boxF(g,9.4,.5,2.8,.2,.5,fab.screen,.75);boxF(g,.5,12.6,3.5,1.6,1.1,fab.wood);
 // Vinny
 boxF(g,21,1.2,6.4,9,.02,C('#5a4a30'),.02);boxF(g,22.6,.6,4.6,6.6,.5,fab.wood);boxF(g,22.7,1.4,4.4,5.6,.12,C('#e3a03c'),.5);boxF(g,22.9,.7,4,1,.16,fab.white,.55);
 boxF(g,14,.4,4,2,.75,fab.wood);boxF(g,14.5,.5,3,.2,.5,fab.screen,.75);boxF(g,15.2,2.6,1.6,1.6,.5,C('#c0392b'));boxF(g,17.2,14.2,3.6,1.5,1.1,fab.wood);
 // Master (the ESP32 ear sits in here)
 boxF(g,1.5,21,8.5,8,.02,fab.rug,.02);boxF(g,.4,21.8,7.4,6,.55,fab.wood);boxF(g,1.4,21.9,6.3,5.8,.14,C('#d9d7d2'),.55);boxF(g,.5,22.2,1.2,5.2,.18,fab.white,.6);
 boxF(g,.4,20.2,1.6,1.5,.6,fab.wood);boxF(g,.4,28,1.6,1.5,.6,fab.wood);boxF(g,4,30.5,5,1.4,1.2,fab.wood);
 // bath
 boxF(g,17.3,16.3,2.5,5,.6,fab.white);boxF(g,13.6,16.4,1.8,3,.85,fab.white);boxF(g,14,20.5,1.4,1.8,.45,fab.white);
 stairs(g,16.5,24,3.5,7.5,0,false);boxF(g,16.6,24,3.3,7.4,.02,C('#3a2c22'),.02);   // stair opening
 ear(g,.35,25,.6,'Bedroom ear')}

/* ---------- people and dogs ---------- */
const COL={Dad:'#4fd6ff',Mom:'#ff6fb5',Julien:'#b38cff',Vinny:'#ffb84d'};
function person(name,fk,x,y,roomName){const g=new T.Group();const [px,pz]=P(x,y);g.position.set(px,0,pz);floors[fk].add(g);const c=COL[name];
  const mat=M({color:c,roughness:.5,emissive:c,emissiveIntensity:.12});mk(new T.CylinderGeometry(.13,.19,.62,14),mat,0,.36,0,g);mk(new T.SphereGeometry(.15,16,12),M({color:'#f2efe9',roughness:.6}),0,.83,0,g);
  const ring=new T.Mesh(new T.RingGeometry(.28,.42,32),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.85,toneMapped:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.04;g.add(ring);
  const t=tag(name,c,roomName,.95);t.position.y=1.45;g.add(t);people.push({g,ring,name,room:roomName,c});return g}
function dog(fk,x,y,rot){const g=new T.Group();const [px,pz]=P(x,y);g.position.set(px,0,pz);g.rotation.y=rot;g.scale.setScalar(.55);floors[fk].add(g);
  const gray=M({color:'#8a8f95',flatShading:true}),wh=M({color:'#eeebe4',flatShading:true});
  mk(new T.IcosahedronGeometry(.42,1),gray,0,.62,-.2,g).scale.set(1,.95,1.2);mk(new T.IcosahedronGeometry(.4,1),wh,0,.66,.24,g);mk(new T.IcosahedronGeometry(.31,1),wh,0,.95,.6,g);
  for(const [lx,lz] of [[-.2,.32],[.2,.32],[-.2,-.34],[.2,-.34]])mk(new T.CylinderGeometry(.1,.11,.42,7),wh,lx,.21,lz,g);return g}
let motionRooms=[];

/* lights */
const hemi=new T.HemisphereLight('#dfe8f0','#3a3530',1.1);scene.add(hemi);
const sun=new T.DirectionalLight('#fff3e2',2.4);sun.position.set(-14,26,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:80});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun);
let night=false;

/* views: one floor at a time, first floor by default */
const VIEWS={2:{tgt:V(.27,.5,-1.6),rad:18,ph:.8},1:{tgt:V(.27,.5,-1.6),rad:18,ph:.82},b:{tgt:V(.27,.5,-1.6),rad:18,ph:.82}};
let view='1',th=.5,ph=.82,rad=18,paused=false;const tgt=V(.27,.5,-1.6);let goal=VIEWS['1'];
function setView(v){if(!VIEWS[v])return;view=v;goal=VIEWS[v];if(opt.onFloor)opt.onFloor(v)}
/* camera input: sideways drag turns, page still scrolls */
const ptr=new Map();let pinch=0,idle=0;
canvas.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,[e.clientX,e.clientY]);idle=0});
canvas.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const p=ptr.get(e.pointerId);if(ptr.size===1){th-=(e.clientX-p[0])*.006;ph=Math.min(1.3,Math.max(.35,ph-(e.clientY-p[1])*.004))}ptr.set(e.pointerId,[e.clientX,e.clientY]);idle=0});
const up=e=>{ptr.delete(e.pointerId)};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
function resize(){const el=canvas.parentElement,w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();const r=w/h<.8?30:w/h<1.2?21:17;VIEWS[1].rad=VIEWS[2].rad=VIEWS.b.rad=r}
new ResizeObserver(resize).observe(canvas.parentElement);
/* live state */
const SPOT={'Living room':['1',5.5,22.5],'Kitchen':['1',10,7.4],'Dining room':['1',22,13.4],'Basement':['b',12,16],'Master bedroom':['2',8.8,24.5],"Julien's room":['2',8.5,6],"Vinny's room":['2',18.5,6.5],'Bath':['2',16.5,19.5],'Hall':['2',16.6,28]};
function roomOf(r){r=String(r||'').toLowerCase();return r.includes('julien')?"Julien's room":r.includes('vinny')?"Vinny's room":r.includes('kitchen')?'Kitchen':r.includes('dining')?'Dining room':r.includes('living')?'Living room':r.includes('base')?'Basement':r.includes('master')||r.includes('bedroom')?'Master bedroom':r.includes('bath')?'Bath':r.includes('up')||r.includes('hall')?'Hall':''}
let lastKey='';
const api={
 set(st){st=st||{};const key=JSON.stringify([st.people,st.doors,st.motion]);if('night' in st)night=!!st.night;if(key===lastKey)return;lastKey=key;
  people.splice(0).forEach(p=>p.g.parent.remove(p.g));const used={};
  (st.people||[]).forEach(p=>{const rn=roomOf(p.room),sp=SPOT[rn];if(!sp||!COL[p.name])return;const k=used[rn]=(used[rn]||0)+1;person(p.name,sp[0],sp[1]+(k-1)*2.2,sp[2]+(k-1)*.8,rn)});
  motionRooms=(st.motion||[]).filter(m=>m.motion).map(m=>roomOf(m.name)).filter(Boolean);
  (st.doors||[]).forEach(d=>{const r=doorRefs[d.name];if(r)r.set(!!d.open)})},
 floor:setView,
 pause(p){paused=p;if(!p){last=performance.now();requestAnimationFrame(frame)}},
 get view(){return view}};
const bgDay=new T.Color('#1d2226'),bgNight=new T.Color('#07090c');let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
 // floor placement: exploded for "all", one floor alone otherwise
 order.forEach((k,i)=>{const g=floors[k];const show=view===k;const ty=show?0:(order.indexOf(view)<i?14:-14);g.position.y+=(ty-g.position.y)*Math.min(1,dt*5);g.visible=show||Math.abs(g.position.y)<12});
 tgt.lerp(goal.tgt,Math.min(1,dt*4));if(idle>=1.5){rad+=(goal.rad-rad)*Math.min(1,dt*2.5);ph+=(goal.ph-ph)*Math.min(1,dt*2.5)}
 idle+=dt;if(idle>8)th+=dt*.03;
 cam.position.set(tgt.x+rad*Math.sin(ph)*Math.sin(th),tgt.y+rad*Math.cos(ph),tgt.z+rad*Math.sin(ph)*Math.cos(th));cam.lookAt(tgt);
 // rooms glow with whoever is in them; motion pulses amber
 const occ={};people.forEach(p=>occ[p.room]=p.c);
 for(const n in roomsGlow){const c=occ[n],mo=motionRooms.includes(n);roomsGlow[n].forEach(m=>{if(c){m.material.color.set(c);m.material.opacity=.16+.05*Math.sin(t*2)}else if(mo){m.material.color.set('#e8a23a');m.material.opacity=.1+.08*Math.sin(t*4)}else m.material.opacity=0})}
 people.forEach((p,i)=>{p.g.children[0].position.y=.36+Math.sin(t*2+i)*.015;p.ring.scale.setScalar(1+.08*Math.sin(t*3+i))});
 ears.forEach((s,i)=>s.material.opacity=.35+.3*Math.sin(t*3+i));
 // day / night
 const k=night?1:0;scene.background=bgDay.clone().lerp(bgNight,k);hemi.intensity=night?.18:1.1;sun.intensity=night?.15:2.4;R.toneMappingExposure=night?1.1:1;
 nightLights.forEach(n=>n.pl.intensity=night?(occ[n.name]?9:1.2):0);
 R.render(scene,cam);if(!paused)requestAnimationFrame(frame)}
for(const k of order)floors[k].position.y=k==='1'?0:(order.indexOf(k)>1?14:-14);
resize();requestAnimationFrame(frame);
return api;

};
