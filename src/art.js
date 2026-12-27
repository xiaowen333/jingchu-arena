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
export const stylePlayer=c=>'--pc:'+CHARACTERS[c].color+';--ps:'+CHARACTERS[c].shade+';';
export function avatar(c,cl='') {
  return '<span class="avatar '+cl+'" style="'+stylePlayer(c)+'">'+item(c)+'</span>';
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
