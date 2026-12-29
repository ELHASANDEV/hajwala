(()=>{
'use strict';
const $=id=>document.getElementById(id);
if(!window.THREE||!THREE.GLTFLoader){$('go').textContent='ما تحمّلت مكتبة الرسوميات، تأكد من النت وحدّث الصفحة';return;}
window.createImageBitmap=undefined; // textures load through <img>, which the page sandbox allows
const T=THREE, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const store={get(k,d){try{return localStorage.getItem(k)??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

const CARS=[
 {n:'الذهبية الرياضية',top:80,acc:30,grip:6.2},
 {n:'السيدان البيضا',top:68,acc:24,grip:5.6},
 {n:'كامري التسعينات',top:58,acc:21,grip:4.6},
 {n:'الجيب الأسود',top:62,acc:23,grip:5.4},
 {n:'وحش الصحرا',top:56,acc:22,grip:5.8},
 {n:'المونستر الأزرق',top:54,acc:26,grip:5.0},
 {n:'الشاص',top:66,acc:25,grip:5.0,half:1.7}];
const MAPS=[
 {id:'dubai',n:'دبي',top:0x2f7fd6,sky:0xbfe2f5,ground:0xcbbd9c,sunC:0xfff1d6,sunDir:[.5,.62,.35],fog:[320,1200],sun:1.1},
 {id:'desert',n:'الصحرا',top:0x5a7fb8,sky:0xf4b779,ground:0xc4894c,sunC:0xffbd70,sunDir:[-.6,.33,.5],fog:[240,900],sun:1.25},
 {id:'riyadh',n:'الرياض',top:0x17163f,sky:0xc9668a,ground:0x6e5240,sunC:0xffa46b,sunDir:[-.55,.22,-.6],fog:[280,1100],sun:.85,night:true}];
const HALF=420;

const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
renderer.outputEncoding=T.sRGBEncoding;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
let res=1.6;
const camera=new T.PerspectiveCamera(62,1,.5,2200);
function resize(){const app=$('app');app.classList.toggle('rot',innerHeight>innerWidth);const w=app.clientWidth,h=app.clientHeight;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,res));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* ---------- textures & helpers ---------- */
function canvasTex(w,h,draw,rx,ry){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;if(rx){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);}t.anisotropy=4;return t;}
let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const lam=(c,o)=>new T.MeshLambertMaterial(Object.assign({color:c},o));
/* ---------- worlds ---------- */
/* ridged multifractal noise */
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};
function noise(x,z){const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
 const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function ridged(x,z){let s=0,a=.5,f=1,w=1;for(let o=0;o<4;o++){let n=1-Math.abs(noise(x*f,z*f)*2-1);n*=n*w;w=clamp(n*2,0,1);s+=n*a;f*=2.1;a*=.5;}return s;}
function duneH(x,z){const k=clamp((Math.hypot(x,z)-55)/90,0,1);if(!k)return 0;
 return k*(ridged(x*.011+7,z*.014+3)*17+noise(x*.045,z*.045)*1.6-2);}
function makeSky(c){return new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
 uniforms:{top:{value:new T.Color(c.top)},hor:{value:new T.Color(c.sky)},low:{value:new T.Color(c.ground)},sunC:{value:new T.Color(c.sunC)},dir:{value:new T.Vector3(...c.sunDir).normalize()},night:{value:c.night?1:0}},
 vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`uniform vec3 top,hor,low,sunC,dir;uniform float night;varying vec3 d;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec3 v=normalize(d);vec3 c=mix(hor,top,pow(max(v.y,0.),.55));
 vec2 q=v.xz/(v.y+.18)*2.2;float cl=smoothstep(.55,.85,n(q)*.65+n(q*2.7)*.35)*smoothstep(0.,.2,v.y);c=mix(c,mix(vec3(1),sunC,.45),cl*(night>.5?.22:.6));
 float s=max(dot(v,dir),0.);c+=sunC*(pow(s,900.)*4.+pow(s,24.)*.35);
 c+=night*step(.997,h(floor(v.xz/(v.y+.3)*260.)))*smoothstep(.2,.6,v.y)*.7;
 c=mix(c,low,smoothstep(0.,-.12,v.y));gl_FragColor=linearToOutputTexel(vec4(pow(max(c,0.),vec3(2.2)),1.));}`});}
const lin=c=>new T.Color(c).convertSRGBToLinear();
const std=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:lin(c),roughness:.85,metalness:0},o));
/* facade with worn edges, streaks and chipped corners */
function facade(base,win,lit){return canvasTex(256,512,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);
 for(let y=14;y<h-6;y+=26){for(let x=10;x<w-10;x+=24){g.fillStyle=Math.random()<lit?'#ffd98a':win;g.fillRect(x,y,19,18);g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x,y,19,3);}g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,y+20,w,3);}
 for(let i=0;i<60;i++){g.fillStyle='rgba(60,40,25,'+Math.random()*.14+')';g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,20+Math.random()*90);}
 for(let i=0;i<500;i++){const s=1+Math.random()*4,x=Math.random()<.5?Math.random()*7:w-Math.random()*7;g.fillStyle=Math.random()<.5?'rgba(255,245,225,.5)':'rgba(40,30,20,.45)';g.fillRect(x,Math.random()*h,s,s);}
 g.fillStyle='rgba(50,35,20,.35)';g.fillRect(0,h-14,w,14);});}
function mesh(geo,mat,x,y,z,p){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m;}
const box=(w,h,d,mat,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,p);
const cyl=(a,b,h,s,mat,x,y,z,p)=>mesh(new T.CylinderGeometry(a,b,h,s),mat,x,y,z,p);
/* merge static meshes by material and city chunk so draw calls stay low */
function bake(group,scene){group.updateMatrixWorld(true);const bins=new Map();
 group.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);
  const p=g.attributes.position.array,n=g.attributes.normal.array,u=g.attributes.uv.array,mats=Array.isArray(m.material)?m.material:[m.material];
  const groups=Array.isArray(m.material)?g.groups:[{start:0,count:p.length/3,materialIndex:0}];
  const e=m.matrixWorld.elements,chunk=Math.floor(e[12]/240)+','+Math.floor(e[14]/240);
  for(const gr of groups){const mt=mats[gr.materialIndex],key=mt.uuid+chunk+(m.userData.flat?'f':'');let b=bins.get(key);
   if(!b)bins.set(key,b={mt,p:[],n:[],u:[],flat:m.userData.flat});
   for(let i=gr.start;i<gr.start+gr.count;i++){b.p.push(p[i*3],p[i*3+1],p[i*3+2]);b.n.push(n[i*3],n[i*3+1],n[i*3+2]);b.u.push(u[i*2],u[i*2+1]);}}});
 for(const b of bins.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));
  const m=new T.Mesh(g,b.mt);m.castShadow=!b.flat&&!b.mt.transparent;m.receiveShadow=true;scene.add(m);}}
let world=null;
function palm(p,x,z,y,M){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=rnd()*6;p.add(g);
 for(let i=0;i<5;i++)cyl(.34-i*.02,.46-i*.02,2.1,8,M.trunk,Math.sin(i*.35)*.35,1+i*2,0,g);
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2,m=mesh(new T.ConeGeometry(.9,6,5),M.leaf,Math.cos(a)*2.4+.3,9.9,Math.sin(a)*2.4,g);
  m.scale.z=.14;m.rotation.order='YXZ';m.rotation.y=-a+Math.PI/2;m.rotation.x=Math.PI/2+.34;}}
function signTex(t){return canvasTex(512,128,g=>{g.fillStyle='#0b5d3b';g.fillRect(0,0,512,128);g.strokeStyle='#fff';g.lineWidth=6;g.strokeRect(8,8,496,112);
 g.fillStyle='#fff';g.font='bold 52px Tajawal,sans-serif';g.textAlign='center';g.textBaseline='middle';g.direction='rtl';g.fillText(t,256,66);});}
const decalTex={
 oil:()=>canvasTex(128,128,g=>{for(let i=0;i<14;i++){g.fillStyle='rgba(8,8,12,.28)';g.beginPath();g.ellipse(64+(Math.random()-.5)*50,64+(Math.random()-.5)*50,8+Math.random()*26,6+Math.random()*20,Math.random()*3,0,7);g.fill();}}),
 crack:()=>canvasTex(128,128,g=>{g.strokeStyle='rgba(5,5,8,.8)';g.lineWidth=1.5;for(let k=0;k<5;k++){let x=64,y=64;g.beginPath();g.moveTo(x,y);for(let i=0;i<9;i++){x+=(Math.random()-.5)*26;y+=(Math.random()-.5)*26;g.lineTo(x,y);}g.stroke();}}),
 donut:()=>canvasTex(256,256,g=>{g.strokeStyle='rgba(5,5,5,.55)';for(let i=0;i<7;i++){g.lineWidth=4+Math.random()*4;g.beginPath();const a=Math.random()*6;g.arc(128+(Math.random()-.5)*60,128+(Math.random()-.5)*60,40+Math.random()*45,a,a+3+Math.random()*3);g.stroke();}}),
 arrow:()=>canvasTex(64,128,g=>{g.fillStyle='rgba(245,242,230,.9)';g.beginPath();g.moveTo(32,6);g.lineTo(56,46);g.lineTo(40,46);g.lineTo(40,120);g.lineTo(24,120);g.lineTo(24,46);g.lineTo(8,46);g.fill();for(let i=0;i<300;i++)g.clearRect(Math.random()*64,Math.random()*128,2,2);}),
 hole:()=>canvasTex(64,64,g=>{g.fillStyle='#2a2a2e';g.beginPath();g.arc(32,32,30,0,7);g.fill();g.strokeStyle='#777';g.lineWidth=3;g.stroke();for(let i=14;i<52;i+=7){g.beginPath();g.moveTo(12,i);g.lineTo(52,i);g.stroke();}})};
function beamMat(color,op){return new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,
 uniforms:{c:{value:new T.Color(color)},o:{value:op}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform vec3 c;uniform float o;varying vec2 v;void main(){gl_FragColor=vec4(c,o*v.y*v.y);}'});}
function makeWorld(cfg){
 seed=7+cfg.id.length*131;
 const scene=new T.Scene();scene.fog=new T.Fog(cfg.sky,cfg.fog[0],cfg.fog[1]);
 /* HDR sky used as background and as image-based lighting */
 const skyM=makeSky(cfg),skyS=new T.Scene();skyS.add(new T.Mesh(new T.SphereGeometry(50,32,16),skyM));
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(skyS,.02).texture;pm.dispose();
 const sky=new T.Mesh(new T.SphereGeometry(1600,32,16),skyM);sky.frustumCulled=false;sky.onBeforeRender=(r,s,cam)=>{sky.position.copy(cam.position);sky.updateMatrixWorld();};scene.add(sky);
 scene.add(new T.HemisphereLight(cfg.night?0x8f86d8:0xdcefff,0x8a6a48,cfg.night?.3:.28));
 const sun=new T.DirectionalLight(cfg.sunC,cfg.sun);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:420});sun.shadow.bias=-.0006;sun.shadow.normalBias=.6;
 scene.add(sun,sun.target);
 const W={cfg,scene,sun,dir:new T.Vector3(...cfg.sunDir).normalize(),solids:[],circles:[],stations:[],roads:[],h:()=>0};
 const city=new T.Group();
 const solid=(x,z,w,d)=>W.solids.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
 const flat=(w,d,m,x,y,z,ry)=>{const geo=new T.PlaneGeometry(w,d);geo.rotateX(-Math.PI/2);if(ry)geo.rotateY(ry);const q=mesh(geo,m,x,y,z,city);q.userData.flat=1;return q;};
 const decal=(tex,w,d,x,y,z,ry)=>{const m=W.dm[tex]||(W.dm[tex]=new T.MeshStandardMaterial({map:decalTex[tex](),transparent:true,depthWrite:false,roughness:tex==='oil'?.15:.8,polygonOffset:true,polygonOffsetFactor:-4}));return flat(w,d,m,x,y,z,ry);};W.dm={};
 const M={trunk:std(0x8a5a32),leaf:std(0x2f7f3e,{side:T.DoubleSide,roughness:.7})};
 const station=(x,z)=>{W.stations.push({x,z});const y=W.h(x,z);
  const pad=mesh(new T.CircleGeometry(9,48),new T.MeshBasicMaterial({color:0x22c55e,transparent:true,opacity:.55,depthWrite:false}),x,y+.3,z,scene);pad.rotation.x=-Math.PI/2;
  mesh(new T.CylinderGeometry(8,9,14,32,1,true),beamMat(0x35ff8a,.35),x,y+7,z,scene).rotation.x=Math.PI;
  const sign=new T.Sprite(new T.SpriteMaterial({map:canvasTex(128,128,g=>{g.fillStyle='#16a34a';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=9;g.lineJoin='round';
   g.strokeRect(36,32,38,66);g.strokeRect(45,42,20,18);g.beginPath();g.moveTo(74,58);g.lineTo(90,66);g.lineTo(90,86);g.lineTo(98,82);g.lineTo(98,48);g.lineTo(84,34);g.stroke();})}));
  sign.position.set(x,y+11,z);sign.scale.set(6,6,1);scene.add(sign);};

 if(cfg.id==='desert'){
  W.h=duneH;
  /* high-poly displaced terrain */
  const geo=new T.PlaneGeometry(HALF*2.6,HALF*2.6,210,210);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,duneH(pos.getX(i),pos.getZ(i)));geo.computeVertexNormals();
  const ripple=canvasTex(256,256,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=128+90*Math.sin((y+10*Math.sin(x*Math.PI*4/w))*Math.PI*24/h)+Math.random()*30;const i=(y*w+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}g.putImageData(im,0,0);},60,60);
  ripple.encoding=T.LinearEncoding;
  const sand=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#d99a55';g.fillRect(0,0,w,h);for(let i=0;i<4000;i++){g.fillStyle=Math.random()<.5?'#c98a47':'#eab372';g.fillRect(Math.random()*w,Math.random()*h,2,2);}},60,60);
  const ter=new T.Mesh(geo,std(0xffffff,{map:sand,bumpMap:ripple,bumpScale:.35,roughness:.95,envMapIntensity:.5}));ter.receiveShadow=true;scene.add(ter);
  const hair=std(0xa8743f),tent=std(0x7b2f24),rock=std(0x9a6a45,{flatShading:true});
  const rockGeo=()=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.65+ridged(x*1.7+y,z*1.7-y)*.8;p.setXYZ(i,x*k,y*k*.75,z*k);}g.computeVertexNormals();return g;};
  const R=rockGeo();
  for(let i=0;i<190;i++){const x=(rnd()-.5)*HALF*1.9,z=(rnd()-.5)*HALF*1.9;if(Math.hypot(x,z)<60)continue;const y=duneH(x,z),r=rnd();
   if(r<.5){const s=1+rnd()*3,m=mesh(R,rock,x,y+s*.25,z,city);m.scale.setScalar(s);m.rotation.y=rnd()*6;W.circles.push({x,z,r:s*.8});}
   else if(r<.66){palm(city,x,z,y,M);W.circles.push({x,z,r:.8});}
   else if(r<.78){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=rnd()*6;city.add(g);
     box(3,1.4,1.2,hair,0,2.3,0,g);mesh(new T.SphereGeometry(.8,10,8),hair,0,3.1,0,g);box(.4,1.8,.4,hair,1.6,3.2,0,g);box(1,.5,.5,hair,2,4.2,0,g);
     for(const a of[-1.1,1.1])for(const b of[-.4,.4])box(.3,1.8,.3,hair,a,.9,b,g);W.circles.push({x,z,r:1.6});}
   else if(r<.86){const m=mesh(new T.ConeGeometry(6,4,4),tent,x,y+2,z,city);m.rotation.y=rnd();W.circles.push({x,z,r:4});}}
  const mount=std(0xa9683c,{flatShading:true});
  for(let i=0;i<22;i++){const a=i/22*Math.PI*2,g=new T.ConeGeometry(110,70+rnd()*60,48,14),p=g.attributes.position;
   for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),f=.7+ridged(x*.05+i,z*.05+y*.04)*.7;p.setXYZ(k,x*f,y,z*f);}g.computeVertexNormals();
   mesh(g,mount,Math.cos(a)*590,25,Math.sin(a)*590,city);}
  decal('donut',40,40,0,.12,0);decal('donut',30,30,18,.14,-14,2);
  station(30,30);station(-230,180);station(210,-240);
 }else{
  const dubai=cfg.id==='dubai';
  const paving=canvasTex(256,256,(g,w,h)=>{g.fillStyle=dubai?'#cbbd9c':'#b79a74';g.fillRect(0,0,w,h);for(let i=0;i<5000;i++){g.fillStyle='rgba('+(Math.random()<.5?'80,60,40':'255,240,210')+',.18)';g.fillRect(Math.random()*w,Math.random()*h,2,2);}g.strokeStyle='rgba(80,60,40,.25)';for(let i=0;i<=256;i+=32){g.strokeRect(i,0,0,256);g.strokeRect(0,i,256,0);}},100,100);
  const gr=mesh(new T.PlaneGeometry(HALF*4,HALF*4),std(0xffffff,{map:paving}),0,-.05,0,scene);gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;
  const asphalt=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#3a3a40';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const v=30+Math.random()*60|0;g.fillStyle=`rgb(${v},${v},${v+4})`;g.fillRect(Math.random()*w,Math.random()*h,2,2);}},4,60);
  const asphaltX=asphalt.clone();asphaltX.needsUpdate=true;asphaltX.repeat.set(60,4);
  const road=std(0xffffff,{map:asphalt,bumpMap:asphalt,bumpScale:.04,roughness:.7}),roadX=std(0xffffff,{map:asphaltX,bumpMap:asphaltX,bumpScale:.04,roughness:.7});
  const white=std(0xf2efe6,{roughness:.6}),yellow=std(0xffc21f),curb=std(0xb9b4a8),dark=std(0x555a63,{metalness:.6,roughness:.45});
  const lines=[-300,-150,0,150,300],RW=46;
  lines.forEach(c=>{flat(RW,HALF*2,road,c,.02,0);flat(HALF*2,RW,roadX,0,.03,c);W.roads.push(c);});
  for(const c of lines)for(let s=-HALF+6;s<HALF;s+=14){if(lines.some(l=>Math.abs(s-l)<RW/2+4))continue;
   for(const o of[-11.5,11.5]){flat(.4,6,white,c+o,.08,s);flat(6,.4,white,s,.08,c+o);}
   for(const o of[-.6,.6]){flat(.35,14,yellow,c+o,.08,s);flat(14,.35,yellow,s,.09,c+o);}
   for(const o of[-22,22]){flat(.4,14,white,c+o,.08,s);flat(14,.4,white,s,.09,c+o);}
   for(const o of[-23.6,23.6]){box(.8,.3,14,curb,c+o,.15,s,city);box(14,.3,.8,curb,s,.15,c+o,city);}}
  for(const c of lines)for(const l of lines){ /* crossings and arrows */
   for(let k=-18;k<=18;k+=4){for(const d of[-27,27]){flat(1.8,6,white,c+k,.1,l+d);flat(6,1.8,white,c+d,.1,l+k);}}
   decal('arrow',3,7,c-6,.12,l+40,0);decal('arrow',3,7,c+6,.12,l-40,Math.PI);}
  for(let i=0;i<260;i++){const c=lines[rnd()*5|0],s=(rnd()-.5)*HALF*1.9,o=(rnd()-.5)*36,t=['oil','crack','hole','crack','oil'][rnd()*5|0],z=t==='hole'?2.2:4+rnd()*6;
   if(rnd()<.5)decal(t,z,z,c+o,.13,s,rnd()*6);else decal(t,z,z,s,.135,c+o,rnd()*6);}
  const plaza=mesh(new T.CircleGeometry(52,72),std(0x34343a,{roughness:.6}),0,.14,0,scene);plaza.rotation.x=-Math.PI/2;plaza.receiveShadow=true;
  for(const r of[18,34,50]){const ring=mesh(new T.RingGeometry(r,r+.6,96),white,0,.18,0,city);ring.rotation.x=-Math.PI/2;ring.userData.flat=1;}
  for(let i=0;i<6;i++)decal('donut',24,24,(rnd()-.5)*50,.2+i*.002,(rnd()-.5)*50,rnd()*6);

  const pal=dubai?[['#4a7396','#b5ddf5'],['#8696a8','#d5ebf8'],['#30505f','#80c8c2'],['#d8c7a0','#4d6a86']]:[['#c9a878','#5b4632'],['#b58a5c','#3f3124'],['#d8c3a0','#4a5a70'],['#8f6f52','#2c2a38']];
  const mats=pal.map((p,i)=>{const t=facade(p[0],p[1],dubai?.05:.32);return std(0xffffff,{map:t,roughness:i<3&&dubai?.25:.75,metalness:i<3&&dubai?.55:.05,emissive:new T.Color(dubai?0:0xffffff),emissiveMap:dubai?null:t,emissiveIntensity:dubai?0:.28});});
  const roof=std(dubai?0x8d99a8:0x9b7a58);
  const taken=dubai?['75,-75','75,-225','-75,75','-75,-75','-375,225']:['75,-75','-75,75','-75,-75','225,225'];
  const shops=['سوبرماركت','مطعم شاورما','قهوة عربية','صيدلية','مخبز','عطور'].map(t=>std(0xffffff,{map:signTex(t),emissive:new T.Color(0x333333)}));
  for(const bx of[-375,-225,-75,75,225,375])for(const bz of[-375,-225,-75,75,225,375]){
   if(taken.includes(bx+','+bz))continue;
   for(const ox of[-27,27])for(const oz of[-27,27]){const x=bx+ox,z=bz+oz;if(Math.abs(x)>HALF-20||Math.abs(z)>HALF-20||rnd()<.12||Math.hypot(x,z)<85)continue;
    const tower=dubai?Math.abs(bx)<100:Math.abs(bx)<100||rnd()<.1;
    const w=24+rnd()*14,d=24+rnd()*14,h=tower?45+rnd()*rnd()*130:10+rnd()*rnd()*(dubai?60:30),m=mats[rnd()*4|0];
    box(w,7,d,roof,x,3.5,z,city);
    const g=new T.BoxGeometry(w-2,h,d-2);mesh(g,[m,m,roof,roof,m,m],x,7+h/2,z,city);
    box(w+1,.8,d+1,curb,x,7.2,z,city);box(w-1,1.2,d-1,curb,x,7+h+.4,z,city);
    for(let k=0;k<3;k++)box(3+rnd()*4,2,3+rnd()*4,dark,x+(rnd()-.5)*w*.5,8+h+1,z+(rnd()-.5)*d*.5,city);
    const s=shops[rnd()*shops.length|0],face=ox>0?-1:1;const q=mesh(new T.PlaneGeometry(12,3),s,x+face*(w/2+.1),5,z,city);q.rotation.y=face*Math.PI/2;q.userData.flat=1;
    solid(x,z,w,d);}}
  /* street furniture */
  const lamp=new T.MeshBasicMaterial({color:dubai?0xfff2cf:0xffdf8a}),beam=null;
  for(const c of lines)for(let s=-HALF+25;s<HALF;s+=38){if(lines.some(l=>Math.abs(s-l)<34)||Math.hypot(c,s)<62)continue;
   for(const o of[-27,27]){if(dubai){palm(city,c+o,s,0,M);W.circles.push({x:c+o,z:s,r:.7});palm(city,s,c+o,0,M);W.circles.push({x:s,z:c+o,r:.7});}
    else for(const [x,z] of[[c+o,s],[s,c+o]]){cyl(.2,.35,10,8,dark,x,5,z,city);mesh(new T.SphereGeometry(.6,8,6),lamp,x,10.2,z,city);W.circles.push({x,z,r:.4});}}}
  /* overhead road signs */
  const names=dubai?['شارع الشيخ زايد','برج خليفة ← دبي مول','المارينا ↑ أبوظبي','متحف المستقبل']:['طريق الملك فهد','برج المملكة ← العليا','الدرعية ↑ المطار','طريق التحلية'];
  [[0,-110],[0,110],[0,-260],[0,335]].forEach(([x,z],i)=>{for(const o of[-25,25]){cyl(.45,.45,11,8,dark,x+o,5.5,z,city);W.circles.push({x:x+o,z,r:.6});}
   box(50,.5,.5,dark,x,11,z,city);const s=std(0xffffff,{map:signTex(names[i]),emissive:new T.Color(0x222222)});for(const f of[1,-1]){const q=mesh(new T.PlaneGeometry(18,4.5),s,x,11,z+f*.35,city);q.rotation.y=f>0?0:Math.PI;}});
  /* metro viaduct beside the main road */
  const mx=dubai?33:-33;for(let z=-HALF;z<HALF;z+=30){if(!lines.some(l=>Math.abs(z-l)<28)){cyl(1,1.4,9,12,curb,mx,4.5,z,city);W.circles.push({x:mx,z,r:1.3});}box(6,1.4,30.4,curb,mx,9.7,z,city);}
  for(let z=-200;z<-120;z+=17)box(4.2,3.4,16,std(dubai?0xe8edf2:0x3b6fb5,{metalness:.5,roughness:.25}),mx,12.1,z,city);
  const glass=std(dubai?0x9ccbe8:0x8fb0d8,{metalness:.9,roughness:.12,emissive:lin(dubai?0x05131f:0x14223f)}),silver=std(0xd9dde2,{metalness:.95,roughness:.18}),gold=std(0xd4a843,{metalness:.9,roughness:.25}),white2=std(0xf4f7fb,{roughness:.35});
  const water=std(0x1593ad,{roughness:.05,metalness:.6});
  if(dubai){
   /* Burj Khalifa: three stepping wings */
   let y=0;for(let i=0;i<12;i++){const h=20-i*.5,r=21*(1-i/14);for(let k=0;k<3;k++){const a=k*2.094+((i+k)%3===0?.0:.02),len=r*(1-((i+k)%3)*.08);
     cyl(len*.36,len*.38,h,12,glass,75+Math.cos(a)*len*.5,y+h/2,-75+Math.sin(a)*len*.5,city);}cyl(r*.4,r*.42,h+1,12,silver,75,y+h/2,-75,city);y+=h;}
   cyl(1.4,3,34,8,silver,75,y+17,-75,city);cyl(.2,1.2,46,6,silver,75,y+57,-75,city);solid(75,-75,48,48);
   const lake=mesh(new T.CircleGeometry(46,48),water,75,.16,-225,city);lake.rotation.x=-Math.PI/2;lake.userData.flat=1;W.circles.push({x:75,z:-225,r:46});
   for(let i=0;i<24;i++){const a=i/24*6.283;const j=mesh(new T.CylinderGeometry(.15,.8,10+i%3*7,8,1,true),beamMat(0xcfefff,.7),75+Math.cos(a)*24,(10+i%3*7)/2,-225+Math.sin(a)*24,city);j.rotation.x=Math.PI;j.userData.flat=1;}
   /* Museum of the Future */
   cyl(20,24,9,32,std(0x6f9a63),-75,4.5,75,city);const t=mesh(new T.TorusGeometry(19,8,20,64),silver,-75,32,75,city);t.scale.set(1.25,1,1);
   for(let i=0;i<40;i++){const a=i/40*6.283;box(.8,3+rnd()*3,.4,std(0x223344),-75+Math.cos(a)*23.7,32+Math.sin(a)*19,75+8.1,city).rotation.z=a+rnd();}solid(-75,75,48,44);
   /* Emirates Towers */
   for(const [x,z,h] of[[-95,-95,150],[-55,-55,125]]){cyl(14,14,h,3,silver,x,h/2,z,city);cyl(0,14,26,3,glass,x,h+13,z,city);cyl(.3,.5,20,6,silver,x,h+34,z,city);solid(x,z,26,26);}
   /* Dubai Frame spanning the main road */
   for(const x of[-40,40]){box(8,84,8,gold,x,42,225,city);solid(x,225,8,8);}box(88,8,8,gold,0,80,225,city);box(72,1,8,glass,0,74,225,city);
   /* Burj Al Arab on the coast */
   const sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(44,0);sh.quadraticCurveTo(40,90,0,140);
   mesh(new T.ExtrudeGeometry(sh,{depth:14,bevelEnabled:true,bevelSize:1,bevelThickness:1}),white2,-397,0,220,city);cyl(.8,1.4,165,8,white2,-397,82,227,city);cyl(8,8,1.4,24,white2,-352,105,227,city);solid(-375,227,50,18);
   /* twisted marina tower */
   for(let i=0;i<34;i++){const b=box(16,4,16,i%2?glass:silver,375,i*4+2,75,city);b.rotation.y=i*.047;}solid(375,75,22,22);
   flat(260,HALF*4,water,-HALF-190,.05,0);
  }else{
   /* Kingdom Centre */
   const sh=new T.Shape();sh.moveTo(-22,0);sh.lineTo(22,0);sh.quadraticCurveTo(27,100,20,190);sh.lineTo(14,190);sh.quadraticCurveTo(0,62,-14,190);sh.lineTo(-20,190);sh.quadraticCurveTo(-27,100,-22,0);
   mesh(new T.ExtrudeGeometry(sh,{depth:18,bevelEnabled:true,bevelSize:1,bevelThickness:1,curveSegments:32}),glass,75,0,-84,city);box(32,3,6,silver,75,188,-75,city);solid(75,-75,50,22);
   box(66,9,40,std(0xd8c9ab),75,4.5,-52,city);solid(75,-52,66,40);
   /* Al Faisaliah */
   const p=mesh(new T.ConeGeometry(27,170,4,1),std(0xcfd3d8,{metalness:.7,roughness:.3}),-75,85,75,city);p.rotation.y=Math.PI/4;
   for(let y=20;y<120;y+=12){const r=27*(1-y/170)+.6;const b=box(r*1.42,1.2,r*1.42,silver,-75,y,75,city);}
   mesh(new T.SphereGeometry(10,32,24),std(0xd4a843,{metalness:.9,roughness:.15,emissive:lin(0x5a4010)}),-75,128,75,city);cyl(.4,.8,36,6,silver,-75,186,75,city);solid(-75,75,40,40);
   /* Masmak fort */
   const mud=std(0xb98452,{roughness:1}),mud2=std(0x9d6b3f);
   box(56,13,44,mud,-75,6.5,-75,city);for(const a of[-28,28])for(const b of[-22,22]){cyl(6,7.5,22,20,mud,-75+a,11,-75+b,city);cyl(6.8,6.8,2,20,mud2,-75+a,22.5,-75+b,city);}
   for(let x=-102;x<=-48;x+=4)for(const z of[-97,-53])box(2,2.2,1.4,mud,x,14,z,city);box(7,9,1,mud2,-75,4.5,-52.6,city);solid(-75,-75,64,52);
   /* KAFD towers and PIF tower */
   [[205,205,190,16],[250,210,120,13],[205,252,95,14],[248,250,145,12]].forEach(([x,z,h,r],i)=>{const t=cyl(r*.55,r,h,5+i%2,glass,x,h/2,z,city);t.rotation.y=i;cyl(0,r*.55,14,5+i%2,silver,x,h+7,z,city).rotation.y=i;solid(x,z,r*1.8,r*1.8);});
   /* landmark searchlights */
   for(const [x,z] of[[45,-55],[105,-55],[-75,40]]){const b=mesh(new T.CylinderGeometry(14,1,210,24,1,true),beamMat(0x8fb8ff,.14),x,105,z,scene);b.rotation.x=Math.PI;b.position.y=105;}
  }
  station(26,75);station(-150,-225);station(150,225);
 }
 bake(city,scene);
 return W;
}

/* ---------- cars ---------- */
/* boxy desert pickup built from primitives */
function buildShas(){const g=new T.Group();
 const M=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:new T.Color(c).convertSRGBToLinear(),roughness:.4,metalness:.25},o));
 const white=M(0xf1efe8),black=M(0x17171a,{roughness:.85,metalness:0}),glass=M(0x1b2a36,{roughness:.08,metalness:.7}),chrome=M(0xc9ced4,{metalness:.9,roughness:.2}),
  red=M(0xc62828),amber=M(0xffa726),lamp=M(0xfff6d8,{emissive:0x666044}),stripe=M(0xb4532a);
 const b=(w,h,d,m,x,y,z)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q);return q;};
 b(2.5,.3,6.4,black,0,1.05,0);
 /* nose, cab with sloped screen, flat bed */
 b(2.8,.85,1.9,white,0,1.65,2.25);
 const sh=new T.Shape();sh.moveTo(-.85,0);sh.lineTo(1.3,0);sh.lineTo(.85,1.45);sh.lineTo(-.85,1.45);sh.lineTo(-.85,0);
 const cabGeo=new T.ExtrudeGeometry(sh,{depth:2.8,bevelEnabled:false});cabGeo.rotateY(-Math.PI/2);cabGeo.translate(1.4,0,0);
 const lower=b(2.8,.85,2.15,white,0,1.65,.22);
 const cab=new T.Mesh(cabGeo,white);cab.position.set(0,2.05,0);cab.castShadow=true;g.add(cab);
 const wind=b(2.45,1.15,.06,glass,0,2.82,1.12);wind.rotation.x=-.3;
 for(const x of[-1.42,1.42]){b(.04,.85,1.45,glass,x,2.82,-.02);b(.05,.12,6,stripe,x,1.72,0);b(.35,.14,.22,black,x*1.14,2.4,1.25);}
 b(2.45,.7,.05,glass,0,2.85,-.87);
 b(2.6,.15,2.35,black,0,1.35,-2.05);
 for(const x of[-1.34,1.34])b(.14,.85,2.35,white,x,1.8,-2.05);
 b(2.8,.85,.14,white,0,1.8,-3.2);
 /* face, bumpers, lights, snorkel, roll bar */
 b(1.7,.5,.08,black,0,1.7,3.22);for(let i=0;i<3;i++)b(1.6,.06,.04,chrome,0,1.56+i*.15,3.27);
 for(const x of[-1.1,1.1]){b(.42,.36,.1,lamp,x,1.72,3.22);b(.16,.3,.1,amber,x*1.24,1.72,3.22);b(.22,.5,.08,red,x*1.18,1.75,-3.29);}
 b(2.95,.28,.3,chrome,0,1.15,3.3);b(2.9,.25,.25,black,0,1.1,-3.3);
 b(.16,1.7,.16,black,1.52,2.55,1.25);
 for(const x of[-1.15,1.15])b(.12,1.15,.12,black,x,2.4,-1.15);b(2.42,.12,.12,black,0,2.95,-1.15);
 /* wheels that turn and steer */
 const wheels=[];
 for(const x of[-1.45,1.45])for(const z of[2.15,-2.1]){const piv=new T.Group();piv.position.set(x,.72,z);const spin=new T.Group();piv.add(spin);
  const add=(geo,m)=>{const q=new T.Mesh(geo,m);q.rotation.z=Math.PI/2;q.castShadow=true;spin.add(q);};
  add(new T.CylinderGeometry(.72,.72,.55,24),black);add(new T.CylinderGeometry(.42,.42,.58,16),chrome);add(new T.CylinderGeometry(.14,.14,.66,8),black);
  for(let i=0;i<6;i++){const s=new T.Mesh(new T.BoxGeometry(.6,.09,.09),black),a=i*Math.PI/3;s.position.set(0,Math.sin(a)*.28,Math.cos(a)*.28);spin.add(s);}
  g.add(piv);wheels.push({piv,spin,front:z>0});
  b(.32,.2,1.7,black,x*.98,1.52,z);}
 const w=new T.Group();w.add(g);w.wheels=wheels;return w;}
const models=[],loader=new T.GLTFLoader();
function loadCar(i){if(i===6)return models[6]||(models[6]=Promise.resolve(buildShas()));
 return models[i]||(models[i]=new Promise((ok,fail)=>{
 const s=document.createElement('script');s.src='cars/car'+i+'.js';
 s.onload=()=>{const bin=atob(CARDATA[i]),u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);CARDATA[i]=null;
  loader.parse(u.buffer,'',g=>{const o=g.scene;o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=false;m.material.metalness=.3;m.material.roughness=.38;m.material.envMapIntensity=.9;}});
   o.scale.setScalar(3.7);const b=new T.Box3().setFromObject(o);o.position.y=-b.min.y;const w=new T.Group();w.add(o);ok(w);},fail);};
 s.onerror=()=>{models[i]=null;fail(new Error('load'));};document.head.appendChild(s);}));}
/* ---------- thumbnails ---------- */
function shot(scene,cam){renderer.setPixelRatio(1);renderer.setSize(320,180,false);cam.aspect=16/9;cam.updateProjectionMatrix();
 if(scene!==studio){const w=worlds.find(q=>q.scene===scene);w.sun.position.copy(w.dir).multiplyScalar(200);}
 renderer.render(scene,cam);const u=renderer.domElement.toDataURL('image/jpeg',.85);resize();return u;}
const worlds=[];const getWorld=i=>worlds[i]||(worlds[i]=makeWorld(MAPS[i]));
function mapThumb(i){const c=new T.PerspectiveCamera(55,1,1,2000);
 if(MAPS[i].id==='desert'){c.position.set(120,38,150);c.lookAt(0,5,0);}else{c.position.set(-35,60,190);c.lookAt(40,62,-75);}
 return shot(getWorld(i).scene,c);}
const studio=new T.Scene();studio.background=new T.Color(0x2a2340);studio.add(new T.HemisphereLight(0xffffff,0x8877aa,1.3));
{const d=new T.DirectionalLight(0xffffff,.8);d.position.set(5,8,6);studio.add(d);}
function carThumb(m){const c=new T.PerspectiveCamera(35,1,.1,100);c.position.set(10,5,10);c.lookAt(0,1.4,0);studio.add(m);const u=shot(studio,c);studio.remove(m);return u;}

/* ---------- menu ---------- */
let selMap=clamp(+store.get('map',0)||0,0,2),selCar=clamp(+store.get('car',0)||0,0,6),mode='menu',current=null,carObj=null,pick=0;
function cards(el,list,sel,fn){list.forEach((it,i)=>{const b=document.createElement('button');b.className='card';b.innerHTML='<span></span><img alt="">';
 b.firstChild.textContent=it.n;b.setAttribute('aria-pressed',i===sel);b.onclick=()=>{[...el.children].forEach((c,k)=>c.setAttribute('aria-pressed',k===i));fn(i);};el.appendChild(b);});}
cards($('maps'),MAPS,selMap,i=>{selMap=i;store.set('map',i);show();});
cards($('cars'),CARS,selCar,i=>{selCar=i;store.set('car',i);show();});
async function show(){const my=++pick;$('go').disabled=true;$('go').textContent='عم نحمّل…';
 current=getWorld(selMap);
 try{const m=await loadCar(selCar);if(my!==pick)return;if(carObj&&carObj.parent)carObj.parent.remove(carObj);
  carObj=m;carObj.rotation.set(0,0,0);carObj.position.set(0,current.h(0,0),0);current.scene.add(carObj);
  $('go').disabled=false;$('go').textContent='يلا هجولة';}
 catch(e){if(my===pick)$('go').textContent='ما تحمّلت السيارة، اختارها مرة تانية';}}
MAPS.forEach((m,i)=>$('maps').children[i].querySelector('img').src=mapThumb(i));
(async()=>{await show();for(let i=0;i<CARS.length;i++){try{const m=await loadCar(i);const clone=m.clone();clone.position.set(0,0,0);clone.rotation.set(0,0,0);
 $('cars').children[i].querySelector('img').src=carThumb(clone);}catch(e){}}})();

/* ---------- effects ---------- */
const smokeTex=canvasTex(64,64,g=>{const r=g.createRadialGradient(32,32,2,32,32,30);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
const smoke=[];for(let i=0;i<60;i++){const s=new T.Sprite(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));s.userData.life=0;smoke.push(s);}
let smokeI=0;
function puff(x,y,z,color,size){const s=smoke[smokeI++%smoke.length];s.position.set(x,y,z);s.material.color.setHex(color);s.userData.life=1;s.userData.size=size;}
const SKN=900,skGeo=new T.BufferGeometry(),skPos=new Float32Array(SKN*18);skGeo.setAttribute('position',new T.BufferAttribute(skPos,3));
const skid=new T.Mesh(skGeo,new T.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide}));skid.frustumCulled=false;
let skI=0;const last=[null,null];
function mark(k,x,y,z){const p=last[k];if(p){const dx=x-p[0],dz=z-p[2],l=Math.hypot(dx,dz);if(l<.5)return;if(l<8){
  const nx=-dz/l*.22,nz=dx/l*.22,a=[p[0]+nx,p[1],p[2]+nz],b=[p[0]-nx,p[1],p[2]-nz],c=[x+nx,y,z+nz],d=[x-nx,y,z-nz];
  skPos.set([...a,...b,...c,...b,...d,...c],(skI++%SKN)*18);skGeo.attributes.position.needsUpdate=true;}}
 last[k]=[x,y,z];}

const NS=240,spPos=new Float32Array(NS*3),spVel=[],spGeo=new T.BufferGeometry();spGeo.setAttribute('position',new T.BufferAttribute(spPos,3));
for(let i=0;i<NS;i++){spVel.push({x:0,y:0,z:0,l:0});spPos[i*3+1]=-99;}
const sparks=new T.Points(spGeo,new T.PointsMaterial({color:0xffc04a,size:.35,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sparks.frustumCulled=false;let spI=0;
function burst(x,y,z,n){for(let k=0;k<n;k++){const i=spI++%NS,v=spVel[i];spPos.set([x,y,z],i*3);v.x=(Math.random()-.5)*18;v.y=Math.random()*12;v.z=(Math.random()-.5)*18;v.l=.3+Math.random()*.4;}}
const ND=250,duGeo=new T.BufferGeometry(),duPos=new Float32Array(ND*3);for(let i=0;i<ND*3;i++)duPos[i]=(Math.random()-.5)*(i%3===1?20:90);
duGeo.setAttribute('position',new T.BufferAttribute(duPos,3));
const dust=new T.Points(duGeo,new T.PointsMaterial({color:0xffd9a0,size:.14,transparent:true,opacity:.7,depthWrite:false}));dust.frustumCulled=false;
function particles(dt){let any=false;for(let i=0;i<NS;i++){const v=spVel[i];if(v.l<=0)continue;any=true;v.l-=dt;v.y-=30*dt;spPos[i*3]+=v.x*dt;spPos[i*3+1]+=v.y*dt;spPos[i*3+2]+=v.z*dt;if(v.l<=0)spPos[i*3+1]=-99;}
 spGeo.attributes.position.needsUpdate=true;
 if(current.cfg.id==='desert'){for(let i=0;i<ND;i++){let x=duPos[i*3]+9*dt;if(x>45)x-=90;duPos[i*3]=x;}duGeo.attributes.position.needsUpdate=true;dust.position.set(P.x,P.y+8,P.z);}}
/* ---------- sound ---------- */
let ac=null,eng,engG,tireG,muted=false;
function audio(){if(ac){ac.resume();return;}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();
 eng=ac.createOscillator();eng.type='sawtooth';const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=700;engG=ac.createGain();engG.gain.value=0;eng.connect(f);f.connect(engG);engG.connect(ac.destination);eng.start();
 const buf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const n=ac.createBufferSource();n.buffer=buf;n.loop=true;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1300;bp.Q.value=5;tireG=ac.createGain();tireG.gain.value=0;n.connect(bp);bp.connect(tireG);tireG.connect(ac.destination);n.start();}
function quiet(){if(ac){engG.gain.value=0;tireG.gain.value=0;}}

/* ---------- input ---------- */
const input={L:0,R:0,Gas:0,Brake:0,Nos:0,Hand:0,Two:0};
for(const k in input){const b=$('b'+k),ids=new Set();
 const set=()=>{input[k]=ids.size?1:0;b.classList.toggle('on',!!ids.size);};
 b.addEventListener('pointerdown',e=>{e.preventDefault();ids.add(e.pointerId);set();});
 for(const ev of['pointerup','pointercancel','pointerleave','lostpointercapture'])b.addEventListener(ev,e=>{ids.delete(e.pointerId);set();});
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b._clear=()=>{ids.clear();set();};}
const KEYS={ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R',ArrowUp:'Gas',KeyW:'Gas',ArrowDown:'Brake',KeyS:'Brake',Space:'Hand',ShiftLeft:'Nos',ShiftRight:'Nos',KeyN:'Nos',KeyT:'Two'};
addEventListener('keydown',e=>{if(mode!=='play')return;if(KEYS[e.code]){input[KEYS[e.code]]=1;e.preventDefault();}if(e.code==='KeyR')reset();if(e.code==='KeyC')camMode=(camMode+1)%3;});
addEventListener('keyup',e=>{if(KEYS[e.code])input[KEYS[e.code]]=0;});
const release=()=>{for(const k in input)$('b'+k)._clear();};
addEventListener('blur',release);

/* ---------- play ---------- */
const P={x:0,z:0,y:0,vy:0,a:0,vx:0,vz:0,steer:0,r:0,tilt:0,side:1,hp:100,fuel:100,nos:100,total:0,combo:0,hold:0};
let camMode=0,best=0,msgT=0,firstFrame=true;
function say(t,s){$('msg').textContent=t;$('msg').hidden=false;msgT=s||2;}
/* ---------- drag to look around ---------- */
const look={yaw:0,pitch:0,id:null,x:0,y:0,idle:9};
$('gl').addEventListener('pointerdown',e=>{if(mode!=='play'||look.id!==null)return;look.id=e.pointerId;look.x=e.clientX;look.y=e.clientY;try{$('gl').setPointerCapture(e.pointerId);}catch(_){}});
$('gl').addEventListener('pointermove',e=>{if(e.pointerId!==look.id)return;let dx=e.clientX-look.x,dy=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;
 if($('app').classList.contains('rot')){[dx,dy]=[dy,-dx];}
 look.yaw-=dx*.008;look.pitch=clamp(look.pitch+dy*.05,-3,14);look.idle=0;});
for(const ev of['pointerup','pointercancel','lostpointercapture'])$('gl').addEventListener(ev,e=>{if(e.pointerId===look.id)look.id=null;});

/* ---------- traffic ---------- */
function trafficCar(color){const g=new T.Group();
 const M=c=>new T.MeshLambertMaterial({color:new T.Color(c).convertSRGBToLinear()});
 const add=(w,h,d,m,y,z,x)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x||0,y,z);g.add(q);return q;};
 const body=M(color),dark=M(0x14181e);
 add(2.7,.85,5.6,body,1.05,0).castShadow=true;add(2.45,.8,2.7,dark,1.85,-.35);add(2.5,.12,2.4,body,2.3,-.4);
 for(const x of[-1.3,1.3])for(const z of[-1.8,1.8])add(.4,1,1,dark,.5,z,x);
 for(const x of[-.85,.85]){add(.5,.22,.06,new T.MeshBasicMaterial({color:0xfff4c4}),1.15,2.82,x);add(.5,.22,.06,new T.MeshBasicMaterial({color:0xff2a2a}),1.15,-2.82,x);}
 return g;}
const traffic=[];
function makeTraffic(W){traffic.forEach(t=>t.m.parent&&t.m.parent.remove(t.m));traffic.length=0;
 if(!W.roads.length)return;
 const cols=[0xf4f4f4,0xf4f4f4,0x9aa0a8,0x22252b,0xb3261e,0x1e5aa8,0xd8c49a];
 for(let i=0;i<22;i++){const axis=i%2,dir=i%4<2?1:-1,c=W.roads[[2,2,1,3,0,4][i%6]],lane=i%3?6.5:17;
  const t={m:trafficCar(cols[i%cols.length]),axis,dir,c,lane,s:((i*97)%800)-400,sp:13+(i%5)*2,v:0,stop:0,wait:0,x:0,z:0};
  if(Math.hypot(c,t.s)<70)t.s+=160;
  place(t);W.scene.add(t.m);traffic.push(t);}}
function place(t){if(t.axis===0){t.x=t.c-t.dir*t.lane;t.z=t.s;t.a=t.dir>0?0:Math.PI;}else{t.x=t.s;t.z=t.c+t.dir*t.lane;t.a=t.dir>0?Math.PI/2:-Math.PI/2;}
 t.m.position.set(t.x,0,t.z);t.m.rotation.y=t.a;}
function moveTraffic(dt){for(const t of traffic){const fx=Math.sin(t.a),fz=Math.cos(t.a);
  const ahead=(x,z)=>{const dx=x-t.x,dz=z-t.z,f=dx*fx+dz*fz;return f>0&&f<13&&Math.abs(dx*fz-dz*fx)<3.2;};
  let block=ahead(P.x,P.z);
  if(!block&&traffic.some(o=>o!==t&&ahead(o.x,o.z))){t.wait+=dt;block=t.wait<3;}else t.wait=0;
  if(t.stop>0){t.stop-=dt;block=true;}
  t.v+=((block?0:t.sp)-t.v)*Math.min(1,dt*(block?5:1.2));
  t.s+=t.dir*t.v*dt;if(t.s>HALF)t.s=-HALF;if(t.s<-HALF)t.s=HALF;place(t);
  /* crash with the player: two circles along each body */
  const px=Math.sin(P.a),pz=Math.cos(P.a);
  for(const i of[-1.7,1.7])for(const j of[-1.6,1.6]){const ax=P.x+px*i,az=P.z+pz*i,dx=ax-(t.x+fx*j),dz=az-(t.z+fz*j),d=Math.hypot(dx,dz);
   if(d<3.3&&d>.01){const nx=dx/d,nz=dz/d,push=3.3-d;P.x+=nx*push;P.z+=nz*push;
    const rel=-((P.vx-fx*t.v)*nx+(P.vz-fz*t.v)*nz);
    if(rel>0){P.vx+=nx*rel*1.2;P.vz+=nz*rel*1.2;t.stop=2;t.v*=.3;if(rel>5)impact(ax-nx*1.6,az-nz*1.6,rel);}}}}}

/* ---------- damage ---------- */
let hurtCool=0;
function carMeshes(){const a=[];carObj.traverse(m=>{if(m.isMesh)a.push(m);});return a;}
function repair(){P.hp=100;if(!carObj)return;for(const m of carMeshes()){const o=m.geometry.userData.orig;if(o){m.geometry.attributes.position.array.set(o);m.geometry.attributes.position.needsUpdate=true;m.geometry.computeVertexNormals();}}tint();}
function tint(){if(selCar===6)return;const k=.45+.55*P.hp/100;for(const m of carMeshes())m.material.color.setScalar(k);}
function dent(x,z,force){carObj.updateMatrixWorld(true);
 for(const m of carMeshes()){const g=m.geometry,pos=g.attributes.position;if(pos.count<500)continue;
  if(!g.userData.orig)g.userData.orig=pos.array.slice();
  const sc=m.getWorldScale(new T.Vector3()).x,hit=m.worldToLocal(new T.Vector3(x,P.y+1.2,z));
  g.computeBoundingBox();const mid=g.boundingBox.getCenter(new T.Vector3()),rad=1.9/sc,depth=Math.min(.55,force*.022)/sc,v=new T.Vector3();
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);const d=v.distanceTo(hit);if(d>=rad)continue;
   const n=.6+.8*Math.abs(Math.sin(v.x*91+v.y*57+v.z*73)),k=(1-d/rad)*depth*n,dir=mid.clone().sub(v).normalize();
   pos.setXYZ(i,v.x+dir.x*k,v.y+dir.y*k*.6,v.z+dir.z*k);}
  pos.needsUpdate=true;g.computeVertexNormals();}}
function impact(x,z,force){burst(x,P.y+1,z,Math.min(50,force*3|0));P.r*=.4;
 if(force>9&&P.combo>0){P.combo=0;say('خبطت! راحت النقاط');}
 if(force<6||hurtCool>0)return;hurtCool=.35;P.hp=Math.max(0,P.hp-force*.7);dent(x,z,force);tint();
 if(P.hp<=0)say('السيارة تكسّرت! صلّحها بالدائرة الخضرا',3);}

/* ---------- missions ---------- */
let stars=+store.get('stars',0)||0;
const beacon=new T.Mesh(new T.CylinderGeometry(6,6,50,24,1,true),beamMat(0xffc21f,.8));beacon.rotation.x=Math.PI;
const Q={i:0,t:0,n:0,left:0,pause:0,on:false,pt:null};
const SPOTS=[[0,150],[150,75],[0,-225],[-150,-60],[-75,150],[225,0],[150,-150],[-225,-150],[0,300],[-300,75]];
const DSPOTS=[[60,80],[-110,40],[-40,-150],[160,-60],[120,150],[-170,-90],[0,200],[200,60]];
const KINDS=[
 {txt:q=>'مرّ على النقاط الدهبية '+q.n+'/4',time:100,goal:4},
 {txt:q=>'فحّط لتجمع '+(q.n|0)+'/1500',time:75,goal:1500},
 {txt:q=>'ضلّك على دولابين '+q.n.toFixed(1)+'/3 ثواني',time:60,goal:3},
 {txt:q=>'وصّل لسرعة '+(q.n|0)+'/190',time:45,goal:190},
 {txt:q=>'سباق: وصّل للضو الدهبي بدون ما تخرب السيارة',time:35,goal:1}];
function nextSpot(){const l=current.cfg.id==='desert'?DSPOTS:SPOTS;let p;do{p=l[Math.random()*l.length|0];}while(Math.hypot(p[0]-P.x,p[1]-P.z)<110);
 Q.pt=p;beacon.position.set(p[0],current.h(p[0],p[1])+25,p[1]);current.scene.add(beacon);}
function startMission(){const k=Q.i%KINDS.length;Q.n=0;Q.left=KINDS[k].time;Q.on=true;Q.pt=null;beacon.parent&&beacon.parent.remove(beacon);if(k===0||k===4)nextSpot();Q.hp=P.hp;}
function endMission(win){Q.on=false;Q.pause=4;Q.pt=null;beacon.parent&&beacon.parent.remove(beacon);
 if(win){stars++;store.set('stars',stars);Q.i++;P.nos=100;say('كفو! خلصت المهمة ★',2.5);}else say('خلص الوقت، منعيدها',2.5);}
function mission(dt,sp,gain){const el=$('quest');
 if(!Q.on){Q.pause-=dt;if(Q.pause<=0)startMission();el.textContent='★ '+stars;return;}
 const k=Q.i%KINDS.length,K=KINDS[k];Q.left-=dt;
 const there=Q.pt&&Math.hypot(P.x-Q.pt[0],P.z-Q.pt[1])<9;
 if(k===0&&there){Q.n++;if(Q.n<K.goal)nextSpot();}
 if(k===1)Q.n+=gain;
 if(k===2)Q.n=P.tilt>.7?Q.n+dt:0;
 if(k===3)Q.n=Math.max(Q.n,sp*3.6);
 if(k===4&&there&&P.hp>=Q.hp-1)Q.n=1;
 el.textContent='★ '+stars+'  |  '+K.txt(Q)+'  |  '+Math.ceil(Math.max(0,Q.left))+' ث';
 if(Q.n>=K.goal)endMission(true);else if(Q.left<=0)endMission(false);}
function reset(){const W=current,d=W.cfg.id==='desert';
 if(d){P.x=0;P.z=0;}else{P.x=-11.8;P.z=30;}
 P.a=0;P.vx=P.vz=P.vy=0;P.r=P.tilt=P.steer=0;P.y=W.h(P.x,P.z);P.combo=0;last[0]=last[1]=null;firstFrame=true;}
$('go').onclick=()=>{audio();
 if(matchMedia('(pointer:coarse)').matches){try{document.documentElement.requestFullscreen?.().then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});}catch(e){}}mode='play';$('menu').hidden=true;$('hud').hidden=false;
 const s=current.scene;s.add(skid,sparks);if(current.cfg.id==='desert')s.add(dust);smoke.forEach(p=>{s.add(p);p.userData.life=0;p.material.opacity=0;});skPos.fill(0);makeTraffic(current);repair();Q.i=(+store.get('stars',0)||0)%5;Q.on=false;Q.pause=2;look.yaw=look.pitch=0;skGeo.attributes.position.needsUpdate=true;
 P.fuel=100;P.nos=100;P.total=0;best=+store.get('best-'+current.cfg.id,0)||0;reset();say('فحّط لتجمع نقاط وتعبّي النيتروجين',3);};
$('bHome').onclick=()=>{mode='menu';current.scene.remove(dust);beacon.parent&&beacon.parent.remove(beacon);traffic.forEach(t=>t.m.parent&&t.m.parent.remove(t.m));traffic.length=0;repair();look.id=null;release();quiet();$('hud').hidden=true;$('menu').hidden=false;show();};
$('bCam').onclick=()=>camMode=(camMode+1)%3;
$('bReset').onclick=()=>{reset();look.yaw=look.pitch=0;};
$('bSnd').onclick=()=>{muted=!muted;$('bSnd').style.opacity=muted?.45:1;};
$('tow').onclick=()=>{P.fuel=100;$('tow').hidden=true;};

function collide(W){const R=2.3;const before=Math.hypot(P.vx,P.vz);let hit=0;
 for(const s of W.solids){const cx=clamp(P.x,s.x0,s.x1),cz=clamp(P.z,s.z0,s.z1);let dx=P.x-cx,dz=P.z-cz,d=Math.hypot(dx,dz);if(d>=R)continue;
  if(d<1e-4){dx=P.x-(s.x0+s.x1)/2;dz=P.z-(s.z0+s.z1)/2;d=Math.hypot(dx,dz)||1;P.x+=dx/d*2;P.z+=dz/d*2;}else{P.x=cx+dx/d*R;P.z=cz+dz/d*R;}
  hit=Math.max(hit,bounce(dx/d,dz/d));}
 for(const c of W.circles){const dx=P.x-c.x,dz=P.z-c.z,d=Math.hypot(dx,dz),m=c.r+R;if(d<m&&d>1e-4){P.x=c.x+dx/d*m;P.z=c.z+dz/d*m;hit=Math.max(hit,bounce(dx/d,dz/d));}}
 if(Math.abs(P.x)>HALF){P.x=clamp(P.x,-HALF,HALF);P.vx*=-.4;}
 if(Math.abs(P.z)>HALF){P.z=clamp(P.z,-HALF,HALF);P.vz*=-.4;}
 if(hit>4)impact(P.x-nX*2.3,P.z-nZ*2.3,hit);}
let nX=0,nZ=0;
function bounce(nx,nz){const v=P.vx*nx+P.vz*nz;if(v>=0)return 0;nX=nx;nZ=nz;P.vx-=1.35*v*nx;P.vz-=1.35*v*nz;return -v;}

/* two-axle tyre model: front and rear grip saturate separately, so the tail slides and can be caught */
function drive(s,inp,C,dt){
 const L=2.2,n=4,h=dt/n;
 for(let i=0;i<n;i++){
  const speed=Math.hypot(s.vf,s.vs),dir=s.vf<-0.5?-1:1;
  let delta=s.steer*(.55/(1+speed/38));
  if(s.vf>8&&!inp.two)delta+=clamp(Math.atan2(s.vs,s.vf),-.7,.7)*.65; // counter-steer help
  delta=clamp(delta,-.75,.75);
  const af=Math.atan2(s.vs+s.r*L,Math.max(4,Math.abs(s.vf)))-delta*dir,ar=Math.atan2(s.vs-s.r*L,Math.max(4,Math.abs(s.vf)));
  const G=C.grip*2.3*inp.surf;let gf=G*1.05,gr=G*1.12;
  if(inp.gas&&Math.abs(s.steer)>.55&&s.vf>14&&!inp.two)gr*=.62;
  if(inp.hand&&!inp.two)gr*=.34;
  const Ff=-gf*Math.tanh(af*5.5),Fr=-gr*Math.tanh(ar*5.5);
  s.vs+=(Ff+Fr-s.vf*s.r)*h;
  s.vf+=s.vs*s.r*h*.55;
  s.r+=((Ff-Fr)*L/(L*L*1.35))*h;
  s.r*=Math.exp(-(inp.hand?.5:1.1)*h);s.r=clamp(s.r,-2.4,2.4);
  /* parking speeds: follow the front wheels */
  const k=clamp(1-speed/9,0,1);
  if(k>0){s.r+=(s.vf*Math.tan(delta)/(L*2)-s.r)*k*Math.min(1,h*14);s.vs*=Math.exp(-9*k*h);}
  s.a+=s.r*h;
 }
}
function step(dt){const W=current,C=CARS[selCar];
 let fx=Math.sin(P.a),fz=Math.cos(P.a);
 let vf=P.vx*fx+P.vz*fz,vs=P.vx*fz-P.vz*fx; // forward and sideways (+ = car's left)
 const air=P.y>W.h(P.x,P.z)+.4;
 const boost=input.Nos&&P.nos>0&&P.fuel>0;
 const want=input.L-input.R;P.steer+=clamp(want-P.steer,-dt*(want?3.2:5.5),dt*(want?3.2:5.5));
 if(!air){
  if((input.Gas||boost)&&P.fuel>0){const top=(boost?C.top*1.4:C.top)*(P.hp<=0?.35:P.hp<35?.75:1);if(vf<top)vf+=C.acc*(boost?2:1)*(1-Math.max(0,vf/top)*.55)*dt;}
  if(input.Brake){if(vf>1)vf-=48*dt;else if(P.fuel>0)vf=Math.max(-18,vf-14*dt);}
  vf-=vf*(vf>C.top?.5:.12)*dt+Math.sign(vf)*Math.min(Math.abs(vf),2*dt);
  if(input.Hand)vf-=Math.sign(vf)*Math.min(Math.abs(vf),11*dt);
 }
 /* two-wheel stunt: hold the button above 30 km/h */
 const can=input.Two&&!air&&vf>8.5;
 if(can&&P.tilt<.02)P.side=want<0?-1:1;
 P.tilt+=((can?1:0)-P.tilt)*Math.min(1,dt*3.2);
 const s={vf,vs,r:P.r,a:P.a,steer:P.steer*(P.tilt>.3?.4:1)};
 if(!air)drive(s,{gas:input.Gas,hand:input.Hand,two:P.tilt>.3,surf:W.cfg.id==='desert'?.8:1},C,dt);else s.a+=s.r*dt*.5;
 vf=s.vf;vs=s.vs;
 fx=Math.sin(P.a);fz=Math.cos(P.a);
 P.vx=fx*vf+fz*vs;P.vz=fz*vf-fx*vs;P.r=s.r;P.a=s.a;
 const sp=Math.hypot(P.vx,P.vz);
 P.a+=P.steer*clamp(vf/13,-1,1)*(input.Hand?3.1:2.15)*(1-Math.min(.35,sp/240))*dt*(air?.3:1);
 P.x+=P.vx*dt;P.z+=P.vz*dt;hurtCool-=dt;collide(W);moveTraffic(dt);
 /* height & jumps */
 const gy=W.h(P.x,P.z);
 if(firstFrame){P.y=gy;P.vy=0;}
 P.vy-=28*dt;P.y+=P.vy*dt;
 if(P.y<=gy){const climb=clamp((gy-(P.lastG??gy))/Math.max(dt,.001),-20,14);P.y=gy;P.vy=climb;}
 P.lastG=gy;
 /* fuel, nitro */
 if(boost)P.nos=Math.max(0,P.nos-28*dt);else P.nos=Math.min(100,P.nos+3*dt);
 P.fuel=Math.max(0,P.fuel-((input.Gas?.55:.06)+(boost?.6:0))*dt);
 const at=W.stations.some(s=>Math.hypot(P.x-s.x,P.z-s.z)<10);
 if(at&&P.hp<100){repair();say('تصلّحت السيارة',1.5);}
 if(at&&P.fuel<99.5){P.fuel=Math.min(100,P.fuel+35*dt);say('عم نعبّي بنزين…',.3);}
 $('tow').hidden=!(P.fuel<=0&&sp<6);
 if(P.fuel<=0&&msgT<=0)say('خلص البنزين',1);else if(P.fuel<18&&P.fuel>0&&msgT<=0)say('البنزين قليل، روح على الدائرة الخضرا',1);
 /* drift score */
 const comboBefore=P.combo;
 const slip=Math.abs(vs),drifting=!air&&sp>10&&slip>4.5&&vf>0;
 const stunt=P.tilt>.7;
 if(stunt){P.combo+=sp*dt*3;P.hold=1.2;P.nos=Math.min(100,P.nos+8*dt);}
 if(drifting){P.combo+=slip*sp*dt*.3;P.hold=1.2;P.nos=Math.min(100,P.nos+14*dt);}
 mission(dt,sp,drifting?Math.max(0,P.combo-comboBefore):0);
 if(!drifting&&!stunt&&P.combo>0){P.hold-=dt;if(P.hold<=0){P.total+=Math.round(P.combo);P.combo=0;if(P.total>best){best=P.total;store.set('best-'+W.cfg.id,best);}}}
 /* effects */
 fx=Math.sin(P.a);fz=Math.cos(P.a);
 const sand=W.cfg.id==='desert',smoking=!air&&(drifting||(input.Hand&&sp>8)||(sand&&sp>10));
 [-1,1].forEach((side,k)=>{const x=P.x-fx*2.3+fz*side*1.45,z=P.z-fz*2.3-fx*side*1.45,y=W.h(x,z);
  if(smoking){mark(k,x,y+.24,z);if(Math.random()<dt*18)puff(x,y+.5,z,sand?0xd8a060:0xe8e8ee,sand?3:2.2);}else last[k]=null;
  if(boost&&Math.random()<dt*40)puff(P.x-fx*3.7+fz*side*.7,P.y+1.1,P.z-fz*3.7-fx*side*.7,0x39c8ff,1.3);});
 if(P.hp<55&&Math.random()<dt*(P.hp<25?22:8))puff(P.x+fx*2.6,P.y+1.9,P.z+fz*2.6,P.hp<25?0x333338:0x8a8a90,1.4);
 for(const s of smoke){const u=s.userData;if(u.life>0){u.life-=dt*1.1;s.position.y+=dt*1.6;const k=u.size*(2-u.life);s.scale.set(k,k,1);s.material.opacity=Math.max(0,u.life)*.55;}}
 /* car pose */
 carObj.position.set(P.x,P.y,P.z);
 const pitch=Math.atan2(W.h(P.x-fx*3,P.z-fz*3)-W.h(P.x+fx*3,P.z+fz*3),6),roll=Math.atan2(W.h(P.x+fz*1.5,P.z-fx*1.5)-W.h(P.x-fz*1.5,P.z+fx*1.5),3);
 const th=P.side*P.tilt*.62,hw=C.half||(selCar===5?2.2:1.6),ox=P.side*hw*(Math.cos(th)-1),oy=hw*Math.abs(Math.sin(th));
 P.lean=(P.lean||0)+(clamp(-s.r*sp*.0022,-.09,.09)-(P.lean||0))*Math.min(1,dt*6);
 carObj.position.set(P.x+fz*ox,P.y+oy,P.z-fx*ox);
 carObj.rotation.set(pitch,P.a,roll+th-P.lean*(1-P.tilt),'YXZ');
 for(const w of carObj.wheels||[]){w.spin.rotation.x+=vf*dt/.72;if(w.front)w.piv.rotation.y=P.steer*.5;}
 /* camera */
 const [dist,h]=[[10.5,4.2],[17,7.5],[3,48]][camMode],big=selCar===5?1.25:1;
 look.idle+=dt;if(look.id===null&&look.idle>2&&sp>6){const k2=Math.exp(-2.5*dt);look.yaw=Math.atan2(Math.sin(look.yaw),Math.cos(look.yaw))*k2;look.pitch*=k2;}
 const ca=P.a+look.yaw,cfx=Math.sin(ca),cfz=Math.cos(ca);
 const tx=P.x-cfx*dist*big,tz=P.z-cfz*dist*big,ty=Math.max(P.y+h*big+(camMode===2?0:look.pitch),W.h(tx,tz)+1.5),k=firstFrame?1:1-Math.exp(-6*dt);
 camera.position.x+=(tx-camera.position.x)*k;camera.position.y+=(ty-camera.position.y)*k;camera.position.z+=(tz-camera.position.z)*k;
 const ahead=3*Math.max(0,Math.cos(look.yaw));camera.lookAt(P.x+fx*ahead,P.y+2,P.z+fz*ahead);
 const fov=boost?72:58;camera.fov+=(fov-camera.fov)*Math.min(1,dt*4);camera.updateProjectionMatrix();
 firstFrame=false;
 /* HUD */
 $('kmh').textContent=Math.round(sp*3.6);$('fuel').style.width=P.fuel+'%';$('nos').style.width=P.nos+'%';$('hp').style.width=P.hp+'%';
 $('total').textContent=P.total+(best?'  ★ '+best:'');$('combo').textContent=P.combo>1?'+'+Math.round(P.combo):'';
 if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').hidden=true;}
 if(ac){const on=!muted&&!document.hidden;eng.frequency.value=45+((sp*3.3)%70)+sp*1.6+(boost?40:0);engG.gain.value=on?(input.Gas?.07:.035):0;tireG.gain.value=on&&smoking&&!sand?Math.min(.12,slip*.012+.02):0;}
 particles(dt);
 drawMap(W);
}
const mc=$('map').getContext('2d');
function drawMap(W){const s=.55;mc.clearRect(0,0,200,200);mc.save();mc.beginPath();mc.arc(100,100,100,0,7);mc.clip();
 mc.translate(100,100);mc.rotate(P.a-Math.PI);mc.scale(s,s);mc.translate(-P.x,-P.z);
 mc.fillStyle='rgba(255,255,255,.28)';for(const c of W.roads){mc.fillRect(c-23,-HALF,46,HALF*2);mc.fillRect(-HALF,c-23,HALF*2,46);}
 mc.strokeStyle='#ffb627';mc.lineWidth=5;mc.strokeRect(-HALF,-HALF,HALF*2,HALF*2);
 mc.fillStyle='#22c55e';for(const t of W.stations){ // keep stations visible on the rim
  let dx=t.x-P.x,dz=t.z-P.z,d=Math.hypot(dx,dz),m=160;if(d>m){dx*=m/d;dz*=m/d;}mc.beginPath();mc.arc(P.x+dx,P.z+dz,11,0,7);mc.fill();}
 mc.fillStyle='#cfd6e4';for(const t of traffic)mc.fillRect(t.x-4,t.z-4,8,8);
 if(Q.pt){let dx=Q.pt[0]-P.x,dz=Q.pt[1]-P.z,d=Math.hypot(dx,dz);if(d>160){dx*=160/d;dz*=160/d;}mc.fillStyle='#ffc21f';mc.beginPath();mc.arc(P.x+dx,P.z+dz,15,0,7);mc.fill();}
 mc.restore();mc.fillStyle='#ff4d3d';mc.beginPath();mc.moveTo(100,89);mc.lineTo(107,110);mc.lineTo(93,110);mc.fill();}

let prev=performance.now(),spin=0;
let acc=0,frames=0;
function loop(now){acc+=Math.min(200,now-prev);if(++frames>=45){const ms=acc/frames;acc=frames=0;
  if(mode==='play'&&ms>28&&res>1.15){res-=.15;resize();}else if(ms<19&&res<1.8){res+=.1;resize();}}
 const dt=Math.min(.05,Math.max(0,(now-prev)/1000));prev=now;
 if(current){
  if(mode==='play')step(dt);
  else{spin+=dt*.35;const r=12.5,y=current.h(0,0);
   camera.position.set(Math.sin(spin)*r,y+4,Math.cos(spin)*r);camera.lookAt(0,y-.6,0);if(camera.fov!==58){camera.fov=58;camera.updateProjectionMatrix();}}
  /* keep the shadow map centred on the car */
  const cx=mode==='play'?P.x:0,cz=mode==='play'?P.z:0,cy=current.h(cx,cz);
  current.sun.target.position.set(cx,cy,cz);current.sun.position.set(cx,cy,cz).addScaledVector(current.dir,200);
  renderer.render(current.scene,camera);}
 requestAnimationFrame(loop);}
requestAnimationFrame(loop);
})();
