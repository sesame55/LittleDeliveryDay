// 小小送貨日：「安排這趟」的規則（純計算，不碰畫面）。畫面與按鈕在 index.html 的「安排這趟」區塊。
// tray＝托盤上的飲料 [{d:飲料, top:配料}]
// want＝一位客人想要的 {id, d:飲料, rq:{d,top}|null（指定配料的委託）, liked:(杯)=>是不是最愛}

const exact=(c,rq)=>!!rq&&c.d===rq.d&&c.top===rq.top;

// 哪幾杯是「留給別人委託」的指定配料：回傳 Map（第幾杯 → 那位客人的 id）。all＝所有有委託的客人
export function reserved(tray,all,exceptId){const out=new Map();
  for(const w of all){if(w.id===exceptId||!w.rq)continue;
    const i=tray.findIndex((c,k)=>!out.has(k)&&exact(c,w.rq));if(i>=0)out.set(i,w.id);}
  return out;}

// 從托盤挑一杯最適合這位客人的：委託指定 > 最愛 > 季節配料 > 一般。
// used＝已經分給別人的（不能重複拿）；別人委託指定的那杯預設不拿，force＝true 才拿。回傳第幾杯，沒有就 −1
export function pickCup(tray,want,all,used=new Set(),force=false){const res=reserved(tray,all,want.id);let best=-1,score=0;
  tray.forEach((c,i)=>{if(c.d!==want.d||used.has(i))return;const ex=exact(c,want.rq);
    if(res.has(i)&&!ex&&!force)return;
    const s=ex?9:want.liked(c)?3:c.top==='season'?2:1;if(s>score){score=s;best=i;}});
  return best;}

// 照順序替名單上每位客人分一杯。cup＝Map（客人 id → 第幾杯），miss＝還沒有杯子、需要沖的客人
export function assign(tray,list,all){const used=new Set(),cup=new Map(),miss=[];
  // 有指定配料、而且已經做好的先配，免得排在前面的人拿走
  for(const w of [...list.filter(w=>tray.some(c=>exact(c,w.rq))),...list.filter(w=>!tray.some(c=>exact(c,w.rq)))]){
    const i=pickCup(tray,w,all,used);if(i<0)miss.push(w);else{used.add(i);cup.set(w.id,i);}}
  miss.sort((a,b)=>list.indexOf(a)-list.indexOf(b));
  return {cup,miss};}
