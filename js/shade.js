// Shades everywhere the answers have ruled out; what is left clear is where the hider can be.
// Uses a dedicated shadePane (zIndex 350, above MapLibre GL basePane 150 & rail tilePane 200, below markers 400+).
const LINES={'High-speed train line':'["railway"="rail"]["highspeed"="yes"]','Coastline':'["natural"="coastline"]',
 'International border':'["boundary"="administrative"]["admin_level"="2"]["maritime"!="yes"]',
 '1st administrative border':'["boundary"="administrative"]["admin_level"="4"]["maritime"!="yes"]',
 '2nd administrative border':'["boundary"="administrative"]["admin_level"="5"]["maritime"!="yes"]',
 'Body of water':'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]','Rail station':'["railway"~"^(station|halt|tram_stop)$"]'};
const SINGULAR={Museums:'Museum',Libraries:'Library','Movie theatres':'Movie theatre',Hospitals:'Hospital',Zoos:'Zoo',Aquariums:'Aquarium','Amusement parks':'Amusement park'};
const placeFilter=label=>PLACES.find(x=>x[0]===label)?.[1];
const validLL=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const centre=e=>e?.lat!=null&&e?.lon!=null?[e.lat,e.lon]:e?.center?.lat!=null?[e.center.lat,e.center.lon]:null;
const inside=(p,rings)=>{let hit=false;for(const r of rings)if(Array.isArray(r)&&r.length>=3)for(let i=0,j=r.length-1;i<r.length;j=i++){const[x1,y1]=r[i],[x2,y2]=r[j];if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit}return hit};

// Rate-limited, retrying Nominatim lookup + sessionStorage cache + Overpass polygon fallback
const nomCache=new Map();
let nomQueue=Promise.resolve(), nomLastAt=0;

function extractGeoRings(g){
  if(!g)return[];
  if(g.type==='Polygon')return(g.coordinates||[]).filter(r=>Array.isArray(r)&&r.length>=3);
  if(g.type==='MultiPolygon')return(g.coordinates||[]).flat().filter(r=>Array.isArray(r)&&r.length>=3);
  if(g.type==='GeometryCollection')return(g.geometries||[]).flatMap(extractGeoRings);
  return[];
}
function simplifyRing(ring,maxPts=350){
  if(ring.length<=maxPts)return ring;
  const step=Math.ceil(ring.length/maxPts), out=[];
  for(let i=0;i<ring.length-1;i+=step)out.push(ring[i]);
  out.push(ring.at(-1));
  return out;
}
function stitchOsmRings(el){
  const segs=[];
  const addGeom=geom=>{
    if(!geom||geom.length<2)return;
    segs.push(geom.map(pt=>[pt.lon,pt.lat]));
  };
  if(el.members){
    for(const m of el.members)if(m.type==='way'&&m.geometry?.length>=2)addGeom(m.geometry);
  }else if(el.geometry?.length>=2){
    addGeom(el.geometry);
  }
  const nearPt=(a,b)=>Math.abs(a[0]-b[0])<1e-4&&Math.abs(a[1]-b[1])<1e-4;
  const used=new Uint8Array(segs.length), rings=[];
  for(let i=0;i<segs.length;i++){
    if(used[i])continue;
    used[i]=1;
    let ring=[...segs[i]];
    let progressed=true;
    while(progressed&&!nearPt(ring[0],ring.at(-1))){
      progressed=false;
      const tail=ring.at(-1);
      for(let j=0;j<segs.length;j++){
        if(used[j])continue;
        const s=segs[j];
        if(nearPt(tail,s[0])){ring.push(...s.slice(1));used[j]=1;progressed=true;break}
        if(nearPt(tail,s.at(-1))){ring.push(...s.slice(0,-1).reverse());used[j]=1;progressed=true;break}
      }
    }
    if(ring.length>=4)rings.push(simplifyRing(ring));
  }
  return rings;
}
function nomReadStore(id){
  try{
    const raw=sessionStorage.getItem('hsgb_nom_'+id);
    return raw?JSON.parse(raw):null;
  }catch{return null}
}
function nomWriteStore(id,rings){
  try{
    const s=JSON.stringify(rings);
    if(s.length>260000)return;
    sessionStorage.setItem('hsgb_nom_'+id,s);
  }catch{}
}
function nomRings(id){
  if(nomCache.has(id))return nomCache.get(id);
  const stored=nomReadStore(id);
  if(stored?.length){
    const p=Promise.resolve(stored);
    nomCache.set(id,p);
    return p;
  }
  const run=async()=>{
    let lastErr=Error('boundary lookup failed');
    // 1. Try Nominatim with strict 1.2s rate limit and retries
    for(let attempt=0;attempt<3;attempt++){
      const wait=Math.max(0,1200-(Date.now()-nomLastAt));
      if(wait)await sleep(wait);
      nomLastAt=Date.now();
      try{
        const res=await json(`https://nominatim.openstreetmap.org/lookup?osm_ids=${id}&format=json&polygon_geojson=1&polygon_threshold=0.003`);
        const rings=extractGeoRings(res?.[0]?.geojson);
        if(rings.length){
          nomWriteStore(id,rings);
          if(typeof shareCacheBC==='function')shareCacheBC('nom',id,rings);
          return rings;
        }
        break;
      }catch(e){
        lastErr=e;
        if(attempt<2)await sleep(1600*(attempt+1));
      }
    }
    // 2. Fallback: fetch relation/way boundary geometry directly from Overpass mirrors
    try{
      const osmType=id[0]==='R'?'rel':'way', numId=id.slice(1);
      const els=await osm(`${osmType}(${numId});out geom;`);
      if(els?.[0]){
        const rings=stitchOsmRings(els[0]);
        if(rings.length){
          nomWriteStore(id,rings);
          if(typeof shareCacheBC==='function')shareCacheBC('nom',id,rings);
          return rings;
        }
      }
    }catch(e){lastErr=e}
    throw lastErr;
  };
  const p=nomQueue.then(run,run).catch(e=>{nomCache.delete(id);throw e});
  nomQueue=p.catch(()=>{});
  nomCache.set(id,p);
  return p;
}

// spatial grid for STATIONS to speed up "Station name's length" and fallback Rail station shading
let stGrid=null;
function fastStation(ll){
  if(!stGrid){
    stGrid=new Map();
    for(const s of STATIONS){
      const k=Math.floor(s.ll[0]*4)+','+Math.floor(s.ll[1]*2);
      if(!stGrid.has(k))stGrid.set(k,[]);
      stGrid.get(k).push(s);
    }
  }
  const y=Math.floor(ll[0]*4), x=Math.floor(ll[1]*2), c=Math.cos(ll[0]*Math.PI/180);
  let best=null, bd=Infinity;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const bucket=stGrid.get((y+dy)+','+(x+dx));if(!bucket)continue;
    for(const s of bucket){const d=(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;if(d<bd){bd=d;best=s}}
  }
  return best||station(ll);
}

// Instant (zero-network) clue test: Radar, Thermometer, Station length, Country, International/Country borders & Coastline
function instantRegion(c){
  const q=RULE[c?.id];
  if(!q||!validLL(c.from))return null;
  const s=c.from, yes=c.label==='Yes';
  if(q.cat==='Radar'){
    const r=Number(c.r);
    if(!Number.isFinite(r)||r<=0)return null;
    return p=>(km(p,s)<=r)===yes;
  }
  if(q.cat==='Thermometer'){
    if(!validLL(c.to))return null;
    return p=>(km(p,c.to)<km(p,s))===(c.label==='Hotter');
  }
  if(q.cat==='Matching'&&q.label==='Station name’s length'){
    const n=station(s).n.length;
    return p=>(fastStation(p).n.length===n)===yes;
  }
  if(q.cat==='Matching'&&q.label==='1st administrative division'){
    const k=gbCountry(s);
    return p=>(gbCountry(p)===k)===yes;
  }
  if(q.cat==='Measuring'&&BUILTIN_LINES[q.label]){
    const lines=BUILTIN_LINES[q.label];
    const ds=distToLines(s,lines);
    const closerWanted=c.label==='Closer';
    return p=>(distToLines(p,lines)<=ds)===closerWanted;
  }
  if(q.cat==='Tentacle'){
    const m=q.label.match(/^(.*) within (\d+)/);
    if(m){
      const[,name,range]=m, f=placeFilter(SINGULAR[name]);
      if(c.label==='Not within range')return p=>km(p,s)>+range;
      if(!f)return p=>km(p,s)<=+range;
    }
  }
  if(q.cat==='Measuring'&&q.label==='Sea level')return null;
  if(q.cat==='Matching'&&q.label==='Street or path')return null;
  return undefined; // needs async network fetch
}

// returns a test for "could the hider be here?", or null if the answer cannot be mapped
async function region(c){
  const quick=instantRegion(c);
  if(quick!==undefined)return quick;
  const q=RULE[c.id], s=c.from, yes=c.label==='Yes';
  if(q.cat==='Tentacle'){
    const[,name,range]=q.label.match(/^(.*) within (\d+)/), f=placeFilter(SINGULAR[name]);
    const list=(await osm(`nwr(around:${Math.round(+range*1000)},${s})${f};out center;`))
      .map(e=>[centre(e),(e.tags?.name||'an unnamed one').split(':')[0]])
      .filter(x=>x[0]);
    if(!list.length)return p=>km(p,s)<=+range;
    return p=>{if(km(p,s)>+range)return false;let best,d=Infinity;for(const[ll,n]of list){const x=km(p,ll);if(x<d){d=x;best=n}}return best===c.label};
  }
  if(q.cat==='Matching'){
    const f=placeFilter(q.label);
    if(f){
      const near=await nearest(s,f), F=centre(near.el);
      if(!F)return null;
      const rare=/airport|zoo|aquarium|amusement|consulate/i.test(q.label);
      let R=Math.max(rare?60:12,Math.ceil(near.d*3)), els;
      while(true){
        els=await osm(`nwr(around:${R*1000},${F})${f};out center;`);
        if(els.length>=8||R>=300)break;
        R=Math.min(300,R*3);
      }
      const others=els.filter(e=>e.type+e.id!==key(near)).map(centre).filter(Boolean);
      return p=>{const d=km(p,F);return(d<=R/2&&others.every(o=>km(p,o)>=d))===yes};
    }
    if(q.label==='Transit line'){
      const stops=(await trip(c.ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]).map(x=>[x.lat,x.lon]);
      return p=>stops.some(x=>km(p,x)<=2)===yes;
    }
    const level={'1st':4,'2nd':5,'3rd':6,'4th':8}[q.label.slice(0,3)], land=q.label==='Landmass';
    if(!level&&!land)return null;
    const found=await areas(s,land?'["place"~"^(island|islet)$"]':'["boundary"="administrative"]');
    const a=land?found.find(x=>x.tags?.name&&x.tags.name!=='Great Britain'):found.find(x=>x.tags?.admin_level==level);
    if(land&&!a){
      // Seeker is on Great Britain mainland — shade instantly using built-in GB mainland polygon!
      return p=>pointInPoly(p,GB_MAINLAND_POLY)===yes;
    }
    if(!a)return null;
    const id=a.id>=3600000000?'R'+(a.id-3600000000):'W'+(a.id-2400000000);
    const rings=await nomRings(id);
    if(!rings?.length)return null;
    return p=>inside(p,rings)===yes;
  }
  const line=LINES[q.label], f=line||placeFilter(q.label);
  if(!f)return null;
  const isHS=q.label==='High-speed train line', isWater=q.label==='Body of water', isReg2=q.label==='2nd administrative border', isRailSt=q.label==='Rail station';
  // Use lightweight 'center' output for dense/large queries so Overpass never times out on huge geometry payloads
  const type=(isHS||isWater||isReg2)?'way':'nwr';
  const nearShape=isHS?'geom':'center';
  let ds;
  try{
    ds=(await nearest(s,f,nearShape,type)).d;
  }catch(e){
    if(isRailSt){
      const d0=km(s,station(s).ll);
      return p=>(km(p,fastStation(p).ll)<=d0)===(c.label==='Closer');
    }
    throw e;
  }
  const rare=/airport|zoo|aquarium|amusement|consulate|high-speed/i.test(q.label);
  const maxW=isWater?55:isRailSt?75:90;
  const w=Math.min(maxW,Math.max(22,ds*3));
  const box=isReg2?[49.8,-6.5,56.0,1.9]:isHS?[49.8,-6.5,57.5,1.9]:rare?[49.8,-8.7,61,1.9]:[s[0]-w/111,s[1]-w/65,s[0]+w/111,s[1]+w/65];
  const boxShape=isHS?'geom':'center';
  let els;
  try{
    els=await osm(`${type}${f}(${box});out ${boxShape};`);
  }catch(e){
    if(isHS)els=await osm(`${type}${f}(${box});out center;`);
    else if(isRailSt){
      const d0=km(s,station(s).ll);
      return p=>(km(p,fastStation(p).ll)<=d0)===(c.label==='Closer');
    }else throw e;
  }
  const cell=Math.max(ds,1), dy=cell/111, dx=cell/55, grid=new Map();
  for(const e of els){
    const pts=e.geometry||[e.center||e];
    for(let i=0;i<Math.max(1,pts.length-1);i++){
      const a=pts[i], b=pts[i+1]||pts[i];
      if(a?.lat==null||b?.lat==null)continue;
      const seg=[a,b], ys=[a.lat/dy,b.lat/dy], xs=[a.lon/dx,b.lon/dx];
      for(let y=Math.floor(Math.min(...ys));y<=Math.floor(Math.max(...ys));y++)for(let x=Math.floor(Math.min(...xs));x<=Math.floor(Math.max(...xs));x++){
        const k=y+','+x;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(seg);
      }
    }
  }
  const within=p=>{const y=Math.floor(p[0]/dy),x=Math.floor(p[1]/dx);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const seg of grid.get((y+a)+','+(x+b))||[])if(far(p,{geometry:seg})<=ds)return true;return false};
  return p=>p[0]<box[0]||p[0]>box[2]||p[1]<box[1]||p[1]>box[3]||within(p)===(c.label==='Closer');
}

const clueKey=c=>[c.id,c.from?.join(','),c.to?.join(','),c.r||'',c.ride||'',c.label].join('|');
const readyRegions=new Map(), queuedKeys=new Set(), failedReasons=new Map();
const workQueue=[];
let tests=[], shadeKey='', shadeLayer=null, shadeWorking=false, autoRetryTimer=null, autoRetriedKey='', shadeOpen=false;

const shadeStatus=L.control({position:'bottomleft'});
let shadeEl=null;
shadeStatus.onAdd=()=>{
  shadeEl=L.DomUtil.create('div','shade-status');
  L.DomEvent.disableClickPropagation(shadeEl);
  L.DomEvent.disableScrollPropagation(shadeEl);
  shadeEl.hidden=true;
  return shadeEl;
};
shadeStatus.addTo(map);

function clueShortName(c){
  const q=RULE[c.id];
  return q?`${q.cat}: ${q.label}${c.r?` (${c.r} km)`:''} → ${c.label}`:`${c.id} → ${c.label}`;
}

function updateShadeStatus(){
  if(!shadeEl)return;
  const clues=G?.clues||[];
  if(!clues.length){shadeEl.hidden=true;shadeOpen=false;return}
  let shaded=0, pending=0, failed=0;
  const rows=[];
  for(const c of clues){
    const k=clueKey(c);
    if(readyRegions.has(k)){
      const fn=readyRegions.get(k);
      if(fn){shaded++;rows.push(`<li><b>✓</b> ${esc(clueShortName(c))}</li>`)}
      else rows.push(`<li class="mut"><b>—</b> ${esc(clueShortName(c))} (not mappable)</li>`);
    }else if(queuedKeys.has(k)){
      pending++;
      rows.push(`<li><b>…</b> ${esc(clueShortName(c))}</li>`);
    }else if(failedReasons.has(k)){
      failed++;
      rows.push(`<li class="shade-err"><b>✗</b> ${esc(clueShortName(c))} — ${esc(failedReasons.get(k))}</li>`);
    }else{
      pending++;
      rows.push(`<li><b>…</b> ${esc(clueShortName(c))}</li>`);
    }
  }
  shadeEl.hidden=false;
  shadeEl.className='shade-status'+(failed?' shade-has-err':pending?' shade-loading':' shade-ok');
  let head='';
  if(pending>0)head=`<span>Shading: ${shaded} active · ${pending} loading…</span>`;
  else if(failed>0)head=`<span>Shading: ${shaded} active · ${failed} failed</span><button id="retryShade">Retry</button>`;
  else head=`<span>Shading: ${shaded} clue${shaded===1?'':'s'} active</span>`;
  head+=`<button id="toggleShadeList">${shadeOpen?'Hide':'Details'}</button>`;
  shadeEl.innerHTML=`<div class="shade-head">${head}</div>`+(shadeOpen?`<ul class="shade-list">${rows.join('')}</ul>`:'');
  const rb=$('retryShade');
  if(rb)rb.onclick=()=>{
    for(const c of clues)failedReasons.delete(clueKey(c));
    autoRetriedKey='';shadeKey='';shade();
  };
  const tb=$('toggleShadeList');
  if(tb)tb.onclick=()=>{shadeOpen=!shadeOpen;updateShadeStatus()};
}

const Shade=L.GridLayer.extend({createTile(at){
  const t=document.createElement('canvas'), size=this.getTileSize();t.width=size.x;t.height=size.y;
  if(!tests.length)return t;
  const g=t.getContext('2d');g.fillStyle='rgba(70,15,30,.4)';
  const m=this._map, ox=at.x*size.x, oy=at.y*size.y, step=8;
  const lng0=m.unproject([ox+4,oy],at.z).lng, lng1=m.unproject([ox+size.x+4,oy],at.z).lng;
  const dLng=(lng1-lng0)/size.x;
  const lats=[];for(let j=0;j<size.y;j+=step)lats.push(m.unproject([ox,oy+j+4],at.z).lat);
  const fns=tests;
  for(let j=0,rj=0;j<size.y;j+=step,rj++){
    const lat=lats[rj];
    for(let i=0;i<size.x;i+=step){
      const p=[lat,lng0+i*dLng];
      let out=false;
      for(let fi=0;fi<fns.length;fi++){
        try{if(!fns[fi](p)){out=true;break}}catch{}
      }
      if(out)g.fillRect(i,j,step,step);
    }
  }
  return t;
}});

function ensureShadePane(){
  let p=map.getPane('shadePane');
  if(!p){p=map.createPane('shadePane');p.style.zIndex=350;p.style.pointerEvents='none'}
  return p;
}
function applyShade(){
  tests=(G?.clues||[]).map(c=>readyRegions.get(clueKey(c))).filter(Boolean);
  ensureShadePane();
  if(!shadeLayer)shadeLayer=new Shade({pane:'shadePane',zIndex:10}).addTo(map);
  else shadeLayer.redraw();
}
map.on('baselayerchange',()=>{if(shadeLayer)shadeLayer.redraw()});

async function pumpShadeQueue(){
  if(shadeWorking)return;
  shadeWorking=true;
  try{
    // On Hider, pause briefly before hitting Overpass/Nominatim so Seeker gets priority on shared Wi-Fi IPs
    if(typeof ROLE!=='undefined'&&ROLE==='H'&&workQueue.length)await sleep(1800);
    while(workQueue.length){
      const{c,k}=workQueue.shift();
      if(readyRegions.has(k)){queuedKeys.delete(k);continue}
      try{
        const fn=await region(c);
        readyRegions.set(k,fn||null);
        failedReasons.delete(k);
      }catch(e){
        console.warn('Shading failed for '+c.id,e);
        failedReasons.set(k,e?.message||'network error');
      }finally{
        queuedKeys.delete(k);
        applyShade();
        updateShadeStatus();
      }
    }
  }finally{
    shadeWorking=false;
    const activeKeys=new Set((G?.clues||[]).map(clueKey));
    const hasFail=[...failedReasons.keys()].some(k=>activeKeys.has(k));
    if(hasFail&&autoRetriedKey!==shadeKey){
      autoRetriedKey=shadeKey;
      clearTimeout(autoRetryTimer);
      autoRetryTimer=setTimeout(()=>{
        for(const k of [...failedReasons.keys()])if(activeKeys.has(k))failedReasons.delete(k);
        shadeKey='';shade();
      },5000);
    }
  }
}

function shade(){
  const clues=G?.clues||[], now=G?(G.gid||G.hideStart)+':'+clues.map(clueKey).join(';'):'';
  if(now===shadeKey)return;
  shadeKey=now;
  let queuedAny=false;
  for(const c of clues){
    const k=clueKey(c);
    if(readyRegions.has(k)||queuedKeys.has(k))continue;
    const quick=instantRegion(c);
    if(quick!==undefined){
      readyRegions.set(k,quick||null);
      failedReasons.delete(k);
      continue;
    }
    failedReasons.delete(k);
    queuedKeys.add(k);
    workQueue.push({c,k});
    queuedAny=true;
  }
  applyShade();
  updateShadeStatus();
  if(queuedAny)pumpShadeQueue();
}
