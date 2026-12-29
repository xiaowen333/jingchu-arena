import {CHARACTERS} from './data.js';
export const esc = str => String(str).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const num = n=>n.toLocaleString('en-US');
const paths = {
  sun:'<circle cx="12" cy="12" r="4.8"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  sunset:'<path d="M5 15a7 7 0 1 1 14 0M2 16h20M5 20h14M12 2v2M3 6l2 2m16-2-2 2"/>',
  moon:'<path d="M20.6 15A9.5 9.5 0 0 1 9 3.4 9.4 9.4 0 1 0 20.6 15Z"/><path d="M17 2v6m-3-3h6"/>',
  locate:'<circle cx="12" cy="12" r="7.7"/><circle cx="12" cy="12" r="2.6"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  boat:'<path d="M3 15h18l-3 4H6l-3-4ZM11 3v12m0-11L4 13h7m2-10 7 9h-7M2 22q2-2 5 0 2 1 5 0 2-1 5 0 2 1 5 0"/>',
  play:'<path d="M6 3.5 20 12 6 20.5z" fill="currentColor" stroke="none"/>',
  pause:'<path stroke-width="5" d="M7 5v14 M17 5v14"/>',
  mic:'<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/>',
  import:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>',
  cube:'<path d="M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10M7.5 4.5 16.5 10"/>',
  orbit:'<ellipse cx="12" cy="12" rx="6" ry="9"/><path d="M6 8C0 9 0 16 12 16s12-7 6-8m0 0 1 3m-1-3 3-1"/>',
  minus:'<path d="M5 12h14"/>',
  drag:'<path d="M2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3M12 3v18m-3-15 3-3 3 3m-6 12 3 3 3-3"/>',
  quiz:'<path d="M13 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7Z"/><path d="M9 10a3 3 0 1 1 5.2 2.1L12 14m0 3v.1"/>',
  volume:'<path d="M3 9h4l5-4.5v15L7 15H3z"/><path d="M15.5 8a5.7 5.7 0 0 1 0 8M18.5 5a10 10 0 0 1 0 14"/>',
  muted:'<path d="M3 9h4l5-4.5v15L7 15H3zM16 10l5 5m0-5-5 5"/>',
  settings:'<path d="M9.8 2h4.4l.6 2.4 2.1 1.2 2.4-.6 2.2 3.8-1.8 1.8v2.8l1.8 1.8-2.2 3.8-2.4-.6-2.1 1.2-.6 2.4H9.8l-.6-2.4-2.1-1.2-2.4.6-2.2-3.8 1.8-1.8v-2.8L2.5 8.8 4.7 5l2.4.6 2.1-1.2z"/><circle cx="12" cy="12" r="3.3"/>',
  book:'<path d="M12 6c-3-2.2-6-2.5-10-1.3V19c4-1.2 7-.9 10 1.3 3-2.2 6-2.5 10-1.3V4.7C18 3.5 15 3.8 12 6Zm0 0v14"/><path d="M5.4 8.6c1.3-.1 2.5 0 3.5.5m-3.5 3.1c1.3-.1 2.5 0 3.5.5"/>',
  restart:'<path d="M3.5 4.2v5.6h5.6M3.6 9.4A8.5 8.5 0 1 1 4 16"/>',
  plus:'<path d="M5 12h14m-7-7v14"/>',
  close:'<path d="M5.5 5.5l13 13m0-13-13 13"/>',
  check:'<path d="M4 12.5 9 17l11-11"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  fast:'<path d="M3 5v14l9-7zm10 0v14l9-7z" fill="currentColor" stroke="none"/>',
  help:'<circle cx="12" cy="12" r="9.25"/><path d="M9.4 9a2.7 2.7 0 0 1 5.3.7c0 2-2.7 2.1-2.7 4M12 16.8h.01"/>',
  flag:'<path d="M5 21V4m0 1c5-5 9 3 15-1v10c-6 4-10-4-15 1"/>',
  players:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-2a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v2H2ZM16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.4a5 5 0 0 1 3.5 4.8V20h-3"/>',
  person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2c0-3.2 2.8-5 6-5h4c3.2 0 6 1.8 6 5v2z"/>',
  robot:'<rect x="3.5" y="7" width="17" height="13" rx="4"/><path d="M12 7V3M10.5 3h3M8.7 12v2m6.6-2v2M1 12v3m22-3v3"/>',
  trophy:'<path d="M6.5 3h11v5c0 4-1.8 7-5.5 7S6.5 12 6.5 8zM6 5H2c0 5 2 7 6 7m10-7h4c0 5-2 7-6 7m-4 3v5m-4 1h8"/>',
  bag:'<path d="M9 8 6.5 3c2 0 3.5 1 5.5 1s3.5-1 5.5-1L15 8c3 2 6 5.7 6 9 0 3.5-5.6 4-9 4s-9-.5-9-4c0-3.3 3-7 6-9zM8 8h8"/><path d="m12 11 3 3-3 3-3-3z"/>',
  cards:'<g transform="rotate(13 13 12)"><rect x="8" y="3" width="12" height="17" rx="2"/><path d="m14 8 2.65 3.5L14 15l-2.65-3.5z" fill="currentColor" stroke="none"/></g><path d="M6 6 3 7l1.6 11.5"/>',
  scroll:'<path d="M6 3h12a3 3 0 0 1 3 3v2h-5M5 16V5a2 2 0 0 1 2-2h11a2 2 0 0 0-2 2v13a3 3 0 1 1-6 0v-1H2v1a3 3 0 0 0 3 3h8M8 8h5m-5 4h4"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  log:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  home:'<path d="M2 11.5 12 3l10 8.5-1.5 1.8-1.6-1.4v8.6H14v-5h-4v5H5.1v-8.6l-1.6 1.4Z" fill="currentColor" stroke="none"/>',
  store:'<path d="M4 10v11h16V10M3 9l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 21v-6h4v6"/>',
  map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
  picture:'<rect x="2.6" y="4" width="18.8" height="16" rx="2.3"/><circle cx="8" cy="9" r="1.6"/><path d="m3 17 5-4 3 2 5-6 5 6"/>',
  upgrade:'<path d="m4 12 8-8 8 8M4 20l8-8 8 8"/>',
  star:'<path fill="currentColor" stroke="none" d="m12 1 3.2 7.2 7.8.8-5.8 5.3 1.6 7.7-6.8-3.9L5.2 22l1.6-7.7L1 9l7.8-.8z"/>',
  die:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3.2" d="M8 8h.01M12 12h.01M16 16h.01"/>',
  save:'<path d="M3 4h14l4 4v12H3zM8 4v5h7V4M7 20v-6h10v6"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
export const icon=(name,cl='')=>'<svg class="icon '+cl+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
export const coin='<span class="coin" aria-hidden="true"></span>';
export const coins=n=>'<span class="coins">'+coin+num(n)+'</span>';
export const cloud='<svg viewBox="0 0 90 26" fill="none" class="cloud" aria-hidden="true"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M1 17h43c-6-7 5-16 12-8 2-5 6-7 11-7 11 0 13 13 6 17-6 4-14 0-12-6 1-4 8-4 7 0M18 21h40m8 2h20M75 7c5-3 15 2 13 9h-8M31 13h7c1-5 6-10 12-9"/></g></svg>';
export const startArrow='<svg class="start-arrow" viewBox="0 0 90 34" aria-hidden="true"><path fill="currentColor" d="m54 3 33 14-33 14 3-9H26l4-10h27ZM15 12h10l-4 10H11zm-10 0h5L6 22H1z"/></svg>';
export const dieIcon=`<svg aria-hidden="true" class="die-icon" viewBox="0 0 60 60">
  <defs><linearGradient id="bone" x1="0" x2="0.7" y1="0" y2="1"><stop stop-color="#fffef5"/><stop offset="1" stop-color="#ffe4b0"/></linearGradient></defs>
  <g transform="rotate(-13 30 30)" stroke-linejoin="round">
    <path d="M5 17Q5 13 9 11L27 3Q30 2 34 3L52 11Q55 13 55 17V40Q55 43 52 45L33 56Q30 58 27 56L8 45Q5 43 5 40Z" fill="#edb676" stroke="#9d3a20" stroke-width="2.6"/>
    <path d="M6 17Q6 13 10 15L27 23Q30 25 30 28V52Q30 55 27 54L9 44Q6 42 6 39Z" fill="url(#bone)"/>
    <path d="M54 17Q54 14 51 15L34 23Q31 25 31 28V52Q31 55 34 54L51 44Q54 42 54 39Z" fill="#f7ce94"/>
    <path d="M9 11 27 3.5Q30 2.3 33 3.5L51 11Q55 13 51 15L33 23Q30 24.4 27 23L9 15Q5 13 9 11" fill="#fffef4"/>
    <path d="M21 13 30 9 39 13 30 17Z" fill="#e3422d"/>
    <path d="M12 27Q12 21 18 24T21 33L18 35V37" fill="none" stroke="#b93e22" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M18 42h.01" stroke="#b93e22" stroke-width="4.3" stroke-linecap="round"/>
    <path d="M43 22 45 29 51 28 45 35 43 44 41 37 35 38 41 31Z" fill="#b05228"/>
  </g></svg>`;

// Source rectangles are kept in the original sprite sheets, so each illustration is decoded once.
const placeBoxes = Array.from({length:20},(_,i)=>{
  const x=[2,288,559,836,1120],y=[7,289,557,835,1104,1396],c=i%4,r=Math.floor(i/4);
  return [x[c],y[r],x[c+1]-x[c],y[r+1]-y[r]];
});
const heritageBoxes = [
  [5,2,300,309],[319,2,299,307],[623,2,310,308],[941,3,310,308],
  [3,315,304,311],[311,315,318,313],[632,315,301,311],[937,316,315,308],
  [1,634,316,291],[322,632,300,296],[624,633,312,295],[947,630,301,300],
  [2,939,313,312],[318,935,298,316],[618,937,320,313],[941,934,310,318]
];
const itemBoxes = [
  [19,12,348,348],[367,14,348,348],[726,2,362,360],[1088,4,360,361],
  [3,368,360,348],[368,364,355,353],[724,365,353,353],[1080,365,355,355],
  [3,721,351,357],[362,718,346,354],[705,721,348,348],[1065,731,382,354]
];
export function art(type,id,cl='') {
  const spot=type==='spot';
  const heritage=spot&&id>=20;
  const [W,H]=heritage?[1254,1254]:spot?[1122,1402]:[1448,1086];
  const [x,y,w,h]=heritage?heritageBoxes[id-20]:(spot?placeBoxes:itemBoxes)[id];
  if(heritage) cl+=' heritage';
  const css='background-size:'+W/w*100+'% '+H/h*100+'%;background-position:'+x/(W-w)*100+'% '+y/(H-h)*100+'%;';
  return '<span aria-hidden="true" class="art '+type+' '+cl+'" style="'+css+'"></span>';
}
export const item=(n,c)=>art('item',n,c);
export const sceneIcon=(b,cl)=> b.type==='start'?startArrow:b.art!=null?art('spot',b.art,cl):item(b.item,cl);
// Six Hubei cultural character portraits (viewBox 0 0 64 64), flat-layered with no SVG IDs so repeated tokens never collide.
const portraits = [
  // 0: 黄鹤仔 (黄鹤楼祥鹤) — white/cream crane, crimson crown, golden beak, auspicious cloud collar
  '<path d="M9 64 C10 50 18 46 32 46 C46 46 54 50 55 64 Z" fill="#ce4435" stroke="#7d2118" stroke-width="1.8"/>'
  +'<path d="M8 62 C9 52 13 47 19 49 L17 64 H8 Z M56 62 C55 52 51 47 45 49 L47 64 H56 Z" fill="#28303b" stroke="#181e26" stroke-width="1.4"/>'
  +'<path d="M18 48 Q23 56 28 51 Q32 57 36 51 Q41 56 46 48 Q39 45 32 46 Q25 45 18 48 Z" fill="#f7c448" stroke="#9e5e12" stroke-width="1.5" stroke-linejoin="round"/>'
  +'<circle cx="32" cy="57" r="2.2" fill="#ffd86b" stroke="#9e5e12" stroke-width="1.1"/>'
  +'<path d="M30 11 Q32 4 38 6 Q36 9.5 34.5 11.5 Z" fill="#f6be3e" stroke="#9e5e12" stroke-width="1.2" stroke-linejoin="round"/>'
  +'<path d="M15 33 C15 18 22 12 32 12 C42 12 49 18 49 33 C49 43 42 49 32 49 C22 49 15 43 15 33 Z" fill="#fffdf6" stroke="#3b2822" stroke-width="1.8"/>'
  +'<path d="M15 33 L10.5 36.5 L16 39 M49 33 L53.5 36.5 L48 39" fill="#fffdf6" stroke="#3b2822" stroke-width="1.7" stroke-linejoin="round"/>'
  +'<path d="M19 41 C23 47 41 47 45 41 C41 45 23 45 19 41 Z" fill="#efe0c6"/>'
  +'<path d="M22.5 18.5 C23.5 11.5 27.5 9 32 9 C36.5 9 40.5 11.5 41.5 18.5 C37 16 27 16 22.5 18.5 Z" fill="#dd2e24" stroke="#851914" stroke-width="1.6" stroke-linejoin="round"/>'
  +'<ellipse cx="29.5" cy="13.2" rx="3.5" ry="1.6" fill="#ff7966" opacity=".85"/>'
  +'<ellipse cx="18.2" cy="36.2" rx="3.4" ry="2.1" fill="#ff9a8a" opacity=".75"/>'
  +'<ellipse cx="45.8" cy="36.2" rx="3.4" ry="2.1" fill="#ff9a8a" opacity=".75"/>'
  +'<ellipse cx="22.8" cy="30.5" rx="3.1" ry="3.6" fill="#1f1b24"/>'
  +'<ellipse cx="41.2" cy="30.5" rx="3.1" ry="3.6" fill="#1f1b24"/>'
  +'<circle cx="21.7" cy="29.2" r="1.25" fill="#fff"/><circle cx="40.1" cy="29.2" r="1.25" fill="#fff"/>'
  +'<path d="M25.5 36 Q32 31.8 38.5 36 L32 44.5 Z" fill="#f5aa24" stroke="#99560e" stroke-width="1.5" stroke-linejoin="round"/>'
  +'<path d="M27.3 36.8 Q32 39.2 36.7 36.8" fill="none" stroke="#b8660f" stroke-width="1.3" stroke-linecap="round"/>'
  +'<circle cx="31" cy="35.3" r="1.1" fill="#ffe694"/>',

  // 1: 豚小江 (长江微笑江豚) — rounded finless melon forehead, signature Yangtze smile, river wave splash
  '<path d="M0 50 Q12 43 24 49 T48 48 T64 50 V64 H0 Z" fill="#2d7ab8"/>'
  +'<circle cx="51" cy="14" r="2.6" fill="#78c9f4" stroke="#266496" stroke-width="1.2"/>'
  +'<path d="M55.5 21 C57.5 18 59.5 19.5 57.5 23 Z" fill="#a8e0fc"/>'
  +'<circle cx="12.5" cy="17" r="2" fill="#8fd4f8"/>'
  +'<path d="M11 36 C11 16 20 10 32 10 C44 10 53 16 53 36 C53 48 45 55 32 55 C19 55 11 48 11 36 Z" fill="#63a4d6" stroke="#214c73" stroke-width="1.9"/>'
  +'<ellipse cx="26.5" cy="18.8" rx="9" ry="4.2" transform="rotate(-15 26.5 18.8)" fill="#a5d4f6" opacity=".8"/>'
  +'<path d="M14.5 39 C17.5 49.5 24 54 32 54 C40 54 46.5 49.5 49.5 39 C43 44 21 44 14.5 39 Z" fill="#e6f5ff"/>'
  +'<path d="M14 44 C7 45 6 52 13 53 C17 53 19 49 17 45 Z M50 44 C57 45 58 52 51 53 C47 53 45 49 47 45 Z" fill="#4183ba" stroke="#214c73" stroke-width="1.6" stroke-linejoin="round"/>'
  +'<path d="M0 56 Q16 50 32 56 T64 55 V64 H0 Z" fill="#5db4e8"/>'
  +'<path d="M6 53.5 Q11.5 50.5 17 53.5 M47 53 Q52.5 50 58 53" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>'
  +'<ellipse cx="16.8" cy="36.2" rx="3.4" ry="2.2" fill="#ff9bb4" opacity=".78"/>'
  +'<ellipse cx="47.2" cy="36.2" rx="3.4" ry="2.2" fill="#ff9bb4" opacity=".78"/>'
  +'<circle cx="21.5" cy="31.5" r="3.3" fill="#17283a"/><circle cx="42.5" cy="31.5" r="3.3" fill="#17283a"/>'
  +'<circle cx="20.4" cy="30.2" r="1.25" fill="#fff"/><circle cx="41.4" cy="30.2" r="1.25" fill="#fff"/>'
  +'<path d="M19 38.5 Q32 47.2 45 38.5" fill="none" stroke="#1b3e5e" stroke-width="2.4" stroke-linecap="round"/>'
  +'<path d="M18 37.2 Q19.2 39 20.8 38.3 M46 37.2 Q44.8 39 43.2 38.3" fill="none" stroke="#1b3e5e" stroke-width="1.6" stroke-linecap="round"/>',

  // 2: 莲藕娃 (洪湖粉藕仙) — wavy lotus-leaf hat, pink lotus blossom, rosy petal cheeks, cream lotus-root medallion
  '<path d="M10 64 C11 51 19 48 32 48 C45 48 53 51 54 64 Z" fill="#258663" stroke="#14523a" stroke-width="1.8"/>'
  +'<path d="M19 49 Q25 54 32 51 Q39 54 45 49" fill="none" stroke="#ff9cb8" stroke-width="2.4" stroke-linecap="round"/>'
  +'<ellipse cx="32" cy="57.2" rx="9" ry="5.8" fill="#f8e5c8" stroke="#9e6a36" stroke-width="1.5"/>'
  +'<g fill="#945d2c"><circle cx="32" cy="57.2" r="1.15"/><circle cx="27.2" cy="56" r="1.2"/><circle cx="36.8" cy="56" r="1.2"/><circle cx="29.3" cy="59.4" r="1.15"/><circle cx="34.7" cy="59.4" r="1.15"/><circle cx="32" cy="54.2" r="1.1"/></g>'
  +'<ellipse cx="32" cy="37.5" rx="15.8" ry="13.5" fill="#ffecd6" stroke="#4a2c20" stroke-width="1.8"/>'
  +'<path d="M16.5 34 C17 28 22 25 27 27 C24 29 21 31 16.5 34 Z M47.5 34 C47 28 42 25 37 27 C40 29 43 31 47.5 34 Z" fill="#2b2126"/>'
  +'<ellipse cx="20.2" cy="40.6" rx="3.7" ry="2.3" transform="rotate(-12 20.2 40.6)" fill="#ff84a6" opacity=".82"/>'
  +'<ellipse cx="43.8" cy="40.6" rx="3.7" ry="2.3" transform="rotate(12 43.8 40.6)" fill="#ff84a6" opacity=".82"/>'
  +'<circle cx="24" cy="36.5" r="3" fill="#241b22"/><circle cx="40" cy="36.5" r="3" fill="#241b22"/>'
  +'<circle cx="23" cy="35.3" r="1.15" fill="#fff"/><circle cx="39" cy="35.3" r="1.15" fill="#fff"/>'
  +'<path d="M28.2 42.6 Q32 46.2 35.8 42.6" fill="none" stroke="#853b34" stroke-width="2" stroke-linecap="round"/>'
  +'<path d="M7.5 29 Q19 34 32 31.5 Q45 34 56.5 29 Q46 23 32 23 Q18 23 7.5 29 Z" fill="#186045"/>'
  +'<path d="M6 27.5 C10 15.5 21 13 32 13 C43 13 54 15.5 58 27.5 Q51 31.5 44 27.2 Q38 31.5 32 27.2 Q26 31.5 20 27.2 Q13 31.5 6 27.5 Z" fill="#28946b" stroke="#14523a" stroke-width="1.8" stroke-linejoin="round"/>'
  +'<path d="M32 16 L14 25.5 M32 16 L23 26.5 M32 16 L41 26.5 M32 16 L50 25.5" stroke="#76dbab" stroke-width="1.35" stroke-linecap="round"/>'
  +'<path d="M32 15.5 C23.5 14.5 20.5 8 26.8 7 C30 6.8 31.2 11 32 15.5 Z M32 15.5 C40.5 14.5 43.5 8 37.2 7 C34 6.8 32.8 11 32 15.5 Z" fill="#f05f8d" stroke="#99284d" stroke-width="1.35" stroke-linejoin="round"/>'
  +'<path d="M32 4 C36.2 8 36 14 32 16.2 C28 14 27.8 8 32 4 Z" fill="#ff9ebb" stroke="#99284d" stroke-width="1.35" stroke-linejoin="round"/>'
  +'<circle cx="32" cy="14" r="2" fill="#ffd556"/>',

  // 3: 楚凤儿 (荆州火凤使) — Chu black-gold lacquerware plumes, sweeping vermilion-gold phoenix crest
  '<path d="M16 49 C5.5 45.5 4.5 33 10.5 25 C13.5 30 16.5 33 19.5 37 Z M48 49 C58.5 45.5 59.5 33 53.5 25 C50.5 30 47.5 33 44.5 37 Z" fill="#231b26" stroke="#120d14" stroke-width="1.5" stroke-linejoin="round"/>'
  +'<path d="M9.5 33 L16 39 M8.5 39.5 L16 44 M54.5 33 L48 39 M55.5 39.5 L48 44" stroke="#f6c042" stroke-width="1.8" stroke-linecap="round"/>'
  +'<path d="M10 64 C11 51 19 48 32 48 C45 48 53 51 54 64 Z" fill="#231b26" stroke="#120d14" stroke-width="1.8"/>'
  +'<path d="M18 49 L32 61 L46 49 L41 48 L32 55.5 L23 48 Z" fill="#e03a2d"/>'
  +'<path d="M17 50 L32 62.5 L47 50" fill="none" stroke="#f6c244" stroke-width="2" stroke-linejoin="round"/>'
  +'<path d="M27.5 23 C18 18 13.5 10.5 19 7 C23.5 8.5 27.5 15 30 22 Z M36.5 23 C46 18 50.5 10.5 45 7 C40.5 8.5 36.5 15 34 22 Z" fill="#b83b68" stroke="#631632" stroke-width="1.45" stroke-linejoin="round"/>'
  +'<path d="M19.5 9.5 Q24 13 27.5 19.5 M44.5 9.5 Q40 13 36.5 19.5" fill="none" stroke="#f8c84c" stroke-width="1.4" stroke-linecap="round"/>'
  +'<path d="M32 22 C26.5 14 27.5 6 32.5 3.8 C37.2 6.8 37.2 14.5 32 22 Z" fill="#e3372c" stroke="#75171c" stroke-width="1.45" stroke-linejoin="round"/>'
  +'<path d="M32 19.5 C29.8 14 30.5 9 32.5 7.2 C34.5 9.8 34.4 14.5 32 19.5 Z" fill="#ffd454"/>'
  +'<path d="M15.5 35 C15.5 22 22.5 17 32 17 C41.5 17 48.5 22 48.5 35 C48.5 45 41.5 50 32 50 C22.5 50 15.5 45 15.5 35 Z" fill="#b83b68" stroke="#5c1630" stroke-width="1.8"/>'
  +'<path d="M19 36.5 C19 26.5 25 23.5 32 26.5 C39 23.5 45 26.5 45 36.5 C45 44.5 39.5 48.8 32 48.8 C24.5 48.8 19 44.5 19 36.5 Z" fill="#fff2de"/>'
  +'<path d="M32 19.5 L35.2 25 L32 28.5 L28.8 25 Z" fill="#f7c444" stroke="#994b10" stroke-width="1.1"/>'
  +'<ellipse cx="20.5" cy="40.2" rx="3.1" ry="1.9" fill="#ff8ea4" opacity=".78"/>'
  +'<ellipse cx="43.5" cy="40.2" rx="3.1" ry="1.9" fill="#ff8ea4" opacity=".78"/>'
  +'<path d="M18.5 32.5 Q22.5 31 26.5 33.8 M45.5 32.5 Q41.5 31 37.5 33.8" fill="none" stroke="#221924" stroke-width="2" stroke-linecap="round"/>'
  +'<circle cx="23.5" cy="35" r="2.9" fill="#211824"/><circle cx="40.5" cy="35" r="2.9" fill="#211824"/>'
  +'<circle cx="22.6" cy="33.9" r="1.1" fill="#fff"/><circle cx="39.6" cy="33.9" r="1.1" fill="#fff"/>'
  +'<path d="M27.2 39.6 Q32 36 36.8 39.6 L32 46.2 Z" fill="#f6b736" stroke="#8f4d0e" stroke-width="1.45" stroke-linejoin="round"/>'
  +'<circle cx="31.2" cy="39.3" r="1" fill="#ffe899"/>',

  // 4: 编钟童 (随州楚乐官) — Zenghouyi bronze chime-bell cap with patina cloud-scroll & joyful face
  '<path d="M10 64 C11 51 19 48 32 48 C45 48 53 51 54 64 Z" fill="#7d52b0" stroke="#3c2161" stroke-width="1.8"/>'
  +'<path d="M20 49 L32 58.5 L44 49" fill="none" stroke="#f6c74a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  +'<circle cx="32" cy="59.2" r="2.8" fill="#cfa047" stroke="#593a10" stroke-width="1.2"/>'
  +'<path d="M14 33 L11.5 46.5 L16 48.5 L18 35 Z M50 33 L52.5 46.5 L48 48.5 L46 35 Z" fill="#7d52b0" stroke="#3c2161" stroke-width="1.5" stroke-linejoin="round"/>'
  +'<circle cx="13.8" cy="48" r="2.3" fill="#f5c448"/><circle cx="50.2" cy="48" r="2.3" fill="#f5c448"/>'
  +'<ellipse cx="32" cy="39.5" rx="15" ry="12.8" fill="#ffe8cc" stroke="#4a2c20" stroke-width="1.8"/>'
  +'<ellipse cx="20.5" cy="41.5" rx="3.3" ry="2.1" fill="#ff949e" opacity=".78"/>'
  +'<ellipse cx="43.5" cy="41.5" rx="3.3" ry="2.1" fill="#ff949e" opacity=".78"/>'
  +'<circle cx="24" cy="38.2" r="2.9" fill="#231a24"/><circle cx="40" cy="38.2" r="2.9" fill="#231a24"/>'
  +'<circle cx="23" cy="37.1" r="1.15" fill="#fff"/><circle cx="39" cy="37.1" r="1.15" fill="#fff"/>'
  +'<path d="M27 43.8 Q32 49.5 37 43.8 Z" fill="#d94e4c" stroke="#752020" stroke-width="1.3" stroke-linejoin="round"/>'
  +'<rect x="28.5" y="4.5" width="7" height="7.5" rx="2" fill="#b37c2a" stroke="#4d3110" stroke-width="1.6"/>'
  +'<rect x="26" y="9.5" width="12" height="3.5" rx="1.6" fill="#f5c64b" stroke="#5c3a12" stroke-width="1.3"/>'
  +'<path d="M19 13 H45 L51.5 30.5 Q32 35 12.5 30.5 Z" fill="#c28c34" stroke="#4d3110" stroke-width="1.8" stroke-linejoin="round"/>'
  +'<path d="M27.5 14 H36.5 L38 25.5 H26 Z" fill="#dda94b" opacity=".7"/>'
  +'<g fill="#ffe285"><circle cx="21.2" cy="17.2" r="1.45"/><circle cx="24.6" cy="17.2" r="1.45"/><circle cx="20.2" cy="21.4" r="1.45"/><circle cx="23.8" cy="21.4" r="1.45"/><circle cx="42.8" cy="17.2" r="1.45"/><circle cx="39.4" cy="17.2" r="1.45"/><circle cx="43.8" cy="21.4" r="1.45"/><circle cx="40.2" cy="21.4" r="1.45"/></g>'
  +'<path d="M14.3 25.8 Q32 29.5 49.7 25.8 L51.5 30.5 Q32 35 12.5 30.5 Z" fill="#2a9480" stroke="#16574b" stroke-width="1.3" stroke-linejoin="round"/>'
  +'<path d="M16.5 28.8 Q21 26.8 25.5 29.2 T34.5 29.8 T43.5 29.2 T48 28.5" fill="none" stroke="#f8d262" stroke-width="1.45" stroke-linecap="round"/>',

  // 5: 神农猴 (神农架金丝猴) — fluffy golden-orange mane, iconic sky-blue face, cute ears, forest cloak
  '<path d="M10 64 C11 52 19 49 32 49 C45 49 53 52 54 64 Z" fill="#2a7d52" stroke="#16472e" stroke-width="1.8"/>'
  +'<path d="M18 50 Q32 56.5 46 50" fill="none" stroke="#f5b83d" stroke-width="2.5" stroke-linecap="round"/>'
  +'<circle cx="11.5" cy="30.5" r="6.5" fill="#e68a1c" stroke="#6e360a" stroke-width="1.7"/>'
  +'<circle cx="52.5" cy="30.5" r="6.5" fill="#e68a1c" stroke="#6e360a" stroke-width="1.7"/>'
  +'<circle cx="12" cy="30.8" r="3.4" fill="#ffd2a8"/><circle cx="52" cy="30.8" r="3.4" fill="#ffd2a8"/>'
  +'<path d="M12.5 34 C11 23 16 14 25 11.5 L28 5.5 L32 10 L36.5 5.5 L39 11.5 C48 14 53 23 51.5 34 L54.5 39 L49 43 C46 49.5 40 52.5 32 52.5 C24 52.5 18 49.5 15 43 L9.5 39 Z" fill="#eb8f1e" stroke="#6e360a" stroke-width="1.8" stroke-linejoin="round"/>'
  +'<path d="M16 32 C16 20 22 15 32 15 C42 15 48 20 48 32 C48 44 41 49.5 32 49.5 C23 49.5 16 44 16 32 Z" fill="#f9bc46"/>'
  +'<path d="M18.5 33 C18.5 22.5 24 19.5 32 22 C40 19.5 45.5 22.5 45.5 33 C45.5 42.5 40 47.8 32 47.8 C24 47.8 18.5 42.5 18.5 33 Z" fill="#9bd7f5" stroke="#4783a8" stroke-width="1.35"/>'
  +'<ellipse cx="32" cy="24.5" rx="7" ry="2.6" fill="#c7ecfc" opacity=".7"/>'
  +'<ellipse cx="32" cy="41.8" rx="10.2" ry="6.4" fill="#fff2d6"/>'
  +'<ellipse cx="20.5" cy="38.2" rx="2.9" ry="1.8" fill="#ff96a4" opacity=".68"/>'
  +'<ellipse cx="43.5" cy="38.2" rx="2.9" ry="1.8" fill="#ff96a4" opacity=".68"/>'
  +'<circle cx="24.2" cy="31.5" r="3.3" fill="#1e1922"/><circle cx="39.8" cy="31.5" r="3.3" fill="#1e1922"/>'
  +'<circle cx="23.1" cy="30.3" r="1.2" fill="#fff"/><circle cx="38.7" cy="30.3" r="1.2" fill="#fff"/>'
  +'<ellipse cx="32" cy="37.4" rx="3.1" ry="2.1" fill="#cf744e"/>'
  +'<circle cx="30.8" cy="37.4" r=".7" fill="#5c2c16"/><circle cx="33.2" cy="37.4" r=".7" fill="#5c2c16"/>'
  +'<path d="M26.5 42.5 Q32 46.6 37.5 42.5" fill="none" stroke="#5e3118" stroke-width="2" stroke-linecap="round"/>'
];
export const stylePlayer=c=>'--pc:'+CHARACTERS[c].color+';--ps:'+CHARACTERS[c].shade+';';
export function avatar(c,cl='') {
  return '<span class="avatar '+cl+'" style="'+stylePlayer(c)+'"><svg class="portrait" viewBox="0 0 64 64" aria-hidden="true">'+(portraits[c]||portraits[0])+'</svg></span>';
}
// A single vector face is used in the preview, throughout every hop and
// on the receipt. There are no hidden side faces or intermediate rolls.
export const pips=[[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
export function face(n) {
  const dots=pips[n].map(pos=>{
    const x=14+(pos-1)%3*16, y=14+Math.floor((pos-1)/3)*16;
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(n===1?10.8:5.75)+'"/>';
  });
  return '<svg class="die-face face-'+n+'" viewBox="0 0 60 60" role="img" aria-label="'+n+' 点" fill="'+(n===1||n===4?'#ce3420':'#124741')+'">'+dots.join('')+'</svg>';
}
