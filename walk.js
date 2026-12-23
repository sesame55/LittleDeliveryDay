// 小小送貨日：「自動走」的找路規則（純計算，不碰畫面）。流程與按鈕在 index.html 的「自動走」區塊。
// 把小鎮切成小格子，從小泡站的地方一格一格往外找，挑最好走的一條，再把轉彎拉直，走起來才不會像走棋盤。
// 好不好走由呼叫的人決定：cost(x,z)＝這裡多難走（1＝平常、越大越想避開、Infinity＝過不去）、height(x,z)＝地面多高。

const S=0.3,N=140,W=N*2+1,ALL=W*W;   // 一格 0.3 公尺；從島中心往四邊各 140 格（42 公尺）
const STEP=0.3;                      // 相鄰兩格最多差多高（樓梯走得上去，高台的邊緣不會直接跳下來）
const cost_=new Float32Array(ALL),g_=new Float32Array(ALL),from_=new Int32Array(ALL),seen_=new Int32Array(ALL),done_=new Int32Array(ALL);let run=0;
const DIRS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

// 一直拿得到最小值的小清單（二元堆積）
function heap(){const K=[],V=[];return {
  get size(){return K.length;},
  push(k,v){let i=K.length;K.push(k);V.push(v);while(i){const p=(i-1)>>1;if(K[p]<=k)break;K[i]=K[p];V[i]=V[p];i=p;}K[i]=k;V[i]=v;},
  pop(){const v=V[0],k=K.pop(),w=V.pop(),n=K.length;if(n){let i=0;for(;;){let c=i*2+1;if(c>=n)break;if(c+1<n&&K[c+1]<K[c])c++;if(K[c]>=k)break;K[i]=K[c];V[i]=V[c];i=c;}K[i]=k;V[i]=w;}return v;}};}

// from、to＝[x,z]，near＝離目的地多近就算到。回傳要依序走過的點 [[x,z],…]；走不到就回傳 null
export function find({from,to,near=0.4,cost,height}){run++;
  const X=c=>(c%W-N)*S,Z=c=>(Math.floor(c/W)-N)*S,at=(x,z)=>{const i=Math.round(x/S)+N,j=Math.round(z/S)+N;return i<0||j<0||i>=W||j>=W?-1:j*W+i;};
  const price=c=>{if(seen_[c]!==run){seen_[c]=run;g_[c]=Infinity;cost_[c]=cost(X(c),Z(c));}return cost_[c];};
  const h0=height(to[0],to[1]),goal=c=>Math.hypot(X(c)-to[0],Z(c)-to[1])<=near&&Math.abs(height(X(c),Z(c))-h0)<1;
  // 起點：站的那一格；剛好貼著牆時，改用旁邊最近的空格
  let s=-1,best=9;for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const c=at(from[0]+a*S,from[1]+b*S);if(c<0)continue;const d=Math.hypot(X(c)-from[0],Z(c)-from[1]);
    if(d<best&&price(c)<Infinity&&Math.abs(height(X(c),Z(c))-height(from[0],from[1]))<=STEP){best=d;s=c;}}
  if(s<0)return null;
  const Q=heap(),guess=c=>Math.max(0,Math.hypot(X(c)-to[0],Z(c)-to[1])-near);g_[s]=0;from_[s]=-1;Q.push(guess(s),s);let end=-1;
  while(Q.size){const c=Q.pop();if(done_[c]===run)continue;done_[c]=run;if(goal(c)){end=c;break;}
    const i=c%W,j=Math.floor(c/W),h=height(X(c),Z(c)),ok=(a,b)=>{if(i+a<0||j+b<0||i+a>=W||j+b>=W)return -1;const n=(j+b)*W+i+a;return price(n)<Infinity&&Math.abs(height(X(n),Z(n))-h)<=STEP?n:-1;};
    for(const [a,b] of DIRS){const n=ok(a,b);if(n<0||done_[n]===run||a&&b&&cost(X(c)+a*S/2,Z(c)+b*S/2)===Infinity)continue;   // 斜著走時，中間那一點也要走得過去，才不會切過牆角
      const v=g_[c]+S*(a&&b?Math.SQRT2:1)*(cost_[c]+cost_[n])/2;if(v<g_[n]-1e-6){g_[n]=v;from_[n]=c;Q.push(v+guess(n),n);}}}
  if(end<0)return null;
  const L=[];for(let c=end;c>=0;c=from_[c])L.push([X(c),Z(c),g_[c]]);L.reverse();
  return straighten(L,cost,height).slice(L.length>1?1:0);}

// 把一格一格的路拉直：中間沒有東西擋、也沒有比較難走，就直接走過去
function straighten(L,cost,height){const line=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/0.15));let sum=0,h=height(a[0],a[1]);
    for(let i=1;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,c=cost(x,z),y=height(x,z);if(c===Infinity||Math.abs(y-h)>STEP)return Infinity;h=y;sum+=c;}
    return sum/n*d;};
  const out=[L[0]];let i=0;while(i<L.length-1){let k=i+1,miss=0;for(let j=i+2;j<L.length&&miss<6;j++){if(line(L[i],L[j])<=(L[j][2]-L[i][2])*1.02+0.05){k=j;miss=0;}else miss++;}out.push(L[k]);i=k;}
  return out.map(p=>[p[0],p[1]]);}
