// 小小送貨日：三色島（從花田旁邊的雲橋走過去，Nib 的家，也是 Juno 搬來小鎮以前住的地方）。
// 整座島是一塊浮在雲上的大調色盤，鋪著一張還沒塗完的畫：只有紅、黃、藍有顏色，其他都是白紙加墨線。
// 調出新的顏色時，顏色從調色碗一圈一圈漫開（paint）。這裡只管長什麼樣子、哪裡走得過去；
// 對話和文字在 data.js 的 HUE，流程（交顏料盒、調三種顏色、打開跑腿粉、看第一張畫）在 index.html 的「三色島」區塊。
// 座標：島中心 (0,0)，紙面高度 0；+z 是雲橋和小鎮那一側，七坨顏料在後面（−z）排成一道弧。

import * as Sky from './skyland.js';

const EDGE=15.5,BRIDGE=[14.7,25.1],DISH=[0,1.2],DR=1.75;         // 島的半徑、雲橋走得到的範圍（z）、調色碗的位置和半徑
const HOUSE=[-10,4.4],TREE=[9.5,3.4],EASEL=[-4.6,8.0],HOLE=[6.0,8.7,1.6],NOTCH=Math.atan2(HOLE[0],HOLE[1]);   // 墨水瓶屋、白色大樹、第一張畫、調色盤的拇指洞、洞旁邊凹進去的方向
const INK=0x36415c,PAPER=0xf4f0e6;let c0=null;
// 小鎮這一側：花田左邊、島邊圍欄的開口（i＝第幾段圍欄、a＝角度，度）。遠方看得到的三色島在 FAR（離鎮中心多遠、多低）
export const GATE={i:35,a:127.8},FAR=[82,-9];
// 每一種顏色：r 紅、y 黃、b 藍（一直都有）；o 橘、g 綠、p 紫（調出來的）；k 是跑腿粉。數字是「第幾層」，那一層調出來以後才有顏色
export const COLS={r:0xd9574a,y:0xf0c144,b:0x4a78b8,o:0xe8904a,g:0x7fae6a,p:0x9a7fbf,k:0xf2a9bd};
const LAYER={o:1,g:2,p:3,k:4};
// 島邊離中心多遠：大致是圓的，拇指洞旁邊凹進去一塊
const rim=(x,z)=>{const a=Math.atan2(x,z)-NOTCH,d=Math.atan2(Math.sin(a),Math.cos(a));return EDGE-1.7*Math.exp(-((d/0.36)**2));};

export function build(T,H){const {rbox,cyl,sph,mesh,canvasTex}=H,B=Sky.open(T,H,{seed:353,span:19,puff:9});
  const {scene,over,col,spots,tick,group,flat,rnd,halo,box,spot,m4,q0,v1,v2,c1}=B;

  /* ---------- 會漫開的顏色 ---------- */
  // uR＝每一層的顏色漫到離起點多遠（99＝全部有顏色、-1＝還是白紙），uC＝從哪裡開始
  const uR={value:[99,-1,-1,-1,-1]},uC={value:[0,1,2,3,4].map(i=>i<4?new T.Vector2(...DISH):new T.Vector2(...TREE))},grow=[0,0,0,0,0],uGlow={value:0.2};   // uGlow＝白紙自己亮一點點，看起來才白
  const VERT='attribute float ch;varying float vCh;varying vec3 vPw;\n',FRAG='uniform float uR[5];uniform vec2 uC[5];uniform vec3 uPaper;uniform float uGlow;varying float vCh;varying vec3 vPw;'
    +'float inked(){int c=int(vCh+0.5);float R=uR[c],d=distance(vPw.xz,uC[c])+abs(vPw.y)*0.3+sin(vPw.x*1.7+vPw.z*2.3)*0.35+sin(vPw.z*3.1-vPw.x*1.1)*0.22;return 1.0-smoothstep(R-0.9,R,d);}\n';
  const soak=(m,paper,extra)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uR,uC,uGlow,uPaper:{value:new T.Color(paper)}},extra?.u);
      s.vertexShader=VERT+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCh=ch;vec4 pw=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\npw=instanceMatrix*pw;\n#endif\nvPw=(modelMatrix*pw).xyz;');
      s.fragmentShader=(extra?.head||'')+FRAG+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat sk=inked(),se=smoothstep(0.02,0.45,sk)*(1.0-smoothstep(0.55,0.98,sk));vec3 pp=uPaper;'+(extra?.code||'')+'diffuseColor.rgb=mix(pp,diffuseColor.rgb*(1.0-se*0.3),sk);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=pp*(1.0-sk)*uGlow;');};
    if(extra)m.customProgramCacheKey=()=>'soak_'+extra.key;return m;};
  const chOf=(g,c)=>g.setAttribute('ch',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(c),1));
  // P(顏色, 第幾層, 粗糙度)：這座島用的材質。最後由 ink 合成一塊，並加上墨線
  const pal={},P=(c,l=0,r=0.9)=>{const k=c+'_'+l+'_'+r;if(!pal[k]){pal[k]=new T.MeshStandardMaterial({color:c,roughness:r});pal[k].userData.ch=l;}return pal[k];};
  const lineM=()=>{const m=new T.MeshBasicMaterial({color:INK,side:T.BackSide});m.onBeforeCompile=s=>{s.vertexShader='attribute vec3 sn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=sn*clamp(-(modelViewMatrix*vec4(position,1.0)).z*0.0027,0.014,0.062);');};m.customProgramCacheKey=()=>'inkline';return m;};
  const paintM={},still=group(scene,0,0,0);
  // 把一組東西裡不會動的零件合成一塊（顏色、第幾層存在頂點上），再複製一份往外推一點點、只畫背面，就是墨線。標 userData.move 的自己合成一組；有貼圖或會發光的不動
  function ink(root,own){const L={},lm=own?.line||(paintM.line||(paintM.line=lineM()));
    (function one(top){top.updateMatrixWorld(true);const inv=new T.Matrix4().copy(top.matrixWorld).invert(),by={};
      (function walk(o){for(const c of [...o.children]){if(c.userData.move){one(c);continue;}walk(c);if(!c.isMesh||c.isInstancedMesh||c.material.userData.ch===undefined)continue;const k=c.material.roughness+(c.userData.bare?'n':'');(by[k]||(by[k]=[])).push(c);}})(top);
      for(const k in by){const P=[],N=[],S=[],C=[],K=[],bare=k.endsWith('n'),r=parseFloat(k);
        for(const c of by[k]){const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,c.matrixWorld));const p=g.attributes.position.array,n=g.attributes.normal.array,w=new Map(),key=i=>Math.round(p[i]*500)+'_'+Math.round(p[i+1]*500)+'_'+Math.round(p[i+2]*500);
          for(let i=0;i<p.length;i+=3){const q=key(i),e=w.get(q)||[0,0,0];e[0]+=n[i];e[1]+=n[i+1];e[2]+=n[i+2];w.set(q,e);}
          const sn=new Float32Array(p.length),cc=new Float32Array(p.length),kk=new Float32Array(p.length/3).fill(c.material.userData.ch),q=c.material.color;for(let i=0;i<p.length;i+=3){const e=w.get(key(i)),l=Math.hypot(...e)||1;sn.set([e[0]/l,e[1]/l,e[2]/l],i);cc.set([q.r,q.g,q.b],i);}
          P.push(p);N.push(n);S.push(sn);C.push(cc);K.push(kk);c.removeFromParent();}
        const cat=a=>{const o=new Float32Array(a.reduce((x,y)=>x+y.length,0));let i=0;for(const y of a){o.set(y,i);i+=y.length;}return o;},g=new T.BufferGeometry();
        for(const [n,a,s] of [['position',P,3],['normal',N,3],['sn',S,3],['color',C,3],['ch',K,1]])g.setAttribute(n,new T.BufferAttribute(cat(a),s));
        const bag=own||paintM,m=bag[r]||(bag[r]=soak(new T.MeshStandardMaterial({vertexColors:true,roughness:r}),PAPER)),o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;top.add(o);L[r]=m;
        if(!bare){const e=new T.Mesh(g,lm);e.raycast=()=>{};top.add(e);}}})(root);return L;}

  /* ---------- 島：一塊大調色盤，上面鋪一張紙 ---------- */
  const outline=(k,hole)=>{const s=new T.Shape(),n=160;for(let i=0;i<=n;i++){const a=i/n*6.2832,x=Math.sin(a),z=Math.cos(a),r=rim(x,z)-k;i?s.lineTo(x*r,-z*r):s.moveTo(x*r,-z*r);}const h=new T.Path();h.absarc(HOLE[0],-HOLE[1],HOLE[2]+hole,0,6.2832,true);s.holes.push(h);return s;};
  {const W=1024,s=W/2/EDGE,at=(x,z)=>[W/2+x*s,W/2+z*s];
   // 紙上原本的草稿：淡淡的格線、輔助圓、排線
   const line=canvasTex(W,W,q=>{q.fillStyle='#f6f2e8';q.fillRect(0,0,W,W);q.strokeStyle='rgba(90,120,170,.16)';q.lineWidth=1.5;for(let i=0;i<=26;i++){const p=i*W/26;q.beginPath();q.moveTo(p,0);q.lineTo(p,W);q.moveTo(0,p);q.lineTo(W,p);q.stroke();}
      q.strokeStyle='rgba(54,65,92,.34)';q.setLineDash([10,9]);q.lineWidth=2.2;[[...DISH,3.1],[...DISH,6.6],[...DISH,11.3],[...TREE,2.8],[...HOUSE,3.0]].forEach(([x,z,r])=>{q.beginPath();q.arc(...at(x,z),r*s,0,7);q.stroke();});
      [['r',232],['y',180],['b',128]].forEach(([,d])=>{const a=d*Math.PI/180;q.beginPath();q.moveTo(...at(DISH[0],DISH[1]));q.lineTo(...at(Math.sin(a)*13,Math.cos(a)*13));q.stroke();});q.setLineDash([]);
      q.strokeStyle='rgba(54,65,92,.3)';q.lineWidth=1.8;q.lineCap='round';for(let i=0;i<150;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*EDGE,[x,y]=at(Math.cos(a)*r,Math.sin(a)*r);for(let j=0;j<4;j++){q.beginPath();q.moveTo(x+j*5,y);q.lineTo(x+j*5+4,y-9-rnd()*6);q.stroke();}}});
   // 塗上綠色以後：水彩一層一層疊上去，邊邊比較深
   const wash=canvasTex(W,W,q=>{const k=q.createRadialGradient(W/2,W/2,W*0.06,W/2,W/2,W/2);k.addColorStop(0,'#c9d9a4');k.addColorStop(0.5,'#a9c88a');k.addColorStop(0.92,'#8fb877');k.addColorStop(1,'#7ba868');q.fillStyle=k;q.fillRect(0,0,W,W);
      for(let i=0;i<120;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*W/2,x=W/2+Math.cos(a)*r,y=W/2+Math.sin(a)*r,z=24+rnd()*70,g=q.createRadialGradient(x,y,z*0.2,x,y,z);g.addColorStop(0,'rgba(120,165,95,0)');g.addColorStop(0.86,['rgba(110,158,92,.14)','rgba(225,235,180,.2)','rgba(150,190,120,.16)'][i%3]);g.addColorStop(1,'rgba(120,165,95,0)');q.fillStyle=g;q.beginPath();q.ellipse(x,y,z,z*0.75,a,0,7);q.fill();}
      q.strokeStyle='rgba(70,105,70,.32)';q.lineWidth=1.8;q.lineCap='round';for(let i=0;i<260;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*W/2,x=W/2+Math.cos(a)*r,y=W/2+Math.sin(a)*r;for(let j=0;j<3;j++){q.beginPath();q.moveTo(x+j*5,y);q.lineTo(x+j*5+3,y-8-rnd()*5);q.stroke();}}});
   const g=new T.ShapeGeometry(outline(0.55,0.42),40),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,0.5+p.getX(i)/EDGE/2,0.5+p.getY(i)/EDGE/2);chOf(g,2);
   const m=soak(new T.MeshStandardMaterial({map:wash,roughness:0.96}),PAPER,{key:'ground',u:{uLine:{value:line}},head:'uniform sampler2D uLine;',code:'pp=texture2D(uLine,vMapUv).rgb;'}),o=mesh(g,m,0,0,0,scene);o.rotation.x=-Math.PI/2;o.castShadow=false;
   const b=mesh(new T.ExtrudeGeometry(outline(0.12,0.12),{depth:0.75,bevelEnabled:true,bevelSize:0.12,bevelThickness:0.12,bevelSegments:3,curveSegments:40}),P(0xc99a64,1),0,-0.9,0,still);b.rotation.x=-Math.PI/2;
   // 邊邊滴下來的顏料
   [[232,'r'],[225,'r'],[180,'y'],[173,'y'],[188,'y'],[128,'b'],[135,'b'],[70,'b'],[290,'r'],[330,'y'],[318,'b']].forEach(([d,k],i)=>{const a=d*Math.PI/180,x=Math.sin(a),z=Math.cos(a),r=rim(x,z)+0.06,L=0.7+(i*7%5)*0.28;const c=sph(0.2,P(COLS[k],0,0.35),x*r,-0.35-L*0.4,z*r,still,12);c.scale.set(1,L*2.6,0.7);c.rotation.y=a;});
   [[0,-3.2,0,8],[-6,-3.6,4,5.5],[6,-3.7,-4,5.6],[4,-3.8,6,5],[-5,-3.8,-6,5.4]].forEach(([x,y,z,r])=>{const c=flat(sph(r,B.cloudM,x,y,z,scene,18));c.scale.y=0.34;});}

  /* ---------- 七坨顏料：後面排成一道弧。紅、黃、藍本來就在，其他的調出來才有 ---------- */
  const squeeze=(m,R,h,p,n)=>{const g=new T.LatheGeometry([[0.01,0],[1,0],[1.04,0.1],[0.98,0.24],[0.78,0.42],[0.55,0.6],[0.36,0.75],[0.2,0.87],[0.09,0.95],[0.01,1]].map(([x,y])=>new T.Vector2(x*R,y*h)),56),a=g.attributes.position;
    for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),k=y/h,t=Math.atan2(z,x),q=1+0.115*Math.sin(t*7+k*5+n)*Math.min(1,k*5+0.3)*(1-k*0.5),b=Math.max(0,k-0.7);a.setXYZ(i,x*q+b*b*R*2.6,y-b*b*h*0.7,z*q);}
    g.computeVertexNormals();const N=g.attributes.normal,w=10,L=a.count-w;for(let j=0;j<w;j++){const x=N.getX(j)+N.getX(L+j),y=N.getY(j)+N.getY(L+j),z=N.getZ(j)+N.getZ(L+j),l=Math.hypot(x,y,z)||1;N.setXYZ(j,x/l,y/l,z/l);N.setXYZ(L+j,x/l,y/l,z/l);}return mesh(g,m,0,0,0,p);};
  let i=0;const ARC={k:258,r:232,o:206,y:180,g:154,b:128,p:102},blobs={};
  for(const k in ARC){const a=ARC[k]*Math.PI/180,big='ryb'.includes(k),s=big?1:0.62,x=Math.sin(a)*11.3,z=Math.cos(a)*11.3,g=group(scene,x,0,z,a+Math.PI),b=group(g,0,0,0),m=P(COLS[k],0,0.32),q=c1.setHex(COLS[k]).clone().lerp(new T.Color(0xffffff),0.12).getHex(),lm=P(q,0,0.32);
    squeeze(m,1.72*s,2.9*s,b,i++);[[-1.35,0.75,0.75],[1.45,0.5,0.62],[0.5,1.45,0.6]].forEach(([u,v,r])=>{const o=sph(r*s,m,u*s,0.02,v*s,b,18);o.scale.y=0.3;});const pd=sph(2.02*s,lm,0,0.01,0,b,26);pd.scale.y=0.1;
    ink(b);blobs[k]={g:b,k:big?1:0,goal:big?1:0};b.visible=big;box(x,z,1.75*s,1.75*s,2.4);if(!big)col.at(-1).blob=k;}
  // 還沒有的顏色，地上先畫一個虛線圈
  for(const k of 'ogpk'){const a=ARC[k]*Math.PI/180,t=canvasTex(128,128,q=>{q.strokeStyle='rgba(54,65,92,.6)';q.lineWidth=4;q.setLineDash([11,10]);q.beginPath();q.arc(64,64,54,0,7);q.stroke();}),o=flat(mesh(new T.PlaneGeometry(2.9,2.9),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),Math.sin(a)*11.3,0.02,Math.cos(a)*11.3,scene));o.rotation.x=-Math.PI/2;blobs[k].ring=o;}
  // 三個顏料桶：顏料從大坨那邊流過來
  const tubs={};
  for(const k of 'ryb'){const a=ARC[k]*Math.PI/180,x=Math.sin(a)*5.5,z=Math.cos(a)*5.5,g=group(scene,x,0,z,a+Math.PI),b=group(g,0,0,0),m=P(COLS[k],0,0.32);
    cyl(0.78,0.66,0.72,P(PAPER,0),0,0.03,0,b,26);[0.14,0.52].forEach(y=>cyl(0.72+y*0.13,0.7+y*0.13,0.07,P(0x8d97ab,0),0,y,0,b,26));cyl(0.7,0.7,0.05,m,0,0.725,0,b,26);[[0.4,0.3],[-0.45,0.1]].forEach(([u,v])=>{const d=sph(0.13,m,u*1.75,0.55,v*1.75,b,10);d.scale.set(0.8,1.9,0.8);});
    for(let i=0;i<6;i++){const o=sph(0.62-(i%2)*0.1,m,(rnd()-0.5)*0.3,0.01,-0.95-i*0.62,b,14);o.scale.y=0.07;o.userData.bare=true;}   // 流過來的顏料（在桶子後面，往大坨那邊）
    {const l=group(b,0.42,0.72,-0.1);l.rotation.z=-0.5;cyl(0.04,0.05,0.95,P(0xc99a64,1),0,-0.1,0,l,8);sph(0.11,P(COLS[k],0,0.32),0,0.92,0,l,10);}
    ink(b);const t=canvasTex(96,96,q=>{q.fillStyle='#f6f2e8';q.fillRect(0,0,96,96);q.strokeStyle='#36415c';q.lineWidth=5;q.strokeRect(5,5,86,86);q.fillStyle='#36415c';q.font='700 58px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText({r:'紅',y:'黃',b:'藍'}[k],48,52);});
    const f=flat(mesh(new T.PlaneGeometry(0.42,0.42),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,0.4,0.735,g));f.rotation.x=-0.13;
    g.traverse(o=>{o.userData.spot='tub'+k;});box(x,z,0.8,0.8,1.2);const u=DISH[0]-x,w=DISH[1]-z,l=Math.hypot(u,w);tubs[k]={top:new T.Vector3(x,0.8,z),ip:[x+u/l*1.72,z+w/l*1.72],star:new T.Vector3(x,1.95,z)};}

  /* ---------- 調色碗 ---------- */
  const uA={value:new T.Color(COLS.r)},uB={value:new T.Color(COLS.y)},uM={value:new T.Color(COLS.o)},uK={value:0},uT={value:0},uW={value:0};
  const dish={n:0,g:group(scene,DISH[0],0,DISH[1]),fill:0,goal:0,k:0,kGoal:0,turn:0,turnTo:0,w:0,wTo:0};
  {const g=group(dish.g,0,0,0),w=P(0xfbf9f3,0,0.45),d=mesh(new T.LatheGeometry([[0.01,0.1],[1.0,0.1],[1.05,0.02],[1.2,0.02],[1.26,0.14],[1.62,0.42],[DR,0.62],[DR,0.7],[DR-0.09,0.71],[1.5,0.46],[1.2,0.26],[0.01,0.22]].map(([x,y])=>new T.Vector2(x,y)),56),w,0,0,0,g);d.castShadow=true;const r=mesh(new T.TorusGeometry(DR-0.03,0.045,8,56),P(COLS.b,0,0.45),0,0.685,0,g);r.rotation.x=Math.PI/2;ink(g);
   const m=new T.MeshStandardMaterial({color:0xffffff,roughness:0.22});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uA,uB,uM,uK,uT,uW});s.vertexShader='varying vec2 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position.xy;');
     s.fragmentShader='uniform vec3 uA;uniform vec3 uB;uniform vec3 uM;uniform float uK;uniform float uT;uniform float uW;varying vec2 vP;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat vr=length(vP),va=atan(vP.y,vP.x)-uT+uW*(1.0-vr)*2.6;float st=smoothstep(-0.16,0.16,sin(va+0.6)+sin(vr*7.0+va*3.0)*0.1);diffuseColor.rgb=mix(mix(uA,uB,st),uM,clamp(uK+(uK>0.02&&uK<0.98?sin(vr*9.0-va)*0.12:0.0),0.0,1.0));');};
   const l=mesh(new T.CircleGeometry(1,48),m,0,0.3,0,dish.g);l.rotation.x=-Math.PI/2;l.castShadow=false;dish.l=l;
   const st=group(dish.g,0,0.42,0);{const b=group(st,0.55,0,0);b.rotation.z=-0.42;cyl(0.05,0.06,1.7,P(COLS.y,0,0.5),0,0.32,0,b,10);cyl(0.085,0.07,0.24,P(0xc9ced8,0,0.4),0,0.14,0,b,12);const t=sph(0.12,P(0xfbf9f3,0),0,0.02,0,b,12);t.scale.y=1.5;ink(b);}dish.stick=st;
   dish.g.traverse(o=>{o.userData.spot='dish';});box(...DISH,DR-0.1,DR-0.1,0.9);}
  tick.push((dt,t)=>{const d=dish,e=k=>Math.min(1,dt*k);d.fill+=(d.goal-d.fill)*e(4);d.k+=(d.kGoal-d.k)*e(2.4);d.turn+=(d.turnTo-d.turn)*e(3);d.w+=(d.wTo-d.w)*e(3);uK.value=d.k;uT.value=d.turn;uW.value=d.w;d.l.visible=d.fill>0.02;const r=0.35+d.fill*1.2;d.l.scale.set(r,r,1);d.l.position.y=0.25+d.fill*0.24;d.stick.rotation.y=-d.turn*1.6;d.stick.position.y=0.34+d.fill*0.12+Math.sin(t*1.4)*0.006;});
  Object.assign(dish,{
    pour(k,second){(second?uB:uA).value.setHex(COLS[k]);if(!second){uB.value.setHex(COLS[k]);this.k=this.kGoal=0;this.w=this.wTo=0;}this.goal=second?1:0.62;},
    stir(n,key,hex){uM.value.setHex(hex??COLS[key]);this.turnTo+=2.4;this.wTo=n*0.9;this.kGoal=n>=3?1:n*0.26;},
    empty(){this.goal=0;}});

  /* ---------- 飛過去的那一勺、灑出來的顏料點 ---------- */
  const balls=[];{const g=new T.SphereGeometry(1,14,10);for(let i=0;i<46;i++){const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0xffffff,roughness:0.3}));m.visible=false;m.castShadow=true;scene.add(m);balls.push({m,t:9,life:1,a:new T.Vector3(),b:new T.Vector3(),h:1,s:0.1});}}
  const fling=(a,b,hex,o)=>{const e=balls.find(x=>x.t>=x.life);if(!e)return;e.a.copy(a);e.b.copy(b);e.t=-(o.delay||0);e.life=o.life;e.h=o.h;e.s=o.s;e.end=o.end;e.m.material.color.setHex(hex);};
  tick.push(dt=>{for(const e of balls){if(e.t>=e.life){e.m.visible=false;continue;}e.t+=dt;const k=Math.max(0,Math.min(1,e.t/e.life));e.m.visible=e.t>0;e.m.position.lerpVectors(e.a,e.b,k);e.m.position.y+=Math.sin(k*Math.PI)*e.h;const v=Math.cos(k*Math.PI);e.m.scale.set(e.s,e.s*(1+Math.abs(v)*0.35),e.s);if(e.t>=e.life){e.m.visible=false;e.end?.();}}});
  const mid=new T.Vector3(DISH[0],0.55,DISH[1]);
  const scoop=(k,second,end)=>{fling(tubs[k].top,mid,COLS[k],{life:0.75,h:2.1,s:0.24,end:()=>{dish.pour(k,second);for(let i=0;i<5;i++){const a=i*1.3;fling(mid,v1.set(DISH[0]+Math.cos(a)*1.2,0.5,DISH[1]+Math.sin(a)*1.2),COLS[k],{life:0.4,h:0.5,s:0.07});}end?.();}});for(let i=0;i<3;i++)fling(tubs[k].top,mid,COLS[k],{life:0.8,h:1.9,s:0.09,delay:0.05+i*0.06});};
  // 顏料點灑出去：p＝從哪裡、n＝幾點、hex＝指定色碼（不然用 COLS[k]）、to＝往哪裡飛（不然落在四周的地上）
  const splash=(k,p,n=26,hex,to)=>{p=p||mid;for(let i=0;i<n;i++){const a=i*2.399,r=to?0.4+(i%5)*0.32:3+((i*37)%10)*0.85;fling(p,to?v1.set(to.x+Math.cos(a)*r,to.y-0.6+(i%4)*0.4,to.z+Math.sin(a)*r):v1.set(p.x+Math.cos(a)*r,0.05,p.z+Math.sin(a)*r),hex??COLS[k],{life:0.9+(i%5)*0.12,h:to?1.2:2.4+(i%4)*0.8,s:0.09+(i%3)*0.045,delay:i*0.012});}};

  /* ---------- 白色的大樹：打開跑腿粉以後會開花 ---------- */
  const treeG=group(scene,TREE[0],0,TREE[1]);let petals=null;
  {const g=treeG,bark=P(0xa9784f,1);const tr=mesh(new T.LatheGeometry([[0.62,0],[0.42,0.35],[0.32,1.0],[0.3,1.8],[0.36,2.4]].map(([x,y])=>new T.Vector2(x,y)),16),bark,0,0,0,g);tr.rotation.z=-0.04;[[0.75,2.4,0.2,-0.75,1.5],[-0.7,2.3,0.25,0.75,1.4],[0.05,2.5,-0.5,0.1,1.3]].forEach(([x,y,z,r,l])=>{const b=cyl(0.09,0.17,l,bark,0,0,0,g,8);b.position.set(x*0.75,y,z*0.7);b.rotation.z=r;});
   [[0,4.3,0,1.6],[1.5,3.6,0.35,1.15],[-1.45,3.55,0.4,1.2],[0.5,3.5,1.35,1.05],[-0.6,3.4,-1.3,1.15],[0.9,4.9,-0.5,1.0],[-0.95,4.85,0.2,1.05],[0.1,5.45,0.1,0.95],[-2.3,3.1,-0.2,0.7],[2.35,3.15,-0.1,0.68]].forEach(([x,y,z,r],i)=>{const o=sph(r,P([0xf2a9bd,0xf7c3d0,0xee9bb3][i%3],4),x,y,z,g,20);o.scale.y=0.86;});
   const f=[];for(let i=0;i<30;i++){const a=i*2.399,r=0.9+Math.sqrt(i/30)*2.3,o=sph(0.13,P([0xf2a9bd,0xf9d3dc][i%2],4),Math.cos(a)*r,0.02,Math.sin(a)*r,g,8);o.scale.y=0.18;o.userData.bare=true;f.push(o);}
   box(...TREE,0.6,0.6,3);
   const N=70,im=new T.InstancedMesh(new T.CircleGeometry(0.075,7),new T.MeshStandardMaterial({color:0xf6b8c8,roughness:0.9,side:T.DoubleSide,emissive:0xf2a9bd,emissiveIntensity:0.2}),N);im.frustumCulled=false;im.visible=false;scene.add(im);petals={im,k:0,goal:0};const e=new T.Euler();
   tick.push((dt,t)=>{petals.k+=(petals.goal-petals.k)*Math.min(1,dt*0.8);im.visible=petals.k>0.02;if(!im.visible)return;for(let i=0;i<N;i++){const u=(t*(0.07+(i%7)*0.012)+i*0.618)%1,a=i*2.399+t*0.12,r=1.4+(i%9)*0.36+u*1.5,s=petals.k*(u<0.08?u*12:u>0.92?(1-u)*12:1)*(0.8+(i%3)*0.25);im.setMatrixAt(i,m4.compose(v1.set(TREE[0]+Math.cos(a)*r+Math.sin(t+i)*0.25,2.75*(1-u)+0.06,TREE[1]+Math.sin(a)*r),q0.setFromEuler(e.set(t*1.3+i,i,t+i*2)),v2.set(s,s,s)));}q0.identity();im.instanceMatrix.needsUpdate=true;});}
  // 樹後面的兩張凳子
  {const g=group(scene,0,0,0);[[10.7,6.5,'b'],[9.2,7.3,'r']].forEach(([x,z,k],i)=>{const s=group(g,x,0,z,i);[0,2.09,4.19].forEach(a=>{const l=cyl(0.05,0.06,0.5,P(0xc99a64,1),0,0,0,s,8);l.position.set(Math.cos(a)*0.26,0.25,Math.sin(a)*0.26);l.rotation.set(Math.sin(a)*0.16,0,-Math.cos(a)*0.16);});cyl(0.4,0.4,0.12,P(COLS[k],0,0.7),0,0.5,0,s,22);box(x,z,0.34,0.34,0.7);});ink(g);spot('stools',g,[8.7,5.95],1.05,1.35);spots.at(-1).star.set(9.95,1.35,6.9);}

  /* ---------- 墨水瓶屋：Nib 的家 ---------- */
  const houseG=group(scene,HOUSE[0],0,HOUSE[1],1.18),winM=new T.MeshStandardMaterial({color:0xffedb8,emissive:0xffc860,emissiveIntensity:0.3,roughness:0.5});
  {const g=houseG,gl=P(0x44659f,0,0.3);mesh(new T.LatheGeometry([[0.01,0],[2.05,0],[2.2,0.14],[2.2,2.35],[2.02,2.75],[1.35,3.08],[0.98,3.22],[0.94,3.62],[1.12,3.68],[1.12,3.88],[0.9,3.92],[0.01,3.92]].map(([x,y])=>new T.Vector2(x,y)),44),gl,0,0,0,g);
   cyl(0.88,0.8,0.85,P(0xd2a76d,1),0,3.85,0,g,24);
   // 標籤就是大門和窗戶
   const lab=mesh(new T.CylinderGeometry(2.235,2.235,1.95,30,1,true,-0.72,1.44),P(0xfbf9f3,0),0,1.2,0,g);lab.userData.bare=true;lab.material.side=T.FrontSide;[0.3,2.1].forEach(y=>{const b=mesh(new T.CylinderGeometry(2.25,2.25,0.06,30,1,true,-0.72,1.44),P(COLS.r,0),0,y,0,g);b.userData.bare=true;});
   {const s=new T.Shape();s.moveTo(-0.52,0);s.lineTo(-0.52,1.05);s.absarc(0,1.05,0.52,Math.PI,0,true);s.lineTo(0.52,0);s.closePath();const d=group(g,Math.sin(-0.24)*2.2,0.05,Math.cos(-0.24)*2.2,-0.24);mesh(new T.ExtrudeGeometry(s,{depth:0.1,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:2}),P(COLS.y,0),0,0,-0.02,d);sph(0.055,P(INK,0),0.34,0.8,0.14,d,10);rbox(1.4,0.1,0.6,P(0xfbf9f3,0),0,-0.05,0.25,d,0.04);}
   {const w=group(g,Math.sin(0.42)*2.22,1.42,Math.cos(0.42)*2.22,0.42),c=flat(cyl(0.34,0.34,0.05,winM,0,0,0,w,26));c.rotation.x=Math.PI/2;c.position.set(0,0,0.02);const r=mesh(new T.TorusGeometry(0.36,0.055,8,28),P(COLS.r,0),0,0,0.04,w);void r;rbox(0.04,0.68,0.04,P(INK,0),0,-0.34,0.05,w,0.01);rbox(0.68,0.04,0.04,P(INK,0),0,-0.02,0.05,w,0.01);}
   // 屋頂上插著一支沾水筆
   {const p=group(g,0.25,4.6,0);p.rotation.z=-0.32;cyl(0.07,0.09,1.7,P(COLS.r,0,0.5),0,0.25,0,p,10);cyl(0.1,0.1,0.22,P(0xc9ced8,0,0.35),0,0.12,0,p,12);const n=mesh(new T.ConeGeometry(0.12,0.45,12),P(0xc9ced8,0,0.35),0,-0.08,0,p);n.rotation.x=Math.PI;}
   g.userData.h=halo(g,Math.sin(0.42)*2.5,1.42,Math.cos(0.42)*2.5,2.2);
   box(...HOUSE,1.95,1.95,4);}

  /* ---------- 第一張畫：畫架 ---------- */
  {const g=group(scene,EASEL[0],0,EASEL[1],0.42),s=group(g,0,0,0),w=P(0xc99a64,1);[-0.62,0.62].forEach(x=>{const l=rbox(0.09,2.3,0.09,w,x,0,0,s,0.02);l.rotation.z=-x*0.14;l.rotation.x=-0.1;});{const l=rbox(0.08,2.1,0.08,w,0,0,-0.6,s,0.02);l.rotation.x=0.26;}rbox(1.7,0.09,0.24,w,0,0.62,0.1,s,0.02);const f=rbox(1.86,1.34,0.07,P(0xfbf9f3,0),0,0.72,0.1,s,0.02);f.rotation.x=-0.1;ink(s);
   const t=canvasTex(640,440,(q,a,b)=>drawOld(q,a,b)),p=flat(mesh(new T.PlaneGeometry(1.7,1.17),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,1.4,0.143,g));p.rotation.x=-0.1;box(EASEL[0],EASEL[1],0.75,0.4,2);spot('old',g,[-4.05,10.15],1.15,2.75);}

  /* ---------- 小物：還沒找齊的信、橡皮擦、色票 ---------- */
  {const x=-7.0,z=2.4,g=group(scene,x,0,z,1.15),s=group(g,0,0,0);cyl(0.4,0.44,0.46,P(0xc99a64,1),0,0,0,s,16);rbox(0.86,0.44,0.58,P(COLS.y,0),0,0.46,0,s,0.05);rbox(0.74,0.03,0.46,P(INK,0),0,0.875,0,s,0.01);for(let i=0;i<8;i++){const e=rbox(0.44,0.3,0.014,P([0xfbf9f3,0xf2dfa8,0xe9b3aa,0xb8cbe6][i%4],0),((i%3)-1)*0.1,0.78,-0.18+i*0.05,s,0.004);e.rotation.set(-0.14+i*0.035,(i%3-1)*0.12,(i%3-1)*0.1);}ink(s);box(x,z,0.42,0.4,1.2);spot('letters',g,[x+1.3,z+0.55],1.0,1.85);}
  {const x=7.7,z=-0.7,g=group(scene,x,0,z,-0.5),s=group(g,0,0,0);rbox(0.8,0.62,0.78,P(COLS.r,0),-0.62,0,0,s,0.14);rbox(0.66,0.62,0.78,P(COLS.b,0),0.68,0,0,s,0.14);rbox(0.95,0.66,0.82,P(0xfbf9f3,0),0.06,-0.02,0,s,0.03);for(let i=0;i<26;i++){const a=i*2.399,r=0.25+Math.sqrt(i/26)*0.75;const o=rbox(0.14+(i%3)*0.05,0.05,0.05,P([0xd8d3cb,0xc9c6cc,0xe6b8b0][i%3],0),-0.2+Math.cos(a)*r,0.01,0.95+Math.sin(a)*r*0.55,s,0.02);o.rotation.y=a;o.userData.bare=true;}ink(s);
   const t=canvasTex(160,80,q=>{q.fillStyle='#fbf9f3';q.fillRect(0,0,160,80);q.fillStyle='#36415c';q.font='700 36px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('橡皮擦',80,42);});flat(mesh(new T.PlaneGeometry(0.7,0.35),new T.MeshStandardMaterial({map:t,roughness:0.95}),0.06,0.33,0.422,g));box(x,z,0.95,0.7,0.8);spot('eraser',g,[x-0.95,z+1.55],1.05,1.35);}
  // 色票：八格。調出來的顏色，格子才會填滿
  const chips={};{const x=-7.5,z=-1.5,g=group(scene,x,0,z,0.95),s=group(g,0,0,0);[-0.72,0.72].forEach(a=>rbox(0.1,2.2,0.1,P(0xc99a64,1),a,0,0,s,0.02));rbox(1.75,1.3,0.08,P(0xfbf9f3,0),0,0.86,0.03,s,0.03);ink(s);'rybogpk'.split('').forEach((k,i)=>{const c=flat(mesh(new T.PlaneGeometry(0.32,0.3),new T.MeshStandardMaterial({color:COLS[k],roughness:0.9}),-0.6+(i%4)*0.4,1.78-(i>3?0.48:0),0.078,g));chips[k]=c;});
   const t=canvasTex(440,320,q=>{q.fillStyle='#fbf9f3';q.fillRect(0,0,440,320);q.strokeStyle='#36415c';q.lineWidth=4;for(let i=0;i<8;i++){const a=66+(i%4)*103,b=88+(i>3?122:0);q.setLineDash(i>2?[8,7]:[]);q.strokeRect(a-46,b-42,92,84);q.setLineDash([]);q.beginPath();q.moveTo(a-34,b+56);q.lineTo(a+20+(i*17)%16,b+56);q.stroke();}q.font='700 26px "Noto Sans TC",sans-serif';q.fillStyle='#36415c';q.textAlign='center';q.fillText('色票',220,32);});flat(mesh(new T.PlaneGeometry(1.68,1.22),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,1.51,0.073,g));box(x,z,0.55,0.85,2);spot('chart',g,[x+1.4,z+1.0],1.1,2.65);}

  /* ---------- 畫筆樹、鉛筆圍欄、花和草 ---------- */
  [[-12.9,8.0,1.0,1],[-13.3,-0.9,0.95,2],[-6.9,-12.2,1.1,2],[7.2,-12.0,1.1,1],[13.6,0.6,0.85,2],[12.9,6.6,0.8,1],[-8.6,12.1,0.9,2],[0.0,-13.6,0.95,1]].forEach(([x,z,s,l],i)=>{const g=group(still,x,0,z,i),k='ryb'[i%3];cyl(0.13*s,0.19*s,1.35*s,P(COLS[k],0,0.5),0,0,0,g,12);cyl(0.3*s,0.17*s,0.42*s,P(0xc9ced8,0,0.35),0,1.32*s,0,g,16);
    const c=mesh(new T.LatheGeometry([[0.01,0],[0.32,0.02],[0.62,0.45],[0.72,0.95],[0.6,1.5],[0.34,2.0],[0.12,2.35],[0.01,2.5]].map(([a,b])=>new T.Vector2(a*s,b*s)),20),P(l===1?[0xe8904a,0xefa65a][i%2]:[0x7fae6a,0x94bd78][i%2],l),0,1.7*s,0,g);c.rotation.z=(i%2?-1:1)*0.05;box(x,z,0.32,0.32,1.6);});
  {let d=0.17;while(d<6.12){const x=Math.sin(d),z=Math.cos(d),r=rim(x,z)-0.75,i=Math.round(d*10),k='ryb'[Math.round(d/0.108)%3],h=0.62+((i*7)%5)*0.07;if(Math.hypot(x*r-HOLE[0],z*r-HOLE[1])>HOLE[2]+0.1){const g=group(still,x*r,0,z*r,d);g.rotation.z=((i*3)%5-2)*0.03;cyl(0.13,0.13,h,P(COLS[k],0,0.6),0,0,0,g,6);cyl(0.045,0.13,0.2,P(0xf0d9b0,1),0,h,0,g,6);cyl(0.004,0.045,0.08,P(COLS[k],0,0.6),0,h+0.19,0,g,6);}d+=0.108;}}
  const free=(x,z)=>{const r=Math.hypot(x,z);return r<rim(x,z)-1.4&&Math.hypot(x-HOLE[0],z-HOLE[1])>HOLE[2]+0.7&&!(Math.abs(x)<1.5&&z>3)&&r>3.2&&!col.some(b=>Math.abs(x-b.x)<b.hw+0.25&&Math.abs(z-b.z)<b.hd+0.25);};
  {const geo=new T.ConeGeometry(0.06,0.4,4).translate(0,0.18,0);chOf(geo,2);const g=new T.InstancedMesh(geo,soak(new T.MeshStandardMaterial({color:0xffffff,roughness:0.95}),0x9aa3b4,{key:'grass'}),340);let k=0,n=0;while(k<340&&n++<4000){const a=rnd()*6.283,r=Math.sqrt(rnd())*EDGE,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z))continue;const s=0.55+rnd()*0.7;g.setMatrixAt(k,m4.compose(v1.set(x,0,z),q0.setFromAxisAngle(v2.set(0,0,1),(rnd()-0.5)*0.5),v2.set(s,s,s)));g.setColorAt(k++,c1.setHex([0x7fae6a,0x6fa061,0x9cc47e,0x8ab873][k%4]));}q0.identity();g.count=k;g.receiveShadow=true;scene.add(g);}
  // 花：五片花瓣，紫色調出來以後才有顏色
  {const pt=[],N=[],C=[],K=[],add=(o,c,l)=>{const g=o.toNonIndexed(),k=new T.Color(c);pt.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++){C.push(k.r,k.g,k.b);K.push(l);}};
   add(new T.CylinderGeometry(0.016,0.02,0.34,5).translate(0,0.17,0),0x7fae6a,2);for(let i=0;i<5;i++){const a=i*1.2566;add(new T.SphereGeometry(0.085,7,4).scale(1,0.45,1).translate(Math.cos(a)*0.1,0.36,Math.sin(a)*0.1),i%2?0x9a7fbf:0xae95d0,3);}add(new T.SphereGeometry(0.06,7,4).scale(1,0.7,1).translate(0,0.385,0),0xf0c144,0);
   const g=new T.BufferGeometry();[['position',pt,3],['normal',N,3],['color',C,3],['ch',K,1]].forEach(([n,a,s])=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s)));
   const im=new T.InstancedMesh(g,soak(new T.MeshStandardMaterial({vertexColors:true,roughness:0.9}),PAPER),96);let k=0;[[4.6,4.9],[3.0,9.6],[-2.9,11.0],[10.9,0.6],[-11.6,1.6],[-6.2,-8.6],[4.0,-7.2],[-3.0,-7.4],[-10.6,9.6],[11.4,8.4],[-1.6,5.2],[6.6,-3.6]].forEach(([x,z],c)=>{for(let i=0;i<8;i++){const a=i*2.399+c,r=0.2+Math.sqrt(i/8)*0.85,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;if(!free(X,Z))continue;const s=1.0+rnd()*0.55;im.setMatrixAt(k++,m4.compose(v1.set(X,0,Z),q0.setFromAxisAngle(v2.set(0,1,0),a),v2.set(s,s,s)));}});q0.identity();im.count=k;im.castShadow=im.receiveShadow=true;scene.add(im);}

  /* ---------- 雲橋頭：兩支大鉛筆、一串小旗子、島名牌 ---------- */
  const flags=[],gateG=group(scene,0,0,0),lamps=[],lampM=new T.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd27a,emissiveIntensity:0.45,roughness:0.4}),halos=[],px=2.7,pz=13.5,ph=3.15;
  [[-px,'b'],[px,'r']].forEach(([x,k])=>{const g=group(gateG,x,0,pz);cyl(0.24,0.24,ph,P(COLS[k],0,0.6),0,0,0,g,6);cyl(0.07,0.24,0.42,P(0xf0d9b0,1),0,ph,0,g,6);cyl(0.005,0.07,0.16,P(COLS[k],0,0.6),0,ph+0.41,0,g,6);cyl(0.255,0.255,0.2,P(0xc9ced8,0,0.35),0,0.0,0,g,18);box(x,pz,0.24,0.24,2);lamps.push(flat(sph(0.13,lampM,x,ph-0.42,pz+0.3,gateG,12)));halos.push(halo(scene,x,ph-0.42,pz+0.3,2));});
  {const y=u=>ph-0.25-(1-u*u)*0.62;for(let i=0;i<9;i++){const a=-1+i*2/9,b=-1+(i+1)*2/9,L=Math.hypot((b-a)*px,y(b)-y(a)),r=cyl(0.018,0.018,L,P(INK,0),0,0,0,gateG,5);r.userData.bare=true;r.position.set((a+b)/2*px,(y(a)+y(b))/2,pz);r.rotation.z=Math.PI/2+Math.atan2(y(b)-y(a),(b-a)*px);}
   const s=new T.Shape();s.moveTo(-0.24,0);s.lineTo(0.24,0);s.lineTo(0,-0.52);s.closePath();const geo=new T.ExtrudeGeometry(s,{depth:0.02,bevelEnabled:false}),eg=new T.EdgesGeometry(geo,30),em=new T.LineBasicMaterial({color:INK});
   for(let i=0;i<8;i++){const u=-1+(i+0.95)*2/8.9,g=group(gateG,u*px,y(u)-0.02,pz),m=new T.MeshStandardMaterial({color:PAPER,roughness:0.95,side:T.DoubleSide,emissive:0xffffff,emissiveIntensity:0.1});const f=mesh(geo,m,0,0,-0.01,g);f.add(new T.LineSegments(eg,em));flags.push(f);tick.push((dt,t)=>{g.rotation.x=Math.sin(t*1.7+i*0.8)*0.16;});}}
  {const g=group(gateG,-4.5,0,12.3,0.3);cyl(0.06,0.08,1.25,P(0xc99a64,1),0,0,0,g,8);rbox(1.4,0.58,0.08,P(0xfbf9f3,0),0,1.02,0,g,0.03);const t=canvasTex(256,96,q=>{q.fillStyle='#fbf9f3';q.fillRect(0,0,256,96);q.fillStyle='#36415c';q.font='700 50px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('三色島',128,42);['#d9574a','#f0c144','#4a78b8'].forEach((c,i)=>{q.fillStyle=c;q.fillRect(38+i*62,76,56,9);});});const f=flat(mesh(new T.PlaneGeometry(1.24,0.46),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,1.31,0.045,g));void f;box(-4.5,12.3,0.14,0.14,1.4);}
  B.bridge(new T.Vector3(3,-4.6,88),15.5);

  /* ---------- 遠方：小鎮和燈塔、彩虹 ---------- */
  {const g=group(scene,4,-5,96);Sky.farTown(H,g);Sky.bake(T,g);g.traverse(o=>{o.castShadow=o.receiveShadow=false;});}
  const bow=(()=>{const t=canvasTex(4,128,q=>{const g=q.createLinearGradient(0,0,0,128);[['rgba(217,87,74,0)',0],['rgba(224,110,90,.9)',0.14],['rgba(232,144,74,.9)',0.28],['rgba(240,193,68,.9)',0.42],['rgba(127,174,106,.9)',0.56],['rgba(74,120,184,.9)',0.7],['rgba(154,127,191,.9)',0.85],['rgba(154,127,191,0)',1]].forEach(([c,k])=>g.addColorStop(k,c));q.fillStyle=g;q.fillRect(0,0,4,128);}),
    g=new T.RingGeometry(25,31,80,1,0,Math.PI),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,0.5,(Math.hypot(p.getX(i),p.getY(i))-25)/6);const m=new T.Mesh(g,new T.MeshBasicMaterial({map:t,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide}));m.position.set(0,-9,-38);scene.add(m);return {m,k:0,goal:0};})();

  // Juno 的顏料盒：一片橘色的葉子、一枝薄荷、一朵紫色的花、一罐跑腿粉
  const kit={g:group(scene,0,0,0),open:0,goal:0};{const g=kit.g,s=group(g,0,0,0);s.userData.plain=true;rbox(0.66,0.16,0.44,P(0xb8794a,0),0,0,0,s,0.03);rbox(0.58,0.02,0.36,P(0xfbf9f3,0),0,0.145,0,s,0.01);ink(s);const lid=group(g,0,0.16,-0.21);rbox(0.66,0.06,0.44,P(0xc98a56,0),0,0,0.22,lid,0.025);sph(0.045,P(COLS.y,0),0,0.05,0.42,lid,8);ink(lid);kit.lid=lid;
   const lf=new T.Shape();lf.moveTo(0,-0.24);lf.quadraticCurveTo(0.2,-0.08,0.13,0.1);lf.quadraticCurveTo(0.06,0.2,0,0.26);lf.quadraticCurveTo(-0.06,0.2,-0.13,0.1);lf.quadraticCurveTo(-0.2,-0.08,0,-0.24);const solid=c=>new T.MeshStandardMaterial({color:c,roughness:0.8,side:T.DoubleSide});
   kit.leaf=group(g,-0.16,0.3,0.05);mesh(new T.ExtrudeGeometry(lf,{depth:0.02,bevelEnabled:false}),solid(COLS.o),0,0,0,kit.leaf);rbox(0.014,0.5,0.03,solid(0xa85f2e),0,-0.27,0.01,kit.leaf,0.004);
   kit.mint=group(g,-0.02,0.3,-0.06);[-0.42,0.42].forEach(a=>{const o=mesh(new T.ExtrudeGeometry(lf,{depth:0.02,bevelEnabled:false}),solid(COLS.g),Math.sin(a)*0.13,0.05,a*0.05,kit.mint);o.rotation.z=-a*1.6;o.scale.setScalar(0.72);});rbox(0.016,0.26,0.02,solid(0x5f8f52),0,-0.3,0,kit.mint,0.004);
   kit.flower=group(g,0.02,0.3,0.05);for(let i=0;i<5;i++){const a=i*1.2566,o=sph(0.085,solid(COLS.p),Math.cos(a)*0.1,Math.sin(a)*0.1,0,kit.flower,10);o.scale.z=0.5;}sph(0.06,solid(COLS.y),0,0,0.03,kit.flower,10);
   kit.jar=group(g,0.18,0.18,0.03);cyl(0.1,0.1,0.2,new T.MeshStandardMaterial({color:COLS.k,roughness:0.5,emissive:COLS.k,emissiveIntensity:0.25}),0,0,0,kit.jar,16);cyl(0.075,0.085,0.07,solid(0xd2a76d),0,0.2,0,kit.jar,12);g.visible=false;}
  tick.push((dt,t)=>{const k=kit;if(!k.g.visible)return;k.open+=(k.goal-k.open)*Math.min(1,dt*5);k.lid.rotation.x=-k.open*1.9;['leaf','mint','flower','jar'].forEach(n=>{const o=k[n],up=k.show===n?1:0;o.visible=k.open>0.25&&!(n==='jar'&&k.noJar);o.userData.y=(o.userData.y||0)+(up-(o.userData.y||0))*Math.min(1,dt*3.4);const y=o.userData.y;o.position.y=(n==='jar'?0.18:0.3)+y*0.75;o.scale.setScalar(1+y*0.9);o.rotation.y=y*(t*0.9%6.283);});});
  const paper=sheet(T,H,scene);paper.visible=false;
  // 拿著往樹上灑的那一罐
  const jar={g:group(scene,0,0,0)};{const g=jar.g;cyl(0.17,0.17,0.32,new T.MeshStandardMaterial({color:COLS.k,roughness:0.5,emissive:COLS.k,emissiveIntensity:0.3}),0,-0.16,0,g,18);cyl(0.12,0.14,0.1,P(0xd2a76d,0),0,0.16,0,g,14);g.visible=false;}

  ink(still);ink(treeG,{line:lineM()});ink(houseG,{line:lineM()});ink(gateG,{line:lineM()});
  treeG.traverse(o=>{o.userData.spot='tree';});
  const FT=Sky.fader(T,treeG),FH=Sky.fader(T,houseG),FG=Sky.fader(T,gateG),lamp=lamps[0].material;let nightK=0,snap=false,tone=0;
  tick.push(dt=>{FT.tick(dt,snap);FH.tick(dt,snap);FG.tick(dt,snap);snap=false;flags.forEach(f=>{f.children[0].visible=FG.op>0.5;});houseG.userData.h.material.opacity=nightK*0.8*FH.op;
    for(let i=1;i<5;i++)if(grow[i]){uR.value[i]=Math.min(46,uR.value[i]+dt*(4.5+uR.value[i]*0.35));if(uR.value[i]>=46){uR.value[i]=99;grow[i]=0;}}
    for(const k in blobs){const b=blobs[k];b.k+=(b.goal-b.k)*Math.min(1,dt*3.2);b.g.visible=b.k>0.02;const s=b.k*(1+Math.sin(Math.min(1,b.k)*Math.PI)*0.18);b.g.scale.set(s,s,s);if(b.ring)b.ring.material.opacity=0.9*(1-b.k);}
    bow.k+=(bow.goal-bow.k)*Math.min(1,dt*0.7);bow.m.material.opacity=bow.k*0.5*(1-nightK*0.8);bow.m.visible=bow.k>0.01;
    tone+=(done.size/4-tone)*Math.min(1,dt*0.9);});
  const done=new Set(),top0=new T.Color(0xdfe3e6),bot0=new T.Color(0xf7f3ea),hemiG=new T.Color(0x8a9a84),hemiP=new T.Color(0x9c8cc4);let purple=0;

  return {isle:true,id:'hue',zone:'ground',scene,over,col,spots,tick,items:null,dish,kit,jar,paper,tubs,done,scoop,splash,
    start:new T.Vector3(0,0,21.7),seat:new T.Vector3(1.4,0,11.6),host:{x:1.1,z:10.8,ry:0,y:0,top:3.0},exit:new T.Vector3(0,0,24.5),chimney:null,
    // 每個人站的地方：dish／host＝在調色碗旁邊、tree／hostTree＝打開跑腿粉、old／hostOld＝在畫架前面、duo／duoB／duoMe＝Nib、Juno、小泡三個人說話的位置、kit＝顏料盒放下來的地方、via、dishBack、dishFront、matePath 是中間繞過去的點
    at:{dish:[2.55,2.5],dishBack:[2.8,-1.5],dishFront:[0.5,4.3],greet:[1.5,9.4],host:[-2.75,2.2],kit:[-3.1,0,4.1],tree:[6.5,4.3],hostTree:[5.5,1.5],via:[2.7,5.6],old:[-5.9,10.2],hostOld:[-2.0,9.0],viaOld:[0.4,7.4],matePath:[[1.3,8.4],[-2.2,11.6]],duo:[-2.0,4.7],duoB:[0.75,5.0],duoMe:[3.2,6.5],easel:EASEL,treeTop:new T.Vector3(TREE[0],4.4,TREE[1]),flags:new T.Vector3(0,2.6,pz)},
    clamp(p,r){if(p.z>BRIDGE[0]-0.4&&Math.abs(p.x)<1.25||p.z>BRIDGE[0]+0.3){p.x=Math.max(-0.75,Math.min(0.75,p.x));p.z=Math.min(BRIDGE[1],p.z);return;}
      const d=Math.hypot(p.x,p.z)||1,o=rim(p.x,p.z)-1.35;if(d>o&&!(Math.abs(p.x)<1.25&&p.z>10)){p.x*=o/d;p.z*=o/d;}
      const a=p.x-HOLE[0],b=p.z-HOLE[1],q=Math.hypot(a,b)||0.01,i=HOLE[2]+0.15+r;if(q<i){p.x=HOLE[0]+a/q*i;p.z=HOLE[1]+b/q*i;}},
    floor(x,z,zone,t){return z>BRIDGE[0]?-0.12+Math.sin(t*0.7+z*0.5)*0.05:0;},
    // 一種顏色調出來了：now＝直接有（進島時），不然從起點一圈一圈漫開
    paint(k,now){const i=LAYER[k];done.add(k);uR.value[i]=now?99:0;grow[i]=now?0:1;blobs[k].goal=1;if(now)blobs[k].k=1;chips[k].visible=true;if(k==='k'){petals.goal=1;bow.goal=1;if(now){petals.k=1;bow.k=1;}}if(now)tone=done.size/4;},
    reset(){done.clear();for(const k in LAYER){uR.value[LAYER[k]]=-1;grow[LAYER[k]]=0;blobs[k].goal=blobs[k].k=0;chips[k].visible=false;}petals.k=petals.goal=bow.k=bow.goal=0;tone=0;dish.goal=dish.fill=0;},
    flag(s){flags.forEach((f,i)=>f.material.color.setHex(s[i]?MIX[s[i]]:PAPER));},                 // 旗子：每天調一個顏色，染一面
    see(cam,p){const near=(cx,cz)=>{const dx=cam.position.x-p.x,dz=cam.position.z-p.z,l=dx*dx+dz*dz||1,k=Math.min(1,((cx-p.x)*dx+(cz-p.z)*dz)/l);if(k<=0)return 99;return Math.hypot(p.x+dx*k-cx,p.z+dz*k-cz);};
      FT.goal=near(...TREE)<2.7?0.12:1;FH.goal=near(...HOUSE)<2.6?0.12:1;
      // 橋頭的大鉛筆和旗子：站在島上、鏡頭在橋那邊，而且視線從旗子底下穿過去的時候
      const c=cam.position,k=(pz-p.z)/((c.z-p.z)||1);FG.goal=k>0.04&&k<1&&p.y+1+(c.y-p.y-1)*k<4.1&&Math.abs(p.x+(c.x-p.x)*k)<5.4?0:1;if(this.snap){this.snap=false;snap=true;}},
    env(E,night,cloudNight){nightK=night;uGlow.value=0.2*(1-night*0.75);B.env(E,night,cloudNight);const k=(1-tone)*0.8*(1-night);B.sky(top0,bot0,k);purple+=((done.has('p')?1:0)-purple)*0.03;B.hemi.groundColor.copy(hemiG).lerp(hemiP,purple*0.75);lamp.emissiveIntensity=0.45+night*1.6;winM.emissiveIntensity=0.3+night*1.3;halos.forEach(o=>{o.material.opacity=night*0.5*FG.op;});},
    season(){},quality:B.quality,dress(){}};}
// 每天調出來的顏色（兩勺可以一樣）：旗子用的色碼
export const MIX={rr:0xc93f38,yy:0xf5cf4a,bb:0x35609f,ry:COLS.o,by:COLS.g,br:COLS.p};
export const mixKey=(a,b)=>[a,b].sort().join('');

/* ---------- 小鎮這一側：雲橋、遠方的三色島（調完顏色以後，遠遠看也是彩色的） ---------- */
export function gate(T,H,o){const {cyl,sph,rbox}=H,W={},g=Sky.gate(T,H,{...o,a:GATE.a,far:FAR,sign:'往 三色島',island(b){for(const full of [0,1]){const p=new T.Group();p.userData.move=true;b.add(p);W[full]=p;const c=(k,x=PAPER)=>full||'ryb'.includes(k)?COLS[k]:x;
    cyl(9.6,9.2,0.9,full?0xc99a64:0xe9e3d6,0,1.2,0,p,40);cyl(9.1,9.1,0.2,full?0xa9c88a:0xf6f2e8,0,2.05,0,p,40);
    // 從小鎮看過去，顏料那一側朝著後面，要堆高一點才看得到
    ['k','r','o','y','g','b','p'].forEach((k,i)=>{const a=(102+i*26)*Math.PI/180,big='ryb'.includes(k),s=big?1:0.72,x=-Math.sin(a)*6.9,z=Math.cos(a)*6.9;if(!full&&!big)return;cyl(1.5*s,2.1*s,1.5*s,c(k),x,2.0,z,p,16);cyl(0.5*s,1.5*s,1.9*s,c(k),x,2.0+1.5*s,z,p,16);cyl(0.06,0.5*s,1.0*s,c(k),x+0.12,2.0+3.35*s,z,p,12).rotation.z=-0.2;});
    cyl(1.5,1.5,2.4,0x44659f,-5.6,2.1,2.6,p,18);cyl(0.7,0.7,1.1,full?0xd2a76d:PAPER,-5.6,4.4,2.6,p,14);
    cyl(0.25,0.35,2,full?0xa9784f:PAPER,5.6,2.1,2.2,p,8);[[5.6,5.2,2.2,1.6],[4.5,4.6,2.4,1.1],[6.8,4.6,2.3,1.1]].forEach(([x,y,z,r])=>sph(r,c('k'),x,y,z,p,14));void rbox;}}});
  g.color=v=>{W[0].visible=!v;W[1].visible=!!v;};g.color(false);return g;}

/* ---------- Nib：用戴貝雷帽的麻糬版 Juno，整個變回還沒上色的線稿 ---------- */
// 顏色存在頂點上：身體、帽子、圍裙都是白紙，筆和背帶是墨線的顏色，圍裙上只剩紅黃藍三個點。hat(k)：帽子塗上顏色（0＝白紙、1＝和 Juno 一樣的紅）
const NIB={char_player_mochi:0xf7f4ec,char_player_mochi_1:0x4a5670,char_player_mochi_2:0xd4d8e0,char_player_mochi_3:0xb9c0cd,char_player_mochi_4:0xfffdf7,char_player_mochi_5:0xf7f4ec,char_player_mochi_6:COLS.y,char_player_mochi_7:COLS.r,char_player_mochi_8:0xe4e6ea,char_player_mochi_9:COLS.b};
export function dressNib(T,model){let beret=null;c0=c0||new T.Color();model.updateMatrixWorld(true);
  model.traverse(o=>{const c=NIB[o.name];if(!o.isMesh||c===undefined)return;const g=o.geometry=o.geometry.clone(),a=g.attributes.color,p=g.attributes.position,n=new Float32Array(a.count*3),k=new T.Color(c),w=new T.Box3().setFromObject(o),b=new T.Box3().setFromBufferAttribute(p),y=i=>w.min.y+(p.getY(i)-b.min.y)/((b.max.y-b.min.y)||1)*(w.max.y-w.min.y);let s=0;
    for(let i=0;i<a.count;i++)s+=(a.getX(i)+a.getY(i)+a.getZ(i))/3;s=s/a.count||1;const hat=[],L=[];
    for(let i=0;i<a.count;i++){const l=Math.min(1.12,(a.getX(i)+a.getY(i)+a.getZ(i))/3/s);let q=k;if(o.name==='char_player_mochi_7'&&y(i)>1.3){hat.push(i);L.push(l);q=c0.setHex(0xf7f4ec);}if(o.name==='char_player_mochi_8'&&y(i)>0.95)q=c0.setHex(0x36415c);n.set([q.r*l,q.g*l,q.b*l],i*3);}
    g.setAttribute('color',new T.BufferAttribute(n,3));if(hat.length)beret={a:g.attributes.color,hat,L};});
  const from=new T.Color(0xf7f4ec),to=new T.Color(COLS.r),q=new T.Color();return {hat(k){if(!beret)return;q.copy(from).lerp(to,k);beret.hat.forEach((i,j)=>beret.a.setXYZ(i,q.r*beret.L[j],q.g*beret.L[j],q.b*beret.L[j]));beret.a.needsUpdate=true;}};
  }
// 人物的墨線：同一副骨架再畫一次背面、往外推一點點
export function inkBody(T,model){const L=[];model.traverse(o=>{if(o.isSkinnedMesh&&NIB[o.name]!==undefined)L.push(o);});
  L.forEach(o=>{const w=new T.Box3().setFromObject(o),b=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position),k=(b.max.y-b.min.y)/((w.max.y-w.min.y)||1),m=new T.MeshBasicMaterial({color:INK,side:T.BackSide});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\ntransformed+=normalize(normal)*${(0.02*k).toExponential(4)};`);};m.customProgramCacheKey=()=>'nib'+k.toFixed(6);
    const e=new T.SkinnedMesh(o.geometry,m);e.bind(o.skeleton,o.bindMatrix);e.position.copy(o.position);e.quaternion.copy(o.quaternion);e.scale.copy(o.scale);e.frustumCulled=false;e.raycast=()=>{};o.parent.add(e);});}

/* ---------- 平面的圖：第一張畫（畫架上、查看視窗共用）、Nib 給 Juno 的線稿 ---------- */
const kid=(q,x,y,s,hat,arm)=>{q.save();q.translate(x,y);q.scale(s,s);q.lineWidth=2.6;q.strokeStyle='#36415c';q.fillStyle='#fbf9f3';q.beginPath();q.arc(0,-26,19,Math.PI,0);q.lineTo(22,0);[14,6,-2,-10,-18].forEach((a,i)=>q.quadraticCurveTo(a+5,i%2?-5:6,a,0));q.lineTo(-22,0);q.closePath();q.fill();q.stroke();q.fillStyle='#36415c';[-6,6].forEach(a=>{q.beginPath();q.arc(a,-24,2.2,0,7);q.fill();});q.beginPath();q.arc(0,-20,4,0.3,Math.PI-0.3);q.stroke();q.fillStyle=hat;q.beginPath();q.ellipse(-2,-45,19,7.5,-0.16,0,7);q.fill();q.stroke();if(arm){q.beginPath();q.moveTo(arm*18,-18);q.lineTo(arm*34,-32);q.stroke();}q.restore();};
const cloudPath=(q,x,y,s)=>{q.beginPath();[[0,0,26],[30,4,20],[-30,5,21],[14,-14,19],[-15,-13,20]].forEach(([a,b,r])=>{q.moveTo(x+(a+r)*s,y+b*s);q.arc(x+a*s,y+b*s,r*s,0,7);});};
export function drawOld(q,w,h){q.save();q.scale(w/320,h/220);q.lineCap=q.lineJoin='round';q.fillStyle='#f8f4ea';q.fillRect(0,0,320,220);
  // 歪歪的塗色：黃色的太陽、藍色的天空一角、紅色的屋頂
  q.fillStyle='#f0c144';q.beginPath();q.arc(276,40,20,0,7);q.fill();q.strokeStyle='#f0c144';q.lineWidth=4;for(let i=0;i<9;i++){const a=i*0.7;q.beginPath();q.moveTo(276+Math.cos(a)*27,40+Math.sin(a)*27);q.lineTo(276+Math.cos(a)*35,40+Math.sin(a)*35);q.stroke();}
  q.strokeStyle='rgba(74,120,184,.55)';q.lineWidth=7;for(let i=0;i<7;i++){q.beginPath();q.moveTo(10,16+i*11);q.quadraticCurveTo(60,8+i*12,112-i*9,20+i*10);q.stroke();}
  q.strokeStyle='#36415c';q.lineWidth=3;q.beginPath();q.moveTo(0,182);q.quadraticCurveTo(90,166,170,180);q.quadraticCurveTo(250,192,320,176);q.stroke();
  q.fillStyle='#4a78b8';q.beginPath();q.roundRect(222,126,44,54,9);q.fill();q.stroke();q.fillStyle='#d9574a';q.beginPath();q.moveTo(216,128);q.lineTo(244,102);q.lineTo(272,128);q.closePath();q.fill();q.stroke();q.fillStyle='#f0c144';q.fillRect(238,154,13,26);q.strokeRect(238,154,13,26);
  // 奶泡雲：沒有塗顏色。雲邊坐著一個小小的白點
  q.strokeStyle='#36415c';q.lineWidth=5;cloudPath(q,176,62,1.05);q.stroke();q.fillStyle='#fffefb';cloudPath(q,176,62,1.05);q.fill();q.lineWidth=2.4;q.beginPath();q.arc(222,49,5.6,0,7);q.fill();q.stroke();
  kid(q,92,184,1.08,'#fbf9f3',1);kid(q,150,186,1.02,'#d9574a',-1);q.lineWidth=3;q.strokeStyle='#36415c';q.beginPath();q.moveTo(128,150);q.lineTo(140,138);q.stroke();
  q.fillStyle='#36415c';q.font='700 13px "Noto Sans TC",sans-serif';q.fillText('第一張',14,210);q.restore();}
// 那張線稿：捲一點點的紙，在島上和小鎮都會飄過去
export function sheet(T,H,p){const g=new T.Group();p.add(g);const t=H.canvasTex(320,220,(q,w,h)=>drawTwo(q,w,h)),o=new T.PlaneGeometry(0.96,0.66,12,1),a=o.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.cos(a.getX(i)*2.6)*0.07);o.computeVertexNormals();
  const m=new T.Mesh(o,new T.MeshStandardMaterial({map:t,roughness:0.95,side:T.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.18}));m.castShadow=true;m.userData.noPick=true;g.add(m);return g;}
export function drawTwo(q,w,h){q.save();q.scale(w/320,h/220);q.lineCap=q.lineJoin='round';q.fillStyle='#fbf9f3';q.fillRect(0,0,320,220);q.strokeStyle='#36415c';q.lineWidth=3;
  q.beginPath();q.moveTo(0,178);q.lineTo(320,178);q.stroke();q.beginPath();q.moveTo(236,178);q.lineTo(236,112);q.stroke();[[236,84,30],[212,100,20],[262,100,20],[236,58,20]].forEach(([x,y,r])=>{q.beginPath();q.arc(x,y,r,0,7);q.fillStyle='#fbf9f3';q.fill();q.stroke();});cloudPath(q,70,48,0.7);q.lineWidth=5;q.stroke();q.fillStyle='#fbf9f3';cloudPath(q,70,48,0.7);q.fill();q.lineWidth=3;
  q.strokeRect(94,138,112,8);q.beginPath();q.moveTo(104,146);q.lineTo(100,178);q.moveTo(196,146);q.lineTo(200,178);q.stroke();kid(q,76,180,1.25,'#fbf9f3',1);kid(q,224,180,1.2,'#fbf9f3',-1);q.beginPath();q.rect(128,124,44,14);q.fillStyle='#fbf9f3';q.fill();q.stroke();q.restore();}
