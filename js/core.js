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
const miles=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 7917.5*Math.asin(Math.min(1,Math.sqrt(Math.max(0,h))))};
const km=(a,b)=>miles(a,b)*1.609344;
const near=ll=>Object.values(S).reduce((a,b)=>miles(ll,b.ll)<miles(ll,a.ll)?b:a);

// Network-synced UTC clock (prevents phone/PC clock drift or timezone/clock skew between players)
let utcOffset=0, utcSynced=false, utcSource='', utcPrecision=0, utcSyncInFlight=false, utcLastSyncAt=0;
let _clkSys=Date.now(), _clkPerf=typeof performance!=='undefined'?performance.now():0;
function utcNow(){
  const sys=Date.now();
  if(typeof performance!=='undefined'){
    const p=performance.now(), dSys=sys-_clkSys, dPerf=p-_clkPerf;
    _clkSys=sys;_clkPerf=p;
    // If device clock jumps suddenly while tab is awake, re-verify against network UTC immediately
    if(utcSynced&&dPerf>=0&&dPerf<5000&&Math.abs(dSys-dPerf)>5000)syncUtcClock(true);
  }
  return Math.round(sys+utcOffset);
}
function applyUtcSample(serverMs,rtt,src,precision){
  if(!Number.isFinite(serverMs)||rtt>8000)return false;
  // Don't let a 1-second HTTP Date header downgrade an already fresh millisecond sync
  if(utcSynced&&utcPrecision===1&&precision>1&&Date.now()-utcLastSyncAt<300000)return false;
  utcOffset=serverMs-(Date.now()-rtt/2);
  utcSynced=true;utcSource=src;utcPrecision=precision;utcLastSyncAt=Date.now();
  if(typeof onUtcSynced==='function')onUtcSynced();
  return true;
}
async function fetchTimeout(url,opts,ms=4500){
  const ctl=typeof AbortController==='function'?new AbortController():null;
  const t=ctl?setTimeout(()=>ctl.abort(),ms):null;
  try{return await fetch(url,{...opts,...(ctl?{signal:ctl.signal}:{})})}
  finally{if(t)clearTimeout(t)}
}
async function probeTimeApi(){
  const p0=typeof performance!=='undefined'?performance.now():Date.now();
  const r=await fetchTimeout('https://timeapi.io/api/time/current/zone?timeZone=UTC',{cache:'no-store'});
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();
  const rtt=(typeof performance!=='undefined'?performance.now():Date.now())-p0;
  if(!Number.isFinite(j?.year))throw Error('bad timeapi');
  const ms=Date.UTC(j.year,j.month-1,j.day,j.hour,j.minute,j.seconds,j.milliSeconds||0);
  return applyUtcSample(ms,rtt,'timeapi.io',1);
}
async function probeWorldTimeApi(){
  const p0=typeof performance!=='undefined'?performance.now():Date.now();
  const r=await fetchTimeout('https://worldtimeapi.org/api/timezone/Etc/UTC',{cache:'no-store'});
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();
  const rtt=(typeof performance!=='undefined'?performance.now():Date.now())-p0;
  const ms=Date.parse(j?.utc_datetime)||(Number.isFinite(j?.unixtime)?j.unixtime*1000:NaN);
  return applyUtcSample(ms,rtt,'worldtimeapi.org',1);
}
async function probeSameOriginHead(){
  if(location.protocol!=='https:'&&location.protocol!=='http:')throw Error('not http');
  const url=location.pathname+(location.pathname.includes('?')?'&':'?')+'_utc='+Date.now()+Math.random().toString(36).slice(2,5);
  const p0=typeof performance!=='undefined'?performance.now():Date.now();
  const r=await fetchTimeout(url,{method:'HEAD',cache:'no-store'});
  const hdr=r.headers?.get('date');
  const rtt=(typeof performance!=='undefined'?performance.now():Date.now())-p0;
  const ms=hdr?Date.parse(hdr)+500:NaN;
  if(!Number.isFinite(ms))throw Error('no Date header');
  return applyUtcSample(ms,rtt,location.hostname||'server',1000);
}
async function syncUtcClock(force){
  if(utcSyncInFlight)return;
  if(!force&&utcSynced&&Date.now()-utcLastSyncAt<300000)return;
  utcSyncInFlight=true;
  const isLocalHost=/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(location.hostname||'');
  try{
    // On hosted HTTPS (e.g. GitHub Pages), grab the fast same-origin Date header immediately while refining with ms UTC APIs
    const tasks=[];
    if(!isLocalHost&&(location.protocol==='https:'||location.protocol==='http:')){
      tasks.push(probeSameOriginHead().catch(()=>false));
    }
    tasks.push((async()=>{
      try{if(await probeTimeApi())return true}catch{}
      try{if(await probeWorldTimeApi())return true}catch{}
      if(isLocalHost){try{if(await probeSameOriginHead())return true}catch{}}
      return false;
    })());
    await Promise.all(tasks);
  }finally{
    utcSyncInFlight=false;
  }
}
syncUtcClock(true);
setInterval(()=>syncUtcClock(true),600000);
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncUtcClock(true)});
if(typeof window!=='undefined')window.addEventListener('online',()=>syncUtcClock(true));

// Displayed time zone: America/New_York (NYC), Europe/Zurich (CH), Asia/Tokyo (JP), or UTC (GB)
const displayTz=()=>typeof isNYC==='function'&&isNYC()?'America/New_York':typeof isJP==='function'&&isJP()?'Asia/Tokyo':(typeof isCH==='function'&&isCH()?'Europe/Zurich':'UTC');
function tzOffsetMins(tz,ms=utcNow()){
  if(tz==='UTC')return 0;
  if(tz==='Asia/Tokyo')return 540;
  try{
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));
    const v=t=>+parts.find(p=>p.type===t).value;
    const asUtc=Date.UTC(v('year'),v('month')-1,v('day'),v('hour'),v('minute'),v('second'));
    return Math.round((asUtc-Math.floor(ms/1000)*1000)/60000);
  }catch{return tz==='America/New_York'?-300:60}
}
function displayTzShort(ms=utcNow()){
  const tz=displayTz();
  if(tz==='UTC')return'UTC';
  if(tz==='Asia/Tokyo')return'JST';
  if(tz==='America/New_York')return tzOffsetMins('America/New_York',ms)>-270?'EDT':'EST';
  return tzOffsetMins('Europe/Zurich',ms)>=120?'CEST':'CET';
}
function displayTzLabel(ms=utcNow()){
  const tz=displayTz();
  if(tz==='UTC')return'UTC';
  if(tz==='Asia/Tokyo')return'JST (UTC+9)';
  if(tz==='America/New_York'){
    const hrs=Math.round(tzOffsetMins('America/New_York',ms)/60);
    return `${hrs>-5?'EDT':'EST'} (UTC${hrs})`;
  }
  const hrs=Math.round(tzOffsetMins('Europe/Zurich',ms)/60);
  return `${hrs>=2?'CEST':'CET'} (UTC+${hrs})`;
}
const uk=ms=>new Date(ms).toLocaleString('en-GB',{timeZone:displayTz(),weekday:'short',hour:'2-digit',minute:'2-digit'});
const utcSec=ms=>new Date(ms).toLocaleString('en-GB',{timeZone:displayTz(),weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000));return[s/3600,s/60%60,s%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':')};
const HIDE=10*3600000, FOUND=.5, API='https://api.transitous.org/api/v6', SAVE='hideseek6';
const activeApi=()=>(typeof isJP==='function'&&isJP()&&typeof getJpApi==='function'&&getJpApi())||API;
const hideDurMs=()=>Math.min(HIDE,Math.max(1800000,Number(typeof G!=='undefined'&&G?.hideDur)||HIDE));
function gameSpeed(g){
  const x=g||(typeof G!=='undefined'?G:null);
  return Math.max(1,Math.min(60,Math.round(Number(x?.speed)||1)));
}
function isTimetableOnly(g){
  const x=g||(typeof G!=='undefined'?G:null);
  return!!(x&&(x.timetableOnly||(Number(x.speed)||1)>1));
}
function gameNow(g){
  const x=g||(typeof G!=='undefined'?G:null);
  if(!x)return utcNow();
  if(x.paused)return x.paused;
  const spd=gameSpeed(x);
  if(!x.timetableOnly&&spd===1)return utcNow();
  const br=x.speedBaseReal||x.hideStart||x.carryStart||x.gid||utcNow();
  const bg=x.speedBaseGame||br;
  return Math.round(bg+Math.max(0,utcNow()-br)*spd);
}
const nowMs=()=>gameNow();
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
