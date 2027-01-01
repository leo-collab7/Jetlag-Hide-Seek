// Shades everywhere the answers have ruled out; what is left clear is where the hider can be.
// Uses a dedicated shadePane (zIndex 350, above MapLibre GL basePane 150 & rail tilePane 200, below markers 400+).
// Computed shading specs are persisted to BOTH localStorage and the cloud (MQTT retained + Firebase RTDB + BroadcastChannel)
// so reopening or switching devices retrieves shading instantaneously without recalculating Overpass/Nominatim queries.
const SHADE_VER=2; // bumped whenever OSM filters or geometry logic changes so stale cloud/local caches auto-recompute
const LINES=typeof MEAS_LINES!=='undefined'?MEAS_LINES:{'High-speed train line':'["railway"="rail"]["highspeed"="yes"]','Coastline':'["natural"="coastline"]',
 'International border':'["boundary"="administrative"]["admin_level"="2"]["maritime"!="yes"]',
 '1st administrative border':'["boundary"="administrative"]["admin_level"="4"]["maritime"!="yes"]',
 '2nd administrative border':'["boundary"="administrative"]["admin_level"="5"]["maritime"!="yes"]',
 'Body of water':'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]','Rail station':'["railway"~"^(station|halt|tram_stop)$"]'};
const SINGULAR={Museums:'Museum',Libraries:'Library','Movie theatres':'Movie theatre',Hospitals:'Hospital',Zoos:'Zoo',Aquariums:'Aquarium','Amusement parks':'Amusement park'};
const placeFilter=label=>PLACES.find(x=>x[0]===label)?.[1];
const validLL=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const r4=n=>+Number(n).toFixed(4);
const r5=n=>+Number(n).toFixed(5);
const centre=e=>e?.lat!=null&&e?.lon!=null?[e.lat,e.lon]:e?.center?.lat!=null?[e.center.lat,e.center.lon]:null;
const inside=(p,rings)=>{let hit=false;for(const r of rings)if(Array.isArray(r)&&r.length>=3)for(let i=0,j=r.length-1;i<r.length;j=i++){const[x1,y1]=r[i],[x2,y2]=r[j];if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit}return hit};

// Deterministic URL/topic/Firebase-safe ID for a clueKey
function shadeId(k){
  let h1=2166136261, h2=0x9e3779b9;
  for(let i=0;i<k.length;i++){
    const ch=k.charCodeAt(i);
    h1=Math.imul(h1^ch,16777619);
    h2=Math.imul(h2^(ch+i),2246822519);
  }
  return 's'+(h1>>>0).toString(36)+'_'+(h2>>>0).toString(36);
}
const currentGid=()=>G?(G.gid||G.hideStart):0;
const shadeStoreKey=()=>typeof ROOM!=='undefined'&&ROOM?`${SAVE}_v13_shade_${ROOM}`:'';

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
function simplifyRing(ring,maxPts=260){
  if(ring.length<=maxPts)return ring.map(([x,y])=>[r4(x),r4(y)]);
  const step=Math.ceil(ring.length/maxPts), out=[];
  for(let i=0;i<ring.length-1;i+=step)out.push([r4(ring[i][0]),r4(ring[i][1])]);
  const last=ring.at(-1);
  out.push([r4(last[0]),r4(last[1])]);
  return out;
}
function compactRings(rings,maxTotal=1200){
  if(!rings?.length)return[];
  const sorted=[...rings].sort((a,b)=>b.length-a.length).slice(0,24);
  const perRing=Math.max(40,Math.floor(maxTotal/Math.max(1,sorted.length)));
  return sorted.map(r=>simplifyRing(r,Math.min(260,perRing)));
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
        const rings=compactRings(extractGeoRings(res?.[0]?.geojson));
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
        const rings=compactRings(stitchOsmRings(els[0]));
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

// Compact base64 bitmask helpers for ultra-dense Measuring queries (>1,200 OSM elements)
function encodeMask(box,withinFn,w=224,h=224){
  const bytes=new Uint8Array(Math.ceil((w*h)/8));
  const [minLat,minLon,maxLat,maxLon]=box;
  const dLat=(maxLat-minLat)/h, dLon=(maxLon-minLon)/w;
  for(let y=0;y<h;y++){
    const lat=minLat+(y+0.5)*dLat;
    for(let x=0;x<w;x++){
      if(withinFn([lat,minLon+(x+0.5)*dLon])){
        const idx=y*w+x;
        bytes[idx>>3]|=(1<<(idx&7));
      }
    }
  }
  let bin='';
  for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function decodeMask(b64){
  const bin=atob(b64), bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return bytes;
}

// Build fast spatial-grid distance tester from points or polylines
function buildWithinGrid(ds,ptsList,linesList){
  const cell=Math.max(ds,1), dy=cell/111, dx=cell/55, grid=new Map();
  const addSeg=(a,b)=>{
    const seg=[a,b], ys=[a.lat/dy,b.lat/dy], xs=[a.lon/dx,b.lon/dx];
    for(let y=Math.floor(Math.min(...ys));y<=Math.floor(Math.max(...ys));y++)for(let x=Math.floor(Math.min(...xs));x<=Math.floor(Math.max(...xs));x++){
      const k=y+','+x;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(seg);
    }
  };
  if(ptsList){
    for(const p of ptsList){const pt={lat:p[0],lon:p[1]};addSeg(pt,pt)}
  }
  if(linesList){
    for(const ln of linesList){
      for(let i=0;i<Math.max(1,ln.length-1);i++){
        const a=ln[i], b=ln[i+1]||ln[i];
        addSeg({lat:a[0],lon:a[1]},{lat:b[0],lon:b[1]});
      }
    }
  }
  return p=>{
    const y=Math.floor(p[0]/dy), x=Math.floor(p[1]/dx);
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
      const segs=grid.get((y+a)+','+(x+b));if(!segs)continue;
      for(let i=0;i<segs.length;i++)if(far(p,{geometry:segs[i]})<ds)return true;
    }
    return false;
  };
}

// Compile any cloud-saved shadeSpec into a fast synchronous test function (< 1 ms, zero network!)
function compileShadeSpec(spec){
  if(!spec||spec.t==='none')return null;
  if(spec.t==='tent'){
    const{s,r,ans,pts}=spec;
    if(!pts?.length)return p=>km(p,s)<=r;
    return p=>{if(km(p,s)>r)return false;let best,d=Infinity;for(let i=0;i<pts.length;i++){const x=km(p,pts[i]);if(x<d){d=x;best=pts[i][2]}}return best===ans};
  }
  if(spec.t==='mplace'){
    const{F,R,yes,o,trunc}=spec;
    return p=>{
      const d=km(p,F);
      for(let i=0;i<o.length;i++)if(km(p,o[i])<d)return!yes;
      if(d<=R/2&&!trunc)return yes;
      // Beyond R/2 (or if truncated) with no closer known feature: uncertain, never falsely shade
      return true;
    };
  }
  if(spec.t==='tline'){
    const{yes,pts}=spec, rad=typeof defaultZoneR==='function'?defaultZoneR():2;
    return p=>{for(let i=0;i<pts.length;i++)if(km(p,pts[i])<=rad)return yes;return!yes};
  }
  if(spec.t==='poly'){
    const{yes,rings}=spec;
    if(!rings?.length)return null;
    return p=>inside(p,rings)===yes;
  }
  if(spec.t==='gbland'){
    const{yes}=spec;
    const coast=[BUILTIN_LINES.Coastline[0]];
    return p=>{
      if(distToLines(p,coast)<=5)return true; // coastal safety margin for coarse mainland polygon
      return pointInPoly(p,GB_MAINLAND_POLY)===yes;
    };
  }
  if(spec.t==='railst'){
    const{ds,cl}=spec;
    const stFn=(typeof isNYC==='function'&&isNYC()&&typeof nycStation==='function')?nycStation:(typeof isJP==='function'&&isJP()&&typeof jpStation==='function')?jpStation:(typeof isCH==='function'&&isCH()&&typeof chStation==='function')?chStation:fastStation;
    return p=>(km(p,stFn(p).ll)<ds)===cl;
  }
  if(spec.t==='mpts'){
    const{box,ds,cl,pts}=spec;
    const within=buildWithinGrid(ds,pts,null);
    return p=>p[0]<box[0]||p[0]>box[2]||p[1]<box[1]||p[1]>box[3]||within(p)===cl;
  }
  if(spec.t==='mlines'){
    const{box,ds,cl,lines}=spec;
    const within=buildWithinGrid(ds,null,lines);
    return p=>p[0]<box[0]||p[0]>box[2]||p[1]<box[1]||p[1]>box[3]||within(p)===cl;
  }
  if(spec.t==='mask'){
    const{box,w,h,cl,b64}=spec;
    const bytes=decodeMask(b64);
    const [minLat,minLon,maxLat,maxLon]=box;
    const invLat=h/(maxLat-minLat||1), invLon=w/(maxLon-minLon||1);
    return p=>{
      if(p[0]<minLat||p[0]>maxLat||p[1]<minLon||p[1]>maxLon)return true;
      const y=Math.min(h-1,Math.max(0,((p[0]-minLat)*invLat)|0));
      const x=Math.min(w-1,Math.max(0,((p[1]-minLon)*invLon)|0));
      const idx=y*w+x;
      return(((bytes[idx>>3]>>(idx&7))&1)===1)===cl;
    };
  }
  return null;
}

// Instant (zero-network) clue test: Radar, Thermometer, Station length, Country, Region, Borders & Coastline
function instantRegion(c){
  const q=lookupRule(c?.id);
  if(!q||!validLL(c.from))return null;
  const s=c.from, yes=c.label==='Yes';
  if(q.isPhoto||q.isRhyme)return null;
  if(q.cat==='Radar'&&!q.isTherm){
    const r=Number(c.r);
    if(!Number.isFinite(r)||r<=0)return null;
    return p=>(km(p,s)<=r)===yes;
  }
  if(q.cat==='Thermometer'||q.isTherm){
    if(!validLL(c.to))return null;
    return p=>(km(p,c.to)<km(p,s))===(c.label==='Hotter');
  }
  if(q.chInstant==='geo'&&typeof chGeoRegion==='function'){
    const r=chGeoRegion(s);return p=>(chGeoRegion(p)===r)===yes;
  }
  if(q.chInstant==='lang'&&typeof chLangRegion==='function'){
    const r=chLangRegion(s);return p=>(chLangRegion(p)===r)===yes;
  }
  if(q.chInstant==='party'&&typeof chPoliticalParty==='function'){
    const r=chPoliticalParty(s);return p=>(chPoliticalParty(p)===r)===yes;
  }
  if(q.chInstant==='lat'){
    const north=c.label==='North';return p=>(p[0]>=s[0])===north;
  }
  if(q.chInstant==='lon'){
    const east=c.label==='East';return p=>(p[1]>=s[1])===east;
  }
  if(q.chInstant==='airport'&&typeof nearestChAirport==='function'){
    const code=nearestChAirport(s).ap.c;return p=>(nearestChAirport(p).ap.c===code)===yes;
  }
  if(q.jpInstant==='airport'&&typeof nearestJpAirport==='function'){
    const code=nearestJpAirport(s).ap.c;return p=>(nearestJpAirport(p).ap.c===code)===yes;
  }
  if(q.jpInstant==='airport_meas'&&typeof nearestJpAirport==='function'){
    const ds=nearestJpAirport(s).d, cl=c.label==='Closer';return p=>(nearestJpAirport(p).d<ds)===cl;
  }
  if(q.jpInstant==='shinkansen'&&typeof jpNearestShinkansen==='function'){
    const nm=jpNearestShinkansen(s).name;return p=>(jpNearestShinkansen(p).name===nm)===yes;
  }
  if(q.jpInstant==='shinkansen_meas'&&typeof jpNearestShinkansen==='function'){
    const ds=jpNearestShinkansen(s).d, cl=c.label==='Closer';return p=>(jpNearestShinkansen(p).d<ds)===cl;
  }
  if(q.jpInstant==='prefecture'&&typeof jpPrefectureFast==='function'){
    const pr=jpPrefectureFast(s);return p=>(jpPrefectureFast(p)===pr)===yes;
  }
  if(q.jpInstant==='pref_last'&&typeof jpPrefectureLastLetter==='function'){
    const ch=jpPrefectureLastLetter(s);return p=>(jpPrefectureLastLetter(p)===ch)===yes;
  }
  if(q.jpInstant==='landmass'&&typeof jpLandmass==='function'){
    const lm=jpLandmass(s);return p=>(jpLandmass(p)===lm)===yes;
  }
  if(q.jpInstant==='station_len'&&typeof jpStation==='function'){
    const n=jpStation(s).n.length;return p=>(jpStation(p).n.length===n)===yes;
  }
  if(q.jpInstant==='coastline'&&typeof JP_COAST_LINES!=='undefined'){
    const ds=distToLines(s,JP_COAST_LINES), cl=c.label==='Closer';return p=>(distToLines(p,JP_COAST_LINES)<ds)===cl;
  }
  if(q.nycInstant==='airport'&&typeof nearestNycAirport==='function'){
    const code=nearestNycAirport(s).ap.c;return p=>(nearestNycAirport(p).ap.c===code)===yes;
  }
  if(q.nycInstant==='airport_meas'&&typeof nearestNycAirport==='function'){
    const ds=nearestNycAirport(s).d, cl=c.label==='Closer';return p=>(nearestNycAirport(p).d<ds)===cl;
  }
  if(q.nycInstant==='borough'&&typeof nycBorough==='function'){
    const b=nycBorough(s);return p=>(nycBorough(p)===b)===yes;
  }
  if(q.nycInstant==='county'&&typeof nycCounty==='function'){
    const co=nycCounty(s);return p=>(nycCounty(p)===co)===yes;
  }
  if(q.nycInstant==='landmass'&&typeof nycLandmass==='function'){
    const lm=nycLandmass(s);return p=>(nycLandmass(p)===lm)===yes;
  }
  if(q.nycInstant==='station_len'&&typeof nycStation==='function'){
    const n=nycStation(s).n.length;return p=>(nycStation(p).n.length===n)===yes;
  }
  if((q.nycInstant==='state'||q.nycInstant==='muni')&&typeof inNYC==='function'){
    const ins=inNYC(s);return p=>(inNYC(p)===ins)===yes;
  }
  if(q.nycInstant==='railst_meas'&&typeof nycStation==='function'){
    const ds=km(s,nycStation(s).ll), cl=c.label==='Closer';return p=>(km(p,nycStation(p).ll)<ds)===cl;
  }
  if(q.nycInstant==='nec_meas'&&typeof NYC_NEC_HIGHSPEED!=='undefined'){
    const ds=distToLines(s,NYC_NEC_HIGHSPEED), cl=c.label==='Closer';return p=>(distToLines(p,NYC_NEC_HIGHSPEED)<ds)===cl;
  }
  if(q.nycInstant==='intl_border'&&typeof NYC_INTL_BORDER!=='undefined'){
    const ds=distToLines(s,NYC_INTL_BORDER), cl=c.label==='Closer';return p=>(distToLines(p,NYC_INTL_BORDER)<ds)===cl;
  }
  if(q.nycInstant==='state_border'&&typeof NYC_STATE_BORDER!=='undefined'){
    const ds=distToLines(s,NYC_STATE_BORDER), cl=c.label==='Closer';return p=>(distToLines(p,NYC_STATE_BORDER)<ds)===cl;
  }
  if((q.nycInstant==='county_border'||q.nycInstant==='borough_border')&&typeof NYC_COUNTY_BORDERS!=='undefined'){
    const ds=distToLines(s,NYC_COUNTY_BORDERS), cl=c.label==='Closer';return p=>(distToLines(p,NYC_COUNTY_BORDERS)<ds)===cl;
  }
  if(q.nycInstant==='coastline'&&typeof NYC_COAST_LINES!=='undefined'){
    const ds=distToLines(s,NYC_COAST_LINES), cl=c.label==='Closer';return p=>(distToLines(p,NYC_COAST_LINES)<ds)===cl;
  }
  if(q.tentRange&&c.label==='Not within range')return p=>km(p,s)>q.tentRange;
  if(q.isTentacle)return undefined;
  if(q.swiss&&!q.adminLevel&&!q.measFilter&&!q.isTransitLine)return null;
  if(q.japan&&!q.adminLevel&&!q.jpAdminBorder&&!q.measFilter&&!q.placeLabel&&!q.measLabel&&!q.isTransitLine)return null;
  if(q.nyc&&!q.measFilter&&!q.placeLabel&&!q.measLabel&&!q.isTransitLine)return null;
  if(q.cat==='Matching'&&q.label==='Station name’s length'){
    const n=station(s).n.length;
    return p=>(fastStation(p).n.length===n)===yes;
  }
  if(q.cat==='Matching'&&q.label==='1st administrative division'){
    const k=gbCountry(s);
    return p=>(gbCountry(p)===k)===yes;
  }
  if(q.cat==='Matching'&&q.label==='2nd administrative division'){
    const r=gbRegion(s);
    return p=>(gbRegion(p)===r)===yes;
  }
  if(q.cat==='Matching'&&q.label==='Commercial airport'&&typeof nearestAirport==='function'){
    const code=nearestAirport(s).ap.c;
    return p=>(nearestAirport(p).ap.c===code)===yes;
  }
  if(q.cat==='Measuring'&&q.label==='Commercial airport'&&typeof nearestAirport==='function'){
    const ds=nearestAirport(s).d, cl=c.label==='Closer';
    return p=>(nearestAirport(p).d<ds)===cl;
  }
  if(q.cat==='Measuring'&&BUILTIN_LINES[q.label]){
    const lines=BUILTIN_LINES[q.label];
    const ds=distToLines(s,lines);
    const closerWanted=c.label==='Closer';
    return p=>(distToLines(p,lines)<ds)===closerWanted;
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
  return undefined; // needs cached cloud spec or async network fetch
}

// Compute a serializable, cloud-storable shadeSpec for any network-dependent clue
async function computeShadeSpec(c){
  const q=lookupRule(c.id), s=c.from, yes=c.label==='Yes';
  if(!q)return{t:'none'};
  if(q.isTentacle){
    const list=(await osm(`nwr(around:${Math.round(q.tentRange*1000)},${s})${q.tentFilter};out center;`))
      .map(e=>{const pt=centre(e);return pt?[r5(pt[0]),r5(pt[1]),(e.tags?.name||'an unnamed one').split(':')[0]]:null})
      .filter(Boolean);
    return{t:'tent',s:[r5(s[0]),r5(s[1])],r:q.tentRange,ans:c.label,pts:list.slice(0,800)};
  }
  if(q.isTransitLine){
    if(Array.isArray(c.rideStops)&&c.rideStops.length){
      return{t:'tline',yes,pts:c.rideStops.map(pt=>[r4(pt[0]),r4(pt[1])])};
    }
    if(!c.ride||String(c.ride).startsWith('osm:'))return{t:'none'};
    if(String(c.ride).startsWith('pub:')){
      const parts=String(c.ride).split(':');
      if(parts[1]==='JP'&&typeof JP_RAIL_CORRIDORS!=='undefined'){
        const cor=JP_RAIL_CORRIDORS.find(x=>x.id===parts[2]);
        const pts=(cor?.stops||[]).map(([sc])=>JP_ST_MAP[sc]).filter(Boolean).map(x=>[r4(x.ll[0]),r4(x.ll[1])]);
        return pts.length?{t:'tline',yes,pts}:{t:'none'};
      }
      const pm=(typeof isJP==='function'&&isJP()&&typeof JP_PORT_MAP!=='undefined')?JP_PORT_MAP:PORT_MAP;
      const pts=[pm[parts[1]],pm[parts[2]]].filter(Boolean).map(x=>[r4(x.ll[0]),r4(x.ll[1])]);
      return pts.length?{t:'tline',yes,pts}:{t:'none'};
    }
    const stops=(await trip(c.ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]).map(x=>[r4(x.lat),r4(x.lon)]);
    return{t:'tline',yes,pts:stops};
  }
  if(q.adminLevel){
    const found=await areas(s,'["boundary"="administrative"]');
    const a=found.find(x=>x.tags?.admin_level==q.adminLevel);
    if(!a)return{t:'none'};
    const id=a.id>=3600000000?'R'+(a.id-3600000000):'W'+(a.id-2400000000);
    const rings=compactRings(await nomRings(id));
    return rings?.length?{t:'poly',yes,rings}:{t:'none'};
  }
  if(q.measFilter){
    const cl=c.label==='Closer';
    const ds=(await nearest(s,q.measFilter,'center','nwr')).d;
    const rareM=/airport|zoo|aquarium|amusement|consulate/i.test(q.label);
    const span=Math.min(75,Math.max(18,ds*3));
    const evalB=rareM?((typeof isNYC==='function'&&isNYC())?[40.48,-74.27,40.93,-73.69]:(typeof isJP==='function'&&isJP())?[24.0,122.8,45.6,146.0]:(typeof isCH==='function'&&isCH())?[45.8,5.9,47.9,10.6]:[49.8,-8.7,61,1.9]):[s[0]-span/111,s[1]-span/75,s[0]+span/111,s[1]+span/75];
    const padKm=Math.min(180,ds+1), dLat=padKm/111, dLon=padKm/65;
    const box=evalB.map(r4), fetchB=[evalB[0]-dLat,evalB[1]-dLon,evalB[2]+dLat,evalB[3]+dLon].map(r4);
    const els=await osm(`nwr${q.measFilter}(${fetchB});out center;`);
    const pts=[];
    for(const e of els){const pt=centre(e);if(pt)pts.push([r4(pt[0]),r4(pt[1])])}
    if(pts.length<=2000)return{t:'mpts',box,ds:+ds.toFixed(4),cl,pts};
    const within=buildWithinGrid(ds,pts,null);
    return{t:'mask',box,w:288,h:288,cl,b64:encodeMask(box,within,288,288)};
  }
  if(q.cat==='Tentacle'){
    const[,name,range]=q.label.match(/^(.*) within (\d+)/), f=placeFilter(SINGULAR[name]);
    const list=(await osm(`nwr(around:${Math.round(+range*1000)},${s})${f};out center;`))
      .map(e=>{const pt=centre(e);return pt?[r5(pt[0]),r5(pt[1]),(e.tags?.name||'an unnamed one').split(':')[0]]:null})
      .filter(Boolean);
    return{t:'tent',s:[r5(s[0]),r5(s[1])],r:+range,ans:c.label,pts:list.slice(0,800)};
  }
  if(q.cat==='Matching'){
    const f=placeFilter(q.placeLabel||q.label);
    if(f){
      const near=await nearest(s,f), F=centre(near.el);
      if(!F)return{t:'none'};
      const rare=/airport|zoo|aquarium|amusement|consulate/i.test(q.label);
      let R=Math.max(rare?60:12,Math.ceil(near.d*3)), els;
      while(true){
        els=await osm(`nwr(around:${R*1000},${F})${f};out center;`);
        if(els.length>=8||R>=300)break;
        R=Math.min(300,R*3);
      }
      const allOther=els.filter(e=>e.type+e.id!==key(near)).map(centre).filter(Boolean)
        .sort((a,b)=>km(a,F)-km(b,F));
      const trunc=allOther.length>1500;
      const others=allOther.slice(0,1500).map(pt=>[r4(pt[0]),r4(pt[1])]);
      return{t:'mplace',F:[r5(F[0]),r5(F[1])],R,yes,o:others,trunc};
    }
    if(q.label==='Transit line'){
      if(String(c.ride||'').startsWith('osm:'))return{t:'none'};
      if(String(c.ride||'').startsWith('pub:')){
        const[,fc,tc]=String(c.ride).split(':');
        const pts=[PORT_MAP[fc],PORT_MAP[tc]].filter(Boolean).map(x=>[r4(x.ll[0]),r4(x.ll[1])]);
        return pts.length?{t:'tline',yes,pts}:{t:'none'};
      }
      const stops=(await trip(c.ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]).map(x=>[r4(x.lat),r4(x.lon)]);
      return{t:'tline',yes,pts:stops};
    }
    const level={'1st':4,'2nd':5,'3rd':6,'4th':8}[q.label.slice(0,3)], land=q.label==='Landmass';
    if(!level&&!land)return{t:'none'};
    const found=await areas(s,land?'["place"~"^(island|islet)$"]':'["boundary"="administrative"]');
    const a=land?found.find(x=>x.tags?.name&&x.tags.name!=='Great Britain'):found.find(x=>x.tags?.admin_level==level);
    if(land&&!a)return{t:'gbland',yes};
    if(!a)return{t:'none'};
    const id=a.id>=3600000000?'R'+(a.id-3600000000):'W'+(a.id-2400000000);
    const rings=compactRings(await nomRings(id));
    if(!rings?.length)return{t:'none'};
    return{t:'poly',yes,rings};
  }
  const mKey=q.measLabel||q.label;
  const line=q.jpAdminBorder?`["boundary"="administrative"]["admin_level"="${q.jpAdminBorder}"]["maritime"!="yes"]`:LINES[mKey];
  const f=line||placeFilter(mKey);
  if(!f)return{t:'none'};
  const isHS=mKey==='High-speed train line', isWater=mKey==='Body of water', isReg2=mKey==='2nd administrative border'||!!q.jpAdminBorder, isRailSt=mKey==='Rail station';
  const type=(isHS||isWater||isReg2)?'way':'nwr';
  const nearShape=(isHS||isWater)?'geom':'center';
  const cl=c.label==='Closer';
  let ds;
  try{
    ds=(await nearest(s,f,nearShape,type)).d;
  }catch(e){
    if(isRailSt){const stFn=typeof activeStationOf==='function'?activeStationOf:station;return{t:'railst',ds:+km(s,stFn(s).ll).toFixed(4),cl}}
    throw e;
  }
  const rare=/airport|zoo|aquarium|amusement|consulate|high-speed/i.test(q.label);
  const isDense=isWater||q.label==='Park'||q.label==='Mountain';
  const maxW=isWater?32:isDense?55:isRailSt?75:90;
  const minW=isWater?10:isDense?12:22;
  let w=Math.min(maxW,Math.max(minW,ds*3));
  // Pad the OSM fetch box outward by ds + 1 km so no feature just outside the box can be missed inside evalBox!
  const makeBoxes=span=>{
    if(isHS||rare){
      const evalB=(typeof isNYC==='function'&&isNYC())?[40.48,-74.27,40.93,-73.69]:(typeof isJP==='function'&&isJP())?[24.0,122.8,45.6,146.0]:(typeof isCH==='function'&&isCH())?[45.8,5.9,47.9,10.6]:[49.8,-8.7,61,1.9];
      const padKm=Math.min(180,ds+2), dLat=padKm/111, dLon=padKm/55;
      return{evalB:evalB.map(r4),fetchB:[evalB[0]-dLat,evalB[1]-dLon,evalB[2]+dLat,evalB[3]+dLon].map(r4)};
    }
    const evalB=[s[0]-span/111,s[1]-span/65,s[0]+span/111,s[1]+span/65];
    const padKm=ds+1, dLat=padKm/111, dLon=padKm/55;
    return{evalB:evalB.map(r4),fetchB:[evalB[0]-dLat,evalB[1]-dLon,evalB[2]+dLat,evalB[3]+dLon].map(r4)};
  };
  let {evalB:box,fetchB}=makeBoxes(w);
  const boxShape=(isHS||isWater)?'geom':'center';
  let els;
  try{
    els=await osm(`${type}${f}(${fetchB});out ${boxShape};`);
  }catch(e){
    if(isHS){
      els=await osm(`${type}${f}(${fetchB});out center;`);
    }else if(isRailSt){
      const stFn=typeof activeStationOf==='function'?activeStationOf:station;
      return{t:'railst',ds:+km(s,stFn(s).ll).toFixed(4),cl};
    }else if(!rare&&w>10){
      w=Math.max(6,Math.min(w/2,Math.max(8,ds*2)));
      ({evalB:box,fetchB}=makeBoxes(w));
      els=await osm(`${type}${f}(${fetchB});out ${boxShape};`);
    }else throw e;
  }
  const hasGeom=els.some(e=>e.geometry?.length>1);
  if(hasGeom){
    const rawLines=[];
    let totalPts=0;
    for(const e of els){
      const pts=e.geometry||[e.center||e];
      const clean=[];
      for(const pt of pts)if(pt?.lat!=null&&pt?.lon!=null)clean.push([r4(pt.lat),r4(pt.lon)]);
      if(clean.length){rawLines.push(clean);totalPts+=clean.length}
    }
    if(totalPts<=1600){
      return{t:'mlines',box,ds:+ds.toFixed(4),cl,lines:rawLines};
    }
    const within=buildWithinGrid(ds,null,rawLines);
    return{t:'mask',box,w:288,h:288,cl,b64:encodeMask(box,within,288,288)};
  }
  const pts=[];
  for(const e of els){
    const pt=centre(e);
    if(pt)pts.push([r4(pt[0]),r4(pt[1])]);
  }
  if(pts.length<=2000){
    return{t:'mpts',box,ds:+ds.toFixed(4),cl,pts};
  }
  const within=buildWithinGrid(ds,pts,null);
  return{t:'mask',box,w:288,h:288,cl,b64:encodeMask(box,within,288,288)};
}

// =========================================================================
// Cloud + LocalStorage Shade Spec Cache & Rendering Engine
// =========================================================================
const clueKey=c=>[c.id,c.from?.join(','),c.to?.join(','),c.r||'',c.ride||'',c.label].join('|');
const readyRegions=new Map(), queuedKeys=new Set(), failedReasons=new Map(), savedSpecs=new Map(), shadeSource=new Map();
const shadeIntegrityErrors=new Map(), shadeRechecked=new Set(), shadeRechecking=new Set(), mutedShadeKeys=new Set(), reportedShadeErrors=new Set();
const workQueue=[];
let tests=[], shadeKey='', shadeLayer=null, shadeWorking=false, autoRetryTimer=null, autoRetriedKey='', shadeOpen=false;
let shadeCloudWaiters=[];

function persistLocalShades(){
  const sk=shadeStoreKey();if(!sk)return;
  const gid=currentGid();if(!gid)return;
  const items={};
  for(const[gk,item]of savedSpecs){
    if(item&&item.gid===gid)items[item.k]=item;
  }
  try{localStorage.setItem(sk,JSON.stringify({gid,items}))}catch{}
}
function initShadeCache(){
  const sk=shadeStoreKey();if(!sk)return;
  try{
    const raw=localStorage.getItem(sk);
    if(!raw)return;
    const parsed=JSON.parse(raw);
    if(!parsed?.items||typeof parsed.items!=='object')return;
    for(const item of Object.values(parsed.items)){
      if(item?.gid&&item?.k&&item?.spec&&item.sv===SHADE_VER){
        savedSpecs.set(item.gid+'|'+item.k,item);
      }
    }
  }catch{}
}
function clearShadeStorage(){
  savedSpecs.clear();readyRegions.clear();queuedKeys.clear();failedReasons.clear();shadeSource.clear();
  shadeIntegrityErrors.clear();shadeRechecked.clear();shadeRechecking.clear();mutedShadeKeys.clear();reportedShadeErrors.clear();
  workQueue.length=0;shadeKey='';
  const sk=shadeStoreKey();
  if(sk)try{localStorage.removeItem(sk)}catch{}
  applyShade();updateShadeStatus();
}
function getLocalShadeItems(){
  const gid=currentGid();if(!gid)return[];
  const out=[];
  for(const item of savedSpecs.values()){
    if(item&&item.gid===gid&&item.k&&item.spec){
      out.push({sid:shadeId(item.k),item});
    }
  }
  return out;
}
function onCloudShade(item){
  if(!item||item.cleared||!item.gid||!item.k||!item.spec||item.sv!==SHADE_VER)return;
  const gk=item.gid+'|'+item.k;
  const had=savedSpecs.has(gk);
  savedSpecs.set(gk,item);
  const gid=currentGid();
  if(gid&&item.gid===gid){
    persistLocalShades();
    if(!readyRegions.has(item.k)){
      try{
        const fn=compileShadeSpec(item.spec);
        readyRegions.set(item.k,fn||null);
        shadeSource.set(item.k,'cloud');
        failedReasons.delete(item.k);
        queuedKeys.delete(item.k);
        for(let i=workQueue.length-1;i>=0;i--)if(workQueue[i].k===item.k)workQueue.splice(i,1);
        applyShade();
        updateShadeStatus();
      }catch(e){console.warn('Bad cloud shade spec',e)}
    }
  }else if(!had&&!gid){
    // Pub hasn't arrived yet on a fresh device; once pub arrives, shade() will compile this instantly!
  }
}
function onShadeCloudChecked(){
  const list=shadeCloudWaiters.splice(0);
  list.forEach(fn=>fn());
  updateShadeStatus();
}
function waitForCloudCheck(maxMs=2600){
  if(typeof cloudChecked==='undefined'||cloudChecked)return Promise.resolve();
  return new Promise(resolve=>{
    let done=false;
    const fin=()=>{if(done)return;done=true;clearTimeout(t);resolve()};
    const t=setTimeout(fin,maxMs);
    shadeCloudWaiters.push(fin);
  });
}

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
  const q=lookupRule(c.id);
  const rTxt=c.r?(c.r<1?` (${Math.round(c.r*1000)} m)`:` (${c.r} km)`):'';
  return q?`${q.cat}: ${q.label}${rTxt} → ${c.label}`:`${c.id} → ${c.label}`;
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
      if(fn){
        shaded++;
        const src=shadeSource.get(k);
        const tag=src==='cloud'?' <span class="mut">(cloud)</span>':src==='local'?' <span class="mut">(saved)</span>':'';
        const ie=typeof ROLE!=='undefined'&&ROLE==='H'?shadeIntegrityErrors.get(k):null;
        const mu=mutedShadeKeys.has(k)?' <span class="mut">(hidden)</span>':'';
        if(ie)rows.push(`<li class="shade-err"><b>⚠</b> ${esc(clueShortName(c))} — ${esc(ie.reason)}</li>`);
        else rows.push(`<li><b>✓</b> ${esc(clueShortName(c))}${tag}${mu}</li>`);
      }else rows.push(`<li class="mut"><b>—</b> ${esc(clueShortName(c))} (not mappable)</li>`);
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
  const intErrs=typeof ROLE!=='undefined'&&ROLE==='H'?shadeIntegrityErrors.size:0;
  const rechk=typeof ROLE!=='undefined'&&ROLE==='H'?shadeRechecking.size:0;
  shadeEl.hidden=false;
  shadeEl.className='shade-status'+(failed||intErrs?' shade-has-err':pending||rechk?' shade-loading':' shade-ok');
  let head='';
  if(rechk>0){
    head=`<span>Rechecking hiding-area shade…</span>`;
  }else if(intErrs>0){
    head=`<span>⚠ Shade error (${intErrs} shades hiding area)</span><button id="recheckShadeBtn">Recheck</button>`;
  }else if(pending>0){
    const waitingCloud=typeof cloudChecked!=='undefined'&&!cloudChecked;
    head=waitingCloud?`<span>Loading saved shading from cloud…</span>`:`<span>Shading: ${shaded} active · ${pending} loading…</span>`;
  }else if(failed>0)head=`<span>Shading: ${shaded} active · ${failed} failed</span><button id="retryShade">Retry</button>`;
  else head=`<span>Shading: ${shaded} clue${shaded===1?'':'s'} active</span>`;
  head+=`<button id="toggleShadeList">${shadeOpen?'Hide':'Details'}</button>`;
  shadeEl.innerHTML=`<div class="shade-head">${head}</div>`+(shadeOpen?`<ul class="shade-list">${rows.join('')}</ul>`:'');
  const rb=$('retryShade');
  if(rb)rb.onclick=()=>{
    for(const c of clues)failedReasons.delete(clueKey(c));
    autoRetriedKey='';shadeKey='';shade();
  };
  const rcb=$('recheckShadeBtn');
  if(rcb)rcb.onclick=()=>recheckAllShadeErrors();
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
  const blackedOut=typeof ROLE!=='undefined'&&ROLE==='S'&&typeof curses==='function'&&curses().some(c=>c.blackout);
  tests=blackedOut?[]:(G?.clues||[]).filter(c=>!mutedShadeKeys.has(clueKey(c))).map(c=>readyRegions.get(clueKey(c))).filter(Boolean);
  ensureShadePane();
  if(!shadeLayer)shadeLayer=new Shade({pane:'shadePane',zIndex:10}).addTo(map);
  else shadeLayer.redraw();
  checkHidingAreaIntegrity();
}

// Hiding-Area Shading Integrity Watchdog (Hider only — never leaks Hider location to Seeker).
// If any active clue (excluding pre-Move clues or curse-affected clues) shades the Hider's spot or entire hiding zone,
// automatically clears caches, re-verifies the truthful answer & recomputes shading once, and reports an error if it still conflicts.
function hidingZoneSamples(){
  if(!G?.hide?.ll||!G?.zone?.ll)return[];
  const pts=[G.hide.ll,G.zone.ll], zc=G.zone.ll, r=Math.max(0.25,(G.zoneR||2));
  const cosL=Math.max(0.2,Math.cos(zc[0]*Math.PI/180));
  for(const frac of [0.45,0.85]){
    const rad=r*frac;
    for(let a=0;a<360;a+=45){
      const th=a*Math.PI/180;
      pts.push([zc[0]+(rad/111.32)*Math.cos(th),zc[1]+(rad/(111.32*cosL))*Math.sin(th)]);
    }
  }
  return pts;
}
function isClueSubjectToIntegrityCheck(c){
  if(!c||c.curseAffected)return false;
  if(G?.movedAt&&c.at&&c.at<G.movedAt)return false;
  return true;
}
async function verifyClueAnswerTruth(c,hSpot){
  const q=lookupRule(c?.id);
  if(!q||!hSpot||!validLL(c.from))return null;
  try{
    if(q.cat==='Radar'&&!q.isTherm)return km(hSpot,c.from)<=c.r?'Yes':'No';
    if((q.cat==='Thermometer'||q.isTherm)&&validLL(c.to))return miles(hSpot,c.to)<miles(hSpot,c.from)?'Hotter':'Colder';
    if(typeof q.ans==='function')return await q.ans({h:hSpot,s:c.from,ride:c.ride});
  }catch(e){return null}
  return null;
}
async function recheckClueIntegrity(c,k,manual){
  if(shadeRechecking.has(k))return;
  shadeRechecking.add(k);
  shadeRechecked.add(k);
  const gid=currentGid(), checkPt=(G?.clueHPos?.[k])||G?.hide?.ll;
  if(manual){shadeIntegrityErrors.delete(k);mutedShadeKeys.delete(k)}
  updateShadeStatus();
  if(typeof render==='function')render(true);
  try{
    // Clear cached OSM / Nominatim / local shade state so we truly recheck from fresh data
    if(gid)savedSpecs.delete(gid+'|'+k);
    readyRegions.delete(k);
    if(typeof osmCache!=='undefined')osmCache.clear();
    if(typeof nomCache!=='undefined')nomCache.clear();
    const quick=instantRegion(c);
    let fn=null;
    if(quick!==undefined){
      fn=quick||null;
      readyRegions.set(k,fn);
      shadeSource.set(k,'instant');
    }else{
      const spec=await computeShadeSpec(c);
      fn=compileShadeSpec(spec)||null;
      readyRegions.set(k,fn);
      shadeSource.set(k,'computed');
      if(gid){
        const item={gid,k,sv:SHADE_VER,spec,ts:typeof utcNow==='function'?utcNow():Date.now()};
        savedSpecs.set(gid+'|'+k,item);
        persistLocalShades();
        if(typeof cloudPushShade==='function')cloudPushShade(shadeId(k),item,true);
      }
    }
    const stillShadesSpot=!!(fn&&checkPt&&!fn(checkPt));
    const samples=hidingZoneSamples();
    const stillShadesAll=!!(fn&&samples.length&&samples.every(pt=>{try{return!fn(pt)}catch{return false}}));
    if(!stillShadesSpot&&!stillShadesAll){
      shadeIntegrityErrors.delete(k);
      mutedShadeKeys.delete(k);
      if(typeof log==='function')log(`Shading auto-rechecked and fixed for “${clueShortName(c)}” (was shading your hiding area).`,true);
    }else{
      const freshAns=checkPt?await verifyClueAnswerTruth(c,checkPt):null;
      const ansMismatch=!!(freshAns&&freshAns!==c.label);
      const reason=ansMismatch
        ?`Rechecked answer is “${freshAns}” (clue recorded “${c.label}”) — shading excludes your hiding spot.`
        :`Shading still covers your hiding ${stillShadesAll?'zone':'spot'} after full recheck (recorded answer “${c.label}”${freshAns?`, rechecked “${freshAns}”`:''}).`;
      const errObj={k,name:clueShortName(c),reason,ansMismatch,freshAns:freshAns||'',recorded:c.label};
      shadeIntegrityErrors.set(k,errObj);
      console.error('[Shading Integrity Error]',errObj);
      if(!reportedShadeErrors.has(k)){
        reportedShadeErrors.add(k);
        if(typeof log==='function')log(`ERROR: Shading integrity conflict on “${errObj.name}” — ${reason}`,true);
      }
    }
  }catch(e){
    const errObj={k,name:clueShortName(c),reason:`Recheck failed (${e?.message||'network error'}) while hiding area was shaded.`,ansMismatch:false,freshAns:'',recorded:c.label};
    shadeIntegrityErrors.set(k,errObj);
    console.error('[Shading Integrity Recheck Error]',errObj,e);
  }finally{
    shadeRechecking.delete(k);
    applyShade();
    updateShadeStatus();
    if(typeof render==='function')render(true);
  }
}
function checkHidingAreaIntegrity(){
  if(typeof ROLE==='undefined'||ROLE!=='H'||!G||G.phase!=='seek'||G.over||G.moveUntil||!G.hide?.ll||!G.zone?.ll)return;
  const activeKeys=new Set((G.clues||[]).map(clueKey));
  for(const k of [...shadeIntegrityErrors.keys()])if(!activeKeys.has(k))shadeIntegrityErrors.delete(k);
  const samples=hidingZoneSamples();
  let uiChanged=false;
  for(const c of (G.clues||[])){
    if(!isClueSubjectToIntegrityCheck(c))continue;
    const k=clueKey(c);
    if(mutedShadeKeys.has(k))continue;
    const fn=readyRegions.get(k);
    if(!fn)continue;
    const checkPt=(G.clueHPos?.[k])||G.hide.ll;
    let spotOut=false;
    try{spotOut=!fn(checkPt)}catch{}
    let zoneAllOut=false;
    if(!spotOut&&samples.length){
      zoneAllOut=samples.every(pt=>{try{return!fn(pt)}catch{return false}});
    }
    if(spotOut||zoneAllOut){
      if(!shadeRechecked.has(k)&&!shadeRechecking.has(k)){
        recheckClueIntegrity(c,k,false);
      }else if(!shadeRechecking.has(k)&&!shadeIntegrityErrors.has(k)){
        const reason=`Shading covers your hiding ${zoneAllOut?'zone':'spot'} (answer: “${c.label}”).`;
        shadeIntegrityErrors.set(k,{k,name:clueShortName(c),reason,ansMismatch:false,freshAns:'',recorded:c.label});
        console.error('[Shading Integrity Error]',c,reason);
        if(!reportedShadeErrors.has(k)){
          reportedShadeErrors.add(k);
          if(typeof log==='function')log(`ERROR: Shading integrity conflict on “${clueShortName(c)}” — ${reason}`,true);
        }
        uiChanged=true;
      }
    }else if(shadeIntegrityErrors.has(k)){
      shadeIntegrityErrors.delete(k);
      uiChanged=true;
    }
  }
  // Combined multi-clue check: even if no single clue shaded the spot on its own, verify the hiding zone isn't completely shaded out by combined post-Move clues
  const postMoveFns=(G.clues||[]).filter(c=>isClueSubjectToIntegrityCheck(c)&&!mutedShadeKeys.has(clueKey(c)))
    .map(c=>({c,k:clueKey(c),fn:readyRegions.get(clueKey(c))})).filter(x=>x.fn);
  if(postMoveFns.length>1&&samples.length){
    const anyClear=samples.some(pt=>postMoveFns.every(x=>{try{return!!x.fn(pt)}catch{return true}}));
    if(!anyClear){
      const culprits=postMoveFns.filter(x=>{try{return!x.fn(G.hide.ll)}catch{return false}});
      for(const x of culprits){
        if(!shadeRechecked.has(x.k)&&!shadeRechecking.has(x.k))recheckClueIntegrity(x.c,x.k,false);
      }
    }
  }
  if(uiChanged&&typeof render==='function')render(true);
}
function hiderShadeErrorBanner(){
  if(typeof ROLE==='undefined'||ROLE!=='H')return'';
  if(shadeRechecking.size){
    return`<div class="alert" style="border-color:var(--amber)"><b>Rechecking shading…</b><br><span class="mut">A clue shaded your hiding area — automatically re-verifying answer &amp; map data.</span></div>`;
  }
  if(!shadeIntegrityErrors.size)return'';
  const items=[...shadeIntegrityErrors.values()];
  return`<div class="alert" style="border-color:var(--red)"><b>⚠ Shading Error: your hiding area is shaded</b>
    <ul style="margin:6px 0 8px;padding-left:18px;font-size:12px">${items.map(e=>`<li><b>${esc(e.name)}</b>: ${esc(e.reason)}</li>`).join('')}</ul>
    <div class="q" style="margin:0">
      <button class="btn-h" data-do="recheckshade">Recheck now</button>
      <button data-do="muteerrshade">Hide faulty shade</button>
    </div></div>`;
}
function recheckAllShadeErrors(){
  if(typeof ROLE==='undefined'||ROLE!=='H'||!G)return;
  for(const k of [...shadeIntegrityErrors.keys()]){
    const c=(G.clues||[]).find(x=>clueKey(x)===k);
    if(c)recheckClueIntegrity(c,k,true);
  }
}
function muteFaultyShades(){
  for(const k of shadeIntegrityErrors.keys())mutedShadeKeys.add(k);
  shadeIntegrityErrors.clear();
  applyShade();updateShadeStatus();
  if(typeof render==='function')render(true);
}
map.on('baselayerchange',()=>{if(shadeLayer)shadeLayer.redraw()});

async function pumpShadeQueue(){
  if(shadeWorking)return;
  shadeWorking=true;
  try{
    // Wait briefly for cloud retained shade specs on fresh opens so we don't recalculate what's already in the cloud!
    await waitForCloudCheck();
    // On Hider, pause briefly so Seeker gets priority on shared Wi-Fi IPs & can share its cloud spec first
    if(typeof ROLE!=='undefined'&&ROLE==='H'&&workQueue.length)await sleep(1600);
    while(workQueue.length){
      const{c,k,gid}=workQueue.shift();
      if(readyRegions.has(k)){queuedKeys.delete(k);continue}
      // Re-check cloud/local spec cache right before hitting Overpass!
      const cached=savedSpecs.get(gid+'|'+k);
      if(cached?.spec){
        readyRegions.set(k,compileShadeSpec(cached.spec));
        shadeSource.set(k,'cloud');
        queuedKeys.delete(k);
        applyShade();updateShadeStatus();
        continue;
      }
      try{
        const spec=await computeShadeSpec(c);
        const fn=compileShadeSpec(spec);
        readyRegions.set(k,fn||null);
        shadeSource.set(k,'computed');
        failedReasons.delete(k);
        if(gid){
          const item={gid,k,sv:SHADE_VER,spec,ts:typeof utcNow==='function'?utcNow():Date.now()};
          savedSpecs.set(gid+'|'+k,item);
          persistLocalShades();
          if(typeof cloudPushShade==='function')cloudPushShade(shadeId(k),item,true);
        }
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
  const clues=G?.clues||[], gid=currentGid(), now=G?gid+':'+clues.map(clueKey).join(';'):'';
  if(now===shadeKey)return;
  shadeKey=now;
  let queuedAny=false;
  for(const c of clues){
    const k=clueKey(c);
    if(readyRegions.has(k)||queuedKeys.has(k))continue;
    // 1. Zero-network instant clues (Radar, Thermometer, Borders, Coastline, Country, Region, Station length)
    const quick=instantRegion(c);
    if(quick!==undefined){
      readyRegions.set(k,quick||null);
      shadeSource.set(k,'instant');
      failedReasons.delete(k);
      continue;
    }
    // 2. Cloud / localStorage saved shading spec (instant retrieval, zero Overpass!)
    const cached=gid?savedSpecs.get(gid+'|'+k):null;
    if(cached?.spec){
      try{
        readyRegions.set(k,compileShadeSpec(cached.spec));
        shadeSource.set(k,'local');
        failedReasons.delete(k);
        continue;
      }catch(e){console.warn('Bad cached shade spec',e)}
    }
    // 3. Queue for cloud arrival check -> Overpass calculation (and save to cloud once computed)
    failedReasons.delete(k);
    queuedKeys.add(k);
    workQueue.push({c,k,gid});
    queuedAny=true;
  }
  applyShade();
  updateShadeStatus();
  if(queuedAny)pumpShadeQueue();
}
