// 小小送貨日：咖啡簿裡「小島護照」的印章長相（SVG 字串，不載入任何圖檔）。
// 每座島一種外框和圖案，只用一種墨色；座標是 120×120。哪座島蓋了章、旁邊寫什麼由 index.html 的 passInfo 決定，文字在 data.js 的 PASS。

// 花瓣形的外框：n 個小圓弧繞一圈
function scallop(n,r){const p=i=>{const a=i/n*Math.PI*2-Math.PI/2;return `${(60+Math.cos(a)*r).toFixed(1)} ${(60+Math.sin(a)*r).toFixed(1)}`;},k=(Math.PI*r/n*1.02).toFixed(1);
  let d='M'+p(0);for(let i=1;i<=n;i++)d+=`A${k} ${k} 0 0 1 ${p(i%n)}`;return d+'Z';}
// 圓角六角形
const HEX='M56 6.5a8 8 0 0 1 8 0l39 22.5a8 8 0 0 1 4 7v48a8 8 0 0 1 -4 7l-39 22.5a8 8 0 0 1 -8 0l-39 -22.5a8 8 0 0 1 -4 -7v-48a8 8 0 0 1 4 -7z';
const CLOUD='M32 104a22 22 0 0 1 -11 -41a25 25 0 0 1 20 -36a28 28 0 0 1 46 5a24 24 0 0 1 14 38a19 19 0 0 1 -14 34z';
// col＝墨色、rot＝歪一點點（度）、frame＝外框、in＝內圈縮小幾倍、day＝「第幾天」寫在多高、art＝圖案（currentColor 是墨色，P 是紙的顏色）
const P='#fffdf8';
const STAMPS={
  isle:{col:'#3b6f97',rot:-8,frame:'M60 5a55 55 0 1 1 -.01 0z',in:0.89,day:98,
    art:`<path d="M47 38L33 33M47 43L33 46M73 38L87 33M73 43L87 46"/><path d="M52 80L55 45H65L68 80Z" fill="${P}"/><path d="M53.6 63L54.4 54H65.6L66.4 63Z" fill="currentColor"/><rect x="54" y="36" width="12" height="9" fill="${P}"/><path d="M51 36L60 27L69 36Z" fill="currentColor"/>
      <path d="M27 83a7 7 0 0 1 9 -7a9 9 0 0 1 16 -1a9 9 0 0 1 15 0a9 9 0 0 1 16 1a7 7 0 0 1 10 7z" fill="${P}"/>`},
  oven:{col:'#b05a34',rot:6,frame:'M12 104V54a48 48 0 0 1 96 0V104a8 8 0 0 1 -8 8H20a8 8 0 0 1 -8 -8z',in:0.89,day:101,
    art:`<path d="M31 86V58a29 29 0 0 1 58 0V86z"/><path d="M31 60H22M34 45L26 40M43 34L38 26M60 29V20M77 34L82 26M86 45L94 40M89 60H98" stroke-width="2"/>
      <path d="M60 82c-12 0 -18 -8 -16 -17c1.500 -6 7 -8 7 -16c6 3 8 7 8 12c3 -2 4 -6 4 -10c8 6 13 13 13 20c0 7 -6 11 -16 11z" fill="currentColor"/><g fill="${P}" stroke="none"><circle cx="54.500" cy="69" r="2.200"/><circle cx="65.500" cy="69" r="2.200"/></g><path d="M57 73.500q3 3 6 0" stroke="${P}" stroke-width="2"/>`},
  hue:{col:'#ad4577',rot:-5,frame:HEX,in:0.89,day:95,
    art:`<g fill="currentColor" fill-opacity=".28"><circle cx="60" cy="40" r="18"/><circle cx="48" cy="60" r="18"/><circle cx="72" cy="60" r="18"/></g>`},
  bud:{col:'#557a3a',rot:8,frame:scallop(16,50),in:0.87,day:97,
    art:`<path d="M60 60V42M53 60Q52 50 44 48M67 60Q68 50 76 48"/><circle cx="60" cy="35" r="7.500" fill="currentColor"/><circle cx="41" cy="43" r="6" fill="${P}"/><circle cx="79" cy="43" r="6" fill="${P}"/><path d="M60 23V19M49.500 28L46.500 25M70.500 28L73.500 25" stroke-width="2.400"/>
      <path d="M45 66H75L71 84H49Z" fill="${P}"/><rect x="41" y="59" width="38" height="8" rx="3" fill="currentColor"/>`},
  milk:{col:'#6660a3',rot:-6,frame:CLOUD,in:0.88,day:94,
    art:`<path d="M42 53H76V65a14 14 0 0 1 -14 14H56a14 14 0 0 1 -14 -14Z" fill="${P}"/><path d="M76 57h4a6 6 0 0 1 0 12h-5"/><path d="M40 53a7 7 0 0 1 6 -9a9 9 0 0 1 16 -4a8 8 0 0 1 14 13z" fill="${P}"/><path d="M59 73c-5 -3.500 -8 -6 -8 -9.500a4 4 0 0 1 8 -1a4 4 0 0 1 8 1c0 3.500 -3 6 -8 9.500z" fill="currentColor" stroke="none"/>`}};
// 蓋印時沒沾到墨的小白點：位置固定（同一座島每次都一樣）
function specks(id){let s=[...id].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7),out='';const r=()=>(s=(s*1103515245+12345)>>>0)/4294967296;
  for(let i=0;i<26;i++)out+=`<circle cx="${(r()*120).toFixed(1)}" cy="${(r()*120).toFixed(1)}" r="${(0.5+r()*1.3).toFixed(1)}"/>`;
  for(let i=0;i<3;i++)out+=`<ellipse cx="${(20+r()*80).toFixed(1)}" cy="${(20+r()*80).toFixed(1)}" rx="${(12+r()*10).toFixed(1)}" ry="${(5+r()*6).toFixed(1)}" fill-opacity=".3"/>`;return out;}
const inner=(d,k)=>`<path d="${d}" transform="translate(60 60) scale(${k}) translate(-60 -60)" stroke-width="${(1.3/k).toFixed(2)}"/>`;
// 蓋好的章；txt＝章裡的一行小字（第幾天）
export function stamp(id,txt=''){const S=STAMPS[id];
  return `<svg viewBox="-2 -2 124 124" aria-hidden="true" style="color:${S.col};--rot:${S.rot}deg"><mask id="ink_${id}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="124" height="124"><rect x="-2" y="-2" width="124" height="124" fill="#fff"/><g fill="#000">${specks(id)}</g></mask>
    <g mask="url(#ink_${id})" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="${S.frame}" stroke-width="3.200"/>${inner(S.frame,S.in)}${S.art}<text x="60" y="${S.day}" text-anchor="middle" font-size="12.500" font-weight="700" fill="currentColor" stroke="none">${txt}</text></g></svg>`;}
// 還沒蓋的空位：同一種外框，虛線
export function blank(id){const S=STAMPS[id];
  return `<svg viewBox="-2 -2 124 124" aria-hidden="true"><path d="${S.frame}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-dasharray="6 6" stroke-linecap="round"/><text x="60" y="73" text-anchor="middle" font-size="36" font-weight="700" fill="currentColor">？</text></svg>`;}
// 護照上的大頭照：小泡（白白圓圓的、綠色圍巾）
export function photo(){return `<svg viewBox="0 0 72 88" aria-hidden="true"><rect width="72" height="88" rx="4" fill="#cfe0ea"/><path d="M10 88C8 60 12 18 36 18s28 42 26 70z" fill="#fbf8f0"/><path d="M12 63c10 9 38 9 48 0l1.500 9c-12 9 -39 9 -51 0z" fill="#6f9160"/><path d="M46 70l9 -2l3 14l-9 3z" fill="#5f8052"/>
  <g fill="#3a3f45"><ellipse cx="27.500" cy="44" rx="2.500" ry="3.400"/><ellipse cx="44.500" cy="44" rx="2.500" ry="3.400"/></g><g fill="#f2b9ad" fill-opacity=".75"><ellipse cx="21.500" cy="50.500" rx="4" ry="2.400"/><ellipse cx="50.500" cy="50.500" rx="4" ry="2.400"/></g><path d="M33 50q3 2.800 6 0" fill="none" stroke="#3a3f45" stroke-width="1.700" stroke-linecap="round"/></svg>`;}
