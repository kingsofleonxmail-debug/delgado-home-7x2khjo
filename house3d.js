window.House3D=function(canvas){
const T=THREE, V=(x,y,z)=>new T.Vector3(x,y,z);
const LAT=41.3259, LON=-75.7896;
const opt=arguments[1]||{};
const R=new T.WebGLRenderer({canvas,antialias:true});
const mobile=Math.min(innerWidth,innerHeight)<700;
R.setPixelRatio(Math.min(devicePixelRatio,mobile?1.6:2));
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
R.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene();
const cam=new T.PerspectiveCamera(38,1,0.5,600);
const root=new T.Group();scene.add(root);

/* ---------- textures ---------- */
function cv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const sidingTex=cv(64,128,(g,w,h)=>{g.fillStyle='#8f8c8e';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){g.fillStyle='#a19ea0';g.fillRect(0,y,w,3);g.fillStyle='#6f6c6e';g.fillRect(0,y+14,w,2)}});
sidingTex.repeat.set(1,3.5);
function shingles(base,dark,light){return cv(128,128,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let r=0;r<8;r++){for(let i=0;i<5;i++){const x=i*32+(r%2?16:0)-16;g.fillStyle=Math.random()<.5?dark:light;g.globalAlpha=.55;g.fillRect(x+1,r*16+1,30,14)}g.globalAlpha=1;g.fillStyle=dark;g.fillRect(0,r*16+14,w,2)}})}
const roofTex=shingles('#4f5358','#3d4045','#61656a');roofTex.repeat.set(.9,.9);
const cpTex=shingles('#6b2b2c','#55201f','#7d3636');cpTex.repeat.set(.9,.9);
const latTex=cv(128,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#f4f4f2';g.lineWidth=11;for(let i=-2;i<4;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64+128,128);g.stroke();g.beginPath();g.moveTo(i*64+128,0);g.lineTo(i*64,128);g.stroke()}});
const grassTex=cv(128,128,(g,w,h)=>{g.fillStyle='#5f8f3e';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=Math.random()<.5?'#4f7f33':'#6fa047';g.fillRect(Math.random()*w,Math.random()*h,1.5,3)}});
grassTex.repeat.set(10,10);
const metalTex=cv(64,64,(g,w,h)=>{g.fillStyle='#d3d6d7';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='#aeb2b4';g.fillRect(x,0,3,h);g.fillStyle='#e6e8e8';g.fillRect(x+3,0,2,h)}});metalTex.repeat.set(.75,1);
const awnTex=cv(64,16,(g,w,h)=>{for(let x=0;x<w;x+=8){g.fillStyle=(x/8)%2?'#9aa3a9':'#f2f3f1';g.fillRect(x,0,8,h)}});awnTex.repeat.set(2.5,1);
const scrollTex=cv(64,256,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#f6f6f3';g.lineWidth=5;g.strokeRect(4,2,56,252);for(let y=10;y<250;y+=40){g.beginPath();g.arc(22,y+10,10,Math.PI*.5,Math.PI*2.2);g.stroke();g.beginPath();g.arc(42,y+30,10,-Math.PI*.5,Math.PI*1.2);g.stroke()}});
const dot=cv(32,32,(g)=>{const r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,32,32)});

/* ---------- materials ---------- */
const M=(o)=>new T.MeshStandardMaterial(Object.assign({roughness:.85},o));
const siding=M({map:sidingTex});
const gTex=sidingTex.clone();gTex.needsUpdate=true;gTex.repeat.set(1,.625);const gableM=M({map:gTex,side:T.DoubleSide});
const metalM=M({map:metalTex,side:T.DoubleSide,roughness:.5,metalness:.35});
const awnM=M({map:awnTex,roughness:.5,metalness:.3,side:T.DoubleSide});
const scrollM=new T.MeshStandardMaterial({map:scrollTex,transparent:true,alphaTest:.4,side:T.DoubleSide,roughness:.6});
const asphalt=M({color:'#3f4144'});const slats=M({color:'#3b2b26'});
const lampM=M({color:'#fff2cc',emissive:'#ffcf7a',emissiveIntensity:0});
const trim=M({color:'#f5f5f2',roughness:.6});
const stucco=M({color:'#e9e7e2',roughness:.95});
const deck=M({color:'#8d9094'});
const roofM=M({map:roofTex,side:T.DoubleSide,roughness:.9});
const cpRoof=M({map:cpTex,side:T.DoubleSide,roughness:.9});
const maroon=M({color:'#6a2a28'});
const shutter=M({color:'#6e2b27'});
const concrete=M({color:'#b9b9b4',roughness:.95});
const grassM=M({map:grassTex,color:'#ffffff'});
const soil=M({color:'#3a2f27'});
const iron=M({color:'#1c1e21',roughness:.5,metalness:.4});
const ever=M({color:'#2f5a30',flatShading:true});
const bush=M({color:'#3c6a35',flatShading:true});
const leafG=M({color:'#3f7a3a',flatShading:true});
const maple=M({color:'#a83250',flatShading:true});
const bark=M({color:'#4a3628'});
const glassDay={color:'#2f3a44',roughness:.15,metalness:.4};
const glassLit=[M(Object.assign({emissive:'#ffc77a'},glassDay)),M(Object.assign({emissive:'#ffd9a0'},glassDay))];
const glassDark=M(glassDay);
const snowM=M({color:'#f4f8fb',roughness:1,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});

/* ---------- builders ---------- */
function add(geo,mat,x=0,y=0,z=0,parent=root){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function box(w,h,d,mat,x,y,z,p){return add(new T.BoxGeometry(w,h,d),mat,x,y+h/2,z,p)}
function beam(a,b,t,mat,p=root){const A=V(...a),B=V(...b),d=B.clone().sub(A),L=d.length();const m=add(new T.BoxGeometry(L,t,t),mat,0,0,0,p);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(1,0,0),d.normalize());return m}
function poly(pts){const P=pts.map(p=>V(...p)),a=P[0],u=P[1].clone().sub(a).normalize(),n=P[1].clone().sub(a).cross(P[2].clone().sub(a)).normalize(),v=n.clone().cross(u);const pos=[],uv=[];for(let i=1;i<P.length-1;i++)for(const q of [a,P[i],P[i+1]]){pos.push(q.x,q.y,q.z);const r=q.clone().sub(a);uv.push(r.dot(u),r.dot(v))}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
const snowSurfaces=[];
function face(pts,mat,snow){const g=poly(pts);const m=add(g,mat);if(snow){const s=new T.Mesh(g,snowM);s.position.y=.035;s.receiveShadow=true;root.add(s);snowSurfaces.push(s)}return m}
function roofZ(cx,hw,z0,z1,ye,rise,o,mat,fill){const s=rise/hw,yo=ye-o*s,top=ye+rise,xl=cx-hw-o,xr=cx+hw+o;
  face([[xl,yo,z1+o],[xl,yo,z0-o],[cx,top,z0-o],[cx,top,z1+o]],mat,1);
  face([[xr,yo,z0-o],[xr,yo,z1+o],[cx,top,z1+o],[cx,top,z0-o]],mat,1);
  for(const z of [z0-.01,z1+.01]){if(fill){face([[cx-hw,ye,z],[cx+hw,ye,z],[cx,top,z]],fill);const zi=z+(z<z1?-.04:.04);beam([cx-hw+.6,ye+.25,zi],[cx,top-.55,zi],.12,trim);beam([cx+hw-.6,ye+.25,zi],[cx,top-.55,zi],.12,trim)}const zz=z<z1?z0-o:z1+o;beam([xl,yo,zz],[cx,top+.06,zz],.2,trim);beam([xr,yo,zz],[cx,top+.06,zz],.2,trim)}
  beam([xl,yo-.05,z0-o],[xl,yo-.05,z1+o],.18,trim);beam([xr,yo-.05,z0-o],[xr,yo-.05,z1+o],.18,trim)}
function roofX(cz,hz,x0,x1,ye,rise,o,mat,fill){const s=rise/hz,yo=ye-o*s,top=ye+rise,zf=cz+hz+o,zb=cz-hz-o;
  face([[x0,yo,zf],[x1+o,yo,zf],[x1+o,top,cz],[x0,top,cz]],mat,1);
  face([[x1+o,yo,zb],[x0,yo,zb],[x0,top,cz],[x1+o,top,cz]],mat,1);
  if(fill){face([[x1+.01,ye,cz+hz],[x1+.01,ye,cz-hz],[x1+.01,top,cz]],fill);beam([x1+.05,ye+.25,cz+hz-.6],[x1+.05,top-.55,cz],.12,trim);beam([x1+.05,ye+.25,cz-hz+.6],[x1+.05,top-.55,cz],.12,trim)}
  beam([x1+o,yo,zf],[x1+o,top+.06,cz],.2,trim);beam([x1+o,yo,zb],[x1+o,top+.06,cz],.2,trim);
  beam([x0,yo-.05,zf],[x1+o,yo-.05,zf],.18,trim);beam([x0,yo-.05,zb],[x1+o,yo-.05,zb],.18,trim)}
const wins=[];
function win(x,y,z,ry,w,h,o={}){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;root.add(g);
  box(w+.18,h+.18,.08,trim,0,-h/2-.09,0,g);
  const lit=o.door?null:(Math.random()<.7?glassLit[wins.length%2]:glassDark);
  const gl=box(w,h,.1,lit||glassDark,0,-h/2,.02,g);wins.push(gl);
  if(w>1.4)box(.07,h,.12,trim,0,-h/2,.03,g);box(w,.06,.12,trim,0,-.03,.03,g);
  if(o.sh){box(.36,h+.1,.06,shutter,-(w/2+.3),-h/2-.05,.02,g);box(.36,h+.1,.06,shutter,w/2+.3,-h/2-.05,.02,g)}
  if(o.aw){const a=box(w+.3,.04,.8,awnM,0,0,0,g);a.position.set(0,h/2+.22,.32);a.rotation.x=.75;for(const sx of [-1,1]){const sd=new T.Mesh(poly([[0,.48,0],[0,-.1,.62],[0,.48,.62]]),awnM);sd.position.set(sx*(w+.3)/2,h/2-.04,0);g.add(sd)}}
  return g}
function door(x,y,z,ry,w,h,glass){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;root.add(g);box(w+.2,h+.12,.08,trim,0,0,0,g);
  if(glass){const p=box(w,h,.1,glassLit[0],0,0,.02,g);wins.push(p);box(.07,h,.13,trim,0,0,.03,g)}else{box(w,h,.1,M({color:'#f1f0ec'}),0,0,.02,g);const s=box(w*.55,h*.28,.11,glassDark,0,h*.6,.03,g)}
  return g}

/* ---------- lot (diorama base) ---------- */
// Real footprint from the floor plans: 28 x 32 ft. Main block 20 ft wide; the alley-side section is 8 x 16 ft at the back.
const MX0=-4,MX1=2.1,WX1=4.54,ZB=-6.75,ZF=3,WZF=-1.88;
const X0=-11.4,X1=9.4,Z0=-13.2,Z1=14;
box(X1-X0,1.4,Z1-Z0,soil,(X0+X1)/2,-1.42,(Z0+Z1)/2);
const flat=(w,d,mat,x,z,y=0,h=.04)=>{const m=box(w,h,d,mat,x,y,z);m.castShadow=false;return m};
flat(17.1,25,grassM,-1.85,-.6,0,.02);
flat(X1-X0,1.9,concrete,(X0+X1)/2,12.85,0,.06);           // front sidewalk
flat(1,25.1,concrete,-10.9,-.65,0,.06);                     // left side sidewalk (side cam street)
flat(2.6,25.1,asphalt,8.1,-.65,0,.05);                      // alley
flat(4.75,16.6,concrete,-6.45,3.6,0,.05);                   // driveway + carport slab
flat(1.25,4.3,concrete,-1.94,9.6,0,.05);                    // front walk
const groundSnow=new T.Mesh(new T.PlaneGeometry(X1-X0,Z1-Z0),snowM);groundSnow.rotation.x=-Math.PI/2;groundSnow.position.set((X0+X1)/2,.09,(Z0+Z1)/2);groundSnow.receiveShadow=true;root.add(groundSnow);

/* ---------- house ---------- */
const FY=1.2, WH=5.6, YT=FY+WH, MCX=(MX0+MX1)/2, MW=MX1-MX0, MD=ZF-ZB, WW=WX1-MX1, WD=WZF-ZB, WCZ=(ZB+WZF)/2;
box(MW+.1,FY,MD+.1,stucco,MCX,0,(ZB+ZF)/2);
box(WW+.1,FY,WD+.1,stucco,MX1+WW/2,0,WCZ);
box(MW,WH,MD,siding,MCX,FY,(ZB+ZF)/2);
box(WW+.02,WH,WD,siding,MX1+WW/2-.01,FY,WCZ);
box(MW+.1,.14,MD+.1,trim,MCX,FY+2.75,(ZB+ZF)/2);box(WW+.1,.14,WD+.1,trim,MX1+WW/2,FY+2.75,WCZ);
roofZ(MCX,MW/2,ZB,ZF,YT,3.2,.45,roofM,gableM);
roofX(WCZ,WD/2,.1,WX1,YT,2.0,.45,roofM,gableM);
box(.7,2.7,.7,M({color:'#dedcd6'}),3.9,7.4,-5.5);box(.85,.12,.85,M({color:'#cfcdc7'}),3.9,10.1,-5.5); // chimney, alley side
// front
win(MCX,FY+4.75,ZF+.02,0,1.9,1.3,{sh:1,aw:1});
win(.6,FY+2.1,ZF+.02,0,1.6,1.2);
door(-1.94,FY+1.05,ZF+.02,0,.95,2.1);                 // front door
// alley-side section, front face (on the wrap porch)
win(3.33,FY+4.85,WZF+.02,0,.85,1.1,{sh:1});
door(3.33,FY+1.05,WZF+.02,0,.95,2.1);                 // side porch door
win(MX1+.02,FY+2.1,.6,Math.PI/2,1.1,1.2);win(MX1+.02,FY+4.75,.6,Math.PI/2,1,1.2,{sh:1});
// alley side gable wall
win(WX1+.02,FY+4.75,-3.4,Math.PI/2,1.1,1.3,{sh:1,aw:1});
win(WX1+.02,FY+2.1,-3.4,Math.PI/2,1.1,1.2,{sh:1,aw:1});
win(WX1+.02,FY+4.75,-5.6,Math.PI/2,.8,1,{aw:1});win(WX1+.02,FY+2.1,-5.6,Math.PI/2,.8,1);
// carport side (left)
win(MX0-.02,FY+4.75,-4.6,-Math.PI/2,1,1.2,{sh:1});win(MX0-.02,FY+4.75,-1.3,-Math.PI/2,1,1.2,{sh:1});win(MX0-.02,FY+4.75,1.9,-Math.PI/2,.9,1.1);
win(MX0-.02,FY+2.55,-2.6,-Math.PI/2,1.1,.9,{aw:1});
door(MX0-.04,.56,-3.98,-Math.PI/2,.85,1.05);          // basement door, under the carport
// back
win(MCX,FY+4.75,ZB-.02,Math.PI,1.6,1.2);win(3.33,FY+4.75,ZB-.02,Math.PI,1,1.2);
win(-2.6,FY+2.1,ZB-.02,Math.PI,1.1,1.1);
door(2.78,FY+1.05,ZB-.02,Math.PI,1.6,2.1,true);       // slider
door(4.05,FY+1.05,ZB-.02,Math.PI,.75,2.1);           // kitchen back door

/* porch builders */
const posts=[],bal=[];
function post(x,z,y0,h){const g=new T.Group();g.position.set(x,y0,z);root.add(g);
  for(const r of [0,Math.PI/2]){const p=new T.Mesh(new T.PlaneGeometry(.22,h-.1),scrollM);p.position.y=h/2;p.rotation.y=r;p.castShadow=true;g.add(p)}
  for(const [dx,dz] of [[-.11,0],[.11,0],[0,-.11],[0,.11]])add(new T.CylinderGeometry(.025,.025,h,6),trim,dx,h/2,dz,g)}
function rail(a,b,y0=1.2){beam([a[0],y0+.9,a[1]],[b[0],y0+.9,b[1]],.07,trim);beam([a[0],y0+.12,a[1]],[b[0],y0+.12,b[1]],.05,trim);const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.floor(L/.13);for(let i=1;i<n;i++){const f=i/n;bal.push([a[0]+(b[0]-a[0])*f,y0+.51,a[1]+(b[1]-a[1])*f,.025,.78])}}
function stairs(x0,z0,dx,dz,n,top,width){
  const run=.32,rise=top/(n+1);for(let i=1;i<=n;i++){const cx=x0+dx*(run*(i-.5)),cz=z0+dz*(run*(i-.5));const w=dx?run+.02:width,d=dz?run+.02:width;box(w,top-rise*i,d,deck,cx,0,cz)}
  const L=run*n,px=-dz,pz=dx;for(const s of [-1,1]){const ox=px*s*width/2,oz=pz*s*width/2;beam([x0+ox,top+.9,z0+oz],[x0+dx*L+ox,.95,z0+dz*L+oz],.07,trim);for(let i=1;i<10;i++){const f=i/10;bal.push([x0+dx*L*f+ox,(top+.9+(.95-top-.9)*f)-.42,z0+dz*L*f+oz,.025,.8])}}}
function soffit(x0,x1,z0,z1,y){const m=box(x1-x0,.05,z1-z0,trim,(x0+x1)/2,y,(z0+z1)/2);m.castShadow=false;const along=x1-x0>=z1-z0;for(let k=1.6;k<(along?x1-x0:z1-z0)-.8;k+=3){const l=add(new T.CylinderGeometry(.13,.1,.08,12),lampM,along?x0+k:(x0+x1)/2,y-.05,along?(z0+z1)/2:z0+k);l.castShadow=false}}

/* front porch: wraps across the front and down the alley side */
const PX1=4.85,PZF=5.4;
box(PX1+4.3,1.1,PZF-ZF,stucco,(PX1-4.3)/2,0,(ZF+PZF)/2);box(PX1-MX1,1.1,ZF-WZF,stucco,(MX1+PX1)/2,0,(WZF+ZF)/2);
box(PX1+4.35,.1,PZF-ZF+.05,deck,(PX1-4.3)/2,1.1,(ZF+PZF)/2);box(PX1-MX1+.05,.1,ZF-WZF+.05,deck,(MX1+PX1)/2,1.1,(WZF+ZF)/2);
face([[-4.7,3.98,PZF+.45],[PX1+.4,3.98,PZF+.45],[PX1+.4,4.32,ZF],[-4.7,4.32,ZF]],metalM,1);
face([[PX1+.4,3.98,WZF],[PX1+.4,3.98,ZF],[MX1,4.32,ZF],[MX1,4.32,WZF]],metalM,1);
beam([-4.7,3.94,PZF+.45],[PX1+.4,3.94,PZF+.45],.16,trim);beam([-4.7,3.94,ZF],[-4.7,3.94,PZF+.45],.16,trim);beam([PX1+.4,3.94,WZF],[PX1+.4,3.94,PZF+.45],.16,trim);
soffit(-4.6,PX1+.3,ZF,PZF+.35,3.84);soffit(MX1,PX1+.3,WZF,ZF,3.84);
for(const [x,z] of [[-4.25,5.35],[-2.75,5.35],[-1.13,5.35],[.9,5.35],[2.9,5.35],[4.8,5.35],[-4.25,3.2],[4.8,3.1],[4.8,.6],[4.8,-1.7]])post(x,z,1.2,2.68);
rail([-4.25,5.35],[-2.75,5.35]);rail([-1.13,5.35],[4.8,5.35]);rail([-4.25,3],[-4.25,5.35]);rail([4.8,5.35],[4.8,WZF]);
stairs(-1.94,5.47,0,1,6,1.2,1.5);          // front steps, at the front door

/* back porch off the kitchen (slider), full width, steps down to the alley */
const BZ=ZB-2.7;
box(PX1+4.3,1.05,2.75,stucco,(PX1-4.3)/2,0,ZB-1.37);box(PX1+4.35,.1,2.8,deck,(PX1-4.3)/2,1.05,ZB-1.37);
face([[PX1+.3,3.68,BZ-.35],[-4.6,3.68,BZ-.35],[-4.6,4.08,ZB],[PX1+.3,4.08,ZB]],metalM,1);
beam([-4.6,3.64,BZ-.35],[PX1+.3,3.64,BZ-.35],.16,trim);beam([-4.6,3.64,BZ-.35],[-4.6,3.64,ZB],.16,trim);beam([PX1+.3,3.64,BZ-.35],[PX1+.3,3.64,ZB],.16,trim);
soffit(-4.5,PX1+.2,BZ-.25,ZB,3.54);
for(const [x,z] of [[-4.2,BZ+.15],[-1.2,BZ+.15],[1.8,BZ+.15],[4.75,BZ+.15],[-4.2,ZB-.2],[4.75,ZB-.2]])post(x,z,1.15,2.45);
rail([-4.2,BZ+.15],[4.75,BZ+.15],1.15);rail([-4.2,BZ+.15],[-4.2,ZB-.05],1.15);rail([4.75,ZB-.05],[4.75,ZB-.95],1.15);rail([4.75,ZB-2.15],[4.75,BZ+.15],1.15);
stairs(4.87,ZB-1.55,1,0,5,1.15,1.15);

/* carport, on the left side against the house */
const CX0=-8.8,CX1=-4.05,CH=2.7;
for(const [x,z] of [[CX0+.1,2.45],[CX1-.2,2.45],[CX0+.1,-1],[CX0+.1,-4.5]])box(.18,CH,.18,trim,x,0,z);
roofZ((CX0+CX1)/2,(CX1-CX0)/2,-1.05,2.6,CH,1.1,.3,cpRoof,maroon);
face([[CX1,3.15,-4.95],[CX1,3.15,-1.05],[CX0-.3,2.6,-1.05],[CX0-.3,2.6,-4.95]],roofM,1);
beam([CX0-.3,2.56,-4.95],[CX0-.3,2.56,-1.05],.16,trim);beam([CX0-.3,2.56,-4.95],[CX1,3.1,-4.95],.16,trim);
box(.08,1.1,6.1,slats,CX0,0,-1.55);box(CX1-CX0,1.1,.08,slats,(CX0+CX1)/2,0,-4.6);
function lattice(w,h,x,y,z,ry){const t=latTex.clone();t.needsUpdate=true;t.repeat.set(w/.9,h/.9);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,transparent:true,alphaTest:.4,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=true;root.add(m)}
lattice(6.1,1.45,CX0,1.82,-1.55,Math.PI/2);lattice(CX1-CX0,1.45,(CX0+CX1)/2,1.82,-4.6,0);
box(CX1-CX0+.2,.16,.2,trim,(CX0+CX1)/2,CH-.1,2.6);

/* fence: black iron, white lattice at the back left */
const pick=[];
function fence(a,b){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.floor(L/.14);beam([a[0],.15,a[1]],[b[0],.15,b[1]],.05,iron);beam([a[0],1.05,a[1]],[b[0],1.05,b[1]],.05,iron);for(let i=0;i<=n;i++){const f=i/n,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;pick.push([x,.6,z,i%17?.025:.08,i%17?1.2:1.3])}}
fence([-4.0,11.6],[6.6,11.6]);fence([6.6,11.6],[6.6,-12.9]);fence([6.6,-12.9],[-6,-12.9]);fence([-10.3,11.6],[-10.3,-5]);fence([-10.3,11.6],[-8.95,11.6]);
lattice(4.3,1.1,-8.15,.6,-12.9,0);lattice(7.9,1.1,-10.3,.6,-8.95,Math.PI/2);
function inst(list,mat){const im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,list.length);const o=new T.Object3D();list.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.scale.set(p[3],p[4],p[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.castShadow=true;root.add(im)}
inst(pick,iron);inst(bal,trim);

/* plants */
const sway=[];
function cone(x,z,h){const g=new T.Group();g.position.set(x,0,z);root.add(g);add(new T.ConeGeometry(h*.36,h,7),ever,0,h/2,0,g);sway.push({g,k:.4});return g}
function shrub(x,z,r){const g=new T.Group();g.position.set(x,0,z);root.add(g);add(new T.IcosahedronGeometry(r,1),bush,0,r*.8,0,g);sway.push({g,k:.3})}
function tree(x,z,h,r,mat,n,seed=7){const g=new T.Group();g.position.set(x,0,z);root.add(g);add(new T.CylinderGeometry(.14,.22,h,7),bark,0,h/2,0,g);let s=seed;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280};for(let i=0;i<n;i++){const a=rnd()*6.28,d=rnd()*r*.75;add(new T.IcosahedronGeometry(r*.38+rnd()*r*.25,0),mat,Math.cos(a)*d,h+rnd()*r*.9,Math.sin(a)*d,g)}sway.push({g,k:1});return g}
tree(3.8,8.3,2.3,2.1,maple,22);tree(-7.6,-10.2,2.4,2.2,maple,20,31);tree(5.2,-11.6,3,1.8,leafG,14,11);
cone(-3.6,6.1,1.9);shrub(-4.5,6.4,.45);cone(-.4,6.3,1.8);shrub(.9,6.2,.5);cone(2.4,6.3,1.7);
cone(5.15,-2.9,1.9);cone(5.15,-4.4,1.9);shrub(5.2,-6.1,.5);shrub(-4.6,-10.4,.5);

/* inflatables (they deflate when the lights are off, like the real ones) */
const infl=new T.Group();root.add(infl);
const glowW=M({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:0}),glowG=M({color:'#2e8a43',emissive:'#2e8a43',emissiveIntensity:0}),blk=M({color:'#141414'}),org=M({color:'#f08a24',emissive:'#f08a24',emissiveIntensity:0});
const snowman=new T.Group();snowman.position.set(1.4,0,10.2);infl.add(snowman);
add(new T.SphereGeometry(.8,16,12),glowW,0,.75,0,snowman);add(new T.SphereGeometry(.58,16,12),glowW,0,1.9,0,snowman);add(new T.SphereGeometry(.42,16,12),glowW,0,2.75,0,snowman);
add(new T.CylinderGeometry(.3,.3,.45,12),blk,0,3.32,0,snowman);add(new T.CylinderGeometry(.45,.45,.05,14),blk,0,3.1,0,snowman);add(new T.ConeGeometry(.07,.35,8),org,0,2.78,.45,snowman).rotation.x=Math.PI/2;
const itree=new T.Group();itree.position.set(5.5,0,10.4);infl.add(itree);
add(new T.ConeGeometry(.9,2.8,12),glowG,0,1.5,0,itree);
const balls=[];const bc=['#e53935','#ffd54f','#42a5f5','#ffffff'];for(let i=0;i<14;i++){const a=i*2.4,y=.4+i*.16,r=.85*(1-(y-.1)/2.9)+.05;const m=M({color:bc[i%4],emissive:bc[i%4],emissiveIntensity:0});balls.push(m);add(new T.SphereGeometry(.09,8,6),m,Math.cos(a)*r,y,Math.sin(a)*r,itree)}
add(new T.OctahedronGeometry(.22),org,0,3.05,0,itree);
let inflate=0;

/* the two sheepdogs: wander the yard by day, inside at night and in the rain */
const dogGray=M({color:'#8a8f95',flatShading:true}),dogWhite=M({color:'#eeebe4',flatShading:true});
function sheepdog(x,z){const g=new T.Group();g.position.set(x,0,z);root.add(g);const b=new T.Group();g.add(b);
  add(new T.IcosahedronGeometry(.42,1),dogGray,0,.62,-.2,b).scale.set(1,.95,1.2);
  add(new T.IcosahedronGeometry(.4,1),dogWhite,0,.66,.24,b).scale.set(1,1,1.05);
  add(new T.IcosahedronGeometry(.31,1),dogWhite,0,.95,.6,b);
  add(new T.IcosahedronGeometry(.17,1),dogGray,-.2,.98,.5,b);add(new T.IcosahedronGeometry(.17,1),dogGray,.2,.98,.5,b);
  add(new T.SphereGeometry(.055,8,6),blk,0,.88,.9,b);
  const legs=[];for(const [lx,lz] of [[-.2,.32],[.2,.32],[-.2,-.34],[.2,-.34]]){const p=new T.Group();p.position.set(lx,.42,lz);b.add(p);add(new T.CylinderGeometry(.1,.11,.42,7),dogWhite,0,-.21,0,p);legs.push(p)}
  return {g,b,legs,tgt:V(x,0,z),wait:Math.random()*3,sp:.7+Math.random()*.4,ph:Math.random()*6}}
const dogs=[sheepdog(-.4,9.2),sheepdog(4.6,10.8)];
const yardPt=()=>Math.random()<.25?V(5.4+Math.random()*.8,0,-12+Math.random()*17.5):V(-4+Math.random()*9.8,0,6.9+Math.random()*4.1);
const zone=p=>p.z>6.4;const gate=V(5.8,0,6.8);
function dogsUpdate(dt,t,out){for(const d of dogs){d.g.visible=out;if(!out)continue;
  let goal=d.tgt;if(zone(d.g.position)!==zone(d.tgt)&&d.g.position.distanceTo(gate)>.3)goal=gate;
  const dir=goal.clone().sub(d.g.position);dir.y=0;const dist=dir.length();let moving=false;
  if(dist<.15){if(goal===d.tgt){d.wait-=dt;if(d.wait<0){d.tgt=yardPt();d.wait=1+Math.random()*4}}}
  else{moving=true;dir.normalize();d.g.position.addScaledVector(dir,Math.min(dist,d.sp*dt));const a=Math.atan2(dir.x,dir.z);let da=a-d.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));d.g.rotation.y+=da*Math.min(1,dt*5)}
  const k=moving?1:0;d.legs.forEach((l,i)=>l.rotation.x=Math.sin(t*9*d.sp+d.ph+(i%3?Math.PI:0))*.55*k);d.b.position.y=moving?Math.abs(Math.sin(t*9*d.sp+d.ph))*.05:Math.sin(t*2+d.ph)*.01}}

/* Christmas string lights along the porch eaves and the front gable */
const bulbs=[];
function string(a,b,sp=.28){const L=V(...b).sub(V(...a)).length(),n=Math.floor(L/sp);for(let i=0;i<=n;i++){const f=i/n;bulbs.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-.08*Math.sin(f*n%4/4*Math.PI),a[2]+(b[2]-a[2])*f])}}
string([-4.7,3.82,5.92],[5.25,3.82,5.92]);string([5.32,3.82,5.92],[5.32,3.82,-1.88]);
string([-4.45,6.5,3.5],[-.95,10.05,3.5]);string([-.95,10.05,3.5],[2.55,6.5,3.5]);
const bulbM=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
const bulbIM=new T.InstancedMesh(new T.SphereGeometry(.065,8,6),bulbM,bulbs.length);
const pal=['#ff3b30','#34c759','#2f7bff','#ffb000','#ff2d55'].map(c=>new T.Color(c));
{const o=new T.Object3D();bulbs.forEach((p,i)=>{o.position.set(...p);o.updateMatrix();bulbIM.setMatrixAt(i,o.matrix);bulbIM.setColorAt(i,pal[i%5])})}
root.add(bulbIM);
const xmasGlow=new T.PointLight('#ffb070',0,14,2);xmasGlow.position.set(0,3.4,7);root.add(xmasGlow);

/* porch lights */
const porchL=[];for(const [x,y,z] of [[-1.9,3.6,4.4],[3.6,3.6,1]  ,[1.2,3.3,-8.1]]){const l=new T.PointLight('#ffc070',0,9,2);l.position.set(x,y,z);root.add(l);porchL.push(l)}
const lampMs=[lampM];

/* alarm ring + door markers */
const ringPts=[[-4.9,-9.9],[-4.9,6.1],[5.5,6.1],[5.5,-9.9]].map(([x,z])=>V(x,.12,z));
const ringM=new T.LineBasicMaterial({color:'#ff4d4d',transparent:true,opacity:0,toneMapped:false});
const ring=new T.LineLoop(new T.BufferGeometry().setFromPoints(ringPts),ringM);root.add(ring);
const ring2=ring.clone();ring2.position.y=.06;ring2.scale.set(1.02,1,1.02);root.add(ring2);
const doorN={Front:[0,1],'Side porch':[.6,1],Slider:[0,-1],Basement:[-1,0]};
const doorsDef={Front:[-1.94,3.6,3.3],'Side porch':[3.33,3.6,-1.6],Slider:[2.78,4.9,-8.2],Basement:[-5.2,2,-3.98]};
const markers={};
function label(name,state,lock){const c=document.createElement('canvas');c.width=360;c.height=96;const g=c.getContext('2d');const open=state==='open',unl=lock==='unlocked';g.fillStyle='rgba(8,12,11,.82)';g.beginPath();g.roundRect(4,8,352,80,40);g.fill();g.fillStyle=open?'#ff6b5e':'#5dd39e';g.beginPath();g.arc(48,48,16,0,7);g.fill();g.fillStyle='#f2f5f3';g.font='600 34px Figtree, sans-serif';g.fillText(name,78,47);g.fillStyle=open?'#ffb3ab':unl?'#ffd27a':'#a9d9c2';g.font='500 24px Figtree, sans-serif';g.fillText((open?'Open':'Closed')+(lock==='locked'?' · Locked':unl?' · Unlocked':''),78,74);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
/* front door smart lock: a padlock on the door (shown when the door labels are off), green locked / amber unlocked */
function padlock(lock){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),unl=lock==='unlocked',col=unl?'#ffb13d':'#5dd39e';g.fillStyle='rgba(8,12,11,.82)';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle=col;g.lineWidth=10;g.lineCap='round';g.beginPath();if(unl){g.arc(64,48,20,Math.PI,0);g.lineTo(84,40)}else{g.arc(64,52,20,Math.PI,0);g.lineTo(84,64);g.moveTo(44,52);g.lineTo(44,64)}g.stroke();g.fillStyle=col;g.beginPath();g.roundRect(36,60,56,42,8);g.fill();g.fillStyle='rgba(8,12,11,.85)';g.beginPath();g.arc(64,78,6,0,7);g.fill();g.fillRect(61,80,6,12);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const lockSp=new T.Sprite(new T.SpriteMaterial({map:padlock('locked'),depthTest:false,transparent:true}));lockSp.scale.set(.85,.85,1);lockSp.position.set(-1.94,2.9,3.5);lockSp.renderOrder=6;lockSp.visible=false;root.add(lockSp);
for(const k in doorsDef){const s=new T.Sprite(new T.SpriteMaterial({map:label(k,'closed'),depthTest:false,transparent:true}));s.scale.set(3.3,.88,1);s.position.set(...doorsDef[k]);s.renderOrder=5;root.add(s);markers[k]=s}

/* ---------- sky ---------- */
const skyU={top:{value:new T.Color()},bot:{value:new T.Color()},sunDir:{value:V(0,1,0)},sunCol:{value:new T.Color()},glow:{value:1}};
const sky=new T.Mesh(new T.SphereGeometry(300,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,bot,sunCol,sunDir;uniform float glow;varying vec3 p;void main(){float h=max(p.y,0.);vec3 c=mix(bot,top,pow(h,.55));if(p.y<0.)c=bot*mix(1.,.55,min(-p.y*4.,1.));float d=max(dot(p,normalize(sunDir)),0.);c+=sunCol*(pow(d,700.)*3.+pow(d,24.)*.35+pow(d,4.)*.12)*glow;gl_FragColor=vec4(c,1.);}'}));
scene.add(sky);
const starG=new T.BufferGeometry();{const a=[];for(let i=0;i<900;i++){const u=Math.random()*6.28,v=Math.acos(Math.random()*.95);a.push(Math.sin(v)*Math.cos(u)*280,Math.cos(v)*280,Math.sin(v)*Math.sin(u)*280)}starG.setAttribute('position',new T.Float32BufferAttribute(a,3))}
const starM=new T.PointsMaterial({size:1.6,map:dot,transparent:true,depthWrite:false,fog:false,sizeAttenuation:false,opacity:0});
scene.add(new T.Points(starG,starM));
const moon=new T.Mesh(new T.SphereGeometry(5,24,16),new T.MeshBasicMaterial({color:'#f3efe2',fog:false,transparent:true}));scene.add(moon);

/* lights */
const hemi=new T.HemisphereLight('#bcd8f0','#4a5a3a',1);scene.add(hemi);
const sun=new T.DirectionalLight('#fff4e0',3);sun.castShadow=true;
sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:120});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene.add(sun);scene.add(sun.target);sun.target.position.set(0,0,1);
const moonL=new T.DirectionalLight('#9fb4ff',0);scene.add(moonL);
const flash=new T.HemisphereLight('#dfe8ff','#334',0);scene.add(flash);

/* clouds */
const cloudM=M({color:'#ffffff',flatShading:true,roughness:1,transparent:true,opacity:.95});
const clouds=[];for(let i=0;i<16;i++){const g=new T.Group();const n=4+(i%3);for(let j=0;j<n;j++){const m=new T.Mesh(new T.IcosahedronGeometry(2+Math.random()*1.8,1),cloudM);m.position.set(j*2.4-n*1.2,Math.random()*1.2,Math.random()*2-1);m.scale.y=.6;g.add(m)}g.position.set(Math.random()*120-60,24+Math.random()*10,Math.random()*90-55);g.userData.k=i;scene.add(g);clouds.push(g)}

/* rain and snow */
const RN=1600,rainP=new Float32Array(RN*6);for(let i=0;i<RN;i++){const x=Math.random()*40-20,y=Math.random()*28,z=Math.random()*40-18;rainP.set([x,y,z,x,y-.5,z],i*6)}
const rainG=new T.BufferGeometry();rainG.setAttribute('position',new T.BufferAttribute(rainP,3));
const rainM=new T.LineBasicMaterial({color:'#b9cfe3',transparent:true,opacity:0});const rain=new T.LineSegments(rainG,rainM);rain.frustumCulled=false;scene.add(rain);
const SN=1800,snowP=new Float32Array(SN*3);for(let i=0;i<SN;i++)snowP.set([Math.random()*44-22,Math.random()*28,Math.random()*44-20],i*3);
const snowG=new T.BufferGeometry();snowG.setAttribute('position',new T.BufferAttribute(snowP,3));
const snowPM=new T.PointsMaterial({size:.18,map:dot,transparent:true,depthWrite:false,opacity:0,color:'#ffffff'});const snowPts=new T.Points(snowG,snowPM);snowPts.frustumCulled=false;scene.add(snowPts);
scene.fog=new T.FogExp2('#bcd8f0',.004);

/* ---------- sun math (Pittston, PA) ---------- */
function sunPos(date){const rad=Math.PI/180,d=date.getTime()/864e5-10957.5,g=(357.529+.98560028*d)*rad,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=(23.439-3.6e-7*d)*rad,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),gmst=((18.697374558+24.06570982441908*d)%24+24)%24,H=(gmst*15+LON)*rad-ra,la=LAT*rad;
 const alt=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(H));return {alt:alt/rad,az}}
const dirOf=(az,altDeg)=>{const a=altDeg*Math.PI/180;return V(Math.sin(az)*Math.cos(a),Math.sin(a),-Math.cos(az)*Math.cos(a))}; // front of house faces south (+z)
const dayCache={};
function sunTimes(base){const k=base.toDateString();if(dayCache[k])return dayCache[k];let rise=null,set=null,prev=null;for(let m=0;m<=1440;m+=2){const a=sunPos(atMin(base,m)).alt;if(prev!==null){if(prev<-.83&&a>=-.83)rise=m;if(prev>=-.83&&a<-.83)set=m}prev=a}return dayCache[k]={rise,set}}
function atMin(base,m){const d=new Date(base);d.setHours(0,0,0,0);d.setMinutes(m);return d}
const fmt=m=>{m=((Math.round(m)%1440)+1440)%1440;const h=Math.floor(m/60),mm=String(m%60).padStart(2,'0');return (h%12||12)+':'+mm+(h<12?' AM':' PM')};
const nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()+n.getSeconds()/60};

/* ---------- state ---------- */
const S={cams:{},live:true,min:nowMin(),weather:'clear',wind:8,xmas:null,armed:false,markers:!!opt.markers,play:false,spin:!matchMedia('(prefers-reduced-motion: reduce)').matches,doors:{Front:'closed','Side porch':'closed',Slider:'closed',Basement:'closed'},lock:''};
const WX={clear:{ov:0,cl:3,name:'Clear'},partly:{ov:.25,cl:8,name:'Partly cloudy'},cloudy:{ov:.75,cl:16,name:'Cloudy'},rain:{ov:.85,cl:16,name:'Rain'},storm:{ov:1,cl:16,name:'Thunderstorm'},snow:{ov:.8,cl:16,name:'Snow'},fog:{ov:.9,cl:6,name:'Fog'}};
const winds=[[6,'Calm'],[16,'Breezy'],[30,'Windy']];
let snowAmt=0,ovS=0;

/* ---------- camera control ---------- */
const tgt=V(.3,3.2,0);let th=.42,ph=1.08,rad=40,idle=0;const ptrs=new Map();let pinch=0;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.clientX,e.clientY]);idle=0});
canvas.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;const p=ptrs.get(e.pointerId);if(ptrs.size===1){th-=(e.clientX-p[0])*.006;ph=Math.min(1.42,Math.max(.35,ph-(e.clientY-p[1])*.005))}ptrs.set(e.pointerId,[e.clientX,e.clientY]);if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)rad=Math.min(80,Math.max(16,rad*pinch/d));pinch=d}idle=0});
const up=e=>{ptrs.delete(e.pointerId);pinch=0};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('wheel',e=>{e.preventDefault();rad=Math.min(80,Math.max(16,rad*(1+e.deltaY*.001)));idle=0},{passive:false});

function resize(){const el=canvas.parentElement,w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();baseRad=w/h<.8?46:w/h<1.2?40:34;if(!zoom)rad=baseRad}
let baseRad=40,zoom=null;new ResizeObserver(resize).observe(canvas.parentElement);
function lightsAuto(){const st=sunTimes(new Date());return S.min>=(st.set||1020)&&S.wind<25}
function xmasOn(){return S.xmas===null?lightsAuto():S.xmas}
function ui(){}
/* camera markers */
const camsDef={'Porch Cam':[-1.2,2.55,3.12],'Front Cam':[-4.25,3.7,5.5],'Side Cam':[-4.12,6.3,2.4],'Back Cam':[3.4,6.3,-6.87],'Alley Cam':[4.66,6.3,-6.2]};
const camMk={},camHot=M({color:'#ff9d3d',emissive:'#ff5a3d',emissiveIntensity:0});
for(const k in camsDef){const g=new T.Group();g.position.set(...camsDef[k]);root.add(g);const m=M({color:'#f2f2f0',emissive:'#ff5a3d',emissiveIntensity:0});box(.32,.22,.32,m,0,-.11,0,g);const lens=add(new T.SphereGeometry(.07,10,8),M({color:'#14181c'}),0,0,.17,g);const halo=new T.Mesh(new T.RingGeometry(.35,.5,24),new T.MeshBasicMaterial({color:'#ff5a3d',transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,toneMapped:false}));halo.position.y=0;g.add(halo);camMk[k]={g,m,halo}}
let tapDown=null;
canvas.addEventListener('pointerdown',e=>{tapDown=[e.clientX,e.clientY,performance.now(),ptrs.size]});
canvas.addEventListener('pointerup',e=>{if(tapDown&&tapDown[3]<=1&&Math.hypot(e.clientX-tapDown[0],e.clientY-tapDown[1])<9&&performance.now()-tapDown[2]<400&&opt.onTap)opt.onTap();tapDown=null});
const api={
 set(o){if(o.weather&&WX[o.weather])S.weather=o.weather;if(o.wind!=null)S.wind=o.wind;if(o.lights!==undefined)S.xmas=o.lights;if(o.armed!=null)S.armed=!!o.armed;if(o.cams)S.cams=o.cams;if(o.markers!=null)S.markers=o.markers;
  if(o.lock!==undefined&&o.lock!==S.lock){S.lock=o.lock||'';markers.Front.material.map=label('Front',S.doors.Front,S.lock);if(S.lock)lockSp.material.map=padlock(S.lock)}
  if(o.doors)for(const k in o.doors)if(markers[k]&&S.doors[k]!==o.doors[k]){S.doors[k]=o.doors[k];markers[k].material.map=label(k,o.doors[k],k==='Front'?S.lock:'')}},
 zoomIn(cb){zoom={t:0,from:rad,to:baseRad*.42,cb}},
 reset(){zoom=null;rad=baseRad},
 pause(p){paused=p;if(!p){last=performance.now();requestAnimationFrame(frame)}},
 focus(k){const p=camsDef[k];if(!p)return;th=Math.atan2(p[0],p[2]);idle=-6},
 info:{}};
let paused=false;
/* ---------- frame ---------- */
const C=(h)=>new T.Color(h),mix=(a,b,t)=>a.clone().lerp(b,Math.min(1,Math.max(0,t)));
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const K={nT:C('#03071a'),nB:C('#0c1631'),dT:C('#3f86d8'),dB:C('#c4dcf2'),tT:C('#33467e'),tB:C('#f2925e'),oT:C('#7d8894'),oB:C('#c3c9cf'),onT:C('#07090d'),onB:C('#141820'),white:C('#ffffff'),grass:C('#ffffff')};
let last=performance.now(),tw=0,lt=0,flashT=-1,nextBolt=3,uiT=0;
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
 if(S.live){S.min=nowMin()}else if(S.play){S.min=(S.min+dt*36)%1440}
 uiT+=dt;if(uiT>.5){uiT=0;ui()}
 const date=atMin(new Date(),S.min);const sp=sunPos(date),e=sp.alt;
 const W=WX[S.weather];ovS+=(W.ov-ovS)*Math.min(1,dt*1.5);const ov=ovS;
 const day=ss(-6,10,e),twi=Math.max(0,1-Math.abs(e-1)/9)*(1-ov*.8);
 let top=mix(K.nT,K.dT,day),bot=mix(K.nB,K.dB,day);bot=mix(bot,K.tB,twi*.85);top=mix(top,K.tT,twi*.45);
 top=mix(top,mix(K.onT,K.oT,day),ov);bot=mix(bot,mix(K.onB,K.oB,day),ov);
 if(S.weather==='storm'){top.multiplyScalar(.7);bot.multiplyScalar(.75)}
 const sd=dirOf(sp.az,e);skyU.top.value.copy(top);skyU.bot.value.copy(bot);skyU.sunDir.value.copy(sd);
 const sc=mix(C('#ff9a55'),C('#fff1d6'),ss(0,25,e));skyU.sunCol.value.copy(sc);skyU.glow.value=ss(-4,2,e)*(1-ov*.9);
 sun.position.copy(sun.target.position).addScaledVector(sd,60);sun.color.copy(sc);sun.intensity=3.4*ss(-1,10,e)*(1-ov*.82);sun.castShadow=sun.intensity>.15;
 const md=dirOf(sp.az+Math.PI,Math.max(18,-e*.7));moon.position.copy(md).multiplyScalar(240);moon.material.opacity=(1-day)*(1-ov*.85);moonL.position.copy(md).multiplyScalar(60);moonL.intensity=.5*(1-day)*(1-ov*.7);
 hemi.color.copy(mix(C('#5a6c99'),top.clone().lerp(K.white,.35),day));hemi.groundColor.copy(mix(C('#141a14'),C('#4d5b3c'),day));hemi.intensity=.35+.85*day-.15*ov*day;
 starM.opacity=(1-ss(-12,-2,e))*(1-ov);
 scene.fog.color.copy(bot);const fd={fog:.028,rain:.009,storm:.012,snow:.009}[S.weather]||.004;scene.fog.density+=(fd-scene.fog.density)*Math.min(1,dt);
 R.toneMappingExposure=.85+.25*day;
 const night=1-ss(-4,6,e);
 for(const m of glassLit)m.emissiveIntensity=night*1.8+ov*day*.2;
 for(const m of lampMs)m.emissiveIntensity=night*3;porchL.forEach(l=>l.intensity=night*6);
 // Christmas lights + inflatables
 const xm=xmasOn();inflate+=((xm?1:0)-inflate)*Math.min(1,dt*.8);
 infl.children.forEach((g,i)=>{const f=ss(0,1,inflate);g.scale.set(1+(1-f)*.35,.08+.92*f,1+(1-f)*.35);g.rotation.z=Math.sin(t*(1.2+i*.3))*.01*(1+S.wind/6)*f});
 const ge=xm?(.25+night*1.6):0;glowW.emissiveIntensity=ge*.8;glowG.emissiveIntensity=ge*.6;org.emissiveIntensity=ge;balls.forEach(m=>m.emissiveIntensity=ge*1.5);
 tw+=dt;if(tw>.18){tw=0;lt++;const c=new T.Color();for(let i=0;i<bulbs.length;i++){const on=xm?(.55+.45*Math.sin(i*1.7+lt*.9)):0;c.copy(pal[(i+(xm?Math.floor(lt/12):0))%5]).multiplyScalar(xm?(.4+on*(.6+night*1.8)):.12);bulbIM.setColorAt(i,c)}bulbIM.instanceColor.needsUpdate=true}
 xmasGlow.intensity=xm?night*10:0;
 const hr=S.min/60;dogsUpdate(dt,t,hr>=7&&hr<21&&S.weather!=='rain'&&S.weather!=='storm');
 // wind sway
 const wk=Math.min(1.2,S.wind/25);sway.forEach((s,i)=>{s.g.rotation.z=Math.sin(t*1.6+i)*.012*s.k*(.3+wk*3);s.g.rotation.x=Math.cos(t*1.3+i*.7)*.008*s.k*(.3+wk*3)});
 // clouds
 cloudM.color.copy(mix(C('#3a4250'),mix(C('#ffffff'),C('#8d949c'),ov),day));if(S.weather==='storm')cloudM.color.multiplyScalar(.6);
 clouds.forEach((g,i)=>{g.position.x+=dt*(.6+S.wind*.12);if(g.position.x>70)g.position.x=-70;const vis=i<W.cl?1:0;g.scale.setScalar(g.scale.x+((vis?1.4+(i%3)*.3:.001)-g.scale.x)*Math.min(1,dt))});
 // rain / storm
 const raining=S.weather==='rain'||S.weather==='storm';rainM.opacity+=((raining?.55:0)-rainM.opacity)*Math.min(1,dt*2);
 if(rainM.opacity>.01){const sl=S.wind*.012,sp2=dt*(S.weather==='storm'?30:24);for(let i=0;i<RN;i++){const j=i*6;let y=rainP[j+1]-sp2;let x=rainP[j]+sl*sp2;if(y<0){y=26+Math.random()*2;x=Math.random()*40-20}rainP[j]=x;rainP[j+1]=y;rainP[j+3]=x-sl*.5;rainP[j+4]=y-.55}rainG.attributes.position.needsUpdate=true}
 if(S.weather==='storm'){nextBolt-=dt;if(nextBolt<0){flashT=0;nextBolt=4+Math.random()*7}}
 if(flashT>=0){flashT+=dt;flash.intensity=(flashT<.08||(flashT>.18&&flashT<.26))?4:0;if(flashT>.4){flashT=-1;flash.intensity=0}}
 // snow
 const snowing=S.weather==='snow';snowPM.opacity+=((snowing?.95:0)-snowPM.opacity)*Math.min(1,dt*2);
 if(snowPM.opacity>.01){for(let i=0;i<SN;i++){const j=i*3;snowP[j+1]-=dt*(1.1+(i%5)*.15);snowP[j]+=dt*(Math.sin(t+i)*.3+S.wind*.04);if(snowP[j+1]<0){snowP[j+1]=27;snowP[j]=Math.random()*44-22}}snowG.attributes.position.needsUpdate=true}
 snowAmt+=((snowing?1:0)-snowAmt)*Math.min(1,dt*(snowing?.12:.05));snowM.opacity=snowAmt*.92;
 // alarm + markers
 const pul=.55+.45*Math.sin(t*3.2);ringM.opacity=S.armed?pul:0;ring.visible=ring2.visible=S.armed;
 for(const k in markers){const n=doorN[k];markers[k].visible=S.markers&&(n[0]*Math.sin(th)+n[1]*Math.cos(th))>-.15}
 lockSp.visible=!S.markers&&!!S.lock&&Math.cos(th)>-.15;
 // camera
 idle+=dt;if(S.spin&&idle>5)th+=dt*.05;
 cam.position.set(tgt.x+rad*Math.sin(ph)*Math.sin(th),tgt.y+rad*Math.cos(ph),tgt.z+rad*Math.sin(ph)*Math.cos(th));cam.lookAt(tgt);
 // HUD text
 const st=sunTimes(date);api.info={time:fmt(S.min),weather:W.name,sun:e>-.83?'Sunset '+fmt(st.set):'Sunrise '+fmt(st.rise),night:e<-.83};
 for(const k in camMk){const c=camMk[k],a=S.cams[k];const hot=a!=null&&a<600;const pp=.5+.5*Math.sin(t*4);c.m.emissiveIntensity=hot?1.2*pp:0;c.halo.material.opacity=hot?.7*pp:0;c.halo.quaternion.copy(cam.quaternion)}
 if(zoom){zoom.t+=dt/.7;const k=Math.min(1,zoom.t),q=k*k*(3-2*k);rad=zoom.from+(zoom.to-zoom.from)*q;if(k>=1&&zoom.cb){const f=zoom.cb;zoom.cb=null;f()}}
 R.render(scene,cam);if(!paused)requestAnimationFrame(frame)}
resize();requestAnimationFrame(frame);
return api;

};
