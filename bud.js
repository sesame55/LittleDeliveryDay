// 小小送貨日：燈芽島（從 Lulu 家後面的雲橋走過去，種小夜燈的園丁 Wick 的家）。
// 整座島是一個浮在雲上的大花盆，永遠是晚上。小夜燈像花一樣從土裡長出來：醒了會打開、會亮，怕吵的時候會合起來。
// 這裡只管長什麼樣子、哪裡走得過去；對話和文字在 data.js 的 BUD，流程（叫醒五叢燈芽、不敢亮的那一盞、種燈籽）在 index.html 的「燈芽島」區塊。
// 座標：島中心 (0,0)，苔蘚地面高度 0；+z 是雲橋和小鎮那一側，種燈籽的花圃在最後面（−z）。

import * as Sky from './skyland.js';

const EDGE=15.5,BRIDGE=[14.7,25.1],SHY=[0,-0.4],HOUSE=[-10.6,5.0],POND=[10.3,-6.4,2.2],CAN=[11.2,5.4];   // 島的半徑、雲橋走得到的範圍（z）、不敢亮的那一盞、提燈屋、水塘（x、z、半徑）、大澆水壺
export const BUDS=[[6.2,7.0],[9.0,-0.2],[4.9,-8.6],[-5.0,-8.4],[-9.0,-1.6]];   // 五叢燈芽的位置，順序和 BUD.kinds 一樣：鈴蘭、鬱金香、蒲公英、蘑菇、星星花
export const KINDS=['bell','tulip','puff','cap','star'];
// 小鎮這一側：Lulu 家後面、島邊圍欄的開口（i＝第幾段圍欄、a＝角度，度）。遠方看得到的燈芽島在 FAR（離鎮中心多遠、多低）
export const GATE={i:0,a:1.8},FAR=[80,-8];

/* ---------- 會開合的花：A 是合起來、B 是打開的輪廓 [[半徑,高度]…]，中間用變形（morph）補 ---------- */
// n＝幾片花瓣、amp＝花瓣邊邊凹進去多少、lift＝花瓣尖端翹多高、c＝[底部顏色, 尖端顏色]、arc＝只做一片（弧度）
function bloom(T,A,B,{n=6,amp=0.12,lift=0.03,c=[0xfff2c9,0xffcf7a],seg=30,arc=0}={}){const L=A.length,c0=new T.Color(c[0]),c1=new T.Color(c[1]),q=new T.Color();
  const mk=P=>{const g=new T.LatheGeometry(P.map(([x,y])=>new T.Vector2(Math.max(0.002,x),y)),seg,arc?-arc/2:0,arc||Math.PI*2),a=g.attributes.position;
    for(let i=0;i<a.count;i++){const j=i%L,k=j/(L-1),s=(i-j)/L/seg,e=k*k;let x=a.getX(i),z=a.getZ(i),y=a.getY(i);
      if(arc){const w=(s-0.5)*2,r=Math.hypot(x,z),t=(s-0.5)*arc*Math.sqrt(Math.max(0,1-Math.pow(k,3.2)));x=Math.sin(t)*r;z=Math.cos(t)*r;y+=w*w*lift*(1-k);}
      else{const t=Math.cos(Math.atan2(x,z)*n),m=1-amp*e*(1-t);x*=m;z*=m;y+=lift*e*t;}a.setXYZ(i,x,y,z);}
    g.computeVertexNormals();if(!arc){const N=g.attributes.normal,o=a.count-L;for(let j=0;j<L;j++){const x=N.getX(j)+N.getX(o+j),y=N.getY(j)+N.getY(o+j),z=N.getZ(j)+N.getZ(o+j),l=Math.hypot(x,y,z)||1;N.setXYZ(j,x/l,y/l,z/l);N.setXYZ(o+j,x/l,y/l,z/l);}}return g;};
  const g=mk(A),h=mk(B),C=new Float32Array(g.attributes.position.count*3);for(let i=0;i<C.length/3;i++){const k=(i%L)/(L-1);q.copy(c0).lerp(c1,k);C.set([q.r,q.g,q.b],i*3);}
  g.setAttribute('color',new T.BufferAttribute(C,3));g.morphAttributes.position=[h.attributes.position];g.morphAttributes.normal=[h.attributes.normal];return g;}
// 花瓣的材質：顏色在頂點上，自己會亮（emissiveIntensity＝多亮）。keep＝擋住鏡頭時不變淡、直接收起來（變淡會複製一份材質，燈就調不到了）
function petal(T,keep){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:0.55,side:T.DoubleSide,emissive:0xffffff,emissiveIntensity:0.06});if(keep)m.userData.keep=true;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');};m.customProgramCacheKey=()=>'petal';return m;}
const SHAPE={
  bell:{A:[[0.02,0],[0.07,-0.02],[0.1,-0.09],[0.1,-0.17],[0.06,-0.25],[0.01,-0.28]],B:[[0.02,0],[0.1,-0.02],[0.16,-0.1],[0.17,-0.2],[0.2,-0.28],[0.27,-0.33]],n:6,amp:0.13,lift:-0.02,c:[0xffe08c,0xffa73c]},
  tulip:{A:[[0.02,0],[0.1,0.04],[0.13,0.15],[0.11,0.27],[0.05,0.37],[0.005,0.42]],B:[[0.02,0],[0.14,0.03],[0.21,0.13],[0.23,0.25],[0.26,0.35],[0.33,0.43]],n:5,amp:0.16,lift:0.05,c:[0xffb08a,0xff5f86]},
  cap:{A:[[0.005,0.34],[0.08,0.3],[0.13,0.17],[0.145,0.02],[0.13,-0.1],[0.09,-0.13]],B:[[0.005,0.25],[0.17,0.21],[0.3,0.1],[0.36,-0.02],[0.31,-0.06],[0.06,-0.02]],n:9,amp:0.0,lift:0,c:[0xf0744a,0xffc07a]},
  star:{A:[[0.02,0],[0.07,0.05],[0.08,0.14],[0.05,0.21],[0.03,0.26],[0.004,0.29]],B:[[0.02,0],[0.09,0.03],[0.17,0.05],[0.25,0.055],[0.33,0.05],[0.42,0.02]],n:5,amp:0.33,lift:0.02,c:[0xd6f0ff,0x4f9ff0]},
  big:{A:[[0.05,0],[0.24,-0.05],[0.36,-0.28],[0.36,-0.6],[0.24,-0.88],[0.05,-1.0]],B:[[0.05,0],[0.34,-0.05],[0.56,-0.3],[0.62,-0.62],[0.74,-0.9],[0.98,-1.1]],n:8,amp:0.09,lift:-0.05,c:[0xffd67a,0xff9a3c],seg:40}};

/* ---------- Lulu 的舊小夜燈（房間裡那盞）和燈籽：小泡拿著走、在小鎮交給 Lulu，都用這一個 ---------- */
export function nightlight(T,H,p){const {rbox,cyl,mesh,canvasTex}=H,g=new T.Group();p.add(g);cyl(0.11,0.14,0.06,0xc9a45c,0,0,0,g,16);cyl(0.05,0.07,0.2,0xfbf4e2,0,0.06,0,g,12);
  const m=new T.MeshStandardMaterial({color:0xffd590,emissive:0xffd590,emissiveIntensity:1.1,roughness:0.5}),s=mesh(new T.SphereGeometry(0.27,24,12,0,Math.PI*2,0,Math.PI/2),m,0,0.24,0,g);s.castShadow=false;cyl(0.27,0.27,0.02,0xe8b86a,0,0.23,0,g,24);
  [[0.13,0.38,0.18,0.5],[-0.15,0.36,0.17,-0.4]].forEach(([a,b,c,r])=>{rbox(0.11,0.09,0.02,0xf3c2cc,a,b,c,g,0.006).rotation.set(-0.7,a*3,r);});
  const t=canvasTex(64,64,q=>{const r=q.createRadialGradient(32,32,0,32,32,31);r.addColorStop(0,'rgba(255,240,200,.9)');r.addColorStop(0.4,'rgba(255,210,130,.4)');r.addColorStop(1,'rgba(255,210,130,0)');q.fillStyle=r;q.fillRect(0,0,64,64);}),h=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,opacity:0.7,depthWrite:false,toneMapped:false,fog:false}));h.position.y=0.34;h.scale.setScalar(1.7);g.add(h);g.traverse(o=>{o.userData.noPick=true;});
  return {g,light(k){m.emissiveIntensity=0.04+k*1.15;h.material.opacity=k*0.7;h.visible=k>0.02;}};}
export function seed(T,H,p){const {sph,cyl}=H,g=new T.Group();p.add(g);const m=new T.MeshStandardMaterial({color:0xfff0b8,emissive:0xffe08a,emissiveIntensity:1.3,roughness:0.4}),b=sph(0.07,m,0,0,0,g,12);b.scale.y=1.35;b.castShadow=false;
  const w=new T.MeshStandardMaterial({color:0xfffaf0,emissive:0xfff2d8,emissiveIntensity:0.5,roughness:0.9});cyl(0.005,0.005,0.16,w,0,0.08,0,g,4);for(let i=0;i<9;i++){const a=i*0.698,l=cyl(0.004,0.004,0.17,w,0,0,0,g,3);l.position.set(Math.cos(a)*0.06,0.28,Math.sin(a)*0.06);l.rotation.set(Math.sin(a)*0.8,0,-Math.cos(a)*0.8);sph(0.014,w,Math.cos(a)*0.12,0.335,Math.sin(a)*0.12,g,5);}g.traverse(o=>{o.castShadow=false;o.userData.noPick=true;});return g;}
// 帶回小鎮的那一份：小夜燈，旁邊飄著一顆燈籽
export function present(T,H,p){const g=new T.Group();p.add(g);const l=nightlight(T,H,g);l.light(1);l.g.scale.setScalar(1.25);const s=seed(T,H,g);s.position.set(0.48,0.42,0.1);s.scale.setScalar(1.5);return g;}

export function build(T,H){const {rbox,cyl,sph,mesh,canvasTex}=H,B=Sky.open(T,H,{seed:107,span:19,puff:9});
  const {scene,over,col,spots,tick,group,flat,rnd,halo,box,spot,m4,q0,v1,v2,c1}=B,me=new T.Vector3(0,0,20);   // me＝小泡在哪裡（燈芽的臉會看著他）
  const M=(c,r=0.92)=>new T.MeshStandardMaterial({color:c,roughness:r}),clay=M(0xc97f5c),clayD=M(0xad6749),moss=M(0x6f9a72),mossL=M(0x8fb886),stem=M(0x6f9f78,0.8),stemL=M(0x93c08e,0.8),wood=M(0xa9794f),woodD=M(0x7a5438),stone=M(0xaeb2c4),brass=M(0xd9b064,0.45),soil=M(0x5a4550);
  const still=group(scene,0,0,0),live=group(scene,0,0,0),decalT=canvasTex(128,128,q=>{const r=q.createRadialGradient(64,64,0,64,64,63);r.addColorStop(0,'rgba(255,222,150,.85)');r.addColorStop(0.45,'rgba(255,200,120,.3)');r.addColorStop(1,'rgba(255,190,110,0)');q.fillStyle=r;q.fillRect(0,0,128,128);});
  // 地上的一圈光：用一片貼圖代替真的燈，手機比較不吃力
  const pool=(x,z,s,c=0xffffff)=>{const m=flat(mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:decalT,color:c,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),x,0.035,z,scene));m.rotation.x=-Math.PI/2;m.scale.setScalar(s);m.receiveShadow=false;m.raycast=()=>{};return m;};
  // 每一盞燈：k＝現在多亮、goal＝要多亮、wait＝等幾秒才開始變、set(k,t)＝照 k 換樣子。at＝位置（一盞一盞亮的時候看遠近）
  const lamps=[],lamp=(x,z,set,k=1)=>{const o={x,z,k,goal:k,wait:0,set};lamps.push(o);return o;};
  tick.push((dt,t)=>{for(const o of lamps){if(o.wait>0)o.wait-=dt;else o.k+=(o.goal-o.k)*Math.min(1,dt*(o.goal<o.k?4:2.6));o.set(Math.abs(o.goal-o.k)<0.002?o.goal:o.k,t);}});

  /* ---------- 臉：閉著眼睛、打開眼睛，會慢慢轉過來看小泡 ---------- */
  const eyeT=[0,1].map(o=>canvasTex(128,80,q=>{q.strokeStyle=q.fillStyle='#5a4038';q.lineWidth=6;q.lineCap='round';if(o){[40,88].forEach(x=>{q.beginPath();q.arc(x,34,7.5,0,7);q.fill();});q.beginPath();q.arc(64,42,9,0.35,Math.PI-0.35);q.stroke();}else{[40,88].forEach(x=>{q.beginPath();q.arc(x,28,11,0.35,Math.PI-0.35);q.stroke();});q.beginPath();q.arc(64,50,3.5,0,7);q.fill();}q.fillStyle='rgba(240,120,120,.5)';[22,106].forEach(x=>{q.beginPath();q.ellipse(x,52,11,7,0,0,7);q.fill();});})),
    eyeM=eyeT.map(t=>new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  const face=(p,x,y,z,r,w)=>{const g=group(p,x,y,z),[a,b]=eyeM.map(m=>{const o=flat(mesh(new T.PlaneGeometry(w,w*0.625),m,0,0,r,g));o.receiveShadow=false;o.raycast=()=>{};return o;});b.visible=false;const w0=new T.Vector3();
    return {g,b,open(v){a.visible=!v;b.visible=!!v;},r(v){a.position.z=b.position.z=v;},look(dt,ry=0){g.getWorldPosition(w0);const d=Math.atan2(me.x-w0.x,me.z-w0.z)-ry-g.rotation.y;g.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*2.5);}};};

  /* ---------- 島：一個大花盆，裡面鋪滿苔蘚 ---------- */
  {const W=1024,s=W/2/EDGE,at=(x,z)=>[W/2+x*s,W/2+z*s];
   const t=canvasTex(W,W,q=>{const k=q.createRadialGradient(W/2,W/2,W*0.05,W/2,W/2,W/2);k.addColorStop(0,'#86ab84');k.addColorStop(0.6,'#6f9778');k.addColorStop(0.93,'#5d8270');k.addColorStop(1,'#54646a');q.fillStyle=k;q.fillRect(0,0,W,W);
     for(let i=0;i<190;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*W/2,x=W/2+Math.cos(a)*r,y=W/2+Math.sin(a)*r,z=16+rnd()*60,g=q.createRadialGradient(x,y,0,x,y,z);g.addColorStop(0,['rgba(150,190,140,.3)','rgba(74,112,104,.28)','rgba(168,196,150,.22)'][i%3]);g.addColorStop(1,'rgba(110,150,120,0)');q.fillStyle=g;q.beginPath();q.arc(x,y,z,0,7);q.fill();}
     // 每一叢燈芽底下、中間、花圃是翻鬆的深色土
     [...BUDS.map(([x,z])=>[x,z,1.55]),[...SHY,2.2]].forEach(([x,z,r])=>{const [a,b]=at(x,z),g=q.createRadialGradient(a,b,r*s*0.55,a,b,r*s);g.addColorStop(0,'rgba(92,70,82,.95)');g.addColorStop(0.75,'rgba(92,70,82,.75)');g.addColorStop(1,'rgba(92,70,82,0)');q.fillStyle=g;q.beginPath();q.arc(a,b,r*s,0,7);q.fill();});
     for(let i=0;i<900;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*W/2;q.fillStyle=['rgba(190,214,170,.35)','rgba(60,90,86,.3)','rgba(214,220,190,.25)'][i%3];q.beginPath();q.arc(W/2+Math.cos(a)*r,W/2+Math.sin(a)*r,1+rnd()*1.8,0,7);q.fill();}});
   const g=new T.CircleGeometry(EDGE+0.1,72),o=flat(mesh(g,new T.MeshStandardMaterial({map:t,roughness:0.97}),0,0,0,scene));o.rotation.x=-Math.PI/2;o.receiveShadow=true;
   // 盆子：外牆一圈、上緣一圈（雲橋那邊有缺口）
   mesh(new T.LatheGeometry([[EDGE+0.05,-0.05],[EDGE+0.35,-0.1],[EDGE+0.2,-1.5],[14.6,-1.7],[13.6,-5],[12.0,-8.6],[11.4,-9],[0.1,-9]].map(([x,y])=>new T.Vector2(x,y)),80),clay,0,0,0,still);
   const gap=0.118,rim=mesh(new T.LatheGeometry([[15.35,-0.4],[15.35,0.42],[15.5,0.6],[16.3,0.6],[16.5,0.42],[16.5,-1.35],[16.3,-1.55],[15.0,-1.6]].map(([x,y])=>new T.Vector2(x,y)),110,gap,Math.PI*2-gap*2),new T.MeshStandardMaterial({color:0xd48e69,roughness:0.92,side:T.DoubleSide}),0,0,0,scene);rim.receiveShadow=true;
   [-1,1].forEach(s=>{const a=gap*s,x=Math.sin(a)*15.93,z=Math.cos(a)*15.93,p=rbox(0.42,1.0,1.36,M(0xd48e69),x,-0.35,z,still,0.18);p.rotation.y=a;});
   for(let i=0;i<34;i++){const a=0.3+i*0.166,r=14.9+(i%3)*0.18,c=sph(0.42+((i*7)%5)*0.09,i%3?moss:mossL,Math.sin(a)*r,0.02,Math.cos(a)*r,still,12);c.scale.y=0.6;}
   [[0,-9.6,0,8],[-6.5,-9.4,4,5.8],[6.5,-9.5,-4,5.8],[4,-9.7,7,5.2],[-5,-9.7,-6.5,5.4]].forEach(([x,y,z,r])=>{const c=flat(sph(r,B.cloudM,x,y,z,scene,18));c.scale.y=0.36;});}
  // 踏腳石：從雲橋到中間，再繞一圈，通到每一叢
  {const L=[];for(let z=13.2;z>4.4;z-=0.92)L.push([Math.sin(z*1.7)*0.28,z]);for(let i=0;i<26;i++){const a=i*0.2417;L.push([Math.sin(a)*4.55,SHY[1]+Math.cos(a)*4.55]);}
   for(const [x,z] of [...BUDS,[HOUSE[0]+2.2,HOUSE[1]-0.6],[POND[0]-1.6,POND[1]+1.2],[0,-12]]){const d=Math.hypot(x,z-SHY[1]);for(let r=5.5;r<d-1.75;r+=0.92)L.push([x/d*r+Math.sin(r*3)*0.12,SHY[1]+(z-SHY[1])/d*r]);}
   const im=new T.InstancedMesh(new T.CylinderGeometry(0.36,0.42,0.09,9),new T.MeshStandardMaterial({color:0xffffff,roughness:0.95}),L.length);L.forEach(([x,z],i)=>{const s=0.82+((i*5)%4)*0.1;im.setMatrixAt(i,m4.compose(v1.set(x,0.02,z),q0.setFromAxisAngle(v2.set(0,1,0),i),v2.set(s,1,s*0.9)));im.setColorAt(i,c1.setHex([0xc3c6d6,0xb4b8cb,0xd0d0da][i%3]));});q0.identity();im.receiveShadow=true;scene.add(im);}

  /* ---------- 五種燈芽：蓋在 p 裡（n＝幾株），回傳 set(k,t)：k＝打開多少（0 合起來、1 全開） ---------- */
  const GEO={};for(const k in SHAPE)GEO[k]=bloom(T,SHAPE[k].A,SHAPE[k].B,SHAPE[k]);
  const headOf=(k,p,x,y,z,s,m)=>{const o=mesh(GEO[k],m,x,y,z,p);o.scale.setScalar(s);o.castShadow=false;return o;};
  const tube=(L,r0,m,p,seg=12)=>{const o=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(L.map(a=>new T.Vector3(...a))),seg,r0,7),m,0,0,0,p);return o;};
  const leafG=(()=>{const s=new T.Shape();s.moveTo(0,0);s.quadraticCurveTo(0.17,0.3,0.1,0.62);s.quadraticCurveTo(0.05,0.8,0,0.88);s.quadraticCurveTo(-0.05,0.8,-0.1,0.62);s.quadraticCurveTo(-0.17,0.3,0,0);const g=new T.ExtrudeGeometry(s,{depth:0.02,bevelEnabled:false,curveSegments:8}),a=g.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i),x=a.getX(i);a.setZ(i,a.getZ(i)+y*y*0.62+Math.abs(x)*0.5);}g.computeVertexNormals();return g;})();
  const leaves=(p,n,s,m=stem,r=0.1)=>{for(let i=0;i<n;i++){const a=i*Math.PI*2/n+0.4,o=mesh(leafG,i%2?m:stemL,Math.sin(a)*r,0,Math.cos(a)*r,p);o.rotation.y=a;o.scale.setScalar(s*(0.85+(i%3)*0.13));}};
  const PLANT={
    bell(p,n,S){const m=petal(T),heads=[],b=group(p,0,0,0);for(let i=0;i<n;i++){const a=i*Math.PI*2/n+0.5,r=n>1?0.42:0,g=group(b,Math.sin(a)*r,0,Math.cos(a)*r,a),h=1.35+(i%3)*0.16;tube([[0,0,0],[0,h*0.62,-0.04],[0,h,0.2],[0,h*0.94,0.62],[0,h*0.8,0.82]],0.025,stem,g,18);leaves(g,2,1.0,stem,0.06);
        [[h*0.99,0.3],[h*0.95,0.58],[h*0.8,0.83]].forEach(([y,z],j)=>{const q=group(p,0,0,0);q.position.set(Math.sin(a)*(r+z),y-0.05,Math.cos(a)*(r+z));q.rotation.y=a;const o=headOf('bell',q,0,0,0,1.35-j*0.13,m);flat(sph(0.05,stemL,0,0,0,q,8));heads.push({q,o,i:i*3+j});});}Sky.bake(T,b);
      return (k,t)=>{m.emissiveIntensity=0.05+k*0.6;for(const h of heads){h.o.morphTargetInfluences[0]=k;h.q.rotation.x=Math.sin(t*1.3+h.i)*0.07*(0.3+k);h.q.rotation.z=Math.sin(t*1.1+h.i*1.7)*0.08*(0.3+k);}};},
    tulip(p,n,S){const m=petal(T),heads=[],b=group(p,0,0,0),core=new T.MeshStandardMaterial({color:0xfff2c8,emissive:0xffd890,emissiveIntensity:0,roughness:0.5});for(let i=0;i<n;i++){const a=i*2.399+0.3,r=n>1?0.18+Math.sqrt(i)*0.31:0,x=Math.sin(a)*r,z=Math.cos(a)*r,h=0.66+((i*3)%5)*0.13;tube([[x*0.75,0,z*0.75],[x*0.85,h*0.5,z*0.85],[x,h,z]],0.028,stem,b,8);if(i%2===0){const l=group(b,x*0.75,0,z*0.75,a);leaves(l,2,0.85,stem,0.04);}const q=group(p,x,h,z),o=headOf('tulip',q,0,0,0,1.3,m);flat(sph(0.085,core,0,0.2,0,q,10));const f=i<3||n===1?face(q,0,0.2,0,0.2,0.27):null;heads.push({q,o,f,i});}Sky.bake(T,b);
      return (k,t,dt)=>{m.emissiveIntensity=0.05+k*0.55;core.emissiveIntensity=k*1.3;for(const h of heads){h.o.morphTargetInfluences[0]=k;h.q.rotation.x=Math.sin(t*1.1+h.i)*0.05;h.q.rotation.z=Math.sin(t*0.9+h.i*2)*0.05;if(h.f){h.f.r(0.185+k*0.15);h.f.open(k>0.75);h.f.look(dt);}}};},
    puff(p,n,S){const w=new T.MeshStandardMaterial({color:0xfffbe8,emissive:0xffeeb8,emissiveIntensity:0,roughness:0.9}),core=new T.MeshStandardMaterial({color:0xffe2a0,emissive:0xffd27a,emissiveIntensity:0,roughness:0.6}),heads=[],b=group(p,0,0,0);for(let i=0;i<n;i++){const a=i*2.399,r=n>1?0.12+Math.sqrt(i)*0.42:0,x=Math.sin(a)*r,z=Math.cos(a)*r,h=0.85+((i*2)%4)*0.2;tube([[x*0.7,0,z*0.7],[x*0.8,h*0.5,z*0.8+0.04],[x,h,z]],0.026,stem,b,8);leaves(b,i?0:6,0.62,stem,0.12);
        const q=group(p,x,h,z),fl=group(q,0,0,0),N=46;fl.userData.move=true;for(let j=0;j<N;j++){const y=1-(j+0.5)/N*2,s=Math.sqrt(1-y*y),u=j*2.399;v1.set(Math.cos(u)*s,y,Math.sin(u)*s);const l=flat(cyl(0.004,0.003,0.27,w,0,-0.135,0,fl,3));l.position.copy(v1).multiplyScalar(0.18);l.quaternion.setFromUnitVectors(v2.set(0,1,0),v1);const d=flat(sph(0.021,w,v1.x*0.34,v1.y*0.34,v1.z*0.34,fl,5));void d;}Sky.bake(T,fl);
        flat(sph(0.12,core,0,0,0,q,14));const f=i<2||n===1?face(q,0,-0.01,0,0.13,0.2):null;heads.push({q,fl,f,i});}Sky.bake(T,b);
      return (k,t,dt)=>{w.emissiveIntensity=0.04+k*0.62;core.emissiveIntensity=0.05+k*0.75;for(const h of heads){const s=0.36+k*0.72+Math.sin(t*1.6+h.i)*0.015*k;h.fl.scale.setScalar(s);h.q.rotation.z=Math.sin(t*0.9+h.i)*0.07;h.q.rotation.x=Math.sin(t*0.7+h.i*2)*0.05;if(h.f){h.f.open(k>0.75);h.f.look(dt);}}};},
    cap(p,n,S){const m=petal(T),st=M(0xfbf0dc,0.8),heads=[],b=group(p,0,0,0);st.emissive.setHex(0xffd9a0);for(let i=0;i<n;i++){const a=i*2.399+0.9,r=n>1?0.05+Math.sqrt(i)*0.44:0,x=Math.sin(a)*r,z=Math.cos(a)*r,h=[0.86,0.52,0.66,0.38,0.46][i%5],s=[1.5,1.05,1.2,0.8,0.9][i%5];const q=group(p,x,0,z);mesh(new T.LatheGeometry([[0.01,0],[0.17,0.01],[0.17,0.1],[0.12,0.35],[0.1,1]].map(([u,v])=>new T.Vector2(u*s*0.95,v*h)),18),st,0,0,0,q);const o=headOf('cap',q,0,h,0,s,m),dots=group(q,0,h,0);for(let j=0;j<5;j++){const u=j*1.2566,d=flat(sph(0.036*s,st,Math.sin(u)*0.2*s,0.185*s,Math.cos(u)*0.2*s,dots,8));d.scale.y=0.5;}const f=i<3||n===1?face(q,0,h*0.46,0,0.155*s*0.95,0.23*s):null;heads.push({q,o,f,dots,i,h,s});}
      return (k,t,dt)=>{m.emissiveIntensity=0.05+k*0.5;st.emissiveIntensity=k*0.28;for(const h of heads){h.o.morphTargetInfluences[0]=k;h.o.position.y=h.h+Math.sin(t*1.2+h.i)*0.012*k;h.dots.scale.set(0.35+k*0.65,1+(1-k)*0.55,0.35+k*0.65);if(h.f){h.f.open(k>0.75);h.f.look(dt);}}};},
    star(p,n,S){const m=petal(T),core=new T.MeshStandardMaterial({color:0xfff0b0,emissive:0xffe08a,emissiveIntensity:0,roughness:0.5}),heads=[],b=group(p,0,0,0);for(let i=0;i<n;i++){const a=i*2.399+1.2,r=n>1?0.14+Math.sqrt(i)*0.36:0,x=Math.sin(a)*r,z=Math.cos(a)*r,h=0.4+((i*3)%4)*0.13;tube([[x*0.7,0,z*0.7],[x*0.8,h*0.6,z*0.8],[x,h,z]],0.022,stem,b,8);if(i%2===0){const l=group(b,x*0.7,0,z*0.7,a);leaves(l,3,0.46,stem,0.04);}const q=group(p,x,h,z,a);q.rotation.order='YXZ';const o=headOf('star',q,0,0,0,1.15,m);const c=flat(sph(0.1,core,0,0.09,0,q,12));heads.push({q,o,c,i});}Sky.bake(T,b);
      return (k,t)=>{m.emissiveIntensity=0.05+k*0.55;core.emissiveIntensity=k*1.2;for(const h of heads){h.o.morphTargetInfluences[0]=k;h.c.scale.setScalar(0.4+k*0.6);h.q.rotation.x=0.1+k*(0.38+Math.sin(t*0.9+h.i)*0.06);h.q.rotation.z=Math.sin(t*0.8+h.i*2)*0.06;}};}};
  let DT=0.016;tick.unshift(dt=>{DT=dt;});
  const TINT=[0xfff0d0,0xffd0c8,0xfff4d8,0xffd8b0,0xcfe8ff],buds=BUDS.map(([x,z],i)=>{const g=group(live,x,0,z,i*0.9),f=PLANT[KINDS[i]](g,[3,6,4,5,7][i],1),p=pool(x,z,6.4,TINT[i]),h=halo(g,0,0.95,0,3.4);for(let j=0;j<11;j++){const a=j*0.571+i,o=sph(0.13+((j*3)%4)*0.03,stone,x+Math.sin(a)*1.3,0.04,z+Math.cos(a)*1.3,still,8);o.scale.y=0.72;}
    g.traverse(o=>{o.userData.spot='bud'+i;});box(x,z,0.92,0.92,1.5);const o=lamp(x,z,(k,t)=>{f(k,t,DT);p.material.opacity=k*0.55;h.material.opacity=k*0.42;},0);o.bud=true;o.g=g;return o;});

  /* ---------- 中間：不敢亮的那一盞。大葉子把自己包起來 ---------- */
  const shy={k:0.22,goal:0.22,lit:0,litGoal:0,g:group(live,SHY[0],0,SHY[1]),slow:2.4};
  {const g=shy.g;for(let j=0;j<15;j++){const a=j*0.4189,o=sph(0.15+((j*3)%4)*0.035,stone,SHY[0]+Math.sin(a)*1.82,0.04,SHY[1]+Math.cos(a)*1.82,still,8);o.scale.y=0.72;}
   const lm=new T.MeshStandardMaterial({vertexColors:true,roughness:0.75,side:T.DoubleSide,emissive:0xffcf80,emissiveIntensity:0}),L=[];
   const mk=(s,c)=>bloom(T,[[0.06,0],[0.5,0.08],[0.68,0.45],[0.58,0.95],[0.3,1.4],[0.02,1.72]].map(([x,y])=>[x*s,y*s]),[[0.06,0],[0.6,0.03],[1.02,0.2],[1.3,0.42],[1.5,0.5],[1.62,0.42]].map(([x,y])=>[x*s,y*s]),{arc:1.75,lift:0.16,c,seg:14});
   const gA=mk(1.0,[0x4f8a78,0x8fd09a]),gB=mk(0.9,[0x5f9c80,0xc4e6a0]);for(let i=0;i<8;i++){const o=mesh(i%2?gB:gA,lm,0,0.02,0,g);o.rotation.y=i*Math.PI/4+0.2;L.push(o);}
   const bm=new T.MeshStandardMaterial({color:0xffe9bd,emissive:0xffd890,emissiveIntensity:0,roughness:0.45}),q=group(g,0,0.5,0);tube([[0,-0.4,0],[0.02,0.05,0],[0,0.16,0]],0.04,stem,q,6);const b=flat(sph(0.3,bm,0,0.42,0,q,26));b.scale.y=1.08;const cap=mesh(new T.LatheGeometry([[0.01,0.12],[0.1,0.1],[0.24,0.0],[0.3,-0.1],[0.27,-0.1],[0.01,-0.02]].map(([x,y])=>new T.Vector2(x,y)),20),stemL,0,0.7,0,q);cap.castShadow=false;tube([[0,0.8,0],[0.02,0.9,0],[0.1,0.96,0]],0.02,stemL,q,6);
   const f=face(q,0,0.42,0,0.315,0.42),h=halo(g,0,0.95,0,5),p=pool(...SHY,11,0xfff0d0),li=new T.PointLight(0xffd9a0,0,15,1.6);li.position.set(SHY[0],1.5,SHY[1]);scene.add(li);
   g.traverse(o=>{o.userData.spot='shy';});box(...SHY,1.15,1.15,1.9);
   tick.push((dt,t)=>{const s=shy;s.k+=(s.goal-s.k)*Math.min(1,dt*s.slow);s.lit+=(s.litGoal-s.lit)*Math.min(1,dt*1.3);L.forEach((o,i)=>{o.morphTargetInfluences[0]=Math.max(0,Math.min(1,s.k*(i%2?0.86:1)+Math.sin(t*1.1+i*1.3)*0.012));});
     q.position.y=0.26+s.k*0.36;q.rotation.z=Math.sin(t*0.9)*0.05*(0.3+s.k);q.scale.setScalar(0.72+s.k*0.42);bm.emissiveIntensity=s.lit*1.05;lm.emissiveIntensity=s.lit*0.09;h.material.opacity=s.lit*0.55;p.material.opacity=s.lit*0.7;li.intensity=s.lit*24;f.open(s.lit>0.55&&s.k>0.5);f.look(dt);});}

  /* ---------- 島邊的大燈花：彎彎地垂下來，像路燈 ---------- */
  const FD=[],bigs=[];
  const stalk=(x,z,h,lean,s,p,far=0)=>{const a=Math.atan2(-x,-z),g=group(p||scene,x,0,z,a+far),b=group(g,0,0,0);tube([[0,-0.1,0],[0.05,h*0.4,-0.2],[0,h*0.86,0.05],[0,h,lean*0.45],[0,h*0.95,lean*0.85],[0,h*0.86,lean]],0.085*s,stem,b,26);leaves(b,4,1.9*s,stem,0.12);[0.34,0.6].forEach((k,i)=>{const l=mesh(leafG,stemL,0.02,h*k,-0.12,b);l.rotation.set(0.5,i?2.2:-1.6,0);l.scale.setScalar(0.9*s);});Sky.bake(T,b);
    const m=petal(T,true),q=group(g,0,h*0.86,lean),o=headOf('big',q,0,0,0,s*1.05,m),c=new T.MeshStandardMaterial({color:0xfff0c0,emissive:0xffdf9a,emissiveIntensity:1,roughness:0.5});c.userData.keep=true;flat(sph(0.24*s,c,0,-0.55*s,0,q,16));const hl=halo(q,0,-0.7*s,0,5.2*s),w=q.getWorldPosition(new T.Vector3()),pl=pool(w.x,w.z,7*s);
    const L=lamp(w.x,w.z,(k,t)=>{m.emissiveIntensity=0.05+k*0.5;c.emissiveIntensity=k*1.1;o.morphTargetInfluences[0]=k;q.rotation.x=Math.sin(t*0.7+x)*0.05;q.rotation.z=Math.sin(t*0.6+z)*0.06;hl.material.opacity=k*0.5*L.F.op;pl.material.opacity=k*0.42;},0.5);return {g,L,x,z,w};};
  for(const [d,h,lean,s] of [[52,5.4,2.0,1.0],[112,5.9,2.1,1.1],[147,4.9,1.7,0.92],[213,5.6,2.0,1.02],[256,5.0,1.8,0.95],[308,5.7,2.1,1.05]]){const a=d*Math.PI/180,o=stalk(Math.sin(a)*13.9,Math.cos(a)*13.9,h,lean,s);o.L.big=true;box(o.x,o.z,0.3,0.3,3);o.F=o.L.F=Sky.fader(T,o.g);FD.push(o);bigs.push(o.L);}

  /* ---------- 提燈屋：Wick 住在一盞舊提燈裡 ---------- */
  const houseG=group(scene,HOUSE[0],0,HOUSE[1],1.95),glass=new T.MeshStandardMaterial({color:0xffe3a8,emissive:0xffc468,emissiveIntensity:0.9,roughness:0.35});glass.userData.keep=true;
  {const g=houseG,met=M(0x7c6f9c,0.6),metD=M(0x5f5480,0.6),hex=(a,b,h,m,y)=>{const o=cyl(a,b,h,m,0,y,0,g,6);o.rotation.y=Math.PI/6;return o;};hex(2.05,2.2,0.3,metD,0);hex(1.85,2.0,0.22,met,0.3);const gl=hex(1.55,1.62,2.0,glass,0.52);gl.castShadow=true;hex(1.95,1.8,0.2,met,2.5);hex(1.0,2.15,0.95,metD,2.7);hex(0.62,0.72,0.42,met,3.65);hex(0.25,0.8,0.4,metD,4.05);const ring=mesh(new T.TorusGeometry(0.42,0.06,10,28),brass,0,4.8,0,g);ring.rotation.y=0.4;
   for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6;cyl(0.075,0.085,2.05,met,Math.sin(a)*1.68,0.5,Math.cos(a)*1.68,g,8);sph(0.11,brass,Math.sin(a)*2.02,2.74,Math.cos(a)*2.02,g,10);}
   const s=new T.Shape();s.moveTo(-0.46,0);s.lineTo(-0.46,0.95);s.absarc(0,0.95,0.46,Math.PI,0,true);s.lineTo(0.46,0);s.closePath();const d=group(g,0,0.52,1.36);mesh(new T.ExtrudeGeometry(s,{depth:0.12,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:2}),wood,0,0,0,d);sph(0.05,brass,0.3,0.72,0.18,d,10);{const c=flat(cyl(0.15,0.15,0.03,glass,0,0,0,d,18));c.rotation.x=Math.PI/2;c.position.set(0,1.0,0.16);}
   rbox(1.3,0.16,0.55,stone,0,0.32,1.85,g,0.05);rbox(1.5,0.16,0.7,stone,0,0.12,2.15,g,0.05);
   // 窗簾和窗格
   for(const i of [1,2,4,5]){const a=i*Math.PI/3,w=group(g,Math.sin(a)*1.4,1.5,Math.cos(a)*1.4,a);rbox(1.45,0.05,0.05,met,0,0,0,w,0.01);rbox(0.05,1.9,0.05,met,0,-0.95,0,w,0.01);}
   [[1.3,2.95,1.0,0.5],[-1.2,3.0,0.9,0.42],[0.2,3.35,-1.1,0.5],[-0.9,3.2,-1.0,0.36]].forEach(([x,y,z,r])=>{const o=sph(r,mossL,x,y-0.12,z,g,12);o.scale.y=0.45;});
   houseG.userData.h=halo(g,0,1.6,0,6.4);box(...HOUSE,1.85,1.85,4.4);
   const pl=pool(HOUSE[0]+1.1,HOUSE[1]-0.4,9),win=lamp(...HOUSE,k=>{glass.emissiveIntensity=0.05+k*0.95;houseG.userData.h.material.opacity=k*0.4*(houseG.userData.F?.op??1);pl.material.opacity=k*0.5;});win.house=true;}
  Sky.bake(T,houseG);

  /* ---------- 門口的小地方：睡覺的墊子、鬧鐘、燈籽罐 ---------- */
  {const g=group(still,-8.6,0,9.0,0.75),c=sph(0.95,M(0xb9a6d8),0,0.2,0,g,26);c.scale.set(1,0.34,0.95);const p=sph(0.42,M(0xfbf4e2),-0.05,0.5,-0.5,g,18);p.scale.set(1.15,0.55,0.7);const b=sph(0.8,M(0x8fa6d6),0.08,0.36,0.42,g,24);b.scale.set(1.05,0.34,0.72);for(let i=0;i<5;i++){const o=sph(0.06,M(0xffe6a8),-0.45+i*0.24,0.6-Math.abs(i-2)*0.03,0.55+(i%2)*0.12,g,8);o.scale.y=0.4;}box(-8.6,9.0,0.85,0.85,0.7);}
  {const x=-6.6,z=10.4,g=group(scene,x,0,z,0.45),c=M(0xe39a86,0.5),d=group(g,0,0.5,0);const b=mesh(new T.CylinderGeometry(0.42,0.42,0.26,30),c,0,0,0,d);b.rotation.x=Math.PI/2;const t=canvasTex(128,128,q=>{q.fillStyle='#fbf4e2';q.beginPath();q.arc(64,64,62,0,7);q.fill();q.strokeStyle='#5a4038';q.lineCap='round';q.lineWidth=4;for(let i=0;i<12;i++){const a=i*Math.PI/6;q.beginPath();q.moveTo(64+Math.sin(a)*50,64-Math.cos(a)*50);q.lineTo(64+Math.sin(a)*(i%3?55:44),64-Math.cos(a)*(i%3?55:44));q.stroke();}q.lineWidth=6;q.beginPath();q.moveTo(64,64);q.lineTo(64,24);q.moveTo(64,64);q.lineTo(64+Math.sin(4.189)*26,64-Math.cos(4.189)*26);q.stroke();q.lineWidth=4;[44,84].forEach(x=>{q.beginPath();q.arc(x,80,8,0.3,Math.PI-0.3);q.stroke();});});
   flat(mesh(new T.CircleGeometry(0.37,30),new T.MeshStandardMaterial({map:t,roughness:0.8}),0,0,0.135,d));[-0.26,0.26].forEach(a=>{const l=cyl(0.045,0.035,0.2,brass,0,0,0,d,8);l.position.set(a,-0.44,0);l.rotation.z=a*1.2;const e=sph(0.13,brass,a,0.42,0,d,14);e.scale.y=0.75;});
   const hat=group(d,0.03,0.38,0);hat.rotation.z=-0.2;mesh(new T.ConeGeometry(0.24,0.5,18),M(0x7a6bb0),0,0.24,0,hat);const br=mesh(new T.TorusGeometry(0.23,0.05,8,22),M(0xfbf4e2),0,0.02,0,hat);br.rotation.x=Math.PI/2;sph(0.075,M(0xfbf4e2),0,0.5,0,hat,10);
   tick.push((dt,t)=>{const k=1+Math.sin(t*1.5)*0.03;d.scale.set(1/k,k,1);d.rotation.z=Math.sin(t*0.75)*0.03;});box(x,z,0.38,0.34,0.9);spot('clock',g,[x+1.05,z-0.6],1.05,1.75);}
  const jarS=[];{const x=-5.9,z=4.9,g=group(scene,x,0,z);const s=cyl(0.42,0.5,0.52,wood,0,0,0,g,14);void s;cyl(0.36,0.36,0.02,M(0xd9b98a),0,0.52,0,g,14);
   const gm=new T.MeshStandardMaterial({color:0xdcecff,transparent:true,opacity:0.26,roughness:0.08,side:T.DoubleSide});flat(mesh(new T.LatheGeometry([[0.01,0],[0.24,0.0],[0.31,0.08],[0.33,0.3],[0.27,0.48],[0.19,0.56],[0.19,0.64],[0.23,0.67]].map(([a,b])=>new T.Vector2(a,b)),26),gm,0,0.54,0,g));const rg=mesh(new T.TorusGeometry(0.2,0.025,8,24),brass,0,1.12,0,g);rg.rotation.x=Math.PI/2;
   for(let i=0;i<12;i++){const a=i*2.399,r=0.06+(i%4)*0.05,m=new T.MeshStandardMaterial({color:0xfff0b8,emissive:[0xffe08a,0xffc6a0,0xcfe6ff][i%3],emissiveIntensity:1,roughness:0.4}),o=flat(sph(0.045,m,Math.cos(a)*r,0.62+(i%5)*0.07,Math.sin(a)*r,g,8));o.scale.y=1.3;jarS.push({o,m,y:o.position.y,i});}
   const h=halo(g,0,0.85,0,1.7),L=lamp(x,z,(k,t)=>{for(const e of jarS){const u=0.5+Math.sin(t*1.3+e.i*0.9)*0.5;e.m.emissiveIntensity=(0.25+u*1.1)*k;e.o.position.y=e.y+Math.sin(t*0.8+e.i)*0.015;}h.material.opacity=k*(0.35+Math.sin(t*1.3)*0.08);});void L;box(x,z,0.4,0.4,1.2);spot('jar',g,[x+0.75,z-1.05],1.05,1.75);}

  /* ---------- 小物：號碼牌、大澆水壺、星星水塘 ---------- */
  let tag107=null;{const x=-11.3,z=-6.4,a=1.05,g=group(scene,x,0,z,a),s=group(g,0,0,0);[-1.55,1.55].forEach(u=>{cyl(0.07,0.09,1.45,woodD,u,0,0,s,8);sph(0.1,wood,u,1.5,0,s,10);});tube([[-1.55,1.32,0],[-0.8,1.18,0],[0,1.13,0],[0.8,1.18,0],[1.55,1.32,0]],0.02,M(0xd9c7a0),s,18);Sky.bake(T,s);
   ['105','106','107','108','109'].forEach((n,i)=>{const u=-1.12+i*0.56,q=group(g,u,1.15+Math.abs(i-2)*0.03,0),t=canvasTex(96,112,c=>{c.fillStyle='#d8b27a';c.fillRect(0,0,96,112);c.strokeStyle='#a9794f';c.lineWidth=6;c.strokeRect(4,4,88,104);c.fillStyle='#5a4038';c.font='700 38px "Noto Sans TC",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(n,48,n==='107'?46:58);if(n==='107'){c.font='700 17px "Noto Sans TC",sans-serif';c.fillText('旁邊那個',48,76);c.fillText('叫 Lulu',48,96);}});
     cyl(0.008,0.008,0.14,woodD,0,-0.14,0,q,4);rbox(0.4,0.46,0.045,wood,0,-0.6,0,q,0.03);flat(mesh(new T.PlaneGeometry(0.36,0.42),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,-0.37,0.026,q));tick.push((dt,tm)=>{q.rotation.x=Math.sin(tm*1.1+i)*0.06;q.rotation.z=Math.sin(tm*0.9+i*1.4)*0.04;});if(n==='107')tag107=q;});
   box(x,z,0.85,1.35,1.4);spot('tags',g,[x+1.75,z+1.0],1.15,1.95);}
  {const [x,z]=CAN,g=group(scene,x,0,z,-2.0),s=group(g,0,0,0),m=M(0x6fa3a8,0.45),mD=M(0x558a92,0.45);mesh(new T.LatheGeometry([[0.01,0],[0.98,0],[1.05,0.1],[0.98,1.3],[0.9,1.45],[0.82,1.45],[0.9,1.28],[0.01,1.2]].map(([a,b])=>new T.Vector2(a,b)),40),m,0,0,0,s);[0.22,1.12].forEach(y=>{const r=mesh(new T.TorusGeometry(1.03,0.05,8,40),mD,0,y,0,s);r.rotation.x=Math.PI/2;});
   tube([[0.9,0.42,0],[1.45,0.72,0],[1.85,1.3,0],[2.15,1.62,0]],0.12,m,s,14);{const r=cyl(0.3,0.13,0.22,brass,0,0,0,s,18);r.position.set(2.27,1.75,0);r.rotation.z=-0.78;}tube([[-0.85,1.3,0],[-1.45,1.45,0],[-1.6,0.95,0],[-1.35,0.45,0],[-0.95,0.3,0]],0.085,brass,s,20);tube([[0.7,1.42,0],[0.35,2.0,0],[-0.35,2.0,0],[-0.7,1.42,0]],0.07,brass,s,16);Sky.bake(T,s);
   const w=new T.MeshStandardMaterial({color:0xeaf2ff,emissive:0xcfe0ff,emissiveIntensity:0.8,roughness:0.2}),o=flat(mesh(new T.CircleGeometry(0.86,34),w,0,1.3,0,g));o.rotation.x=-Math.PI/2;const h=halo(g,0,1.5,0,3.2);h.material.color.setHex(0xcfe0ff);lamp(x,z,(k,t)=>{w.emissiveIntensity=0.1+k*(0.7+Math.sin(t*1.1)*0.12);h.material.opacity=k*0.4;});
   const dr=[];for(let i=0;i<3;i++){const d=flat(sph(0.05,w,0,0,0,g,8));dr.push(d);}tick.push((dt,t)=>dr.forEach((d,i)=>{const u=(t*0.45+i*0.33)%1;d.position.set(2.4+u*0.12,1.6-u*u*1.6,(i-1)*0.1);d.scale.setScalar(u>0.94?(1-u)*16:Math.min(1,u*6));}));
   box(x,z,1.0,1.0,1.7);col.push({x:x-0.62,z:z+1.65,hw:0.35,hd:0.5,h:1.4});spot('can',g,[x-1.9,z-0.35],1.1,2.55);}
  {const [x,z,r]=POND,g=group(scene,x,0,z),t=canvasTex(256,256,q=>{q.fillStyle='#22305e';q.fillRect(0,0,256,256);const k=q.createRadialGradient(128,128,10,128,128,128);k.addColorStop(0,'rgba(96,120,190,.75)');k.addColorStop(1,'rgba(40,56,110,.2)');q.fillStyle=k;q.fillRect(0,0,256,256);for(let i=0;i<70;i++){const a=i*2.399,d=Math.sqrt(i/70)*118;q.fillStyle=i%4?'rgba(255,246,214,.9)':'rgba(190,214,255,.9)';q.beginPath();q.arc(128+Math.cos(a)*d,128+Math.sin(a)*d,0.9+(i%5)*0.55,0,7);q.fill();}}),
     m=new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:0.85,roughness:0.12}),o=flat(mesh(new T.CircleGeometry(r,48),m,0,0.05,0,g));o.rotation.x=-Math.PI/2;o.receiveShadow=true;
   for(let i=0;i<19;i++){const a=i*0.3307,k=sph(0.27+((i*5)%4)*0.05,[stone,M(0x9a9fb8),stone][i%3],x+Math.sin(a)*(r+0.12),0.05,z+Math.cos(a)*(r+0.12),still,10);k.scale.y=0.62;}
   [[0.9,0.7,0.42],[-0.95,-0.5,0.36],[-0.5,1.2,0.3]].forEach(([a,b,s],i)=>{const l=mesh(new T.CylinderGeometry(s,s,0.03,20,1,false,0.35+i,5.7),stemL,x+a,0.08,z+b,still);l.castShadow=false;});
   const st=halo(g,0.25,0.16,-0.35,0.75),rip=[0,1].map(()=>{const k=flat(mesh(new T.RingGeometry(0.94,1,40),new T.MeshBasicMaterial({color:0xcfe0ff,transparent:true,opacity:0,depthWrite:false}),0.25,0.07,-0.35,g));k.rotation.x=-Math.PI/2;return k;});tick.push((dt,tm)=>{o.rotation.z=Math.sin(tm*0.12)*0.06;st.material.opacity=0.6+Math.sin(tm*2.3)*0.25;rip.forEach((k,i)=>{const u=(tm*0.22+i*0.5)%1;k.scale.setScalar(0.15+u*1.3);k.material.opacity=(1-u)*0.35;});});
   lamp(x,z,k=>{m.emissiveIntensity=0.35+k*0.5;});spot('pond',g,[x-r-1.0,z+1.2],1.25,1.2);}

  /* ---------- 花圃：每次上島可以種一顆燈籽，下次來就開花了。最多八株 ---------- */
  const beds=[],bedA=i=>(180+(i-3.5)*5.4)*Math.PI/180;
  for(let i=0;i<8;i++){const a=bedA(i),x=Math.sin(a)*12.7,z=Math.cos(a)*12.7,m=sph(0.42,soil,x,0.03,z,still,16);m.scale.y=0.45;beds.push({x,z,g:null,k:0,set:null});}
  {const rA=11.95,rB=13.4,a0=bedA(-0.62),a1=bedA(7.62);for(const r of [rA,rB])for(let i=0;i<9;i++){const a=a0+(a1-a0)*(i+0.5)/9,l=rbox((a1-a0)*r/9+0.04,0.24,0.13,i%2?wood:woodD,Math.sin(a)*r,0,Math.cos(a)*r,still,0.04);l.rotation.y=a;}for(const a of [a0,a1]){const l=rbox(0.13,0.26,rB-rA+0.13,woodD,Math.sin(a)*(rA+rB)/2,0,Math.cos(a)*(rA+rB)/2,still,0.04);l.rotation.y=a;}
   for(let i=0;i<8;i+=1)col.push({x:beds[i].x,z:beds[i].z,hw:0.6,hd:0.62,h:0.9});}
  const sprout=p=>{const g=group(p,0,0.1,0);cyl(0.018,0.022,0.2,stemL,0,0,0,g,6);[-1,1].forEach(s=>{const l=mesh(leafG,stemL,0,0.16,0,g);l.rotation.y=s*Math.PI/2;l.scale.setScalar(0.24);});const m=new T.MeshStandardMaterial({color:0xfff0b8,emissive:0xffe08a,emissiveIntensity:1,roughness:0.4}),b=flat(sph(0.055,m,0,0.27,0,g,10)),h=halo(g,0,0.27,0,0.9);void b;return (k,t)=>{m.emissiveIntensity=k*(0.9+Math.sin(t*2)*0.35);h.material.opacity=k*0.5;g.rotation.z=Math.sin(t*1.6)*0.08;};};
  const bedLamp=lamp(0,-12.5,(k,t)=>{for(const b of beds)if(b.set){b.k+=(1-b.k)*Math.min(1,DT*2);b.g.scale.setScalar(Math.max(0.05,b.k)*b.s);b.set(k,t,DT);if(b.p)b.p.material.opacity=k*0.32;}});
  // L＝每一格是哪一種（KINDS 的順序）、young＝最後一格是剛種下的小芽、now＝直接有（進島時）
  function plant(L,young,now){beds.forEach((b,i)=>{const y=young&&i===L.length-1,key=L[i]===undefined?'':L[i]+(y?'y':'');if(b.key===key)return;b.key=key;if(b.g){b.g.removeFromParent();b.p.removeFromParent();b.g=b.set=null;}if(!key)return;b.g=group(scene,b.x,0.12,b.z,Math.atan2(-b.x,-b.z));b.s=y?1.25:0.92;b.k=now?1:0;b.set=y?sprout(b.g):PLANT[KINDS[L[i]]](b.g,1,1);b.p=pool(b.x,b.z,2.6,TINT[L[i]]);b.g.traverse(o=>{o.userData.spot='bed';});});}

  /* ---------- 飄著的燈籽：平常幾顆，大家都亮起來的時候一起飛上天 ---------- */
  const seeds={amt:0.3,goal:0.3,burst:[]};{const N=36,X=90,geo=new T.SphereGeometry(0.05,8,6),mt=new T.MeshBasicMaterial({color:0xffe9a8,toneMapped:false,fog:false}),im=new T.InstancedMesh(geo,mt,N+X);im.frustumCulled=false;im.raycast=()=>{};scene.add(im);
   tick.push((dt,t)=>{seeds.amt+=(seeds.goal-seeds.amt)*Math.min(1,dt*0.8);for(let i=0;i<N;i++){const u=(t*(0.035+(i%5)*0.007)+i*0.618)%1,a=i*2.399+t*0.05,r=2.6+((i*7)%11)*1.02,on=i<N*seeds.amt?1:0,s=on*Math.min(1,u*8,(1-u)*5)*(0.7+Math.sin(t*2+i)*0.3);im.setMatrixAt(i,m4.compose(v1.set(Math.cos(a)*r+Math.sin(t*0.6+i)*0.4,0.4+u*6.5,Math.sin(a)*r),q0,v2.set(s,s*1.3,s)));}
     for(let i=0;i<X;i++){const e=seeds.burst[i];if(!e||e.t>=e.life){im.setMatrixAt(N+i,m4.makeScale(0,0,0));continue;}e.t+=dt;const k=Math.max(0,e.t),y=e.y+k*e.v+k*k*0.22,s=e.t<0?0:Math.min(1,k*3,(e.life-e.t)*1.2)*1.7;im.setMatrixAt(N+i,m4.compose(v1.set(e.x+Math.sin(k*0.9+i)*0.5*Math.min(1,k),y,e.z+Math.cos(k*0.7+i)*0.5*Math.min(1,k)),q0,v2.set(s,s*1.3,s)));}im.instanceMatrix.needsUpdate=true;});}
  const fly=(n=80,x,z)=>{seeds.burst=Array.from({length:n},(_,i)=>{const o=x===undefined?lamps[i%lamps.length]:{x,z},a=i*2.399,r=0.3+(i%5)*0.2;return {x:o.x+Math.cos(a)*r,y:0.7+(i%4)*0.3,z:o.z+Math.sin(a)*r,v:1.0+(i%6)*0.17,t:-(x===undefined?(i%lamps.length)*0.09+(i/lamps.length|0)*0.5:i*0.05),life:7+(i%4)};});};

  /* ---------- 奶泡雲：很高很遠，有一扇亮著的小窗 ---------- */
  const milk={g:group(scene,12.5,26,-62),k:0,goal:0};{const m=new T.MeshStandardMaterial({color:0xf6ead8,roughness:1,emissive:0xcdbfe0,emissiveIntensity:0.34,transparent:true,opacity:0,fog:false});[[0,0,0,3.6],[4,-0.7,0.5,2.7],[-4,-0.8,0.3,2.8],[1.9,1.9,-0.4,2.5],[-1.9,1.7,-0.3,2.4],[7,-1.4,0,1.7],[-7,-1.4,0,1.8]].forEach(([x,y,z,r])=>{const o=flat(sph(r,m,x,y,z,milk.g,20));o.scale.y=0.78;o.receiveShadow=false;});
   const w=new T.MeshBasicMaterial({color:0xffe2a0,transparent:true,opacity:0,toneMapped:false,fog:false}),o=group(milk.g,0.6,0.7,3.5),s=new T.Shape();s.moveTo(-0.42,-0.5);s.lineTo(-0.42,0.2);s.absarc(0,0.2,0.42,Math.PI,0,true);s.lineTo(0.42,-0.5);s.closePath();mesh(new T.ShapeGeometry(s),w,0,0,0,o).receiveShadow=false;const fr=new T.MeshBasicMaterial({color:0x9a7a5a,transparent:true,opacity:0,fog:false});[[0.07,1.1,0],[0.84,0.07,0]].forEach(([a,b])=>mesh(new T.PlaneGeometry(a,b),fr,0,0,0.02,o));const h=halo(o,0,0,0.4,4.6);milk.g.rotation.y=-0.16;milk.g.traverse(q=>{q.raycast=()=>{};q.castShadow=false;});
   tick.push((dt,t)=>{milk.k+=(milk.goal-milk.k)*Math.min(1,dt*0.9);milk.g.visible=milk.k>0.01;m.opacity=milk.k*0.92;w.opacity=fr.opacity=milk.k;h.material.opacity=milk.k*(0.6+Math.sin(t*1.7)*0.12);milk.g.position.y=26+Math.sin(t*0.3)*0.4;});}

  /* ---------- 草、小蘑菇、雲橋頭的拱門、島名牌、遠方的小鎮 ---------- */
  const free=(x,z)=>{const r=Math.hypot(x,z);return r<EDGE-1.2&&!(Math.abs(x)<1.1&&z>3)&&Math.hypot(x-SHY[0],z-SHY[1])>2.1&&Math.hypot(x-POND[0],z-POND[1])>POND[2]+0.5&&!col.some(b=>Math.abs(x-b.x)<b.hw+0.3&&Math.abs(z-b.z)<b.hd+0.3)&&!BUDS.some(([a,b])=>Math.hypot(x-a,z-b)<1.45);};
  {const g=new T.InstancedMesh(new T.ConeGeometry(0.055,0.36,4).translate(0,0.16,0),new T.MeshStandardMaterial({color:0xffffff,roughness:0.95}),320);let k=0,n=0;while(k<320&&n++<4000){const a=rnd()*6.283,r=Math.sqrt(rnd())*EDGE,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z))continue;const s=0.55+rnd()*0.7;g.setMatrixAt(k,m4.compose(v1.set(x,0,z),q0.setFromAxisAngle(v2.set(0,0,1),(rnd()-0.5)*0.5),v2.set(s,s,s)));g.setColorAt(k++,c1.setHex([0x7fae82,0x6fa07a,0x9cc494,0x86b58c][k%4]));}q0.identity();g.count=k;g.receiveShadow=true;scene.add(g);}
  // 草叢裡的小小燈：和大家一起開關
  {const N=46,geo=new T.SphereGeometry(0.06,8,6),mt=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:0.8,roughness:0.5});mt.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');};const im=new T.InstancedMesh(geo,mt,N),st=new T.InstancedMesh(new T.CylinderGeometry(0.008,0.012,0.22,4).translate(0,0.11,0),stem,N);let k=0,n=0;while(k<N&&n++<2000){const a=rnd()*6.283,r=5.2+rnd()*9,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z))continue;const s=0.8+rnd()*0.6;st.setMatrixAt(k,m4.compose(v1.set(x,0,z),q0,v2.set(1,s,1)));im.setMatrixAt(k,m4.compose(v1.set(x,0.24*s,z),q0,v2.set(s,s*0.9,s)));im.setColorAt(k++,c1.setHex([0xffe0a0,0xffc4b8,0xcfe6ff,0xe2d0ff][k%4]));}im.count=st.count=k;scene.add(im,st);lamp(0,6,(k,t)=>{mt.emissiveIntensity=0.05+k*(0.75+Math.sin(t*1.4)*0.12);});}
  const gateG=group(scene,0,0,0),gate=[-1,1].map(s=>{const g=group(gateG,s*2.7,0,13.4,-s*Math.PI/2),b=group(g,0,0,0);tube([[0,-0.1,0],[0,1.7,-0.12],[0,3.2,0.35],[0,3.7,1.1],[0,3.45,1.75]],0.075,stem,b,20);leaves(b,4,1.3,stem,0.1);Sky.bake(T,b);const m=petal(T,true),q=group(g,0,3.45,1.75),o=headOf('big',q,0,0,0,0.62,m),c=new T.MeshStandardMaterial({color:0xfff0c0,emissive:0xffdf9a,emissiveIntensity:1,roughness:0.5});c.userData.keep=true;flat(sph(0.15,c,0,-0.34,0,q,12));const h=halo(q,0,-0.4,0,2.6),p=pool(s*0.95,13.4,4.2);
    lamp(s*0.95,13.4,(k,t)=>{m.emissiveIntensity=0.05+k*0.5;c.emissiveIntensity=k*1.1;o.morphTargetInfluences[0]=k;q.rotation.x=Math.sin(t*0.8+s)*0.06;h.material.opacity=k*0.5*(FG?.op??1);p.material.opacity=k*0.4;});box(s*2.7,13.4,0.2,0.2,3);return g;});void gate;
  {const g=group(still,-4.4,0,12.2,0.3);cyl(0.06,0.08,1.25,woodD,0,0,0,g,8);rbox(1.4,0.58,0.08,wood,0,1.02,0,g,0.05);const t=canvasTex(256,96,q=>{q.fillStyle='#fbf4e2';q.fillRect(0,0,256,96);q.fillStyle='#5a4038';q.font='700 48px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('燈芽島',128,40);q.font='700 20px "Noto Sans TC",sans-serif';q.fillText('請小聲一點',128,78);});flat(mesh(new T.PlaneGeometry(1.26,0.48),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,1.31,0.045,g));box(-4.4,12.2,0.14,0.14,1.4);}
  var FG=null;   // 拱門變淡用（上面的燈會用到）
  B.bridge(new T.Vector3(3,-4.6,88),15.5);
  {const g=group(scene,4,-5,96);Sky.farTown(H,g);Sky.bake(T,g);g.traverse(o=>{o.castShadow=o.receiveShadow=false;});[[4.6,-1.6,1.9],[0.4,1.6,1.4],[-4.6,1.4,2.6],[-2.6,1.0,-4.2],[1.8,1.0,-6.4],[7.4,0.9,2.0],[-30,7.8,14]].forEach(([x,y,z],i)=>{const h=halo(g,x,y,z-1.4,i===6?7:3.2);h.material.opacity=0.75;});}
  for(let i=0;i<14;i++){const a=0.45+i*0.4,n=3+(i%3),x=Math.sin(a)*16.4,z=Math.cos(a)*16.4;tube([[x,0.35,z],[x*1.012,-0.8,z*1.012],[x*1.005,-0.4-n*0.62,z*1.005]],0.03,stem,still,8);}   // 盆子外面垂下來的藤
  {const im=new T.InstancedMesh(new T.SphereGeometry(0.11,8,6),new T.MeshBasicMaterial({color:0xffdf9a,toneMapped:false}),60);let k=0;const L=[];for(let i=0;i<14;i++){const a=0.45+i*0.4,n=3+(i%3);for(let j=0;j<n;j++)L.push([Math.sin(a)*16.62,-0.55-j*0.62,Math.cos(a)*16.62]);}L.forEach(p=>im.setMatrixAt(k++,m4.compose(v1.set(...p),q0,v2.set(1,1.2,1))));im.count=k;scene.add(im);lamp(0,16,v=>{im.material.color.setHex(0xffdf9a).multiplyScalar(0.15+v*0.85);});}

  /* ---------- 小泡抱著的小夜燈（跟著他走的光）---------- */
  const hold=nightlight(T,H,scene);hold.g.scale.setScalar(0.92);hold.k=1;hold.goal=1;const walkL=new T.PointLight(0xffd9a6,10,9,1.5);scene.add(walkL);const kept=seed(T,H,scene);kept.visible=false;
  Sky.bake(T,still);
  const FH=houseG.userData.F=Sky.fader(T,houseG);FG=Sky.fader(T,gateG);
  let snap=false,dim=0,dimGoal=0,bright=0.4;const topN=new T.Color(0x232a5c),botN=new T.Color(0xa58ed2),topD=new T.Color(0x0e1230),botD=new T.Color(0x2c2a52);B.hemi.color.setHex(0xc3ccff);B.hemi.groundColor.setHex(0x6d5c86);B.sun.position.set(-12,28,17);
  tick.push(dt=>{for(const o of FD)o.F.tick(dt,snap);FH.tick(dt,snap);FG.tick(dt,snap);snap=false;dim+=(dimGoal-dim)*Math.min(1,dt*1.5);const n=lamps.reduce((a,o)=>a+(o.bud||o.big?o.k:0),0)/11;bright+=(n-bright)*Math.min(1,dt*1.2);hold.k+=(hold.goal-hold.k)*Math.min(1,dt*3);hold.light(hold.k*(0.92+Math.sin(performance.now()*0.0014)*0.08));walkL.intensity=(hold.g.visible?11:6)*(1-dim)*Math.max(0.25,hold.k);});

  return {isle:true,id:'bud',zone:'ground',scene,over,col,spots,tick,items:null,buds,shy,hold,seed:kept,me,seeds,fly,plant,milk,
    start:new T.Vector3(0,0,21.7),seat:new T.Vector3(1.4,0,11.6),host:{x:0.9,z:8.4,ry:0,y:0,top:3.0},exit:new T.Vector3(0,0,24.5),chimney:null,
    // 每個人站的地方：greet＝Wick 在門口打瞌睡、host＝平常待的地方、shy／hostShy＝在不敢亮的那一盞前面、lamp＝小夜燈放下來的地方、duo／duoB／duoMe＝Wick、Lulu、小泡三個人說話、bed／hostBed＝花圃前面、mate＝Lulu 平常待的地方
    at:{greet:[1.0,8.2],host:[-3.0,3.4],shy:[1.95,2.9],hostShy:[-1.75,2.95],lamp:[0.1,0,2.35],via:[2.6,5.2],duo:[-1.9,5.4],duoB:[0.85,5.7],duoMe:[3.2,7.0],bed:[0,-10.6],mate:[3.4,2.2],bedAt:i=>[beds[i].x,beds[i].z],shyAt:SHY},
    // 小泡站的位置：燈芽的臉看著他，光也跟著他
    follow(p,h){me.copy(p);walkL.position.set(h?h.x:p.x,(h?h.y:0.9)+0.9,h?h.z:p.z);},
    // 全島的燈：n＝醒了幾叢。大燈花平常半開，每醒一叢就亮一點
    awake(L,now){buds.forEach((o,i)=>{o.goal=L.includes(i)?1:0;if(now)o.k=o.goal;});const n=L.length/5;for(const o of bigs){o.goal=0.32+n*0.58;if(now)o.k=o.goal;}seeds.goal=0.2+n*0.5;if(now)seeds.amt=seeds.goal;},
    // 大家都把眼睛閉起來（一盞一盞關）、一盞一盞亮回來（從中間往外）
    close(){dimGoal=1;[...lamps].sort((a,b)=>b.x*b.x+b.z*b.z-a.x*a.x-a.z*a.z).forEach((o,i)=>{o.was=o.goal;o.goal=0;o.wait=i*0.07;});hold.goal=0;seeds.goal=0;},
    openAll(){dimGoal=0;for(const o of lamps){o.goal=1;o.wait=0.35+Math.hypot(o.x-SHY[0],o.z-SHY[1])*0.17;}hold.goal=1;seeds.goal=1;},
    // 燈暗一點點（v＝暗下來），有人睡著的時候
    soft(v){dimGoal=v?0.5:0;for(const o of lamps){if(v){o.was=o.goal;o.goal*=0.4;}else o.goal=o.was??o.goal;o.wait=0;}},
    reset(){dimGoal=dim=0;for(const o of lamps)if(!o.bud){o.goal=o.k=1;o.wait=0;}hold.goal=hold.k=1;seeds.burst=[];milk.k=milk.goal=0;shy.slow=2.4;},
    tag(v){tag107.visible=v;},
    clamp(p,r){if(p.z>BRIDGE[0]-0.4&&Math.abs(p.x)<1.25||p.z>BRIDGE[0]+0.3){p.x=Math.max(-0.75,Math.min(0.75,p.x));p.z=Math.min(BRIDGE[1],p.z);return;}
      const d=Math.hypot(p.x,p.z)||1,o=EDGE-1.0-r*0.5;if(d>o&&!(Math.abs(p.x)<1.25&&p.z>10)){p.x*=o/d;p.z*=o/d;}
      const a=p.x-POND[0],b=p.z-POND[1],q=Math.hypot(a,b)||0.01,i=POND[2]+0.2+r;if(q<i){p.x=POND[0]+a/q*i;p.z=POND[1]+b/q*i;}},
    floor(x,z,zone,t){return z>BRIDGE[0]?-0.12+Math.sin(t*0.7+z*0.5)*0.05:0;},
    see(cam,p){const c=cam.position,near=(cx,cz)=>{const dx=c.x-p.x,dz=c.z-p.z,l=dx*dx+dz*dz||1,k=Math.min(1.05,((cx-p.x)*dx+(cz-p.z)*dz)/l);if(k<=0)return 99;return Math.hypot(p.x+dx*k-cx,p.z+dz*k-cz);};
      for(const o of FD)o.F.goal=near(o.x,o.z)<1.5||near(o.w.x,o.w.z)<1.7?0.1:1;FH.goal=near(...HOUSE)<2.6?0.12:1;
      const k=(13.4-p.z)/((c.z-p.z)||1);FG.goal=k>0.04&&k<1&&p.y+1+(c.y-p.y-1)*k<4.4&&Math.abs(p.x+(c.x-p.x)*k)<4.2?0:1;if(this.snap){this.snap=false;snap=true;}},
    // 這裡永遠是晚上：不管小鎮幾點，天空都是藍紫色，燈亮得越多，四周越暖
    env(E,night,cloudNight){B.env(E,1,cloudNight);B.sky(topN,botN,0.82);B.sky(topD,botD,dim*0.85);B.hemi.intensity=(0.9+bright*0.55)*(1-dim*0.62);B.sun.color.setHex(0xc9d4ff);B.sun.intensity=(0.95+bright*0.2)*(1-dim*0.6);scene.fog.near=60;B.cloudM.color.setHex(0x9a94cf);B.cloudM.emissiveIntensity=0.12*(1-dim*0.7);},
    season(){},quality:B.quality,dress(){}};}

/* ---------- 小鎮這一側：雲橋、遠方的燈芽島（叫醒大家以後，遠遠看也是亮的） ---------- */
export function gate(T,H,o){const {cyl,sph}=H,W={},gm=(c,e)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:e,roughness:0.6}),g=Sky.gate(T,H,{...o,a:GATE.a,far:FAR,sign:'往 燈芽島',island(b){cyl(9.9,9.6,1.5,0xd48e69,0,0.6,0,b,40);cyl(9.1,7.2,3.6,0xc97f5c,0,-2.9,0,b,36);cyl(9.2,9.2,0.2,0x7fa583,0,2.05,0,b,36);
    for(const full of [0,1]){const p=new T.Group();p.userData.move=true;b.add(p);W[full]=p;const L=[[-6.4,-3.6,4.4],[-3.2,5.2,5.0],[2.2,-6.6,4.6],[6.6,2.6,5.2],[0.4,0.6,2.2],[5.0,-3.4,2.6],[-5.6,2.0,2.4]];L.forEach(([x,z,h],i)=>{const c=[0xffd98a,0xffb7b0,0xffe9b8,0xbfe0ff][i%4],on=full||i<2;cyl(0.12,0.16,h,0x6f9f78,x,2.1,z,p,6);const s=sph(i<4?1.05:0.8,on?gm(c,1.1):0x8fae92,x,2.1+h,z,p,14);s.scale.y=full?0.86:1.1;});}
    cyl(1.3,1.4,2.2,gm(0xffd07a,0.9),-2.2,2.1,-2.6,b,6);cyl(0.2,1.8,1.5,0x5f5480,-2.2,4.3,-2.6,b,6);}});
  g.color=v=>{W[0].visible=!v;W[1].visible=!!v;};g.color(false);return g;}

/* ---------- Wick：用戴睡帽的麻糬版 Lulu 換色。帽子是夜空的藍紫色 ---------- */
const WICK={char_player_mochi:0xf3e8dc,char_player_mochi_3:0x6d5fa6};
export function dressWick(T,model){model.traverse(o=>{const c=WICK[o.name];if(!o.isMesh||c===undefined)return;const g=o.geometry=o.geometry.clone(),a=g.attributes.color,n=new Float32Array(a.count*3),k=new T.Color(c);let s=0;for(let i=0;i<a.count;i++)s+=(a.getX(i)+a.getY(i)+a.getZ(i))/3;s=s/a.count||1;
    for(let i=0;i<a.count;i++){const l=Math.min(1.15,(a.getX(i)+a.getY(i)+a.getZ(i))/3/s);n.set([k.r*l,k.g*l,k.b*l],i*3);}g.setAttribute('color',new T.BufferAttribute(n,3));});}
// 長長垂下來的白眉毛：掛在表情貼片的中心（正面 +z，眼睛大約在 y 0.08）
export function brows(T,{sph}){const g=new T.Group(),m=new T.MeshStandardMaterial({color:0xfffdf6,roughness:0.95,emissive:0xfff4e0,emissiveIntensity:0.12});[-1,1].forEach(s=>{[[0.085,0.19,0.036],[0.135,0.208,0.044],[0.19,0.2,0.045],[0.24,0.168,0.041],[0.277,0.115,0.034],[0.297,0.055,0.025]].forEach(([x,y,r])=>{const b=sph(r,m,s*x,y,0.025-x*x*0.55,g,10);b.scale.z=0.7;b.castShadow=false;});});return g;}

/* ---------- 平面的圖：星星水塘 ---------- */
export function drawPond(q,w,h,s){q.save();q.scale(w/320,h/220);const k=q.createLinearGradient(0,0,0,220);k.addColorStop(0,'#1d2450');k.addColorStop(1,'#5d5590');q.fillStyle=k;q.fillRect(0,0,320,220);
  // 水塘的邊邊是一圈石頭，水裡有星星
  q.fillStyle='#4d6b66';q.fillRect(0,0,320,220);q.save();q.beginPath();q.ellipse(160,112,138,90,0,0,7);q.clip();const g=q.createRadialGradient(160,100,10,160,110,140);g.addColorStop(0,'#46589e');g.addColorStop(1,'#1f2a5a');q.fillStyle=g;q.fillRect(0,0,320,220);
  for(let i=0;i<64;i++){const a=i*2.399,d=Math.sqrt(i/64),x=160+Math.cos(a)*d*132,y=112+Math.sin(a)*d*86;q.fillStyle=i%4?'rgba(255,246,214,.92)':'rgba(190,214,255,.95)';q.beginPath();q.arc(x,y,0.9+(i%5)*0.5,0,7);q.fill();}
  q.strokeStyle='rgba(207,224,255,.35)';q.lineWidth=1.5;[18,34,54].forEach(r=>{q.beginPath();q.ellipse(196,86,r,r*0.62,0,0,7);q.stroke();});
  if(s.bud>1){q.globalAlpha=0.9;q.fillStyle='#efe3d4';[[196,92,24],[172,97,17],[220,97,17],[184,82,15],[208,81,15]].forEach(([x,y,r])=>{q.beginPath();q.ellipse(x,y,r,r*0.7,0,0,7);q.fill();});q.globalAlpha=1;const l=q.createRadialGradient(197,90,1,197,90,24);l.addColorStop(0,'rgba(255,220,140,.9)');l.addColorStop(1,'rgba(255,220,140,0)');q.fillStyle=l;q.fillRect(170,64,54,54);q.fillStyle='#ffdf90';q.beginPath();q.moveTo(191,98);q.lineTo(191,88);q.arc(197,88,6,Math.PI,0);q.lineTo(203,98);q.closePath();q.fill();q.strokeStyle='#8a6a4a';q.lineWidth=1.4;q.beginPath();q.moveTo(197,82);q.lineTo(197,98);q.moveTo(191,91);q.lineTo(203,91);q.stroke();}
  else{const l=q.createRadialGradient(196,86,1,196,86,16);l.addColorStop(0,'rgba(255,226,150,1)');l.addColorStop(0.3,'rgba(255,220,140,.6)');l.addColorStop(1,'rgba(255,220,140,0)');q.fillStyle=l;q.fillRect(178,68,36,36);}
  q.restore();for(let i=0;i<26;i++){const a=i*0.2417;q.fillStyle=['#aeb2c4','#9a9fb8','#c3c6d6'][i%3];q.beginPath();q.ellipse(160+Math.cos(a)*142,112+Math.sin(a)*94,17+(i%3)*2,11+(i%2)*3,a,0,7);q.fill();}q.restore();}
