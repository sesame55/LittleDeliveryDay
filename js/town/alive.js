// 小小送貨日：小鎮會回應小泡。走過去花草往旁邊彎、噴泉邊的鴿子會飛開（慢慢等牠就會靠過來）、下雨天踩水窪有水花、冬天的雪地留下痕跡。
// 只管長相和動作；坐長椅、鞦韆在 main.js 的「坐下來休息」區塊，說的話在 data.js 的 REST、ALIVE。
// 座標都是地圖放大後的實際座標。全部不存檔、不影響送貨，也沒有聲音。
let T,H;   // T＝THREE，H＝主程式給的小工具（scene、solid 有沒有東西擋著、onPath 是不是路、heightAt、head 小泡頭頂的位置、event 發生了什麼事）
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.floor(Math.random()*a.length)],ease=k=>k*k*(3-2*k);
let _m,_q,_e,_p,_s;

/* ---------- 花草彎腰：在著色程式裡把靠近腳步的草往外推，離開後晃兩下彈回來 ---------- */
// STEP 每一格＝[x, z, 力道, 半徑]：第 0 格是小泡、1～3 是最近的居民、4～9 是小泡剛走過的地方。半徑從身體中心算起（身體本身約 1 公尺寬）
const SN=10,STEP=[],TRAIL=[];
const U={uStep:{value:STEP},uWind:{value:null}};
// y0～y1：從多高開始彎、到多高彎到底（公尺）；amp＝最多彎多遠；n＝看前幾格就好
export function bend(m,{y0,y1,amp,n=SN}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=`uniform vec4 uStep[${SN}];uniform vec2 uWind;\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
{ mat4 m_=modelMatrix;
#ifdef USE_INSTANCING
  m_=m_*instanceMatrix;
  vec2 o_=m_[3].xz;
#else
  vec2 o_=(m_*vec4(transformed,1.)).xz;
#endif
  float h_=clamp(((m_*vec4(transformed,1.)).y-(${y0.toFixed(3)}))/${(y1-y0).toFixed(3)},0.,1.);
  vec2 b_=vec2(sin(uWind.x*1.4+o_.x*.6+o_.y*.35),cos(uWind.x*1.1+o_.y*.7))*uWind.y;
  for(int i=0;i<${n};i++){ vec2 d=o_-uStep[i].xy; float l=length(d)+.001,k=max(0.,1.-l/uStep[i].w); b_+=d/l*k*(2.-k)*uStep[i].z; }
  b_*=min(1.,1./(length(b_)+.001)); 
  transformed+=transpose(mat3(m_))*(vec3(b_.x,-.45*dot(b_,b_),b_.y)*h_*${amp.toFixed(3)})/dot(m_[0].xyz,m_[0].xyz); }`);};
  m.customProgramCacheKey=()=>`bend${[y0,y1,amp,n]}`;m.needsUpdate=true;}
function stepTick(dt,o){
  const low=o.pos.y-H.heightAt(o.pos.x,o.pos.z)<0.7&&!o.far,s=STEP[0];s.x=o.pos.x;s.y=o.pos.z;s.z+=((low?1:0)-s.z)*Math.min(1,dt*9);
  const near=o.folks.filter(f=>f[1]<0.6).map(f=>[Math.hypot(f[0]-o.pos.x,f[2]-o.pos.z),f]).filter(a=>a[0]<18).sort((a,b)=>a[0]-b[0]);
  for(let i=0;i<3;i++){const f=near[i]?.[1],q=STEP[1+i];if(f)q.set(f[0],f[2],0.85,2);else q.z=0;}
  const l=TRAIL[0];if(low&&(!l||Math.hypot(l.x-o.pos.x,l.z-o.pos.z)>0.6)){TRAIL.unshift({x:o.pos.x,z:o.pos.z,t:0});if(TRAIL.length>SN-4)TRAIL.pop();}
  for(let i=0;i<SN-4;i++){const r=TRAIL[i],q=STEP[4+i];if(!r){q.z=0;continue;}r.t+=dt;q.set(r.x,r.z,r.t<2?Math.exp(-2.3*r.t)*Math.cos(6.5*r.t)*0.8:0,1.7);}
  U.uWind.value.set(o.time,o.calm?0:o.weather==='rain'?0.2:o.weather==='snow'?0.14:0.11);}

/* ---------- 小零件：很多顆小球、圓錐合成一塊，顏色記在頂點上 ---------- */
const ball=(c,x,y,z,sx,sy=sx,sz=sx,rx=0)=>({g:new T.SphereGeometry(1,12,9),c,x,y,z,sx,sy,sz,rx}),cone=(c,x,y,z,r,h,rx)=>({g:new T.ConeGeometry(r,h,7),c,x,y,z,sx:1,sy:1,sz:1,rx});
function weld(list){const P=[],N=[],C=[],col=new T.Color();
  for(const a of list){const g=a.g.toNonIndexed().applyMatrix4(new T.Matrix4().compose(new T.Vector3(a.x,a.y,a.z),new T.Quaternion().setFromEuler(new T.Euler(a.rx,0,0)),new T.Vector3(a.sx,a.sy,a.sz)));col.setHex(a.c);
    P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)C.push(col.r,col.g,col.b);}
  const g=new T.BufferGeometry();[['position',P],['normal',N],['color',C]].forEach(([k,a])=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(a),3)));return g;}
function many(geo,mat,n,shadow){const im=new T.InstancedMesh(geo,mat,n);im.userData.noPick=true;im.frustumCulled=false;im.castShadow=!!shadow;H.scene.add(im);return im;}

/* ---------- 噴泉邊的鴿子：平常 12 隻，在地上走走啄啄 ----------
   小泡走太近會飛開；站著不動或坐著，牠們就慢慢不怕（trust 0→1），自己靠過來。晚上、下雨、下雪時在噴泉邊縮成一團。
   st：idle 站著、peck 啄、walk 走、fly 飛、perch 停在噴泉邊、huddle 縮成一團、head 停在小泡頭上 */
const F={x:0,z:8.4,rim:2.06,rimY:0.63,far:6.6};   // 噴泉（位置、邊緣半徑與高度）、鴿子活動的範圍
const FLOCK=[],TINT=[0xffffff,0xf6ece2,0xe4e8f2,0xe2dad4,0xffffff,0xd9dde8];
let birdIM,wingIM,trust=0,seat=null,seatT=0,guest=null,dayKey='',told={};
export const birds=()=>FLOCK.filter(b=>!b.off).map(b=>({x:b.p.x,y:b.p.y,z:b.p.z,st:b.st})),trustNow=()=>trust;
function birdParts(){const A=0xc4c7d1,B=0xaeb3c1,D=0x5d6273,G=0x8cc0a8;
  birdIM=many(weld([ball(A,0,0.17,0,0.125,0.118,0.185,-0.22),ball(0xd8dae1,0,0.135,0.05,0.09,0.08,0.11),ball(G,0,0.25,0.115,0.082,0.075,0.078),ball(A,0,0.325,0.145,0.073),
    cone(0x5a5560,0,0.315,0.232,0.02,0.062,Math.PI/2),...[-1,1].flatMap(s=>[ball(0x2b2c31,s*0.06,0.34,0.17,0.013),ball(B,s*0.108,0.185,-0.03,0.034,0.08,0.15,-0.15),ball(D,s*0.134,0.165,-0.07,0.012,0.016,0.055,-0.15),
      ball(0xe59a86,s*0.045,0.035,0.02,0.01,0.04,0.01),ball(0xe59a86,s*0.045,0.006,0.035,0.022,0.008,0.034)]),ball(B,0,0.135,-0.21,0.06,0.018,0.11,0.12),ball(D,0,0.121,-0.295,0.05,0.014,0.03,0.12)]),
    new T.MeshStandardMaterial({vertexColors:true,roughness:0.85}),13,true);
  wingIM=many(weld([ball(B,0.16,0,0,0.17,0.014,0.085),ball(D,0.3,0,-0.01,0.07,0.012,0.06)]),new T.MeshStandardMaterial({vertexColors:true,roughness:0.85}),26,true);
  const c=new T.Color();for(let i=0;i<13;i++){FLOCK.push({i,p:new T.Vector3(),ry:rnd(0,TAU),want:0,st:'idle',t:rnd(0,3),pitch:0,flap:rnd(0,9),sz:rnd(1.12,1.32)});birdIM.setColorAt(i,c.setHex(TINT[i%TINT.length]));}}
const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
// 地上站得了的點：在廣場上、不在噴泉裡、不撞到東西、離人遠一點
function okSpot(x,z,o,gap=1.35){const r=Math.hypot(x-F.x,z-F.z);return r>2.75&&r<F.far&&!H.solid(x,z,0.2)&&o.folks.every(f=>Math.hypot(f[0]-x,f[2]-z)>1.15)&&(o.far||Math.hypot(o.pos.x-x,o.pos.z-z)>gap);}
function groundSpot(o,gap=4.6){const mori=o.mori&&dist(F,o.mori[0],o.mori[2])<F.far+1?o.mori:null;   // Mori 在噴泉邊時，有些會待在他旁邊
  for(let i=0;i<40;i++){const a=rnd(0,TAU),m=mori&&i<20&&Math.random()<0.55,r=m?rnd(1.3,2.7):rnd(2.9,F.far-0.3),x=(m?mori[0]:F.x)+Math.cos(a)*r,z=(m?mori[2]:F.z)+Math.sin(a)*r;if(okSpot(x,z,o,gap))return [x,0.05,z];}
  return rimSpot(o);}
function rimSpot(o){let best=null,bd=-1;for(let i=0;i<9;i++){const a=rnd(0,TAU),x=F.x+Math.cos(a)*F.rim,z=F.z+Math.sin(a)*F.rim,busy=FLOCK.some(b=>b.st==='perch'&&dist(b.p,x,z)<0.4||b.st==='fly'&&dist(b.to,x,z)<0.4),d=(o.far?9:dist(o.pos,x,z))-(busy?99:0);if(d>bd){bd=d;best=[x,F.rimY,z];}}return best;}
const huddleSpot=i=>{const a=1.15+(i-5.5)*0.158;return [F.x+Math.cos(a)*F.rim,F.rimY,F.z+Math.sin(a)*F.rim];};
function fly(b,[x,y,z],then,wait=0){b.from=b.p.clone();b.to=new T.Vector3(x,y,z);const d=b.from.distanceTo(b.to),a=Math.atan2(b.from.z-F.z,b.from.x-F.x)+rnd(-0.5,0.5),up=Math.min(3.4,1.1+d*0.32);
  b.mid=b.from.clone().lerp(b.to,0.45).add(new T.Vector3(Math.cos(a)*Math.min(2.4,d*0.4),up*1.6,Math.sin(a)*Math.min(2.4,d*0.4)));b.st='fly';b.then=then;b.k=0;b.wait=wait;b.dur=Math.max(0.75,Math.min(3.6,0.5+d/5.2));}
function flee(o,R,hard){let n=0;for(const b of FLOCK){if(b.off||b.st==='fly'||b.st==='huddle'||b.st==='head')continue;const d=dist(b.p,o.pos.x,o.pos.z);if(d>R+(hard?0:1.2))continue;
    const s=Math.random()<0.45?rimSpot(o):groundSpot(o);fly(b,s,s[1]>0.3?'perch':'idle',d<R?rnd(0,0.12):rnd(0.1,0.4));n++;}
  if(n)trust=Math.max(0,trust-0.5);return n;}
function birdTick(dt,o){
  const tight=o.night||o.weather==='rain'||o.weather==='snow',key=[o.day,o.night,tight].join(),n=o.extra?13:12;
  if(key!==dayKey){const jump=!dayKey||dayKey.split(',')[0]!==String(o.day)||o.night;dayKey=key;told={};trust=0;guest=null;   // 換一天、入夜：直接站在該站的地方
    if(jump)for(const b of FLOCK){const s=tight?huddleSpot(b.i):groundSpot(o,2);b.p.set(...s);b.st=tight?'huddle':s[1]>0.3?'perch':'idle';b.t=rnd(0,3);b.pitch=0;}}
  const still=!o.moving&&!o.far,dF=dist(F,o.pos.x,o.pos.z);
  trust=Math.max(0,Math.min(1,trust+(still&&dF<10?dt/(o.seat?5:8):o.moving?-dt*0.35:0)));
  const R=2.35-trust;
  if(o.seat!==seat){if(guest&&guest.st==='head')fly(guest,groundSpot(o,3),'idle');guest=null;seat=o.seat;seatT=0;}
  if(seat)seatT+=dt;
  if(!tight&&!o.far){
    if(o.landed&&dF<9&&flee(o,3.2,true))tell('flee');
    else if(o.moving&&FLOCK.some(b=>!b.off&&b.p.y<0.3&&b.st!=='fly'&&dist(b.p,o.pos.x,o.pos.z)<R)&&flee(o,R)>2)tell('flee');
    if(trust>0.8&&FLOCK.filter(b=>!b.off&&b.p.y<0.3&&dist(b.p,o.pos.x,o.pos.z)<2.9).length>1)tell('calm');
    if(seat&&seat!=='swing'&&seatT>9&&!guest){guest=FLOCK.filter(b=>!b.off&&b.st!=='fly').sort((a,b)=>dist(a.p,o.pos.x,o.pos.z)-dist(b.p,o.pos.x,o.pos.z))[0]||null;if(guest)fly(guest,H.head(_p).toArray(),'head');}}
  for(const b of FLOCK){b.off=b.i>=n;if(b.off)continue;b.t-=dt;let pitch=0,hop=0,puff=1;
    if(b.st==='fly'){
      if(b.then==='head')H.head(b.to);
      if((b.wait-=dt)<=0){b.k=Math.min(1,b.k+dt/b.dur);const k=ease(b.k),i=1-k;const x=b.p.x,z=b.p.z,y=b.p.y;
        b.p.set(i*i*b.from.x+2*i*k*b.mid.x+k*k*b.to.x,i*i*b.from.y+2*i*k*b.mid.y+k*k*b.to.y,i*i*b.from.z+2*i*k*b.mid.z+k*k*b.to.z);
        if(Math.hypot(b.p.x-x,b.p.z-z)>1e-4)b.want=Math.atan2(b.p.x-x,b.p.z-z);pitch=-Math.max(-0.5,Math.min(0.7,(b.p.y-y)/(dt||1)*0.14));b.flap+=dt*(b.k>0.86?24:19);
        if(b.k>=1){b.p.copy(b.to);b.st=b.then;b.t=b.st==='perch'?rnd(5,13):rnd(0.4,2);b.sq=1;if(b.st==='head')tell('head');}}}
    else if(tight&&b.st!=='huddle')fly(b,huddleSpot(b.i),'huddle',rnd(0,1.2));
    else if(b.st==='huddle'){if(!tight){fly(b,groundSpot(o,3),'idle',rnd(0,2.5));continue;}   // 天亮、雨停：飛下來
      const a=Math.atan2(b.p.x-F.x,b.p.z-F.z);b.want=a+Math.sin(o.time*0.3+b.i*2)*0.12;puff=1.1+Math.sin(o.time*1.6+b.i)*0.02;pitch=0.12;if(!o.far&&dist(b.p,o.pos.x,o.pos.z)<1.7&&o.moving)hop=Math.abs(Math.sin(o.time*9+b.i))*0.05;}
    else if(b.st==='head'){H.head(b.p);b.want=o.face+Math.sin(o.time*0.5)*0.5;pitch=Math.sin(o.time*1.3)*0.06;}
    else if(b.st==='perch'){if(b.t<=0){const s=groundSpot(o,Math.max(1.6,R+0.9));if(s[1]<0.3)fly(b,s,'idle');else b.t=4;}else if(Math.random()<dt*0.4)b.want+=rnd(-0.9,0.9);}
    else{const f=o.folks.find(f=>f[1]<0.5&&Math.hypot(f[0]-b.p.x,f[2]-b.p.z)<0.95);   // 居民走過來：小跑步讓開
      if(f&&!(b.st==='walk'&&b.hurry)){const a=Math.atan2(b.p.z-f[2],b.p.x-f[0])+rnd(-0.5,0.5);b.st='walk';b.hurry=true;b.goal=[b.p.x+Math.cos(a)*0.9,b.p.z+Math.sin(a)*0.9];b.t=1.2;}
      if(b.st==='walk'){const dx=b.goal[0]-b.p.x,dz=b.goal[1]-b.p.z,d=Math.hypot(dx,dz),v=(b.hurry?1.5:0.62)*dt;b.want=Math.atan2(dx,dz);
        const nx=b.p.x+dx/d*0.15,nz=b.p.z+dz/d*0.15,nr=dist(F,nx,nz);
        if(d<0.06||b.t<=0||H.solid(nx,nz,0.12)||nr<2.6&&nr<dist(F,b.p.x,b.p.z)){b.st='idle';b.hurry=false;b.t=rnd(0.3,1.6);}else{b.p.x+=dx/d*Math.min(d,v);b.p.z+=dz/d*Math.min(d,v);if(!o.far){const g=dist(b.p,o.pos.x,o.pos.z);if(g<1.2&&g>0.01){b.p.x=o.pos.x+(b.p.x-o.pos.x)/g*1.2;b.p.z=o.pos.z+(b.p.z-o.pos.z)/g*1.2;}}   // 不從小泡身上穿過去，沿著旁邊繞
          pitch=Math.sin(o.time*13+b.i)*0.09;hop=Math.abs(Math.sin(o.time*13+b.i))*0.012;}}
      else if(b.st==='peck'){pitch=Math.max(0,Math.sin(b.t*9))*0.72;if(b.t<=0){b.st='idle';b.t=rnd(0.3,1.8);}}
      else if(!o.far&&dist(b.p,o.pos.x,o.pos.z)<1.05){const s=groundSpot(o,2.6);fly(b,s,s[1]>0.3?'perch':'idle');}   // 小泡忽然出現在牠身上（回到鎮上、換一天）
      else if(b.t<=0&&dist(F,b.p.x,b.p.z)>F.far+0.4){const s=groundSpot(o,R+0.9);fly(b,s,s[1]>0.3?'perch':'idle');}   // 被居民趕太遠了，飛回噴泉邊
      else if(b.t<=0){const r=Math.random(),come=trust>0.45&&!o.far&&dist(b.p,o.pos.x,o.pos.z)>2.1&&dF<8.5&&r<0.6;
        if(come){for(let i=0;i<12;i++){const a=rnd(0,TAU),g=rnd(1.25,2.1),x=o.pos.x+Math.cos(a)*g,z=o.pos.z+Math.sin(a)*g;if(okSpot(x,z,o,1.15)){const d=dist(b.p,x,z);if(d>5)fly(b,[x,0.05,z],'idle');else{b.st='walk';b.goal=[x,z];b.t=9;}break;}}if(b.st==='idle')b.t=1;}
        else if(r<0.55){b.st='peck';b.t=rnd(0.7,2.1);}
        else if(r<0.85){for(let i=0;i<8;i++){const a=rnd(0,TAU),g=rnd(0.4,1.7),x=b.p.x+Math.cos(a)*g,z=b.p.z+Math.sin(a)*g;if(okSpot(x,z,o,R+0.5)){b.st='walk';b.goal=[x,z];b.t=5;break;}}if(b.st==='idle')b.t=0.6;}
        else{b.want+=rnd(-1.6,1.6);b.t=rnd(0.6,2);}}}
    b.sq=Math.max(0,(b.sq||0)-dt*4);const da=Math.atan2(Math.sin(b.want-b.ry),Math.cos(b.want-b.ry));b.ry+=da*Math.min(1,dt*7);b.pitch+=(pitch-b.pitch)*Math.min(1,dt*(b.st==='peck'?22:9));
    const s=b.sz*puff,up=b.st==='fly'&&b.wait<=0;_q.setFromEuler(_e.set(b.pitch,b.ry,0,'YXZ'));_m.compose(_p.set(b.p.x,b.p.y+hop,b.p.z),_q,_s.set(s*(1+b.sq*0.1),s*(1-b.sq*0.2),s));birdIM.setMatrixAt(b.i,_m);
    for(const k of [0,1]){if(up){const a=Math.sin(b.flap)*0.95+0.15;_wm.compose(_wp.set((k?-1:1)*0.07,0.24,0.01),_wq.setFromEuler(_we.set(0,k?Math.PI:0,k?a:a,'YXZ')),_ws.setScalar(1));_wm.premultiply(_m);}else _wm.makeScale(0,0,0);wingIM.setMatrixAt(b.i*2+k,_wm);}}
  birdIM.count=n;wingIM.count=n*2;birdIM.instanceMatrix.needsUpdate=wingIM.instanceMatrix.needsUpdate=true;}
let _wm,_wp,_wq,_we,_ws;
function tell(k,x){if(told[k])return;told[k]=true;H.event(k,x);}   // 同一件事一天只說一次

/* ---------- 下雨天的水窪：雨停出彩虹的那天也還在。踩進去有水花，跳進去更大 ---------- */
const PUD=[[3.9,4.4,1],[-4.5,5.6,0.85],[-2.7,13.1,1.05],[4.7,12.0,0.8],[0.7,0.9,0.85],[-6.4,-1.1,0.95],[-11.0,-1.6,0.75],[6.6,-1.5,1],[12.4,-2.0,0.8],[14.2,-4.4,0.7],[15.9,16.4,0.55],[-9.1,18.4,0.55],[-6.95,-13.2,0.55],[-18.4,2.6,0.55]];
let pudM=null,rings=[],dropIM,drops=[],rainT=0,wetT=0,inPud=null;const FEET=new Map();
const wet=o=>o.weather==='rain'||o.weather==='rainbow';
function puddleParts(){const V=[],C=[],list=PUD.filter(([x,z])=>!H.solid(x,z,0));PUD.length=0;PUD.push(...list);
  PUD.forEach(([x,z,r],j)=>{const n=30,at=i=>{const a=i/n*TAU,k=r*(1+0.16*Math.sin(2*a+j*1.7)+0.08*Math.sin(3*a+j)+0.04*Math.sin(5*a));return [x+Math.cos(a)*k*1.12,0.095,z+Math.sin(a)*k*0.9];};for(let i=0;i<n;i++){V.push(x,0.095,z,...at(i+1),...at(i));C.push(1,1,1,0.8,0.85,0.9,0.8,0.85,0.9);}
    for(const [u,v,w,h] of [[-0.34,-0.3,0.3,0.075],[-0.5,-0.06,0.12,0.05]]){const e=i=>{const a=i/14*TAU;return [x+(u+Math.cos(a)*w)*r,0.099,z+(v+Math.sin(a)*h-Math.cos(a)*0.05)*r];};for(let i=0;i<14;i++){V.push(x+u*r,0.099,z+v*r,...e(i+1),...e(i));for(let k=0;k<3;k++)C.push(1.7,1.55,1.5);}}});   // 兩小片反光
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(V),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(C),3));g.computeVertexNormals();
  pudM=new T.Mesh(g,new T.MeshStandardMaterial({color:0x9cc8cc,vertexColors:true,roughness:0.12,metalness:0,transparent:true,opacity:0.88}));pudM.userData.noPick=true;pudM.receiveShadow=true;pudM.visible=false;H.scene.add(pudM);
  const rg=new T.RingGeometry(0.88,1,36).rotateX(-Math.PI/2);for(let i=0;i<18;i++){const m=new T.Mesh(rg,new T.MeshBasicMaterial({color:0xf4fbff,transparent:true,opacity:0,depthWrite:false}));m.visible=false;m.userData.noPick=true;H.scene.add(m);rings.push({m,t:9,life:1,R:1});}
  dropIM=many(new T.SphereGeometry(0.055,7,5),new T.MeshStandardMaterial({color:0xe3f1f6,roughness:0.1,emissive:0x9dbccd,emissiveIntensity:0.25}),80);dropIM.count=0;}
function ripple(x,z,R,life,op=0.7){const r=rings.find(r=>r.t>=r.life);if(!r)return;Object.assign(r,{t:0,R,life,op});r.m.position.set(x,0.1,z);r.m.visible=true;}
function splash(x,z,n,v,up){for(let i=0;i<n&&drops.length<80;i++){const a=rnd(0,TAU),s=v*rnd(0.5,1.1);drops.push({x:x+Math.cos(a)*0.4,y:0.14,z:z+Math.sin(a)*0.4,vx:Math.cos(a)*s,vy:up*rnd(0.55,1.1),vz:Math.sin(a)*s,s:rnd(0.6,1.35)});}}
const pudAt=(x,z)=>PUD.find(p=>Math.hypot((x-p[0])/1.12,(z-p[1])/0.9)<p[2]*0.92+0.15);
export const puddles=()=>PUD.map(p=>[...p]),splashing=()=>drops.length;
function waterTick(dt,o){const on=wet(o);pudM.visible=on;if(!on){drops.length=0;dropIM.count=0;rings.forEach(r=>{r.t=9;r.m.visible=false;});inPud=null;return;}
  pudM.material.color.copy(o.sky).lerp(_c.setHex(0x94c6d0),0.8);   // 水的顏色帶一點天空
  if(o.weather==='rain'&&(rainT-=dt)<=0){rainT=0.09;const p=one(PUD),a=rnd(0,TAU),r=Math.sqrt(Math.random())*p[2]*0.75;if(dist({x:p[0],z:p[1]},o.pos.x,o.pos.z)<17)ripple(p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r*0.8,rnd(0.14,0.28),0.7,0.55);}
  const low=!o.far&&!o.seat&&o.pos.y<0.25,p=low?pudAt(o.pos.x,o.pos.z):null;wetT-=dt;
  if(p&&o.landed){splash(o.pos.x,o.pos.z,30,1.9,4.3);[0,1,2].forEach(i=>ripple(o.pos.x,o.pos.z,1+i*0.5,0.7+i*0.3));H.event('splash',[o.pos.x,o.pos.z]);wetT=0.3;}
  else if(p&&o.moving&&wetT<=0){splash(o.pos.x,o.pos.z,p===inPud?7:14,p===inPud?1.2:1.6,p===inPud?2:2.9);ripple(o.pos.x,o.pos.z,p===inPud?0.9:1.25,0.8);wetT=0.2;}
  inPud=p;
  o.folks.forEach(f=>{const w=FEET.get(f[3])||{x:f[0],z:f[2],t:0};w.t-=dt;if(w.t<=0&&f[1]<0.25){w.t=0.3;if(Math.hypot(f[0]-w.x,f[2]-w.z)>0.12&&pudAt(f[0],f[2])){splash(f[0],f[2],4,0.9,1.5);ripple(f[0],f[2],0.85,0.8);}w.x=f[0];w.z=f[2];}FEET.set(f[3],w);});
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.vy-=11*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;if(d.y<0.07)drops.splice(i,1);}
  drops.forEach((d,i)=>{_m.makeScale(d.s,d.s*(1+Math.min(1,Math.abs(d.vy)*0.18)),d.s).setPosition(d.x,d.y,d.z);dropIM.setMatrixAt(i,_m);});dropIM.count=drops.length;dropIM.instanceMatrix.needsUpdate=true;
  for(const r of rings){if(r.t>=r.life)continue;r.t+=dt;const k=r.t/r.life;if(k>=1){r.m.visible=false;continue;}r.m.scale.setScalar(Math.max(0.01,r.R*(1-(1-k)*(1-k))));r.m.material.opacity=(1-k)*r.op;}}
let _c;

/* ---------- 冬天的雪地：小泡和居民走過會留下痕跡，慢慢被雪填平（冬天沒有草可以彎腰，換雪來回應） ---------- */
const TN=190,TRACK=[],LAST=new Map();let trackIM,trackI=0,trackT=0;
export const tracks=()=>TRACK.filter(t=>t.t<t.life).length;
function trackParts(){trackIM=many(new T.CircleGeometry(0.4,14).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xd3dfe9,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),TN);trackIM.receiveShadow=true;trackIM.count=0;}
function mark(id,x,y,z,life,w){const l=LAST.get(id);if(l&&Math.hypot(l[0]-x,l[1]-z)<0.34)return;LAST.set(id,[x,z]);if(!l||Math.hypot(l[0]-x,l[1]-z)>1.5||y>0.12||H.onPath(x,z)||H.heightAt(x,z)>0.01)return;
  TRACK[trackI]={x,z,a:Math.atan2(x-l[0],z-l[1]),t:0,life,w};trackI=(trackI+1)%TN;}
function snowTick(dt,o){const on=o.season===3;if(!on){if(TRACK.length){TRACK.length=0;trackI=0;trackIM.count=0;LAST.clear();}return;}
  const life=o.weather==='snow'?24:45;if(!o.far&&!o.seat)mark('me',o.pos.x,o.pos.y,o.pos.z,life,1.15);o.folks.forEach(f=>mark(f[3],f[0],f[1],f[2],life,1));
  for(const t of TRACK)t.t+=dt;if((trackT-=dt)>0)return;trackT=0.08;
  TRACK.forEach((t,i)=>{const k=Math.max(0,Math.min(1,(t.life-t.t)/6))*Math.min(1,t.t*6+0.4);_m.compose(_p.set(t.x,0.012,t.z),_q.setFromEuler(_e.set(0,t.a,0)),_s.set(t.w*k,1,t.w*k*1.1));trackIM.setMatrixAt(i,_m);});
  trackIM.count=TRACK.length;trackIM.instanceMatrix.needsUpdate=true;}

export function init(three,helpers){T=three;H=helpers;_m=new T.Matrix4();_q=new T.Quaternion();_e=new T.Euler();_p=new T.Vector3();_s=new T.Vector3();_wm=new T.Matrix4();_wq=new T.Quaternion();_we=new T.Euler();_wp=new T.Vector3();_ws=new T.Vector3();_c=new T.Color();
  U.uWind.value=new T.Vector2();for(let i=0;i<SN;i++)STEP.push(new T.Vector4(0,0,0,2.2));birdParts();puddleParts();trackParts();}
// 每一格畫面。o＝{time, day 第幾天, night, season, weather, sky 天空的顏色, pos 小泡在哪, moving, landed 剛跳落地, face 面向, seat 坐在哪（沒坐是 null）,
//   folks 外面的居民 [[x,y,z,名字],…], mori Mori 的位置, extra 第 13 隻回來了, calm 減少動態, far 開場畫面（小泡先不算）}
export function update(dt,o){stepTick(dt,o);birdTick(dt,o);waterTick(dt,o);snowTick(dt,o);}
