const marks=L.layerGroup().addTo(map);
const dot=(color,label)=>L.circleMarker([0,0],{radius:9,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindTooltip(label);
const dots={H:dot('#c8102e','Hider'),S:dot('#007a78','Seeker')};
let G=null, board=null, sel=null, drawn=0;
const route=L.layerGroup().addTo(map);
const active=()=>G.phase==='hide'||G.moveUntil?'H':'S';
const hiding=()=>G.phase==='hide'||G.moveUntil>0;
const save=()=>{
  if(ROLE!=='H')return;
  try{if(G)localStorage.setItem(SAVE_KEY,JSON.stringify(G));else localStorage.removeItem(SAVE_KEY)}catch{}
  netPush();
};
const log=(t,priv)=>{
  if(ROLE!=='H'||!G)return;
  const line=`${uk(Date.now())} ${t}`;
  G.log.unshift(priv?{t:line,p:1}:line);
  save();
};
const json=async url=>{const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function start(){
  if(ROLE!=='H')return;
  const p=()=>({pos:S.KGX.ll,trip:null,res:[]}), now=Date.now();
  G={gid:now,phase:'hide',hideStart:now,paused:0,pausing:0,pauseReq:null,pausedTotal:0,p:{H:p(),S:p()},pending:null,count:{},penalty:0,hand:[],deck:newDeck(),discard:[],max:6,curses:[],banned:[],vetoed:[],traps:[],trapMins:0,curseMins:0,jam:0,draw:null,therm:null,photos:[],clues:[],log:[],asked:0,trains:0,bonus:0,curse:0,over:0};
  board=sel=peek=boardAt=null;marks.clearLayers();drawn=0;
  log('Hiding period started at London King’s Cross.');
  render();netPush(true);syncLobby();
}
function beginSeek(early){
  if(ROLE!=='H')return;
  const ll=G.p.H.pos, st=station(ll);
  G.seekStart=early?Date.now():Math.max(G.hideStart+HIDE,G.p.H.arrived||0);
  G.phase='seek';G.p.H.res=[];newZone(st);G.hide={ll,name:st.n+' station',hub:near(ll),k:st.k};
  sel=board=null;map.closePopup();log('Hiding is over. The seeker’s clock is running.');syncLobby();render();
}

const RAIL='HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_RAIL,SUBURBAN'; // the API's "RAIL" also includes the Underground
const TABS={rail:['Trains',RAIL,500,120],tube:['Tube & tram','SUBWAY,TRAM',500,30],bus:['Buses','BUS',300,30]};
let tab='rail', peek=null, boardAt=null, hovering=null, jamPromptedRid=null;
const MAX_RES=5;
const hover=L.layerGroup().addTo(map), shapes=new Map();
const STP=STATIONS.find(x=>x.c==='STP');
const abroad=x=>km([x.lat,x.lon],station([x.lat,x.lon]).ll)>20; // no British station within 20 km
// feeds disagree on where St Pancras is, so London's international trains are placed there by their route
const home=t=>{const ll=[t.place.lat,t.place.lon];return t.nextStops.some(abroad)&&km(ll,STP.ll)<1?'STP':station(ll).c};
async function departuresAt(ll,kind,at){
  const[,mode,radius,n]=TABS[kind], own=kind==='rail'&&station(ll).c;
  const fromMs=at&&at>Date.now()?at:Date.now();
  const timeQ=at&&at>Date.now()?`&time=${encodeURIComponent(new Date(fromMs).toISOString())}`:'';
  const query=`mode=${mode}&fetchStops=true&withAlerts=false${timeQ}`;
  // a neighbouring station (St Pancras beside King's Cross) falls inside the radius, so keep only this one's platforms
  const keep=j=>j.stopTimes.filter(t=>!t.cancelled&&!t.tripCancelled&&Date.parse(t.place.departure)>=fromMs&&t.nextStops?.length&&(!own||home(t)===own));
  let list=keep(await json(`${API}/stoptimes?center=${ll[0]},${ll[1]}&radius=${radius}&exactRadius=true&n=${n}&${query}`));
  if(own&&list.length<15){
    // a busy neighbour can use up every result above, so also ask this station's own stops
    try{
      const d=.006, found=await json(`${API}/map/stops?min=${ll[0]-d},${ll[1]+d*1.6}&max=${ll[0]+d},${ll[1]-d*1.6}&modes=${mode}`);
      const mine=[...new Map(found.filter(x=>x.stopId&&station([x.lat,x.lon]).c===own).map(x=>[x.name,x])).values()].slice(0,4);
      for(const x of mine)list.push(...keep(await json(`${API}/stoptimes?stopId=${encodeURIComponent(x.stopId)}&n=30&${query}`)));
    }catch(e){console.warn('Stop lookup failed for '+own,e)}
    list=[...new Map(list.map(t=>[t.tripId,t])).values()].sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }
  return list.slice(0,15);
}
async function load(ll,kind,at){
  const slot=at&&at>Date.now()?Math.floor(at/60000):'now';
  const key=`${kind}|${ll}|${slot}`, b=board={key,at:Date.now(),list:board?.key===key?board.list:null};
  try{b.list=await departuresAt(ll,kind,at);b.error=''}catch(e){b.error=`Couldn’t load departures (${e.message}). Retrying within a minute.`}
  if(b===board)render();
}
function choose(t,kind){
  const dep=Date.parse(t.place.departure);
  sel={t,dep,kind,stops:t.nextStops.filter(x=>!x.cancelled&&Date.parse(x.arrival)>dep&&x.name!==t.place.name)};
}
const pick=i=>{choose(board.list[i],tab);render()};
const atStart=ll=>km(station(ll).ll,S.KGX.ll)<=2; // the zone must not include the start
const WALK=4.5, FOUND_KM=.25;
const canAct=who=>!G?.paused&&!G?.pausing&&(hiding()?who==='H':who==='S'||!G.locked);
const newZone=st=>{G.zone={ll:st.ll,c:st.c};G.zoneR=2;G.locked=false};
function lockHider(why){
  if(ROLE!=='H')return;
  const p=G.p.H;p.pos=where(p);p.trip=null;p.res=[];G.hide.ll=p.pos;G.locked=true;log(why);
}
// earlier stops where this traveller may leave the ride
function stopsAhead(who,tr){
  const held=who==='S'&&curses().find(c=>c.name==='Express Route'&&c.until);
  return(tr.anchors||[]).slice(1,-1).filter(a=>a.t>nowMs()&&(!held||a.t>=held.until)
    &&(!hiding()||km(a.ll,station(a.ll).ll)<=2)
    &&(hiding()||who!=='H'||km(a.ll,G.zone.ll)<=G.zoneR));
}
function getOffFor(who,t){
  const tr=G.p[who]?.trip, a=tr&&stopsAhead(who,tr).find(x=>x.t===t);if(!a)return;
  tr.anchors=tr.anchors.slice(0,tr.anchors.indexOf(a)+1);
  tr.path=[...tr.path.filter(x=>x.t<a.t),{ll:a.ll,t:a.t}];tr.label=a.name;
  log(`${who==='S'?'Seeker':'Hider'} getting off early at ${a.name}.`,who==='H');
}
function getOff(t){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){netAct('getOff',{t});return}
  getOffFor('H',t);render();
}
function cancelRideFor(who){
  const p=G.p[who], tr=p?.trip;if(!tr?.dep||Date.now()>=tr.dep)return;
  // the ride is dropped, but a walk already under way carries on
  if(Date.now()<tr.reach)p.trip={walk:true,path:tr.lead,label:'the station or stop'};else{p.pos=tr.lead.at(-1).ll;p.trip=null}
  if(who==='S'&&tr.kind!=='bus')G.trains=Math.max(0,G.trains-1);
  log(`${who==='S'?'Seeker':'Hider'} cancelled before departure.`,who==='H');
}
function cancelRide(){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){netAct('cancelRide',{});return}
  cancelRideFor('H');render();
}
// hiding time does not end while the hider is still at the start
const deadline=()=>G.moveUntil?G.moveUntil:nowMs()<G.hideStart+HIDE||(ROLE==='H'&&!atStart(G.p.H.pos))?G.hideStart+HIDE:Infinity;
const tooFar=x=>sel.kind==='bus'&&miles([sel.t.place.lat,sel.t.place.lon],[x.lat,x.lon])>BUS_LIMIT;
const number=t=>[...new Set([t.displayName||t.routeShortName,t.tripShortName].filter(Boolean))].join(' · ');

function highlight(t){
  const id=t?.tripId||null, key=id&&id+'/'+t.nextStops.length;if(key===hovering)return;
  hovering=key;hover.clearLayers();if(!t)return;
  const anchors=[t.place,...t.nextStops].map((x,i)=>({ll:[x.lat,x.lon],t:i}));
  const line=L.polyline(anchors.map(a=>a.ll),{color:'#7b2cbf',weight:5,interactive:false}).addTo(hover);
  L.circleMarker(anchors.at(-1).ll,{radius:7,color:'#7b2cbf',weight:3,interactive:false}).addTo(hover);
  setTimeout(async()=>{
    if(hovering!==key)return;
    try{
      if(!shapes.has(id))shapes.set(id,(await trip(id)).flatMap(l=>decode(l.legGeometry)));
      line.setLatLngs(timed(shapes.get(id),anchors).map(x=>x.ll));
    }catch{}
  },250);
}

function stationMenu(x){
  if(!G||G.paused||G.pausing)return;
  const box=document.createElement('div'), title=box.appendChild(document.createElement('b'));
  box.className='pop';title.textContent=x.n;
  const list=box.appendChild(document.createElement('div'));list.className='pop-list';
  const add=(text,fn)=>{const b=list.appendChild(document.createElement('button'));b.textContent=text;b.onclick=fn};
  add('Departure board',()=>{peek=x;tab='rail';sel=null;boardAt=etaForStation(G.p[ROLE],x);map.closePopup();document.body.classList.remove('closed');render()});
  const p=G.p[ROLE];
  if(!G.over&&p&&canAct(ROLE)&&(!p.trip||p.trip.walk))add('Travel here',()=>offer(x.ll,x));
  L.popup({minWidth:220,maxWidth:320,autoPanPaddingTopLeft:[16,60],autoPanPaddingBottomRight:[16,16]}).setLatLng(x.ll).setContent(box).openOn(map);
}

function decode({points,precision}){
  let i=0,lat=0,lon=0;const out=[],f=10**precision;
  const next=()=>{let r=0,s=0,b;do{b=points.charCodeAt(i++)-63;r+=(b&31)*2**s;s+=5}while(b>=32);return r%2?-(r+1)/2:r/2};
  while(i<points.length){lat+=next();lon+=next();out.push([lat/f,lon/f])}
  return out;
}
// spread the times between anchors along the track or path, in proportion to distance
function timed(geom,anchors){
  const nearest=(ll,from)=>{let best=from,d=Infinity;for(let i=from;i<geom.length;i++){const x=miles(ll,geom[i]);if(x<d){d=x;best=i}}return best};
  const out=[anchors[0]];let at=nearest(anchors[0].ll,0);
  for(let k=1;k<anchors.length;k++){
    const a=anchors[k-1], b=anchors[k], to=nearest(b.ll,at), line=[a.ll,...geom.slice(at,to+1),b.ll];
    const run=[0];for(let i=1;i<line.length;i++)run[i]=run[i-1]+miles(line[i-1],line[i]);
    const total=run.at(-1)||1;
    for(let i=1;i<line.length;i++)out.push({ll:line[i],t:a.t+(b.t-a.t)*run[i]/total});
    at=to;
  }
  return out;
}
const trip=async id=>(await json(`${API}/trip?tripId=${encodeURIComponent(id)}`)).legs;
const anchor=(s,t)=>({ll:[s.lat,s.lon],t:Date.parse(t),name:s.name});
async function ride(i){
  const who=ROLE, p=G.p[who], game=G, {t,dep,stops,kind}=sel;
  if(!p||p.trip||dep<Date.now())return;
  if(who==='S'){
    if(blocked('board')){window.alert((G.jam||0)>Date.now()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.');return}
    const label=(kind==='bus'?'bus ':'train ')+(number(t)||t.headsign||'');
    if(!(await checkJammedDoor(label))){sel=null;return}
    if(!G||(G.gid||G.hideStart)!==(game.gid||game.hideStart)||G.paused||G.pausing||G.p.S.trip)return;
    if(dep<Date.now()){window.alert('That service has already departed.');sel=null;return render()}
  }
  sel=null;
  const curPos=G.p[who].pos;
  const anchors=[anchor(t.place,t.place.departure),...stops.slice(0,i+1).map(s=>anchor(s,s.arrival))];
  const start={ll:curPos,t:Date.now()}, at=anchors[0].ll, walk=km(curPos,at)/WALK*3600000, reach=start.t+(km(curPos,at)>.05?walk:0);
  if(reach>dep){window.alert('You can’t walk to that platform before it leaves.');return render()}
  const lead=[start,{ll:reach>start.t?at:curPos,t:reach}];
  const tr={id:t.tripId,kind,anchors,geom:[],label:stops[i].name,checked:Date.now(),lead,dep,reach};
  tr.path=[...lead,...anchors];
  const msg=`${who==='S'?'Seeker boarding':'Boarding'} the ${uk(dep)} to ${t.headsign}, getting off at ${tr.label}.`;
  if(who==='S'){
    if(!netAct('setTrip',{trip:tr,trainDelta:kind!=='bus'?1:0,logText:msg}))return;
    G.p.S.trip=tr;render();
  }else{
    p.trip=tr;log(msg,true);render();
  }
  try{
    const geom=(await trip(t.tripId)).flatMap(l=>decode(l.legGeometry));
    if(G&&(G.gid||G.hideStart)===(game.gid||game.hideStart)&&G.p[who]?.trip?.id===tr.id){
      const cur=G.p[who].trip;
      const path=[...cur.lead,...timed(geom,cur.anchors)];
      if(who==='S'){cur.geom=geom;cur.path=path;netAct('tripGeom',{id:tr.id,geom,path});render()}
      else{cur.geom=geom;cur.path=path;save();render()}
    }
  }catch{}
}
async function refresh(tr){
  if(tr.shifted)return;
  tr.checked=Date.now();
  try{
    const legs=await trip(tr.id);
    if(!tr.geom?.length)tr.geom=legs.flatMap(l=>decode(l.legGeometry));
    const now=legs.flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
    tr.anchors.forEach((a,i)=>{const s=now.find(c=>c.name===a.name), t=s&&Date.parse(i?s.arrival:s.departure);if(t)a.t=t});
    if(tr.anchors[0]?.t)tr.dep=tr.anchors[0].t;
    tr.path=tr.geom?.length?[...tr.lead,...timed(tr.geom,tr.anchors)]:[...tr.lead,...tr.anchors];
    save();
  }catch{}
}

// Early train booking & auto-boarding helpers
function etaForStation(p,st){
  if(!p||!st)return null;
  const list=p.res||[];
  for(let i=list.length-1;i>=0;i--){
    const end=list[i].anchors?.at(-1);
    if(end&&km(end.ll,st.ll)<=1.5&&end.t>Date.now())return end.t;
  }
  if(p.trip){
    const end=p.trip.path.at(-1);
    if(end&&km(end.ll,st.ll)<=1.5&&end.t>Date.now())return end.t;
  }
  return null;
}
function nearResStation(pos,r){
  const d=km(pos,r.fromLL);
  return d<=.5||(station(pos).c===r.fromCode&&d<=1);
}
async function reserve(i){
  const who=ROLE, p=G.p[who], game=G, {t,dep,stops,kind}=sel;
  if(!p||!canAct(who)||dep<=Date.now())return;
  const list=p.res||(p.res=[]);
  if(list.length>=MAX_RES){window.alert(`You can have up to ${MAX_RES} booked trains at a time.`);return}
  if(p.trip?.id===t.tripId||list.some(r=>r.id===t.tripId)){window.alert('You already booked this service.');return}
  const anchors=[anchor(t.place,t.place.departure),...stops.slice(0,i+1).map(s=>anchor(s,s.arrival))];
  const arr=anchors.at(-1).t, destLL=anchors.at(-1).ll;
  if(hiding()&&arr>deadline()){window.alert('That service arrives after the hiding deadline.');return}
  if(G.phase==='seek'&&!G.moveUntil&&who==='H'&&(km(anchors[0].ll,G.zone.ll)>G.zoneR||km(destLL,G.zone.ll)>G.zoneR)){
    window.alert('That service goes outside your hiding zone.');return;
  }
  const fromSt=station(anchors[0].ll);
  const r={
    rid:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
    id:t.tripId,kind,fromName:fromSt.n,fromCode:fromSt.c,fromLL:anchors[0].ll,
    headsign:t.headsign||'',num:number(t),dep,arr,label:stops[i].name,anchors,geom:[]
  };
  sel=null;
  const msg=`${who==='S'?'Seeker booked':'Booked'} ${uk(dep)} from ${r.fromName} to ${r.label} (arr ${hm(arr)}).`;
  if(who==='S'){
    if(!netAct('addRes',{res:r,logText:msg}))return;
    list.push(r);list.sort((a,b)=>a.dep-b.dep);
  }else{
    list.push(r);list.sort((a,b)=>a.dep-b.dep);
    log(msg,true);
  }
  // Open onward planning cleanly or stay on board; show updated bookings right away
  render();
  try{
    const geom=(await trip(t.tripId)).flatMap(l=>decode(l.legGeometry));
    if(G&&(G.gid||G.hideStart)===(game.gid||game.hideStart)){
      const cur=(G.p[who]?.res||[]).find(x=>x.rid===r.rid);
      if(cur){
        cur.geom=geom;
        if(who==='S')netAct('resGeom',{rid:r.rid,geom});
        else save();
        render();
      }
    }
  }catch{}
}
function cancelResFor(who,rid){
  const p=G.p[who], list=p?.res;if(!list)return;
  const idx=list.findIndex(r=>r.rid===rid);if(idx<0)return;
  const [r]=list.splice(idx,1);
  log(`${who==='S'?'Seeker cancelled':'Cancelled'} booked ${uk(r.dep)} from ${r.fromName} to ${r.label}.`,who==='H');
}
function cancelRes(rid){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){
    const list=G.p.S?.res;if(list){const idx=list.findIndex(r=>r.rid===rid);if(idx>=0)list.splice(idx,1)}
    netAct('delRes',{rid});render();return;
  }
  cancelResFor('H',rid);render();
}
function boardReservation(who,rid,now=Date.now()){
  const p=G.p[who], list=p?.res;if(!p||p.trip||!list?.length)return false;
  const idx=list.findIndex(r=>r.rid===rid);if(idx<0)return false;
  const r=list[idx];
  if(now>=r.dep||!nearResStation(p.pos,r))return false;
  const dist=km(p.pos,r.fromLL), walk=dist>.05?dist/WALK*3600000:0, reach=now+walk;
  if(reach>r.dep)return false;
  list.splice(idx,1);
  const start={ll:p.pos,t:now};
  const lead=[start,{ll:reach>now?r.fromLL:p.pos,t:reach}];
  const tr={id:r.id,kind:r.kind,anchors:r.anchors,geom:r.geom||[],label:r.label,checked:0,lead,dep:r.dep,reach};
  tr.path=tr.geom.length?[...lead,...timed(tr.geom,tr.anchors)]:[...lead,...r.anchors];
  p.trip=tr;
  if(who==='S'&&r.kind!=='bus')G.trains++;
  log(`${who==='S'?'Seeker auto-boarded':'Auto-boarded'} reserved ${uk(r.dep)} from ${r.fromName} to ${r.label}.`,who==='H');
  refresh(tr);
  return true;
}
function tryAutoBoard(who,now){
  const p=G.p[who], list=p?.res;
  if(!p||!list?.length)return false;
  let changed=false;
  for(let i=list.length-1;i>=0;i--){
    const r=list[i];
    if(now>=r.dep){
      list.splice(i,1);
      log(`${who==='S'?'Seeker missed':'Missed'} reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (already departed).`,who==='H');
      changed=true;continue;
    }
    if(who==='H'&&hiding()&&r.arr>deadline()){
      list.splice(i,1);log(`Dropped reserved ${uk(r.dep)} to ${r.label} (arrives after hiding deadline).`,true);
      changed=true;continue;
    }
    if(who==='H'&&G.phase==='seek'&&!G.moveUntil&&(G.locked||km(r.anchors.at(-1).ll,G.zone.ll)>G.zoneR)){
      list.splice(i,1);log(`Dropped reserved ${uk(r.dep)} to ${r.label} (outside zone / endgame).`,true);
      changed=true;continue;
    }
  }
  if(p.trip||!canAct(who)||!list.length)return changed;
  for(let i=0;i<list.length;i++){
    const r=list[i];
    if(!nearResStation(p.pos,r))continue;
    const dist=km(p.pos,r.fromLL), walk=dist>.05?dist/WALK*3600000:0;
    if(now+walk>r.dep){
      list.splice(i,1);i--;
      log(`${who==='S'?'Seeker missed':'Missed'} reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (not enough time to reach platform).`,who==='H');
      changed=true;continue;
    }
    if(who==='S'){
      if(blocked('board'))return changed;
      if(curses().some(c=>c.name==='Jammed Door'))return changed; // Seeker must roll 2 dice first
    }
    if(boardReservation(who,r.rid,now))return true;
  }
  return changed;
}
async function rollAndBoardRes(rid){
  if(ROLE!=='S'||!G||G.over||G.paused||G.pausing)return;
  const p=G.p.S, r=(p?.res||[]).find(x=>x.rid===rid);
  if(!r||p.trip||!canAct('S'))return;
  if(Date.now()>=r.dep){window.alert('That reserved service has already departed.');return}
  if(blocked('board')){window.alert((G.jam||0)>Date.now()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.');return}
  const label=(r.kind==='bus'?'bus ':'train ')+(r.num||r.headsign||r.label);
  if(!(await checkJammedDoor(label)))return;
  if(!G||G.over||G.p.S.trip)return;
  netAct('boardRes',{rid});
}

// Walking and short bus rides only, routed by Transitous along real roads and paths
function trimPath(pts,maxKm){
  if(pts.length<2||maxKm<=0)return[pts[0]];
  const out=[pts[0]];let rem=maxKm;
  for(let i=1;i<pts.length;i++){
    const d=km(pts[i-1],pts[i]);
    if(d<=rem){out.push(pts[i]);rem-=d}
    else{const f=d?rem/d:0;out.push([pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f]);break}
  }
  return out;
}
const BUS_LIMIT=10/1.609344; // miles
const hm=ms=>{const o={timeZone:'Europe/London'}, d=new Date(ms);return d.toLocaleDateString('en-GB',o)===new Date().toLocaleDateString('en-GB',o)?d.toLocaleTimeString('en-GB',{...o,hour:'2-digit',minute:'2-digit'}):uk(ms)};
async function offer(to,dest){
  const who=ROLE, p=G.p[who], box=document.createElement('div');
  if(!p)return;
  box.className='pop pop-wide';
  const pop=L.popup({minWidth:300,maxWidth:380,autoPanPaddingTopLeft:[16,60],autoPanPaddingBottomRight:[16,16]}).setLatLng(to).setContent(box).openOn(map);
  if(hiding()&&km(to,station(to).ll)>2){box.textContent='Hiders must stay within 2 km of a station.';pop.update();return}
  if(G.phase==='seek'&&!G.moveUntil&&who==='H'&&km(to,G.zone.ll)>G.zoneR){box.textContent='That is outside your hiding zone.';pop.update();return}
  box.innerHTML=(dest?`<b>${esc(dest.n)}</b>`:'')+'<span class="mut">Finding routes…</span>';pop.update();
  const from=where(p);
  try{
    const j=await json(`${API}/plan?fromPlace=${from}&toPlace=${to}&transitModes=BUS&directModes=WALK&maxDirectTime=43200&pedestrianSpeed=1.25`).catch(()=>({}));
    const noBoard=who==='S'&&blocked('board');
    const ok=noBoard?[]:[...(j.direct||[]),...(j.itineraries||[])].filter(it=>
      !p.trip&&it.legs.some(l=>l.mode==='BUS')&&it.legs.every(l=>l.mode==='WALK'||l.mode==='BUS')&&
      it.legs.reduce((n,l)=>n+(l.mode==='BUS'?miles([l.from.lat,l.from.lon],[l.to.lat,l.to.lon]):0),0)<=BUS_LIMIT&&
      (!hiding()||Date.parse(it.endTime)<=deadline())).slice(0,3);
    let trains=[];
    const here=station(p.pos);
    if(dest&&!p.trip&&km(p.pos,here.ll)<=.5&&!noBoard)
      trains=(await departuresAt(here.ll,'rail').catch(()=>[])).map(t=>({t,stop:t.nextStops.find(x=>!abroad(x)&&station([x.lat,x.lon]).c===dest.c)}))
        .filter(x=>x.stop&&(!hiding()||Date.parse(x.stop.arrival)<=deadline())).slice(0,3);
    box.textContent='';
    if(dest){const title=box.appendChild(document.createElement('b'));title.textContent=dest.n}
    const list=box.appendChild(document.createElement('div'));list.className='pop-list';
    const addRow=(left,right,fn,disabled)=>{
      const b=list.appendChild(document.createElement('button'));
      b.innerHTML=`<span>${esc(left)}</span><span class="mono">${esc(right)}</span>`;
      b.disabled=!!disabled;b.onclick=fn;
    };
    // walking is always possible, at 4.5 km/h along paths where a route is found
    const route=(j.direct||[]).find(it=>it.legs.every(l=>l.mode==='WALK'));
    const way=route?[from,...route.legs.flatMap(l=>decode(l.legGeometry)),to]:[from,to];
    const length=way.reduce((n,x,i)=>i?n+km(way[i-1],x):0,0), eta=Date.now()+length/WALK*3600000;
    addRow(`Walk ${length.toFixed(1)} km${route?'':' (direct)'}`,`arr ${hm(eta)}`,async()=>{
      if(!G||!canAct(who)||(G.p[who].trip&&!G.p[who].trip.walk))return;
      let line=[where(G.p[who]),...way.slice(1)], note=who==='S'?'Seeker set off on foot.':'Set off on foot.';
      if(who==='S'&&curses().some(c=>c.name==='Gambler’s Feet')){
        const roll=await rollDice(1,'Curse of the Gambler’s Feet','Roll 1 die before walking (caps this walk to 50 m × roll).',
          total=>[`Rolled ${total} — walk up to ${total*50} m.`,'ok'],{cancel:true});
        if(!roll||!G||!canAct(who)||(G.p[who].trip&&!G.p[who].trip.walk))return;
        line=trimPath([where(G.p[who]),...way.slice(1)],roll.total*.05);
        note=`Gambler’s Feet: rolled ${roll.total}, walking up to ${roll.total*50} m.`;
      }
      let t=Date.now();
      const tr={walk:true,label:'your walking destination',path:line.map((x,i)=>({ll:x,t:i?t+=km(line[i-1],x)/WALK*3600000:t}))};
      sel=null;map.closePopup();
      if(who==='S'){if(!netAct('setTrip',{trip:tr,trainDelta:0,logText:note}))return;G.p.S.trip=tr;render()}
      else{G.p.H.trip=tr;log(note,true);render()}
    },hiding()&&eta>deadline());
    if(noBoard){
      const m=list.appendChild(document.createElement('span'));m.className='mut';
      m.textContent=(G.jam||0)>Date.now()?`Transit blocked (Jammed Door) until ${hm(G.jam)}.`:'Transit blocked until curse is cleared.';
    }
    for(const{t,stop}of trains){
      const num=number(t);
      addRow(num?'Train '+num:'Train',`${hm(Date.parse(t.place.departure))}–${hm(Date.parse(stop.arrival))}`,()=>{
        if(!G||G.p[who].trip||!canAct(who))return;choose(t,'rail');const i=sel.stops.findIndex(x=>x.name===stop.name);map.closePopup();if(i>=0)ride(i);
      });
    }
    for(const it of ok){
      const buses=it.legs.filter(l=>l.mode==='BUS').map(l=>l.routeShortName).filter(Boolean).join(' → ');
      addRow(buses?'Bus '+buses:'Bus',`${hm(Date.parse(it.startTime))}–${hm(Date.parse(it.endTime))}`,async()=>{
        if(!G||G.p[who].trip||!canAct(who)||Date.parse(it.endTime)<Date.now())return;
        if(who==='S'&&!(await checkJammedDoor(buses?'Bus '+buses:'bus'))){map.closePopup();return}
        if(!G||G.p[who].trip||!canAct(who)||Date.parse(it.endTime)<Date.now())return;
        const curPos=G.p[who].pos;
        const path=[{ll:curPos,t:Date.now()},...it.legs.flatMap(l=>timed(decode(l.legGeometry),[anchor(l.from,l.startTime),anchor(l.to,l.endTime)]))];
        const n=it.legs.findIndex(l=>l.mode==='BUS'), bus=it.legs[n], reach=n?Date.parse(it.legs[n-1].endTime):Date.now();
        const lead=[{ll:curPos,t:Date.now()},...path.filter(x=>x.t<reach).slice(1),{ll:[bus.from.lat,bus.from.lon],t:reach}];
        const anchors=[anchor(bus.from,bus.startTime),...it.legs.filter(l=>l.mode==='BUS').flatMap(l=>[...(l.intermediateStops||[]),l.to]).map(x=>anchor(x,x.arrival))];
        const tr={path,lead,reach,anchors,dep:Date.parse(bus.startTime),kind:'bus',label:'your bus destination'};
        const msg=`${who==='S'?'Seeker set off':'Set off'} ${buses?'by bus ('+buses+')':'on foot'}.`;
        sel=null;map.closePopup();
        if(who==='S'){if(!netAct('setTrip',{trip:tr,trainDelta:0,logText:msg}))return;G.p.S.trip=tr;render()}
        else{G.p.H.trip=tr;log(msg,true);render()}
      });
    }
    if(pop.isOpen())pop.update();
  }catch(e){box.textContent=`Couldn’t plan a route (${e.message}).`;if(pop.isOpen())pop.update()}
}
map.on('click',e=>{
  if(!G||G.over||!canAct(ROLE)||!G.p[ROLE]||(G.p[ROLE].trip&&!G.p[ROLE].trip.walk))return;
  offer([+e.latlng.lat.toFixed(5),+e.latlng.lng.toFixed(5)]);
});

const preview=L.layerGroup().addTo(map), live=L.layerGroup().addTo(map), working=new WeakSet();
let qtab='Radar';
// dividing line halfway between two pins, at right angles to the direction of travel
function divider(a,b,layer,ruleOut){
  const k=Math.cos(a[0]*Math.PI/180), dx=(b[1]-a[1])*k, dy=b[0]-a[0], len=Math.hypot(dx,dy);
  if(!len)return;
  const ux=dx/len, uy=dy/len, mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const at=(along,across)=>[mid[0]+uy*along+ux*across,mid[1]+(ux*along-uy*across)/k];
  if(ruleOut)L.polygon([at(0,9),at(0,-9),at(9*ruleOut,-9),at(9*ruleOut,9)],{stroke:false,fillColor:'#c8102e',fillOpacity:.13,interactive:false}).addTo(layer);
  L.polyline([at(0,9),at(0,-9)],{color:'#c8102e',weight:2,dashArray:'8 6',interactive:false}).addTo(layer);
}
const ring=(c,mi,layer,color='#7b2cbf',fill=0)=>L.circle(c,{radius:mi*1000,color,weight:2,fillOpacity:fill,interactive:false}).addTo(layer);
// where the seeker is heading (or last headed), as a point the given distance away
function ahead(p,mi){
  const here=where(p), P=p.trip?.path;
  let to=P&&(P.find((x,i)=>x.t>Date.now()&&miles(here,x.ll)>.05)||P.at(-1)).ll, from=here;
  if(!to){if(!p.from)return;from=p.from;to=here}
  const d=km(from,to);if(d<.01)return;
  return[here[0]+(to[0]-from[0])*mi/d,here[1]+(to[1]-from[1])*mi/d];
}
function showPreview(id){
  preview.clearLayers();const q=id&&RULE[id];if(!q||!G||ROLE!=='S')return;
  const here=where(G.p.S);
  if(q.r)ring(here,q.r,preview);
  if(q.m){ring(here,q.m,preview);const end=ahead(G.p.S,q.m);if(end)divider(here,end,preview)}
}
const second=ms=>new Date(ms).toLocaleTimeString('en-GB',{timeZone:'Europe/London'});
function showLive(){
  live.clearLayers();if(!G)return;
  if(G.pending?.r)ring(G.pending.from,G.pending.r,live);
  // once asked, the line stays where it was at that second, while the journey carries on
  const q=G.pending, t=G.therm;
  const start=q?.to?q.from:t?.start, end=q?.to?q.to:t&&ROLE==='S'?where(G.p.S):null;
  if(!end)return;
  L.circleMarker(start,{radius:6,color:'#7b2cbf'}).bindTooltip('Thermometer start').addTo(live);
  L.circleMarker(end,{radius:6,color:'#c8102e'}).bindTooltip(q?.to?'Asked at '+second(q.at):'Now').addTo(live);
  L.polyline([start,end],{color:'#7b2cbf',weight:2,interactive:false}).addTo(live);
  divider(start,end,live);
  if(q?.to)return;
  const m=RULE[t.id].m, gone=km(start,end);ring(start,m,live);
  if($('gone')){$('gone').textContent=gone.toFixed(2);$('tsend').disabled=gone<m||!!G.pending||blocked('ask')||!!G.hiderWaiting}
}
function send(id,extra){
  if(G.paused||G.pausing||G.count[id]||G.banned.includes(id)||G.vetoed?.includes(id))return;
  const c=RULE[id];
  if(ROLE==='S'){
    preview.clearLayers();map.closePopup();
    netAct('ask',{id,extra:{from:where(G.p.S),ride:G.p.S.trip?.id,...extra}});
    return;
  }
  if(id===G.gilded){
    G.gilded=null;G.free=false;(G.vetoed||=[]).push(id);G.hand.push(...take(3));G.asked++;
    log(`Gilded Inquiry: “${c.label}” is vetoed. The hider draws 3 cards.`);return render();
  }
  G.pending={id,from:where(G.p.S),at:Date.now(),ride:G.p.S.trip?.id,...extra};G.asked++;
  G.count[id]=(G.count[id]||0)+1;preview.clearLayers();map.closePopup();
  log(`Seeker asks (${c.cat}): ${c.label}${G.pending.to?', line fixed at '+second(G.pending.at):''}`);render();
}
function ask(id){
  if(G.paused||G.pausing||G.count[id]||G.banned.includes(id)||G.vetoed?.includes(id))return;
  const q=RULE[id];
  if(q.cat==='Thermometer'){
    const startPos=where(G.p.S);
    if(ROLE==='S'){netAct('thermStart',{id,start:startPos});G.therm={id,start:startPos,auto:false};return render()}
    G.therm={id,start:startPos,auto:false};log(`Thermometer started: ${q.label}`);return render();
  }
  if(q.cat!=='Radar')return send(id);
  const r=q.r||+window.prompt('Radar distance in km?');
  if(r>0)send(id,{r});
}
const thermSend=()=>{
  const t=G.therm, to=where(G.p.S);
  if(!t||G.paused||G.pausing||G.pending||blocked('ask')||G.hiderWaiting||km(t.start,to)<RULE[t.id].m)return;
  G.therm=null;
  if(ROLE==='S'){preview.clearLayers();netAct('ask',{id:t.id,fromTherm:true,extra:{from:t.start,to}});render();return}
  send(t.id,{from:t.start,to});
};
async function work(q){
  if(ROLE!=='H'||working.has(q))return;working.add(q);
  const h=G.hide.ll, c=RULE[q.id];
  try{
    q.label=c.cat==='Radar'?(km(h,q.from)<=q.r?'Yes':'No')
      :c.cat==='Thermometer'?(miles(h,q.to)<miles(h,q.from)?'Hotter':'Colder')
      :await c.ans({h,s:q.from,ride:q.ride});
    q.error='';
  }catch(e){q.error=e.message}
  working.delete(q);if(G?.pending===q){save();render()}
}
function answer(label){
  if(ROLE!=='H'||G?.paused)return;
  const q=G.pending, c=RULE[q.id], [,mins,draws,keeps]=CATS[c.cat], times=G.count[q.id];
  label=label||q.label;if(!label)return;
  G.penalty+=Math.max(0,Date.now()-q.at-mins*60000);
  if(c.cat!=='Photo'&&label!=='Cannot be answered')G.clues.push({id:q.id,from:q.from,to:q.to,r:q.r,ride:q.ride,label});
  log(`Hider answers “${label}” to: ${c.label}`);
  G.pending=null;
  G.last=q.from;
  if(G.free)G.free=false;else G.draw={cards:take(draws*times),keep:keeps*times};
  save();render();
}
function draw({from,to,r}){ // outlines only; shade() does the filling
  if(r)ring(from,r,marks);else if(to)divider(from,to,marks);
}
async function sendPhoto(file){
  const img=await createImageBitmap(file), c=document.createElement('canvas'), k=Math.min(1,640/Math.max(img.width,img.height));
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  G.photos.unshift({label:RULE[G.pending.id].label,url:c.toDataURL('image/jpeg',.65)});answer('Photo sent');
}
function hiderPanel(){
  const q=G.pending;
  let h=`<p class="big">${esc(G.hide.name)}</p>`;
  h+='<h2>Incoming question</h2>';
  if(!q)h+='<p class="mut">No question waiting.</p>';
  else{
    const c=RULE[q.id];
    h+=`<div class="alert"><p><b>${c.cat}:</b> ${esc(c.label)}${q.r?` (${q.r} km)`:''}</p><p class="mut">${esc(c.note)} ${G.paused?'Answer deadline frozen while paused.':`Answer by ${uk(q.at+CATS[c.cat][1]*60000)}; late time is taken off your score.`}</p>`;
    if(c.cat==='Photo')h+=`<p><a target="_blank" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${G.hide.ll}">Open Street View at your spot</a></p><input type="file" accept="image/*" id="photo" ${G.paused?'disabled':''}> <button data-do="cannot" ${G.paused?'disabled':''}>I can’t take this one</button>`;
    else{
      if(!q.label&&!q.error)work(q);
      h+=q.label?`<p>Truthful answer: <b>${esc(q.label)}</b></p><button data-do="answer" ${G.paused?'disabled':''}>Send answer</button>`:q.error?`<p>Couldn’t work it out: ${esc(q.error)}</p><button data-do="retry">Try again</button> <button data-do="cannot">Can’t answer</button>`:'<p>Working out the answer…</p>';
    }
    h+='</div>';
  }
  return h+hiderCurseStatus()+handPanel();
}
function deck(){
  const t=G.therm, [format,mins,draws,keeps]=CATS[qtab], busy=G.paused||G.pausing||G.pending||G.draw||G.hiderWaiting||t||blocked('ask')||G.moveUntil;
  let h=cursePanel()+G.photos.map(p=>`<figure><img src="${p.url}" alt="${esc(p.label)}"><figcaption class="mut">${esc(p.label)}</figcaption></figure>`).join('')+'<h2>Question deck</h2>';
  if(G.hiderWaiting)h+='<p class="mut">Hider is choosing reward cards…</p>';
  if(t){const m=RULE[t.id].m, gone=km(t.start,where(G.p.S));
    h+=`<div class="alert">Thermometer: <span id="gone">${gone.toFixed(2)}</span> of ${m} km${gone>=m?' — <b>ready!</b>':''}<br><button id="tsend" data-do="thermsend" ${gone<m||!!G.pending||blocked('ask')||!!G.hiderWaiting?'disabled':''}>Ask now</button> <button data-do="thermstop">Cancel</button><br><label class="chk"><input type="checkbox" id="tauto" ${t.auto?'checked':''}> Auto-ask as soon as ${m} km is reached</label></div>`}
  h+=`<div class="q">${Object.keys(CATS).map(c=>`<button data-do="qtab" data-v="${c}" class="${c===qtab?'on':''}">${c}</button>`).join('')}</div><p>${format}</p><p class="mut">${mins} min to answer. Hider draws ${draws}, keeps ${keeps}.</p>`;
  return h+`<div class="q">${Q.filter(q=>q.cat===qtab).map(q=>`<button data-do="ask" data-q="${q.id}" data-v="${q.id}" title="${esc(q.note)}" ${busy||G.count[q.id]||G.banned.includes(q.id)||G.vetoed?.includes(q.id)||(q.riding&&!G.p.S.trip?.id)?'disabled':''}>${esc(q.label)}${G.count[q.id]?' (asked)':''}</button>`).join('')}</div>`;
}

function summary(){
  const d=$('dlg'), el=G.over-G.seekStart;
  const bonus=ROLE==='H'?(G.bonus=bonusMinutes(el)):(G.bonus||0);
  d.innerHTML=`<h2>Found near ${esc(G.hide?.name||'the hiding spot')}</h2><p class="big mono">${hms(el+bonus*60000-G.penalty)}</p><p>Hiding time${bonus?`, with a ${bonus} min bonus`:''}.</p><p>Elapsed: ${hms(el)}<br>Questions asked: ${G.asked}<br>Trains taken: ${G.trains}${G.pausedTotal?`<br>Time paused: ${durText(G.pausedTotal)}`:''}</p>${ROLE==='H'?'<button id="again">Play again</button>':'<button id="again">Close</button>'}`;
  $('again').onclick=()=>{d.close();if(ROLE==='H')reset()};
  if(!d.open)d.showModal();
}
function reset(){
  if(ROLE!=='H')return;
  highlight();G=board=sel=peek=boardAt=jamPromptedRid=null;
  try{localStorage.removeItem(SAVE_KEY)}catch{}
  marks.clearLayers();route.clearLayers();live.clearLayers();preview.clearLayers();drawn=0;
  dots.H.remove();dots.S.remove();map.closePopup();
  netPush(true);syncLobby();render();
}

// Mutual pause & multi-day resume (authoritative on Hider, synced to Seeker)
// If anyone is aboard a moving train/tube/bus, their ride is cut to the very next stop
// and the clock continues running until they reach that stop, then pauses automatically.
function shiftTrip(tr,dt){
  if(!tr||!dt)return;
  if(tr.dep)tr.dep+=dt;
  if(tr.reach)tr.reach+=dt;
  if(tr.checked)tr.checked+=dt;
  if(tr.path)tr.path.forEach(pt=>{if(pt.t)pt.t+=dt});
  if(tr.lead)tr.lead.forEach(pt=>{if(pt.t)pt.t+=dt});
  if(tr.anchors)tr.anchors.forEach(a=>{if(a.t)a.t+=dt});
  if(!tr.walk)tr.shifted=true;
}
function prepareTransitForPause(who,now){
  const p=G.p[who], tr=p?.trip;
  if(!tr||tr.walk)return null;
  // Not departed yet: step off the platform (keep any walk to the stop, which freezes immediately)
  if(tr.dep&&now<tr.dep){
    if(now<tr.reach)p.trip={walk:true,path:tr.lead,label:'the station or stop'};
    else{p.pos=tr.lead.at(-1).ll;p.trip=null}
    if(who==='S'&&tr.kind!=='bus')G.trains=Math.max(0,G.trains-1);
    log(`${who==='S'?'Seeker’s':'Your'} unboarded ride was cancelled for pause.`,who==='H');
    return null;
  }
  // Aboard a moving train/tube/bus: truncate to the VERY NEXT stop (not the originally booked stop)
  const nextStop=(tr.anchors||[]).slice(1).find(a=>a.t>now);
  if(!nextStop){
    // Past the last transit stop (e.g. post-bus walking leg) -> freeze immediately as a walk
    tr.walk=true;
    return null;
  }
  const idx=tr.anchors.indexOf(nextStop);
  if(idx<tr.anchors.length-1||tr.path.at(-1).t>nextStop.t){
    tr.anchors=tr.anchors.slice(0,idx+1);
    tr.path=[...tr.path.filter(pt=>pt.t<nextStop.t),{ll:nextStop.ll,t:nextStop.t}];
  }
  if(nextStop.name)tr.label=nextStop.name;
  return nextStop;
}
function finishPause(atMs){
  if(ROLE!=='H'||!G||G.over||G.paused)return;
  if(!G.gid)G.gid=G.hideStart;
  if(G.jam&&atMs>=G.jam){G.jam=0;log('Jammed Door 15-min wait is over.')}
  for(let i=G.curses.length-1;i>=0;i--){
    const c=G.curses[i];
    if(c.name==='Express Route'&&(!G.p.S.trip||G.p.S.trip.walk)){G.curses.splice(i,1);continue}
    if(c.until&&atMs>=c.until){G.curses.splice(i,1);log(`Curse of the ${c.name} has expired.`)}
    else if(c.retryAt&&atMs>=c.retryAt)c.retryAt=0;
  }
  G.paused=atMs;G.pausing=0;G.pauseReq=null;
  sel=board=null;map.closePopup();highlight();preview.clearLayers();
  log(`Game paused (${uk(atMs)}). All clocks and timers are frozen.`);
  save();syncLobby();render();
}
function doPause(now){
  if(ROLE!=='H'||!G||G.over||G.paused||G.pausing)return;
  if(!G.gid)G.gid=G.hideStart;
  G.pauseReq=null;
  const waiting=[];
  for(const k of ['H','S']){
    const ns=prepareTransitForPause(k,now);
    if(ns)waiting.push({who:k,stop:ns});
  }
  if(!waiting.length)return finishPause(now);
  G.pausing=now;
  sel=board=null;map.closePopup();highlight();preview.clearLayers();
  for(const w of waiting){
    if(w.who==='S')log(`Mutual pause agreed — timer continues until Seeker reaches the next stop (${w.stop.name}, arr ${hm(w.stop.t)}).`);
    else{
      log(`Mutual pause agreed — timer continues until the Hider reaches the next stop.`);
      log(`Disembarking at next stop for pause: ${w.stop.name} (arr ${hm(w.stop.t)}).`,true);
    }
  }
  save();syncLobby();render();
}
function doResume(now){
  if(ROLE!=='H'||!G||G.over||!G.paused)return;
  const dt=Math.max(0,now-G.paused);
  if(!G.gid)G.gid=G.hideStart;
  G.paused=0;G.pausing=0;G.pauseReq=null;G.pausedTotal=(G.pausedTotal||0)+dt;
  G.hideStart+=dt;
  if(G.seekStart)G.seekStart+=dt;
  if(G.moveAt)G.moveAt+=dt;
  if(G.moveUntil)G.moveUntil+=dt;
  if(G.pending)G.pending.at+=dt;
  if(G.jam)G.jam+=dt;
  (G.traps||[]).forEach(t=>{if(t.at)t.at+=dt});
  (G.curses||[]).forEach(c=>{
    if(c.until)c.until+=dt;
    if(c.retryAt)c.retryAt+=dt;
    if(c.joined)c.joined+=dt;
  });
  for(const k in G.p){
    const p=G.p[k];
    if(p.arrived)p.arrived+=dt;
    if(p.trip)shiftTrip(p.trip,dt);
    if(p.res?.length){
      p.res=p.res.filter(r=>{
        if(r.dep<=now){
          log(`${k==='S'?'Seeker’s':'Your'} booked ${uk(r.dep)} from ${r.fromName} to ${r.label} expired while paused.`,k==='H');
          return false;
        }
        return true;
      });
    }
  }
  board=sel=boardAt=null;
  log(`Game resumed by mutual agreement after ${durText(dt)}.`);
  save();syncLobby();render();
}
function handlePauseIntent(who,kind){
  if(ROLE!=='H'||!G||G.over||G.pausing)return;
  const name=who==='H'?'Hider':'Seeker';
  if(kind==='req'){
    if(G.paused){
      if(G.pauseReq&&G.pauseReq!==who)return doResume(Date.now());
      if(!G.pauseReq){G.pauseReq=who;log(`${name} is ready to resume the game.`);render()}
    }else{
      if(G.pauseReq&&G.pauseReq!==who)return doPause(Date.now());
      if(!G.pauseReq){G.pauseReq=who;log(`${name} requested to pause the game.`);render()}
    }
  }else if(kind==='cancel'){
    if(G.pauseReq===who){
      const what=G.paused?'resume':'pause';
      G.pauseReq=null;log(`${name} cancelled the ${what} request.`);render();
    }
  }else if(kind==='decline'){
    if(G.pauseReq&&G.pauseReq!==who){
      const what=G.paused?'resume':'pause';
      G.pauseReq=null;log(`${name} declined the ${what} request.`);render();
    }
  }
}
function sendPauseIntent(kind){
  if(!G||G.over||G.pausing)return;
  if(ROLE==='S'){netAct('pause',{kind});return}
  handlePauseIntent('H',kind);
}
function updatePauseBtn(){
  const b=$('pauseBtn');if(!b)return;
  if(!G||G.over){b.hidden=true;return}
  b.hidden=false;
  b.disabled=!!G.pausing;
  if(G.pausing){b.textContent='Pausing at stop…';b.className='pause-btn pause-wait';return}
  const req=G.pauseReq, mine=req===ROLE, other=req&&req!==ROLE;
  if(G.paused){
    if(other){b.textContent='Agree & Resume';b.className='pause-btn pause-alert'}
    else if(mine){b.textContent='Cancel resume';b.className='pause-btn pause-wait'}
    else{b.textContent='Resume';b.className='pause-btn pause-ready'}
  }else{
    if(other){b.textContent='Agree & Pause';b.className='pause-btn pause-alert'}
    else if(mine){b.textContent='Cancel pause';b.className='pause-btn pause-wait'}
    else{b.textContent='Pause';b.className='pause-btn'}
  }
}
function pauseBanner(){
  if(!G||G.over)return'';
  const other=ROLE==='H'?'Seeker':'Hider';
  const req=G.pauseReq, mine=req===ROLE, fromOther=req&&req!==ROLE;
  if(G.pausing){
    const myTr=G.p[ROLE]?.trip, sTr=G.p.S?.trip;
    let detail='';
    if(myTr&&!myTr.walk){
      const end=myTr.path.at(-1);
      detail=`Your service will stop at the next stop, <b>${esc(myTr.label)}</b> (arr ${hm(end.t)}), and the timer will pause automatically on arrival.`;
    }else if(ROLE==='H'&&sTr&&!sTr.walk){
      const end=sTr.path.at(-1);
      detail=`Timer continues until the Seeker reaches the next stop, <b>${esc(sTr.label)}</b> (arr ${hm(end.t)}), then pauses automatically.`;
    }else{
      detail=`Timer continues until the ${other} reaches the next station/stop, then pauses automatically.`;
    }
    return`<div class="pause-card"><b>PAUSING AT NEXT STOP</b><p class="mut" style="margin:6px 0 0">${detail} You can safely close the tab once it pauses (or even now — it will lock at the exact arrival time).</p></div>`;
  }
  if(G.paused){
    const elapsed=durText(Date.now()-G.paused);
    let body=`<div class="pause-card"><b>GAME PAUSED</b> <span class="mut">since ${uk(G.paused)} (${elapsed})</span><p class="mut" style="margin:6px 0">All clocks, curses, time traps and active walks are frozen. Both players can close their browsers and reopen room <b class="mono">${esc(ROOM)}</b> later (even on another day) to resume.</p>`;
    if(fromOther)body+=`<p style="margin:6px 0"><b>The ${other} is ready to resume!</b></p><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="pauseagree">Agree & Resume</button><button data-do="pausedecline">Not yet</button></div>`;
    else if(mine)body+=`<p class="mut" style="margin:6px 0">Waiting for the ${other} to agree to resume…</p><div class="q" style="margin:6px 0 0"><button data-do="pausecancel">Cancel request</button></div>`;
    else body+=`<div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="pausereq">Request to resume</button></div>`;
    return body+'</div>';
  }
  if(fromOther){
    return`<div class="pause-card pause-card-ask"><b>The ${other} wants to pause the game.</b><p class="mut" style="margin:6px 0">If anyone is aboard a train or bus, the timer will continue until the very next stop and pause automatically on arrival. Active walks, clocks, curses and traps freeze on pause.</p><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="pauseagree">Agree & Pause</button><button data-do="pausedecline">Decline</button></div></div>`;
  }
  if(mine){
    return`<div class="pause-card"><b>Pause requested</b> — waiting for the ${other} to agree.<div class="q" style="margin:6px 0 0"><button data-do="pausecancel">Cancel request</button></div></div>`;
  }
  return'';
}

// Hider processes Seeker actions authoritatively
function applySeekerAction(act,pl){
  if(ROLE!=='H'||!G||G.over)return;
  if(act==='pause'){handlePauseIntent('S',pl.kind);return}
  if(G.paused||G.pausing)return;
  if(act==='setTrip'&&pl.trip){
    if(G.p.S.trip&&!(G.p.S.trip.walk&&pl.trip.walk))return;
    G.p.S.trip=pl.trip;
    if(pl.trainDelta)G.trains+=pl.trainDelta;
    if(pl.logText)log(pl.logText);
    else save();
  }else if(act==='tripGeom'&&G.p.S.trip&&G.p.S.trip.id===pl.id){
    G.p.S.trip.geom=pl.geom;G.p.S.trip.path=pl.path;save();
  }else if(act==='cancelRide'){
    cancelRideFor('S');
  }else if(act==='getOff'){
    getOffFor('S',pl.t);
  }else if(act==='addRes'&&pl.res){
    const list=G.p.S.res||(G.p.S.res=[]);
    if(list.length<MAX_RES&&!list.some(x=>x.id===pl.res.id)){
      list.push(pl.res);list.sort((a,b)=>a.dep-b.dep);
      if(pl.logText)log(pl.logText);else save();
      tryAutoBoard('S',Date.now());
    }
  }else if(act==='resGeom'&&pl.rid){
    const cur=(G.p.S.res||[]).find(x=>x.rid===pl.rid);
    if(cur){cur.geom=pl.geom;save()}
  }else if(act==='delRes'&&pl.rid){
    cancelResFor('S',pl.rid);
  }else if(act==='boardRes'&&pl.rid){
    if(!blocked('board'))boardReservation('S',pl.rid,Date.now());
  }else if(act==='jamLock'){
    G.jam=pl.until;if(pl.logText)log(pl.logText);else save();
  }else if(act==='thermStart'){
    if(G.pending||G.draw||G.therm||blocked('ask')||G.moveUntil)return;
    G.therm={id:pl.id,start:pl.start,auto:false};
    log(`Thermometer started: ${RULE[pl.id]?.label||pl.id}`);
  }else if(act==='thermAuto'&&G.therm){
    G.therm.auto=!!pl.auto;save();
  }else if(act==='thermStop'){
    G.therm=null;save();
  }else if(act==='ask'){
    if(G.pending||G.draw||blocked('ask')||G.moveUntil)return;
    if(pl.fromTherm)G.therm=null;
    send(pl.id,pl.extra);
    return;
  }else if(act==='clearCurse'){
    clearCurse(pl.idx);return;
  }else if(act==='hangGuess'){
    guessHang(pl.val);return;
  }else if(act==='tumbleResult'){
    const c=G.curses[pl.idx];if(!c)return;
    c.tries=(c.tries||0)+1;
    if(pl.total>=5){G.curses.splice(pl.idx,1);log(`Endless Tumble: rolled ${pl.total} (attempt ${c.tries}) — curse cleared!`)}
    else log(`Endless Tumble: rolled ${pl.total} (attempt ${c.tries}).`);
  }else if(act==='eggAction'){
    eggAction(pl.idx);return;
  }else if(act==='waterGot'){
    const c=G.curses[pl.idx];if(c){c.block=null;c.carrying=true;log('Seeker got 2 L of liquid for Water Weight.')}
  }else if(act==='pongMiss'){
    const c=G.curses[pl.idx];if(c){c.retryAt=Date.now()+300000;log('Pong Champion: missed — 5 min wait before next try.')}
  }else if(act==='queueToggle'){
    const c=G.curses[pl.idx];if(c){if(c.joined){c.queued=queued(c);c.joined=0}else c.joined=Date.now();save()}
  }else if(act==='log'&&pl.text){
    log(pl.text);
  }
  render();netPush();
}

// Seeker receives sanitized public state from Hider
function receiveSeekerState(state){
  if(ROLE!=='S')return;
  if(!state){
    G=null;sel=null;marks.clearLayers();route.clearLayers();live.clearLayers();preview.clearLayers();drawn=0;
    dots.H.remove();dots.S.remove();map.closePopup();
    const d=$('dlg');if(d?.open)d.close();
    render();return;
  }
  const gidOf=x=>x?(x.gid||x.hideStart):0;
  const resetMap=!G||gidOf(G)!==gidOf(state)||state.clues.length<drawn;
  const wasOver=!!G?.over, wasPaused=!!G?.paused, wasPausing=!!G?.pausing;
  G=state;
  if(resetMap){marks.clearLayers();drawn=0;sel=null;const d=$('dlg');if(d?.open&&!G.over)d.close()}
  if((G.paused&&!wasPaused)||(G.pausing&&!wasPausing)){sel=board=null;map.closePopup();highlight();preview.clearLayers()}
  if(!G.paused&&wasPaused){board=sel=boardAt=null}
  render();
  if(G.over&&!wasOver)summary();
}

const late=(real,sched)=>{const m=Math.round((Date.parse(real)-Date.parse(sched))/60000);return m>0?` +${m} min`:''};
function bookedPanel(p){
  const list=p?.res||[];
  if(!list.length)return'';
  const needJam=ROLE==='S'&&!p.trip&&canAct('S')&&!blocked('board')&&curses().some(c=>c.name==='Jammed Door');
  const isBlocked=ROLE==='S'&&!p.trip&&canAct('S')&&blocked('board');
  return`<h2>Booked connections (${list.length})</h2>`+list.map((r,idx)=>{
    const atSt=!p.trip&&nearResStation(p.pos,r);
    const destSt=station(r.anchors.at(-1).ll);
    let note='Auto-boards on arrival';
    if(atSt&&isBlocked)note='At station — blocked by curse until cleared';
    else if(atSt&&needJam)note='At station — roll Jammed Door to board!';
    else if(atSt&&!canAct(ROLE))note='At station — waiting until you can move';
    else if(atSt)note='At station — auto-boarding…';
    return`<div class="res-card">
      <div class="res-top"><b class="mono">${uk(r.dep)}</b> <span>${esc(r.fromName)} → <b>${esc(r.label)}</b></span></div>
      <div class="mut">${r.num?esc(r.num)+' · ':''}arr ${hm(r.arr)} · ${esc(note)}</div>
      <div class="q" style="margin:6px 0 0">
        ${atSt&&needJam?`<button class="btn-s" data-do="boardres" data-v="${esc(r.rid)}">Roll Jammed Door & board</button>`:''}
        ${idx===list.length-1&&!G.over&&!G.paused&&canAct(ROLE)&&list.length<MAX_RES?`<button data-do="planres" data-v="${esc(r.rid)}">Plan onward from ${esc(destSt.n)}</button>`:''}
        <button data-do="unres" data-v="${esc(r.rid)}" ${G.paused||G.pausing?'disabled':''}>Cancel</button>
      </div>
    </div>`;
  }).join('');
}
function departures(p,mine){
  const here=peek||station(p.pos), ll=tab==='rail'||peek?here.ll:p.pos, atStation=peek||km(p.pos,here.ll)<=.5;
  const canBook=!G.over&&canAct(ROLE);
  const reserveMode=!!(peek||p.trip);
  const live=mine&&!reserveMode&&!G.pending&&!G.over;
  const etaHere=etaForStation(p,here);
  const queryAt=boardAt&&boardAt>Date.now()?boardAt:null;
  const slot=queryAt?Math.floor(queryAt/60000):'now';
  const bKey=`${tab}|${ll}|${slot}`;
  let h=`<h2><span class="tag">${reserveMode&&canBook?'EARLY BOOKING':'REAL TIMETABLE'}</span>Departures</h2><div class="q">${Object.entries(TABS).map(([k,v])=>`<button data-do="tab" data-v="${k}" class="${k===tab?'on':''}">${v[0]}</button>`).join('')}</div>`;
  h+=`<p><b>${esc(peek||tab==='rail'?here.n:'Stops near you')}</b>${peek?` ${canBook?'(early booking)':'(viewing only)'} <button data-do="mine">${p.trip?'Close board':'Back to my location'}</button>`:''}</p>`;
  if(tab==='rail'&&!atStation)return h+'<p class="mut">You are not at a station. Walk or take a bus to one.</p>';
  h+=`<div class="time-bar"><span class="mut">From <b class="mono">${queryAt?uk(queryAt):'now'}</b></span><div class="q" style="margin:0"><button data-do="btime" data-v="now" ${!queryAt?'disabled':''}>Now</button>${etaHere?`<button data-do="btime" data-v="eta" ${queryAt&&Math.abs(queryAt-etaHere)<60000?'disabled':''}>Arrival (${hm(etaHere)})</button>`:''}<button data-do="btime" data-v="-30" ${!queryAt?'disabled':''}>−30m</button><button data-do="btime" data-v="+30">+30m</button><button data-do="btime" data-v="+60">+1h</button></div></div>`;
  if(!board||board.key!==bKey||Date.now()-board.at>60000)load(ll,tab,queryAt);
  const bookedIds=new Set([...(p.res||[]).map(r=>r.id),...(p.trip?.id?[p.trip.id]:[])]);
  if(sel){
    const already=bookedIds.has(sel.t.tripId);
    const missedConn=reserveMode&&etaHere&&sel.dep<etaHere;
    const fullQ=reserveMode&&(p.res||[]).length>=MAX_RES;
    const hiderSeek=G.phase==='seek'&&!G.moveUntil&&ROLE==='H';
    const depOutZone=hiderSeek&&km([sel.t.place.lat,sel.t.place.lon],G.zone.ll)>G.zoneR;
    h+=`<p>${uk(sel.dep)} <b>${esc(number(sel.t))}</b> to ${esc(sel.t.headsign)} <button data-do="back">Back</button></p>`;
    if(reserveMode&&canBook)h+=`<p class="mut" style="margin:-4px 0 8px">${missedConn?`Departs before your ${hm(etaHere)} arrival here.`:`Booking early — auto-boards when you reach ${esc(here.n)}.`}</p>`;
    h+='<div class="board">';
    return h+sel.stops.map((x,i)=>{
      const arrMs=Date.parse(x.arrival);
      const pastLim=hiding()&&arrMs>deadline();
      const outZ=depOutZone||(hiderSeek&&km([x.lat,x.lon],G.zone.ll)>G.zoneR);
      const act=reserveMode?'reserve':'ride';
      let why='';
      if(abroad(x))why='Outside UK';
      else if(tooFar(x))why='Over 10 km';
      else if(pastLim)why='Past deadline';
      else if(outZ)why='Outside zone';
      else if(already)why='Booked';
      else if(missedConn)why='Before arr';
      else if(fullQ)why='Max booked';
      const ok=reserveMode?(canBook&&!why&&sel.dep>Date.now()):(live&&!why);
      return`<button data-do="${act}" data-v="${i}" ${!ok?'disabled':''}><b>●</b><span>${esc(x.name)}</span><span>${why||(ok?(reserveMode?'Reserve':'Get off'):'')}</span><small>arr ${uk(Date.parse(x.scheduledArrival))}${late(x.arrival,x.scheduledArrival)}${x.scheduledDeparture?', dep '+uk(Date.parse(x.scheduledDeparture)):''}</small></button>`;
    }).join('')+'</div>';
  }
  if(board.error)h+=`<p class="mut">${esc(board.error)}</p>`;
  if(!board.list)return h+(board.error?'':'<p class="mut">Loading real departures…</p>');
  if(!board.list.length)return h+'<p class="mut">No departures found here for this time.</p>';
  const cursed=live&&G.phase==='seek'&&blocked('board');
  const curseMsg=(G.jam||0)>Date.now()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.';
  return h+(cursed?`<p class="alert">${curseMsg}</p>`:'')+`<div class="board">${board.list.map((t,i)=>{
    const end=t.nextStops.at(-1), depMs=Date.parse(t.place.departure);
    const isB=bookedIds.has(t.tripId), tooEarly=reserveMode&&etaHere&&depMs<etaHere;
    const status=isB?'Booked':tooEarly?'Before arr':(!t.realTime?'Timetabled':late(t.place.departure,t.place.scheduledDeparture)||'On time');
    return`<button data-do="pick" data-v="${i}" ${cursed?'disabled':''}><b>${uk(Date.parse(t.place.scheduledDeparture))}</b><span><em>${esc(number(t))}</em> ${esc(t.headsign)}</span><span>${status}</span><small>arr ${uk(Date.parse(end.scheduledArrival))} at ${esc(end.name)}${t.place.track?', plat '+esc(t.place.track):''}, ${esc(tab==='rail'?t.agencyName||'':t.place.name)}</small></button>`}).join('')}</div>`;
}

function clock(){
  const el=$('clock');
  if(!G){el.textContent='00:00:00';el.className='';return}
  const t=G.phase==='hide'?'Hide '+hms(G.hideStart+HIDE-nowMs()):hms((G.over||(G.moveUntil?G.moveAt:nowMs()))-G.seekStart);
  el.textContent=G.paused?'PAUSED · '+t:G.pausing?'PAUSING · '+t:t;
  el.className=G.paused||G.pausing?'clock-paused':'';
}
let rendered=0;
function render(){
  rendered=Date.now();clock();updatePauseBtn();
  if(!G){
    shade();$('log').innerHTML='';
    if(ROLE==='H'){
      $('panel').innerHTML=`<h2>Host room <span class="mono">${esc(ROOM)}</span></h2><p>Share the Seeker link or room code <b class="mono">${esc(ROOM)}</b> with the Seeker.</p><p class="mut">Both players start at London King’s Cross. You get 4 real hours to travel and hide, then the Seeker’s clock counts up from zero.</p><button data-do="start">Start the 4-hour hiding period</button>`;
    }else if(!ROOM){
      $('panel').innerHTML=`<h2>Join as Seeker</h2><p>Enter the room code from the Hider screen.</p><p><input id="joinRoomInput" class="mono" placeholder="Room code" maxlength="10" autocomplete="off"> <button data-do="joinroom">Join</button></p><p class="mut"><a href="index.html">Back to lobby</a></p>`;
    }else if(roomFull){
      $('panel').innerHTML=`<h2>Room <span class="mono">${esc(ROOM)}</span> is full</h2><p class="alert">Another Seeker is already playing in this room.</p><p><a href="index.html">Back to public lobby</a></p>`;
    }else{
      $('panel').innerHTML=`<h2>Room <span class="mono">${esc(ROOM)}</span></h2><p>Waiting for the Hider to connect and start the game…</p><p class="mut">Make sure the Hider screen is open for room <b class="mono">${esc(ROOM)}</b> (either in another tab on this PC or online).</p><p><a href="index.html">Back to lobby</a></p>`;
    }
    return;
  }
  shade();
  if(G.clues.length<drawn){marks.clearLayers();drawn=0}
  while(drawn<G.clues.length)draw(G.clues[drawn++]);
  if(ROLE==='H'||G.over){
    const hPos=G.over&&G.hide?.ll?G.hide.ll:where(G.p.H);
    dots.H.addTo(map).setLatLng(hPos);
  }else dots.H.remove();
  if(G.p.S)dots.S.addTo(map).setLatLng(where(G.p.S));
  route.clearLayers();showLive();
  G.traps.forEach(t=>L.circleMarker(STATIONS.find(x=>x.c===t.c).ll,{radius:9,color:'#ffb000',weight:3}).bindTooltip(`Time trap: ${Math.floor((nowMs()-t.at)/360000)} min so far`).addTo(route));
  if(G.last&&curses().some(c=>c.rewind))L.circleMarker(G.last,{radius:8,color:'#ffb000',weight:2,dashArray:'4 3'}).bindTooltip('Rewind target (within 300 m)').addTo(route);
  const me=G.p[ROLE];
  if(me?.trip)L.polyline(me.trip.path.map(x=>x.ll),{color:'#007a78',weight:4,interactive:false}).addTo(route);
  for(const r of (me?.res||[])){
    const pts=r.geom?.length?timed(r.geom,r.anchors).map(x=>x.ll):r.anchors.map(x=>x.ll);
    L.polyline(pts,{color:'#7b2cbf',weight:3,dashArray:'7 6',interactive:false}).addTo(route);
    L.circleMarker(r.fromLL,{radius:5,color:'#7b2cbf',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`Booked ${uk(r.dep)}: ${r.fromName} → ${r.label}`).addTo(route);
    L.circleMarker(r.anchors.at(-1).ll,{radius:5,color:'#7b2cbf',weight:2,fillColor:'#7b2cbf',fillOpacity:.85}).bindTooltip(`Booked arrival ${hm(r.arr)}: ${r.label}`).addTo(route);
  }
  if(ROLE==='H')L.circle(hiding()?station(where(me)).ll:G.zone.ll,{radius:hiding()?2000:G.zoneR*1000,color:'#c8102e',weight:1,fill:false,interactive:false}).addTo(route);
  const hider=ROLE==='H', p=me, mine=!G.paused&&!G.pausing&&ROLE===active(), q=G.pending, off=G.paused||G.pausing||q||p.trip?'disabled':'';
  let h=`<p class="mut">UK time ${uk(Date.now())}${G.pausedTotal?` · Total paused ${durText(G.pausedTotal)}`:''}</p>`+pauseBanner()+`<h2>${hider?'Hider':'Seeker'}</h2>`;
  if(G.over)h+='<p>Game over.</p>';
  else if(p.trip){
    const endPt=p.trip.path.at(-1), destSt=station(endPt.ll), canPlanOnward=canAct(ROLE)&&km(endPt.ll,destSt.ll)<=1.5&&(p.res||[]).length<MAX_RES;
    const rem=Math.max(0,endPt.t-nowMs());
    h+=`<div class="alert">${G.paused?'Journey frozen — ':''}Travelling to ${esc(p.trip.label)}${G.paused?` (${durText(rem)} left on resume)`:`, arriving ${uk(endPt.t)}`}.${!G.paused&&p.trip.dep>nowMs()?` Departs ${uk(p.trip.dep)}.`:''}${!G.paused&&!G.pausing?`<div class="q" style="margin:8px 0 0">${p.trip.dep>nowMs()?'<button data-do="cancel">Cancel this ride</button>':''}${canPlanOnward?`<button class="btn-s" data-do="plan">Book onward from ${esc(destSt.n)}</button>`:''}</div>`:''}</div>`;
  }
  if(!G.over&&!G.paused&&!G.pausing&&p.trip){
    const early=stopsAhead(ROLE,p.trip);
    if(early.length)h+=`<p>Get off earlier:</p><div class="q">${early.map(a=>`<button data-do="off" data-v="${a.t}">${esc(a.name)}, ${uk(a.t)}</button>`).join('')}</div>`;
  }
  if(!G.over)h+=bookedPanel(p);
  if(G.phase==='hide'){
    if(hider)h+=`<p>Board a train below, or click the map to walk or take a bus. Stay within 2 km of a station. Where you are when time runs out is your hiding spot.</p><button data-do="seek" ${off||(atStart(p.pos)?'disabled':'')}>Finish hiding early</button>${atStart(p.pos)?`<p class="alert">${nowMs()>G.hideStart+HIDE?'Time is up, but you':'You'} can’t hide here. Choose a station more than 2 km from King’s Cross${nowMs()>G.hideStart+HIDE?'; seeking starts when you arrive':''}.</p>`:''}`;
    else h+=`<p class="alert">${G.paused?'Hiding period paused — timer will resume when both players agree.':`Hiding period in progress. Wait at London King’s Cross — you can move at ${uk(G.hideStart+HIDE)} (or when the Hider finishes early).`}</p>`;
  }else if(hider){
    if(G.moveUntil)h+=`<p class="alert">Move card active until ${uk(G.moveUntil)}. Travel to a new station; the Seeker is frozen.</p>`;
    h+=(G.locked?'<p class="alert">Endgame: your spot is locked.</p>':G.moveUntil?'':`<p>Click the map to walk within your ${G.zoneR} km zone.</p><button data-do="lock" ${G.paused||G.pausing?'disabled':''}>Lock my hiding spot</button>`)+hiderPanel();
  }else{
    if(G.moveUntil)h+=`<p class="alert">The Hider played <b>Move</b>! You are frozen until ${uk(G.moveUntil)}.</p>`;
    else h+=`<p>Click the map to walk (4.5 km/h) or take a bus. Get within 250 m of the Hider on foot to win.</p>`;
    if(q)h+='<div class="alert">Question sent — waiting for the Hider to answer…</div>';
  }
  if(mine&&!G.over&&!p.trip&&!q){const st=station(p.pos);if(km(p.pos,st.ll)>.3)h+=`<p><button data-do="walk">Route to ${esc(st.n)} station</button></p>`}
  if(!G.paused&&!G.pausing&&(peek||(!G.over&&!p.trip&&(hiding()||!hider))))h+=departures(p,mine);
  if(!hider&&G.phase==='seek'&&!G.over)h+=deck();
  h+=`<p class="mut">Train data: <a href="https://transitous.org/sources/" target="_blank">Transitous and its sources</a>.</p>${hider?'<button data-do="reset">New game</button>':'<button data-do="leave">Leave room</button>'}`;
  $('panel').innerHTML=h;$('log').innerHTML=G.log.map(l=>`<li>${esc(logText(l))}</li>`).join('');
}
function where({pos,trip}){
  if(!trip)return pos;
  const now=nowMs(), P=trip.path, i=P.findIndex(x=>x.t>now);
  if(i<1)return i?P.at(-1).ll:P[0].ll;
  const a=P[i-1], b=P[i], f=(now-a.t)/(b.t-a.t);
  return[a.ll[0]+(b.ll[0]-a.ll[0])*f,a.ll[1]+(b.ll[1]-a.ll[1])*f];
}
function tick(){
  if(!G||G.over)return clock();
  if(G.paused){clock();if(Date.now()-rendered>30000)render();return}
  const now=Date.now();let changed=false;
  if(ROLE==='H'){
    let effNow=now, pauseNow=false;
    if(G.pausing){
      const transit=Object.values(G.p).map(p=>p.trip).filter(tr=>tr&&!tr.walk);
      if(!transit.length)return finishPause(now);
      const target=Math.max(G.pausing,...transit.map(tr=>tr.path.at(-1).t));
      if(now>=target){effNow=target;pauseNow=true}
    }
    for(const k in G.p){
      const p=G.p[k], tr=p.trip;if(!tr)continue;
      const last=tr.path.at(-1);
      if(effNow>=last.t){
        p.from=tr.path.at(-2)?.ll;p.pos=last.ll;p.arrived=last.t;p.trip=null;changed=true;
        if(k==='S')log(`Seeker arrived at ${tr.label}.`);
        else if(G.phase==='hide'||G.moveUntil)log(`Arrived at ${tr.label}.`,true);
        if(k==='S'&&tr.kind==='rail'){
          // passing through counts, stopping or not; a trap is worth 10 min for each hour it has waited
          const pt=x=>({lat:x.ll[0],lon:x.ll[1]});
          G.traps=G.traps.filter(trap=>{
            const at=STATIONS.find(x=>x.c===trap.c).ll, hit=tr.path.find((x,n)=>n&&x.t>=trap.at&&far(at,{geometry:[pt(tr.path[n-1]),pt(x)]})<.2);
            if(!hit)return true;
            const mins=Math.floor((hit.t-trap.at)/360000);G.trapMins+=mins;log(`A time trap was sprung: +${mins} min.`);return false;
          });
        }
      }else if(tr.id&&!pauseNow&&now-tr.checked>60000)refresh(tr);
    }
    if(pauseNow)return finishPause(effNow);
    if(!G.pausing){
      for(const k in G.p)if(tryAutoBoard(k,now))changed=true;
      if(G.phase==='hide'&&now>=G.hideStart+HIDE&&!G.p.H.trip&&!atStart(G.p.H.pos))return beginSeek();
      if(G.moveUntil&&now>=G.moveUntil&&!G.p.H.trip){
        const ll=G.p.H.pos, st=station(ll);G.hide={ll,name:st.n+' station',hub:near(ll),k:st.k};
        G.p.H.res=[];newZone(st);G.seekStart+=now-G.moveAt;G.moveUntil=0;log('Hider has settled. The seeker may move again.');changed=true;
      }
      if(G.phase==='seek'&&!G.moveUntil){
        G.hide.ll=where(G.p.H);
        const sk=G.p.S, afoot=!sk.trip||sk.trip.walk, sp=where(sk);
        if(!G.locked&&afoot&&km(sp,G.zone.ll)<=G.zoneR){lockHider('The seeker is in the zone: endgame. The hider can no longer move.');changed=true}
        if(G.locked&&afoot&&km(sp,G.hide.ll)<=FOUND_KM){G.over=now;G.bonus=bonusMinutes(now-G.seekStart);save();syncLobby();render();return summary()}
      }
    }else if(G.phase==='seek'&&!G.moveUntil){
      G.hide.ll=where(G.p.H);
    }
    if(G.jam&&now>=G.jam){G.jam=0;log('Jammed Door 15-min wait is over.');changed=true}
    for(let i=G.curses.length-1;i>=0;i--){
      const c=G.curses[i];
      if(c.until&&now>=c.until){G.curses.splice(i,1);log(`Curse of the ${c.name} has expired.`);changed=true;continue}
      if(c.retryAt&&now>=c.retryAt){c.retryAt=0;changed=true}
      if(c.target&&km(where(G.p.S),c.target)<=.04){G.curses.splice(i,1);log('Seeker reached the Unguided Tourist spot and cleared the curse!');changed=true;continue}
      if(c.rewind&&G.last){const nr=km(where(G.p.S),G.last)<=.3;if(nr!==!!c.near){c.near=nr;changed=true}}
      if(c.queue&&c.joined&&now-rendered>3000)changed=true;
    }
    dots.H.setLatLng(where(G.p.H));dots.S.setLatLng(where(G.p.S));
    showLive();
    if(changed){save();render()}else if(now-rendered>15000)render();else clock();
  }else{
    // Seeker local interpolation + auto-ask Thermometer + wake Hider on arrival
    const p=G.p.S, tr=p?.trip;
    if(tr&&now>=tr.path.at(-1).t){
      p.from=tr.path.at(-2)?.ll;p.pos=tr.path.at(-1).ll;p.arrived=tr.path.at(-1).t;p.trip=null;changed=true;
      if(bc)try{bc.postMessage({type:'ping',_from:'S'})}catch{}
      if(peerConn?.open)try{peerConn.send({type:'ping'})}catch{}
    }
    if(p)dots.S.setLatLng(where(p));
    if(p&&!p.trip&&!G.pausing&&p.res?.length&&canAct('S')&&!blocked('board')&&curses().some(c=>c.name==='Jammed Door')&&!diceBusy){
      const r=p.res.find(x=>now<x.dep&&nearResStation(p.pos,x)&&jamPromptedRid!==x.rid&&(now+(km(p.pos,x.fromLL)>.05?km(p.pos,x.fromLL)/WALK*3600000:0)<=x.dep));
      if(r){jamPromptedRid=r.rid;rollAndBoardRes(r.rid)}
    }
    showLive();
    if(!G.pausing&&G.therm&&km(G.therm.start,where(p))>=RULE[G.therm.id].m){
      if(G.therm.auto&&!G.pending&&!blocked('ask')&&!G.hiderWaiting)return thermSend();
      if(!G.therm.ready){G.therm.ready=true;changed=true}
    }
    if(changed||now-rendered>15000)render();else clock();
  }
}

$('panel').onclick=e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const{do:act,v}=b.dataset;
  if(act==='start')return start();
  if(act==='reset')return window.confirm('End this game and start again?')&&reset();
  if(act==='leave')return window.confirm('Leave this room and return to the lobby?')&&(location.href='index.html');
  if(act==='joinroom'){
    const code=cleanRoom($('joinRoomInput')?.value);
    if(code)location.href='seeker.html?room='+encodeURIComponent(code);
    return;
  }
  if(!G||G.over)return;
  if(act==='pausereq'||act==='pauseagree')return sendPauseIntent('req');
  if(act==='pausecancel')return sendPauseIntent('cancel');
  if(act==='pausedecline')return sendPauseIntent('decline');
  if(G.paused)return;
  if(G.pausing&&!(ROLE==='H'&&(act==='answer'||act==='cannot'||act==='retry')))return;
  if(act==='seek'&&ROLE==='H'&&!atStart(G.p.H.pos))beginSeek(true);
  if(act==='tab'){tab=v;sel=null;highlight();render()}
  if(act==='mine'){peek=sel=boardAt=null;highlight();render()}
  if(act==='btime'){
    const here=peek||station(G.p[ROLE].pos);
    if(v==='now')boardAt=null;
    else if(v==='eta')boardAt=etaForStation(G.p[ROLE],here);
    else{const base=boardAt&&boardAt>Date.now()?boardAt:Date.now();const next=base+(+v)*60000;boardAt=next>Date.now()+60000?next:null}
    sel=null;highlight();render();
  }
  if(act==='plan'){
    const end=G.p[ROLE]?.trip?.path?.at(-1);
    if(end){peek=station(end.ll);boardAt=end.t;tab='rail';sel=null;highlight();render()}
  }
  if(act==='planres'){
    const r=(G.p[ROLE]?.res||[]).find(x=>x.rid===v);
    if(r){peek=station(r.anchors.at(-1).ll);boardAt=r.arr;tab='rail';sel=null;highlight();render()}
  }
  if(act==='unres')cancelRes(v);
  if(act==='boardres')rollAndBoardRes(v);
  if(act==='pick'){highlight();pick(+v)}
  if(act==='back'){sel=null;render()}
  if(act==='ride'){highlight();ride(+v)}
  if(act==='reserve'){highlight();reserve(+v)}
  if(act==='walk')offer(station(G.p[ROLE].pos).ll);
  if(act==='cancel')cancelRide();
  if(act==='off')getOff(+v);
  if(act==='lock'&&ROLE==='H'){lockHider('The hider has chosen a hiding spot.');render()}
  if(act==='ask')ask(v);
  if(act==='qtab'){qtab=v;showPreview();render()}
  if(act==='keep')keep(+v);
  if(act==='clear')clearCurse(+v);
  if(act==='hang')guessHang(v);
  if(act==='tumble')rollTumble(+v);
  if(act==='fog')rollFog(+v);
  if(act==='egg')eggAction(+v);
  if(act==='watergot'){
    if(ROLE==='S'){netAct('waterGot',{idx:+v});return}
    const c=G.curses[+v];if(c){c.block=null;c.carrying=true;log('Seeker got 2 L of liquid for Water Weight.');render()}
  }
  if(act==='pongmiss'){
    if(ROLE==='S'){netAct('pongMiss',{idx:+v});return}
    const c=G.curses[+v];if(c){c.retryAt=Date.now()+300000;log('Pong Champion: missed — 5 min wait before next try.');render()}
  }
  if(act==='queue'){
    if(ROLE==='S'){netAct('queueToggle',{idx:+v});return}
    const c=G.curses[+v];if(c){if(c.joined){c.queued=queued(c);c.joined=0}else c.joined=Date.now();save();render()}
  }
  if(act==='retry'&&ROLE==='H'){G.pending.error='';render()}
  if(act==='cannot'&&ROLE==='H')answer('Cannot be answered');
  if(act==='thermsend')thermSend();
  if(act==='thermstop'){
    G.therm=null;live.clearLayers();
    if(ROLE==='S')netAct('thermStop',{});else save();
    render();
  }
  if(act==='answer'&&ROLE==='H')answer();
  if(act==='play'&&ROLE==='H')play(+v);
};
$('panel').onmouseover=e=>{const b=e.target.closest('[data-do="pick"],[data-do="ride"],[data-do="reserve"]'), v=+b?.dataset.v;
  // a departure shows its whole run; a calling point shows the route as far as that stop
  highlight(!b?null:b.dataset.do==='pick'?board?.list?.[v]:sel&&{tripId:sel.t.tripId,place:sel.t.place,nextStops:sel.stops.slice(0,v+1)});showPreview(e.target.closest('[data-q]')?.dataset.q);showCurseTip(e.target.closest('[data-curse]'))};
$('panel').onchange=e=>{
  if(e.target.id==='gild'&&e.target.value&&ROLE==='H'&&!G.paused&&!G.pausing){G.gilded=e.target.value;G.gildPick=false;save();render()}
  if(e.target.id==='ban'&&e.target.value&&ROLE==='H'&&!G.paused&&!G.pausing){G.banned.push(e.target.value);G.banPick--;save();render()}
  if(e.target.id==='photo'&&e.target.files[0]&&ROLE==='H')sendPhoto(e.target.files[0]);
  if(e.target.id==='tauto'&&G.therm){G.therm.auto=e.target.checked;if(ROLE==='S')netAct('thermAuto',{auto:e.target.checked});else save()}
};
$('panel').onmouseleave=()=>{highlight();showPreview();showCurseTip()};
$('panel').onfocusin=e=>showCurseTip(e.target.closest('[data-curse]'));
$('panel').onfocusout=()=>showCurseTip();
$('pauseBtn').onclick=()=>{
  if(!G||G.over)return;
  if(G.pauseReq===ROLE)sendPauseIntent('cancel');
  else sendPauseIntent('req');
};
$('diceBtn').onclick=openFreeDice;
$('col').onclick=()=>{document.body.classList.toggle('closed');setTimeout(()=>map.invalidateSize(),50)};

if(ROLE==='H'){
  try{G=JSON.parse(localStorage.getItem(SAVE_KEY));if(G&&!G.gid)G.gid=G.hideStart}catch{}
}
initNet();
render();if(G?.over)summary();setInterval(tick,1000);
try{mapLayers()}catch(e){console.error(e);warn.addTo(map)}
