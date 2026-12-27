// code, name, lat, lon, country, platforms (approximate)
const S = Object.fromEntries(`KGX,London King's Cross,51.532,-.123,England,12
EDB,Edinburgh Waverley,55.952,-3.189,Scotland,20
MAN,Manchester Piccadilly,53.477,-2.230,England,14
YRK,York,53.958,-1.093,England,11
BRI,Bristol Temple Meads,51.449,-2.581,England,13
CDF,Cardiff Central,51.476,-3.179,Wales,8
BHM,Birmingham New Street,52.478,-1.899,England,13
LDS,Leeds,53.794,-1.548,England,18
NCL,Newcastle,54.968,-1.617,England,12
OXF,Oxford,51.754,-1.270,England,5
CBG,Cambridge,52.194,.137,England,8
BTH,Bath Spa,51.378,-2.357,England,2
BTN,Brighton,50.829,-.141,England,8
GLC,Glasgow Central,55.859,-4.258,Scotland,17
LIV,Liverpool Lime Street,53.407,-2.978,England,10
EXD,Exeter St Davids,50.729,-3.543,England,6
SHF,Sheffield,53.378,-1.462,England,9
NRW,Norwich,52.627,1.307,England,6
INV,Inverness,57.480,-4.223,Scotland,7
PLY,Plymouth,50.378,-4.143,England,6`.split('\n').map(r=>{const[c,n,a,o,k,p]=r.split(',');return[c,{c,n,ll:[+a,+o],k,p:+p}]}));

const $=id=>document.getElementById(id), esc=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const miles=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 7917.5*Math.asin(Math.sqrt(h))};
const near=ll=>Object.values(S).reduce((a,b)=>miles(ll,b.ll)<miles(ll,a.ll)?b:a);
const uk=ms=>new Date(ms).toLocaleString('en-GB',{timeZone:'Europe/London',weekday:'short',hour:'2-digit',minute:'2-digit'});
const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000));return[s/3600,s/60%60,s%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':')};
const HIDE=4*3600000, FOUND=.5, API='https://api.transitous.org/api/v6', SAVE='hideseek6';
const nowMs=()=>typeof G!=='undefined'&&G?.paused?G.paused:Date.now();
const durText=ms=>{
  const s=Math.max(0,Math.floor(ms/1000));
  if(s<60)return s+'s';
  const m=Math.floor(s/60);
  if(m<60)return m+'m';
  const h=Math.floor(m/60), rm=m%60;
  if(h<24)return rm?`${h}h ${rm}m`:`${h}h`;
  const d=Math.floor(h/24), rh=h%24;
  return rh?`${d}d ${rh}h ${rm}m`:`${d}d ${rm}m`;
};
