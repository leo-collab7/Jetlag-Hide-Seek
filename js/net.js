// Cloud-first asynchronous multiplayer sync:
// - Works out of the box (zero setup) using MQTT-over-WSS retained cloud topics (EMQX primary, HiveMQ fallback).
// - Optional permanent multi-week storage via any free Firebase Realtime Database URL (configure in Lobby or DEFAULT_CLOUD_DB below).
// - Same-PC instant mirror via BroadcastChannel + offline-first localStorage cache.
// - Clean 3-document split so Hider & Seeker can play independently even when the other is offline, and switch devices freely:
//     * pub    : Hider writes, both read (public game state — zero Hider secrets)
//     * hider  : Hider writes, Hider ONLY reads (private spot, zone, hand, deck, secret Hangman words)
//     * seeker : Seeker writes, both read (Seeker pos, trips, bookings, questions, curse progress, pause intent)
//     * photos : Hider writes when photo answered, both read (kept separate so state syncs stay tiny)

const DEFAULT_CLOUD_DB=''; // Optional: paste your Firebase RTDB URL here, e.g. 'https://my-game-default-rtdb.europe-west1.firebasedatabase.app'

const ROLE=(window.ROLE==='H'||window.ROLE==='S')?window.ROLE:'H';
const cleanRoom=s=>(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10);
const randRoom=()=>{const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:6},()=>ch[Math.random()*ch.length|0]).join('')};
const qs=new URLSearchParams(location.search);
let ROOM=cleanRoom(qs.get('room'));
if(ROLE==='H'&&!ROOM){
  ROOM=randRoom();
  try{history.replaceState(null,'','?room='+ROOM)}catch{}
}

const cleanDbUrl=u=>{
  const s=(u||'').trim().replace(/\/+$/,'');
  return /^https:\/\/[a-z0-9.-]+(\/[a-z0-9._~/-]*)?$/i.test(s)?s:'';
};
let CLOUD_DB=cleanDbUrl(qs.get('db'))||cleanDbUrl(DEFAULT_CLOUD_DB)||'';
if(qs.get('db')&&CLOUD_DB){try{localStorage.setItem('hideseek_cloud_db',CLOUD_DB)}catch{}}
if(!CLOUD_DB){try{CLOUD_DB=cleanDbUrl(localStorage.getItem('hideseek_cloud_db'))}catch{}}

const SAVE_KEY=ROOM?`${SAVE}_v13_${ROLE}_${ROOM}`:SAVE;
const LEGACY_SAVE_KEY=ROOM?`${SAVE}_${ROLE}_${ROOM}`:SAVE;
const META_KEY=ROOM?`${SAVE}_meta_${ROOM}`:'';
const CLOUD_PREFIX='hsgb-cloud/v13/';
const CLOUD_BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const CLIENT_ID='c'+Math.random().toString(36).slice(2,10);

const logText=x=>typeof x==='string'?x:(x?.t||'');
const logEntry=(text,priv,ts=Date.now())=>({id:ts.toString(36)+Math.random().toString(36).slice(2,6),ts,t:`${uk(ts)} ${text}`,...(priv?{p:1}:{})});

let roomMeta={pub:false,host:'Hider',note:'',createdAt:Date.now()};
if(ROLE==='H'&&META_KEY){
  try{const saved=JSON.parse(localStorage.getItem(META_KEY));if(saved)roomMeta={...roomMeta,...saved}}catch{}
  if(qs.get('pub')==='1')roomMeta.pub=true;
  if(qs.get('host'))roomMeta.host=qs.get('host').trim().slice(0,24)||roomMeta.host;
  if(qs.has('note'))roomMeta.note=(qs.get('note')||'').trim().slice(0,60);
  try{localStorage.setItem(META_KEY,JSON.stringify(roomMeta))}catch{}
}

let bc=null, mqttClient=null, mqttBrokerIdx=0, mqttConnected=false, mqttFailTimer=null;
let fbConnected=false, fbSources=[], fbPollTimer=null;
let cloudChecked=false, cloudCheckTimer=null, lobbyHost=null, roomFull=false;
let partnerOnline=false, partnerSeenAt=0, presenceTimer=null;
const pendingWrites={}, lastSentJson={};

function setConn(text,state){
  const el=$('conn');
  if(!el)return;
  el.textContent=text;
  el.className='conn'+(state?' conn-'+state:'');
}
const isCloudOnline=()=>CLOUD_DB?fbConnected:mqttConnected;
const isPartnerLive=()=>partnerOnline&&(Date.now()-partnerSeenAt<95000);

function updateConnUi(){
  if(!ROOM){setConn('No room','wait');return}
  const other=ROLE==='H'?'Seeker':'Hider';
  const mode=CLOUD_DB?'Firebase':'Cloud';
  if(!isCloudOnline()){
    setConn(cloudChecked?'Offline (local cache)':'Connecting to cloud…','wait');
    return;
  }
  if(isPartnerLive()){
    setConn(`${mode} synced · ${other} online`,'ok');
  }else{
    setConn(`${mode} synced · ${other} offline`,'ok');
  }
}

function updatePubBtn(){
  const b=$('pubBtn');if(!b)return;
  b.textContent=roomMeta.pub?'Public':'Private';
  b.className=roomMeta.pub?'pub-on':'';
  b.title=roomMeta.pub?'Listed in Public Lobby while waiting — click to make Private':'Private (code only) — click to list in Public Lobby';
}
function syncLobby(){
  if(ROLE!=='H'||!lobbyHost)return;
  lobbyHost.sync();
}

// Compact trips & reservations for fast, reliable cloud storage
const roundLL=ll=>ll?[+ll[0].toFixed(5),+ll[1].toFixed(5)]:ll;
function compactPath(path,anchors){
  if(!path?.length)return[];
  const anchorTimes=new Set((anchors||[]).map(a=>a.t));
  const clean=path.map(pt=>({ll:roundLL(pt.ll),t:pt.t}));
  if(clean.length<=180)return clean;
  const out=[clean[0]], step=Math.ceil(clean.length/160);
  for(let i=1;i<clean.length-1;i++){
    if(i%step===0||anchorTimes.has(clean[i].t))out.push(clean[i]);
  }
  out.push(clean.at(-1));
  return out;
}
function compactTrip(tr){
  if(!tr)return null;
  const out={...tr};
  delete out.geom; // re-fetched on demand by refresh() if needed
  if(out.anchors)out.anchors=out.anchors.map(a=>({ll:roundLL(a.ll),t:a.t,name:a.name}));
  if(out.lead)out.lead=out.lead.map(pt=>({ll:roundLL(pt.ll),t:pt.t}));
  if(out.path)out.path=compactPath(out.path,out.anchors);
  return out;
}
function compactRes(list){
  return(list||[]).map(r=>{
    const out={...r};
    delete out.geom;
    out.fromLL=roundLL(out.fromLL);
    if(out.anchors)out.anchors=out.anchors.map(a=>({ll:roundLL(a.ll),t:a.t,name:a.name}));
    return out;
  });
}

// Build public view (NO Hider secrets, NO base64 photos)
function buildPubDoc(g){
  if(!g)return{cleared:true,ts:Date.now(),by:CLIENT_ID};
  const over=!!g.over;
  const pubCurses=(g.curses||[]).map(c=>{
    const out={...c};
    if(out.hang){
      const w=out.hang.word||'';
      const hashes=out.hang.hashes||(w?[...w].map((ch,i)=>hangHash(c.cid||c.name,i,ch)):[]);
      out.hang={
        hashes,
        guessed:[...(out.hang.guessed||[])],
        wrong:out.hang.wrong||0,
        note:out.hang.note||''
      };
    }
    return out;
  });
  return{
    v:13,
    gid:g.gid||g.hideStart,
    rev:g.rev||1,
    updatedAt:g.updatedAt||Date.now(),
    by:CLIENT_ID,
    phase:g.phase,
    hideStart:g.hideStart,
    paused:g.paused||0,
    pausing:g.pausing||0,
    pauseReq:g.pauseReq||null,
    hPauseIntent:g.hPauseIntent||null,
    pauseDeclineTs:g.pauseDeclineTs||0,
    pausedTotal:g.pausedTotal||0,
    seekStart:g.seekStart||0,
    moveAt:g.moveAt||0,
    moveUntil:g.moveUntil||0,
    hidePublic:over?{ll:roundLL(g.hide?.ll),name:g.hide?.name}:null,
    hPosOver:over?{pos:roundLL(g.p.H.pos),trip:compactTrip(g.p.H.trip)}:null,
    locked:!!g.locked,
    pending:g.pending?{id:g.pending.id,reqId:g.pending.reqId||'',from:roundLL(g.pending.from),to:roundLL(g.pending.to),r:g.pending.r,at:g.pending.at,ride:g.pending.ride}:null,
    handledReqs:(g.handledReqs||[]).slice(-60),
    count:g.count||{},
    penalty:g.penalty||0,
    curses:pubCurses,
    banned:g.banned||[],
    vetoed:g.vetoed||[],
    traps:g.traps||[],
    trapMins:g.trapMins||0,
    curseMins:g.curseMins||0,
    clues:g.clues||[],
    logH:(g.log||[]).filter(x=>typeof x==='string'||!x.p).slice(0,100),
    asked:g.asked||0,
    last:roundLL(g.last)||null,
    patches:(g.patches||[]).slice(-20),
    bonus:over?bonusMinutes(g.over-g.seekStart):0,
    over:g.over||0,
    photoCount:(g.photos||[]).length
  };
}

// Build private Hider doc (for Hider switching devices freely — NEVER read by Seeker!)
function buildHiderDoc(g){
  if(!g)return{cleared:true,ts:Date.now(),by:CLIENT_ID};
  return{
    v:13,
    gid:g.gid||g.hideStart,
    rev:g.rev||1,
    updatedAt:g.updatedAt||Date.now(),
    by:CLIENT_ID,
    phase:g.phase,
    hideStart:g.hideStart,
    paused:g.paused||0,
    pausing:g.pausing||0,
    pauseReq:g.pauseReq||null,
    hPauseIntent:g.hPauseIntent||null,
    pauseDeclineTs:g.pauseDeclineTs||0,
    pausedTotal:g.pausedTotal||0,
    seekStart:g.seekStart||0,
    moveAt:g.moveAt||0,
    moveUntil:g.moveUntil||0,
    pH:{
      pos:roundLL(g.p.H.pos),
      from:roundLL(g.p.H.from),
      arrived:g.p.H.arrived||0,
      trip:compactTrip(g.p.H.trip),
      res:compactRes(g.p.H.res),
      metros:(g.p.H.metros||[]).slice(-40)
    },
    hide:g.hide?{...g.hide,ll:roundLL(g.hide.ll)}:null,
    zone:g.zone?{...g.zone,ll:roundLL(g.zone.ll)}:null,
    zoneR:g.zoneR||2,
    locked:!!g.locked,
    pending:g.pending||null,
    handledReqs:(g.handledReqs||[]).slice(-60),
    checkedTrapTrips:(g.checkedTrapTrips||[]).slice(-40),
    count:g.count||{},
    penalty:g.penalty||0,
    hand:g.hand||[],
    deck:g.deck||[],
    discard:g.discard||[],
    max:g.max||6,
    curses:g.curses||[],
    banned:g.banned||[],
    vetoed:g.vetoed||[],
    traps:g.traps||[],
    trapMins:g.trapMins||0,
    curseMins:g.curseMins||0,
    draw:g.draw||null,
    drawQueue:g.drawQueue||[],
    clues:g.clues||[],
    log:(g.log||[]).slice(0,120),
    asked:g.asked||0,
    trains:g.trains||0,
    bonus:g.bonus||0,
    over:g.over||0,
    gilded:g.gilded||null,
    gildPick:!!g.gildPick,
    banPick:g.banPick||0,
    free:!!g.free,
    pay:g.pay||null,
    last:roundLL(g.last)||null,
    patches:(g.patches||[]).slice(-20)
  };
}

// Build Seeker doc (written ONLY by Seeker, read by both Hider & Seeker)
function buildSeekerDocPayload(s){
  if(!s)return{cleared:true,ts:Date.now(),by:CLIENT_ID};
  return{
    v:13,
    gid:s.gid,
    rev:s.rev||1,
    updatedAt:s.updatedAt||Date.now(),
    by:CLIENT_ID,
    pos:roundLL(s.pos),
    from:roundLL(s.from),
    arrived:s.arrived||0,
    trip:compactTrip(s.trip),
    res:compactRes(s.res),
    trains:s.trains||0,
    jam:s.jam||0,
    therm:s.therm?{...s.therm,start:roundLL(s.therm.start)}:null,
    pendingReq:s.pendingReq||null,
    curseOps:s.curseOps||{},
    completedRails:(s.completedRails||[]).slice(-15),
    recentWalks:(s.recentWalks||[]).slice(-25),
    appliedPatches:(s.appliedPatches||[]).slice(-30),
    pauseIntent:s.pauseIntent||null,
    pauseDeclineTs:s.pauseDeclineTs||0,
    agreedPauseAt:s.agreedPauseAt||0,
    agreedPausing:s.agreedPausing||0,
    logS:(s.logS||[]).slice(0,100)
  };
}

// Low-level cloud write (MQTT or Firebase + BroadcastChannel mirror)
function writeSlot(slot,obj,force){
  if(!ROOM)return;
  const str=obj===null?'':JSON.stringify(obj);
  if(!force&&lastSentJson[slot]===str)return;
  lastSentJson[slot]=str;
  if(bc)try{bc.postMessage({type:'slot',slot,data:obj,from:CLIENT_ID})}catch{}
  if(CLOUD_DB){
    fbWrite(slot,obj);
  }else{
    mqttWrite(slot,str);
  }
}

function cloudPushHider(g,force){
  if(ROLE!=='H'||!ROOM)return;
  const pub=buildPubDoc(g), hid=buildHiderDoc(g);
  writeSlot('pub',pub,force);
  writeSlot('hider',hid,force);
  if(g){
    const pJson=JSON.stringify(g.photos||[]);
    if(force||lastSentJson.photos!==pJson)writeSlot('photos',{gid:g.gid||g.hideStart,list:g.photos||[],updatedAt:Date.now(),by:CLIENT_ID},true);
  }else{
    writeSlot('photos',{cleared:true,ts:Date.now(),by:CLIENT_ID},true);
  }
}
function cloudPushSeeker(sdoc,force){
  if(ROLE!=='S'||!ROOM)return;
  writeSlot('seeker',buildSeekerDocPayload(sdoc),force);
}
function cloudClearRoom(){
  if(ROLE!=='H'||!ROOM)return;
  const clr={cleared:true,ts:Date.now(),by:CLIENT_ID};
  writeSlot('pub',clr,true);
  writeSlot('hider',clr,true);
  writeSlot('seeker',clr,true);
  writeSlot('photos',clr,true);
}

function dispatchSlot(slot,data){
  if(data&&data.by===CLIENT_ID)return;
  if(slot==='presence'){
    const alive=!!(data&&data.ts&&(Date.now()-data.ts<95000));
    partnerOnline=alive;
    if(alive)partnerSeenAt=Date.now();
    updateConnUi();
    syncLobby();
    return;
  }
  if(slot==='pub'&&typeof onCloudPub==='function')onCloudPub(data);
  else if(slot==='hider'&&ROLE==='H'&&typeof onCloudHider==='function')onCloudHider(data);
  else if(slot==='seeker'&&typeof onCloudSeeker==='function')onCloudSeeker(data);
  else if(slot==='photos'&&typeof onCloudPhotos==='function')onCloudPhotos(data);
}

function markCloudChecked(){
  if(cloudChecked)return;
  cloudChecked=true;
  clearTimeout(cloudCheckTimer);
  updateConnUi();
  if(typeof onCloudReady==='function')onCloudReady();
  if(typeof render==='function')render();
}

// =========================================================================
// Backend 1: Built-in Zero-Config Cloud (MQTT-over-WSS Retained Storage)
// =========================================================================
const topicOf=slot=>`${CLOUD_PREFIX}${ROOM}/${slot}`;

function mqttWrite(slot,str){
  pendingWrites[slot]=str;
  if(mqttClient?.connected){
    try{
      mqttClient.publish(topicOf(slot),str,{retain:true,qos:1},err=>{
        if(!err&&pendingWrites[slot]===str)delete pendingWrites[slot];
      });
    }catch{}
  }
}
function mqttFlush(){
  if(!mqttClient?.connected)return;
  for(const slot of Object.keys(pendingWrites)){
    const str=pendingWrites[slot];
    try{
      mqttClient.publish(topicOf(slot),str,{retain:true,qos:1},err=>{
        if(!err&&pendingWrites[slot]===str)delete pendingWrites[slot];
      });
    }catch{}
  }
}
function mqttPublishPresence(){
  if(!mqttClient?.connected||!ROOM)return;
  try{
    mqttClient.publish(topicOf('presence/'+ROLE),JSON.stringify({ts:Date.now(),by:CLIENT_ID}),{retain:true,qos:0});
  }catch{}
}
function initMqttCloud(){
  if(typeof window.mqtt?.connect!=='function'){
    setConn('Cloud library unavailable (local only)','wait');
    markCloudChecked();
    return;
  }
  const other=ROLE==='H'?'S':'H';
  const subTopics=ROLE==='H'
    ?[topicOf('hider'),topicOf('pub'),topicOf('seeker'),topicOf('photos'),topicOf('presence/'+other)]
    :[topicOf('pub'),topicOf('seeker'),topicOf('photos'),topicOf('presence/'+other)];
  const start=()=>{
    const url=CLOUD_BROKERS[mqttBrokerIdx];
    const cid='hsgb13-'+ROLE+'-'+ROOM+'-'+CLIENT_ID;
    const c=window.mqtt.connect(url,{
      clientId:cid,
      clean:true,
      connectTimeout:6000,
      reconnectPeriod:3000,
      keepalive:25,
      will:{topic:topicOf('presence/'+ROLE),payload:'',qos:0,retain:true}
    });
    mqttClient=c;
    clearTimeout(mqttFailTimer);
    mqttFailTimer=setTimeout(()=>{
      if(!c.connected&&mqttBrokerIdx+1<CLOUD_BROKERS.length){
        try{c.end(true)}catch{}
        mqttBrokerIdx++;start();
      }
    },6500);
    c.on('connect',()=>{
      clearTimeout(mqttFailTimer);
      mqttConnected=true;
      updateConnUi();
      c.subscribe(subTopics,{qos:1},()=>{
        mqttPublishPresence();
        // Give retained messages a moment to arrive before flushing local writes (prevents overwriting a newer device!)
        setTimeout(()=>{
          markCloudChecked();
          mqttFlush();
        },700);
      });
    });
    c.on('message',(topic,buf)=>{
      const suffix=topic.slice((CLOUD_PREFIX+ROOM+'/').length);
      const raw=buf?buf.toString():'';
      if(suffix==='presence/'+other){
        let d=null;try{d=raw?JSON.parse(raw):null}catch{}
        dispatchSlot('presence',d);return;
      }
      if(!raw)return;
      try{dispatchSlot(suffix,JSON.parse(raw))}catch{}
    });
    c.on('offline',()=>{mqttConnected=false;updateConnUi()});
    c.on('close',()=>{mqttConnected=false;updateConnUi()});
    c.on('error',()=>{
      if(!c.connected&&mqttBrokerIdx+1<CLOUD_BROKERS.length){
        clearTimeout(mqttFailTimer);
        try{c.end(true)}catch{}
        mqttBrokerIdx++;start();
      }
    });
  };
  start();
  presenceTimer=setInterval(mqttPublishPresence,35000);
  const bye=()=>{
    if(mqttClient?.connected)try{mqttClient.publish(topicOf('presence/'+ROLE),'',{retain:true,qos:0})}catch{}
  };
  window.addEventListener('pagehide',bye);
  window.addEventListener('beforeunload',bye);
}

// =========================================================================
// Backend 2: Optional Permanent Firebase Realtime Database (REST + SSE)
// =========================================================================
const fbUrl=slot=>`${CLOUD_DB}/hsgb13/${encodeURIComponent(ROOM)}/${slot}.json`;

async function fbWrite(slot,obj){
  pendingWrites[slot]=obj;
  try{
    const r=await fetch(fbUrl(slot),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
    if(r.ok&&pendingWrites[slot]===obj)delete pendingWrites[slot];
    fbConnected=true;updateConnUi();
  }catch{
    fbConnected=false;updateConnUi();
  }
}
async function fbFlush(){
  for(const slot of Object.keys(pendingWrites)){
    await fbWrite(slot,pendingWrites[slot]);
  }
}
async function fbFetchAll(){
  const other=ROLE==='H'?'S':'H';
  const slots=ROLE==='H'?['hider','pub','seeker','photos','presence/'+other]:['pub','seeker','photos','presence/'+other];
  let anyOk=false;
  await Promise.all(slots.map(async s=>{
    try{
      const r=await fetch(fbUrl(s),{cache:'no-store'});
      if(!r.ok)return;
      anyOk=true;
      const d=await r.json();
      if(s.startsWith('presence/'))dispatchSlot('presence',d);
      else if(d)dispatchSlot(s,d);
    }catch{}
  }));
  fbConnected=anyOk;
  markCloudChecked();
  if(anyOk)fbFlush();
}
function fbPublishPresence(){
  if(!CLOUD_DB||!ROOM)return;
  fetch(fbUrl('presence/'+ROLE),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({ts:Date.now(),by:CLIENT_ID})}).catch(()=>{});
}
function fbWatchSlot(slot){
  try{
    const es=new EventSource(fbUrl(slot));
    const handle=e=>{
      fbConnected=true;updateConnUi();
      try{
        const msg=JSON.parse(e.data);
        if(msg&&msg.path==='/'&&msg.data!==undefined){
          if(slot.startsWith('presence/'))dispatchSlot('presence',msg.data);
          else if(msg.data)dispatchSlot(slot,msg.data);
        }else if(msg&&msg.path&&msg.path!=='/'){
          // Partial patch: refetch whole slot cleanly
          fetch(fbUrl(slot),{cache:'no-store'}).then(r=>r.json()).then(d=>{
            if(slot.startsWith('presence/'))dispatchSlot('presence',d);
            else if(d)dispatchSlot(slot,d);
          }).catch(()=>{});
        }
      }catch{}
    };
    es.addEventListener('put',handle);
    es.addEventListener('patch',handle);
    fbSources.push(es);
  }catch{}
}
function initFirebaseCloud(){
  const other=ROLE==='H'?'S':'H';
  const slots=ROLE==='H'?['hider','pub','seeker','photos','presence/'+other]:['pub','seeker','photos','presence/'+other];
  fbFetchAll().then(()=>{
    fbPublishPresence();
    slots.forEach(fbWatchSlot);
  });
  fbPollTimer=setInterval(()=>fbFetchAll(),12000);
  presenceTimer=setInterval(fbPublishPresence,35000);
}

// =========================================================================
// Public Init & Wake-Up Handling
// =========================================================================
function wakeCloud(){
  if(!ROOM)return;
  if(CLOUD_DB){
    fbFetchAll();
  }else if(mqttClient){
    if(!mqttClient.connected){try{mqttClient.reconnect()}catch{}}
    else{mqttPublishPresence();mqttFlush()}
  }
  if(typeof tick==='function')tick();
}

function initNet(){
  if($('roomCode'))$('roomCode').textContent=ROOM||'—';
  if($('copyLink'))$('copyLink').onclick=()=>{
    const qsOut=new URLSearchParams({room:ROOM});
    if(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)qsOut.set('db',CLOUD_DB);
    const url=new URL('seeker.html?'+qsOut.toString(),location.href).href;
    navigator.clipboard?.writeText(url).then(()=>{
      const b=$('copyLink');b.textContent='Copied!';setTimeout(()=>b.textContent='Copy link',1800);
    }).catch(()=>window.prompt('Share this Seeker link:',url));
  };
  if($('pubBtn')&&ROLE==='H'){
    updatePubBtn();
    $('pubBtn').onclick=()=>{
      roomMeta.pub=!roomMeta.pub;
      if(roomMeta.pub&&roomMeta.host==='Hider'){
        try{const saved=localStorage.getItem('hideseek6_name');if(saved)roomMeta.host=saved}catch{}
      }
      try{if(META_KEY)localStorage.setItem(META_KEY,JSON.stringify(roomMeta))}catch{}
      updatePubBtn();updateConnUi();syncLobby();
    };
  }
  if(!ROOM){setConn('No room','wait');markCloudChecked();return}
  if(ROLE==='H'){try{localStorage.setItem('hideseek6_last_room',ROOM)}catch{}}
  else{try{localStorage.setItem('hideseek6_last_seeker_room',ROOM)}catch{}}

  // Same-PC instant tab sync
  if(typeof BroadcastChannel==='function'){
    bc=new BroadcastChannel('hsgb-v13-'+ROOM);
    bc.onmessage=e=>{
      const d=e.data;
      if(!d||d.from===CLIENT_ID)return;
      if(d.type==='slot')dispatchSlot(d.slot,d.data);
    };
  }

  // Public lobby listing (Hider)
  if(ROLE==='H'&&typeof hostLobby==='function'){
    lobbyHost=hostLobby(ROOM,()=>({
      open:!!roomMeta.pub&&!isPartnerLive()&&!G?.over&&!G?.paused&&!G?.pausing,
      host:roomMeta.host||'Hider',
      note:roomMeta.note||'',
      phase:G?(G.phase==='hide'?'hide':'seek'):'waiting',
      hideEnd:G&&G.phase==='hide'?G.hideStart+HIDE:0,
      createdAt:roomMeta.createdAt
    }));
  }

  setConn(CLOUD_DB?'Connecting to Firebase…':'Connecting to cloud…','wait');
  cloudCheckTimer=setTimeout(markCloudChecked,2200);
  if(CLOUD_DB)initFirebaseCloud();
  else initMqttCloud();

  setInterval(updateConnUi,10000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeCloud()});
  window.addEventListener('online',wakeCloud);
  window.addEventListener('pageshow',wakeCloud);
}
