// 小小送貨日：點心的長相（可頌以外的五種用程式做，黏土風格）、面板用的小圖示，和「誰配哪一種」的規則。
// 名稱、點心櫃第幾級才有、誰最愛吃什麼、台詞都在 data.js 的 SNACKS／SNACK_LOVE／SNACK_TALK。
// 座標：盤面在 y=0，正面朝 +z，大小跟盤子上的可頌差不多（寬約 0.3 公尺）。

/* ---------- 規則（純計算） ---------- */
// g＝一位客人 {id, love:最愛的點心, ate:[吃過的]}；吃過最愛的那一種，就算知道他的最愛了
const knows=g=>g.ate.includes(g.love);
const count=(L,k)=>L.filter(x=>x===k).length;
const least=(kinds,L)=>kinds.reduce((a,k)=>count(L,k)<count(L,a)?k:a,kinds[0]);
// 這位客人想要哪一種：知道最愛就拿最愛；還不知道就拿他沒吃過的，慢慢試出來。沒有特別想要的回傳 null
function want(g,kinds,L){if(!kinds.length)return null;
  if(knows(g))return kinds.includes(g.love)?g.love:null;
  const fresh=kinds.filter(k=>!g.ate.includes(k));return fresh.length?least(fresh,L):null;}
// 「幫我配好」：手上已經有 held，再補 room 個。guests＝等一下可能會送到的客人，要先送的排前面；剩下的位置，手上最少的口味先補
export function mix(kinds,held,room,guests){const out=[],left=held.slice();
  for(const g of guests){if(out.length>=room)break;const w=want(g,kinds,[...held,...out]);if(!w)continue;
    const i=left.indexOf(w);if(i>=0)left.splice(i,1);else out.push(w);}
  while(out.length<room&&kinds.length)out.push(least(kinds,[...held,...out]));
  return out;}
// 送飲料時從手上挑一個給他，回傳第幾個（沒有就 −1）。others＝還在等的其他客人，他們的最愛先留著，真的沒別的才拿
export function give(held,g,others=[]){if(!held.length)return -1;
  if(knows(g)&&held.includes(g.love))return held.indexOf(g.love);
  const pool=held.slice();for(const o of others)if(knows(o)){const i=pool.indexOf(o.love);if(i>=0)pool.splice(i,1);}
  const from=pool.length?pool:held,fresh=from.filter(k=>!g.ate.includes(k)),L=fresh.length?fresh:from;
  return held.indexOf(L.reduce((a,k)=>count(L,k)>count(L,a)?k:a,L[0]));}
// 同一個位置疊兩個時，平的放下面
const FLAT=['honey','cookie','croissant','tart','donut','pudding'];
export const pileUp=L=>L.slice().sort((a,b)=>FLAT.indexOf(a)-FLAT.indexOf(b));

/* ---------- 長相 ---------- */
// 零件先一塊塊擺好，最後合成一塊（顏色存在頂點上），一個點心只有一塊網格
function sculpt(T,fn){const P=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  const put=(g,col,x=0,y=0,z=0,{r=[0,0,0],s=[1,1,1]}={})=>{g=g.index?g.toNonIndexed():g;m.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(...r)),new T.Vector3(...s));g.applyMatrix4(m);P.push([g,new T.Color(col)]);};
  fn(put);
  const n=P.reduce((a,[g])=>a+g.attributes.position.count,0),pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
  for(const [g,c] of P){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);for(let i=0;i<g.attributes.position.count;i++)col.set([c.r,c.g,c.b],(o+i)*3);o+=g.attributes.position.count;g.dispose();}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(pos,3));G.setAttribute('normal',new T.BufferAttribute(nor,3));G.setAttribute('color',new T.BufferAttribute(col,3));return G;}
const lathe=(T,L,n=36)=>new T.LatheGeometry(L.map(p=>new T.Vector2(...p)),n);
// 圓角的平板（星星、方塊用）：畫一個輪廓、往上長厚度、邊邊磨圓。做完底面在 y=0
function slab(T,shape,h,b){const g=new T.ExtrudeGeometry(shape,{depth:Math.max(0.001,h-b*2),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:8});g.rotateX(-Math.PI/2);g.translate(0,b,0);return g;}
function starShape(T,R,r){const s=new T.Shape(),p=i=>{const a=i*Math.PI/5+Math.PI/2,d=i%2?r:R;return [Math.cos(a)*d,Math.sin(a)*d];};
  // 角是圓的：在每個尖角前後各退一點，中間用弧線接
  for(let i=0;i<10;i++){const [ax,ay]=p(i),[bx,by]=p(i+1),[zx,zy]=p(i+9),t=i%2?0.25:0.32,x0=ax+(zx-ax)*t,y0=ay+(zy-ay)*t,x1=ax+(bx-ax)*t,y1=ay+(by-ay)*t;if(i)s.lineTo(x0,y0);else s.moveTo(x0,y0);s.quadraticCurveTo(ax,ay,x1,y1);}
  s.closePath();return s;}
function boxShape(T,w,d,r){const s=new T.Shape(),x=w/2,y=d/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);return s;}
const CANDY=['#f6b8c8','#fff4dc','#a8cf92','#9fc8e0','#f2cf5b'];
const MAKE={
  // 檸檬塔：波浪邊的塔皮、亮亮的檸檬餡、三朵蛋白霜、一片檸檬
  tart(T,put){const N=16;put(lathe(T,[[0,0],[0.12,0],[0.158,0.075],[0.15,0.085],[0.135,0.075],[0,0.06]]),'#d79a54');
    for(let i=0;i<N;i++){const a=i/N*Math.PI*2;put(new T.SphereGeometry(0.024,8,6),i%2?'#e3ab62':'#d2934c',Math.cos(a)*0.15,0.072,Math.sin(a)*0.15,{s:[1,0.9,1]});}
    put(new T.SphereGeometry(0.137,28,10,0,Math.PI*2,0,Math.PI/2),'#f8d558',0,0.07,0,{s:[1,0.16,1]});
    [[-0.05,0.035],[0.052,0.045],[0.004,-0.055]].forEach(([x,z],i)=>{put(new T.SphereGeometry(0.042,14,10),'#fff8ea',x,0.1,z,{s:[1,0.75,1]});put(new T.SphereGeometry(0.027,12,8),'#fffdf5',x,0.13,z);put(new T.ConeGeometry(0.014,0.032,10),i?'#fffdf5':'#fbeccb',x,0.158,z);});
    put(new T.CylinderGeometry(0.05,0.05,0.014,20),'#f3c93a',0.075,0.125,-0.035,{r:[1.15,0.5,0]});put(new T.CylinderGeometry(0.039,0.039,0.018,20),'#fdeb9a',0.075,0.125,-0.035,{r:[1.15,0.5,0]});},
  // 星星餅乾：一片平放、一片斜斜靠著，粉紅糖霜和糖粒
  cookie(T,put){const one=(x,y,z,r,k)=>{const M=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...r)),new T.Vector3(k,k,k));
      const add=(g,c)=>{g=g.index?g.toNonIndexed():g;g.applyMatrix4(M);put(g,c);};
      add(slab(T,starShape(T,0.15,0.083),0.042,0.014),'#dfa65a');const ic=slab(T,starShape(T,0.112,0.06),0.018,0.008);ic.translate(0,0.036,0);add(ic,'#f5b3c4');
      [[0,0.03],[0.045,-0.008],[-0.04,0.004],[0.018,-0.05],[-0.03,-0.045],[0.004,0.075]].forEach(([u,v],i)=>{const d=new T.SphereGeometry(0.0095,8,6);d.translate(u,0.056,v);add(d,CANDY[(i+1)%5]);});};
    one(-0.012,0,0.02,[0,0.25,0],1);one(0.02,0.052,-0.028,[0.34,-0.45,0.06],0.9);},
  // 蜂蜜蛋糕：兩塊方方的蛋糕，上下烤得深、中間黃黃的，淋一點蜂蜜
  honey(T,put){[[-0.012,0,0.048,0.12],[0.022,0,-0.062,-0.1]].forEach(([x,y,z,a],i)=>{const b=(h,yy,c,k=1)=>{const g=slab(T,boxShape(T,0.245*k,0.088*k,0.018),h,0.007);put(g,c,x,y+yy,z,{r:[0,a,0]});};
      b(0.024,0,'#b87236',0.98);b(0.108,0.018,'#f9dc8b');b(0.03,0.116,'#a9632d',0.99);
      if(!i){const c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
        [[-0.045,0,0.05],[0.01,0.006,0.056],[0.055,-0.002,0.042]].forEach(([u,v,r])=>{const [px,pz]=at(u,v);put(new T.SphereGeometry(r,16,8),'#f0a72c',px,0.147,pz,{s:[1,0.2,0.8]});});
        [[-0.05,0.05],[0.008,0.075],[0.058,0.036]].forEach(([u,l])=>{const [px,pz]=at(u,0.047);put(new T.CapsuleGeometry(0.0135,l,4,10),'#f0a72c',px,0.142-l/2,pz);});}});},
  // 甜甜圈：巧克力糖衣、彩色糖粒
  donut(T,put){put(new T.TorusGeometry(0.098,0.058,16,36),'#e0a662',0,0.055,0,{r:[Math.PI/2,0,0],s:[1,1,0.95]});
    const g=new T.TorusGeometry(0.098,0.0615,16,48),p=g.attributes.position;   // 糖衣：只留上半圈，邊緣高低不平像流下來
    for(let i=0;i<p.count;i++){const a=Math.atan2(p.getY(i),p.getX(i)),lo=-0.004+Math.sin(a*5)*0.007+Math.sin(a*3+1)*0.006;if(p.getZ(i)<lo){const k=(Math.hypot(p.getX(i),p.getY(i))-0.098);p.setZ(i,lo);p.setX(i,Math.cos(a)*(0.098+k*0.9));p.setY(i,Math.sin(a)*(0.098+k*0.9));}}
    g.computeVertexNormals();put(g,'#6b4130',0,0.06,0,{r:[-Math.PI/2,0,0]});
    for(let i=0;i<20;i++){const a=i*2.4,r=0.098+Math.sin(i*1.7)*0.03,y=0.06+Math.sqrt(Math.max(0,0.0615**2-(r-0.098)**2));put(new T.CapsuleGeometry(0.0055,0.018,3,6),CANDY[i%5],Math.cos(a)*r,y,Math.sin(a)*r,{r:[Math.PI/2,0,i*1.9]});}},
  // 布丁：矮矮的布丁、焦糖流下來，上面一朵鮮奶油和櫻桃
  pudding(T,put){put(lathe(T,[[0,0],[0.142,0],[0.15,0.012],[0.142,0.02],[0,0.02]]),'#fff8ea');
    put(lathe(T,[[0,0.018],[0.112,0.018],[0.121,0.032],[0.092,0.14],[0.078,0.152],[0,0.154]]),'#f7d583');
    put(lathe(T,[[0.1,0.122],[0.101,0.13],[0.094,0.147],[0.08,0.159],[0,0.162]]),'#9c5526');
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2+0.3,l=[0.045,0.02,0.06,0.028,0.05,0.018,0.036][i],y=0.128-l/2,r=0.0965+(0.13-y)*0.2;put(new T.CapsuleGeometry(0.0145,l,4,10),'#9c5526',Math.cos(a)*r,y,Math.sin(a)*r,{r:[Math.sin(a)*-0.24,0,Math.cos(a)*0.24]});}
    put(new T.SphereGeometry(0.046,16,10),'#fffaf0',0,0.172,0,{s:[1,0.6,1]});put(new T.SphereGeometry(0.031,14,8),'#fffdf7',0,0.195,0,{s:[1,0.7,1]});
    put(new T.SphereGeometry(0.026,14,10),'#d8505a',0,0.226,0);put(new T.CylinderGeometry(0.0035,0.0035,0.045,6),'#8a5a35',0.008,0.265,0,{r:[0,0,-0.35]});}};
const LIB={};
// 做一個點心。可頌有模型檔，不在這裡（回傳 null）
export function make(T,k){if(!MAKE[k])return null;
  if(!LIB[k])LIB[k]={g:sculpt(T,put=>MAKE[k](T,put)),m:new T.MeshStandardMaterial({vertexColors:true,roughness:k==='pudding'||k==='donut'?0.42:0.66})};
  const g=new T.Group(),m=new T.Mesh(LIB[k].g,LIB[k].m);m.castShadow=false;m.receiveShadow=true;g.add(m);return g;}

/* ---------- 面板、托盤列用的小圖示 ---------- */
const S=(b)=>`<svg class="sn" viewBox="0 0 32 32" aria-hidden="true">${b}</svg>`;
const star=(R,r,f)=>`<path fill="${f}" stroke="${f}" stroke-width="3" stroke-linejoin="round" d="M${Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,d=i%2?r:R;return (16+Math.cos(a)*d).toFixed(1)+' '+(17+Math.sin(a)*d).toFixed(1);}).join('L')}Z"/>`;
const ICON={
  croissant:'<path fill="#dda053" d="M3 21c0-8 6-13 13-13s13 5 13 13c0 3-4 4-6 1-1-3-4-5-7-5s-6 2-7 5c-2 3-6 2-6-1z"/><path fill="none" stroke="#b8783e" stroke-width="1.6" stroke-linecap="round" d="M11 10l1 8M21 10l-1 8M5.500 15l5 5M26.500 15l-5 5"/>',
  tart:'<path fill="#d79a54" d="M4 16h24l-3.500 9q-.5 1.500-2 1.500h-13q-1.500 0-2-1.500z"/><ellipse cx="16" cy="16" rx="12.500" ry="4.500" fill="#f8d558"/><g fill="#fffaf0"><path d="M7 15q0-3 3-5 3 2 3 5 0 2-3 2t-3-2z"/><path d="M13 14q0-4 3-6 3 2 3 6 0 2-3 2t-3-2z"/><path d="M19 15q0-3 3-5 3 2 3 5 0 2-3 2t-3-2z"/></g>',
  cookie:star(12,6.6,'#dfa65a')+star(8,4.4,'#f5b3c4')+'<g><circle cx="16" cy="13" r="1.200" fill="#fff4dc"/><circle cx="19" cy="17.500" r="1.200" fill="#a8cf92"/><circle cx="13" cy="17.500" r="1.200" fill="#9fc8e0"/></g>',
  honey:'<rect x="4" y="8" width="24" height="18" rx="3" fill="#f9dc8b"/><path fill="#a9632d" d="M4 13v-2q0-3 3-3h18q3 0 3 3v2z"/><path fill="#b87236" d="M4 23h24q0 3-3 3h-18q-3 0-3-3z"/><path fill="#f0a72c" d="M8 8q8-3 15 0v7q0 1.500-1.500 1.500t-1.500-1.500v-2h-2v5q0 1.500-1.500 1.500t-1.500-1.500v-5h-3v2q0 1.500-1.500 1.500t-1.500-1.500z"/>',
  donut:'<circle cx="16" cy="17" r="12" fill="#e0a662"/><circle cx="16" cy="16" r="11" fill="#6b4130"/><circle cx="16" cy="16.500" r="4" fill="#fffaf0"/><g stroke-width="1.800" stroke-linecap="round"><path stroke="#f6b8c8" d="M10 9l1.500 1.500"/><path stroke="#fff4dc" d="M18 7.500l2-.5"/><path stroke="#a8cf92" d="M23 12l.5 2"/><path stroke="#9fc8e0" d="M22 20l-1.500 1.500"/><path stroke="#f2cf5b" d="M14 23.500l2 .3"/><path stroke="#f6b8c8" d="M8.500 18.500l.6 1.800"/></g>',
  pudding:'<ellipse cx="16" cy="26" rx="13" ry="2.500" fill="#e9dcc4"/><path fill="#f7d583" d="M9 11h14l3 13q0 2-2 2h-16q-2 0-2-2z"/><path fill="#9c5526" d="M9 11h14l1.300 5.500q-1.300 1.500-2.500 0-1 3-2.600 0-1.200 1.500-2.400 0-1.200 4-2.800 0-1.200 1-2.200 0-1.400 2.500-2.900 0z"/><path fill="#fffdf7" d="M11 11q0-4 5-4t5 4z"/><circle cx="16" cy="6" r="2.600" fill="#d8505a"/>'};
export const icon=k=>ICON[k]?S(ICON[k]):'';
