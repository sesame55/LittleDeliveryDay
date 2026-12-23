// 小小送貨日：奶泡雲（坐著小雲飛上去的那朵大雲，最後一座島）。
// 整座島是一朵奶泡做的雲，中間沉著一個很大的咖啡杯：小泡走過咖啡表面，腳下就會冒出白白的奶泡，走一圈就是一張拉花。
// 這裡只管長什麼樣子、哪裡走得過去、拉花怎麼畫；對話和文字在 data.js 的 MILK，流程（窗子、四張拉花、揮手）在 index.html 的「奶泡雲」區塊。
// 座標：雲的中心 (0,0)，地面高度約 0；+z 是小雲降落的地方，−z 的雲邊看得到底下的小鎮和每一座島。

import * as Sky from './skyland.js';
export {puff} from './skyland.js';   // 小雲的長相

const EDGE=14.4,CUP=[0,1.4,4.6],HOUSE=[-9.2,-4.4,2.55],SEAT=[1.4,-12.7],RACK=[9.3,-6.0],TABLE=[-4.9,-7.4],LADDER=[13.3,0.4];   // 雲的半徑、大杯子（x、z、咖啡的半徑）、杯子屋（x、z、半徑）、雲邊的小凹洞、拉花杯架、小桌子、舊繩梯
export const RACKS=8;   // 杯架放得下幾杯（第一杯是玩家自己畫了一半的那張）

/* ---------- 拉花：p＝外框的點（−1～1，y 往下），也就是玩家要走的亮點；d＝裡面咖啡色的線條；f＝不照外框塗滿、自己畫；sharp＝不要圓角 ---------- */
const FOAM='#fff6e6',CREMA='#a8703f';
const line=(q,w,...L)=>{q.lineWidth=w;q.beginPath();L.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.stroke();},dot=(q,x,y,r,e=1)=>{q.beginPath();q.ellipse(x,y,r,r*e,0,0,7);q.fill();};
const ring=(n,a,b,o=-Math.PI/2)=>Array.from({length:n*2},(_,i)=>{const r=i%2?b:a,t=o+i*Math.PI/n;return [Math.cos(t)*r,Math.sin(t)*r];});
export const ARTS={
  heart:{p:[[0,0.8],[-0.46,0.38],[-0.8,-0.08],[-0.72,-0.54],[-0.34,-0.7],[0,-0.38],[0.34,-0.7],[0.72,-0.54],[0.8,-0.08],[0.46,0.38]],d(q){[0.66,0.4].forEach(k=>{q.save();q.scale(k,k);q.lineWidth=0.045/k;path(q,ARTS.heart);q.stroke();q.restore();});}},
  leaf:{p:[[0,0.86],[-0.38,0.5],[-0.6,0.04],[-0.46,-0.44],[0,-0.86],[0.46,-0.44],[0.6,0.04],[0.38,0.5]],d(q){line(q,0.05,[0,0.8],[0,-0.62]);[-0.4,-0.14,0.12,0.38].forEach((y,i)=>{const w=[0.3,0.42,0.42,0.26][i];line(q,0.05,[-w,y-0.18],[0,y+0.06],[w,y-0.18]);});}},
  star:{p:ring(5,0.88,0.42),sharp:true,d(q){q.save();q.scale(0.52,0.52);q.lineWidth=0.09;path(q,ARTS.star);q.stroke();q.restore();}},
  moon:{p:[[0.3,-0.82],[-0.28,-0.76],[-0.72,-0.34],[-0.78,0.22],[-0.44,0.68],[0.16,0.84],[0.66,0.56],[0.16,0.42],[-0.1,0.02],[0,-0.44]],d(q){q.beginPath();q.arc(-0.42,-0.02,0.1,0.3,2.9);q.lineWidth=0.05;q.stroke();[[0.46,-0.36,0.07],[0.62,0.02,0.05]].forEach(([x,y,r])=>{q.fillStyle=FOAM;dot(q,x,y,r);});}},
  roll:{p:[[-0.88,0.4],[-0.74,-0.16],[-0.34,-0.54],[0.34,-0.54],[0.74,-0.16],[0.88,0.4],[0.44,0.24],[0,0.08],[-0.44,0.24]],d(q){[[-0.6,-0.24,-0.52,0.2],[-0.26,-0.5,-0.24,0.1],[0.26,-0.5,0.24,0.1],[0.6,-0.24,0.52,0.2]].forEach(([a,b,c,d])=>line(q,0.055,[a,b],[c,d]));}},
  flower:{p:ring(5,0.86,0.5),f(q){for(let i=0;i<5;i++){const a=i*Math.PI*0.4-Math.PI/2;dot(q,Math.cos(a)*0.5,Math.sin(a)*0.5,0.38);}},d(q){for(let i=0;i<5;i++){const a=i*Math.PI*0.4-Math.PI/2;line(q,0.04,[Math.cos(a)*0.34,Math.sin(a)*0.34],[Math.cos(a)*0.62,Math.sin(a)*0.62]);}q.fillStyle=CREMA;dot(q,0,0,0.2);q.fillStyle=FOAM;dot(q,0,0,0.1);}},
  bird:{p:[[-0.9,-0.24],[-0.62,-0.6],[-0.24,-0.46],[0.16,-0.2],[0.6,-0.24],[0.92,-0.02],[0.54,0.22],[0.18,0.52],[-0.3,0.48],[-0.58,0.1]],d(q){q.fillStyle=CREMA;dot(q,-0.56,-0.34,0.05);line(q,0.05,[-0.2,0.02],[0.08,0.2],[0.5,-0.02]);line(q,0.05,[-0.08,0.16],[0.12,0.3],[0.4,0.14]);q.strokeStyle=FOAM;line(q,0.05,[-0.14,0.5],[-0.16,0.76]);line(q,0.05,[0.08,0.5],[0.08,0.76]);}},
  lamp:{p:[[0,0.8],[-0.56,0.76],[-0.6,0.12],[-0.46,-0.48],[0,-0.8],[0.46,-0.48],[0.6,0.12],[0.56,0.76]],d(q){q.fillStyle=CREMA;q.beginPath();q.moveTo(-0.4,0.58);q.lineTo(-0.43,0.08);q.arc(0,0,0.44,Math.PI,0);q.lineTo(0.4,0.58);q.closePath();q.fill();q.fillStyle=q.strokeStyle=FOAM;line(q,0.05,[0,0.56],[0,0.14]);dot(q,0,0.02,0.15,1.1);for(let i=0;i<7;i++){const a=Math.PI+i*Math.PI/6;line(q,0.035,[Math.cos(a)*0.23,0.02+Math.sin(a)*0.23],[Math.cos(a)*0.32,0.02+Math.sin(a)*0.32]);}line(q,0.09,[-0.18,0.56],[0.18,0.56]);}},
  wave:{p:[[-0.52,0.62],[-0.56,0.04],[-0.42,-0.44],[-0.02,-0.66],[0.34,-0.46],[0.62,-0.62],[0.84,-0.4],[0.56,-0.02],[0.5,0.62]],d(q){q.fillStyle=CREMA;dot(q,-0.2,-0.16,0.055,1.3);dot(q,0.14,-0.16,0.055,1.3);q.lineWidth=0.04;q.beginPath();q.arc(-0.03,-0.08,0.08,0.4,2.7);q.stroke();q.fillStyle='rgba(232,140,120,.55)';dot(q,-0.33,-0.04,0.07,0.6);dot(q,0.27,-0.04,0.07,0.6);
    q.strokeStyle=FOAM;q.lineWidth=0.045;[0.18,0.3].forEach(r=>{q.beginPath();q.arc(0.74,-0.52,r+0.08,-1.5,-0.1);q.stroke();});q.fillStyle=FOAM;[-0.7,-0.36,0,0.36,0.7].forEach((x,i)=>dot(q,x,0.76,0.2+(i%2)*0.04,0.7));}}};
ARTS.half={p:ARTS.heart.p.slice(0,6),open:true};   // 小雲只畫了左半邊的愛心
// 玩家自己畫的另一半：L＝一筆一筆的 [x,y,x,y…]（−100～100，杯子的半徑是 100），存在 V.milk.mine
export function setMine(L){ARTS.mine={...ARTS.half,f:null,d(q){q.strokeStyle=FOAM;q.lineWidth=0.136;(L||[]).forEach(S=>{q.beginPath();for(let i=0;i+1<S.length;i+=2)q.lineTo(S[i]/86,S[i+1]/86);if(S.length===2)q.lineTo(S[0]/86+0.01,S[1]/86);q.stroke();});}};}
setMine();
// 照外框的點畫一圈平滑的線（不收口的 open 只描線）
function path(q,A){const P=A.p,n=P.length,at=i=>P[A.open?Math.max(0,Math.min(n-1,i)):(i+n)%n],k=A.sharp?0:1/6;q.beginPath();q.moveTo(...P[0]);
  for(let i=0;i<(A.open?n-1:n);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);q.bezierCurveTo(b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k,c[0]-(d[0]-b[0])*k,c[1]-(d[1]-b[1])*k,c[0],c[1]);}if(!A.open)q.closePath();}
function coffee(q,s){const g=q.createRadialGradient(s/2,s/2,s*0.05,s/2,s/2,s/2);g.addColorStop(0,'#b67c49');g.addColorStop(0.72,'#a56c3c');g.addColorStop(0.93,'#8f5a30');g.addColorStop(1,'#d8ae7a');q.fillStyle=g;q.fillRect(0,0,s,s);}
// 把一張完成的拉花畫在 s×s 的方塊上（大杯子、杯架上的小杯子都用這個）
export function drawArt(q,s,k){coffee(q,s);const A=ARTS[k];if(!A)return;q.save();q.translate(s/2,s/2);q.scale(s*0.43,s*0.43);q.lineCap=q.lineJoin='round';q.shadowColor='rgba(255,238,210,.75)';q.shadowBlur=s*0.02;
  q.strokeStyle=q.fillStyle=FOAM;path(q,A);if(A.open){q.lineWidth=0.12;q.stroke();}else if(A.f)A.f(q);else{q.lineWidth=0.06;q.fill();q.stroke();}q.shadowBlur=0;q.strokeStyle=q.fillStyle=CREMA;A.d?.(q);q.restore();}

export function build(T,H){const {rbox,cyl,sph,mesh,mat,canvasTex}=H,B=Sky.open(T,H,{seed:4242,puff:9});
  const {scene,over,col,spots,tick,wood,woodD,cream,gold,group,flat,rnd,halo,box,puffG,m4,q0,v1,v2,c1,spot}=B,mint=0x9cc7b0,cin=0xa9683f;
  const V3=(x,y,z)=>new T.Vector3(x,y,z),smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
  // 地面高度：軟軟的小起伏；大杯子的杯緣高一點；雲邊有一個圓圓的小凹洞
  const h=(x,z)=>{const c=Math.hypot(x-CUP[0],z-CUP[1])-CUP[2];if(c<0)return 0.04;const s=Math.hypot(x-SEAT[0],z-SEAT[1]);
    return 0.04+0.2*smooth(0,0.2,c)*(1-smooth(0.45,0.95,c))+smooth(0.6,2.4,c)*(0.07*Math.sin(x*0.9+0.6)*Math.sin(z*0.8)+0.05*Math.sin(x*0.37-z*0.52))-0.3*Math.exp(-s*s*1.9);};

  /* ---------- 雲：上面是走得到的奶泡，邊邊和下面是一團一團的泡 ---------- */
  const foamT=canvasTex(1024,1024,q=>{q.fillStyle='#fdf5e8';q.fillRect(0,0,1024,1024);q.lineCap='round';for(let i=0;i<46;i++){const r=120+i*9+(i*37%23),a=i*2.1,l=0.9+(i%5)*0.35;q.strokeStyle=i%3?'rgba(232,203,166,.3)':'rgba(255,253,246,.5)';q.lineWidth=10+(i%4)*9;q.beginPath();for(let k=0;k<=30;k++){const t=a+l*k/30,R=r+Math.sin(t*3+i)*16;q[k?'lineTo':'moveTo'](512+Math.cos(t)*R,512+Math.sin(t)*R);}q.stroke();}
    for(let i=0;i<420;i++){const x=(i*271)%1024,y=(i*449+i*i*7)%1024;q.fillStyle=i%2?'rgba(255,255,255,.45)':'rgba(214,184,146,.2)';q.beginPath();q.arc(x,y,2+(i%5)*1.6,0,7);q.fill();}});
  {const RN=46,SN=112,P=[],U=[],I=[],R1=EDGE+1.5;for(let i=0;i<=RN;i++)for(let j=0;j<=SN;j++){const r=i/RN*R1,a=j/SN*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r,d=Math.hypot(x-CUP[0],z-CUP[1])-CUP[2];P.push(x,h(x,z)-0.45*(1-smooth(0.8,1.4,d))-Math.pow(Math.max(0,r-EDGE)/1.5,2)*0.9,z);U.push(x/32+0.5,0.5-z/32);}
   for(let i=0;i<RN;i++)for(let j=0;j<SN;j++){const a=i*(SN+1)+j,b=a+SN+1;I.push(a,a+1,b,b,a+1,b+1);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const o=new T.Mesh(g,new T.MeshStandardMaterial({map:foamT,roughness:1}));o.receiveShadow=true;scene.add(o);
   // 貼著杯緣的一圈奶泡：照著杯子的圓鋪，邊邊才會整齊
   const n=80,P2=[],U2=[],I2=[];for(let i=0;i<=5;i++)for(let j=0;j<=n;j++){const r=CUP[2]+0.42+i*0.24,a=j/n*Math.PI*2,x=CUP[0]+Math.cos(a)*r,z=CUP[1]+Math.sin(a)*r;P2.push(x,h(x,z)+(i<5?0.012:-0.02),z);U2.push(x/32+0.5,0.5-z/32);}
   for(let i=0;i<5;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;I2.push(a,a+1,b,b,a+1,b+1);}const g2=new T.BufferGeometry();g2.setAttribute('position',new T.Float32BufferAttribute(P2,3));g2.setAttribute('uv',new T.Float32BufferAttribute(U2,2));g2.setIndex(I2);g2.computeVertexNormals();const c=new T.Mesh(g2,o.material);c.receiveShadow=true;scene.add(c);}
  const foamM=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xfff2e2,emissiveIntensity:0.1});
  {const L=[],put=(x,y,z,s,c,f=0.78)=>L.push([x,y,z,s,c,f]),off=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))),dock=Math.PI/2,seat=Math.atan2(SEAT[1],SEAT[0]);
   for(let i=0;i<40;i++){const a=i/40*Math.PI*2,low=off(a,dock)<0.2?1:off(a,seat)<0.52?2:0,s=1.7+((i*7)%5)*0.2,r=EDGE+1.0+((i*3)%4)*0.16;put(Math.cos(a)*r,[-1.12,-1.75,-2.15][low]-((i*5)%3)*0.1,Math.sin(a)*r,s,i%3?0xfff6ea:0xfffdf8);}
   for(let i=0;i<22;i++){const a=i/22*Math.PI*2+0.1,s=3.5+(i%3)*0.4;put(Math.cos(a)*13.4,-3.9-(i%2)*0.5,Math.sin(a)*13.4,s,0xf3e9e4);}
   for(let i=0;i<12;i++){const a=i/12*Math.PI*2;put(Math.cos(a)*9,-6.6,Math.sin(a)*9,4.8,0xe2dbe2);}put(0,-7.6,0,7.5,0xd8d2dc);
   const im=new T.InstancedMesh(new T.SphereGeometry(1,20,14),foamM,L.length);L.forEach(([x,y,z,s,c,f],i)=>{im.setMatrixAt(i,m4.compose(v1.set(x,y,z),q0,v2.set(s,s*f,s)));im.setColorAt(i,c1.setHex(c));});im.receiveShadow=true;scene.add(im);}

  /* ---------- 大杯子：杯緣、把手、咖啡表面（會畫上拉花） ---------- */
  const china=new T.MeshStandardMaterial({color:0xfbf6ec,roughness:0.35});
  {const L=[[4.5,-0.3],[4.56,0.02],[4.64,0.16],[4.82,0.25],[5.04,0.22],[5.16,0.06],[5.18,-0.4]].reverse().map(([x,y])=>new T.Vector2(x,y)),o=mesh(new T.LatheGeometry(L,96),china,CUP[0],0,CUP[1],scene);o.receiveShadow=true;const t=mesh(new T.TorusGeometry(4.98,0.05,8,96),mat(mint),CUP[0],0.225,CUP[1],scene);t.rotation.x=Math.PI/2;t.castShadow=false;
   const k=mesh(new T.TorusGeometry(1.35,0.3,14,40),china,CUP[0]+5.75,-0.35,CUP[1],scene);k.scale.z=0.9;box(CUP[0]+6.35,CUP[1],0.72,0.24,1.2);}
  const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const q=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;coffee(q,S);
  const surf=mesh(new T.CircleGeometry(CUP[2]+0.02,72),new T.MeshStandardMaterial({map:tex,roughness:0.42}),CUP[0],0.03,CUP[1],scene);surf.rotation.x=-Math.PI/2;surf.castShadow=false;surf.receiveShadow=true;
  const U=CUP[2]*0.86,toC=(x,z)=>[(x-CUP[0])/CUP[2]*S/2+S/2,(z-CUP[1])/CUP[2]*S/2+S/2],toW=([x,y])=>[CUP[0]+x*U,CUP[1]+y*U];
  // 亮點：下一個最亮，後面的淡淡的
  const starT=canvasTex(96,96,g=>{const r=g.createRadialGradient(48,48,0,48,48,46);r.addColorStop(0,'rgba(255,244,205,.95)');r.addColorStop(0.35,'rgba(255,222,140,.5)');r.addColorStop(1,'rgba(255,222,140,0)');g.fillStyle=r;g.fillRect(0,0,96,96);g.fillStyle='#fffdf2';g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,k=i%2?8:24;g.lineTo(48+Math.cos(a)*k,48+Math.sin(a)*k);}g.closePath();g.fill();});
  const dots=Array.from({length:10},()=>{const m=new T.Sprite(new T.SpriteMaterial({map:starT,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));m.visible=false;over.add(m);return m;});
  const snap=()=>{const c=document.createElement('canvas');c.width=c.height=S;c.getContext('2d').drawImage(cv,0,0);return c;};
  const art={guide:null,i:0,len:0,rec:null,last:[99,99],far(x,z){return Math.hypot(x-this.last[0],z-this.last[1])>0.6;},center:CUP,inside:(x,z,m=0)=>Math.hypot(x-CUP[0],z-CUP[1])<CUP[2]-m,toW,
    // 走過去留下奶泡
    stroke(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0);if(d<0.001||d>1.5||!this.inside(x1,z1,0.1))return;this.len+=d;if(this.rec){const L=this.rec,N=v=>Math.max(-100,Math.min(100,Math.round(v/CUP[2]*100))),p=[N(x1-CUP[0]),N(z1-CUP[1])],l=L.at(-1);if(!l||this.far(x0,z0))L.push([N(x0-CUP[0]),N(z0-CUP[1]),...p]);else if(Math.hypot(l.at(-2)-p[0],l.at(-1)-p[1])>7)l.push(...p);this.last=[x1,z1];}q.save();q.strokeStyle='#fff3df';q.lineCap='round';q.shadowColor='rgba(255,236,205,.7)';q.shadowBlur=9;q.lineWidth=30;q.beginPath();q.moveTo(...toC(x0,z0));q.lineTo(...toC(x1,z1));q.stroke();q.restore();tex.needsUpdate=true;},
    show(k){this.guide=k;this.i=0;},
    // 走到下一個亮點了嗎：回傳 'dot'、最後一個時 'done'
    touch(x,z){const A=ARTS[this.guide];if(!A)return '';const [a,b]=toW(A.p[this.i]);if(Math.hypot(a-x,b-z)>0.85)return '';this.i++;if(this.i<A.p.length)return 'dot';this.guide=null;return 'done';},
    next(){const A=ARTS[this.guide];return A?toW(A.p[this.i]):null;},
    settle(k,now){const c=document.createElement('canvas');c.width=c.height=S;drawArt(c.getContext('2d'),S,k);this.an={t:now?1:0,a:snap(),b:c};if(!k)this.len=0;}};   // 腳印慢慢變成一張完整的拉花；k 是空的就是攪一攪、變回咖啡
  tick.push((dt,t)=>{if(art.an){const A=art.an;A.t=Math.min(1,A.t+dt/1.3);q.globalAlpha=1;q.drawImage(A.a,0,0);q.globalAlpha=A.t;q.drawImage(A.b,0,0);q.globalAlpha=1;tex.needsUpdate=true;if(A.t>=1)art.an=null;}
    const A=ARTS[art.guide];dots.forEach((m,i)=>{m.visible=!!A&&i>=art.i&&i<A.p.length;if(!m.visible)return;const [x,z]=toW(A.p[i]),nx=i===art.i;m.position.set(x,0.42+(nx?Math.sin(t*3)*0.08:0),z);m.scale.setScalar(nx?1.25+Math.sin(t*4)*0.12:0.62);m.material.opacity=nx?1:Math.max(0.25,0.75-(i-art.i)*0.14);});});
  // 走在咖啡上的漣漪
  const rip=Array.from({length:5},()=>{const m=flat(mesh(new T.RingGeometry(0.42,0.5,30),new T.MeshBasicMaterial({color:0xfff0d8,transparent:true,opacity:0,depthWrite:false,toneMapped:false}),0,0.06,0,scene));m.rotation.x=-Math.PI/2;m.userData.t=9;return m;});let ri=0;
  art.ripple=(x,z)=>{const m=rip[ri++%5];m.position.set(x,0.06,z);m.userData.t=0;};tick.push(dt=>rip.forEach(m=>{const k=m.userData.t+=dt*1.3;m.visible=k<1;m.scale.setScalar(1+k*1.5);m.material.opacity=(1-k)*0.4;}));

  /* ---------- 杯子屋：一個倒過來的杯子，門關著，窗邊的燈亮著 ---------- */
  const lampM=new T.MeshStandardMaterial({color:0xffe2a0,emissive:0xffc768,emissiveIntensity:1,roughness:0.5}),winM=new T.MeshStandardMaterial({color:0xffe9b8,emissive:0xffcf80,emissiveIntensity:0.6,roughness:0.6});
  const R=HOUSE[2],hg=group(scene,HOUSE[0],-0.06,HOUSE[1],0.52);let lampPos,winPos;
  {const L=[[R,0],[R-0.03,0.4],[R-0.1,1.1],[R-0.19,1.8],[R-0.3,2.4],[R-0.42,2.8],[R-0.56,3.05],[R-0.74,3.24],[R-0.95,3.37],[R-1.2,3.44],[0.01,3.46]].map(([x,y])=>new T.Vector2(x,y)),o=mesh(new T.LatheGeometry(L,64),china,0,0,0,hg);o.receiveShadow=true;
   [[0.34,0.11,mint],[2.62,0.05,mint]].forEach(([y,r,c])=>{const t=mesh(new T.TorusGeometry(R-0.03-y*0.12,r,10,64),mat(c),0,y,0,hg);t.rotation.x=Math.PI/2;});const f=mesh(new T.TorusGeometry(1.02,0.13,12,48),china,0,3.46,0,hg);f.rotation.x=Math.PI/2;
   const k=group(hg,Math.sin(-2.0)*(R-0.1),1.65,Math.cos(-2.0)*(R-0.1),-2.0-Math.PI/2);mesh(new T.TorusGeometry(0.78,0.2,12,36),china,0,0,0,k);   // 把手
   const c=cyl(0.17,0.19,0.95,cin,0.55,3.3,-0.35,hg,12);flat(cyl(0.1,0.1,0.02,0x5a3a26,0.55,4.25,-0.35,hg,10));c.castShadow=true;   // 肉桂棒煙囪
   {const a=-0.5,d=group(hg,Math.sin(a)*(R-0.12),0,Math.cos(a)*(R-0.12),a);rbox(1.12,1.35,0.2,wood,0,0,0,d,0.04);const t=cyl(0.56,0.56,0.2,wood,0,0,0,d,30);t.rotation.x=Math.PI/2;t.position.set(0,1.35,0);[-0.28,0,0.28].forEach(x=>flat(rbox(0.03,1.5,0.02,woodD,x,0.1,0.1,d,0.005)));flat(sph(0.06,gold,0.36,0.95,0.14,d,12));rbox(1.5,0.14,0.6,0xeadcc4,0,0,0.34,d,0.05);
    const s=canvasTex(128,96,g=>{g.clearRect(0,0,128,96);g.save();g.translate(64,50);g.scale(44,44);g.lineCap=g.lineJoin='round';g.fillStyle='#8fb7a2';path(g,ARTS.bird);g.fill();g.fillStyle='#fbf6ec';dot(g,-0.56,-0.34,0.07);g.restore();}),p=flat(mesh(new T.PlaneGeometry(0.62,0.46),new T.MeshStandardMaterial({map:s,transparent:true,roughness:0.8,depthWrite:false}),0,1.32,0.13,d));p.receiveShadow=false;}   // 門上畫著一隻鴿子
   {const a=0.42,d=group(hg,Math.sin(a)*(R-0.17),1.72,Math.cos(a)*(R-0.17),a);const w=mesh(new T.CircleGeometry(0.56,36),winM,0,0,0.05,d);w.castShadow=false;mesh(new T.TorusGeometry(0.58,0.08,12,40),mat(wood),0,0,0.06,d);rbox(0.05,1.1,0.05,wood,0,-0.55,0.05,d,0.01);rbox(1.1,0.05,0.05,wood,0,-0.03,0.05,d,0.01);rbox(1.3,0.09,0.42,wood,0,-0.74,0.2,d,0.02);
    // 窗邊的花盆，長出一盞燈（很久以前飛上來的那顆燈籽）
    cyl(0.17,0.12,0.22,0xc97f5c,0.26,-0.66,0.26,d,16);cyl(0.02,0.025,0.3,0x7fae7a,0.26,-0.46,0.26,d,6);[[-0.09,0.5],[0.1,-0.5]].forEach(([x,r])=>{const l=sph(0.08,0x8fbf88,0.26+x,-0.36,0.26,d,10);l.scale.set(1.2,0.35,0.6);l.rotation.z=r;});flat(sph(0.15,lampM,0.26,-0.06,0.26,d,18)).scale.y=1.12;for(let i=0;i<5;i++){const l=flat(sph(0.07,0xfff3cf,0.26+Math.cos(i*1.257)*0.11,-0.2,0.26+Math.sin(i*1.257)*0.11,d,8));l.scale.y=0.7;}
    hg.updateMatrixWorld(true);lampPos=d.localToWorld(V3(0.26,-0.06,0.4));winPos=d.localToWorld(V3(0,0,0.5));}}
  box(HOUSE[0],HOUSE[1],R-0.45,R-0.45,4);
  const lampH=halo(scene,lampPos.x,lampPos.y,lampPos.z,2.4),winH=halo(scene,winPos.x,winPos.y,winPos.z,4),lampL=new T.PointLight(0xffcf88,6,11,1.5);lampL.position.set(winPos.x+0.5,1.9,winPos.z+0.7);scene.add(lampL);
  spot('window',group(scene,winPos.x,0,winPos.z),[winPos.x+0.62,winPos.z+1.0],1.25,3.0);hg.traverse(o=>{o.userData.spot='window';});
  const FH=Sky.fader(T,(Sky.bake(T,hg),hg));

  /* ---------- 島上的小東西 ---------- */
  const D=group(scene,0,0,0),FD=[],solo=(x,z,ry=0)=>{const g=group(scene,x,h(x,z)-0.03,z,ry);return g;};
  // 小桌子、兩張椅子（一大一小）、杯子壓著的紙條
  {const [x,z]=TABLE,g=group(D,x,h(x,z),z,0.2);cyl(0.62,0.62,0.07,wood,0,0.62,0,g,28);cyl(0.07,0.09,0.62,woodD,0,0,0,g,10);cyl(0.3,0.36,0.06,woodD,0,0,0,g,20);const n=flat(rbox(0.46,0.012,0.34,0xfffaf0,0.06,0.692,0.12,g,0.004));n.rotation.y=0.15;[0,1,2,3].forEach(i=>{const l=flat(rbox(0.3-(i%2)*0.08,0.004,0.016,0xb9ac98,0.04,0.706,0.03+i*0.06,g,0.002));l.rotation.y=0.15;});cyl(0.1,0.075,0.15,0xf6efe2,-0.22,0.69,-0.12,g,16);flat(cyl(0.085,0.085,0.006,0xfff6e6,-0.22,0.825,-0.12,g,16));
   [[-1.15,0.1,1,1.5],[0.95,0.55,0.72,-2.1]].forEach(([a,b,s,r])=>{const k=group(g,a,0,b,r);k.scale.setScalar(s);rbox(0.6,0.08,0.56,s<1?mint:0xc79a6c,0,0.42,0,k,0.03);[[-0.24,-0.22],[0.24,-0.22],[-0.24,0.22],[0.24,0.22]].forEach(([c,d])=>cyl(0.035,0.04,0.42,woodD,c,0,d,k,8));const e=rbox(0.6,0.62,0.07,s<1?mint:0xc79a6c,0,0.46,-0.27,k,0.03);e.rotation.x=-0.12;if(s===1)e.rotation.z=0.06;});box(x,z,0.5,0.5,1.1);box(x-1.12,z+0.35,0.28,0.28,1);box(x+1.0,z+0.4,0.22,0.22,0.8);spot('note',g,[x+0.35,z+1.5],1.15,1.75);}
  // 曬衣繩：小毯子和薄荷色的圍巾，風吹會輕輕搖
  const cloths=[];{const a=[-13.0,4.2],b=[-9.0,5.2],g=group(D,0,0,0),ry=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),len=Math.hypot(b[0]-a[0],b[1]-a[1]);[a,b].forEach(([x,z])=>{const p=cyl(0.08,0.1,1.95,cin,x,h(x,z)-0.1,z,g,10);p.rotation.z=0.03;box(x,z,0.14,0.14,2);});const m=group(D,(a[0]+b[0])/2,1.72,(a[1]+b[1])/2,ry);const r=cyl(0.014,0.014,len,0xd9c39c,0,0,0,m,5);r.rotation.z=Math.PI/2;r.position.set(-0,0,0);r.castShadow=false;
   [[-0.85,1.35,0.95,0xffe1cf,1],[0.75,0.42,1.15,mint,0]].forEach(([x,w,l,c,star])=>{const p=group(m,x,0,0);p.userData.move=true;const o=rbox(w,l,0.045,c,0,-l,0,p,0.02);o.castShadow=true;if(star){[[-0.4,-0.25],[0.1,-0.55],[0.42,-0.2],[-0.2,-0.75]].forEach(([a,b])=>flat(sph(0.06,0xffffff,a,b,0.025,p,8)).scale.z=0.2);}else for(let i=0;i<5;i++)flat(rbox(0.05,0.14,0.03,0xb8dcc8,-0.16+i*0.08,-l-0.12,0,p,0.01));[-w*0.36,w*0.36].forEach(a=>flat(rbox(0.05,0.13,0.08,wood,a,-0.08,0,p,0.01)));cloths.push(p);});
   box(m.position.x,m.position.z,0.3,0.3,1.4);const s=group(D,m.position.x,0,m.position.z);spot('line',s,[m.position.x+0.2,m.position.z+1.3],1.25,2.35);m.traverse(o=>{o.userData.spot='line';});}
  tick.push((dt,t)=>cloths.forEach((p,i)=>{p.rotation.x=0.1+Math.sin(t*1.3+i*1.7)*0.12+Math.sin(t*2.9+i)*0.03;}));
  // 舊繩梯：從雲邊垂下去，只編到一半
  {const [x,z]=LADDER,g=group(D,x,h(x,z),z,Math.PI/2-0.03);[-0.4,0.4].forEach(a=>{const p=cyl(0.09,0.11,0.95,cin,a,-0.12,0,g,10);p.castShadow=true;const o=mesh(new T.TorusGeometry(0.13,0.035,8,18),mat(0xd9c39c),a,0.62,0,g);o.rotation.x=Math.PI/2;const r=cyl(0.028,0.028,1.5,0xd9c39c,a,0,0,g,6);r.position.set(a,0.28,0.66);r.rotation.x=1.05;const r2=cyl(0.028,0.028,2.6,0xd9c39c,a,-2.4,1.42,g,6);r2.castShadow=false;});[[0.42,0.4],[0.18,0.86],[-0.1,1.3],[-0.62,1.42],[-1.15,1.42]].forEach(([y,d])=>{const s=cyl(0.05,0.05,0.9,wood,0,0,0,g,8);s.rotation.z=Math.PI/2;s.position.set(0,y,d);});box(x,z,0.2,0.5,1.1);const s=group(D,x,0,z);spot('ladder',s,[x-1.05,z+0.2],1.2,1.75);g.traverse(o=>{o.userData.spot='ladder';});}
  // 雲邊的小凹洞：有人常常坐在這裡
  {const g=group(D,SEAT[0],0,SEAT[1]),t=mesh(new T.TorusGeometry(0.66,0.13,10,34),mat(0xfff3e0,1),0,0.02,0,g);t.rotation.x=Math.PI/2;t.castShadow=false;spot('dent',g,[SEAT[0],SEAT[1]+0.95],1.1,1.0);}
  // 拉花杯架：每天拉的花都放在這裡
  const rackG=group(D,RACK[0],h(...RACK),RACK[1],-0.42),cups=[];{[-1.5,1.5].forEach(x=>rbox(0.1,1.95,0.42,cin,x,0,0,rackG,0.03));[0.42,1.12].forEach(y=>rbox(3.1,0.07,0.5,wood,0,y,0,rackG,0.02));rbox(3.3,0.1,0.52,cin,0,1.9,0,rackG,0.03);
   for(let i=0;i<RACKS;i++){const g=group(rackG,-1.08+(i%4)*0.72,(i<4?1.12:0.42)+0.1,0.02);g.rotation.x=0.95;g.visible=false;g.userData.move=true;cyl(0.29,0.2,0.24,i%2?0xf6d9cf:0xfbf6ec,0,0,0,g,24);const c=document.createElement('canvas');c.width=c.height=128;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const f=flat(mesh(new T.CircleGeometry(0.262,28),new T.MeshStandardMaterial({map:t,roughness:0.5}),0,0.242,0,g));f.rotation.x=-Math.PI/2;cups.push({g,c,t});}
   box(RACK[0],RACK[1],1.55,0.55,2);}
  // 路牌：降落的地方
  {const x=2.9,z=11.0,g=group(D,x,h(x,z),z,-0.28);cyl(0.07,0.08,1.25,cin,0,-0.05,0,g,8);const t=canvasTex(256,96,k=>{k.fillStyle='#f4ecdc';k.fillRect(0,0,256,96);k.strokeStyle='#a9683f';k.lineWidth=8;k.strokeRect(4,4,248,88);k.fillStyle='#5b4a3a';k.font='700 52px "Noto Sans TC",sans-serif';k.textAlign='center';k.textBaseline='middle';k.fillText('奶泡雲',128,51);});rbox(1.3,0.52,0.08,wood,0,1.02,0,g,0.03);flat(mesh(new T.PlaneGeometry(1.2,0.44),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,1.28,0.045,g));box(x,z,0.12,0.12,1.4);}
  // 降落的地方：一圈軟墊
  {const t=mesh(new T.TorusGeometry(1.15,0.16,10,44),mat(0xffffff,1),0,0.05,12.3,D);t.rotation.x=Math.PI/2;t.castShadow=false;}
  // 奶泡樹：肉桂棒的樹幹，頂著一團奶泡（拿鐵、草莓、抹茶、原味）
  [[-13.2,-1.0,0xe9cfae,1],[11.6,5.8,0xf5cfc8,1.05],[7.8,-10.2,0xcfdcae,0.9],[-7.4,-11.2,0xfdf3e2,1.1],[-10.6,9.0,0xcfdcae,0.85],[8.0,10.4,0xe9cfae,0.8],[12.6,-3.4,0xfdf3e2,0.9]].forEach(([x,z,c,s],i)=>{const g=solo(x,z,i);g.scale.setScalar(s);cyl(0.13,0.17,1.25,cin,0,-0.1,0,g,10);[[0,1.75,0,0.78],[0.52,1.5,0.1,0.5],[-0.5,1.46,-0.08,0.52],[0.05,1.42,0.46,0.46],[0.12,2.3,-0.05,0.5]].forEach(([a,b,d,r],k)=>{const m=sph(r,k===4?0xfffaf0:c,a,b,d,g,18);m.scale.y=0.86;m.receiveShadow=true;});flat(sph(0.07,0xc9624f,0.16,2.76,0,g,10));Sky.bake(T,g);box(x,z,0.24*s,0.24*s,2.6);FD.push({x,z,F:Sky.fader(T,g)});});
  // 方糖、棉花糖椅子
  [[7.2,7.0,[[0,0,0,0.2],[0.72,0,0.12,0.6],[0.32,0.6,0.02,0.9]]],[-5.9,9.6,[[0,0,0,0.5],[0.66,0,-0.2,0.1]]],[-12.6,-7.0,[[0,0,0,0.3]]]].forEach(([x,z,L])=>{const g=group(D,x,h(x,z)-0.04,z);L.forEach(([a,y,b,r])=>{const o=rbox(0.6,0.6,0.6,0xfffdf7,a,y,b,g,0.05);o.rotation.y=r;});box(x+0.3,z,0.7,0.42,1.2);});
  [[4.1,-9.4,0xf7d3d0],[-1.6,-9.8,0xfdf6ea]].forEach(([x,z,c])=>{const g=group(D,x,h(x,z)-0.03,z);cyl(0.42,0.44,0.42,c,0,0,0,g,24);const t=mesh(new T.TorusGeometry(0.36,0.07,8,28),mat(c),0,0.4,0,g);t.rotation.x=Math.PI/2;box(x,z,0.32,0.32,0.6);});
  // 滿地的咖啡豆
  {const N=64,im=new T.InstancedMesh(new T.SphereGeometry(0.12,10,8),mat(0xffffff,0.6),N);let k=0;for(let i=0;k<N&&i<400;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*(EDGE-0.6),x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.hypot(x-CUP[0],z-CUP[1])<5.7||Math.hypot(x-HOUSE[0],z-HOUSE[1])<3||Math.abs(x)<1.3&&z>6||Math.hypot(x-SEAT[0],z-SEAT[1])<1.4)continue;im.setMatrixAt(k,m4.compose(v1.set(x,h(x,z)+0.045,z),new T.Quaternion().setFromEuler(new T.Euler(0,rnd()*6,0)),v2.set(1.25,0.62,0.85)));im.setColorAt(k++,c1.setHex([0x8a5a38,0x6f4529,0xa06c44][k%3]));}im.count=k;im.receiveShadow=true;scene.add(im);}
  Sky.bake(T,D);
  // 慢慢往上飄的泡泡
  {const N=26,im=new T.InstancedMesh(new T.SphereGeometry(1,14,10),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.34,roughness:0.08,emissive:0xffffff,emissiveIntensity:0.12,depthWrite:false}),N),L=[];for(let i=0;i<N;i++){const a=i*2.399,r=i<12?1+rnd()*3.2:6+rnd()*8;L.push([(i<12?CUP[0]:0)+Math.cos(a)*r,(i<12?CUP[1]:0)+Math.sin(a)*r,rnd()*4.5,0.07+rnd()*0.12,0.25+rnd()*0.3]);}im.frustumCulled=false;scene.add(im);
   tick.push((dt,t)=>{L.forEach((b,i)=>{b[2]+=dt*b[4];if(b[2]>4.8)b[2]=0;const k=Math.sin(Math.min(1,b[2]/4.8)*Math.PI),s=b[3]*(0.35+k*0.65)*(b[2]>4.6?0:1);im.setMatrixAt(i,m4.compose(v1.set(b[0]+Math.sin(t*0.6+i)*0.3,0.2+b[2],b[1]+Math.cos(t*0.5+i)*0.2),q0,v2.set(s,s,s)));});im.instanceMatrix.needsUpdate=true;});}
  // 四朵很小很小的雲：平常睡著，小雲回來以後會醒過來跟著飄
  const faceT=k=>canvasTex(80,50,g=>{g.fillStyle='rgba(244,150,150,.5)';[17,63].forEach(x=>{g.beginPath();g.ellipse(x,31,6,3.6,0,0,7);g.fill();});g.strokeStyle=g.fillStyle='#5c6680';g.lineWidth=3.4;g.lineCap='round';[27,53].forEach(x=>{g.beginPath();if(k){g.ellipse(x,22,3.4,4.6,0,0,7);g.fill();}else{g.arc(x,19,4.6,0.5,2.65);g.stroke();}});g.beginPath();g.lineWidth=2.6;g.arc(40,k?28:31,k?4:2,0.5,2.65);g.stroke();}),fS=faceT(0),fO=faceT(1);
  const kids=[[6.6,4.9],[-6.6,3.6],[-4.6,-3.2],[7.2,-2.6]].map(([x,z],i)=>{const g=group(scene,x,0.4,z),b=group(g,0,0,0);[[0,0,0,0.24],[0.22,-0.05,0,0.17],[-0.22,-0.05,0,0.17],[0.1,0.12,-0.02,0.16],[-0.11,0.1,-0.02,0.15]].forEach(([a,c,d,r])=>flat(sph(r,foamM,a,c,d,b,14)));Sky.bake(T,b);g.scale.setScalar(1.25);const f=new T.Mesh(new T.PlaneGeometry(0.42,0.26),new T.MeshBasicMaterial({map:fS,transparent:true,depthWrite:false,toneMapped:false}));f.position.set(0,0,0.25);b.add(f);return {g,b,f,x,z,i,k:0};});
  let up=false;tick.push((dt,t,cam)=>kids.forEach(o=>{o.k+=((up?1:0)-o.k)*Math.min(1,dt*0.9);const a=t*0.16+o.i*1.57,r=7.2+Math.sin(t*0.23+o.i)*1.1,e=o.k*o.k*(3-2*o.k);o.f.material.map=o.k>0.25&&(t+o.i)%4.7>0.14?fO:fS;
    o.g.position.set(o.x+(CUP[0]+Math.sin(a)*r-o.x)*e,0.34+h(o.x,o.z)+Math.sin(t*(1+e*0.6)+o.i*2)*(0.04+e*0.12)+e*1.7,o.z+(CUP[1]+Math.cos(a)*r-o.z)*e);o.b.scale.set(1+Math.sin(t*1.5+o.i)*0.05,1-Math.sin(t*1.5+o.i)*0.05,1);const y=Math.atan2(cam.position.x-o.g.position.x,cam.position.z-o.g.position.z);o.g.rotation.y+=Math.atan2(Math.sin(y-o.g.rotation.y),Math.cos(y-o.g.rotation.y))*Math.min(1,dt*3);}));

  /* ---------- 底下的世界：小鎮、燈塔、烤爐島、三色島、燈芽島。揮手的時候一座一座回答 ---------- */
  const glow=(c,e=0)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:e,roughness:0.6}),WM={town:glow(0xffe3a0),light:glow(0xffe3a0),oven:glow(0xffa860),bud:[glow(0xffd98a),glow(0xffb7b0),glow(0xbfe0ff)]},ans={town:{v:0,goal:0},light:{v:0,goal:0},oven:{v:0,goal:0},hue:{v:0,goal:0},bud:{v:0,goal:0}},far=group(scene,0,0,0),halos={};
  {const g=group(far,-1,-15.2,-60,Math.PI+0.75);g.scale.setScalar(1.15);Sky.farTown(H,g);g.traverse(o=>{if(o.isMesh&&o.material.color?.getHex()===0xffe3a0)o.material=o.position.x<-20?WM.light:WM.town;});halos.town=halo(far,-1,-10,-56,30);halos.light=halo(far,13.3,-5.6,-94,18);}
  {const g=group(far,-20,-15.6,-50,0.35);const b=sph(7,0xd9a066,0,-1.6,0,g,26);b.scale.y=0.42;const t=sph(6.4,0xf0c48e,0,-0.7,0,g,26);t.scale.y=0.36;[-3,0,3].forEach(x=>{const k=rbox(0.5,0.12,5.4,0xfbe6c4,x,1.5,0,g,0.05);k.rotation.y=0.5;});sph(1.9,0xf4ecdc,-1.4,1.4,-0.6,g,18);cyl(0.42,0.5,2.2,0xc97b63,-0.6,2.6,-1.4,g,10);const f=flat(cyl(0.95,0.95,0.12,WM.oven,0,0,0,g,20));f.rotation.x=Math.PI/2;f.position.set(-1.4,1.9,1.24);rbox(2.2,1.6,2,0xe8c79a,3.0,1.2,-0.8,g,0.2);halos.oven=halo(far,-20.6,-12.4,-47,13);}
  const dab=[];{const g=group(far,-35,-14.2,-84,0.2);cyl(7.6,7.2,0.9,0xf7f1e4,0,-0.6,0,g,36);cyl(1.2,1.2,0.95,0xd9d2d6,3.6,-0.58,3.0,g,20);[[0xd9574a,-4.4,1.6],[0xf0c144,-3.2,-3.4],[0x4a78b8,1.2,-5.0],[0xf08a3c,4.8,-1.6],[0x5f9a58,-0.6,4.6]].forEach(([c,x,z],i)=>{const m=glow(c,0),o=flat(sph(1.5,m,x,0.5,z,g,16));o.scale.y=0.45;o.userData.move=true;dab.push({o,m,i});});cyl(0.4,0.6,3.2,0x8a6242,0.4,0.3,-0.4,g,8);const m=glow(0xf2a9bd,0),t=flat(sph(2.4,m,0.4,4.4,-0.4,g,16));t.scale.y=0.8;dab.push({o:t,m,i:5});halos.hue=halo(far,-35,-10.6,-81,20);}
  {const g=group(far,21,-15.2,-56);cyl(7.4,7.2,1.1,0xd48e69,0,-0.8,0,g,34);cyl(6.8,5.2,2.8,0xc97f5c,0,-3.4,0,g,30);cyl(6.9,6.9,0.2,0x7fa583,0,0.2,0,g,30);[[-4.6,-2.6,3.4],[-2.3,3.6,3.8],[1.6,-4.6,3.6],[4.8,1.8,4.0],[0.3,0.4,1.8],[3.4,-2.4,2.2],[-4.0,1.4,2.0]].forEach(([x,z,y],i)=>{cyl(0.1,0.14,y,0x6f9f78,x,0.2,z,g,6);const s=flat(sph(i<4?1.0:0.75,WM.bud[i%3],x,0.2+y,z,g,14));s.scale.y=0.86;});halos.bud=halo(far,21,-12.8,-52,20);}
  Sky.bake(T,far);far.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false;});
  let smokeT=0;const smokes=Array.from({length:6},(_,i)=>{const m=flat(new T.Mesh(puffG,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})));m.userData.t=i/6;scene.add(m);return m;});   // 烤爐島回答：冒一串煙
  // 遮住底下的雲：坐到雲邊以後才慢慢散開
  const VN=30,veil=new T.InstancedMesh(puffG,B.cloudM,VN),VL=[],VK={v:0,goal:0};veil.frustumCulled=false;scene.add(veil);for(let i=0;i<VN;i++){const x=-46+(i%10)*10.2+rnd()*4,row=Math.floor(i/10);VL.push([x,-12.4-row*1.4-rnd()*1.6,-42-row*19-rnd()*5,8+rnd()*3.4]);}
  tick.push((dt,t)=>{VK.v+=(VK.goal-VK.v)*Math.min(1,dt*0.85);if(Math.abs(VK.goal-VK.v)<0.004)VK.v=VK.goal;veil.visible=VK.v<1;const e=VK.v;if(veil.visible){VL.forEach(([x,y,z,s],i)=>{const k=s*(1-e*0.72);veil.setMatrixAt(i,m4.compose(v1.set(x+(x<0?-1:1)*e*46+Math.sin(t*0.2+i)*0.6,y-e*7,z),q0,v2.set(k*1.35,k*0.5,k)));});veil.instanceMatrix.needsUpdate=true;}
    for(const k in ans){const A=ans[k];A.v+=(A.goal-A.v)*Math.min(1,dt*(A.goal>A.v?5:1.6));}
    const n=nightK,L=ans.light,fl=L.beat>0?((L.beat-=dt)%0.8>0.4?1:0):0;WM.town.emissiveIntensity=ans.town.v*(1.1+n*0.5);WM.light.emissiveIntensity=L.v*0.7+fl*2.4;WM.oven.emissiveIntensity=0.2+ans.oven.v*1.5;WM.bud.forEach((m,i)=>{m.emissiveIntensity=0.1+ans.bud.v*(1.3+Math.sin(t*2+i*2)*0.2);});dab.forEach(({o,m,i})=>{const p=Math.max(0,ans.hue.v-(ans.hue.hold||0)*i*0.05);m.emissiveIntensity=p*0.45;o.scale.set(1+p*0.22,(i===5?0.8:0.45)*(1+p*0.7),1+p*0.22);});
    for(const [k,s] of [['town',0.55],['light',0.35],['oven',0.6],['hue',0.3],['bud',0.7]])halos[k].material.opacity=(ans[k].v*s+(k==='light'?fl*0.9:0))*(0.55+n*0.45);
    smokes.forEach(m=>{m.userData.t=(m.userData.t+dt*0.16)%1;const k=m.userData.t;m.position.set(-21+Math.sin(k*5+m.id)*0.6-k*2,-10.6+k*9,-51);m.scale.setScalar(0.6+k*1.7);m.material.opacity=Math.sin(k*Math.PI)*0.75*ans.oven.v;});});

  /* ---------- 小東西：帶上來的舊杯子（裝滿以後是一杯雲） ---------- */
  const mug=mugOf(T,H,scene);mug.g.visible=false;

  let nightK=0,snapF=false;tick.push((dt,t)=>{const f=0.92+Math.sin(t*2.1)*0.05+Math.sin(t*5.3)*0.03;lampM.emissiveIntensity=(0.75+nightK*0.75)*f;winM.emissiveIntensity=0.42+nightK*0.75;lampH.material.opacity=(0.5+nightK*0.4)*f*FH.op;winH.material.opacity=(0.1+nightK*0.4)*FH.op;lampL.intensity=(3+nightK*17)*f;FH.tick(dt,snapF);for(const o of FD)o.F.tick(dt,snapF);snapF=false;});
  const dayT=new T.Color(0x86bbe6),dayB=new T.Color(0xe6f0f6);
  return {isle:true,id:'milk',zone:'ground',scene,over,col,spots,tick,items:null,art,mug,ans,ride:null,kids:{wake(v){up=v;}},smokeOk:false,chimney:V3(HOUSE[0]+0.35,4.3,HOUSE[1]-0.6),
    veil(v,now){VK.goal=v;if(now)VK.v=v;},
    rack(L){cups.forEach((o,i)=>{const k=L[i];o.g.visible=!!k;if(k&&o.k!==k){o.k=k;drawArt(o.c.getContext('2d'),128,k);o.t.needsUpdate=true;}});},
    // 站的位置：降落、窗前、看拉花、坐在雲邊；host＝小雲、mate＝Mori
    at:{land:[0,12.3],window:[winPos.x+0.35,winPos.z+1.75],hostWindow:[winPos.x+2.4,winPos.z-0.2],cup:[1.2,7.4],hostCup:[-2.0,7.7],seat:SEAT,hostSeat:[SEAT[0]-2.4,SEAT[1]+0.2],hostSeatR:[SEAT[0]+2.4,SEAT[1]+0.3],hostBack:[SEAT[0],SEAT[1]+2.3],host:[3.2,8.2],mate:[-5.0,-4.6],duoMate:[-4.6,-3.4],duoHost:[-3.0,-4.9],duoMe:[-2.9,-2.2]},
    start:V3(0,0,12.3),exit:V3(0,0,12.3),seat:V3(1,0,9),host:{x:-1.7,z:10.6,ry:0,y:0,top:2.6},
    clamp(p,r){const d=Math.hypot(p.x,p.z),o=EDGE-0.75;if(d>o){p.x*=o/d;p.z*=o/d;}const a=p.x-HOUSE[0],b=p.z-HOUSE[1],q=Math.hypot(a,b)||0.01,i=R+0.12+r*0.8;if(q<i){p.x=HOUSE[0]+a/q*i;p.z=HOUSE[1]+b/q*i;}},
    floor(x,z){return this.ride??h(x,z);},
    see(cam,p){const c=cam.position,near=(cx,cz)=>{const dx=c.x-p.x,dz=c.z-p.z,l=dx*dx+dz*dz||1,k=Math.min(1.05,((cx-p.x)*dx+(cz-p.z)*dz)/l);if(k<=0)return 99;return Math.hypot(p.x+dx*k-cx,p.z+dz*k-cz);};FH.goal=near(HOUSE[0],HOUSE[1])<2.7?0.14:1;for(const o of FD)o.F.goal=near(o.x,o.z)<1.25?0.12:1;if(this.snap){this.snap=false;snapF=true;}},
    env(E,night,cloudNight){nightK=night;B.env(E,night,cloudNight);B.sky(dayT,dayB,0.8*Math.max(0,Math.min(1,(E.sunI-1.7)/0.55)));scene.fog.near=95;scene.fog.far=260;B.hemi.groundColor.setHex(0xb9a08c);B.sun.intensity*=0.95;B.hemi.intensity*=1.02+night*0.35;},
    season(){},quality:B.quality,dress(){}};}

// Mori 的舊杯子：杯身畫著一隻鴿子。fill(k)＝裝了多少雲（0～1）
export function mugOf(T,H,p){const {cyl,sph,mesh,mat,canvasTex}=H,g=new T.Group();p.add(g);const t=canvasTex(256,128,q=>{q.fillStyle='#fbf6ec';q.fillRect(0,0,256,128);q.fillStyle='#9cc7b0';q.fillRect(0,104,256,12);q.save();q.translate(64,56);q.scale(34,34);q.lineCap=q.lineJoin='round';q.fillStyle='#8fb7a2';path(q,ARTS.bird);q.fill();q.fillStyle='#fbf6ec';dot(q,-0.56,-0.34,0.07);q.restore();});
  const b=mesh(new T.CylinderGeometry(0.17,0.145,0.3,28,1,true),new T.MeshStandardMaterial({map:t,roughness:0.5,side:T.DoubleSide}),0,0.15,0,g);b.rotation.y=-Math.PI/2+Math.PI;cyl(0.145,0.145,0.02,0xfbf6ec,0,0,0,g,24);const k=mesh(new T.TorusGeometry(0.09,0.026,8,20),mat(0xfbf6ec),0.2,0.15,0,g);k.castShadow=false;
  const c=new T.Group();c.position.y=0.24;g.add(c);const m=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xfff4e4,emissiveIntensity:0.35});[[0,0.03,0,0.16],[0.09,0.08,0.03,0.1],[-0.09,0.08,0.02,0.105],[0.01,0.16,0,0.12],[0.03,0.1,0.09,0.08],[-0.02,0.25,0,0.07]].forEach(([x,y,z,r])=>{sph(r,m,x,y,z,c,14).castShadow=false;});
  g.traverse(o=>{o.userData.noPick=true;});const F={g,fill(v){c.visible=v>0.01;c.scale.setScalar(Math.max(0.01,v));}};F.fill(0);return F;}

/* ---------- 小鎮這一側：天上一直都有一朵奶泡雲（晚上看得到小窗亮著），噴泉邊停著來載你的小雲 ---------- */
// at＝天上那朵的位置、park＝小雲停的位置 [x,z,面向]
export function above(T,H,{scene,at,park}){const {sph,cyl}=H,g=new T.Group();g.position.set(...at);g.lookAt(0,at[1],0);g.userData.noPick=true;scene.add(g);
  const cm=new T.MeshStandardMaterial({color:0xfff8ec,roughness:1,emissive:0xfff0dc,emissiveIntensity:0.22,fog:false}),wm=new T.MeshBasicMaterial({color:0xffd98c,fog:false,toneMapped:false,transparent:true}),um=new T.MeshStandardMaterial({color:0xf6efe2,roughness:0.6,fog:false,emissive:0xf6efe2,emissiveIntensity:0.15});
  {const b=new T.Group();g.add(b);[[0,0,0,5.2],[5.4,-0.7,0.4,3.9],[-5.6,-0.6,0.2,4.1],[9.6,-1.3,0,2.6],[-9.8,-1.2,0,2.7],[2.6,1.4,-0.6,3.4],[-2.8,1.5,-0.5,3.2],[0,-1.4,2.0,4.4]].forEach(([x,y,z,r])=>{const m=sph(r,cm,x,y,z,b,18);m.scale.y=0.62;});cyl(1.0,1.3,1.7,um,-3.0,3.2,0.8,b,22);cyl(0.5,0.5,0.14,um,-3.0,4.9,0.8,b,18);cyl(0.09,0.09,0.6,0xa9683f,-2.7,4.9,0.4,b,6);Sky.bake(T,b);b.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.material.fog=false;}});}
  const w=new T.Mesh(new T.CircleGeometry(0.42,20),wm);w.position.set(-2.72,4.1,2.0);w.rotation.y=0.24;g.add(w);
  const P=Sky.puff(T,H,scene),y0=1.0,S=2.1;P.g.scale.setScalar(S);P.g.visible=false;P.g.userData.noPick=true;P.face('open');const sh=new T.Mesh(new T.CircleGeometry(1.35,28),new T.MeshBasicMaterial({color:0x3a3f34,transparent:true,opacity:0.16,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.set(park[0],0.05,park[1]);sh.scale.y=0.7;sh.visible=false;scene.add(sh);
  let on=false,k=0,joy=0;return {g,puff:P,park,ip:[park[0]-1.5,park[1]-0.2],out:[park[0],park[1]-0.2],get here(){return on;},joy(){joy=1.6;},
    stay(v,now){if(on!==v){on=v;if(v)k=now?1:0;}if(v&&now)k=1;P.g.visible=sh.visible=v||k>0;},
    // n＝多晚（0～1）、cam＝鏡頭、near＝小泡離它多遠
    tick(dt,t,n,near){wm.opacity=0.25+n*0.75;cm.emissiveIntensity=0.22-n*0.08;g.position.y=at[1]+Math.sin(t*0.18)*0.5;k=Math.max(0,Math.min(1,k+(on?dt*0.45:-dt*0.6)));if(!on&&!k){P.g.visible=sh.visible=false;return;}
      const e=1-Math.pow(1-k,3);joy=Math.max(0,joy-dt);P.g.position.set(park[0]+(1-e)*5,y0+(1-e)*15+Math.sin(t*1.5)*0.1,park[1]-(1-e)*7);P.g.rotation.y=park[2];
      const b=Math.sin(t*2.1)*0.035;P.body.scale.set(1+b,1-b,1+b);P.body.rotation.z=joy>0?Math.sin(t*9)*0.12:0;P.face(joy>0||near<3?'happy':t%4.3<0.13?'sleep':'open');sh.material.opacity=0.16*e;}};}

/* ---------- 平面的圖：從窗子看進去、桌上的紙條 ---------- */
export function drawWindow(q,w,H,s){q.save();q.scale(w/320,H/220);q.fillStyle='#f1dcb8';q.fillRect(0,0,320,220);const g=q.createRadialGradient(232,96,8,232,96,190);g.addColorStop(0,'rgba(255,236,176,.95)');g.addColorStop(1,'rgba(214,168,118,.55)');q.fillStyle=g;q.fillRect(0,0,320,220);
  q.fillStyle='#c99a68';q.fillRect(0,168,320,52);q.strokeStyle='rgba(120,78,44,.35)';q.lineWidth=2;[182,199].forEach(y=>{q.beginPath();q.moveTo(0,y);q.lineTo(320,y);q.stroke();});
  const rr=(x,y,a,b,r,c)=>{q.fillStyle=c;q.beginPath();q.roundRect(x,y,a,b,r);q.fill();};
  // 小床：鋪得很整齊
  rr(20,96,12,84,5,'#8a6242');rr(134,122,10,58,5,'#8a6242');rr(26,134,112,34,8,'#fffaf0');rr(56,128,84,38,10,'#cfe3d8');q.fillStyle='#b4d3c4';for(let i=0;i<5;i++){q.beginPath();q.arc(70+i*15,147,3.2,0,7);q.fill();}rr(30,118,36,20,9,'#ffffff');
  // 層架：書、茶壺、小鴿子
  rr(34,58,96,7,3,'#8a6242');[['#d58c74',22],['#8fae92',26],['#e7c46b',20],['#8a8fc4',24]].forEach(([c,h],i)=>rr(42+i*10,58-h,8,h,2,c));q.save();q.translate(108,44);q.scale(17,17);q.fillStyle='#fffaf0';path(q,ARTS.bird);q.fill();q.restore();
  // 小桌子：兩個杯墊，一個杯子
  q.save();q.translate(-20,0);
  rr(176,132,104,8,4,'#a9794f');rr(222,140,10,40,3,'#8a6242');q.fillStyle='#d9b98c';[[204,131],[250,131]].forEach(([x,y])=>{q.beginPath();q.ellipse(x,y,17,4.5,0,0,7);q.fill();});rr(238,108,24,21,6,'#fffaf0');q.strokeStyle='#fffaf0';q.lineWidth=4;q.beginPath();q.arc(263,118,6,-1.4,1.4);q.stroke();q.fillStyle='#ffffff';[[243,107,6],[251,105,7],[258,107,5]].forEach(([x,y,r])=>{q.beginPath();q.arc(x,y,r,0,7);q.fill();});
  if(s.milk>2){q.fillStyle='#d9574a';q.beginPath();q.moveTo(250,123);q.bezierCurveTo(240,115,247,111,250,115);q.bezierCurveTo(253,111,260,115,250,123);q.fill();}
  q.restore();
  // 窗邊：從外面看進來，燈在最前面
  q.save();q.translate(-26,-4);
  q.fillStyle='#c97f5c';q.beginPath();q.moveTo(276,220);q.lineTo(270,186);q.lineTo(316,186);q.lineTo(310,220);q.fill();q.strokeStyle='#7fae7a';q.lineWidth=5;q.beginPath();q.moveTo(293,186);q.quadraticCurveTo(296,160,291,146);q.stroke();const l=q.createRadialGradient(291,128,2,291,128,54);l.addColorStop(0,'rgba(255,246,206,1)');l.addColorStop(0.35,'rgba(255,218,134,.75)');l.addColorStop(1,'rgba(255,218,134,0)');q.fillStyle=l;q.fillRect(236,74,84,108);q.fillStyle='#fff6d6';q.beginPath();q.ellipse(291,130,15,17,0,0,7);q.fill();
  q.restore();
  // 圓圓的窗框
  q.fillStyle='#fbf6ec';q.beginPath();q.rect(0,0,320,220);q.ellipse(160,110,158,108,0,0,Math.PI*2,true);q.fill('evenodd');q.strokeStyle='#a9794f';q.lineWidth=7;q.beginPath();q.ellipse(160,110,157,107,0,0,7);q.stroke();q.restore();}
export function drawNote(q,w,H,s){q.save();q.scale(w/320,H/220);q.fillStyle='#b98a5c';q.fillRect(0,0,320,220);q.strokeStyle='rgba(90,56,30,.25)';q.lineWidth=2;for(let i=0;i<7;i++){q.beginPath();q.moveTo(0,18+i*32);q.quadraticCurveTo(160,8+i*34,320,20+i*31);q.stroke();}
  q.translate(160,112);q.rotate(-0.035);q.shadowColor='rgba(60,36,18,.35)';q.shadowBlur=12;q.shadowOffsetY=4;q.fillStyle='#fffaf0';q.fillRect(-122,-92,244,186);q.shadowColor='transparent';q.fillStyle='#4f6a5c';q.textBaseline='middle';q.textAlign='left';q.font='700 19px "Noto Sans TC",sans-serif';['燈我留著，水壺在架上。','想住多久，都可以。'].forEach((t,i)=>q.fillText(t,-104,-66+i*28));
  q.save();q.translate(88,-22);q.scale(16,16);q.fillStyle='#8fb7a2';path(q,ARTS.bird);q.fill();q.restore();q.strokeStyle='rgba(120,96,70,.3)';q.setLineDash([5,5]);q.beginPath();q.moveTo(-104,2);q.lineTo(104,2);q.stroke();q.setLineDash([]);
  // 下面那種歪歪的字
  q.fillStyle='#8a5a38';q.font='700 21px "Noto Sans TC",sans-serif';[['我出門一下。',32],['燈不用關。',66]].forEach(([t,y],j)=>[...t].forEach((c,i)=>{q.save();q.translate(-94+i*25,y+Math.sin(i*2.3+j)*3.5);q.rotate(Math.sin(i*1.7+j*2)*0.16);q.fillText(c,-10,0);q.restore();}));
  q.strokeStyle='rgba(168,112,63,.4)';q.lineWidth=4;q.beginPath();q.arc(78,58,24,0.3,6);q.stroke();q.restore();}
