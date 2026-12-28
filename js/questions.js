// The question rulebook. Answers come from OpenStreetMap (Overpass) and Open-Meteo.
// category: [format, answer time in minutes, cards the hider draws, cards kept]
const CATS={Matching:['Is your nearest … the same as mine? Yes or no.',5,3,1],
 Measuring:['Compared to me, are you closer to or further from …?',5,3,1],
 Radar:['Are you within … of me? Yes or no.',5,2,1],
 Thermometer:['After travelling …, am I hotter or colder?',5,2,1],
 Photo:['Send me a photo of …',20,1,1],
 Tentacle:['Within range of me, which … are you nearest to?',5,4,2]};

const osmCache=new Map();
function osm(query){
  if(osmCache.has(query))return osmCache.get(query);
  const p=(async()=>{
    for(let attempt=0;attempt<2;attempt++){
      const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:'[out:json][timeout:25];'+query})});
      if(r.ok)return(await r.json()).elements;
      if((r.status===429||r.status===504)&&attempt===0){await new Promise(ok=>setTimeout(ok,1500));continue}
      throw Error('map data error '+r.status);
    }
  })().catch(e=>{osmCache.delete(query);throw e});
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
const RARE_FILTER=/aerodrome|zoo|aquarium|theme_park|diplomatic|highspeed|admin_level"="[24]/;
async function nearest(ll,filter,shape='center',type='nwr'){
  let best;
  const radii=RARE_FILTER.test(filter)?[25,100,300,1000]:[2,10,50,250,1000];
  for(const r of radii){
    best=closest(ll,await osm(`${type}(around:${r*1000},${ll})${filter};out ${shape};`));
    if(best&&best.d<=r)return best;
  }
  if(!best)throw Error('nothing found within 1,000 km');
  return best;
}
const key=x=>x.el.type+x.el.id;
const same=find=>async({h,s})=>{const[a,b]=await Promise.all([find(h),find(s)]);return a===b?'Yes':'No'};
const closer=dist=>async({h,s})=>{const[a,b]=await Promise.all([dist(h),dist(s)]);return a<b?'Closer':'Further'};
const areas=(ll,filter)=>osm(`is_in(${ll});area._${filter};out tags;`);
const admin=level=>same(async ll=>(await areas(ll,'["boundary"="administrative"]')).find(a=>a.tags.admin_level==level)?.tags.name||'none');
const line=(filter,shape='geom')=>closer(async ll=>(await nearest(ll,filter,shape,'way')).d);
const border=level=>line(`["boundary"="administrative"]["admin_level"="${level}"]["maritime"!="yes"]`);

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
  same(async ll=>{const x=closest(ll,await osm(`way(around:300,${ll})["highway"];out geom;`));return x?x.el.tags.name||x.el.id:'none'}));
[['1st',4,'Country'],['2nd',5,'Region'],['3rd',6,'County or municipality'],['4th',8,'Borough or district']]
  .forEach(([n,level,note])=>add('Matching',n+' administrative division',note,admin(level)));
add('Matching','Landmass','One piece of land unbroken by water.',
  same(async ll=>(await areas(ll,'["place"~"^(island|islet)$"]')).map(a=>a.tags.name).find(n=>n!=='Great Britain')||'Great Britain'));

add('Measuring','High-speed train line','Dedicated or upgraded high-speed track.',line('["railway"="rail"]["highspeed"="yes"]'));
add('Measuring','Rail station','Heavy rail, light rail, metro or subway.',closer(async ll=>(await nearest(ll,'["railway"~"^(station|halt|tram_stop)$"]')).d));
add('Measuring','International border','Enclaves count.',border(2));
add('Measuring','1st administrative border','Country borders.',border(4));
add('Measuring','2nd administrative border','Region borders.',border(5));
add('Measuring','Sea level','Compares altitude.',async({h,s})=>{const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);return Math.abs(j.elevation[0])<Math.abs(j.elevation[1])?'Closer':'Further'});
add('Measuring','Body of water','Any named water except pools.',closer(async ll=>(await nearest(ll,'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]','geom','way')).d));
add('Measuring','Coastline','Land meeting the sea or a wide tidal waterway.',line('["natural"="coastline"]'));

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
    return x?(x.el.tags.name||'an unnamed one').split(':')[0]:'None in range';
  });
const RULE=Object.fromEntries(Q.map(q=>[q.id,q]));
