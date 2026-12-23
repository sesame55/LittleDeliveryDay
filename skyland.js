// 小小送貨日：走過雲橋去的小島共用的部分——天空、光線、腳下的雲海、雲橋、日夜變化，還有把小零件合成一塊的工具。
// 燈塔島（isle.js）和烤爐島（oven.js）都從這裡開始蓋；之後的新島也可以直接用。

// 一座空的小島世界。o.seed＝固定的亂數（每次進來都長一樣）、o.span＝太陽照影子的範圍、o.puff＝島邊那圈雲離中心多遠
export function open(T,H,o={}){const {canvasTex}=H,span=o.span||17;
  const scene=new T.Scene(),over=new T.Scene(),col=[],spots=[],tick=[];
  const group=(p,x,y,z,ry=0)=>{const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g;},flat=m=>{m.castShadow=false;return m;};
  const rnd=(i=>()=>{i=(i*16807)%2147483647;return i/2147483647;})(o.seed||77);
  const glowT=canvasTex(64,64,q=>{const r=q.createRadialGradient(32,32,0,32,32,31);r.addColorStop(0,'rgba(255,245,210,1)');r.addColorStop(0.35,'rgba(255,215,130,.55)');r.addColorStop(1,'rgba(255,215,130,0)');q.fillStyle=r;q.fillRect(0,0,64,64);});
  const halo=(p,x,y,z,s)=>{const m=new T.Sprite(new T.SpriteMaterial({map:glowT,transparent:true,opacity:0,depthWrite:false,toneMapped:false,fog:false}));m.position.set(x,y,z);m.scale.setScalar(s);p.add(m);return m;};
  const box=(x,z,hw,hd,h)=>col.push({x,z,hw,hd,h});

  /* ---------- 天空、光、雲海 ---------- */
  scene.fog=new T.Fog(0xf3ece0,70,190);
  const sky=new T.Mesh(new T.SphereGeometry(200,28,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color(0xbcd3dc)},bot:{value:new T.Color(0xf3ece0)}},
    vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top;uniform vec3 bot;varying float h;void main(){gl_FragColor=vec4(mix(bot,top,smoothstep(-0.05,0.55,h)),1.);}'}));scene.add(sky);
  const hemi=new T.HemisphereLight(0xfff6ea,0x8a9a84,1.35),sun=new T.DirectionalLight(0xfff0d6,2.4);sun.castShadow=true;sun.position.set(14,30,16);
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span+3,bottom:-span,near:1,far:80});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.05;sun.shadow.radius=3;scene.add(hemi,sun,sun.target);
  const starP=new Float32Array(360*3);for(let i=0;i<360;i++){const a=rnd()*6.283,y=0.08+rnd()*0.9,r=Math.sqrt(1-Math.min(0.98,y*y));starP.set([Math.cos(a)*r*170,y*170,Math.sin(a)*r*170],i*3);}
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(starP,3)),new T.PointsMaterial({color:0xfff6dd,size:1.5,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars);
  const moon=new T.Mesh(new T.SphereGeometry(6,24,16),new T.MeshBasicMaterial({color:0xfff3d0,transparent:true,opacity:0,fog:false}));moon.position.set(-74,66,120);scene.add(moon);
  const cloudM=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:0.25}),puffG=new T.SphereGeometry(1,14,9),m4=new T.Matrix4(),q0=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),c1=new T.Color(),pr=o.puff||6;
  {const N=64,im=new T.InstancedMesh(puffG,cloudM,N);im.frustumCulled=false;scene.add(im);   // 腳下的雲海
   for(let i=0;i<N;i++){const a=i*2.399,r=i<14?pr+i*0.9:16+Math.sqrt((i-14)/50)*120,s=i<14?6.5:9+rnd()*9;im.setMatrixAt(i,m4.compose(v1.set(Math.cos(a)*r,-15-rnd()*3-(i<14?0:2),Math.sin(a)*r+(i<14?0:22)),q0,v2.set(s,s*0.34,s)));}}

  return {scene,over,col,spots,tick,group,flat,rnd,glowT,halo,box,hemi,sun,cloudM,puffG,m4,q0,v1,v2,c1,wood:0xa9794f,woodD:0x7a5438,cream:0xf6efe2,gold:0xe7c46b,
    // 可以查看的東西：g＝長相、ip＝小泡站的位置、range＝多近、starY＝小星星的高度
    spot(id,g,ip,range,starY,zone='ground',y=0){g.traverse(m=>{m.userData.spot=id;});const p=g.getWorldPosition(new T.Vector3());spots.push({id,zone,ip:new T.Vector3(ip[0],y,ip[1]),range,star:new T.Vector3(p.x,starY,p.z)});},
    // 雲橋：從島邊（z0）一路接到 e（遠方的小鎮），走得到的那一小段鋪得比較密
    bridge(e,z0){const N=40,im=new T.InstancedMesh(puffG,new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffeede,emissiveIntensity:0.34}),N*5);im.receiveShadow=true;im.frustumCulled=false;scene.add(im);
      const L=[];for(let i=0;i<N;i++){const t=i<14?i*0.0135:0.18+(i-14)/(N-15)*0.82,u=Math.max(0,(t-0.18)/0.82);L.push([e.x*u*u,-0.62+(e.y+0.62)*u*u*(3-2*u),z0+(e.z-z0)*t,1-u*0.45]);}
      tick.push((dt,t)=>{L.forEach(([x,y,z,k],i)=>[[0,0,1.05],[0.78,-0.06,0.74],[-0.78,-0.06,0.76],[0.36,-0.08,0.9],[-0.38,-0.1,0.88]].forEach(([a,b,r],j)=>{r*=k*(1+Math.sin(t*0.9+i*0.7+j)*0.03);im.setMatrixAt(i*5+j,m4.compose(v1.set(x+a*k,y+b+Math.sin(t*0.7+i*0.5)*0.05,z+(j%2)*0.3),q0,v2.set(r,r*0.55,r)));}));im.instanceMatrix.needsUpdate=true;});},
    // 光線跟著小鎮今天的時間（E＝天色表算出來的顏色、night＝多晚，0～1）
    env(E,night,cloudNight){sun.color.copy(E.sun);sun.intensity=E.sunI*0.95;hemi.intensity=E.hemiI*(1+night*0.25);sky.material.uniforms.top.value.copy(E.top);sky.material.uniforms.bot.value.copy(E.bot);scene.fog.color.copy(E.bot);
      stars.visible=moon.visible=night>0.02;stars.material.opacity=night;moon.material.opacity=night;cloudM.color.setHex(0xffffff).lerp(cloudNight,night);cloudM.emissiveIntensity=0.25*(1-night);},
    quality(s){if(sun.shadow.mapSize.x===s)return;sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}};}

// 把一組東西裡不會動的小零件合成幾塊，減少畫面負擔：素色的合成一塊（顏色存在頂點上），有貼圖或會發光的依材質合。
// 會動的部分先標 userData.move，會自己合成一組。回傳用到的材質
export function bake(T,root){const mats=new Set(),plain={};
  const plainOf=m=>{const k=m.roughness+'_'+m.metalness;return plain[k]||(plain[k]=new T.MeshStandardMaterial({vertexColors:true,roughness:m.roughness,metalness:m.metalness}));};
  (function one(top){top.updateMatrixWorld(true);const inv=new T.Matrix4().copy(top.matrixWorld).invert(),by=new Map();
    (function walk(o){for(const c of [...o.children]){if(c.userData.move){one(c);continue;}walk(c);
      if(!c.isMesh||c.isInstancedMesh||c.isSkinnedMesh)continue;const m=c.material,p=m.isMeshStandardMaterial&&!m.map&&!m.transparent&&!m.vertexColors&&m.emissive.getHex()===0&&m.side===T.FrontSide,k=(p?plainOf(m).uuid:m.uuid)+(c.castShadow?'s':'n');
      if(!by.has(k))by.set(k,{m:p?plainOf(m):m,p,s:c.castShadow,L:[]});by.get(k).L.push(c);}})(top);
    for(const {m,p,s,L} of by.values()){const P=[],N=[],U=[],C=[];
      for(const c of L){const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,c.matrixWorld));const n=g.attributes.position.count;P.push(g.attributes.position.array);N.push(g.attributes.normal.array);
        if(p){const a=new Float32Array(n*3),k=c.material.color;for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);C.push(a);}else{if(m.map)U.push(g.attributes.uv.array);if(m.vertexColors&&g.attributes.color)C.push(g.attributes.color.array);}c.removeFromParent();}
      const cat=a=>{const r=new Float32Array(a.reduce((x,y)=>x+y.length,0));let i=0;for(const y of a){r.set(y,i);i+=y.length;}return r;},g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(cat(P),3));g.setAttribute('normal',new T.BufferAttribute(cat(N),3));if(U.length)g.setAttribute('uv',new T.BufferAttribute(cat(U),2));if(C.length)g.setAttribute('color',new T.BufferAttribute(cat(C),3));
      const o=new T.Mesh(g,m);o.castShadow=s;o.receiveShadow=true;top.add(o);mats.add(m);}})(root);
  return mats;}

// 會擋住鏡頭的大東西：g 整組可以變淡。goal＝要多透明（1＝不透明）；snap＝直接換過去，不慢慢變
export function fader(T,g){const own=new Map(),L=[],keep=[];g.traverse(o=>{if(!o.isMesh)return;if(o.material.userData.keep){keep.push(o);return;}   // 標了 keep 的（火光）不變淡，要變淡時直接收起來
    let m=own.get(o.material);if(!m){m=o.material.clone();own.set(o.material,m);L.push({m,op:m.opacity,tr:m.transparent});}o.material=m;});
  const F={g,op:1,goal:1,mats:L,tick(dt,snap){F.op=snap||Math.abs(F.op-F.goal)<0.01?F.goal:F.op+(F.goal-F.op)*Math.min(1,dt*6);g.visible=F.op>0;for(const o of keep)o.visible=F.op>0.9;
    for(const e of L){const tr=e.tr||F.op<0.99;if(e.m.transparent!==tr){e.m.transparent=tr;e.m.needsUpdate=true;}e.m.opacity=e.op*F.op;if(!e.tr)e.m.depthWrite=F.op>0.5;}}};return F;}
