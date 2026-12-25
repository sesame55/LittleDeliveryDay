// 小小送貨日：咖啡簿的長相——居民照片、最愛的小圖示、集點卡、每位居民的小圖案。只回傳 HTML／SVG 字串，內容（故事、杯數）由 index.html 的 renderBook 決定。
// 照片是用遊戲裡的模型拍的（img/book/<id>.webp，240×240、背景透明），換了角色模型要重拍：見 tools/book-photos.mjs。

const svg=(cls,w,h,b)=>`<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${b}</svg>`;
// 臉在照片裡的位置（％），書籤上的小頭像用
const FACE={mori:[33,24],pip:[36,57],vega:[43,14],juno:[42,34],lulu:[38,42],pom:[37,27]};
const src=id=>`img/book/${id==='pass'?'player':id}.webp`;
export const photo=id=>`<i class="pola"><span><img src="${src(id)}" alt="" width="240" height="240" decoding="async"></span></i>`;
// 書籤上的小頭像；護照不是人，畫一本小護照
export const face=id=>{if(id==='pass')return `<i class="face pp">${svg('',28,28,'<rect x="7" y="4.500" width="14" height="19" rx="2" fill="#3f5a80" stroke="#f6dfa8" stroke-width="1.200"/><circle cx="14" cy="12" r="4" fill="none" stroke="#f6dfa8" stroke-width="1.200"/><path d="M10 12h8M14 8q-2.500 4 0 8M14 8q2.500 4 0 8M10.500 19.500h7" fill="none" stroke="#f6dfa8" stroke-width="1"/>')}</i>`;const [x,y]=FACE[id]||[50,30];return `<i class="face" style="background-image:url(${src(id)});background-position:${x}% ${y}%"></i>`;};

// 最愛的飲料與配料：一個小杯子，配料放在上面。不知道就只有虛線的空杯子
export function drink(band,top,leaf){
  if(!band)return svg('fi',32,32,'<path d="M8 12h16l-2 15q-.2 1-1.200 1h-9.600q-1 0-1.200-1z" fill="none" stroke="currentColor" stroke-width="1.600" stroke-dasharray="2.600 2.600" stroke-linecap="round"/><text x="16" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">？</text>');
  return svg('fi',32,32,`<path d="M8 12h16l-2 15q-.2 1-1.200 1h-9.600q-1 0-1.200-1z" fill="#fffaf0" stroke="#8a6a52" stroke-width="1.300"/><path d="M9 16.500h14l-.9 6.500h-12.200z" fill="${band}"/><path d="M8 12q.5-4 4-4 1-3.500 4.500-3.500t4 3.500q3 .3 3.500 4z" fill="#fbf4e6" stroke="#8a6a52" stroke-width="1.300" stroke-linejoin="round"/>${
    leaf?`<path d="M12 6q4-6 9-3 0 6-7 6z" fill="${top}" stroke="#fffaf0" stroke-width=".8"/>`:`<g fill="${top}" stroke="#8a6a52" stroke-opacity=".35" stroke-width=".7"><circle cx="13" cy="8.500" r="2.200"/><circle cx="18" cy="6.500" r="2.400"/><circle cx="20.500" cy="10" r="1.800"/></g>`}`);}
// 還不知道的點心：虛線的小盤子
export const plate=()=>svg('fi',32,32,'<ellipse cx="16" cy="24" rx="12" ry="3.600" fill="none" stroke="currentColor" stroke-width="1.600" stroke-dasharray="2.600 2.600" stroke-linecap="round"/><text x="16" y="20" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">？</text>');

// 集點卡：12 個小杯子，送過幾杯就填幾個；at 是會解鎖故事的那幾杯，下面有一顆小點
export function cups(n,at){let h='';for(let i=1;i<=12;i++){const on=i<=n;
  h+=`<i class="${on?'on':''}${at.includes(i)?' st':''}">${svg('',24,26,on?'<path d="M4 9h13v8a5 5 0 0 1 -5 5h-3a5 5 0 0 1 -5 -5z" fill="currentColor"/><path d="M17 11h1.500a3 3 0 0 1 0 6h-1.500" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M8 6q-1.500-1.500 0-3M13 6q-1.500-1.500 0-3" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round" opacity=".55"/><path d="M10.500 18c-2.600-1.800-3.700-2.900-3.700-4.400a1.850 1.850 0 0 1 3.700-.5a1.850 1.850 0 0 1 3.700 .5c0 1.500-1.100 2.600-3.700 4.400z" fill="#fffaf0"/>'
    :'<path d="M4 9h13v8a5 5 0 0 1 -5 5h-3a5 5 0 0 1 -5 -5z" fill="none" stroke="currentColor" stroke-width="1.400" stroke-dasharray="2.400 2.200" stroke-linecap="round"/><path d="M17 11h1.500a3 3 0 0 1 0 6h-1.500" fill="none" stroke="currentColor" stroke-width="1.400" stroke-dasharray="2.400 2.200"/>')}</i>`;}
  return `<div class="cups" aria-hidden="true">${h}</div>`;}

// 每位居民自己的小圖案：淡淡印在右頁的角落
const star=(x,y,r)=>`<path d="M${Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,d=i%2?r*.45:r;return (x+Math.cos(a)*d).toFixed(1)+' '+(y+Math.sin(a)*d).toFixed(1);}).join('L')}Z" fill="currentColor"/>`;
const MARK={
  mori:'<path d="M30 62h50v16a22 22 0 0 1 -22 22h-6a22 22 0 0 1 -22 -22z"/><path d="M80 68h7a10 10 0 0 1 0 20h-9"/><path d="M22 106h66"/><path d="M44 52q-6-7 0-14t0-14M58 52q-6-7 0-14t0-14"/><path d="M84 38q4-12 15-9 5-6 8 1l6 3-6 3q-2 12-14 11l-12 3z"/><circle cx="102" cy="33" r="1.500" fill="currentColor"/>',
  pip:'<path d="M16 78c0-28 20-46 44-46s44 18 44 46c0 10-13 13-19 3-4-9-13-15-25-15s-21 6-25 15c-6 10-19 7-19-3z"/><path d="M44 36l5 29M76 36l-5 29M26 54l17 16M94 54l-17 16"/><path d="M46 20q-4-5 0-10M60 18q-4-5 0-10M74 20q-4-5 0-10"/>',
  vega:`<path d="M18 88L38 62L62 72L84 42L104 26M62 72L78 98" stroke-dasharray="3 5"/>${star(18,88,7)}${star(38,62,9)}${star(62,72,6)}${star(84,42,11)}${star(104,26,7)}${star(78,98,8)}`,
  juno:'<path d="M60 24c-28 0-46 18-46 40s16 36 34 36c9 0 10-6 7-12-3-7 1-13 9-13h17c14 0 25-9 25-22 0-18-20-29-46-29z"/><circle cx="38" cy="54" r="6" fill="currentColor"/><circle cx="56" cy="40" r="6"/><circle cx="78" cy="43" r="6" fill="currentColor"/><circle cx="34" cy="74" r="6"/><path d="M104 12L80 74q-3 9-10 10q1-8 3-12z"/>',
  lulu:`<path d="M42 50h36l6 40q1 8-7 8H43q-8 0-7-8z"/><path d="M46 50q0-9 14-9t14 9M52 41q-2-15 8-15t8 15"/><path d="M36 104h48"/>${star(60,74,13)}<path d="M22 56l-10-4M20 74H8M98 56l10-4M100 74h12"/>`,
  pom:'<path d="M12 50h66v46H12z"/><path d="M12 50l33 27 33-27"/><circle cx="90" cy="38" r="20"/><circle cx="90" cy="38" r="14"/><path d="M58 24q6-6 12 0M54 34q6-6 12 0M52 44q6-6 12 0"/>'};
export const mark=id=>MARK[id]?`<svg class="mark" viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${MARK[id]}</svg>`:'';

// 手寫感的字（芫荽，照台灣標準字形做的，Google Fonts）：第一次打開咖啡簿才下載，還沒下載好時先用平常的字
let asked=false;
export function font(){if(asked)return;asked=true;const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Iansui&display=swap';document.head.append(l);}
