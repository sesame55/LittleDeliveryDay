// 小小送貨日：烤爐島（從麵包店後面的雲橋走過去，Pip 的師傅 Rye 的家）。
// 整座島是一顆烤得剛好的大麵包：外圈是麵包皮，中間一座巨大的磚窯。和燈塔島一樣是獨立的小場景，這裡只管長什麼樣子、哪裡走得過去；
// 對話和文字在 data.js 的 OVEN，流程（帶可頌來、揉麵、進爐、坐著等、出爐）在 index.html 的「烤爐島」區塊。
// 座標：島中心 (0,0)，草地高度約 0；+z 是雲橋和小鎮那一側，磚窯在後面（−z），窯口朝前。

import * as Sky from './skyland.js';

const EDGE=15.5,BRIDGE=[14.7,25.1],OVN=[0,-6.8,4.9];   // 草地半徑、雲橋走得到的範圍（z）、磚窯的中心（x,z）和半徑
const TBL=[-5.9,3.0],HOUSE=[9.7,-5.6],BENCH=[6.0,0.6];   // 大木桌、吐司屋、長椅的位置
const MOUTH=1.02;                                         // 窯口檯面的高度
// 小鎮這一側：麵包店後面、島邊圍欄的開口（a＝角度，度）。遠方看得到的烤爐島在 FAR（離鎮中心多遠、多低）
export const GATE={i:52,a:189},FAR=[84,-8.5];

// 可頌：一節一節的，兩頭尖。lean＝歪多少（0＝很正）
export function croissant(H,g,m,s=1,lean=0){const n=9;for(let i=0;i<n;i++){const k=i/(n-1)*2-1,r=(0.175-Math.abs(k)**1.7*0.115)*(1+(i%2)*0.07),a=k*1.12,o=H.sph(r*s,m,Math.sin(a)*0.42*s,(r*0.86+lean*k*0.1+(lean?Math.sin(i*2.3)*0.018*lean:0))*s,(Math.cos(a)-0.72)*-0.36*s+lean*k*k*0.06*s,g,12);
    o.scale.set(0.82,0.92,1.14);o.rotation.y=a*0.9+lean*0.3*k;o.rotation.z=lean*k*0.45;}return g;}

export function build(T,H){const {rbox,cyl,sph,mesh,mat,canvasTex}=H,B=Sky.open(T,H,{seed:191,span:19,puff:9});
  const {scene,over,col,spots,tick,wood,woodD,cream,gold,group,flat,rnd,halo,box,spot,m4,q0,v1,v2,c1}=B;
  const crust=0xc98a4b,crustL=0xe8c08a,crustD=0x8f5a33,brick=0xb8705a,brickD=0x9a5a47,flour=0xfffaf0,h=(x,z)=>-Math.max(0,Math.hypot(x,z)-8)*0.014;   // h：草地高度（邊緣低一點點）
  const still=group(scene,0,0,0);   // 不會動、不用變淡的東西都放這裡，最後合成幾塊

  /* ---------- 島：一顆大麵包 ---------- */
  {const top=canvasTex(1024,1024,(q,w)=>{const c=w/2,s=c/EDGE,k=q.createRadialGradient(c,c+OVN[1]*s,OVN[2]*s*0.8,c,c,c);k.addColorStop(0,'#e3c48c');k.addColorStop(0.3,'#cfc284');k.addColorStop(0.62,'#b5c07c');k.addColorStop(0.93,'#a9b974');k.addColorStop(1,'#cbb277');q.fillStyle=k;q.fillRect(0,0,w,w);
     for(let i=0;i<900;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*c;q.fillStyle=['rgba(255,250,225,.16)','rgba(120,140,70,.14)','rgba(210,160,90,.13)'][i%3];q.beginPath();q.ellipse(c+Math.cos(a)*r,c+Math.sin(a)*r,2+rnd()*9,1+rnd()*5,rnd()*3,0,7);q.fill();}
     [[TBL[0],TBL[1]+0.4,3.1],[TBL[0]+2.6,TBL[1]+2.2,1.2],[1.2,-0.6,2.0],[-1.6,0.6,1.1]].forEach(([x,z,r])=>{const g=q.createRadialGradient(c+x*s,c+z*s,0,c+x*s,c+z*s,r*s);g.addColorStop(0,'rgba(255,252,244,.62)');g.addColorStop(0.6,'rgba(255,252,244,.3)');g.addColorStop(1,'rgba(255,252,244,0)');q.fillStyle=g;q.fillRect(0,0,w,w);});});   // 灑出來的麵粉
   const R=[0,5,8,11,13.5,EDGE],g=new T.LatheGeometry(R.map(r=>new T.Vector2(Math.max(0.001,r),h(r,0))).reverse(),96),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,0.5+p.getX(i)/EDGE/2,0.5-p.getZ(i)/EDGE/2);
   g.computeVertexNormals();const o=mesh(g,new T.MeshStandardMaterial({map:top,roughness:0.95,side:T.DoubleSide}),0,0,0,scene);o.castShadow=false;
   // 麵包皮：越往下烤得越深，側邊一圈割紋
   const prof=[[EDGE-0.05,-0.12],[EDGE+0.2,0.1],[EDGE+0.55,0.02],[EDGE+0.95,-0.5],[EDGE+1.05,-1.5],[EDGE+0.6,-2.9],[EDGE-0.8,-4.6],[EDGE-3.4,-6.2],[EDGE-7,-7.4],[4,-8.1],[0.01,-8.3]],b=new T.LatheGeometry(prof.map(([x,y])=>new T.Vector2(x,y)).reverse(),96),bp=b.attributes.position,bc=new Float32Array(bp.count*3);
   const lo=new T.Color(crustD),mid=new T.Color(crust),hi=new T.Color(crustL);for(let i=0;i<bp.count;i++){const y=bp.getY(i),k=(y+8.3)/8.4;(k>0.8?c1.copy(mid).lerp(hi,(k-0.8)*5):c1.copy(lo).lerp(mid,k/0.8)).multiplyScalar(0.95+rnd()*0.08);bc.set([c1.r,c1.g,c1.b],i*3);}
   b.setAttribute('color',new T.BufferAttribute(bc,3));b.computeVertexNormals();const bm=mesh(b,new T.MeshStandardMaterial({vertexColors:true,roughness:0.85,side:T.DoubleSide}),0,0,0,scene);bm.castShadow=false;
   for(let i=0;i<26;i++){const a=i/26*6.283,o=flat(sph(1,mat(0xf0d6a8,0.95),Math.sin(a)*(EDGE+0.82),-1.55,Math.cos(a)*(EDGE+0.82),still,10));o.scale.set(0.34,1.15,0.34);o.rotation.set(0,a,0.5,'YXZ');}}
  // 島邊的石頭是烤過的麵包丁
  for(let i=0;i<20;i++){const a=i*0.314+0.32+(rnd()-0.5)*0.12;if(Math.abs(Math.sin(a/2))<0.16)continue;const s=0.45+rnd()*0.5,x=Math.sin(a)*(EDGE-0.35),z=Math.cos(a)*(EDGE-0.35),o=rbox(s,s*0.8,s,[0xd9a765,0xe6bf86,0xc78f4e][i%3],x,h(x,z)-0.08,z,still,s*0.2);o.rotation.set(rnd()*0.3,rnd()*3,rnd()*0.3);}
  // 泡芙樹：樹幹是長棍麵包，樹冠是撒了糖粉的泡芙
  const TREE=[[-12.4,5.6,1.05],[-12.2,-6.0,1.15],[12.6,6.4,1.0],[7.2,11.4,0.85],[-6.6,-12.0,1.0],[-8.4,10.8,0.9]];
  TREE.forEach(([x,z,s],k)=>{const g=group(still,x,h(x,z),z,k);cyl(0.14*s,0.2*s,1.5*s,0xb98a54,0,0,0,g,10);[[0,2.0,0,0.86],[0.62,1.72,0.1,0.56],[-0.58,1.78,-0.16,0.58],[0.06,1.7,0.6,0.5],[-0.1,1.76,-0.6,0.5]].forEach(([a,y,b,r],i)=>{sph(r*s,i?0xe3b878:0xecc88e,a*s,y*s,b*s,g,14).scale.y=0.82;const t=flat(sph(r*0.8*s,flour,a*s,(y+r*0.25)*s,b*s,g,12));t.scale.y=0.72;});box(x,z,0.3,0.3,1.6);});

  /* ---------- 餅乾踏腳石：從雲橋走到大木桌和磚窯 ---------- */
  {const L=[];for(let i=0;i<12;i++){const t=i/11;L.push([Math.sin(t*2.6)*0.5,14.6-t*13.4]);}for(let i=1;i<5;i++){const t=i/4.6;L.push([0.2-t*3.6,7.6-t*1.9]);}
   L.forEach(([x,z],i)=>{const r=0.62+rnd()*0.14,g=group(still,x+(rnd()-0.5)*0.3,h(x,z)+0.0,z,rnd()*6);flat(cyl(r,r*1.04,0.09,[0xdeb06f,0xd4a05e,0xe6bd80][i%3],0,0,0,g,18));for(let j=0;j<6;j++){const a=j*1.05+rnd(),d=(0.2+rnd()*0.55)*r;flat(sph(0.055+rnd()*0.03,0x6b4530,Math.cos(a)*d,0.09,Math.sin(a)*d,g,7)).scale.y=0.5;}});}
  const free=(x,z)=>Math.hypot(x,z)<EDGE-0.8&&Math.hypot(x-OVN[0],z-OVN[1])>OVN[2]+0.7&&!(Math.abs(x)<1.7&&z>-2.5)&&!(Math.abs(x-TBL[0])<3.6&&Math.abs(z-TBL[1])<3.2)&&!(Math.hypot(x-HOUSE[0],z-HOUSE[1])<3.6)&&!(x>3.4&&x<8&&z>-2.6&&z<3.8);
  {const g=new T.InstancedMesh(new T.ConeGeometry(0.07,0.42,4),mat(0xffffff,0.95),420);let k=0,n=0;while(k<420&&n++<4000){const a=rnd()*6.283,r=Math.sqrt(rnd())*EDGE,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z))continue;const s=0.55+rnd()*0.7;g.setMatrixAt(k,m4.compose(v1.set(x,h(x,z)+0.16*s,z),q0.setFromAxisAngle(v2.set(0,0,1),(rnd()-0.5)*0.5),v2.set(s,s,s)));g.setColorAt(k++,c1.setHex([0xc3bb6a,0xa9b56e,0xd6c078,0x98ab66][k%4]));}q0.identity();g.count=k;g.receiveShadow=true;scene.add(g);}

  /* ---------- 小麥田：左後方一片，風吹過會慢慢搖 ---------- */
  {const stem=new T.InstancedMesh(new T.CylinderGeometry(0.018,0.026,1,4).translate(0,0.5,0),mat(0xd8b45e,0.95),300),ear=new T.InstancedMesh(new T.SphereGeometry(1,6,5),mat(0xe9c062,0.9),300),g=group(scene,-11.2,0,-0.6),L=[];g.userData.move=true;
   for(let i=0;i<300;i++){const r=Math.sqrt(rnd()),a=rnd()*6.283,x=Math.cos(a)*r*1.75,z=Math.sin(a)*r*3.6;L.push([x,z,0.95+rnd()*0.4,rnd()*6]);}
   const lay=t=>{L.forEach(([x,z,y,p],i)=>{const w=Math.sin(t*1.3+x*0.7+z*0.5)*0.1+Math.sin(t*2.1+p)*0.03;m4.compose(v1.set(x,h(x-11.2,z-0.6),z),q0.setFromAxisAngle(v2.set(0,0,1),-w),v2.set(1,y,1));stem.setMatrixAt(i,m4);ear.setMatrixAt(i,m4.compose(v1.set(x+Math.sin(w)*y,h(x-11.2,z-0.6)+Math.cos(w)*y,z),q0,v2.set(0.055,0.16,0.055)));});q0.identity();stem.instanceMatrix.needsUpdate=ear.instanceMatrix.needsUpdate=true;};
   lay(0);stem.frustumCulled=ear.frustumCulled=false;stem.castShadow=ear.castShadow=true;g.add(stem,ear);let f=0;tick.push((dt,t)=>{if(++f%2)lay(t);});box(-11.2,-0.6,1.5,3.3,1.2);
   const s=group(still,-9.2,h(9.2,3),3.5,0.6);cyl(0.05,0.07,1.0,woodD,0,0,0,s,8);rbox(1.0,0.42,0.07,wood,0,0.82,0,s,0.03);{const t=canvasTex(200,80,q=>{q.fillStyle='#a9794f';q.fillRect(0,0,200,80);q.fillStyle='#fff3d8';q.font='700 44px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('小麥田',100,42);});flat(mesh(new T.PlaneGeometry(0.92,0.37),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,1.03,0.04,s));}}

  /* ---------- 大磚窯 ---------- */
  const ovenG=group(scene,OVN[0],0,OVN[1]),fireL=new T.PointLight(0xff9a50,26,17,1.5);fireL.position.set(0,2.2,-0.9);scene.add(fireL);
  const brickT=canvasTex(512,512,(q,w)=>{q.fillStyle='#8f5444';q.fillRect(0,0,w,w);for(let r=0;r<16;r++)for(let i=-1;i<9;i++){const x=i*64+(r%2)*32,k=(r*7+i*13+60)%6;q.fillStyle=['#c27a62','#b56c55','#cd8a6e','#aa6350','#c67f63','#d59a7c'][k];q.beginPath();q.roundRect(x+3,r*32+3,58,26,5);q.fill();q.fillStyle='rgba(255,235,210,.16)';q.fillRect(x+7,r*32+5,48,4);}});brickT.wrapS=brickT.wrapT=T.RepeatWrapping;
  const brickM=(u,v)=>{const t=brickT.clone();t.needsUpdate=true;t.repeat.set(u,v);return new T.MeshStandardMaterial({map:t,roughness:0.92});};
  {const g=ovenG,R=OVN[2];cyl(R+0.35,R+0.55,0.85,0xcdb79a,0,-0.1,0,g,48);cyl(R+0.42,R+0.42,0.12,0xe5d3b8,0,0.72,0,g,48);
   // 圓頂：窯口的地方挖開
   const d=new T.SphereGeometry(R,72,36,0,6.2832,0,Math.PI/2).toNonIndexed(),p=d.attributes.position,keep=[],A={};for(const n in d.attributes)A[n]=[];
   for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;if(z>1.5&&Math.abs(x)<1.95&&y<2.75-(x/1.95)**2*0.8)continue;for(let j=0;j<3;j++)for(const n in A){const a=d.attributes[n];for(let c=0;c<a.itemSize;c++)A[n].push(a.array[(i+j)*a.itemSize+c]);}}
   const g2=new T.BufferGeometry();for(const n in A)g2.setAttribute(n,new T.BufferAttribute(new Float32Array(A[n]),d.attributes[n].itemSize));const dome=mesh(g2,brickM(7,3),0,0.8,0,g);dome.scale.y=0.98;
   // 頂上撒了糖粉，邊邊往下滴
   const cap=sph(R*1.012,flour,0,0.8,0,g,40);cap.geometry=new T.SphereGeometry(R*1.012,56,10,0,6.2832,0,0.6);cap.scale.y=0.985;for(let i=0;i<17;i++){const a=i/17*6.283+0.2,L=0.5+((i*5)%4)*0.17,th=0.585+L*0.05,o=sph(1,flour,Math.sin(a)*Math.sin(th)*R*0.985,0.8+Math.cos(th)*R*0.965,Math.cos(a)*Math.sin(th)*R*0.985,g,14);o.scale.set(0.36+((i*3)%3)*0.05,0.17,L);o.rotation.set(th,a,0,'YXZ');}
   // 窯口：往前伸的拱門、一圈磚、石頭檯面
   const W=1.75,zf=R-0.15,arch=(r1,r2,depth,m,z)=>{const s=new T.Shape();s.moveTo(-r1,0);s.lineTo(-r1,0.45);s.absarc(0,0.45,r1,Math.PI,0,true);s.lineTo(r1,0);s.lineTo(r2,0);s.lineTo(r2,0.45);s.absarc(0,0.45,r2,0,Math.PI,false);s.lineTo(-r2,0);s.closePath();const o=mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:26}),m,0,MOUTH-0.02,z,g);return o;};
   arch(W+0.42,W-0.02,2.5,mat(brickD,0.92),zf-2.3);for(let i=0;i<=16;i++){const a=i/16*Math.PI,b=rbox(0.36,0.52,0.3,[0xd59a7c,0xc27a62,0xdca68a][i%3],0,0,0,g,0.05);b.position.set(Math.cos(a)*(W+0.2),MOUTH+0.45+Math.sin(a)*(W+0.2),zf+0.22);b.rotation.z=a-Math.PI/2;}
   [-1,1].forEach(s=>rbox(0.5,0.5,0.3,0xc27a62,s*(W+0.2),MOUTH-0.02,zf+0.22,g,0.05));
   rbox(W*2+1.3,0.2,1.5,0xe5d3b8,0,MOUTH-0.2,zf+0.35,g,0.05);[-1.5,0,1.5].forEach(x=>rbox(0.4,0.86,1.1,brickD,x,0,zf+0.3,g,0.05));rbox(W*2-0.2,0.05,3.6,0x7a4636,0,MOUTH-0.04,zf-1.7,g,0.01);
   // 窯裡：暖暖的火光
   const ft=canvasTex(128,256,(q,w,hh)=>{const k=q.createLinearGradient(0,0,0,hh);k.addColorStop(0,'#8c3a1e');k.addColorStop(0.45,'#d9682c');k.addColorStop(0.8,'#ffb14e');k.addColorStop(1,'#ffe29a');q.fillStyle=k;q.fillRect(0,0,w,hh);}),fm=new T.MeshBasicMaterial({map:ft,side:T.DoubleSide,toneMapped:false});fm.userData.keep=true;
   const back=flat(mesh(new T.PlaneGeometry(W*2.1,2.5),fm,0,MOUTH+1.2,zf-3.2,g)),tun=flat(arch(W+0.12,W-0.03,3.1,new T.MeshBasicMaterial({color:0xb5522a,toneMapped:false}),zf-3.25));tun.material.userData.keep=true;back.userData.move=tun.userData.move=true;
   // 煙囪（有一點歪）、柴堆、大木鏟
   const ch=group(g,1.3,4.6,-1.1);ch.rotation.z=-0.07;ch.rotation.x=0.03;const cm=brickM(1.6,1.6);mesh(new T.CylinderGeometry(0.78,0.95,3.0,24),cm,0,1.5,0,ch);cyl(0.98,0.98,0.32,brickD,0,2.95,0,ch,24);cyl(0.84,0.84,0.14,0xe5d3b8,0,3.25,0,ch,24);
   {const w=group(g,-3.9,0,4.0,0.55);for(let r=0;r<3;r++)for(let i=0;i<4-r;i++){const c=cyl(0.2,0.2,1.3,[0xa9794f,0xb98a5e,0x97683f][(i+r)%3],0,0,0,w,10);c.rotation.x=Math.PI/2;c.position.set((i-(3-r)/2)*0.41,0.2+r*0.35,0);const e=cyl(0.15,0.15,0.02,0xe2c394,0,0,0,w,10);e.rotation.x=Math.PI/2;e.position.set((i-(3-r)/2)*0.41,0.2+r*0.35,0.66);}}
   {const p=group(g,3.15,0,4.35,0.25);p.rotation.z=-0.16;cyl(0.045,0.05,3.1,wood,0,0.7,0,p,8);rbox(0.86,1.0,0.07,0xcda274,0,-0.05,0,p,0.16);}
   box(OVN[0],OVN[1]+4.9,2.35,0.75,3);box(-3.9,OVN[1]+4.0,0.95,0.75,1.2);
   g.userData.fm=fm;g.userData.back=back;}
  // 窯裡的小火：一朵一朵都有臉，會跳舞
  const flames=[];{const fg=group(ovenG,0,MOUTH,OVN[2]-1.75);fg.userData.move=true;const lg=new T.LatheGeometry([[0,0],[0.15,0.03],[0.215,0.13],[0.2,0.27],[0.12,0.43],[0.05,0.56],[0,0.66]].map(([x,y])=>new T.Vector2(x,y)),14),face=canvasTex(64,48,q=>{q.fillStyle='#7a3214';[20,44].forEach(x=>{q.beginPath();q.ellipse(x,18,4,5.5,0,0,7);q.fill();});q.strokeStyle='#7a3214';q.lineWidth=3.5;q.lineCap='round';q.beginPath();q.arc(32,25,7,0.3,Math.PI-0.3);q.stroke();q.fillStyle='rgba(255,120,80,.5)';[10,54].forEach(x=>{q.beginPath();q.ellipse(x,28,6,4,0,0,7);q.fill();});}),fcM=new T.MeshBasicMaterial({map:face,transparent:true,depthWrite:false,toneMapped:false});fcM.userData.keep=true;
   const cols=[0xffc24a,0xffa436,0xffd873,0xff8f3a],ms=cols.map(c=>{const m=new T.MeshBasicMaterial({color:c,toneMapped:false});m.userData.keep=true;return m;});
   [[-1.2,-0.5,1],[-0.72,-1.0,1.25],[-0.3,-0.55,0.85],[0.14,-1.1,1.35],[0.55,-0.6,0.95],[0.98,-1.0,1.2],[1.3,-0.4,0.8],[-1.35,-1.25,1.3],[1.4,-1.3,1.3],[-0.02,-0.1,0.55]].forEach(([x,z,s],i)=>{const g=group(fg,x,0,z);const b=flat(mesh(lg,ms[i%4],0,0,0,g));b.scale.setScalar(1);const f=flat(mesh(new T.PlaneGeometry(0.26,0.195),fcM,0,0.2,0.235,g));f.renderOrder=2;g.scale.setScalar(s);g.traverse(o=>{o.receiveShadow=false;});flames.push({g,x,s,p:i*1.7});});}
  // dance＝跳得多高（放可頌進去、出爐的時候會更高興）
  const fire={dance:0,goal:0,heat:0};
  tick.push((dt,t)=>{fire.dance+=(fire.goal-fire.dance)*Math.min(1,dt*2);const D=fire.dance;flames.forEach(f=>{const a=t*(3+D*2.4)+f.p,j=Math.abs(Math.sin(a));f.g.position.y=j*(0.03+D*0.3);f.g.position.x=f.x+Math.sin(a*0.5)*(0.03+D*0.07);f.g.rotation.z=Math.sin(a*0.5)*(0.08+D*0.16);f.g.scale.set(f.s*(1.06-j*0.1),f.s*(0.92+j*0.2+D*0.06),f.s);});
    const k=0.88+Math.sin(t*6.7)*0.06+Math.sin(t*11.9)*0.06;ovenG.userData.fm.color.setScalar(0.86+k*0.14+D*0.12);fireL.intensity=(16+nightK*26+D*18)*k;ovenH.material.opacity=(0.25+nightK*0.45+D*0.25)*k;});
  const ovenH=halo(scene,0,2.0,OVN[1]+OVN[2]+0.6,9);
  spot('fire',ovenG,[1.9,OVN[1]+OVN[2]+2.0],1.05,4.15);spots.at(-1).star.set(1.95,2.1,OVN[1]+OVN[2]+0.9);
  // 放可頌進窯、等出爐時站的地方
  const mouth=new T.Vector3(-0.35,0,OVN[1]+OVN[2]+2.05);

  /* ---------- 大木桌：揉麵的地方 ---------- */
  const TY=0.86;
  {const g=group(still,TBL[0],0,TBL[1]);rbox(4.6,0.13,1.45,0xcda274,0,TY-0.13,0,g,0.05);[-2.0,2.0].forEach(x=>[-0.5,0.5].forEach(z=>rbox(0.18,TY-0.1,0.18,woodD,x,0,z,g,0.03)));rbox(4.1,0.07,1.0,wood,0,0.2,0,g,0.02);
   [[-1.4,0.42,0xf4ead6],[-0.7,0.36,0xefe2c8],[1.3,0.44,0xf4ead6]].forEach(([x,r,c],i)=>{const s=sph(r,c,x,0.27+r*0.72,0.02,g,14);s.scale.set(1,0.82,0.8);cyl(r*0.3,r*0.5,0.14,c,x,0.27+r*1.42,0.02,g,12);});   // 桌下的麵粉袋
   const pin=group(g,1.55,TY+0.1,0.3,0.5);const c=cyl(0.1,0.1,0.8,0xd9b98c,0,0,0,pin,14);c.rotation.z=Math.PI/2;c.position.set(0,0,0);[-0.5,0.5].forEach(x=>{const k=cyl(0.045,0.045,0.18,woodD,0,0,0,pin,8);k.rotation.z=Math.PI/2;k.position.set(x,0,0);});
   cyl(0.3,0.2,0.2,0xdfe6ea,-1.75,TY,-0.25,g,20);flat(cyl(0.265,0.265,0.02,flour,-1.75,TY+0.17,-0.25,g,20));sph(0.13,flour,-1.75,TY+0.19,-0.25,g,12).scale.y=0.6;[[-1.55,0.3],[-1.72,0.42]].forEach(([x,z])=>sph(0.085,0xf3e3cd,x,TY+0.07,z,g,10).scale.set(1,0.85,1.2));
   const f=flat(mesh(new T.CircleGeometry(0.62,28),mat(flour,1),0,TY+0.006,0,g));f.rotation.x=-Math.PI/2;f.scale.set(1.35,0.85,1);box(TBL[0],TBL[1],2.3,0.72,1.0);}
  // 桌上的麵團：ball 一顆 → cover 蓋布長高 → flat 攤開 → 捲一圈一圈 → raw 捲好的可頌
  const doughM=mat(0xf3dfb8,0.75),dough={g:group(scene,TBL[0],TY,TBL[1]),mode:'ball',size:1,goal:1,sq:0,turn:0,turnTo:0};
  {const g=dough.g,ball=group(g,0,0,0),b=sph(0.34,doughM,0,0.25,0,ball,24);b.scale.y=0.76;const cl=canvasTex(128,128,q=>{q.fillStyle='#fbf6ea';q.fillRect(0,0,128,128);q.fillStyle='rgba(201,111,92,.34)';for(let i=0;i<8;i+=2){q.fillRect(i*16,0,16,128);q.fillRect(0,i*16,128,16);}});
   const cloth=group(g,0,0,0),c=mesh(new T.SphereGeometry(0.42,28,12,0,6.2832,0,1.5),new T.MeshStandardMaterial({map:cl,roughness:0.95,side:T.DoubleSide}),0,0,0,cloth);c.scale.y=0.84;const hem=mesh(new T.CylinderGeometry(0.42,0.5,0.06,28,1,true),c.material,0,0.03,0,cloth);hem.castShadow=false;
   const sheet=group(g,0,0,0),s=new T.Shape();s.moveTo(-0.62,-0.3);s.quadraticCurveTo(-0.66,-0.36,-0.56,-0.36);s.lineTo(0.56,-0.36);s.quadraticCurveTo(0.66,-0.36,0.62,-0.3);s.lineTo(0.06,0.5);s.quadraticCurveTo(0,0.56,-0.06,0.5);s.closePath();const sm=mesh(new T.ExtrudeGeometry(s,{depth:0.05,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:3}),doughM,0,0.02,0,sheet);sm.rotation.x=-Math.PI/2;
   const roll=cyl(0.1,0.1,1,doughM,0,0,0,sheet,16);roll.rotation.z=Math.PI/2;roll.position.set(0,0.1,0.33);const raw=croissant(H,group(g,0,0,0),doughM,1.05,1);Object.assign(dough,{ball,cloth,sheet,sm,roll,raw,n:0});}
  Object.assign(dough,{
    set(m){this.mode=m;this.ball.visible=m==='ball';this.cloth.visible=m==='cover';this.sheet.visible=m==='flat';this.raw.visible=m==='raw';this.n=0;if(m==='ball'){this.size=this.goal=1;}},
    press(){this.sq=1;this.turnTo+=0.9;},           // 揉一下：先壓扁，再慢慢彈回來
    rollUp(n){this.n=n;this.sq=0.6;if(n>=3)this.set('raw');}});
  dough.set('ball');
  tick.push((dt,t)=>{const d=dough;d.sq*=Math.exp(-dt*3.4);d.size+=(d.goal-d.size)*Math.min(1,dt*1.5);d.turn+=(d.turnTo-d.turn)*Math.min(1,dt*6);const s=d.size*(1+Math.sin(t*2)*0.012);
    d.ball.scale.set(s*(1+d.sq*0.42),s*(1-d.sq*0.5),s*(1+d.sq*0.42));d.ball.rotation.y=d.turn;d.cloth.scale.setScalar(s*(1+Math.sin(t*2.4)*0.015));
    const k=1-d.n*0.3;d.sm.scale.set(1,Math.max(0.1,k),1);d.roll.visible=d.n>0;d.roll.scale.set(1+d.n*0.2,1,1+d.n*0.2);d.roll.position.z=0.36-d.n*0.24;d.roll.rotation.y=d.n*0.12;});
  // 端在手上、在窯裡、出爐以後的可頌（g 的位置由流程擺；bake 0＝生的、1＝烤好）
  const bread={g:group(scene,0,0,0),m:new T.MeshStandardMaterial({color:0xf3dfb8,roughness:0.62}),bake:0,goal:0,s:1,sGoal:1,raw:new T.Color(0xf3dfb8),done:new T.Color(0xd58a3c)};bread.board=rbox(1.1,0.05,0.75,0xcda274,0,-0.05,0,bread.g,0.02);bread.c=croissant(H,group(bread.g,0,0,0),bread.m,1.05,1);bread.g.visible=false;
  tick.push(dt=>{const b=bread;if(!b.g.visible)return;b.bake+=(b.goal-b.bake)*Math.min(1,dt*0.55);b.s+=(b.sGoal-b.s)*Math.min(1,dt*0.8);b.m.color.copy(b.raw).lerp(b.done,b.bake);b.c.scale.setScalar(b.s);});
  // Pip 的紙袋：正的可頌一顆，底下還有一顆歪的
  const bag={g:group(scene,0,0,0),k:0};{const g=bag.g,p=0xd9b98c;rbox(0.5,0.56,0.3,p,0,0,0,g,0.03);for(let i=0;i<7;i++){const o=rbox(0.075,0.08,0.31,p,-0.21+i*0.07,0.53,0,g,0.01);o.rotation.z=0.75;}const t=canvasTex(128,96,q=>{q.fillStyle='#fffaf0';q.fillRect(0,0,128,96);q.fillStyle='#8a4a3a';q.font='700 34px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('給師傅',64,34);q.font='700 26px "Noto Sans TC",sans-serif';q.fillText('很正！',64,70);});flat(mesh(new T.PlaneGeometry(0.34,0.255),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,0.29,0.156,g));
   bag.good=group(g,0,0.95,0);bag.bad=group(g,0,0.95,0);const m=mat(0xd58a3c,0.62);croissant(H,bag.good,m,0.95,0);croissant(H,bag.bad,m,0.95,1.5);bag.good.visible=bag.bad.visible=false;g.visible=false;}

  /* ---------- 長椅：坐著等可頌烤好 ---------- */
  {const g=group(still,BENCH[0]+0.35,0,BENCH[1],-Math.PI/2);[-0.2,0.03,0.26].forEach(z=>rbox(4.5,0.09,0.19,wood,0,0.36,z,g,0.03));[-0.62,-0.4].forEach((z,i)=>{const b=rbox(4.5,0.2,0.07,wood,0,0.62+i*0.27,-0.42,g,0.03);b.rotation.x=-0.1;});[-1.9,0,1.9].forEach(x=>{rbox(0.13,0.4,0.6,woodD,x,0,0.02,g,0.03);const b=rbox(0.11,0.85,0.1,woodD,x,0.3,-0.48,g,0.03);b.rotation.x=-0.1;});
   [[-1.05,0xc96f5c],[1.05,0xe7c46b]].forEach(([x,c])=>{const p=rbox(1.05,0.13,0.6,c,x,0.45,0.04,g,0.06);p.castShadow=false;});box(BENCH[0]+0.65,BENCH[1],0.5,2.3,0.9);}

  /* ---------- 吐司屋：師傅的家 ---------- */
  const houseG=group(scene,HOUSE[0],0,HOUSE[1],-0.62),winM=new T.MeshStandardMaterial({color:0xffe3a0,emissive:0xffc860,emissiveIntensity:0.35,roughness:0.5});
  {const g=houseG,toast=(w,hh)=>{const s=new T.Shape(),a=w/2;s.moveTo(-a,0);s.lineTo(-a,hh*0.58);s.bezierCurveTo(-a-0.55,hh*0.66,-a-0.5,hh,-a+0.55,hh);s.quadraticCurveTo(0,hh*1.07,a-0.55,hh);s.bezierCurveTo(a+0.5,hh,a+0.55,hh*0.66,a,hh*0.58);s.lineTo(a,0);s.closePath();return s;},ex=(w,hh,d,c,z)=>mesh(new T.ExtrudeGeometry(toast(w,hh),{depth:d,bevelEnabled:true,bevelSize:0.07,bevelThickness:0.07,bevelSegments:3,curveSegments:14}),mat(c,0.9),0,0,z,g);
   ex(3.6,3.7,3.3,0xb9783f,-1.75);ex(3.25,3.45,0.1,0xf3dcb0,1.62);ex(3.25,3.45,0.1,0xf3dcb0,-1.88);
   {const s=new T.Shape();s.moveTo(-0.62,0);s.lineTo(-0.62,1.15);s.absarc(0,1.15,0.62,Math.PI,0,true);s.lineTo(0.62,0);s.closePath();const d=mesh(new T.ExtrudeGeometry(s,{depth:0.1,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:2}),mat(0x8a5a40),-0.5,0.06,1.78,g);d.castShadow=false;sph(0.06,gold,-0.12,0.95,1.96,g,10);rbox(1.7,0.12,0.7,0xe5d3b8,-0.5,0,2.0,g,0.04);}
   {const w=group(g,0.98,1.72,1.8);const c=flat(cyl(0.42,0.42,0.05,winM,0,0,0,w,28));c.rotation.x=Math.PI/2;c.position.set(0,0,0);const r=mesh(new T.TorusGeometry(0.44,0.07,10,30),mat(woodD),0,0,0.03,w);r.castShadow=false;rbox(0.05,0.84,0.05,woodD,0,-0.42,0.04,w,0.01);rbox(0.84,0.05,0.05,woodD,0,-0.025,0.04,w,0.01);}
   {const w=group(g,0,2.75,1.82);const c=flat(cyl(0.24,0.24,0.05,winM,0,0,0,w,20));c.rotation.x=Math.PI/2;c.position.set(0,0,0);mesh(new T.TorusGeometry(0.26,0.05,8,24),mat(woodD),0,0,0.03,w).castShadow=false;}
   const butter=rbox(1.05,0.24,0.95,0xf7d97a,0.2,3.72,0.1,g,0.08);butter.rotation.set(0.03,0.4,-0.05);   // 屋頂上融了一半的奶油
   [[0.75,3.62,1.5,0.2,0.5],[0.0,3.68,1.62,0.16,0.35],[-0.5,3.7,1.0,0.3,0.12]].forEach(([x,y,z,r,l])=>{const o=sph(r,0xf7d97a,x,y-l*0.3,z,g,12);o.scale.y=l/r*0.8;});
   const a=Math.abs(Math.cos(0.62)),b=Math.sin(0.62);box(HOUSE[0],HOUSE[1],1.9*a+1.8*b-0.35,1.8*a+1.9*b-0.35,4);g.userData.h=halo(g,0.98,1.72,2.1,2.6);}
  // 屋旁的曬衣繩：抹布，和一件很小的圍裙
  {const x=11.6,z=1.6,g=group(scene,x,h(x,z),z,-1.2);const s=group(g,0,0,0);[-1.7,1.7].forEach(a=>{cyl(0.06,0.08,2.0,woodD,a,0,0,s,8);rbox(0.5,0.07,0.07,woodD,a,1.86,0,s,0.02);});const l=cyl(0.012,0.012,3.4,0xf0e6d2,0,0,0,s,5);l.rotation.z=Math.PI/2;l.position.set(0,1.86,0);Sky.bake(T,s);
   const hang=[];[[-0.98,0.7,0.75,0xc96f5c],[0.98,0.66,0.62,0xe7c46b]].forEach(([a,w,l,c])=>{const p=group(g,a,1.86,0);rbox(w,l,0.03,c,0,-l,0,p,0.012);rbox(w,0.07,0.034,flour,0,-l+0.08,0,p,0.012);hang.push(p);});
   {const p=group(g,0,1.86,0);rbox(0.62,0.56,0.035,0xf7efdf,0,-0.92,0,p,0.05);rbox(0.36,0.4,0.035,0xf7efdf,0,-0.4,0,p,0.03);[-0.15,0.15].forEach(a=>rbox(0.035,0.14,0.03,0xc96f5c,a,-0.06,0,p,0.01));[-0.4,0.4].forEach(a=>{const r=rbox(0.24,0.035,0.03,0xc96f5c,a,-0.47,0,p,0.01);r.rotation.z=a>0?-0.5:0.5;});rbox(0.3,0.2,0.05,0xefe2c8,0,-0.76,0.01,p,0.02);const t=canvasTex(96,48,q=>{q.fillStyle='#efe2c8';q.fillRect(0,0,96,48);q.fillStyle='#b5564a';q.font='700 30px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('Pip',48,26);});flat(mesh(new T.PlaneGeometry(0.26,0.13),new T.MeshStandardMaterial({map:t}),0,-0.66,0.037,p));hang.push(p);}
   hang.forEach((p,i)=>{[-0.12,0.12].forEach(a=>flat(rbox(0.035,0.1,0.05,wood,a,-0.05,0,p,0.01)));tick.push((dt,t)=>{p.rotation.x=Math.sin(t*1.3+i*1.1)*0.12+0.05;});});
   box(x-1.7*0.36,z-1.7*0.93,0.12,0.12,1.9);box(x+1.7*0.36,z+1.7*0.93,0.12,0.12,1.9);spot('apron',g,[x-1.35,z+0.45],1.15,2.45);}
  // 門邊的木箱：寫了一半的信
  {const x=6.55,z=-4.0,g=group(scene,x,0,z,-0.35),s=group(g,0,0,0);cyl(0.34,0.4,0.5,0x9a7448,0,0,0,s,14);rbox(0.72,0.4,0.5,0xb98a5e,0,0.5,0,s,0.03);rbox(0.62,0.03,0.4,0x5a4030,0,0.875,0,s,0.01);for(let i=0;i<7;i++){const e=rbox(0.4,0.26,0.012,i%3?0xfffaf0:0xf4ead6,(i%2-0.5)*0.12,0.78,-0.16+i*0.05,s,0.004);e.rotation.set(-0.12+i*0.03,(i%3-1)*0.12,(i%3-1)*0.1);}const q=cyl(0.015,0.005,0.42,0xdfe6ea,0.28,0.86,0.12,s,6);q.rotation.z=-0.4;Sky.bake(T,s);box(x,z,0.32,0.3,1.2);spot('letters',g,[x-0.35,z+1.15],1.0,1.85);}
  // 成品架：學生烤的，每一個都很正；最上面空著一格
  let slot=null;{const x=-6.6,z=-2.7,g=group(scene,x,0,z,0.62),s=group(g,0,0,0);[-1.45,1.45].forEach(a=>rbox(0.1,2.55,0.55,wood,a,0,0,s,0.03));[0.32,0.98,1.64].forEach((y,r)=>{rbox(2.9,0.07,0.6,wood,0,y,0,s,0.02);for(let i=0;i<4;i++)croissant(H,group(s,-1.02+i*0.68,y+0.07,0.05),mat(0xd99a4c,0.65),0.68,0);});rbox(3.1,0.09,0.62,woodD,0,2.5,0,s,0.03);rbox(2.9,0.07,0.6,wood,0,2.18,0,s,0.02);Sky.bake(T,s);
   const t=canvasTex(160,64,q=>{q.fillStyle='#fff6dc';q.fillRect(0,0,160,64);q.fillStyle='#7a4a35';q.font='700 27px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('歪的，放這裡',80,33);});flat(mesh(new T.PlaneGeometry(0.62,0.25),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,2.62,0.32,g));slot=croissant(H,group(g,0,2.59,0),mat(0xd58a3c,0.62),1.05,1.4);slot.visible=false;const a=0.62;box(x,z,1.45*Math.cos(a)+0.1,1.45*Math.sin(a)-0.05,2.4);spot('shelf',g,[x+0.95,z+1.55],1.1,3.25);}
  // 老麵：玻璃罐裡一直在冒泡
  const jar={k:0};{const x=-2.35,z=4.15,g=group(scene,x,0,z),s=group(g,0,0,0);cyl(0.36,0.4,0.62,0xa9794f,0,0,0,s,18);[0.12,0.46].forEach(y=>cyl(0.4,0.4,0.05,0x6b5040,0,y,0,s,18));cyl(0.4,0.4,0.05,0xcda274,0,0.62,0,s,18);cyl(0.21,0.21,0.32,0xf3e3c4,0,0.69,0,s,20);Sky.bake(T,s);const gl=flat(cyl(0.24,0.24,0.52,new T.MeshStandardMaterial({color:0xdcecf0,transparent:true,opacity:0.3,roughness:0.08,depthWrite:false}),0,0.68,0,g,22));gl.renderOrder=3;
   const lid=group(g,0,1.2,0);const c=mesh(new T.SphereGeometry(0.28,20,8,0,6.2832,0,1.25),mat(0xc96f5c,0.95),0,-0.06,0,lid);c.scale.y=0.45;const r=mesh(new T.TorusGeometry(0.25,0.02,6,24),mat(0xf0e6d2),0,-0.02,0,lid);r.rotation.x=Math.PI/2;
   const bs=[0,1,2,3,4,5].map(i=>{const o=flat(sph(0.05,0xfffdf6,0,0.8,0,g,8));return {o,p:i/6};});tick.push((dt,t)=>{jar.k=Math.max(0,jar.k-dt*0.5);bs.forEach((b,i)=>{const k=(t*(0.16+jar.k*0.5)+b.p)%1;b.o.position.set(Math.cos(i*2.1)*0.13,0.76+k*0.27,Math.sin(i*2.1)*0.13);b.o.scale.setScalar(0.4+Math.sin(k*Math.PI)*(0.8+jar.k*0.8));});lid.position.y=1.2+Math.abs(Math.sin(t*(3+jar.k*6)))*(0.012+jar.k*0.07);});
   box(x,z,0.34,0.34,1.3);spot('jar',g,[x+0.35,z+1.05],0.95,1.75);}

  /* ---------- 雲橋頭：兩根桿麵棍、島名牌 ---------- */
  const lampM=new T.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd27a,emissiveIntensity:0.5,roughness:0.4}),halos=[];
  [-1.35,1.35].forEach(x=>{const g=group(scene,x,h(0,14.6),14.5);cyl(0.17,0.17,1.15,0xd9b98c,0,0.12,0,g,16);cyl(0.07,0.07,0.25,woodD,0,-0.1,0,g,10);cyl(0.07,0.07,0.2,woodD,0,1.27,0,g,10);flat(sph(0.17,lampM,0,1.6,0,g,14));halos.push(halo(g,0,1.6,0,2.2));box(x,14.5,0.18,0.18,1.6);});
  {const g=group(still,2.95,h(2.9,13.3),13.2,-0.28);cyl(0.06,0.08,1.25,woodD,0,0,0,g,8);const t=canvasTex(256,96,q=>{q.fillStyle='#f4ecdc';q.fillRect(0,0,256,96);q.strokeStyle='#a9794f';q.lineWidth=8;q.strokeRect(4,4,248,88);q.fillStyle='#5b4a3a';q.font='700 52px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('烤爐島',128,51);});
   rbox(1.3,0.52,0.08,wood,0,1.02,0,g,0.03);flat(mesh(new T.PlaneGeometry(1.2,0.44),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,1.28,0.045,g));box(2.95,13.2,0.12,0.12,1.4);}
  B.bridge(new T.Vector3(3,-4.6,88),15.5);

  /* ---------- 遠方：小鎮和燈塔 ---------- */
  {const g=group(scene,4,-5,96);farTown(H,g);const m=new Set(Sky.bake(T,g));g.traverse(o=>{o.castShadow=o.receiveShadow=false;});void m;}

  Sky.bake(T,still);Sky.bake(T,ovenG);Sky.bake(T,houseG);
  ovenG.traverse(o=>{o.userData.spot='fire';});
  const FO=Sky.fader(T,ovenG),FH=Sky.fader(T,houseG);let nightK=0,snap=false;
  tick.push(dt=>{FO.tick(dt,snap);FH.tick(dt,snap);snap=false;houseG.userData.h.material.opacity=nightK*0.8*FH.op;});

  return {isle:true,id:'oven',zone:'ground',scene,over,col,spots,tick,items:null,h,dough,bread,bag,fire,jar,
    start:new T.Vector3(0,0,21.7),seat:new T.Vector3(1.4,0,11.6),host:{x:1.1,z:11.0,ry:0,y:0,top:3.0},exit:new T.Vector3(0,0,24.5),mouth,MOUTH,TY,
    // 師傅和小泡站的地方：桌子兩側、窯口旁、長椅上兩個位子（face＝坐著時面向窯口）、Pip 一起來時師傅讓出來的位置（Pip 站中間揉麵）
    at:{table:[TBL[0],TBL[1]+1.55],hostTable:[TBL[0],TBL[1]-1.5],via:[-2.3,TBL[1]-1.4],hostOven:[2.75,OVN[1]+OVN[2]+2.1],hostBench:[BENCH[0]+0.32,BENCH[1]-1.05],bench:[BENCH[0]+0.32,BENCH[1]+1.05],getUp:[BENCH[0]-1.35,BENCH[1]+1.2],face:-1.75,hostUp:[BENCH[0]-1.4,BENCH[1]-1.3],hostSide:[TBL[0]-2.15,TBL[1]-1.5],more:[TBL[0]+1.5,TBL[1]+1.55],bench0:new T.Vector3(BENCH[0]-0.95,0,BENCH[1]+0.9)},seatY:0.2,
    chimney:new T.Vector3(1.5,8.15,OVN[1]-1.1),
    clamp(p,r){if(p.z>BRIDGE[0]-0.4&&Math.abs(p.x)<1.25||p.z>BRIDGE[0]+0.3){p.x=Math.max(-0.75,Math.min(0.75,p.x));p.z=Math.min(BRIDGE[1],p.z);return;}
      const d=Math.hypot(p.x,p.z)||1,o=EDGE-0.7;if(d>o){p.x*=o/d;p.z*=o/d;}
      const a=p.x-OVN[0],b=p.z-OVN[1],q=Math.hypot(a,b)||0.01,i=OVN[2]+0.35+r;if(q<i){p.x=OVN[0]+a/q*i;p.z=OVN[1]+b/q*i;}},
    floor(x,z,zone,t){return z>BRIDGE[0]?-0.12+Math.sin(t*0.7+z*0.5)*0.05:h(x,z);},
    // 鏡頭和小泡中間有磚窯或吐司屋擋著，就讓它變淡
    see(cam,p){const near=(cx,cz)=>{const dx=cam.position.x-p.x,dz=cam.position.z-p.z,l=dx*dx+dz*dz||1,k=Math.min(1,((cx-p.x)*dx+(cz-p.z)*dz)/l);if(k<=0)return 99;   // 在小泡後面，擋不到
        return Math.hypot(p.x+dx*k-cx,p.z+dz*k-cz);};
      FO.goal=near(OVN[0],OVN[1])<OVN[2]+0.4?0.12:1;FH.goal=near(...HOUSE)<2.9?0.12:1;if(this.snap){this.snap=false;snap=true;}},
    env(E,night,cloudNight){nightK=night;B.env(E,night,cloudNight);lampM.emissiveIntensity=0.5+night*1.6;winM.emissiveIntensity=0.35+night*1.3;halos.forEach(o=>{o.material.opacity=night*0.55;});},
    season(){},quality:B.quality,dress(s){slot.visible=!!s.crooked;},
    poke(k){if(k==='jar')jar.k=1;if(k==='fire')fire.dance=1;}};}   // 查看的時候，老麵冒大泡泡、小火跳高

/* ---------- 遠方的迷你小鎮和燈塔（從烤爐島看回去） ---------- */
function farTown(H,g){const {rbox,cyl,sph,mat}=H;cyl(12.6,12.2,0.8,0xa9c48a,0,-0.8,0,g,36);cyl(12.1,3,7.5,0xb89a78,0,-8.3,0,g,20);
  [[4.6,-3.2,2.3,1.9,0xd58c74,0x8fae92],[0.4,1.4,3.6,2.2,0xe0a878,0x8a5a40],[-4.6,2.6,1.8,2.6,0x8a8fc4,0x5f64a0],[-2.6,-4.2,1.8,1.6,0xb9cad6,0x5a86a8],[1.8,-6.4,1.8,1.6,0xe9e2d0,0x7f9a86],[7.4,2.0,1.6,1.5,0xf0dcc4,0xd98f7e]].forEach(([x,z,w,h,a,b])=>{rbox(w,h,w,a,x,0,z,g,0.1);const r=cyl(0.05,w*0.86,h*0.6,b,x,h,z,g,4);r.rotation.y=Math.PI/4;rbox(w*0.4,h*0.3,0.1,0xffe3a0,x,h*0.35,z-w/2,g,0.02);});
  for(let i=0;i<26;i++){const a=i*2.399,r=7.2+(i*37%10)*0.45,s=0.6+(i%4)*0.12;sph(s,[0x86ab78,0x7a9f6e,0x9cbf8c][i%3],Math.cos(a)*r,s*0.9,Math.sin(a)*r,g,8).scale.y=1.15;}
  cyl(4.5,2,3,0xb89a78,-30,-2.6,14,g,16);cyl(4.6,4.6,0.4,0xa9c48a,-30,0.3,14,g,20);for(let i=0;i<4;i++)cyl(1.0-i*0.08,1.08-i*0.08,1.7,i%2?0xc9624f:0xf6efe2,-30,0.6+i*1.7,14,g,14);cyl(0.7,0.7,0.9,0xffe3a0,-30,7.4,14,g,12);cyl(0.05,1.0,1.0,0xc9624f,-30,8.3,14,g,14);}

/* ---------- 小鎮這一側：圍欄的開口、雲橋、遠方的烤爐島 ---------- */
// rails＝那一段圍欄的橫桿（雲橋來的日子像小門一樣打開）
export function gate(T,H,{scene,rails,M,radius}){const {rbox,cyl,sph,mesh,mat,canvasTex}=H,a=GATE.a*Math.PI/180,ux=Math.cos(a),uz=Math.sin(a),at=(u,v)=>[ux*(radius+u)-uz*v,uz*(radius+u)+ux*v];   // u＝往島外、v＝沿著島邊
  const g=new T.Group();g.visible=false;g.userData.noPick=true;scene.add(g);
  // 開口旁的小路牌：畫著一顆可頌
  {const [x,z]=at(-1.5,2.0),s=new T.Group();s.position.set(x,0,z);s.rotation.y=Math.atan2(-ux,-uz)+0.35;g.add(s);cyl(0.06,0.08,1.3,0x7a5438,0,0,0,s,8);rbox(1.25,0.5,0.08,0xa9794f,0,1.0,0,s,0.05);const t=canvasTex(256,96,q=>{q.fillStyle='#f4ecdc';q.fillRect(0,0,256,96);q.strokeStyle='#a9794f';q.lineWidth=8;q.strokeRect(4,4,248,88);q.fillStyle='#5b4a3a';q.font='700 42px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('往 烤爐島',128,51);});const f=mesh(new T.PlaneGeometry(1.14,0.42),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,1.25,0.045,s);f.castShadow=false;}
  // 遠方的烤爐島：一顆浮在雲上的大麵包，煙囪一直冒煙
  const [fx,fz]=[ux*FAR[0],uz*FAR[0]],far=new T.Group();far.position.set(fx,FAR[1],fz);far.rotation.y=Math.atan2(-ux,-uz);g.add(far);
  {const b=new T.Group();far.add(b);const l=sph(1,0xc98a4b,0,0,0,b,28);l.scale.set(9.6,5,9.6);const top=cyl(8.9,9.2,0.5,0xb9bf7a,0,2.0,0,b,36);void top;const cut=sph(1,0xe8c08a,0,1.1,0,b,30);cut.scale.set(9.75,1.5,9.75);const o=sph(1,0xb8705a,0,2.3,-2.2,b,24);o.scale.set(4.4,4.5,4.4);const c=sph(1,0xfffaf0,0,3.7,-2.2,b,20);c.scale.set(3.2,3.35,3.2);cyl(0.6,0.75,2.8,0x9a5a47,1.5,5.6,-3,b,12);rbox(2.4,2.6,2,0xb9783f,6,2.4,-1.8,b,0.4);
   for(let i=0;i<7;i++){const x=Math.sin(i*2.4)*7.4,z=Math.cos(i*2.4)*7.4;sph(0.8,0xe3b878,x,3.4,z,b,8);}const d=new T.Mesh(new T.CircleGeometry(1.5,20,0,Math.PI),new T.MeshBasicMaterial({color:0xffb14e,toneMapped:false,fog:false}));d.position.set(0,2.6,2.3);b.add(d);
   const cm=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:0.25});[[0,-3.6,2,9],[8,-3.4,1,6],[-8,-3.5,2,6.5],[4,-3.9,7,6],[-4,-3.8,7.5,6]].forEach(([x,y,z,r])=>{const m=sph(r,cm,x,y,z,b,14);m.scale.y=0.3;});Sky.bake(T,b);b.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=false;if(!m.material.isMeshBasicMaterial){m.material=m.material.clone();m.material.fog=false;}}});}
  // 雲橋
  const N=26,geo=new T.SphereGeometry(1,14,10),im=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffeede,emissiveIntensity:0.35}),N*5),P=[],m4=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s3=new T.Vector3();im.frustumCulled=false;im.receiveShadow=true;im.visible=false;g.add(im);
  {const [sx,sz]=at(0.7,0),A=new T.Vector3(sx,-0.35,sz),E=new T.Vector3(fx-ux*8.6,FAR[1]+2.1,fz-uz*8.6);for(let i=0;i<N;i++){const t=i/(N-1),p=A.clone().lerp(E,t);p.y=A.y+(E.y-A.y)*(t*t*0.75+t*0.25);[[0,0,1.05],[0.75,-0.1,0.72],[-0.75,-0.1,0.74],[0.3,-0.12,0.86],[-0.35,-0.14,0.84]].forEach(([w,dy,r],k)=>P.push({p,w:w*(1+t*0.5),dy,r:r*(1+t*0.45),i,k}));}}
  let k=0,on=false;const smoke=new T.Vector3();far.updateMatrixWorld(true);far.localToWorld(smoke.set(1.5,9,-3));
  return {g,smoke,ip:at(-1.15,0),out:at(4,0),
    show(v){g.visible=v;},                          // 遠方的島和路牌看得到了嗎
    bridge(v,now){if(on!==v){on=v;im.visible=v;k=now?1:0;}if(v&&now)k=1;},
    get hasBridge(){return on;},
    tick(dt,t){if(rails)rails.rotation.y+=((on?-1.75:0)-rails.rotation.y)*Math.min(1,dt*2.2);if(!on)return;k=Math.min(1,k+dt*0.3);
      P.forEach((o,n)=>{const e=Math.max(0,Math.min(1,k*30-o.i)),r=o.r*e*(1+Math.sin(t*0.9+o.i*0.7+o.k)*0.03);im.setMatrixAt(n,m4.compose(v.set(o.p.x-uz*o.w,o.p.y+o.dy+Math.sin(t*0.7+o.i*0.5)*0.05,o.p.z+ux*o.w),q,s3.set(r,r*0.42,r)));});im.instanceMatrix.needsUpdate=true;}};}

/* ---------- Rye：用戴廚師帽的麻糬模型換色，帽子拉高、加上捲捲的大鬍子和粗眉毛 ---------- */
// 顏色存在頂點上，換色時保留原本的明暗；帽子和口袋是同一塊，只拉高帽子那段
export function dressRye(T,H,model){const cols={char_player_mochi:0xe3bd8a,char_player_mochi_1:0x7a4a35,char_player_mochi_3:0x8f4a3c};   // 身體（在爐子旁邊站久了，烤成淺褐色）、背帶、圍裙
  model.updateMatrixWorld(true);model.traverse(o=>{if(!o.isMesh)return;const c=cols[o.name];
    if(c){const a=o.geometry.attributes.color,k=new T.Color(c);let s=0;for(let i=0;i<a.count;i++)s+=(a.getX(i)+a.getY(i)+a.getZ(i))/3;s=s/a.count||1;const n=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){const l=Math.min(1.35,(a.getX(i)+a.getY(i)+a.getZ(i))/3/s);n[i*3]=k.r*l;n[i*3+1]=k.g*l;n[i*3+2]=k.b*l;}o.geometry=o.geometry.clone();o.geometry.setAttribute('color',new T.BufferAttribute(n,3));}
    if(o.name==='char_player_mochi_4'){const p=o.geometry.attributes.position,w=new T.Box3().setFromObject(o),g=new T.Box3().setFromBufferAttribute(p),k=(g.max.y-g.min.y)/(w.max.y-w.min.y),y0=g.min.y+(1.68-w.min.y)*k,n=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const y=p.getY(i);n[i*3]=p.getX(i);n[i*3+1]=y>y0?y0+(y-y0)*1.75:y;n[i*3+2]=p.getZ(i);}o.geometry=o.geometry.clone();o.geometry.setAttribute('position',new T.BufferAttribute(n,3));o.geometry.computeVertexNormals();}});}
export function beard(T,{sph,rbox}){const g=new T.Group(),m=new T.MeshStandardMaterial({color:0x7d5a42,roughness:1}),hair=(x,y,z,r,sx=1)=>{const o=sph(r,m,x,y,z,g,12);o.scale.set(sx,0.85,0.6);o.castShadow=false;return o;};
  [-1,1].forEach(s=>[[0.07,0,0.03,0.085,1.2],[0.17,-0.025,0.02,0.082,1.2],[0.265,-0.02,-0.01,0.068,1.1],[0.34,0.02,-0.045,0.052,1],[0.385,0.08,-0.07,0.038,1]].forEach(([x,y,z,r,k])=>hair(x*s,y,z,r,k)));
  [-1,1].forEach(s=>{const b=rbox(0.17,0.055,0.05,m,s*0.21,0.31,-0.02,g,0.024);b.rotation.z=-s*0.16;b.castShadow=false;});return g;}

/* ---------- 查看大磚窯時的圖：十朵小火（查看視窗用） ---------- */
export function drawFire(q,w,h){q.save();q.scale(w/320,h/220);const g=q.createRadialGradient(160,190,20,160,120,190);[['#ffe29a',0],['#ffb14e',0.35],['#c9582a',0.75],['#6e2c1a',1]].forEach(([c,k])=>g.addColorStop(k,c));q.fillStyle=g;q.fillRect(0,0,320,220);
  q.fillStyle='#7a4636';q.fillRect(0,186,320,34);
  [[42,1.15,0],[84,0.9,2],[121,1.25,1],[160,0.95,3],[200,1.3,0],[240,0.92,1],[280,1.12,2],[64,0.62,1],[180,0.6,2],[261,0.6,3]].forEach(([x,s,c],i)=>{const front=i>6,y=front?204:188,H=78*s,W=25*s,t=(i%2?1:-1)*5*s;q.fillStyle=['#ffc24a','#ff9f36','#ffd873','#ff8f3a'][c];q.beginPath();q.moveTo(x+t,y-H);q.bezierCurveTo(x+W*0.5,y-H*0.66,x+W*1.15,y-H*0.36,x+W*0.86,y-H*0.1);q.quadraticCurveTo(x+W*0.6,y,x,y);q.quadraticCurveTo(x-W*0.6,y,x-W*0.86,y-H*0.1);q.bezierCurveTo(x-W*1.15,y-H*0.36,x-W*0.5,y-H*0.66,x+t,y-H);q.fill();
    q.fillStyle='rgba(255,250,215,.55)';q.beginPath();q.ellipse(x,y-H*0.17,W*0.56,H*0.15,0,0,7);q.fill();q.fillStyle='#7a3214';[-1,1].forEach(k=>{q.beginPath();q.ellipse(x+k*7*s,y-H*0.27,2.6*s,3.6*s,0,0,7);q.fill();});q.strokeStyle='#7a3214';q.lineWidth=2.2*s;q.lineCap='round';q.beginPath();q.arc(x,y-H*0.22,4.6*s,0.3,Math.PI-0.3);q.stroke();q.fillStyle='rgba(255,110,70,.45)';[-1,1].forEach(k=>{q.beginPath();q.ellipse(x+k*13*s,y-H*0.2,3.8*s,2.4*s,0,0,7);q.fill();});});
  q.strokeStyle='#b8705a';q.lineWidth=16;q.beginPath();q.moveTo(4,220);q.lineTo(4,96);q.bezierCurveTo(8,-22,312,-22,316,96);q.lineTo(316,220);q.stroke();q.strokeStyle='rgba(255,225,190,.5)';q.lineWidth=2;for(let i=0;i<13;i++){const a=Math.PI+i/12*Math.PI;q.beginPath();q.moveTo(160+Math.cos(a)*148,100+Math.sin(a)*88);q.lineTo(160+Math.cos(a)*166,100+Math.sin(a)*104);q.stroke();}q.restore();}
