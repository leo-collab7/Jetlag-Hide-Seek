// The question rulebook. Answers come from built-in GB geometry (borders/coastline/countries),
// OpenStreetMap (Overpass) and Open-Meteo.
// category: [format, answer time in minutes, cards the hider draws, cards kept]
const CATS={Matching:['Is your nearest … the same as mine? Yes or no.',5,3,1],
 Measuring:['Compared to me, are you closer to or further from …?',5,3,1],
 Radar:['Are you within … of me? Yes or no.',5,2,1],
 Thermometer:['After travelling …, am I hotter or colder?',5,2,1],
 Photo:['Send me a photo of …',20,1,1],
 Tentacle:['Within range of me, which … are you nearest to?',5,4,2]};

// Built-in instant GB geometry (zero network, identical for answering & map shading)
const BUILTIN_LINES={
  'International border':[
    // UK (Northern Ireland) – Republic of Ireland
    [[54.095,-6.22],[54.132,-6.332],[54.072,-6.445],[54.06,-6.6],[54.115,-6.67],[54.178,-6.72],[54.252,-6.795],[54.345,-6.855],[54.395,-6.985],[54.345,-7.12],[54.22,-7.19],[54.175,-7.235],[54.132,-7.335],[54.128,-7.475],[54.185,-7.685],[54.29,-7.88],[54.415,-8.015],[54.48,-8.095],[54.545,-7.84],[54.645,-7.75],[54.715,-7.66],[54.835,-7.48],[54.995,-7.375],[55.07,-7.255]],
    // France – Belgium (North Sea -> Luxembourg)
    [[51.089,2.545],[50.96,2.575],[50.815,2.63],[50.74,2.75],[50.695,2.88],[50.79,3.13],[50.7,3.235],[50.605,3.275],[50.475,3.475],[50.415,3.675],[50.305,4.1],[50.005,4.175],[50,4.55],[50.14,4.825],[49.94,4.915],[49.76,5.06],[49.55,5.82]],
    // Belgium – Netherlands
    [[51.37,3.365],[51.24,3.55],[51.215,3.815],[51.255,4.12],[51.37,4.28],[51.455,4.785],[51.46,5.05],[51.28,5.475],[51.1,5.8],[50.81,5.69],[50.755,6.02]],
    // Norway – Sweden (southern stretch for far northern Scotland/Shetland)
    [[58.98,11.46],[59.4,11.78],[60.05,12.4],[61.1,12.8],[62.4,12.1]]
  ],
  '1st administrative border':[
    // England – Scotland (Solway Firth -> Marshall Meadows north of Berwick)
    [[54.97,-3.12],[54.992,-3.058],[55.025,-3.005],[55.068,-2.935],[55.085,-2.885],[55.145,-2.815],[55.185,-2.735],[55.238,-2.63],[55.31,-2.54],[55.35,-2.482],[55.415,-2.35],[55.478,-2.205],[55.555,-2.215],[55.62,-2.305],[55.652,-2.248],[55.71,-2.18],[55.745,-2.115],[55.788,-2.085],[55.812,-2.035]],
    // England – Wales (Dee Estuary -> Severn Estuary)
    [[53.235,-3.06],[53.205,-3.005],[53.182,-2.942],[53.145,-2.938],[53.112,-2.928],[53.076,-2.875],[53.03,-2.872],[52.99,-2.915],[52.95,-2.995],[52.932,-3.055],[52.88,-3.085],[52.825,-3.095],[52.782,-3.088],[52.71,-3.04],[52.66,-3.035],[52.59,-3.085],[52.545,-3.135],[52.495,-3.18],[52.455,-3.195],[52.385,-3.105],[52.348,-3.045],[52.305,-3.015],[52.275,-3.005],[52.23,-3.035],[52.195,-3.065],[52.145,-3.115],[52.075,-3.128],[52.005,-3.095],[51.965,-3.05],[51.92,-2.955],[51.908,-2.86],[51.855,-2.765],[51.815,-2.705],[51.76,-2.66],[51.695,-2.67],[51.645,-2.665],[51.608,-2.652]]
  ],
  'Coastline':[
    // Great Britain mainland + major tidal estuaries (clockwise from Land's End)
    [[50.066,-5.716],[50.165,-5.68],[50.215,-5.48],[50.235,-5.36],[50.34,-5.16],[50.418,-5.085],[50.545,-4.93],[50.665,-4.76],[50.83,-4.555],[51.015,-4.535],[51.045,-4.225],[51.08,-4.06],[51.145,-4.225],[51.208,-4.12],[51.235,-3.835],[51.21,-3.47],[51.185,-3.14],[51.23,-3.005],[51.345,-2.985],[51.495,-2.725],[51.608,-2.652],[51.72,-2.48],[51.83,-2.35],[51.72,-2.52],[51.585,-2.75],[51.545,-2.99],[51.46,-3.165],[51.39,-3.275],[51.395,-3.55],[51.48,-3.7],[51.595,-3.805],[51.615,-3.945],[51.56,-4],[51.56,-4.29],[51.645,-4.28],[51.665,-4.14],[51.71,-4.34],[51.75,-4.42],[51.715,-4.695],[51.655,-4.715],[51.615,-4.935],[51.695,-5.165],[51.705,-4.94],[51.725,-5.16],[51.88,-5.31],[52.015,-4.985],[52.09,-4.685],[52.235,-4.355],[52.415,-4.088],[52.545,-4.06],[52.725,-4.06],[52.86,-4.12],[52.925,-4.15],[52.885,-4.415],[52.795,-4.77],[52.94,-4.55],[53.14,-4.275],[53.23,-4.135],[53.275,-3.91],[53.33,-3.835],[53.298,-3.72],[53.328,-3.485],[53.345,-3.385],[53.218,-3.035],[53.295,-3.12],[53.385,-3.195],[53.44,-3.045],[53.355,-2.975],[53.335,-2.74],[53.36,-2.92],[53.41,-2.995],[53.555,-3.08],[53.655,-3.015],[53.745,-2.995],[53.825,-3.055],[53.93,-3.015],[53.99,-2.88],[54.075,-2.875],[54.175,-2.83],[54.195,-2.915],[54.17,-3.055],[54.055,-3.22],[54.13,-3.245],[54.215,-3.285],[54.355,-3.42],[54.515,-3.615],[54.645,-3.57],[54.72,-3.495],[54.875,-3.395],[54.965,-3.175],[54.995,-3.265],[54.99,-3.565],[54.825,-3.595],[54.785,-4.055],[54.855,-4.35],[54.685,-4.365],[54.795,-4.575],[54.635,-4.875],[54.905,-5.025],[55.005,-5.165],[55.245,-4.855],[55.465,-4.635],[55.64,-4.825],[55.795,-4.875],[55.96,-4.825],[55.945,-4.57],[55.955,-4.725],[56.015,-4.745],[56.085,-4.835],[55.925,-4.995],[56.22,-5.085],[55.995,-5.405],[55.3,-5.61],[55.43,-5.765],[55.825,-5.585],[56.09,-5.595],[56.415,-5.48],[56.555,-5.39],[56.695,-5.28],[56.82,-5.115],[56.715,-5.96],[56.875,-5.845],[57.01,-5.835],[57.28,-5.72],[57.425,-5.44],[57.585,-5.825],[57.885,-5.455],[58.14,-5.265],[58.555,-5.06],[58.62,-4.99],[58.535,-4.26],[58.6,-3.53],[58.645,-3.025],[58.44,-3.085],[58.115,-3.655],[57.97,-3.98],[57.845,-3.965],[57.69,-4.17],[57.585,-4.415],[57.49,-4.225],[57.585,-3.865],[57.695,-3.465],[57.685,-2.725],[57.695,-2.005],[57.505,-1.775],[57.145,-2.085],[56.965,-2.21],[56.71,-2.46],[56.555,-2.575],[56.46,-2.825],[56.455,-2.975],[56.43,-3.175],[56.375,-2.88],[56.27,-2.59],[56.185,-2.99],[56.11,-3.16],[56.04,-3.395],[56.015,-3.715],[55.985,-3.385],[55.98,-3.165],[55.955,-2.975],[56.06,-2.725],[55.998,-2.505],[55.905,-2.135],[55.775,-1.995],[55.61,-1.705],[55.395,-1.595],[55.17,-1.515],[55.015,-1.425],[54.908,-1.365],[54.685,-1.195],[54.615,-1.065],[54.585,-0.965],[54.49,-0.61],[54.28,-0.395],[54.115,-0.08],[54.08,-0.19],[53.85,-0.075],[53.575,0.115],[53.74,-0.335],[53.715,-0.575],[53.7,-0.865],[53.695,-0.45],[53.575,-0.045],[53.36,0.22],[53.14,0.345],[52.93,0.03],[52.76,0.385],[52.955,0.525],[52.965,1.015],[52.935,1.295],[52.74,1.675],[52.61,1.735],[52.475,1.758],[52.23,1.625],[52.085,1.525],[51.95,1.355],[51.945,1.285],[51.845,1.275],[51.79,1.155],[51.72,0.945],[51.63,0.925],[51.53,0.795],[51.535,0.635],[51.455,0.365],[51.505,0.005],[51.49,0.165],[51.445,0.375],[51.445,0.755],[51.365,1.065],[51.39,1.385],[51.34,1.445],[51.225,1.405],[51.125,1.315],[51.08,1.175],[50.915,0.975],[50.925,0.765],[50.855,0.575],[50.835,0.445],[50.765,0.285],[50.735,0.245],[50.785,0.055],[50.82,-0.14],[50.81,-0.375],[50.785,-0.675],[50.725,-0.785],[50.84,-0.875],[50.795,-1.105],[50.855,-1.19],[50.895,-1.405],[50.755,-1.525],[50.72,-1.865],[50.715,-1.985],[50.61,-1.95],[50.615,-2.455],[50.515,-2.445],[50.695,-2.755],[50.68,-3.235],[50.615,-3.415],[50.545,-3.495],[50.435,-3.555],[50.335,-3.575],[50.22,-3.645],[50.37,-4.145],[50.355,-4.455],[50.335,-4.785],[50.15,-5.055],[49.96,-5.205],[50.12,-5.53],[50.066,-5.716]],
    // Isle of Wight, Anglesey, Arran, Skye, Mull, Islay, Outer Hebrides, Orkney, Shetland
    [[50.765,-1.3],[50.735,-1.155],[50.68,-1.08],[50.58,-1.295],[50.665,-1.585],[50.765,-1.3]],
    [[53.42,-4.33],[53.31,-4.055],[53.14,-4.325],[53.31,-4.655],[53.42,-4.33]],
    [[55.72,-5.22],[55.575,-5.11],[55.435,-5.21],[55.585,-5.36],[55.72,-5.22]],
    [[57.7,-6.33],[57.42,-6.1],[57.05,-5.96],[57.22,-6.42],[57.46,-6.78],[57.7,-6.33]],
    [[56.64,-6.16],[56.45,-5.68],[56.29,-6.18],[56.48,-6.38],[56.64,-6.16]],
    [[55.9,-6.16],[55.64,-6.04],[55.58,-6.36],[55.81,-6.5],[55.9,-6.16]],
    [[58.51,-6.26],[58.18,-6.15],[57.75,-6.85],[57.15,-7.3],[56.8,-7.64],[57.85,-7.1],[58.25,-6.95],[58.51,-6.26]],
    [[59.15,-3.05],[58.95,-2.72],[58.88,-3.25],[59.12,-3.35],[59.15,-3.05]],
    [[60.62,-1.35],[60.15,-1.12],[59.85,-1.28],[60.25,-1.55],[60.62,-1.35]]
  ]
};
function distToLines(ll,lines){
  const k=Math.cos(ll[0]*Math.PI/180);
  let best=Infinity;
  for(const line of lines){
    for(let i=0;i<line.length-1;i++){
      const a=line[i], b=line[i+1];
      const ax=(a[1]-ll[1])*111.32*k, ay=(a[0]-ll[0])*111.32;
      const bx=(b[1]-ll[1])*111.32*k, by=(b[0]-ll[0])*111.32;
      const dx=bx-ax, dy=by-ay;
      const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(ax+t*dx,ay+t*dy);
      if(d<best)best=d;
    }
  }
  return best;
}
function pointInPoly(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const[x1,y1]=ring[i],[x2,y2]=ring[j];
    if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit;
  }
  return hit;
}
const SCOT_POLY=[...BUILTIN_LINES['1st administrative border'][0].map(([lat,lon])=>[lon,lat]),[2.5,55.812],[2.5,61.5],[-9,61.5],[-9,54.6],[-4.8,54.6],[-3.12,54.97]];
const WALES_POLY=[...BUILTIN_LINES['1st administrative border'][1].map(([lat,lon])=>[lon,lat]),[-2.75,51.53],[-3.1,51.32],[-5.6,51.32],[-5.6,53.55],[-3.35,53.55],[-3.06,53.235]];
const GB_MAINLAND_POLY=BUILTIN_LINES['Coastline'][0].map(([lat,lon])=>[lon,lat]);
const gbCountry=ll=>pointInPoly(ll,SCOT_POLY)?'Scotland':pointInPoly(ll,WALES_POLY)?'Wales':'England';

// Multi-mirror Overpass pool (private.coffee primary — 4 servers, no rate limits; overpass-api.de mirrors fallback)
const OVERPASS_MIRRORS=[
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter'
];
let osmMirrorIdx=0, osmQueue=Promise.resolve(), osmLastAt=0;
const osmCache=new Map();
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));

function osmStoreKey(q){
  let h=2166136261;
  for(let i=0;i<q.length;i++){h^=q.charCodeAt(i);h=Math.imul(h,16777619)}
  return 'hsgb_osm_'+(h>>>0).toString(36)+'_'+q.length;
}
function osmReadStore(q){
  try{
    const raw=sessionStorage.getItem(osmStoreKey(q));
    if(!raw)return null;
    const obj=JSON.parse(raw);
    if(obj&&obj.q===q&&Array.isArray(obj.els))return obj.els;
  }catch{}
  return null;
}
function osmWriteStore(q,els){
  try{
    const s=JSON.stringify({q,els});
    if(s.length>260000)return;
    sessionStorage.setItem(osmStoreKey(q),s);
  }catch{}
}
async function osmFetchOnce(url,query,timeoutMs=24000){
  const ctl=typeof AbortController==='function'?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),timeoutMs):null;
  try{
    const r=await fetch(url,{
      method:'POST',
      body:new URLSearchParams({data:'[out:json][timeout:22];'+query}),
      ...(ctl?{signal:ctl.signal}:{})
    });
    if(!r.ok){
      const err=Error('HTTP '+r.status);err.status=r.status;
      const ra=Number(r.headers?.get('Retry-After'));
      if(Number.isFinite(ra)&&ra>0&&ra<=12)err.retryAfter=ra*1000;
      throw err;
    }
    const j=await r.json();
    if(!Array.isArray(j?.elements))throw Error('invalid Overpass reply');
    return j.elements;
  }catch(e){
    if(e?.name==='AbortError')throw Error('timeout');
    throw e;
  }finally{
    if(timer)clearTimeout(timer);
  }
}
function osm(query){
  if(osmCache.has(query))return osmCache.get(query);
  const stored=osmReadStore(query);
  if(stored){
    const p=Promise.resolve(stored);
    osmCache.set(query,p);
    return p;
  }
  const run=async()=>{
    let lastErr=Error('Overpass unavailable');
    const maxAttempts=Math.max(4,OVERPASS_MIRRORS.length+2);
    for(let attempt=0;attempt<maxAttempts;attempt++){
      const wait=Math.max(0,250-(Date.now()-osmLastAt));
      if(wait)await sleep(wait);
      const idx=(osmMirrorIdx+attempt)%OVERPASS_MIRRORS.length;
      const url=OVERPASS_MIRRORS[idx];
      osmLastAt=Date.now();
      try{
        const els=await osmFetchOnce(url,query);
        osmMirrorIdx=idx;
        osmWriteStore(query,els);
        if(typeof shareCacheBC==='function')shareCacheBC('osm',query,els);
        return els;
      }catch(e){
        lastErr=e;
        const pause=e.retryAfter||Math.min(3000,450*(attempt+1));
        if(attempt+1<maxAttempts)await sleep(pause);
      }
    }
    throw Error('map data error ('+(lastErr.status||lastErr.message||'busy')+')');
  };
  const p=osmQueue.then(run,run).catch(e=>{osmCache.delete(query);throw e});
  osmQueue=p.catch(()=>{});
  osmCache.set(query,p);
  return p;
}
// km from a point to a mapped thing (its icon, line or outline)
function far(ll,el){
  const k=Math.cos(ll[0]*Math.PI/180), xy=p=>[(p.lon-ll[1])*111.32*k,(p.lat-ll[0])*111.32];
  const parts=el.members?el.members.map(m=>m.geometry||[]):[el.geometry||[el.center||el]];
  let best=Infinity;
  for(const part of parts)for(let i=0;i<part.length;i++){
    const a=xy(part[i]), b=xy(part[i+1]||part[i]), dx=b[0]-a[0], dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)));
    best=Math.min(best,Math.hypot(a[0]+t*dx,a[1]+t*dy));
  }
  return best;
}
const closest=(ll,els)=>els.map(el=>({el,d:far(ll,el)})).sort((a,b)=>a.d-b.d)[0];
const RARE_FILTER=/aerodrome|zoo|aquarium|theme_park|diplomatic|highspeed|admin_level"="[245]/;
async function nearest(ll,filter,shape='center',type='nwr'){
  let best;
  const radii=RARE_FILTER.test(filter)?[25,100,300,1000]:[2,10,50,250,1000];
  for(const r of radii){
    const useShape=(shape==='geom'&&r>=50&&!/highspeed/.test(filter))?'center':shape;
    best=closest(ll,await osm(`${type}(around:${r*1000},${ll})${filter};out ${useShape};`));
    if(best&&best.d<=r)return best;
  }
  if(!best)throw Error('nothing found within 1,000 km');
  return best;
}
const key=x=>x.el.type+x.el.id;
const same=find=>async({h,s})=>{const[a,b]=await Promise.all([find(h),find(s)]);return a===b?'Yes':'No'};
const closer=dist=>async({h,s})=>{const[a,b]=await Promise.all([dist(h),dist(s)]);return a<b?'Closer':'Further'};
const areas=(ll,filter)=>osm(`is_in(${ll});area._${filter};out tags;`);
const admin=level=>same(async ll=>(await areas(ll,'["boundary"="administrative"]')).find(a=>a.tags?.admin_level==level)?.tags?.name||'none');
const line=(filter,shape='geom')=>closer(async ll=>(await nearest(ll,filter,shape,'way')).d);
const border=level=>line(`["boundary"="administrative"]["admin_level"="${level}"]["maritime"!="yes"]`);
const builtinCloser=name=>closer(async ll=>distToLines(ll,BUILTIN_LINES[name]));

const Q=[];
const add=(cat,label,note,ans,extra)=>Q.push({id:cat+':'+label,cat,label,note,ans,...extra});
const PLACES=[
 ['Commercial airport','["aeroway"="aerodrome"]["iata"]','Counts if it has flights (here: has an IATA code).'],
 ['Mountain','["natural"="peak"]'],['Park','["leisure"="park"]'],['Amusement park','["tourism"="theme_park"]'],
 ['Zoo','["tourism"="zoo"]'],['Aquarium','["tourism"="aquarium"]'],
 ['Golf course','["leisure"="golf_course"]','Outdoor only.'],['Museum','["tourism"="museum"]'],
 ['Movie theatre','["amenity"="cinema"]'],['Hospital','["amenity"="hospital"]'],['Library','["amenity"="library"]'],
 ['Foreign consulate','["diplomatic"~"consulate"]["consulate"!~"honorary"]','Excludes honorary consulates.']];
for(const[label,filter,note='Measured to the map icon.']of PLACES){
  add('Matching',label,note,same(async ll=>key(await nearest(ll,filter))));
  add('Measuring',label,note,closer(async ll=>(await nearest(ll,filter)).d));
}
add('Matching','Transit line','Ask only while riding. Yes only if your train or metro stops at the hider’s station.',
  async({h,ride})=>{
    const z=G?.zone, stops=(await trip(ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
    if(z?.kind==='tube')return stops.some(x=>km([x.lat,x.lon],z.ll)<=.35)?'Yes':'No';
    const hs=z?.c||station(h).c;
    return stops.some(x=>station([x.lat,x.lon]).c===hs&&(!z||km([x.lat,x.lon],z.ll)<=1))?'Yes':'No';
  },{riding:true});
add('Matching','Station name’s length','Nearest National Rail station; characters including spaces and hyphens.',same(async ll=>station(ll).n.length));
add('Matching','Street or path','Ends when its name changes, or at an intersection if unnamed.',
  same(async ll=>{const x=closest(ll,await osm(`way(around:300,${ll})["highway"];out geom;`));return x?x.el.tags?.name||x.el.id:'none'}));
add('Matching','1st administrative division','Country (England, Scotland, or Wales).',same(async ll=>gbCountry(ll)));
[['2nd',5,'Region'],['3rd',6,'County or municipality'],['4th',8,'Borough or district']]
  .forEach(([n,level,note])=>add('Matching',n+' administrative division',note,admin(level)));
add('Matching','Landmass','One piece of land unbroken by water.',
  same(async ll=>(await areas(ll,'["place"~"^(island|islet)$"]')).map(a=>a.tags?.name).find(n=>n&&n!=='Great Britain')||'Great Britain'));

add('Measuring','High-speed train line','Dedicated or upgraded high-speed track.',line('["railway"="rail"]["highspeed"="yes"]'));
add('Measuring','Rail station','Heavy rail, light rail, metro or subway.',closer(async ll=>{
  try{return(await nearest(ll,'["railway"~"^(station|halt|tram_stop)$"]')).d}
  catch{return km(ll,station(ll).ll)}
}));
add('Measuring','International border','Enclaves count.',builtinCloser('International border'));
add('Measuring','1st administrative border','Country borders (England–Scotland & England–Wales).',builtinCloser('1st administrative border'));
add('Measuring','2nd administrative border','Region borders.',border(5));
add('Measuring','Sea level','Compares altitude.',async({h,s})=>{const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);return Math.abs(j.elevation[0])<Math.abs(j.elevation[1])?'Closer':'Further'});
add('Measuring','Body of water','Any named water except pools.',closer(async ll=>(await nearest(ll,'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]','geom','way')).d));
add('Measuring','Coastline','Land meeting the sea or a wide tidal waterway.',builtinCloser('Coastline'));

for(const r of[.5,1,2,5,10,15,40,80,160])add('Radar',r<1?'500 m':r+' km','Checks the hider’s exact spot.',null,{r});
add('Radar','Choose','Any distance you like.',null,{r:0});
for(const m of[1,5,15,75])add('Thermometer',m+' km','Travel this far in a straight line, then ask immediately (even while still travelling).',null,{m});

[['Any building visible from transit station','Outside a station entrance: roof, both sides, top in the upper third.'],['Widest street','Show both sides.'],
 ['Tree','The entire tree.'],['Tallest structure in your sightline','Top and both sides, top in the upper third.'],['You','Selfie, arm extended, no zoom.'],
 ['The sky','Phone flat on the ground, pointing up.'],['Tallest building visible from transit station','Taken outside an entrance; not the station itself.'],
 ['Trace nearest street or path','Intersection to intersection.'],['2 buildings','Bottom up to four storeys.'],['Restaurant interior','Through the window from outside, no zoom.'],
 ['Park','No zoom, at least 1.5 m from obstructions.'],['Grocery store aisle','Straight down from the end, no zoom.'],['Place of worship','5 × 1.5 m section with 3 distinct elements.'],
 ['Train platform','5 × 1.5 m section with 3 distinct elements.'],['1 km of streets traced','Continuous, north up, 5 turns, no doubling back.'],
 ['Tallest mountain visible from transit station','Max 3× zoom, peak in the upper third.'],['Biggest body of water in your zone','Max 3× zoom, both sides or horizon.'],['5 buildings','Bottom up to four storeys.']]
 .forEach(([label,note])=>add('Photo',label,note,null));

for(const[label,range,filter]of[['Museums',2,'["tourism"="museum"]'],['Libraries',2,'["amenity"="library"]'],['Movie theatres',2,'["amenity"="cinema"]'],['Hospitals',2,'["amenity"="hospital"]'],
 ['Metro lines',25,'["route"="subway"]'],['Zoos',25,'["tourism"="zoo"]'],['Aquariums',25,'["tourism"="aquarium"]'],['Amusement parks',25,'["tourism"="theme_park"]']])
  add('Tentacle',`${label} within ${range} km`,'Both players must be within range.',async({h,s})=>{
    if(km(h,s)>range)return'Not within range';
    const metro=label==='Metro lines';
    const x=closest(h,await osm(`${metro?'rel':'nwr'}(around:${Math.round(range*1000)},${s})${filter};out ${metro?'geom':'center'};`));
    return x?(x.el.tags?.name||'an unnamed one').split(':')[0]:'None in range';
  });
const RULE=Object.fromEntries(Q.map(q=>[q.id,q]));
