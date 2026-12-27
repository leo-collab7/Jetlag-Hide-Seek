// Shades everywhere the answers have ruled out; what is left clear is where the hider can be.
// Same method as github.com/taibeled/JetLagHideAndSeek: nearest-place cells, distance buffers and boundaries.
const LINES={'High-speed train line':'["railway"="rail"]["highspeed"="yes"]','Coastline':'["natural"="coastline"]',
 'International border':'["boundary"="administrative"]["admin_level"="2"]["maritime"!="yes"]',
 '1st administrative border':'["boundary"="administrative"]["admin_level"="4"]["maritime"!="yes"]',
 '2nd administrative border':'["boundary"="administrative"]["admin_level"="5"]["maritime"!="yes"]',
 'Body of water':'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]','Rail station':'["railway"~"^(station|halt|tram_stop)$"]'};
const SINGULAR={Museums:'Museum',Libraries:'Library','Movie theatres':'Movie theatre',Hospitals:'Hospital',Zoos:'Zoo',Aquariums:'Aquarium','Amusement parks':'Amusement park'};
const placeFilter=label=>PLACES.find(x=>x[0]===label)?.[1];
const centre=e=>[e.lat??e.center.lat,e.lon??e.center.lon];
const inside=(p,rings)=>{let hit=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){const[x1,y1]=r[i],[x2,y2]=r[j];if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit}return hit};
const nomCache=new Map();
const nomLookup=id=>{
  if(nomCache.has(id))return nomCache.get(id);
  const p=json(`https://nominatim.openstreetmap.org/lookup?osm_ids=${id}&format=json&polygon_geojson=1&polygon_threshold=0.003`).catch(e=>{nomCache.delete(id);throw e});
  nomCache.set(id,p);return p;
};
// spatial grid for STATIONS to speed up "Station name's length" shading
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
// returns a test for "could the hider be here?", or null if the answer cannot be mapped
async function region(c){
  const q=RULE[c.id], s=c.from, yes=c.label==='Yes';
  if(q.cat==='Radar')return p=>(km(p,s)<=c.r)===yes;
  if(q.cat==='Thermometer')return p=>(km(p,c.to)<km(p,s))===(c.label==='Hotter');
  if(q.cat==='Tentacle'){
    const[,name,range]=q.label.match(/^(.*) within (\d+)/), f=placeFilter(SINGULAR[name]);
    if(c.label==='Not within range')return p=>km(p,s)>+range;
    if(!f)return p=>km(p,s)<=+range;
    const list=(await osm(`nwr(around:${Math.round(+range*1000)},${s})${f};out center;`)).map(e=>[centre(e),(e.tags.name||'an unnamed one').split(':')[0]]);
    return p=>{if(km(p,s)>+range)return false;let best,d=Infinity;for(const[ll,n]of list){const x=km(p,ll);if(x<d){d=x;best=n}}return best===c.label};
  }
  if(q.cat==='Matching'){
    const f=placeFilter(q.label);
    if(f){
      const near=await nearest(s,f), F=centre(near.el);
      const rare=/airport|zoo|aquarium|amusement|consulate/i.test(q.label);
      let R=Math.max(rare?60:12,Math.ceil(near.d*3)), els;
      while(true){
        els=await osm(`nwr(around:${R*1000},${F})${f};out center;`);
        if(els.length>=8||R>=300)break;
        R=Math.min(300,R*3);
      }
      const others=els.filter(e=>e.type+e.id!==key(near)).map(centre);
      return p=>{const d=km(p,F);return(d<=R/2&&others.every(o=>km(p,o)>=d))===yes};
    }
    if(q.label==='Station name’s length'){const n=station(s).n.length;return p=>(fastStation(p).n.length===n)===yes}
    if(q.label==='Transit line'){const stops=(await trip(c.ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]).map(x=>[x.lat,x.lon]);return p=>stops.some(x=>km(p,x)<=2)===yes}
    const level={'1st':4,'2nd':5,'3rd':6,'4th':8}[q.label.slice(0,3)], land=q.label==='Landmass';
    if(!level&&!land)return null;
    // reuse exact same Overpass query as questions.js admin()/Landmass for an instant cache hit
    const found=await areas(s,land?'["place"~"^(island|islet)$"]':'["boundary"="administrative"]');
    const a=land?found.find(x=>x.tags.name!=='Great Britain')||found[0]:found.find(x=>x.tags.admin_level==level);
    if(!a)return null;
    const id=a.id>=3600000000?'R'+(a.id-3600000000):'W'+(a.id-2400000000);
    const res=await nomLookup(id);
    if(!res?.[0]?.geojson)return null;
    const g=res[0].geojson, rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
    return p=>inside(p,rings)===yes;
  }
  const line=LINES[q.label], f=line||placeFilter(q.label);
  if(!f)return null;
  const isLine=line&&q.label!=='Rail station', shape=isLine?'geom':'center', type=isLine?'way':'nwr';
  const ds=(await nearest(s,f,shape,type)).d;
  // rare things across Great Britain; dense local things in a tighter window around the seeker for speed
  const rare=/airport|zoo|aquarium|amusement|consulate|high-speed|international|1st/i.test(q.label);
  const w=Math.max(30,ds*3);
  const box=rare?[49.8,-8.7,61,1.9]:[s[0]-w/111,s[1]-w/65,s[0]+w/111,s[1]+w/65];
  const cell=Math.max(ds,1), dy=cell/111, dx=cell/55, grid=new Map();
  for(const e of await osm(`${type}${f}(${box});out ${shape};`)){
    const pts=e.geometry||[e.center||e];
    for(let i=0;i<Math.max(1,pts.length-1);i++){
      const seg=[pts[i],pts[i+1]||pts[i]], ys=seg.map(x=>x.lat/dy), xs=seg.map(x=>x.lon/dx);
      for(let y=Math.floor(Math.min(...ys));y<=Math.floor(Math.max(...ys));y++)for(let x=Math.floor(Math.min(...xs));x<=Math.floor(Math.max(...xs));x++){
        const k=y+','+x;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(seg);
      }
    }
  }
  const within=p=>{const y=Math.floor(p[0]/dy),x=Math.floor(p[1]/dx);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const seg of grid.get((y+a)+','+(x+b))||[])if(far(p,{geometry:seg})<=ds)return true;return false};
  return p=>p[0]<box[0]||p[0]>box[2]||p[1]<box[1]||p[1]>box[3]||within(p)===(c.label==='Closer');
}

const clueKey=c=>[c.id,c.from?.join(','),c.to?.join(','),c.r||'',c.ride||'',c.label].join('|');
const regions=new Map(), readyRegions=new Map();
let tests=[], shadeKey='', shadeLayer=null, shadePending=0, shadeFailed=0;
const shadeStatus=L.control({position:'bottomleft'});
let shadeEl=null;
shadeStatus.onAdd=()=>{
  shadeEl=L.DomUtil.create('div','shade-status');
  L.DomEvent.disableClickPropagation(shadeEl);
  shadeEl.hidden=true;
  return shadeEl;
};
shadeStatus.addTo(map);
function updateShadeStatus(){
  if(!shadeEl)return;
  if(shadePending>0){
    shadeEl.hidden=false;
    shadeEl.innerHTML=`<span>Loading map shading (${shadePending} remaining)…</span>`;
  }else if(shadeFailed>0){
    shadeEl.hidden=false;
    shadeEl.innerHTML=`<span>Map shading failed for ${shadeFailed} clue${shadeFailed>1?'s':''}.</span><button id="retryShade">Retry</button>`;
    const rb=$('retryShade');if(rb)rb.onclick=()=>{shadeKey='';shade()};
  }else{
    shadeEl.hidden=true;
  }
}
const Shade=L.GridLayer.extend({createTile(at){
  const t=document.createElement('canvas'), size=this.getTileSize();t.width=size.x;t.height=size.y;
  if(!tests.length)return t;
  const g=t.getContext('2d');g.fillStyle='rgba(70,15,30,.4)';
  const m=this._map, ox=at.x*size.x, oy=at.y*size.y, step=8;
  const lng0=m.unproject([ox+4,oy],at.z).lng, lng1=m.unproject([ox+size.x+4,oy],at.z).lng;
  const dLng=(lng1-lng0)/size.x;
  const lats=[];for(let j=0;j<size.y;j+=step)lats.push(m.unproject([ox,oy+j+4],at.z).lat);
  for(let j=0,rj=0;j<size.y;j+=step,rj++){
    const lat=lats[rj];
    for(let i=0;i<size.x;i+=step){
      const p=[lat,lng0+i*dLng];
      if(tests.some(f=>!f(p)))g.fillRect(i,j,step,step);
    }
  }
  return t;
}});
function applyShade(){
  tests=(G?.clues||[]).map(c=>readyRegions.get(clueKey(c))).filter(Boolean);
  if(!shadeLayer)shadeLayer=new Shade({zIndex:6}).addTo(map);else shadeLayer.redraw();
}
function shade(){
  const clues=G?.clues||[], now=G?(G.gid||G.hideStart)+':'+clues.length:'';
  if(now===shadeKey)return;
  shadeKey=now;
  shadeFailed=0;
  for(const c of clues){
    const k=clueKey(c);
    if(readyRegions.has(k))continue;
    if(!regions.has(k)){
      shadePending++;
      const p=region(c).then(fn=>{
        readyRegions.set(k,fn||null);
      }).catch(e=>{
        console.warn('Shading failed for '+c.id,e);
        regions.delete(k);
        shadeFailed++;
      }).finally(()=>{
        shadePending=Math.max(0,shadePending-1);
        applyShade();
        updateShadeStatus();
      });
      regions.set(k,p);
    }
  }
  applyShade();
  updateShadeStatus();
}
