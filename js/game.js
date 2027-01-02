const marks=L.layerGroup().addTo(map);
const dot=(color,label)=>L.circleMarker([0,0],{radius:9,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindTooltip(label);
const dots={H:dot('#c8102e','Hider'),S:dot('#007a78','Seeker')};
let G=null, PUB=null, SDOC=null, PHOTOS=[], latestSeekerDoc=null;
let board=null, sel=null, drawn=0;
let lastPanelHtml='', lastLogHtml='', panelTouching=false, touchTimer=null, pendingRender=false;
const route=L.layerGroup().addTo(map);
const active=()=>G.phase==='carry'||G.phase==='hide'||G.moveUntil?'H':'S';
const hiding=()=>G.phase==='hide'||G.moveUntil>0;

// Merged chronological log (Hider + Seeker entries, private Hider entries hidden from Seeker)
function mergedLog(){
  const raw=[];
  const seen=new Set();
  const push=item=>{
    if(!item)return;
    if(typeof item==='string'){raw.push({id:'',ts:0,t:item});return}
    if(ROLE==='S'&&item.p)return;
    if(item.id&&seen.has(item.id))return;
    if(item.id)seen.add(item.id);
    raw.push(item);
  };
  if(ROLE==='H'){
    (G?.log||[]).forEach(push);
    (latestSeekerDoc?.logS||[]).forEach(push);
  }else{
    (PUB?.logH||[]).forEach(push);
    (SDOC?.logS||[]).forEach(push);
  }
  raw.sort((a,b)=>(b.ts||0)-(a.ts||0));
  return raw.slice(0,140);
}

// =========================================================================
// Persistence & Cloud Split-State Synchronization
// =========================================================================
function adoptSeekerSnap(sdoc,snap){
  if(!sdoc||!snap||!Array.isArray(snap.pos))return false;
  sdoc.rev=Math.max(sdoc.rev||1,snap.rev||1);
  sdoc.updatedAt=Math.max(sdoc.updatedAt||0,snap.updatedAt||utcNow());
  sdoc.pos=snap.pos;
  sdoc.from=snap.from||null;
  sdoc.walkFrom=snap.walkFrom||null;
  sdoc.arrived=snap.arrived||0;
  sdoc.trip=snap.trip?JSON.parse(JSON.stringify(snap.trip)):null;
  sdoc.res=snap.res?JSON.parse(JSON.stringify(snap.res)):[];
  sdoc.trains=Math.max(sdoc.trains||0,snap.trains||0);
  sdoc.jam=snap.jam||0;
  sdoc.therm=snap.therm?JSON.parse(JSON.stringify(snap.therm)):null;
  if(snap.curseOps&&Object.keys(snap.curseOps).length)sdoc.curseOps=JSON.parse(JSON.stringify(snap.curseOps));
  if(snap.completedRails?.length)sdoc.completedRails=JSON.parse(JSON.stringify(snap.completedRails));
  if(snap.sprungTraps?.length)sdoc.sprungTraps=JSON.parse(JSON.stringify(snap.sprungTraps));
  if(snap.recentWalks?.length)sdoc.recentWalks=JSON.parse(JSON.stringify(snap.recentWalks));
  if(snap.appliedPatches?.length)sdoc.appliedPatches=[...new Set([...(sdoc.appliedPatches||[]),...snap.appliedPatches])];
  if(!sdoc.sAuth&&snap.sAuth)sdoc.sAuth=snap.sAuth;
  return true;
}
function snapshotFromSeekerDoc(sdoc){
  if(!sdoc||!Array.isArray(sdoc.pos))return null;
  return{
    rev:sdoc.rev||1,
    updatedAt:sdoc.updatedAt||utcNow(),
    pos:roundLL(sdoc.pos),
    from:roundLL(sdoc.from)||null,
    walkFrom:roundLL(sdoc.walkFrom)||null,
    arrived:sdoc.arrived||0,
    trip:compactTrip(sdoc.trip),
    res:compactRes(sdoc.res),
    trains:sdoc.trains||0,
    jam:sdoc.jam||0,
    therm:sdoc.therm?{...sdoc.therm,start:roundLL(sdoc.therm.start)}:null,
    curseOps:sdoc.curseOps?JSON.parse(JSON.stringify(sdoc.curseOps)):{},
    completedRails:(sdoc.completedRails||[]).slice(-10),
    sprungTraps:(sdoc.sprungTraps||[]).slice(-15),
    recentWalks:(sdoc.recentWalks||[]).slice(-10),
    appliedPatches:(sdoc.appliedPatches||[]).slice(-30),
    sAuth:sdoc.sAuth||null
  };
}
function makeSeekerDoc(gid){
  const st0=typeof startStation==='function'?startStation():S.KGX;
  const doc={
    v:13,gid,rev:1,updatedAt:utcNow(),
    pos:st0.ll,from:null,walkFrom:null,arrived:0,trip:null,res:[],
    trains:0,jam:0,therm:null,pendingReq:null,voidedReqs:[],
    curseOps:{},completedRails:[],sprungTraps:[],recentWalks:[],appliedPatches:[],
    pauseIntent:null,pauseDeclineTs:0,agreedPauseAt:0,agreedPausing:0,
    speedIntent:null,speedDeclineTs:0,
    releaseReq:null,rematch:null,
    logS:[]
  };
  if(PUB&&PUB.gid===gid&&PUB.seekerSnap&&Array.isArray(PUB.seekerSnap.pos)){
    adoptSeekerSnap(doc,PUB.seekerSnap);
  }
  return doc;
}

function save(force){
  if(ROLE!=='H')return;
  if(G){
    G.rev=(G.rev||0)+1;
    G.updatedAt=utcNow();
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(G))}catch{}
  }else{
    try{localStorage.removeItem(SAVE_KEY)}catch{}
  }
  cloudPushHider(G,force);
}
function pushLogH(t,priv,ts){
  if(ROLE!=='H'||!G)return;
  G.log.unshift(logEntry(t,priv,ts));
  if(G.log.length>150)G.log.length=150;
}
function log(t,priv,ts){
  if(ROLE!=='H'||!G)return;
  pushLogH(t,priv,ts);
  save();
}

function persistSeekerCache(){
  if(ROLE!=='S')return;
  try{
    if(SDOC)localStorage.setItem(SAVE_KEY,JSON.stringify(SDOC));
    else localStorage.removeItem(SAVE_KEY);
    if(PUB)localStorage.setItem(SAVE_KEY+'_pub',JSON.stringify(PUB));
    else localStorage.removeItem(SAVE_KEY+'_pub');
    if(PHOTOS?.length)localStorage.setItem(SAVE_KEY+'_photos',JSON.stringify(PHOTOS));
  }catch{}
}
function seekerMutate(fn,logMsg,opts={}){
  if(ROLE!=='S'||!SDOC||seekerBlocked())return;
  if(fn)fn(SDOC);
  if(logMsg){
    (SDOC.logS||=[]).unshift(logEntry(logMsg,false));
    if(SDOC.logS.length>120)SDOC.logS.length=120;
  }
  SDOC.rev=(SDOC.rev||0)+1;
  SDOC.updatedAt=utcNow();
  persistSeekerCache();
  cloudPushSeeker(SDOC,!!opts.force);
  G=buildSeekerG();
  if(!opts.noRender)render();
}
function seekerCurseOp(cid,fn,logMsg){
  seekerMutate(s=>{
    if(!s.curseOps)s.curseOps={};
    const op=s.curseOps[cid]||(s.curseOps[cid]={});
    fn(op);
    op.updatedAt=utcNow();
  },logMsg);
}

// Overlay Seeker's local curse ops onto public curses so Seeker can resolve curses while Hider is offline
function effectiveSeekerCurses(pubCurses,curseOps){
  const out=[];
  const mCur=(PUB?.mode||G?.mode)||'GB';
  for(const c of (pubCurses||[])){
    if(mCur==='GB'&&typeof VALID_CURSES!=='undefined'&&!VALID_CURSES.has(c?.name))continue;
    const cid=c.cid||c.name, op=curseOps?.[cid];
    if(op?.cleared)continue;
    const copy={...c};
    if(op){
      if(op.retryAt!==undefined)copy.retryAt=op.retryAt;
      if(op.tries)copy.tries=Math.max(copy.tries||0,op.tries);
      if(op.voidLeft!==undefined)copy.voidLeft=Math.min(copy.voidLeft||0,op.voidLeft);
      if(op.hang&&copy.hang)copy.hang={...copy.hang,...op.hang};
      if(op.bridgeOk){copy.bridgeOk=true;copy.bridgeAt=op.bridgeAt}
      if(op.grassOk){copy.grassOk=true;copy.grassAt=op.grassAt}
      if(op.mtaStayed!==undefined)copy.mtaStayed=Math.max(copy.mtaStayed||0,op.mtaStayed);
      if(op.mtaArrived!==undefined)copy.mtaArrived=op.mtaArrived;
      if(op.longshotGuess)copy.guess=op.longshotGuess;
      if(op.frozenUntil)copy.frozenUntil=Math.max(copy.frozenUntil||0,op.frozenUntil);
      if(op.fogAtJunction!==undefined)copy.fogAtJunction=op.fogAtJunction;
      if(op.freewheel!==undefined)copy.freewheel=Math.min(copy.freewheel||0,op.freewheel);
      if(op.chasm!==undefined)copy.chasm=Math.min(copy.chasm||0,op.chasm);
      if(op.disabledCat)copy.disabledCat=op.disabledCat;
      if(op.osmOk!==undefined){copy.osmOk=op.osmOk;copy.osmAt=op.osmAt}
      if(op.ransom&&copy.ransom)copy.ransom={...copy.ransom,...op.ransom};
      if(op.eggDropped)copy.eggDropped=true;
    }
    out.push(copy);
  }
  return out;
}

// Compute unified pause request indicator from both players' independent intents
function computePauseReq(paused,hIntent,sIntent){
  const want=paused?'resume':'pause';
  const hWants=hIntent?.kind===want;
  const sWants=sIntent?.kind===want;
  if(hWants&&!sWants)return'H';
  if(sWants&&!hWants)return'S';
  if(hWants&&sWants)return(hIntent.ts||0)<=(sIntent.ts||0)?'H':'S';
  return null;
}
function computeSpeedReq(curSpeed,hIntent,sIntent){
  const hSpd=hIntent?.speed&&hIntent.speed!==curSpeed?hIntent.speed:0;
  const sSpd=sIntent?.speed&&sIntent.speed!==curSpeed?sIntent.speed:0;
  if(!hSpd&&!sSpd)return null;
  if(hSpd&&sSpd){
    if(hSpd===sSpd)return{who:'BOTH',speed:hSpd};
    return(hIntent.ts||0)>=(sIntent.ts||0)?{who:'H',speed:hSpd}:{who:'S',speed:sSpd};
  }
  return hSpd?{who:'H',speed:hSpd}:{who:'S',speed:sSpd};
}

const trapKey=t=>t?.id||`${t?.c}_${t?.at}`;
function trapLogEntry(tk,stName,mins,hitAt){
  return{id:'trap_'+tk,ts:hitAt,t:`${uk(hitAt)} A time trap at ${stName} was sprung: +${mins} min.`};
}
// Exact moment (<= upToMs) a rail trip passes within 250 m of or stops at a trapped station, after trap.at & departure.
function findRailTrapHit(path,dep,anchors,trap,upToMs){
  if(!path?.length||!trap)return null;
  const st=activeStations().find(x=>x.c===trap.c);
  if(!st?.ll)return null;
  const at=st.ll, minT=Math.max(trap.at||0,dep||0);
  if(upToMs<minT)return null;
  const pts=[];
  for(let i=0;i<path.length;i++){
    const p=path[i];
    if(p.t<=upToMs)pts.push(p);
    else{
      if(i>0&&path[i-1].t<upToMs){
        const a=path[i-1], f=(upToMs-a.t)/(p.t-a.t);
        pts.push({ll:[a.ll[0]+(p.ll[0]-a.ll[0])*f,a.ll[1]+(p.ll[1]-a.ll[1])*f],t:upToMs});
      }
      break;
    }
  }
  const cosL=Math.cos(at[0]*Math.PI/180), kx=111.32*cosL;
  for(let i=1;i<pts.length;i++){
    const p0=pts[i-1], p1=pts[i];
    if(p1.t<minT)continue;
    const ax=(p0.ll[1]-at[1])*kx, ay=(p0.ll[0]-at[0])*111.32;
    const bx=(p1.ll[1]-at[1])*kx, by=(p1.ll[0]-at[0])*111.32;
    const dx=bx-ax, dy=by-ay;
    const u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
    const d=Math.hypot(ax+u*dx,ay+u*dy);
    if(d<=0.25){
      const hitT=Math.round(p0.t+(p1.t-p0.t)*u);
      if(hitT>=minT&&hitT<=upToMs)return{t:hitT,st};
    }
  }
  for(const a of (anchors||[])){
    if(a.t>=minT&&a.t<=upToMs&&km(a.ll,at)<=0.35)return{t:a.t,st};
  }
  return null;
}
function springHiderTrap(trap,hitAt,stName){
  const tk=trapKey(trap);
  if(!G.sprungTrapIds)G.sprungTrapIds=[];
  if(G.sprungTrapIds.includes(tk))return false;
  G.sprungTrapIds.push(tk);
  const mins=Math.max(0,Math.floor((hitAt-trap.at)/360000));
  G.trapMins=(G.trapMins||0)+mins;
  G.log.unshift(trapLogEntry(tk,stName||trap.c,mins,hitAt));
  if(G.log.length>150)G.log.length=150;
  return true;
}
function checkHiderTrapsOnPath(path,dep,anchors,upToMs){
  if(!G?.traps?.length||!path?.length)return false;
  let hitAny=false;
  G.traps=G.traps.filter(trap=>{
    const hit=findRailTrapHit(path,dep,anchors,trap,upToMs);
    if(!hit)return true;
    springHiderTrap(trap,hit.t,hit.st.n);
    hitAny=true;return false;
  });
  return hitAny;
}
function checkSeekerTrapsOnTrip(s,tr,upToMs){
  if(!s||!tr||tr.kind!=='rail'||!PUB?.traps?.length)return false;
  const already=new Set([...(s.sprungTraps||[]).map(x=>x.tk),...(PUB.sprungTrapIds||[])]);
  let hitAny=false;
  for(const trap of PUB.traps){
    const tk=trapKey(trap);
    if(already.has(tk))continue;
    const hit=findRailTrapHit(tr.path,tr.dep||0,tr.anchors,trap,upToMs);
    if(!hit)continue;
    const mins=Math.max(0,Math.floor((hit.t-trap.at)/360000));
    (s.sprungTraps||(s.sprungTraps=[])).push({tk,c:trap.c,at:trap.at,hitAt:hit.t,mins});
    (s.logS||(s.logS=[])).unshift(trapLogEntry(tk,hit.st.n,mins,hit.t));
    already.add(tk);hitAny=true;
  }
  return hitAny;
}
function buildSeekerG(){
  if(!PUB||PUB.cleared)return null;
  const s=(SDOC&&SDOC.gid===PUB.gid)?SDOC:makeSeekerDoc(PUB.gid);
  const handled=new Set(PUB.handledReqs||[]);
  const localPending=s.pendingReq&&!handled.has(s.pendingReq.reqId)?s.pendingReq:null;
  const effectivePaused=PUB.paused||(s.agreedPauseAt&&!s.agreedPausing?s.agreedPauseAt:0);
  const effectivePausing=PUB.paused?0:(PUB.pausing||s.agreedPausing||0);
  const pauseReq=effectivePausing?null:computePauseReq(!!effectivePaused,PUB.hPauseIntent,s.pauseIntent);
  const carryP=PUB.phase==='carry'&&PUB.carryPos?{pos:PUB.carryPos.pos,from:null,arrived:0,trip:PUB.carryPos.trip||null,res:[]}:null;
  const pS=carryP||{pos:s.pos,from:s.from,walkFrom:s.walkFrom||null,arrived:s.arrived,trip:s.trip,res:s.res||[]};
  const pMap=PUB.over&&PUB.hPosOver?{H:PUB.hPosOver,S:pS}:(carryP?{H:carryP,S:pS}:{S:pS});
  return{
    mode:PUB.mode||'GB',
    startCode:PUB.startCode||'',
    startSpot:PUB.startSpot||null,
    carryStart:PUB.carryStart||0,
    releasedAt:PUB.releasedAt||0,
    round:PUB.round||1,
    rematch:PUB.rematch||null,
    releaseReq:s.releaseReq||null,
    gid:PUB.gid,
    phase:PUB.phase,
    hideStart:PUB.hideStart,
    hideDur:Math.min(HIDE,Math.max(1800000,Number(PUB.hideDur)||HIDE)),
    paused:effectivePaused,
    pausedReal:PUB.pausedReal||0,
    pausing:effectivePausing,
    pauseReq,
    pausedTotal:PUB.pausedTotal||0,
    speed:gameSpeed(PUB),
    timetableOnly:!!PUB.timetableOnly,
    speedBaseReal:PUB.speedBaseReal||0,
    speedBaseGame:PUB.speedBaseGame||0,
    hSpeedIntent:PUB.hSpeedIntent||null,
    sSpeedIntent:s.speedIntent||null,
    speedReq:computeSpeedReq(gameSpeed(PUB),PUB.hSpeedIntent,s.speedIntent),
    seekStart:PUB.seekStart||0,
    moveAt:PUB.moveAt||0,
    moveUntil:PUB.moveUntil||0,
    moveReveals:PUB.moveReveals||[],
    p:pMap,
    hide:PUB.over?PUB.hidePublic:null,
    locked:!!PUB.locked,
    pending:PUB.pending||localPending,
    count:PUB.count||{},
    penalty:PUB.penalty||0,
    curses:effectiveSeekerCurses(PUB.curses,s.curseOps),
    banned:PUB.banned||[],
    vetoed:[...new Set([...(PUB.vetoed||[]),...(s.voidedReqs||[]).map(x=>x.id)])],
    traps:(PUB.traps||[]).filter(t=>{const tk=trapKey(t);return!(PUB.sprungTrapIds||[]).includes(tk)&&!(s.sprungTraps||[]).some(x=>x.tk===tk)}),
    trapMins:(PUB.trapMins||0)+(s.sprungTraps||[]).filter(x=>!(PUB.sprungTrapIds||[]).includes(x.tk)).reduce((a,x)=>a+(x.mins||0),0),
    curseMins:PUB.curseMins||0,
    jam:s.jam||0,
    therm:s.therm||null,
    photos:PHOTOS||[],
    clues:PUB.clues||[],
    log:mergedLog(),
    asked:PUB.asked||0,
    trains:s.trains||0,
    last:PUB.last||null,
    bonus:PUB.bonus||0,
    over:PUB.over||0
  };
}

// Apply Hider-originated cross-player patches (resume clock shift, Express Route, pauseCut) to Seeker doc once each
function applyPatchesToSeekerDoc(sdoc,patches){
  if(!sdoc||!patches?.length)return false;
  if(!sdoc.appliedPatches)sdoc.appliedPatches=[];
  let changed=false;
  for(const pt of patches){
    if(!pt?.pid||sdoc.appliedPatches.includes(pt.pid))continue;
    sdoc.appliedPatches.push(pt.pid);
    changed=true;
    if(pt.type==='shift'&&pt.dt){
      const dt=pt.dt, now=pt.now||utcNow();
      if(sdoc.arrived)sdoc.arrived+=dt;
      if(sdoc.jam)sdoc.jam+=dt;
      if(sdoc.trip)shiftTrip(sdoc.trip,dt);
      if(sdoc.res?.length){
        sdoc.res=sdoc.res.filter(r=>{
          if(r.dep<=now){
            (sdoc.logS||=[]).unshift(logEntry(`Seeker’s booked ${uk(r.dep)} from ${r.fromName} to ${r.label} expired while paused.`,false));
            return false;
          }
          return true;
        });
      }
      if(sdoc.curseOps){
        for(const cid in sdoc.curseOps){
          const op=sdoc.curseOps[cid];
          if(op.retryAt)op.retryAt+=dt;
          if(op.frozenUntil)op.frozenUntil+=dt;
          if(op.mtaArrived)op.mtaArrived+=dt;
          if(op.hang?.retryAt)op.hang.retryAt+=dt;
        }
      }
      sdoc.agreedPauseAt=0;sdoc.agreedPausing=0;sdoc.pauseIntent=null;
    }else if((pt.type==='express'||pt.type==='uturn')&&sdoc.trip&&sdoc.trip.id===pt.tripId){
      sdoc.trip.anchors=pt.anchors;
      sdoc.trip.label=pt.label;
      sdoc.trip.path=sdoc.trip.geom?.length?[...sdoc.trip.lead,...timed(sdoc.trip.geom,pt.anchors)]:[...sdoc.trip.lead,...pt.anchors];
    }else if(pt.type==='pauseCut'){
      prepareSeekerTripForPause(sdoc,pt.at||utcNow());
    }else if(pt.type==='resumeVirtual'){
      sdoc.agreedPauseAt=0;sdoc.agreedPausing=0;sdoc.pauseIntent=null;
    }else if((pt.type==='release'||pt.type==='relocateSeeker')&&pt.pos){
      sdoc.pos=pt.pos;sdoc.from=null;sdoc.walkFrom=null;sdoc.arrived=pt.at||nowMs();sdoc.trip=null;sdoc.res=[];
    }
  }
  return changed;
}

// Apply any unapplied Hider patches to a cloned Seeker snapshot (used on Hider side until Seeker syncs back)
function applyPendingPatchesPreview(sSnap,appliedSet,patches){
  const out=JSON.parse(JSON.stringify(sSnap));
  for(const pt of (patches||[])){
    if(!pt?.pid||appliedSet.has(pt.pid))continue;
    if(pt.type==='shift'&&pt.dt){
      if(out.arrived)out.arrived+=pt.dt;
      if(out.jam)out.jam+=pt.dt;
      if(out.trip)shiftTrip(out.trip,pt.dt);
    }else if((pt.type==='express'||pt.type==='uturn')&&out.trip&&out.trip.id===pt.tripId){
      out.trip.anchors=pt.anchors;out.trip.label=pt.label;
      out.trip.path=[...out.trip.lead,...pt.anchors];
    }else if(pt.type==='pauseCut'){
      prepareSeekerTripForPause(out,pt.at||utcNow());
    }else if(pt.type==='resumeVirtual'){
      out.agreedPauseAt=0;out.agreedPausing=0;out.pauseIntent=null;
    }else if((pt.type==='release'||pt.type==='relocateSeeker')&&pt.pos){
      out.pos=pt.pos;out.from=null;out.walkFrom=null;out.arrived=pt.at||nowMs();out.trip=null;out.res=[];
    }
  }
  return out;
}

// Cloud callbacks
function onCloudHider(doc){
  if(ROLE!=='H'||!doc)return;
  if(doc.cleared){
    if(G&&doc.ts>(G.updatedAt||0)){
      G=null;latestSeekerDoc=null;board=sel=peek=boardAt=null;
      try{localStorage.removeItem(SAVE_KEY)}catch{}
      marks.clearLayers();route.clearLayers();live.clearLayers();preview.clearLayers();drawn=0;
      dots.H.remove();dots.S.remove();map.closePopup();
      render();
    }
    return;
  }
  const curGid=G?(G.gid||G.hideStart):0;
  const shouldAdopt=!G||doc.gid!==curGid||(doc.rev||0)>(G.rev||0)||((doc.rev||0)===(G.rev||0)&&(doc.updatedAt||0)>(G.updatedAt||0));
  if(!shouldAdopt)return;
  const prevPhotos=G?.gid===doc.gid?(G.photos||[]):PHOTOS;
  const docS=doc.pS||(doc.seekerSnap?.pos?{pos:doc.seekerSnap.pos,from:doc.seekerSnap.from||null,arrived:doc.seekerSnap.arrived||0,trip:doc.seekerSnap.trip||null,res:doc.seekerSnap.res||[]}:null);
  const st0Fallback=(doc.mode==='NYC'&&typeof NYC_HUBS!=='undefined'?(NYC_HUBS[doc.startCode]||NYC_HUBS.GCT):doc.mode==='JP'&&typeof JP_HUBS!=='undefined'?(JP_HUBS[doc.startCode]||JP_HUBS.TYO):(doc.mode==='CH'?(CH_HUBS[doc.startCode]||CH_HUBS.LZ):S.KGX)).ll;
  const sameG=G?.gid===doc.gid;
  const prevS=(sameG&&G.p?.S&&(!docS||(G.seekerRev||0)>=(doc.seekerRev||0)))?G.p.S:(docS||{pos:st0Fallback,trip:null,res:[]});
  const keepSnap=(sameG&&G.seekerSnap&&(G.seekerRev||0)>(doc.seekerRev||0))?G.seekerSnap:(doc.seekerSnap||null);
  const keepSRev=Math.max(sameG?(G.seekerRev||0):0,doc.seekerRev||0,keepSnap?.rev||0);
  G={
    mode:doc.mode||'GB',
    startCode:doc.startCode||'',
    startSpot:doc.startSpot||null,
    carryStart:doc.carryStart||0,
    releasedAt:doc.releasedAt||0,
    round:doc.round||1,
    rematch:doc.rematch||null,
    coins:doc.coins||0,
    shopMins:doc.shopMins||0,
    doubleNext:!!doc.doubleNext,
    gid:doc.gid,
    rev:doc.rev||1,
    updatedAt:doc.updatedAt||utcNow(),
    phase:doc.phase,
    hideStart:doc.hideStart,
    hideDur:Math.min(HIDE,Math.max(1800000,Number(doc.hideDur)||HIDE)),
    paused:doc.paused||0,
    pausedReal:doc.pausedReal||0,
    pausing:doc.pausing||0,
    pauseReq:doc.pauseReq||null,
    hPauseIntent:doc.hPauseIntent||null,
    pauseDeclineTs:doc.pauseDeclineTs||0,
    pausedTotal:doc.pausedTotal||0,
    speed:gameSpeed(doc),
    timetableOnly:!!doc.timetableOnly,
    speedBaseReal:doc.speedBaseReal||0,
    speedBaseGame:doc.speedBaseGame||0,
    hSpeedIntent:doc.hSpeedIntent||null,
    speedDeclineTs:doc.speedDeclineTs||0,
    seekStart:doc.seekStart||0,
    moveAt:doc.moveAt||0,
    moveUntil:doc.moveUntil||0,
    movedAt:doc.movedAt||0,
    moveReveals:doc.moveReveals||[],
    clueHPos:doc.clueHPos||{},
    p:{H:doc.pH||{pos:S.KGX.ll,trip:null,res:[],metros:[],ports:[]},S:prevS},
    hide:doc.hide||null,
    zone:doc.zone||null,
    zoneR:doc.zoneR||2,
    locked:!!doc.locked,
    pending:doc.pending||null,
    handledReqs:doc.handledReqs||[],
    checkedTrapTrips:doc.checkedTrapTrips||[],
    count:doc.count||{},
    penalty:doc.penalty||0,
    hand:doc.hand||[],
    deck:doc.deck||newDeck(),
    discard:doc.discard||[],
    max:doc.max||6,
    curses:doc.curses||[],
    banned:doc.banned||[],
    vetoed:doc.vetoed||[],
    traps:doc.traps||[],
    sprungTrapIds:doc.sprungTrapIds||[],
    trapMins:doc.trapMins||0,
    curseMins:doc.curseMins||0,
    jam:sameG?(G.jam||doc.jam||0):(doc.jam||0),
    draw:doc.draw||null,
    drawQueue:doc.drawQueue||[],
    therm:sameG?(G.therm||doc.therm||null):(doc.therm||null),
    photos:prevPhotos||[],
    clues:doc.clues||[],
    log:doc.log||[],
    asked:doc.asked||0,
    trains:doc.trains||0,
    bonus:doc.bonus||0,
    over:doc.over||0,
    gilded:doc.gilded||null,
    gildPick:!!doc.gildPick,
    banPick:doc.banPick||0,
    banCats:doc.banCats||[],
    lastEndgame:!!doc.lastEndgame,
    touristPick:doc.touristPick||null,
    mtaPick:doc.mtaPick||null,
    frozenDotPick:doc.frozenDotPick||null,
    emptyMindPick:doc.emptyMindPick||0,
    noDraws:!!doc.noDraws,
    free:!!doc.free,
    pay:doc.pay||null,
    last:doc.last||null,
    seekerKey:doc.seekerKey||null,
    seekerResetAt:doc.seekerResetAt||0,
    seekerRev:keepSRev,
    seekerSnap:keepSnap,
    patches:doc.patches||[]
  };
  const migratedCurses=typeof migrateLegacyCurses==='function'&&migrateLegacyCurses(G);
  repairHidingZone();
  if(migratedCurses)save();
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(G))}catch{}
  if(latestSeekerDoc&&latestSeekerDoc.gid===G.gid)mergeSeekerIntoHider(latestSeekerDoc);
  syncLobby();
  render();
  if(G.over)summary();
}

function onCloudPub(doc){
  if(!doc)return;
  if(ROLE==='H'){
    const active=!doc.cleared&&!!doc.gid;
    if(active!==seenActivePub){
      seenActivePub=active;
      if(!G&&active)hiderLocked=true;
      updatePinBtn();
      if(!G)render(true);
    }
    return;
  }
  if(doc.cleared){
    PUB=null;SDOC=null;G=null;PHOTOS=[];sel=null;
    resetSeekerAuthState();
    persistSeekerCache();
    marks.clearLayers();route.clearLayers();live.clearLayers();preview.clearLayers();drawn=0;
    dots.H.remove();dots.S.remove();map.closePopup();
    const d=$('dlg');if(d?.open)d.close();
    render();return;
  }
  const sameGame=PUB&&PUB.gid===doc.gid;
  if(sameGame&&((doc.rev||0)<(PUB.rev||0)||((doc.rev||0)===(PUB.rev||0)&&(doc.updatedAt||0)<=(PUB.updatedAt||0))))return;
  const wasOver=!!G?.over, wasPaused=!!G?.paused, wasPausing=!!G?.pausing, wasSpeed=gameSpeed(G), wasTT=isTimetableOnly(G);
  const prevGid=G?.gid||0;
  PUB=doc;
  if(!sameGame&&prevGid&&prevGid!==PUB.gid){
    resetSeekerAuthState();
    hadLocalSdoc=false;
  }
  // If Hider authorized a Seeker PIN reset, clear stale pre-reset lock so Seeker can set a fresh PIN while keeping progress
  if(PUB.seekerResetAt&&!PUB.seekerPubJwk&&hasWebCrypto){
    if(seekerAuth&&(seekerAuth.createdAt||0)<PUB.seekerResetAt){
      if(SDOC)pendingSeekerDoc=SDOC;
      seekerAuth=null;seekerPrivKey=null;seekerPubJwk=null;seekerClaimed=false;seekerLocked=false;pendingSeekerAuth=null;
      seekerPinErr='';updatePinBtn();
    }else if(pendingSeekerAuth&&(pendingSeekerAuth.createdAt||0)<PUB.seekerResetAt){
      pendingSeekerAuth=null;seekerLocked=false;seekerClaimed=false;seekerPinErr='';updatePinBtn();
    }
  }
  // Mirror Seeker's encrypted auth bundle from PUB if MQTT evicted the `seeker` retained slot during a long pause
  if(!pendingSeekerAuth&&PUB.seekerSnap?.sAuth?.pubJwk&&(!PUB.seekerResetAt||(PUB.seekerSnap.sAuth.createdAt||0)>=PUB.seekerResetAt)){
    pendingSeekerAuth=PUB.seekerSnap.sAuth;
  }
  // If Hider already anchored a Seeker public key and this device doesn't hold its private key, lock immediately!
  if(PUB.seekerPubJwk&&hasWebCrypto&&(!seekerClaimed||!samePubJwk(seekerPubJwk,PUB.seekerPubJwk))){
    seekerClaimed=false;seekerPrivKey=null;seekerLocked=true;
    updatePinBtn();
    const useAuth=(pendingSeekerAuth&&samePubJwk(pendingSeekerAuth.pubJwk,PUB.seekerPubJwk))?pendingSeekerAuth:((PUB.seekerSnap?.sAuth&&samePubJwk(PUB.seekerSnap.sAuth.pubJwk,PUB.seekerPubJwk))?PUB.seekerSnap.sAuth:null);
    if(useAuth){
      pendingSeekerAuth=useAuth;
      if(SEEKER_PIN){unlockSeekerWithPin(SEEKER_PIN,useAuth,{silent:true});return}
      if(MASTER_KEY&&useAuth.rec&&!isManualLocked()){unlockSeekerWithPin(MASTER_KEY,useAuth,{silent:true});return}
    }
    G=buildSeekerG();
    render(true);
    return;
  }
  let sChanged=false;
  if(seekerClaimed&&!seekerLocked){
    if(!SDOC||SDOC.gid!==PUB.gid){
      SDOC=makeSeekerDoc(PUB.gid);
      sChanged=true;
    }else if(PUB.seekerSnap?.pos&&(PUB.seekerSnap.rev||0)>(SDOC.rev||0)){
      adoptSeekerSnap(SDOC,PUB.seekerSnap);
      sChanged=true;
    }
    if(applyPatchesToSeekerDoc(SDOC,PUB.patches))sChanged=true;
    if(SDOC.pendingReq&&(PUB.handledReqs||[]).includes(SDOC.pendingReq.reqId)){
      SDOC.pendingReq=null;sChanged=true;
    }
    if(PUB.phase!=='carry'&&SDOC.releaseReq){
      SDOC.releaseReq=null;sChanged=true;
    }
    if(PUB.paused&&SDOC.pauseIntent?.kind==='pause'){SDOC.pauseIntent=null;SDOC.agreedPausing=0;SDOC.agreedPauseAt=0;sChanged=true}
    if(!PUB.paused&&!PUB.pausing&&SDOC.pauseIntent?.kind==='resume'){SDOC.pauseIntent=null;SDOC.agreedPauseAt=0;sChanged=true}
    if(PUB.pauseDeclineTs&&SDOC.pauseIntent&&PUB.pauseDeclineTs>(SDOC.pauseIntent.ts||0)){
      SDOC.pauseIntent=null;SDOC.agreedPauseAt=0;SDOC.agreedPausing=0;sChanged=true;
    }
    if(SDOC.speedIntent&&(SDOC.speedIntent.speed===gameSpeed(PUB)||(PUB.speedDeclineTs&&PUB.speedDeclineTs>(SDOC.speedIntent.ts||0)))){
      SDOC.speedIntent=null;sChanged=true;
    }
    if(SDOC.sprungTraps?.length&&PUB.sprungTrapIds?.length){
      const pubSp=new Set(PUB.sprungTrapIds);
      const kept=SDOC.sprungTraps.filter(x=>!pubSp.has(x.tk));
      if(kept.length!==SDOC.sprungTraps.length){SDOC.sprungTraps=kept;sChanged=true}
    }
    const activeCids=new Set((PUB.curses||[]).map(c=>c.cid||c.name));
    if(SDOC.curseOps){
      for(const cid of Object.keys(SDOC.curseOps)){
        if(!activeCids.has(cid)){delete SDOC.curseOps[cid];sChanged=true}
      }
    }
  }
  G=buildSeekerG();
  if(!sameGame||prevGid!==G.gid||G.clues.length<drawn){
    marks.clearLayers();drawn=0;sel=null;
    const d=$('dlg');if(d?.open&&!G.over)d.close();
  }
  if((G.paused&&!wasPaused)||(G.pausing&&!wasPausing)){sel=board=null;map.closePopup();highlight();preview.clearLayers()}
  if((!G.paused&&wasPaused)||gameSpeed(G)!==wasSpeed||isTimetableOnly(G)!==wasTT){board=sel=boardAt=null}
  if(seekerClaimed&&!seekerLocked){
    persistSeekerCache();
    if(sChanged){
      SDOC.rev=(SDOC.rev||0)+1;SDOC.updatedAt=utcNow();
      persistSeekerCache();
      cloudPushSeeker(SDOC);
    }
  }else if(cloudChecked){
    checkSeekerCloudUpgrade();
  }
  render();
  if(G.over&&(!wasOver||$('dlg')?.open))summary();
}

function onCloudSeeker(sdoc){
  if(!sdoc||sdoc.cleared)return;
  if(ROLE==='S'){
    // Cross-device sync for Seeker switching phones/laptops
    if(PUB&&sdoc.gid!==PUB.gid)return;
    if(SDOC&&SDOC.gid===sdoc.gid&&(sdoc.rev||0)<=(SDOC.rev||0))return;
    SDOC=sdoc;
    if(PUB)applyPatchesToSeekerDoc(SDOC,PUB.patches);
    persistSeekerCache();
    G=buildSeekerG();
    render();
    return;
  }
  // Hider receives Seeker cloud updates (live or after being offline!)
  if(latestSeekerDoc&&latestSeekerDoc.gid===sdoc.gid&&((sdoc.rev||0)<(latestSeekerDoc.rev||0)||((sdoc.rev||0)===(latestSeekerDoc.rev||0)&&(sdoc.updatedAt||0)<=(latestSeekerDoc.updatedAt||0))))return;
  latestSeekerDoc=sdoc;
  if(!G||sdoc.gid!==(G.gid||G.hideStart))return;
  mergeSeekerIntoHider(sdoc);
}

function onCloudPhotos(pdoc){
  if(!pdoc||pdoc.cleared)return;
  const list=pdoc.list||[];
  if(ROLE==='H'){
    if(G&&pdoc.gid===(G.gid||G.hideStart)&&list.length>(G.photos||[]).length){
      G.photos=list;
      try{localStorage.setItem(SAVE_KEY,JSON.stringify(G))}catch{}
      render();
    }
  }else{
    if(!PUB||pdoc.gid===PUB.gid){
      PHOTOS=list;
      persistSeekerCache();
      if(G){G=buildSeekerG();render()}
    }
  }
}
function onCloudReady(force){
  if(ROLE==='H'&&G&&!hiderLocked){
    cloudPushHider(G,!!force);
  }else if(ROLE==='S'&&SDOC&&PUB&&!seekerBlocked()){
    cloudPushSeeker(SDOC,!!force);
  }
  if(G&&typeof cloudPushAllShades==='function')cloudPushAllShades(!!force);
}

// Hider merges Seeker's authoritative state into G (handles offline Seeker rides, questions, traps, curses, pause)
function mergeSeekerIntoHider(sdoc){
  if(ROLE!=='H'||!G||!sdoc||sdoc.gid!==(G.gid||G.hideStart))return;
  const st0LL=startStation().ll;
  const sRev=sdoc.rev||0;
  // Reject stale lower-revision Seeker docs (e.g. from an old device after a 4-day pause when MQTT dropped `seeker`)
  // and immediately re-publish `pub` with `seekerSnap` so the stale Seeker device catches up!
  if((G.seekerRev||0)>0&&sRev<(G.seekerRev||0)){
    cloudPushHider(G,true);
    return;
  }
  // Guard pre-v47 games where G.seekerRev wasn't saved yet: block a blank rev<=2 King's Cross doc from clobbering an active Seeker away from start
  if(!(G.seekerRev||0)&&G.phase==='seek'&&G.p?.S?.pos&&km(G.p.S.pos,st0LL)>1&&sRev<=2&&!(sdoc.trains>0)&&!sdoc.trip&&sdoc.pos&&km(sdoc.pos,st0LL)<0.2){
    if(!G.seekerSnap)G.seekerSnap=buildSeekerSnap(G);
    save(true);
    return;
  }
  let hChanged=false;
  if(sRev>(G.seekerRev||0)){G.seekerRev=sRev;hChanged=true}
  if(sdoc.sAuth?.pubJwk&&!G.seekerKey&&(sdoc.sAuth.createdAt||0)>=(G.seekerResetAt||0)){
    G.seekerKey={pubJwk:minimalPubJwk(sdoc.sAuth.pubJwk)};
    hChanged=true;
  }
  const nextSnap=snapshotFromSeekerDoc(sdoc);
  if(nextSnap&&(!G.seekerSnap||nextSnap.rev>=(G.seekerSnap.rev||0))){
    const prevPos=G.seekerSnap?.pos;
    if(!prevPos||prevPos[0]!==nextSnap.pos[0]||prevPos[1]!==nextSnap.pos[1]||nextSnap.rev>(G.seekerSnap?.rev||0))hChanged=true;
    G.seekerSnap=nextSnap;
  }
  const appliedSet=new Set(sdoc.appliedPatches||[]);
  const view=applyPendingPatchesPreview(sdoc,appliedSet,G.patches||[]);

  G.p.S={pos:view.pos||st0LL,from:view.from||null,arrived:view.arrived||0,trip:view.trip||null,res:view.res||[]};
  G.trains=Math.max(G.trains||0,view.trains||0);
  G.jam=view.jam||0;
  G.therm=view.therm||null;
  if(G.phase==='carry'){
    G.p.S={pos:where(G.p.H),from:null,arrived:0,trip:null,res:[]};
  }
  if(G.over&&sdoc.rematch?.room&&(!G.partnerRematch||G.partnerRematch.room!==sdoc.rematch.room)){
    G.partnerRematch=sdoc.rematch;
    if($('dlg')?.open)summary();
  }

  // Adopt Time Traps already sprung live on Seeker's screen (instant, zero-delay sync)
  if(!G.sprungTrapIds)G.sprungTrapIds=[];
  for(const spT of (sdoc.sprungTraps||[])){
    if(!spT?.tk||G.sprungTrapIds.includes(spT.tk))continue;
    const idx=(G.traps||[]).findIndex(t=>trapKey(t)===spT.tk||(t.c===spT.c&&Math.abs((t.at||0)-(spT.at||0))<10000));
    if(idx>=0){
      const [trap]=G.traps.splice(idx,1);
      const st=activeStations().find(x=>x.c===trap.c);
      if(springHiderTrap(trap,spT.hitAt||nowMs(),st?.n||trap.c))hChanged=true;
    }
  }
  // Check completed Seeker rail trips against Time Traps (safety net if Hider was offline during the ride)
  if(!G.checkedTrapTrips)G.checkedTrapTrips=[];
  for(const rt of (sdoc.completedRails||[])){
    if(!rt?.key||G.checkedTrapTrips.includes(rt.key))continue;
    G.checkedTrapTrips.push(rt.key);
    if(rt.path?.length&&checkHiderTrapsOnPath(rt.path,rt.dep||0,rt.anchors||[],rt.path.at(-1).t))hChanged=true;
  }
  // Also check live in-progress Seeker rail trip immediately
  if(G.p.S?.trip?.kind==='rail'&&G.traps?.length){
    if(checkHiderTrapsOnPath(G.p.S.trip.path,G.p.S.trip.dep||0,G.p.S.trip.anchors,nowMs()))hChanged=true;
  }

  // Apply Seeker curse actions (offline-capable!)
  const ops=sdoc.curseOps||{};
  for(let i=G.curses.length-1;i>=0;i--){
    const c=G.curses[i], cid=c.cid||c.name, op=ops[cid];
    if(!op)continue;
    if(op.retryAt!==undefined&&op.retryAt!==c.retryAt){c.retryAt=op.retryAt;hChanged=true}
    if(op.tries&&op.tries>(c.tries||0)){c.tries=op.tries;hChanged=true}
    if(op.voidLeft!==undefined&&op.voidLeft<(c.voidLeft||0)){c.voidLeft=op.voidLeft;if(c.voidLeft<=0){G.curses.splice(i,1);hChanged=true;continue}hChanged=true}
    if(op.bridgeOk&&!c.bridgeOk){c.bridgeOk=true;c.bridgeAt=op.bridgeAt;hChanged=true}
    if(op.grassOk&&!c.grassOk){c.grassOk=true;c.grassAt=op.grassAt;hChanged=true}
    if(op.mtaStayed!==undefined&&op.mtaStayed>(c.mtaStayed||0)){c.mtaStayed=op.mtaStayed;hChanged=true}
    if(op.mtaArrived!==undefined&&op.mtaArrived!==c.mtaArrived){c.mtaArrived=op.mtaArrived;hChanged=true}
    if(op.longshotGuess&&!c.guess){c.guess=op.longshotGuess;hChanged=true}
    if(op.frozenUntil&&op.frozenUntil>(c.frozenUntil||0)){c.frozenUntil=op.frozenUntil;hChanged=true}
    if(op.freewheel!==undefined&&op.freewheel<(c.freewheel||0)){c.freewheel=op.freewheel;if(c.freewheel<=0){G.curses.splice(i,1);hChanged=true;continue}hChanged=true}
    if(op.chasm!==undefined&&op.chasm<(c.chasm||0)){c.chasm=op.chasm;if(c.chasm<=0){G.curses.splice(i,1);hChanged=true;continue}hChanged=true}
    if(op.disabledCat&&op.disabledCat!==c.disabledCat){c.disabledCat=op.disabledCat;hChanged=true}
    if(op.osmOk!==undefined&&op.osmOk!==c.osmOk){c.osmOk=op.osmOk;c.osmAt=op.osmAt;hChanged=true}
    if(op.ransom&&c.ransom&&(op.ransom.wrong!==c.ransom.wrong||op.ransom.retryAt!==c.ransom.retryAt||op.ransom.scrambled!==c.ransom.scrambled)){c.ransom={...c.ransom,...op.ransom};hChanged=true}
    if(op.eggDropped&&!c.eggDropped){c.eggDropped=true;hChanged=true}
    if(op.hang&&c.hang){
      const prevLen=(c.hang.guessed||[]).length, nextLen=(op.hang.guessed||[]).length;
      if(nextLen!==prevLen||op.hang.salt!==c.hang.salt||(op.hang.wrong||0)!==(c.hang.wrong||0)||(op.hang.losses||0)!==(c.hang.losses||0)||(op.hang.retryAt||0)!==(c.hang.retryAt||0)){
        c.hang={...c.hang,...op.hang};
        if(op.hang.salt&&op.hang.salt!==c.cid)delete c.hang.word;
        hChanged=true;
      }
    }
    if(op.addBonusMins&&!c.bonusCredited){G.curseMins=(G.curseMins||0)+op.addBonusMins;c.bonusCredited=true;hChanged=true}
    if(op.cleared){G.curses.splice(i,1);hChanged=true}
  }

  // Adopt Seeker Void-vetoed question requests (even if rolled while Hider was offline!)
  if(!G.handledReqs)G.handledReqs=[];
  for(const vr of (sdoc.voidedReqs||[])){
    if(!vr?.reqId||G.handledReqs.includes(vr.reqId))continue;
    G.handledReqs.push(vr.reqId);
    if(vr.id&&!(G.vetoed||[]).includes(vr.id))(G.vetoed||=[]).push(vr.id);
    G.asked=(G.asked||0)+1;
    hChanged=true;
  }

  // Adopt Seeker pending question request (even if asked while Hider was offline!)
  const req=sdoc.pendingReq;
  if(req&&req.reqId&&!G.handledReqs.includes(req.reqId)&&!G.pending&&!G.over&&!G.moveUntil){
    G.handledReqs.push(req.reqId);
    const c=lookupRule(req.id);
    if(c&&!G.count[req.id]&&!G.banned.includes(req.id)&&!G.vetoed?.includes(req.id)){
      if(req.id===G.gilded){
        G.gilded=null;G.free=false;(G.vetoed||=[]).push(req.id);G.hand.push(...take(3));G.asked++;
        G.log.unshift(logEntry(`Gilded Inquiry: “${c.label}” is vetoed. The hider draws 3 cards.`,false));
      }else{
        G.pending={id:req.id,reqId:req.reqId,from:req.from,to:req.to,r:req.r,at:req.at||nowMs(),realAt:req.realAt||utcNow(),ride:req.ride,rideStops:req.rideStops||null};
        G.asked++;G.count[req.id]=(G.count[req.id]||0)+1;
        G.log.unshift(logEntry(`Seeker asks (${c.cat}): ${c.label}${req.to?', line fixed at '+second(req.at||nowMs()):''}`,false,req.at||nowMs()));
      }
      hChanged=true;
    }
  }

  // Check Seeker recent walks for Endgame / Win (in case Seeker walked into the zone while Hider was offline)
  if(G.phase==='seek'&&!G.moveUntil&&!G.over&&G.zone&&G.hide){
    for(const pt of (sdoc.recentWalks||[])){
      if(!G.locked&&km(pt.ll,G.zone.ll)<=G.zoneR){
        lockHider('The seeker is in the zone: endgame. The hider can no longer move.');
        hChanged=true;
      }
      if(G.locked&&km(pt.ll,G.hide.ll)<=FOUND_KM){
        G.over=pt.t||nowMs();G.bonus=bonusMinutes(G.over-G.seekStart);
        save();syncLobby();render();return summary();
      }
    }
  }

  // Reconcile Pause / Resume intents
  if(sdoc.pauseDeclineTs&&G.hPauseIntent&&sdoc.pauseDeclineTs>(G.hPauseIntent.ts||0)){
    G.hPauseIntent=null;G.pauseReq=null;hChanged=true;
  }
  const sIntent=sdoc.pauseIntent;
  if(!G.pausing&&!G.over){
    if(G.paused){
      if(G.hPauseIntent?.kind==='resume'&&sIntent?.kind==='resume'){
        return doResume(utcNow());
      }
      const nextReq=computePauseReq(true,G.hPauseIntent,sIntent);
      if(nextReq!==G.pauseReq){G.pauseReq=nextReq;hChanged=true}
    }else{
      if(G.hPauseIntent?.kind==='pause'&&sIntent?.kind==='pause'){
        return doPause(sdoc.agreedPauseAt||nowMs(),true);
      }
      const nextReq=computePauseReq(false,G.hPauseIntent,sIntent);
      if(nextReq!==G.pauseReq){G.pauseReq=nextReq;hChanged=true}
    }
  }

  // Reconcile Mutual Speed intents (both Hider & Seeker must agree!)
  if(sdoc.speedDeclineTs&&G.hSpeedIntent&&sdoc.speedDeclineTs>(G.hSpeedIntent.ts||0)){
    G.hSpeedIntent=null;hChanged=true;
  }
  const sSpdIn=sdoc.speedIntent;
  if(!G.over&&!G.paused&&!G.pausing&&sSpdIn?.speed&&G.hSpeedIntent?.speed===sSpdIn.speed&&sSpdIn.speed!==gameSpeed(G)){
    return applySpeedChange(sSpdIn.speed,utcNow());
  }

  if(hChanged)save();
  render();
}

const json=async url=>{const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const _initM=(typeof qs!=='undefined'?(qs.get('mode')||'').toUpperCase():'');
let hostModeSel=_initM==='NYC'?'NYC':_initM==='CH'?'CH':_initM==='JP'?'JP':'GB';
const carryStartCfg=(()=>{
  if(ROLE!=='H'||typeof qs==='undefined'||qs.get('carry')!=='1')return null;
  const lat=Number(qs.get('slat')), lon=Number(qs.get('slon'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
  return{
    ll:[+lat.toFixed(5),+lon.toFixed(5)],
    name:(qs.get('sname')||'Previous hiding spot').slice(0,80),
    hrs:Math.min(10,Math.max(0.5,Number(qs.get('hdur'))||(hostModeSel==='NYC'?1:hostModeSel==='JP'?3.5:hostModeSel==='CH'?3:10))),
    round:Math.max(2,Number(qs.get('rnd'))||2)
  };
})();
function start(){
  if(ROLE!=='H'||hiderLocked||seenActivePub)return;
  const mkIn=cleanMasterKey($('startMasterInput')?.value);
  if(mkIn&&mkIn.length>=4)saveMasterKey(mkIn);
  const pinInput=cleanPin($('startPinInput')?.value);
  if(pinInput&&pinInput.length>=4){hiderEncSalt='';hiderKeyCache.clear();saveHiderPin(pinInput)}
  else ensureHiderPin(true);
  const rawMode=($('hostMode')?.value||hostModeSel);
  const mode=rawMode==='NYC'?'NYC':rawMode==='CH'?'CH':rawMode==='JP'?'JP':'GB';
  const useCarry=!!carryStartCfg&&($('useCarry')?.checked!==false);
  const startCode=mode==='NYC'?($('nycStartHub')?.value||'GCT'):mode==='JP'?($('jpStartHub')?.value||'TYO'):mode==='CH'?($('chStartHub')?.value||'LZ'):'KGX';
  const startObj=useCarry?{ll:carryStartCfg.ll,n:carryStartCfg.name}:(mode==='NYC'&&typeof NYC_HUBS!=='undefined'?(NYC_HUBS[startCode]||NYC_HUBS.GCT):mode==='JP'&&typeof JP_HUBS!=='undefined'?(JP_HUBS[startCode]||JP_HUBS.TYO):mode==='CH'?(CH_HUBS[startCode]||CH_HUBS.LZ):S.KGX);
  const defHrs=useCarry?carryStartCfg.hrs:(mode==='NYC'?1:mode==='JP'?3.5:mode==='CH'?3:10);
  const hrs=Math.min(10,Math.max(0.5,Number($('hideHours')?.value)||defHrs));
  const hideDur=Math.round(hrs*3600000);
  if(mode==='NYC')tab='tube';
  const p=()=>({pos:startObj.ll,trip:null,res:[],metros:[],ports:[]}), now=utcNow();
  latestSeekerDoc=null;
  G={
    mode,startCode,
    startSpot:useCarry?{ll:carryStartCfg.ll,name:carryStartCfg.name}:null,
    carryStart:useCarry?now:0,
    releasedAt:0,
    round:useCarry?carryStartCfg.round:1,
    rematch:null,
    coins:0,shopMins:0,doubleNext:false,
    gid:now,rev:0,updatedAt:now,
    phase:useCarry?'carry':'hide',
    hideStart:useCarry?0:now,
    hideDur,
    paused:0,pausedReal:0,pausing:0,pauseReq:null,hPauseIntent:null,pauseDeclineTs:0,pausedTotal:0,
    speed:1,timetableOnly:false,speedBaseReal:0,speedBaseGame:0,hSpeedIntent:null,speedDeclineTs:0,
    p:{H:p(),S:p()},pending:null,handledReqs:[],checkedTrapTrips:[],count:{},penalty:0,
    hand:[],deck:newDeck(mode),discard:[],max:6,curses:[],banned:[],vetoed:[],traps:[],sprungTrapIds:[],
    trapMins:0,curseMins:0,jam:0,draw:null,drawQueue:[],therm:null,photos:[],clues:[],
    moveReveals:[],log:[],asked:0,trains:0,bonus:0,curse:0,over:0,seekerKey:null,seekerResetAt:0,seekerRev:0,seekerSnap:null,patches:[]
  };
  board=sel=peek=boardAt=null;marks.clearLayers();drawn=0;
  if(typeof syncMapMode==='function')syncMapMode(true);
  if(useCarry)map.setView(carryStartCfg.ll,10);
  const modeTitle=mode==='NYC'?'New York City':mode==='JP'?'Japan':mode==='CH'?'Switzerland':'Great Britain';
  log(useCarry
    ?`Round ${G.round} started at ${startObj.n} (${modeTitle}) — Carry & Release active. Hiding clock (${hrs} hr${hrs===1?'':'s'}) starts only when the Hider lets go of the Seeker!`
    :`Hiding period started at ${startObj.n} (${modeTitle}, up to ${hrs} hr${hrs===1?'':'s'}).`);
  save(true);if(typeof teamChat!=='undefined'&&teamChat){teamChat.publishMember(true);teamChat.refreshUi()}render();syncLobby();
}
function releaseSeeker(){
  if(ROLE!=='H'||!G||G.phase!=='carry'||G.paused||G.pausing||G.over)return;
  if(G.p.H.trip&&!G.p.H.trip.walk){
    window.alert('Disembark at a station (or wait to arrive) before letting go of the Seeker.');
    return;
  }
  const hp=roundLL(where(G.p.H));
  if(!inPlayArea(hp)){
    window.alert(`You are currently outside ${playAreaLabel()}. Return inside ${playAreaLabel()} before letting go of the Seeker.`);
    return;
  }
  const hs=hideStationFor(hp,G.p.H), nearSt=activeStationOf(hp);
  const relName=hs?hs.name:(km(hp,nearSt.ll)<=1?nearSt.n+' station':'near '+nearSt.n);
  if(!window.confirm(`Let go of the Seeker at ${relName} and start your hiding clock now?`))return;
  const at=nowMs();
  sel=peek=boardAt=null;map.closePopup();highlight();
  G.releasedAt=at;G.phase='hide';G.hideStart=at;
  G.startSpot={ll:hp,name:relName};
  G.p.H.pos=hp;G.p.H.trip=null;
  G.p.S={pos:hp,from:null,arrived:at,trip:null,res:[]};
  (G.patches||=[]).push({pid:'rel'+at.toString(36),type:'release',pos:hp,name:relName,at});
  G.log.unshift(logEntry(`Hider let go of the Seeker at ${relName}. The hiding clock is now running (up to ${durText(hideDurMs())})!`,false,at));
  save(true);syncLobby();render(true);
}
function switchRoles(){
  if(!G||!G.over)return;
  const nextRoom=nextRoundRoom(ROOM,G.gid||G.hideStart);
  const mode=G.mode||'GB';
  const nextRound=(G.round||1)+1;
  const endLL=roundLL(G.hide?.ll||G.p?.H?.pos||startStation().ll);
  const endName=G.hide?.name||activeStationOf(endLL).n;
  const hdurHrs=Math.min(10,Math.max(1,Math.round(hideDurMs()/3600000)));
  const dbParam=(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)?'&db='+encodeURIComponent(CLOUD_DB):'';
  const info={room:nextRoom,mode,round:nextRound,startLL:endLL,startName:endName,hideDur:hideDurMs(),by:ROLE,ts:utcNow()};
  if(ROLE==='H'){
    G.rematch=info;
    save(true);
    const url=`seeker.html?room=${encodeURIComponent(nextRoom)}&mode=${encodeURIComponent(mode)}${dbParam}`;
    setTimeout(()=>{location.href=url},350);
  }else{
    seekerMutate(s=>{s.rematch=info},`Seeker switched roles to host Round ${nextRound} (Room ${nextRoom}).`,{force:true});
    const url=`hider.html?room=${encodeURIComponent(nextRoom)}&mode=${encodeURIComponent(mode)}&carry=1&slat=${endLL[0]}&slon=${endLL[1]}&sname=${encodeURIComponent(endName)}&hdur=${hdurHrs}&rnd=${nextRound}${dbParam}`;
    setTimeout(()=>{location.href=url},350);
  }
}
function settleHideStation(ll){
  const hs=hideStationFor(ll,G.p.H), rs=activeStationOf(ll);
  if(hs){
    newZone(hs);
    G.hide={ll,name:hs.name,hub:(isCH()||isJP()||isNYC())?rs:near(ll),k:rs.k};
  }else{
    newZone({ll:rs.ll,c:rs.c,name:rs.n+' station',kind:'rail'});
    G.hide={ll,name:rs.n+' station',hub:(isCH()||isJP()||isNYC())?rs:near(ll),k:rs.k};
  }
}
// Repair any legacy/stale game whose zone centered on a far National Rail station instead of the Hider's Metro station
function repairHidingZone(){
  if(ROLE!=='H'||!G||G.phase!=='seek'||G.over||G.moveUntil||!G.hide?.ll||!G.zone?.ll)return false;
  const zR=G.zoneR||2;
  const distToZone=km(G.hide.ll,G.zone.ll);
  const hs=hideStationFor(G.hide.ll,G.p.H);
  if(!hs)return false;
  const wrongZone=distToZone>zR;
  const muchCloserMetro=hs.kind==='tube'&&G.zone.kind!=='tube'&&hs.d<0.35&&distToZone>0.8;
  if(!wrongZone&&!muchCloserMetro)return false;
  G.zone={ll:hs.ll,c:hs.c||null,name:hs.name,kind:hs.kind};
  G.hide.name=hs.name;
  G.log.unshift(logEntry(`Hiding zone corrected to ${hs.name}.`,true));
  const wasManual=!!G.manualLock||(G.log||[]).some(l=>logText(l).includes('The hider has chosen a hiding spot.'));
  if(G.locked&&!wasManual){
    const sp=G.p.S?where(G.p.S):null;
    if(!sp||km(sp,G.zone.ll)>zR){
      G.locked=false;
      G.log.unshift(logEntry(`Endgame unlocked (was triggered by the old National Rail zone).`,false));
    }
  }
  save();
  return true;
}
let settlingSeek=false;
async function beginSeek(early){
  if(ROLE!=='H'||settlingSeek||!G||G.phase!=='hide')return;
  const ll=G.p.H.pos;
  // Ensure any nearby metro/tube stop not in our static list is discovered before locking the zone
  const curHs=hideStationFor(ll,G.p.H);
  if(!curHs||curHs.d>0.25){
    settlingSeek=true;
    try{
      const m=await Promise.race([findMetroNear(ll),new Promise(ok=>setTimeout(()=>ok(null),2500))]);
      if(m&&G)rememberMetro(G.p.H,m.ll,m.name);
    }catch{}
    settlingSeek=false;
  }
  if(!G||G.phase!=='hide'||!canHideHere(G.p.H.pos,G.p.H))return;
  const finalLL=G.p.H.pos;
  const nowT=nowMs();
  G.seekStart=early?nowT:Math.max(G.hideStart+hideDurMs(),G.p.H.arrived||0);
  G.phase='seek';G.p.H.res=[];settleHideStation(finalLL);
  sel=board=null;map.closePopup();log('Hiding is over. The seeker’s clock is running.',false,early?nowT:G.seekStart);syncLobby();render();
}

const RAIL='HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_FAST_RAIL,REGIONAL_RAIL,SUBURBAN'; // the API's "RAIL" also includes the Underground
const TABS={rail:['Trains',RAIL,500,120],tube:['Tube, tram & cable','SUBWAY,TRAM,AERIAL_LIFT,FUNICULAR',500,30],ferry:['Ferries','FERRY',2000,30],bus:['Buses','BUS',300,30]};
let tab='rail', jpShkOnly=false, peek=null, boardAt=null, hovering=null, jamPromptedRid=null;
const MAX_RES=5;
const hover=L.layerGroup().addTo(map), shapes=new Map();
const STP=STATIONS.find(x=>x.c==='STP');
const nearKnownPort=(ll,maxKm=20)=>activePorts().some(p=>km(ll,p.ll)<=maxKm);
// Outside the play area (UK or Switzerland): allowed for transit/travel, never for hiding!
const abroad=x=>!inPlayArea([x.lat,x.lon]);
// feeds disagree on where St Pancras is, so London's international trains are placed there by their route
const home=t=>{const ll=[t.place.lat,t.place.lon];return t.nextStops.some(abroad)&&km(ll,STP.ll)<1?'STP':station(ll).c};
// Real published UK/NI/Irish/Channel ferry timetables + OpenStreetMap route=ferry geometry/timetables (no anytime boarding)
const osmFerryCache=new Map();
let lastOsmFerryList=[], lastFerryBoard=[];
const osmFerryKey=ll=>`${ll[0].toFixed(2)},${ll[1].toFixed(2)}`;
const gmapsTransitUrl=(a,b)=>`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a[0].toFixed(5)+','+a[1].toFixed(5))}&destination=${encodeURIComponent(b[0].toFixed(5)+','+b[1].toFixed(5))}&travelmode=transit`;
const gmapsPlaceUrl=(ll,q)=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((q||'ferry terminal')+' '+ll[0].toFixed(4)+','+ll[1].toFixed(4))}`;


function findOsmGeomBetween(aLL,bLL){
  const entry=osmFerryCache.get(osmFerryKey(aLL));
  if(!entry||entry.state!=='ok')return null;
  const hit=(entry.list||[]).find(r=>km(r.startLL,aLL)<=5&&km(r.endLL,bLL)<=6&&r.geom?.length>=2);
  return hit?hit.geom:null;
}
function publishedFerriesNear(ll,fromMs,exactPortCode){
  if(typeof FERRY_TIMETABLES==='undefined'||typeof PORT_MAP==='undefined')return[];
  const originCodes=new Set();
  if(exactPortCode&&PORT_MAP[exactPortCode]){
    originCodes.add(exactPortCode);
    // Also include adjacent Portsmouth terminal within 2.5 km so PMHP/PMIP show all Portsmouth sailings
    for(const pt of PORTS)if(pt.c!==exactPortCode&&km(PORT_MAP[exactPortCode].ll,pt.ll)<=2.5&&pt.c[0]===exactPortCode[0])originCodes.add(pt.c);
  }else{
    for(const pt of PORTS)if(km(ll,pt.ll)<=3.5)originCodes.add(pt.c);
  }
  if(!originCodes.size)return[];
  const baseDay=new Date(fromMs);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime(), out=[];
  for(const row of FERRY_TIMETABLES){
    if(!originCodes.has(row.f))continue;
    const fp=PORT_MAP[row.f], tp=PORT_MAP[row.t];
    if(!fp||!tp)continue;
    for(let d=0;d<=3;d++){
      const dStart=day0+d*86400000, dow=new Date(dStart).getUTCDay();
      if(row.days&&!row.days.includes(dow))continue;
      for(const tStr of row.times){
        const[hh,mm]=tStr.split(':').map(Number);
        const dep=dStart+(hh*60+mm)*60000;
        if(dep<fromMs+60000)continue;
        const arr=dep+row.dur*60000;
        const osmGeom=findOsmGeomBetween(fp.ll,tp.ll);
        const geom=osmGeom||[fp.ll,...(row.via||[]),tp.ll];
        out.push({
          kind:'pub',
          id:`pub:${row.f}:${row.t}:${dep}:${row.op.replace(/\s+/g,'').slice(0,8)}`,
          fromCode:row.f,toCode:row.t,
          fromLL:fp.ll,endLL:tp.ll,
          fromName:fp.n,destName:tp.n,
          operator:row.op,durMins:row.dur,
          dep,arr,geom,
          note:row.note||'',
          srcLabel:'Published'
        });
      }
    }
  }
  out.sort((a,b)=>a.dep-b.dep||a.destName.localeCompare(b.destName));
  return out;
}

function parseOsmDurationMins(raw){
  const s=String(raw||'').trim();
  if(!s)return 0;
  let m;
  if((m=s.match(/^(\d{1,3}):(\d{2}):(\d{2})$/))){
    const v=(+m[1])*60+(+m[2])+(+m[3])/60;
    return v>=1&&v<=2880?Math.round(v):0;
  }
  if((m=s.match(/^(\d{1,3}):(\d{2})$/))){
    const v=(+m[1])*60+(+m[2]);
    return v>=1&&v<=2880?Math.round(v):0;
  }
  if((m=s.match(/^(\d{1,4})$/))){
    const v=+m[1];
    return v>=1&&v<=2880?v:0;
  }
  if((m=s.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i))){
    const v=(+(m[1]||0))*60+(+(m[2]||0))+(+(m[3]||0))/60;
    return v>=1&&v<=2880?Math.round(v):0;
  }
  return 0;
}
function parseOsmIntervalMins(raw){
  const v=parseOsmDurationMins(raw);
  return v>=1&&v<=1440?v:0;
}
const OSM_DAYS={Su:0,Mo:1,Tu:2,We:3,Th:4,Fr:5,Sa:6};
function osmDayMatches(spec,dow){
  if(!spec)return true;
  for(const part of spec.split(',').map(x=>x.trim()).filter(Boolean)){
    if(part.includes('-')){
      const[a,b]=part.split('-').map(x=>OSM_DAYS[x.trim().slice(0,2)]);
      if(a==null||b==null)continue;
      if(a<=b?(dow>=a&&dow<=b):(dow>=a||dow<=b))return true;
    }else if(OSM_DAYS[part.slice(0,2)]===dow)return true;
  }
  return false;
}
function parseOsmOpeningWindows(raw,dow){
  const s=String(raw||'').trim();
  if(!s)return null;
  if(/^24\/7$/i.test(s))return[[0,1440]];
  const out=[];
  for(const rule of s.split(';').map(x=>x.trim()).filter(Boolean)){
    const m=rule.match(/^(?:([A-Za-z,-]+)\s+)?(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(?:\s*,\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})*)$/);
    if(!m)continue;
    if(m[1]&&!osmDayMatches(m[1],dow))continue;
    for(const span of m[2].split(',')){
      const t=span.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
      if(!t)continue;
      const a=(+t[1])*60+(+t[2]), b=(+t[3])*60+(+t[4]);
      if(b>a&&b<=1440)out.push([a,b]);
    }
  }
  return out.length?out:null;
}
function parseOsmDepartureClockMins(raw){
  const s=String(raw||'').trim();
  if(!s)return[];
  const mins=[];
  for(const m of s.matchAll(/\b(\d{1,2}):(\d{2})\b/g)){
    const h=+m[1], mm=+m[2];
    if(h>=0&&h<=23&&mm>=0&&mm<=59)mins.push(h*60+mm);
  }
  return[...new Set(mins)].sort((a,b)=>a-b);
}
// Computes real upcoming departure times strictly from OSM tags (departure/timetable or interval + opening_hours).
// Returns [] if OSM has no schedule/interval tags (never invents schedules).
function osmScheduledDepartures(r,fromMs,limit=4){
  if(!r||!r.durationMins||r.footNo)return[];
  const tzOffMs=tzOffsetMins(displayTz(),fromMs)*60000;
  const baseDay=new Date(fromMs+tzOffMs);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime()-tzOffMs, slots=[];
  const explicit=parseOsmDepartureClockMins(r.departureRaw);
  if(explicit.length){
    for(let d=0;d<=1&&slots.length<limit;d++){
      const dStart=day0+d*86400000;
      for(const m of explicit){
        const dep=dStart+m*60000;
        if(dep>=fromMs+60000){slots.push({dep,arr:dep+r.durationMins*60000,src:'OSM timetable'});if(slots.length>=limit)break}
      }
    }
    return slots;
  }
  const iv=r.intervalMins;
  if(!iv)return[];
  for(let d=0;d<=1&&slots.length<limit;d++){
    const dStart=day0+d*86400000, dow=new Date(baseDay.getTime()+d*86400000).getUTCDay();
    const wins=r.openingHours?parseOsmOpeningWindows(r.openingHours,dow):[[0,1440]];
    if(!wins)return[];
    for(const[wStart,wEnd]of wins){
      for(let m=wStart;m<=wEnd&&slots.length<limit;m+=iv){
        const dep=dStart+m*60000;
        if(dep>=fromMs+60000)slots.push({dep,arr:dep+r.durationMins*60000,src:'OSM interval'});
      }
    }
  }
  return slots;
}
function stitchOsmLine(el){
  if(el.type==='way'&&el.geometry?.length>=2){
    return el.geometry.filter(p=>p?.lat!=null&&p?.lon!=null).map(p=>[+p.lat.toFixed(5),+p.lon.toFixed(5)]);
  }
  if(el.type==='relation'&&el.members?.length){
    const segs=el.members
      .filter(m=>m.type==='way'&&m.geometry?.length>=2)
      .map(m=>m.geometry.filter(p=>p?.lat!=null&&p?.lon!=null).map(p=>[+p.lat.toFixed(5),+p.lon.toFixed(5)]))
      .filter(s=>s.length>=2);
    if(!segs.length)return[];
    const nearPt=(a,b)=>Math.abs(a[0]-b[0])<2e-4&&Math.abs(a[1]-b[1])<2e-4;
    let chain=[...segs.shift()], progressed=true;
    while(segs.length&&progressed){
      progressed=false;
      for(let i=0;i<segs.length;i++){
        const s=segs[i], head=chain[0], tail=chain.at(-1);
        if(nearPt(tail,s[0])){chain.push(...s.slice(1));segs.splice(i,1);progressed=true;break}
        if(nearPt(tail,s.at(-1))){chain.push(...s.slice(0,-1).reverse());segs.splice(i,1);progressed=true;break}
        if(nearPt(head,s.at(-1))){chain.unshift(...s.slice(0,-1));segs.splice(i,1);progressed=true;break}
        if(nearPt(head,s[0])){chain.unshift(...s.slice(1).reverse());segs.splice(i,1);progressed=true;break}
      }
    }
    return chain;
  }
  return[];
}
function orientGeomFrom(geom,originLL){
  if(!geom||geom.length<2)return geom||[];
  return km(originLL,geom.at(-1))<km(originLL,geom[0])?[...geom].reverse():geom;
}
function inferOsmFerryMeta(el,geom,originLL){
  const tags=el.tags||{}, endLL=geom.at(-1), startLL=geom[0];
  const portList=typeof activePorts==='function'?activePorts():(typeof PORTS!=='undefined'?PORTS:[]);
  const nearEnd=portList.filter(pt=>km(endLL,pt.ll)<=6).sort((a,b)=>km(endLL,a.ll)-km(endLL,b.ll))[0];
  const nearStart=portList.filter(pt=>km(startLL,pt.ll)<=6).sort((a,b)=>km(startLL,a.ll)-km(startLL,b.ll))[0];
  let destName=nearEnd?.n||'';
  const rawName=(tags.name||'').trim();
  if(!destName&&rawName){
    const parts=rawName.split(/\s*(?:↔|⇄|<->|->|→|–|—|\s-\s|\s+to\s+)\s*/i).filter(Boolean);
    if(parts.length===2){
      const oName=(nearStart?.n||'').toLowerCase();
      destName=(oName&&parts[0].toLowerCase().includes(oName.split(' ')[0]))?parts[1]:(oName&&parts[1].toLowerCase().includes(oName.split(' ')[0]))?parts[0]:parts[1];
    }else destName=rawName;
  }
  if(!destName&&tags.to)destName=tags.to;
  if(!destName)destName=`Ferry endpoint (${endLL[0].toFixed(3)}, ${endLL[1].toFixed(3)})`;
  const intervalRaw=tags.interval||tags['interval:conditional']||'';
  return{
    osmId:el.type[0]+el.id,
    name:rawName||destName,
    fromName:nearStart?.n||tags.from||'Nearby terminal',
    destName,
    operator:tags.operator||tags.network||'',
    durationRaw:tags.duration||'',
    durationMins:parseOsmDurationMins(tags.duration),
    intervalRaw,
    intervalMins:parseOsmIntervalMins(tags.interval||''),
    departureRaw:tags.departure||tags.timetable||'',
    openingHours:tags.opening_hours||'',
    footNo:tags.foot==='no',
    seasonal:tags.seasonal||'',
    geom,
    startLL,
    endLL
  };
}
function loadOsmFerriesNear(ll){
  const k=osmFerryKey(ll);
  const existing=osmFerryCache.get(k);
  if(existing&&(existing.state==='ok'||existing.state==='loading'))return existing.promise;
  const entry={state:'loading',list:[],error:'',promise:null};
  entry.promise=(async()=>{
    try{
      const q=`(way(around:3500,${ll[0]},${ll[1]})["route"="ferry"];rel(around:3500,${ll[0]},${ll[1]})["route"="ferry"];);out geom;`;
      const els=await osm(q);
      const parsed=[];
      for(const el of (els||[])){
        const geom=orientGeomFrom(stitchOsmLine(el),ll);
        if(geom.length<2)continue;
        if(km(geom[0],ll)>8)continue;
        if(km(geom[0],geom.at(-1))<0.8||km(geom.at(-1),ll)<1.2)continue;
        const info=inferOsmFerryMeta(el,geom,ll);
        if(info.fromName&&info.destName&&info.fromName===info.destName)continue;
        parsed.push({info,score:(el.type==='relation'?2:0)+(info.durationMins?4:0)+(info.intervalMins||info.departureRaw?3:0)+(info.operator?2:0)+(info.openingHours?1:0)+(info.name?1:0)});
      }
      parsed.sort((a,b)=>b.score-a.score);
      const dedup=[];
      for(const{info}of parsed){
        const dup=dedup.some(x=>km(x.endLL,info.endLL)<=3&&(x.operator===info.operator||!info.operator||!x.operator)&&Math.abs(x.durationMins-info.durationMins)<=5);
        if(!dup)dedup.push(info);
      }
      dedup.sort((a,b)=>((b.durationMins>0)-(a.durationMins>0))||((b.intervalMins>0)-(a.intervalMins>0))||a.destName.localeCompare(b.destName));
      entry.state='ok';entry.list=dedup.slice(0,20);entry.error='';
    }catch(e){
      entry.state='err';entry.error=e?.message||'Overpass unavailable';entry.list=[];
    }
    if(tab==='ferry')render();
    return entry.list;
  })();
  osmFerryCache.set(k,entry);
  return entry.promise;
}
// Classify (Local) trains & urban metro/subway/tram/monorail services under "Tube, tram & cable" (never Shinkansen!)
const LOCAL_SVC_RE=/\(\s*local\s*\)|\blocal\b|普通|各駅停車|各停/i;
const JP_METRO_OP_RE=/tokyo\s*metro|toei|osaka\s*metro|kita-osaka|kyoto\s*municipal|nagoya\s*municipal|yokohama\s*municipal|sapporo\s*municipal|fukuoka\s*subway|sendai\s*subway|kobe\s*municipal|yui\s*rail|monorail|yurikamome|astram|port\s*liner|rokko\s*liner|subway|tram|地下鉄|メトロ|モノレール|路面電車/i;
function isTubeOrLocalTrip(t){
  if(!t)return false;
  if(isJP()&&typeof shinkansenMeta==='function'&&shinkansenMeta(t))return false;
  if(t.mode==='SUBWAY'||t.mode==='TRAM'||t.mode==='AERIAL_LIFT'||t.mode==='FUNICULAR'||t.mode==='MONORAIL'||t.routeType===0||t.routeType===1)return true;
  const svc=[t.displayName,t.routeShortName,t.tripShortName,t.headsign].filter(Boolean).join(' ');
  if(LOCAL_SVC_RE.test(svc))return true;
  if(isJP()){
    const op=[t.agencyName,t.displayName,t.routeShortName].filter(Boolean).join(' ');
    if(JP_METRO_OP_RE.test(op))return true;
  }
  return false;
}

function normalizeTimetableTrip(t){
  if(!t)return t;
  t.realTime=false;
  if(t.place){
    const sd=t.place.scheduledDeparture||t.place.departure;
    if(sd){t.place.departure=sd;t.place.scheduledDeparture=sd}
    const sa=t.place.scheduledArrival||t.place.arrival;
    if(sa){t.place.arrival=sa;t.place.scheduledArrival=sa}
  }
  if(Array.isArray(t.nextStops)){
    for(const ns of t.nextStops){
      const sa=ns.scheduledArrival||ns.arrival;
      if(sa){ns.arrival=sa;ns.scheduledArrival=sa}
      const sd=ns.scheduledDeparture||ns.departure;
      if(sd){ns.departure=sd;ns.scheduledDeparture=sd}
    }
  }
  return t;
}
async function departuresAt(ll,kind,at){
  const[,mode,baseRadius,n]=TABS[kind];
  const baseApi=activeApi();
  const ttOnly=isTimetableOnly(), curT=nowMs();
  const nearSt=station(ll), atUkRail=!isCH()&&!isJP()&&!isNYC()&&kind==='rail'&&km(ll,nearSt.ll)<=.5;
  const own=atUkRail?nearSt.c:null;
  const radius=kind==='ferry'?2500:((kind==='rail'&&!own)?800:(kind==='tube'&&(isJP()||isNYC())?650:baseRadius));
  const fromMs=at&&at>curT?at:curT;
  const timeQ=(ttOnly||(at&&at>curT))?`&time=${encodeURIComponent(new Date(fromMs).toISOString())}`:'';
  const query=`mode=${mode}&fetchStops=true&withAlerts=false${timeQ}`;
  const keep=j=>(j?.stopTimes||[]).map(t=>ttOnly?normalizeTimetableTrip(t):t).filter(t=>!t.cancelled&&!t.tripCancelled&&Date.parse(t.place.departure)>=fromMs&&t.nextStops?.length&&(!own||home(t)===own));
  let list=[];
  try{
    if(kind==='tube'){
      const tubeReq=json(`${baseApi}/stoptimes?center=${ll[0]},${ll[1]}&radius=${radius}&exactRadius=true&n=${n}&${query}`)
        .catch(()=>json(`${baseApi}/stoptimes?center=${ll[0]},${ll[1]}&radius=${radius}&exactRadius=true&n=${n}&mode=SUBWAY,TRAM&fetchStops=true&withAlerts=false${timeQ}`).catch(()=>({})));
      // Also pull RAIL departures so all (Local) trains & metros classified as SUBURBAN/RAIL appear on Tube, tram & cable!
      const railReq=json(`${baseApi}/stoptimes?center=${ll[0]},${ll[1]}&radius=${radius}&exactRadius=true&n=120&mode=${RAIL}&fetchStops=true&withAlerts=false${timeQ}`).catch(()=>({}));
      const [tj,rj]=await Promise.all([tubeReq,railReq]);
      const tubeItems=keep(tj);
      const railLocalItems=keep(rj).filter(t=>{
        if(isJP()&&typeof jpEnglishizeTrip==='function')jpEnglishizeTrip(t);
        return isTubeOrLocalTrip(t);
      });
      list=[...new Map([...tubeItems,...railLocalItems].map(t=>[t.tripId,t])).values()];
    }else{
      const reqs=[json(`${baseApi}/stoptimes?center=${ll[0]},${ll[1]}&radius=${radius}&exactRadius=true&n=${n}&${query}`)];
      // At Japanese Shinkansen hubs, also fetch HIGHSPEED_RAIL directly so dense commuter platforms never drown out bullet trains
      if(isJP()&&kind==='rail'&&typeof jpShinkansenStationAt==='function'&&jpShinkansenStationAt(ll)){
        reqs.push(json(`${baseApi}/stoptimes?center=${ll[0]},${ll[1]}&radius=1200&exactRadius=true&n=60&mode=HIGHSPEED_RAIL&fetchStops=true&withAlerts=false${timeQ}`).catch(()=>({})));
      }
      const resList=await Promise.all(reqs);
      for(const j of resList)list.push(...keep(j));
      if(reqs.length>1)list=[...new Map(list.map(t=>[t.tripId,t])).values()];
    }
  }catch(e){
    if(kind!=='ferry'&&!isJP())throw e;
  }
  if((own&&list.length<15)||(kind==='ferry'&&list.length<3)){
    try{
      const d=kind==='ferry'?.03:.006;
      const found=await json(`${baseApi}/map/stops?min=${ll[0]-d},${ll[1]-d*1.6}&max=${ll[0]+d},${ll[1]+d*1.6}&modes=${mode}`);
      const filtered=(found||[]).filter(x=>x.stopId&&(kind==='ferry'?km([x.lat,x.lon],ll)<=3.5:station([x.lat,x.lon]).c===own));
      const mine=[...new Map(filtered.map(x=>[x.name,x])).values()].slice(0,4);
      for(const x of mine)list.push(...keep(await json(`${baseApi}/stoptimes?stopId=${encodeURIComponent(x.stopId)}&n=30&${query}`)));
    }catch(e){console.warn('Stop lookup failed',e)}
    list=[...new Map(list.map(t=>[t.tripId,t])).values()].sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }
  if(isJP()&&typeof jpEnglishizeTrip==='function')list.forEach(jpEnglishizeTrip);
  // Move all (Local) trains & urban metro/tram/monorail services out of the Trains tab into Tube, tram & cable
  if(kind==='rail'&&!isNYC())list=list.filter(t=>!isTubeOrLocalTrip(t));
  // NYC multi-pipeline enrichment: MTA Bus Time API (buses), MTA GTFS-RT (Subway/SIR/LIRR/MNR) + published commuter rail fallback
  if(isNYC()){
    if(!ttOnly&&kind==='bus'&&typeof fetchMtaBusDepartures==='function'){
      const mtaBuses=await fetchMtaBusDepartures(ll,fromMs).catch(()=>[]);
      for(const b of mtaBuses){
        const bDep=Date.parse(b.place.departure);
        const dup=list.some(x=>x.routeShortName===b.routeShortName&&Math.abs(Date.parse(x.place.departure)-bDep)<=180000);
        if(!dup)list.push(b);
      }
    }else if(kind==='tube'||kind==='rail'){
      if(!ttOnly&&list.length<12&&typeof fetchMtaRailGtfsRt==='function'){
        const rtList=await fetchMtaRailGtfsRt(ll,kind,fromMs).catch(()=>[]);
        for(const t of rtList){
          const tDep=Date.parse(t.place.departure);
          const dup=list.some(x=>x.routeShortName===t.routeShortName&&Math.abs(Date.parse(x.place.departure)-tDep)<=180000);
          if(!dup)list.push(t);
        }
      }
      if(typeof publishedNycRailNear==='function'){
        const pubNyc=publishedNycRailNear(ll,kind,fromMs);
        for(const t of pubNyc){
          const tDep=Date.parse(t.place.departure);
          const dup=list.some(x=>Math.abs(Date.parse(x.place.departure)-tDep)<=300000&&x.headsign===t.headsign);
          if(!dup)list.push(t);
        }
      }
    }
    list=[...new Map(list.map(t=>[t.tripId,t])).values()].sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }
  // Japan multi-pipeline enrichment: ALWAYS merge ODPT + published Shinkansen & closed-operator JR/private corridors
  // (deduplicated by service class + destination + 12-min window so missing Shinkansen & intercity trains always appear!)
  if(isJP()&&(kind==='rail'||kind==='tube')){
    if(list.length<12&&typeof fetchOdptDepartures==='function'){
      const odptList=await fetchOdptDepartures(ll,fromMs).catch(()=>[]);
      if(typeof jpEnglishizeTrip==='function')odptList.forEach(jpEnglishizeTrip);
      for(const t of odptList){
        const isLoc=isTubeOrLocalTrip(t);
        if((kind==='tube'&&isLoc)||(kind==='rail'&&!isLoc))list.push(t);
      }
    }
    if(typeof publishedJpRailNear==='function'){
      const pubJp=publishedJpRailNear(ll,fromMs).filter(t=>kind==='tube'?isTubeOrLocalTrip(t):!isTubeOrLocalTrip(t));
      const isShkFn=t=>typeof shinkansenMeta==='function'&&!!shinkansenMeta(t);
      const normDst=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
      for(const t of pubJp){
        const tDep=Date.parse(t.place.departure), tShk=isShkFn(t), tDst=normDst(t.headsign);
        const dup=list.some(x=>{
          if(isShkFn(x)!==tShk)return false;
          if(Math.abs(Date.parse(x.place.departure)-tDep)>720000)return false;
          const xDst=normDst(x.headsign), xEnd=normDst(x.nextStops?.at(-1)?.name);
          if(xDst===tDst||xEnd===tDst)return true;
          // Also treat same Shinkansen line heading in the same direction within 8 min as duplicate
          if(tShk&&Math.abs(Date.parse(x.place.departure)-tDep)<=480000){
            const xm=shinkansenMeta(x), tm=shinkansenMeta(t);
            const xEndPt=x.nextStops?.at(-1), tEndPt=t.nextStops?.at(-1);
            if(xm&&tm&&xm.short===tm.short&&xEndPt&&tEndPt&&km([xEndPt.lat,xEndPt.lon],[tEndPt.lat,tEndPt.lon])<=120)return true;
          }
          return false;
        });
        if(!dup)list.push(t);
      }
    }
    list=[...new Map(list.map(t=>[t.tripId,t])).values()].sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }else{
    list.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }
  if(kind==='tube')for(const t of list)if(t.place)addMetro(metroCache,[t.place.lat,t.place.lon],t.place.name);
  if(kind==='ferry')for(const t of list)if(t.place)addPort(portCache,[t.place.lat,t.place.lon],t.place.name);
  if(isJP()&&kind==='rail'&&list.length>30&&typeof shinkansenMeta==='function'){
    // Guarantee up to 14 upcoming Shinkansen stay visible alongside express/rapid trains!
    const shks=list.filter(t=>!!shinkansenMeta(t)).slice(0,14);
    const keepIds=new Set(shks.map(t=>t.tripId));
    const others=list.filter(t=>!keepIds.has(t.tripId)).slice(0,30-shks.length);
    return[...shks,...others].sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  }
  return list.slice(0,isJP()?30:22);
}
async function load(ll,kind,at){
  const curT=nowMs();
  const slot=at&&at>curT?Math.floor(at/60000):'now';
  const key=`${kind}|${ll}|${slot}|${isTimetableOnly()?1:0}`, b=board={key,at:utcNow(),gameAt:curT,list:board?.key===key?board.list:null};
  try{b.list=await departuresAt(ll,kind,at);b.error=''}catch(e){b.error=`Couldn’t load departures (${e.message}). Retrying within a minute.`}
  if(b===board)render();
}
// Valid hiding stations: National Rail / NI Railways (STATIONS), Metro/Tube (METROS / SUBWAY,TRAM), or Ferry Ports (PORTS / FERRY) — never buses.
const metroCache=[], portCache=[], metroProbes=new Map();
function addMetro(list,ll,name){
  if(!list||!ll||!Number.isFinite(ll[0])||!Number.isFinite(ll[1]))return;
  if(list.some(m=>km(m.ll,ll)<=.08))return;
  list.push({ll:[+ll[0].toFixed(5),+ll[1].toFixed(5)],name:name||'Metro/Tube station'});
  if(list.length>40)list.shift();
}
function rememberMetro(p,ll,name){
  addMetro(metroCache,ll,name);
  if(p){if(!p.metros)p.metros=[];addMetro(p.metros,ll,name)}
}
function addPort(list,ll,name){
  if(!list||!ll||!Number.isFinite(ll[0])||!Number.isFinite(ll[1]))return;
  if(list.some(m=>km(m.ll,ll)<=.15))return;
  list.push({ll:[+ll[0].toFixed(5),+ll[1].toFixed(5)],name:name||'Ferry port'});
  if(list.length>40)list.shift();
}
function rememberPort(p,ll,name){
  addPort(portCache,ll,name);
  if(p){if(!p.ports)p.ports=[];addPort(p.ports,ll,name)}
}
function hideStationFor(ll,p){
  if(!ll||!inPlayArea(ll))return null;
  const maxR=defaultZoneR(), rs=activeStationOf(ll), rd=km(ll,rs.ll);
  let bestM=null, md=Infinity;
  const staticList=!isCH()&&!isJP()&&!isNYC()&&typeof METROS!=='undefined'?METROS:null;
  for(const list of [p?.metros,metroCache,staticList]){
    if(!list)continue;
    for(const m of list){
      if(!inPlayArea(m.ll))continue;
      const d=km(ll,m.ll);
      if(d<md){md=d;bestM=m}
    }
  }
  if(bestM&&md<=maxR&&(rd>maxR||md<rd))return{ll:bestM.ll,name:bestM.name,c:null,kind:'tube',d:md};
  if(rd<=maxR&&inPlayArea(rs.ll))return{ll:rs.ll,name:rs.n+' station',c:rs.c,kind:'rail',d:rd};
  let bestP=null, pd=Infinity;
  const staticPorts=activePorts();
  for(const list of [p?.ports,portCache,staticPorts]){
    if(!list)continue;
    for(const pt of list){
      if(!inPlayArea(pt.ll))continue;
      const d=km(ll,pt.ll);
      if(d<pd){pd=d;bestP=pt}
    }
  }
  if(bestP&&pd<=maxR)return{ll:bestP.ll,name:bestP.n||bestP.name||'Ferry port',c:bestP.c||null,kind:'ferry',d:pd};
  return null;
}
async function findMetroNear(ll){
  if(!ll||!inPlayArea(ll))return null;
  const maxR=defaultZoneR();
  const k=`${gameMode()}|${ll[0].toFixed(3)},${ll[1].toFixed(3)}`;
  if(metroProbes.has(k))return metroProbes.get(k);
  const prom=(async()=>{
    try{
      const dLat=(maxR+0.05)/111.32, dLon=(maxR+0.05)/(111.32*Math.max(.2,Math.cos(ll[0]*Math.PI/180)));
      const modes=(isCH()||isJP()||isNYC())?'RAIL,SUBWAY,TRAM,SUBURBAN,AERIAL_LIFT,FUNICULAR,FERRY':'SUBWAY,TRAM,SUBURBAN';
      const found=await json(`${activeApi()}/map/stops?min=${ll[0]-dLat},${ll[1]-dLon}&max=${ll[0]+dLat},${ll[1]+dLon}&modes=${modes}`);
      let best=null, bd=Infinity;
      for(const s of (found||[])){
        if(!Number.isFinite(s.lat)||!Number.isFinite(s.lon))continue;
        const mll=[s.lat,s.lon], d=km(ll,mll);
        if(!inPlayArea(mll)||(!isCH()&&!isJP()&&!isNYC()&&km(mll,station(mll).ll)<=0.15))continue;
        if(d<=maxR){
          addMetro(metroCache,mll,s.name);
          if(d<bd){bd=d;best={ll:mll,name:s.name||(isNYC()?'NYC transit station':isJP()?'Japanese transit station':isCH()?'Swiss transit station':'Metro/Tube station'),c:null,kind:'tube',d}}
        }
      }
      return best;
    }catch{return null}
  })();
  metroProbes.set(k,prom);
  const res=await prom;
  if(!res)setTimeout(()=>metroProbes.delete(k),60000);
  return res;
}
async function discoverMetrosForBus(s){
  if(!s||s.kind!=='bus'||!s.stops.length)return;
  const need=s.stops.filter(x=>!abroad(x)&&!tooFar(x)&&!hideStationFor([x.lat,x.lon],G?.p?.H));
  if(!need.length)return;
  s.checkingMetros=true;render();
  try{
    const lats=need.map(x=>x.lat), lons=need.map(x=>x.lon);
    const midLat=(Math.min(...lats)+Math.max(...lats))/2;
    const dLat=2.05/111.32, dLon=2.05/(111.32*Math.max(.2,Math.cos(midLat*Math.PI/180)));
    const minLat=Math.min(...lats)-dLat, maxLat=Math.max(...lats)+dLat;
    const minLon=Math.min(...lons)-dLon, maxLon=Math.max(...lons)+dLon;
    const found=await json(`${activeApi()}/map/stops?min=${minLat},${minLon}&max=${maxLat},${maxLon}&modes=SUBWAY,TRAM,SUBURBAN`);
    for(const st of (found||[])){
      if(Number.isFinite(st.lat)&&Number.isFinite(st.lon)&&km([st.lat,st.lon],activeStationOf([st.lat,st.lon]).ll)>0.15)
        addMetro(metroCache,[st.lat,st.lon],st.name);
    }
  }catch{}
  s.checkingMetros=false;
  if(sel===s)render();
}
function choose(t,kind){
  const dep=Date.parse(t.place.departure);
  sel={t,dep,kind,stops:t.nextStops.filter(x=>!x.cancelled&&Date.parse(x.arrival)>dep&&x.name!==t.place.name)};
  if(ROLE==='H'&&hiding()&&kind==='bus')discoverMetrosForBus(sel);
}
const pick=i=>{choose(board.list[i],tab);render()};
const atStart=(ll,p)=>{const hs=hideStationFor(ll,p);return km(hs?hs.ll:ll,startStation().ll)<=defaultZoneR()};
const canHideHere=(ll,p)=>{if(!inPlayArea(ll))return false;const hs=hideStationFor(ll,p);return!!hs&&km(hs.ll,startStation().ll)>defaultZoneR()};
const WALK=4.5, FOUND_KM=.25;
const canAct=who=>!G?.paused&&!G?.pausing&&!(who==='S'&&seekerBlocked())&&(G?.phase==='carry'?who==='H':(hiding()?who==='H':who==='S'||!G.locked));
const newZone=st=>{G.zone={ll:st.ll,c:st.c||null,name:st.name||st.n,kind:st.kind||'rail'};G.zoneR=defaultZoneR();G.locked=false};
function lockHider(why,manual){
  if(ROLE!=='H')return;
  const p=G.p.H, pos=where(p);
  if(manual&&G.zone&&km(pos,G.zone.ll)>G.zoneR){
    window.alert(`You are outside your ${G.zoneR} km hiding zone (${G.zone.name||'station'}). Move back inside the red circle before locking.`);
    return;
  }
  p.pos=pos;p.trip=null;p.res=[];G.hide.ll=p.pos;G.locked=true;if(manual)G.manualLock=true;log(why);
}
// earlier stops where this traveller may leave the ride
function stopsAhead(who,tr){
  const held=who==='S'&&curses().find(c=>c.name==='Express Route'&&c.until);
  return(tr.anchors||[]).slice(1,-1).filter(a=>a.t>nowMs()&&(!held||a.t>=held.until)
    
    &&(hiding()||G.phase==='carry'||who!=='H'||(G.zone&&km(a.ll,G.zone.ll)<=G.zoneR)));
}
function getOff(t){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){
    const tr=SDOC?.trip, a=tr&&stopsAhead('S',tr).find(x=>x.t===t);if(!a)return;
    const eggC=curses().find(c=>c.egg&&!c.eggDropped);
    seekerMutate(s=>{
      const cur=s.trip;
      cur.anchors=cur.anchors.slice(0,cur.anchors.indexOf(a)+1);
      cur.path=[...cur.path.filter(x=>x.t<a.t),{ll:a.ll,t:a.t}];
      cur.label=a.name;
      if(eggC){if(!s.curseOps)s.curseOps={};s.curseOps[eggC.cid||eggC.name]={...(s.curseOps[eggC.cid||eggC.name]||{}),frozenUntil:nowMs()+600000,updatedAt:utcNow()}}
    },`Seeker getting off early at ${a.name}.${eggC?' (Egg Partner: 10 min freeze!)':''}`);
    return;
  }
  const tr=G.p.H?.trip, a=tr&&stopsAhead('H',tr).find(x=>x.t===t);if(!a)return;
  tr.anchors=tr.anchors.slice(0,tr.anchors.indexOf(a)+1);
  tr.path=[...tr.path.filter(x=>x.t<a.t),{ll:a.ll,t:a.t}];tr.label=a.name;
  if(tr.kind==='ferry')rememberPort(G.p.H,a.ll,a.name);
  else if(tr.kind==='tube'||(tr.kind==='rail'&&km(a.ll,activeStationOf(a.ll).ll)>0.35))rememberMetro(G.p.H,a.ll,a.name);
  log(`Hider getting off early at ${a.name}.`,G.phase!=='carry');render();
}
function cancelRide(){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){
    const tr=SDOC?.trip;if(!tr?.dep||nowMs()>=tr.dep)return;
    const eggC=curses().find(c=>c.egg&&!c.eggDropped);
    seekerMutate(s=>{
      const cur=s.trip;
      if(nowMs()<cur.reach)s.trip={walk:true,path:cur.lead,label:'the station or stop'};
      else{s.pos=cur.lead.at(-1).ll;s.trip=null}
      if(cur.kind!=='bus'&&cur.kind!=='ferry')s.trains=Math.max(0,(s.trains||0)-1);
      if(eggC){if(!s.curseOps)s.curseOps={};s.curseOps[eggC.cid||eggC.name]={...(s.curseOps[eggC.cid||eggC.name]||{}),frozenUntil:nowMs()+600000,updatedAt:utcNow()}}
    },'Seeker cancelled before departure.'+(eggC?' (Egg Partner: 10 min freeze!)':''));
    return;
  }
  const p=G.p.H, tr=p?.trip;if(!tr?.dep||nowMs()>=tr.dep)return;
  if(nowMs()<tr.reach)p.trip={walk:true,path:tr.lead,label:'the station or stop'};else{p.pos=tr.lead.at(-1).ll;p.trip=null}
  log('Hider cancelled before departure.',G.phase!=='carry');render();
}
// hiding time does not end while the hider is still at the start
const deadline=()=>G.moveUntil?G.moveUntil:nowMs()<G.hideStart+hideDurMs()||(ROLE==='H'&&canHideHere(G.p.H.pos,G.p.H))?G.hideStart+hideDurMs():Infinity;
const tooFar=x=>sel.kind==='bus'&&miles([sel.t.place.lat,sel.t.place.lon],[x.lat,x.lon])>BUS_LIMIT;
const number=t=>[...new Set([t.displayName||t.routeShortName,t.tripShortName].filter(Boolean))].join(' · ');

function highlight(t){
  const id=t?.tripId||null, key=id&&id+'/'+t.nextStops.length;if(key===hovering)return;
  hovering=key;hover.clearLayers();if(!t)return;
  const shk=isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(t):null;
  const col=shk?shk.color:'#7b2cbf';
  const anchors=[t.place,...t.nextStops].map((x,i)=>({ll:[x.lat,x.lon],t:i}));
  const line=L.polyline(anchors.map(a=>a.ll),{color:col,weight:shk?6:5,interactive:false}).addTo(hover);
  L.circleMarker(anchors.at(-1).ll,{radius:7,color:col,weight:3,interactive:false}).addTo(hover);
  setTimeout(async()=>{
    if(hovering!==key)return;
    try{
      if(!shapes.has(id))shapes.set(id,(await trip(id)).flatMap(l=>decode(l.legGeometry)));
      line.setLatLngs(timed(shapes.get(id),anchors).map(x=>x.ll));
    }catch{}
  },250);
}

function stationMenu(x){
  if(!G||G.paused||G.pausing||(ROLE==='S'&&seekerBlocked()))return;
  const box=document.createElement('div'), title=box.appendChild(document.createElement('b'));
  const xDisp=isJP()&&typeof jpTranslateStation==='function'?jpTranslateStation(x.n,x.ll):x.n;
  box.className='pop';title.textContent=xDisp+(inPlayArea(x.ll)?'':` (Transit only · outside ${playAreaLabel()})`);
  const shkLines=isJP()&&typeof jpShinkansenLinesForStation==='function'?jpShinkansenLinesForStation(x):[];
  if(shkLines.length){
    const bar=box.appendChild(document.createElement('div'));
    bar.className='shk-pop-bar';
    bar.innerHTML=shkLines.map(ln=>`<span class="shk-badge" style="background:${ln.color}">🚅 ${esc(ln.short)}</span>`).join(' ');
  }else if(isNYC()&&x.routes&&typeof nycRoutesBulletsHtml==='function'){
    const bar=box.appendChild(document.createElement('div'));
    bar.className='shk-pop-bar';
    bar.innerHTML=nycRoutesBulletsHtml(x.routes);
  }
  const list=box.appendChild(document.createElement('div'));list.className='pop-list';
  const add=(text,fn)=>{const b=list.appendChild(document.createElement('button'));b.textContent=text;b.onclick=fn};
  add('Departure board',()=>{peek=x;tab=(isNYC()&&x.mode!=='rail')?'tube':'rail';sel=null;boardAt=etaForStation(G.p[ROLE],x);map.closePopup();document.body.classList.remove('closed');render()});
  if(nearKnownPort(x.ll,5))add('Ferry departures',()=>{peek={...x,kind:'ferry'};tab='ferry';sel=null;boardAt=etaForStation(G.p[ROLE],x);map.closePopup();document.body.classList.remove('closed');render()});
  const p=G.p[ROLE];
  if(!G.over&&p&&canAct(ROLE)&&(!p.trip||p.trip.walk))add('Travel here',()=>offer(x.ll,x));
  L.popup({minWidth:220,maxWidth:320,autoPanPaddingTopLeft:[16,60],autoPanPaddingBottomRight:[16,16]}).setLatLng(x.ll).setContent(box).openOn(map);
}
function portMenu(x){
  if(!G||G.paused||G.pausing||(ROLE==='S'&&seekerBlocked()))return;
  const box=document.createElement('div'), title=box.appendChild(document.createElement('b'));
  box.className='pop';title.textContent=x.n+(inPlayArea(x.ll)?(isNYC()?' (NYC ferry landing)':isJP()?' (Japanese ferry port)':isCH()?' (Swiss lake pier)':' (UK ferry port)'):` (Transit port · outside ${playAreaLabel()})`);
  const list=box.appendChild(document.createElement('div'));list.className='pop-list';
  const add=(text,fn)=>{const b=list.appendChild(document.createElement('button'));b.textContent=text;b.onclick=fn};
  add('Ferry departures',()=>{peek={...x,kind:'ferry'};tab='ferry';sel=null;boardAt=etaForStation(G.p[ROLE],x);map.closePopup();document.body.classList.remove('closed');render()});
  const p=G.p[ROLE];
  if(!G.over&&p&&canAct(ROLE)&&(!p.trip||p.trip.walk))add('Travel here',()=>offer(x.ll,{...x,kind:'ferry'}));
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
const trip=async id=>/^(osm|pub):/.test(String(id||''))?[]:(await json(`${activeApi()}/trip?tripId=${encodeURIComponent(id)}`)).legs;
const anchor=(s,t)=>({ll:[s.lat,s.lon],t:Date.parse(t),name:isJP()&&typeof jpTranslateStation==='function'?jpTranslateStation(s.name,[s.lat,s.lon]):s.name,rawName:s.rawName||s.name});
async function ride(i){
  const who=ROLE, p=G.p[who], game=G, {t,dep,stops,kind}=sel;
  if(!p||p.trip||dep<nowMs())return;
  if(who==='S'){
    if(blocked('board')){window.alert((G.jam||0)>nowMs()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.');return}
    const label=(kind==='bus'?'bus ':kind==='ferry'?'ferry ':'train ')+(number(t)||t.headsign||'');
    if(!(await checkJammedDoor(label))){sel=null;return}
    if(!G||(G.gid||G.hideStart)!==(game.gid||game.hideStart)||G.paused||G.pausing||SDOC?.trip)return;
    if(dep<nowMs()){window.alert('That service has already departed.');sel=null;return render()}
  }
  sel=null;
  const curPos=who==='S'?SDOC.pos:G.p.H.pos;
  const anchors=[anchor(t.place,t.place.departure),...stops.slice(0,i+1).map(s=>anchor(s,s.arrival))];
  if(who==='H'&&hiding()){
    const endLL=anchors.at(-1).ll;
    if(inPlayArea(endLL)){
      if(kind==='bus'){
        const hs=hideStationFor(endLL,p);
        if(hs?.kind==='tube')rememberMetro(p,hs.ll,hs.name);
        else if(hs?.kind==='ferry')rememberPort(p,hs.ll,hs.name);
      }else if(kind==='ferry'){
        rememberPort(p,endLL,stops[i].name);
      }else if(kind==='tube'||(kind==='rail'&&km(endLL,activeStationOf(endLL).ll)>0.35)){
        rememberMetro(p,endLL,stops[i].name);
      }
    }
  }
  const start={ll:curPos,t:nowMs()}, at=anchors[0].ll, walk=km(curPos,at)/WALK*3600000, reach=start.t+(km(curPos,at)>.05?walk:0);
  if(reach>dep){window.alert('You can’t walk to that platform before it leaves.');return render()}
  const lead=[start,{ll:reach>start.t?at:curPos,t:reach}];
  const shkM=isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(t):null;
  const tr={id:t.tripId,kind,anchors,geom:[],label:stops[i].name,checked:nowMs(),lead,dep,reach,shk:shkM||null,shifted:isTimetableOnly()};
  tr.path=[...lead,...anchors];
  const msg=`${who==='S'?'Seeker boarding':(G.phase==='carry'?'Hider (carrying Seeker) boarding':'Boarding')} ${kind==='ferry'?'ferry':'the'} ${uk(dep)} to ${t.headsign}, getting off at ${tr.label}.`;
  if(who==='S'){
    seekerMutate(s=>{s.walkFrom=null;s.trip=tr;if(kind!=='bus'&&kind!=='ferry')s.trains=(s.trains||0)+1},msg);
  }else{
    p.trip=tr;log(msg,G.phase!=='carry');render();
  }
  try{
    const geom=(await trip(t.tripId)).flatMap(l=>decode(l.legGeometry));
    if(G&&(G.gid||G.hideStart)===(game.gid||game.hideStart)){
      const cur=who==='S'?SDOC?.trip:G.p.H?.trip;
      if(cur?.id===tr.id){
        const path=[...cur.lead,...timed(geom,cur.anchors)];
        if(who==='S')seekerMutate(s=>{if(s.trip?.id===tr.id){s.trip.geom=geom;s.trip.path=path}});
        else{cur.geom=geom;cur.path=path;save();render()}
      }
    }
  }catch{}
}
async function refresh(tr,who){
  if(tr.shifted||isTimetableOnly()||/^(osm|pub):/.test(String(tr.id||'')))return;
  tr.checked=nowMs();
  try{
    const legs=await trip(tr.id);
    if(!tr.geom?.length)tr.geom=legs.flatMap(l=>decode(l.legGeometry));
    const now=legs.flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
    tr.anchors.forEach((a,i)=>{const s=now.find(c=>c.name===a.name||(a.rawName&&c.name===a.rawName)||(c.lat!=null&&a.ll&&km([c.lat,c.lon],a.ll)<=0.4)), t=s&&Date.parse(i?s.arrival:s.departure);if(t)a.t=t});
    if(tr.anchors[0]?.t)tr.dep=tr.anchors[0].t;
    tr.path=tr.geom?.length?[...tr.lead,...timed(tr.geom,tr.anchors)]:[...tr.lead,...tr.anchors];
    if(who==='S'&&ROLE==='S')seekerMutate(null,null,{noRender:true});
    else if(ROLE==='H')save();
  }catch{}
}

function hoverOsmFerry(r){
  hover.clearLayers();
  if(!r?.geom?.length)return;
  L.polyline(r.geom,{color:'#1d6fa5',weight:4,dashArray:'6 5',interactive:false}).addTo(hover);
  L.circleMarker(r.endLL,{radius:6,color:'#1d6fa5',weight:2,fillColor:'#e6f4ff',fillOpacity:1,interactive:false}).bindTooltip(r.destName).addTo(hover);
}
async function boardCustomFerry({id,fromLL,endLL,fromName,destName,operator,geom,dep,arr,srcLabel},reserveOnly){
  if(!G||G.over||G.paused||G.pausing||!canAct(ROLE))return;
  const who=ROLE, p=G.p[who], game=G;
  if(!p)return;
  const now=nowMs();
  if(hiding()&&arr>deadline()){window.alert('That crossing arrives after the hiding deadline.');return}
  if(G.phase==='seek'&&!G.moveUntil&&who==='H'&&(km(fromLL,G.zone.ll)>G.zoneR||km(endLL,G.zone.ll)>G.zoneR)){
    window.alert('That ferry goes outside your hiding zone.');return;
  }
  const anchors=[{ll:fromLL,t:dep,name:fromName},{ll:endLL,t:arr,name:destName}];
  if(reserveOnly){
    if(dep<=now){window.alert('That sailing has already departed.');return}
    const list=p.res||(p.res=[]);
    if(list.length>=MAX_RES){window.alert(`You can have up to ${MAX_RES} booked services at a time.`);return}
    if(p.trip?.id===id||list.some(r=>r.id===id)){window.alert('You already booked this crossing.');return}
    if(who==='H'&&hiding()&&inPlayArea(endLL))rememberPort(p,endLL,destName);
    const resObj={
      rid:'r'+now.toString(36)+Math.random().toString(36).slice(2,6),
      id,kind:'ferry',fromName,fromCode:null,fromLL,headsign:destName,num:operator||srcLabel,
      dep,arr,bookedAt:now,label:destName,anchors,geom:geom||[]
    };
    const msg=`${who==='S'?'Seeker booked':'Booked'} ${uk(dep)} ${srcLabel} ferry to ${destName} (arr ${hm(arr)}).`;
    hover.clearLayers();sel=null;map.closePopup();
    if(who==='S'){
      seekerMutate(s=>{
        const rl=s.res||(s.res=[]);rl.push(resObj);rl.sort((a,b)=>a.dep-b.dep);
        tryAutoBoardSeeker(s,nowMs());
      },msg);
    }else{
      list.push(resObj);list.sort((a,b)=>a.dep-b.dep);log(msg,true);render();
    }
    return;
  }
  if(p.trip)return;
  if(who==='S'){
    if(blocked('board')){window.alert((G.jam||0)>nowMs()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.');return}
    if(!(await checkJammedDoor('ferry '+(operator||destName))))return;
    if(!G||(G.gid||G.hideStart)!==(game.gid||game.hideStart)||G.paused||G.pausing||SDOC?.trip)return;
  }
  const curPos=who==='S'?SDOC.pos:G.p.H.pos;
  const walkMs=km(curPos,fromLL)>.05?km(curPos,fromLL)/WALK*3600000:0, reach=now+walkMs;
  if(reach>dep+60000){window.alert('You can’t walk to that terminal before departure.');return}
  const effDep=Math.max(dep,reach), effArr=effDep+(arr-dep);
  const lead=[{ll:curPos,t:now},{ll:walkMs>0?fromLL:curPos,t:reach}];
  const useAnchors=[{ll:fromLL,t:effDep,name:fromName},{ll:endLL,t:effArr,name:destName}];
  const tr={id,kind:'ferry',anchors:useAnchors,geom:geom||[],label:destName,checked:now,lead,dep:effDep,reach,shifted:true};
  tr.path=geom?.length?[...lead,...timed(geom,useAnchors)]:[...lead,...useAnchors];
  if(who==='H'&&hiding()&&inPlayArea(endLL))rememberPort(p,endLL,destName);
  const msg=`${who==='S'?'Seeker boarding':'Boarding'} ${srcLabel} ferry${operator?' ('+operator+')':''} to ${destName} (arr ${hm(effArr)}).`;
  hover.clearLayers();sel=null;map.closePopup();
  if(who==='S')seekerMutate(s=>{s.trip=tr},msg);
  else{p.trip=tr;log(msg,true);render()}
}
async function boardScheduledFerry(item,reserveOnly){
  if(!item)return;
  if(item.kind==='transitous'){
    if(!G||G.over||G.paused||G.pausing||!canAct(ROLE))return;
    choose(item.rawT,'ferry');
    const lastIdx=sel.stops.length-1;
    if(lastIdx<0)return;
    if(reserveOnly)return reserve(lastIdx);
    return ride(lastIdx);
  }
  return boardCustomFerry({
    id:item.id,fromLL:item.fromLL,endLL:item.endLL,
    fromName:item.fromName,destName:item.destName,
    operator:item.operator,geom:item.geom,
    dep:item.dep,arr:item.arr,srcLabel:item.srcLabel||'Scheduled'
  },!!reserveOnly);
}

// Early train booking & auto-boarding helpers
function etaForStation(p,st){
  if(!p||!st)return null;
  const list=p.res||[];
  for(let i=list.length-1;i>=0;i--){
    const end=list[i].anchors?.at(-1);
    if(end&&km(end.ll,st.ll)<=1.5&&end.t>nowMs())return end.t;
  }
  if(p.trip){
    const end=p.trip.path.at(-1);
    if(end&&km(end.ll,st.ll)<=1.5&&end.t>nowMs())return end.t;
  }
  return null;
}
function nearResStation(pos,r){
  const d=km(pos,r.fromLL);
  return d<=(r.kind==='ferry'?1.5:.8)||(!!r.fromCode&&activeStationOf(pos).c===r.fromCode&&d<=1.2);
}
async function reserve(i){
  const who=ROLE, p=G.p[who], game=G, {t,dep,stops,kind}=sel;
  if(!p||!canAct(who)||dep<=nowMs())return;
  const list=p.res||(p.res=[]);
  if(list.length>=MAX_RES){window.alert(`You can have up to ${MAX_RES} booked trains at a time.`);return}
  if(p.trip?.id===t.tripId||list.some(r=>r.id===t.tripId)){window.alert('You already booked this service.');return}
  const anchors=[anchor(t.place,t.place.departure),...stops.slice(0,i+1).map(s=>anchor(s,s.arrival))];
  const arr=anchors.at(-1).t, destLL=anchors.at(-1).ll;
  if(hiding()&&arr>deadline()){window.alert('That service arrives after the hiding deadline.');return}
  if(who==='H'&&hiding()){
    if(inPlayArea(destLL)){
      if(kind==='bus'){
        const hs=hideStationFor(destLL,p);
        if(hs?.kind==='tube')rememberMetro(p,hs.ll,hs.name);
        else if(hs?.kind==='ferry')rememberPort(p,hs.ll,hs.name);
      }else if(kind==='ferry'){
        rememberPort(p,destLL,stops[i].name);
      }else if(kind==='tube'||(kind==='rail'&&km(destLL,activeStationOf(destLL).ll)>0.35)){
        rememberMetro(p,destLL,stops[i].name);
      }
    }
  }
  if(G.phase==='seek'&&!G.moveUntil&&who==='H'&&(km(anchors[0].ll,G.zone.ll)>G.zoneR||km(destLL,G.zone.ll)>G.zoneR)){
    window.alert('That service goes outside your hiding zone.');return;
  }
  const nearFrom=activeStationOf(anchors[0].ll), fromSt=(kind==='rail'&&km(anchors[0].ll,nearFrom.ll)<=.5)?nearFrom:null;
  const r={
    rid:'r'+utcNow().toString(36)+Math.random().toString(36).slice(2,6),
    id:t.tripId,kind,fromName:fromSt?fromSt.n:(t.place.name||activeStationOf(anchors[0].ll).n),fromCode:fromSt?fromSt.c:null,fromLL:anchors[0].ll,
    headsign:t.headsign||'',num:number(t),shk:(isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(t):null),dep,arr,bookedAt:nowMs(),label:stops[i].name,anchors,geom:[]
  };
  sel=null;
  const msg=`${who==='S'?'Seeker booked':'Booked'} ${uk(dep)} from ${r.fromName} to ${r.label} (arr ${hm(arr)}).`;
  if(who==='S'){
    seekerMutate(s=>{
      const rl=s.res||(s.res=[]);
      rl.push(r);rl.sort((a,b)=>a.dep-b.dep);
      tryAutoBoardSeeker(s,nowMs());
    },msg);
  }else{
    list.push(r);list.sort((a,b)=>a.dep-b.dep);
    log(msg,true);render();
  }
  try{
    const geom=(await trip(t.tripId)).flatMap(l=>decode(l.legGeometry));
    if(G&&(G.gid||G.hideStart)===(game.gid||game.hideStart)){
      const curList=who==='S'?SDOC?.res:G.p.H?.res;
      const cur=(curList||[]).find(x=>x.rid===r.rid);
      if(cur){cur.geom=geom;render()}
    }
  }catch{}
}
function cancelRes(rid){
  if(G?.paused||G?.pausing)return;
  if(ROLE==='S'){
    const idx=(SDOC?.res||[]).findIndex(r=>r.rid===rid);if(idx<0)return;
    const r=SDOC.res[idx];
    seekerMutate(s=>{s.res.splice(idx,1)},`Seeker cancelled booked ${uk(r.dep)} from ${r.fromName} to ${r.label}.`);
    return;
  }
  const list=G.p.H?.res;if(!list)return;
  const idx=list.findIndex(r=>r.rid===rid);if(idx<0)return;
  const [r]=list.splice(idx,1);
  log(`Cancelled booked ${uk(r.dep)} from ${r.fromName} to ${r.label}.`,true);render();
}
function boardReservationFor(p,who,rid,atMs=nowMs(),opts={}){
  const list=p?.res;if(!p||p.trip||!list?.length)return false;
  const idx=list.findIndex(r=>r.rid===rid);if(idx<0)return false;
  const r=list[idx], liveNow=opts.liveNow??nowMs();
  if(atMs>=r.dep||!nearResStation(p.pos,r))return false;
  const dist=km(p.pos,r.fromLL), walk=dist>.05?dist/WALK*3600000:0, reach=atMs+walk;
  if(reach>r.dep)return false;
  list.splice(idx,1);
  const start={ll:p.pos,t:atMs};
  const lead=[start,{ll:reach>atMs?r.fromLL:p.pos,t:reach}];
  const tr={id:r.id,kind:r.kind,anchors:r.anchors,geom:r.geom||[],label:r.label,checked:0,lead,dep:r.dep,reach,shk:r.shk||null};
  tr.path=tr.geom.length?[...lead,...timed(tr.geom,tr.anchors)]:[...lead,...r.anchors];
  p.trip=tr;
  const msg=`${who==='S'?'Seeker auto-boarded':'Auto-boarded'} reserved ${uk(r.dep)} from ${r.fromName} to ${r.label}.`;
  const logTs=Math.min(liveNow,atMs+1);
  if(who==='S'){
    if(r.kind!=='bus'&&r.kind!=='ferry')p.trains=(p.trains||0)+1;
    (p.logS||=[]).unshift(logEntry(msg,false,logTs));
  }else{
    if(opts.deferSave)pushLogH(msg,true,logTs);
    else log(msg,true,logTs);
  }
  // Only refresh live/active trips (never async-mutate already-finished offline trips)
  if(tr.path.at(-1).t>liveNow)refresh(tr,who);
  return true;
}
function cursesAt(t){
  return(G?.curses||[]).filter(c=>!c.until||c.until>t);
}
function seekerBoardBlockedAt(s,t){
  if((s?.jam||0)>t)return true;
  return cursesAt(t).some(c=>c.block==='board'||c.block==='both'||c.name==='Jammed Door'||(c.frozenUntil&&c.frozenUntil>t));
}
function finishHiderTrip(p,tr){
  const last=tr.path.at(-1);
  p.from=tr.path.at(-2)?.ll;p.pos=last.ll;p.arrived=last.t;p.trip=null;
  if(inPlayArea(last.ll)){
    if(tr.kind==='ferry')rememberPort(p,last.ll,tr.label);
    else if(tr.kind==='tube'||(tr.kind==='rail'&&km(last.ll,activeStationOf(last.ll).ll)>0.35))rememberMetro(p,last.ll,tr.label);
  }
  if(G.phase==='carry')pushLogH(`Hider (carrying Seeker) arrived at ${tr.label}.`,false,last.t);
  else if(G.phase==='hide'||G.moveUntil)pushLogH(`Arrived at ${tr.label}.`,true,last.t);
  return last.t;
}
function finishSeekerTrip(s,tr){
  const last=tr.path.at(-1);
  const appPt=approachPoint(tr.path,last.t)||tr.path.at(-2)?.ll;
  s.from=appPt;s.walkFrom=tr.walk?appPt:null;s.pos=last.ll;s.arrived=last.t;
  if(tr.kind==='rail'){
    checkSeekerTrapsOnTrip(s,tr,last.t);
    (s.completedRails||=[]).push({key:tr.id+'_'+last.t,dep:tr.dep||0,anchors:tr.anchors||[],path:compactPath(tr.path,tr.anchors),label:tr.label});
  }else if(tr.walk){
    (s.recentWalks||=[]).push({ll:roundLL(last.ll),t:last.t});
    if(tr.fogStop){
      const fogC=curses().find(c=>c.fog);
      if(fogC){
        if(!s.curseOps)s.curseOps={};
        s.curseOps[fogC.cid||fogC.name]={...(s.curseOps[fogC.cid||fogC.name]||{}),fogAtJunction:true,updatedAt:last.t};
      }
    }
    const wDist=(tr.path||[]).reduce((n,pt,i)=>i?n+km(tr.path[i-1].ll,pt.ll):0,0);
    for(const wc of curses().filter(c=>c.walkMin&&wDist>=c.walkMin)){
      if(!s.curseOps)s.curseOps={};
      s.curseOps[wc.cid||wc.name]={...(s.curseOps[wc.cid||wc.name]||{}),cleared:true,updatedAt:last.t};
      (s.logS||=[]).unshift(logEntry(`${wc.name}: Seeker completed a ${Math.round(wDist*1000)} m continuous walk — curse cleared!`,false,last.t));
    }
  }
  s.trip=null;
  (s.logS||=[]).unshift(logEntry(`Seeker arrived at ${tr.label}.`,false,last.t));
  return last.t;
}
// Chronologically replays completed Hider trips & onward booked connections up to `now` (works identically offline & online)
function replayHiderTo(now){
  const p=G.p.H;if(!p)return false;
  let changed=false, simT=Math.min(now,p.arrived||G.hideStart||G.carryStart||now);
  const hideEnd=G.hideStart+hideDurMs();
  for(let step=0;step<24;step++){
    if(p.trip){
      const last=p.trip.path.at(-1);
      if(last.t<=now){
        simT=finishHiderTrip(p,p.trip);
        changed=true;
      }else{
        if(p.trip.id&&now-p.trip.checked>60000)refresh(p.trip,'H');
        break;
      }
    }
    const list=p.res;
    if(!list?.length||!canAct('H'))break;
    list.sort((a,b)=>a.dep-b.dep);
    let boarded=false;
    for(let i=0;i<list.length;i++){
      const r=list[i];
      const tTry=Math.min(now,Math.max(simT,r.bookedAt||0));
      // Stop boarding if hiding or Move card had already ended while Hider was at a valid hiding spot
      if(G.phase==='hide'&&tTry>=hideEnd&&canHideHere(p.pos,p))break;
      if(G.moveUntil&&tTry>=G.moveUntil&&canHideHere(p.pos,p))break;
      const dl=G.moveUntil?G.moveUntil:(G.phase==='hide'?((tTry<hideEnd||canHideHere(p.pos,p))?hideEnd:Infinity):Infinity);
      if(hiding()&&r.arr>dl){
        list.splice(i,1);i--;
        pushLogH(`Dropped reserved ${uk(r.dep)} to ${r.label} (arrives after hiding deadline).`,true,Math.min(now,tTry+1));
        changed=true;continue;
      }
      if(G.phase==='seek'&&!G.moveUntil&&(G.locked||km(r.anchors.at(-1).ll,G.zone.ll)>G.zoneR)){
        list.splice(i,1);i--;
        pushLogH(`Dropped reserved ${uk(r.dep)} to ${r.label} (outside zone / endgame).`,true,Math.min(now,tTry+1));
        changed=true;continue;
      }
      if(tTry>=r.dep){
        list.splice(i,1);i--;
        pushLogH(`Missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (already departed).`,true,Math.min(now,Math.max(tTry,r.dep)));
        changed=true;continue;
      }
      if(!nearResStation(p.pos,r))continue;
      const dist=km(p.pos,r.fromLL), walk=dist>.05?dist/WALK*3600000:0;
      if(tTry+walk>r.dep){
        list.splice(i,1);i--;
        pushLogH(`Missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (not enough time to reach platform).`,true,Math.min(now,tTry+1));
        changed=true;continue;
      }
      if(boardReservationFor(p,'H',r.rid,tTry,{liveNow:now,deferSave:true})){
        boarded=true;changed=true;break;
      }
    }
    if(!boarded)break;
  }
  // Clean up any remaining reservations whose departure passed while we were elsewhere or aboard another trip
  const list=p.res;
  if(list?.length){
    for(let i=list.length-1;i>=0;i--){
      const r=list[i];
      if(now>=r.dep){
        list.splice(i,1);
        pushLogH(`Missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (already departed).`,true,Math.min(now,r.dep));
        changed=true;
      }else if(hiding()&&r.arr>deadline()){
        list.splice(i,1);
        pushLogH(`Dropped reserved ${uk(r.dep)} to ${r.label} (arrives after hiding deadline).`,true,now);
        changed=true;
      }else if(G.phase==='seek'&&!G.moveUntil&&(G.locked||km(r.anchors.at(-1).ll,G.zone.ll)>G.zoneR)){
        list.splice(i,1);
        pushLogH(`Dropped reserved ${uk(r.dep)} to ${r.label} (outside zone / endgame).`,true,now);
        changed=true;
      }
    }
  }
  return changed;
}
function tryAutoBoardHider(now){
  return replayHiderTo(now);
}
// Chronologically replays completed Seeker trips & onward booked connections up to `now`
function replaySeekerTo(s,now){
  if(!s)return false;
  let changed=false, simT=Math.min(now,s.arrived||G.seekStart||G.hideStart||now);
  for(let step=0;step<24;step++){
    if(s.trip){
      const last=s.trip.path.at(-1);
      if(last.t<=now){
        simT=finishSeekerTrip(s,s.trip);
        changed=true;
      }else{
        if(s.trip.id&&now-s.trip.checked>60000)refresh(s.trip,'S');
        else if(s.trip.walk){
          const curPos=where(s), lastW=(s.recentWalks||[]).at(-1);
          if(!lastW||km(lastW.ll,curPos)>=.12){
            (s.recentWalks||=[]).push({ll:roundLL(curPos),t:now});
            if(s.recentWalks.length>25)s.recentWalks.shift();
            changed=true;
          }
        }
        break;
      }
    }
    const list=s.res;
    if(!list?.length||!canAct('S'))break;
    list.sort((a,b)=>a.dep-b.dep);
    let boarded=false;
    for(let i=0;i<list.length;i++){
      const r=list[i];
      let tTry=Math.min(now,Math.max(simT,r.bookedAt||0));
      if(G.seekStart&&tTry<G.seekStart)tTry=Math.min(now,G.seekStart);
      if(tTry>=r.dep){
        list.splice(i,1);i--;
        (s.logS||=[]).unshift(logEntry(`Seeker missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (already departed).`,false,Math.min(now,Math.max(tTry,r.dep))));
        changed=true;continue;
      }
      if(!nearResStation(s.pos,r))continue;
      const dist=km(s.pos,r.fromLL), walk=dist>.05?dist/WALK*3600000:0;
      if(tTry+walk>r.dep){
        list.splice(i,1);i--;
        (s.logS||=[]).unshift(logEntry(`Seeker missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (not enough time to reach platform).`,false,Math.min(now,tTry+1)));
        changed=true;continue;
      }
      if(seekerBoardBlockedAt(s,tTry))continue;
      if(boardReservationFor(s,'S',r.rid,tTry,{liveNow:now})){
        boarded=true;changed=true;break;
      }
    }
    if(!boarded)break;
  }
  const list=s.res;
  if(list?.length){
    for(let i=list.length-1;i>=0;i--){
      const r=list[i];
      if(now>=r.dep){
        list.splice(i,1);
        (s.logS||=[]).unshift(logEntry(`Seeker missed reserved ${uk(r.dep)} from ${r.fromName} to ${r.label} (already departed).`,false,Math.min(now,r.dep)));
        changed=true;
      }
    }
  }
  return changed;
}
function tryAutoBoardSeeker(s,now){
  return replaySeekerTo(s,now);
}
async function rollAndBoardRes(rid){
  if(ROLE!=='S'||!G||G.over||G.paused||G.pausing||!SDOC)return;
  const r=(SDOC.res||[]).find(x=>x.rid===rid);
  if(!r||SDOC.trip||!canAct('S'))return;
  if(nowMs()>=r.dep){window.alert('That reserved service has already departed.');return}
  if(blocked('board')){window.alert((G.jam||0)>nowMs()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.');return}
  const label=(r.kind==='bus'?'bus ':r.kind==='ferry'?'ferry ':'train ')+(r.num||r.headsign||r.label);
  if(!(await checkJammedDoor(label)))return;
  if(!G||G.over||SDOC?.trip)return;
  seekerMutate(s=>{boardReservationFor(s,'S',rid,nowMs())});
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
const hm=ms=>{const o={timeZone:displayTz()}, d=new Date(ms);return d.toLocaleDateString('en-GB',o)===new Date(nowMs()).toLocaleDateString('en-GB',o)?d.toLocaleTimeString('en-GB',{...o,hour:'2-digit',minute:'2-digit'}):uk(ms)};
async function offer(to,dest){
  const who=ROLE, p=G.p[who], box=document.createElement('div');
  if(!p)return;
  box.className='pop pop-wide';
  const pop=L.popup({minWidth:300,maxWidth:380,autoPanPaddingTopLeft:[16,60],autoPanPaddingBottomRight:[16,16]}).setLatLng(to).setContent(box).openOn(map);
  if(G.phase==='seek'&&!G.moveUntil&&who==='H'&&km(to,G.zone.ll)>G.zoneR){box.textContent='That is outside your hiding zone.';pop.update();return}
  box.innerHTML=(dest?`<b>${esc(dest.n)}</b>`:'')+'<span class="mut">Finding routes…</span>';pop.update();
  let hideSt=null;
  if(who==='H'&&hiding()&&inPlayArea(to)){
    hideSt=hideStationFor(to,p)||await findMetroNear(to);
  }
  const from=where(p);
  const blackedOut=who==='S'&&curses().some(c=>c.blackout);
  try{
    const planTimeQ=isTimetableOnly()?`&time=${encodeURIComponent(new Date(nowMs()).toISOString())}`:'';
    const j=blackedOut?{}:await json(`${activeApi()}/plan?fromPlace=${from}&toPlace=${to}&transitModes=BUS,FERRY&directModes=WALK&maxDirectTime=43200&pedestrianSpeed=1.25${planTimeQ}`).catch(()=>({}));
    if(isTimetableOnly()&&j.itineraries){for(const it of j.itineraries){for(const l of (it.legs||[])){l.realTime=false;if(l.scheduledStartTime)l.startTime=l.scheduledStartTime;if(l.scheduledEndTime)l.endTime=l.scheduledEndTime;for(const x of (l.intermediateStops||[])){if(x.scheduledArrival)x.arrival=x.scheduledArrival;if(x.scheduledDeparture)x.departure=x.scheduledDeparture}}if(it.legs?.length){it.startTime=it.legs[0].startTime;it.endTime=it.legs.at(-1).endTime}}}
    const noBoard=who==='S'&&(blocked('board')||blackedOut);
    const ok=noBoard?[]:[...(j.direct||[]),...(j.itineraries||[])].filter(it=>
      !p.trip&&it.legs.some(l=>l.mode==='BUS'||l.mode==='FERRY')&&it.legs.every(l=>l.mode==='WALK'||l.mode==='BUS'||l.mode==='FERRY')&&
      it.legs.reduce((n,l)=>n+(l.mode==='BUS'?miles([l.from.lat,l.from.lon],[l.to.lat,l.to.lon]):0),0)<=BUS_LIMIT&&
      (!hiding()||Date.parse(it.endTime)<=deadline())).slice(0,4);
    let trains=[], ferries=[];
    const here=activeStationOf(p.pos), trainFrom=km(p.pos,here.ll)<=.5?here.ll:p.pos;
    if(dest&&dest.kind!=='ferry'&&!p.trip&&!noBoard){
      const matchDest=t=>t.nextStops.find(x=>km([x.lat,x.lon],dest.ll)<=1.2||(!dest.abroadHub&&dest.c&&inPlayArea([x.lat,x.lon])&&activeStationOf([x.lat,x.lon]).c===dest.c));
      const railHits=(await departuresAt(trainFrom,'rail').catch(()=>[])).map(t=>({t,kind:'rail',stop:matchDest(t)}))
        .filter(x=>x.stop&&(!hiding()||Date.parse(x.stop.arrival)<=deadline()));
      const tubeHits=railHits.length<3?(await departuresAt(trainFrom,'tube').catch(()=>[])).map(t=>({t,kind:'tube',stop:matchDest(t)}))
        .filter(x=>x.stop&&(!hiding()||Date.parse(x.stop.arrival)<=deadline())):[];
      trains=[...railHits,...tubeHits].sort((a,b)=>Date.parse(a.t.place.departure)-Date.parse(b.t.place.departure)).slice(0,4);
    }
    if(dest&&!p.trip&&!noBoard&&nearKnownPort(p.pos,5)&&nearKnownPort(dest.ll,5))
      ferries=(await departuresAt(p.pos,'ferry').catch(()=>[])).map(t=>({t,stop:t.nextStops.find(x=>km([x.lat,x.lon],dest.ll)<=3)}))
        .filter(x=>x.stop&&(!hiding()||Date.parse(x.stop.arrival)<=deadline())).slice(0,3);
    box.textContent='';
    if(dest){const title=box.appendChild(document.createElement('b'));title.textContent=dest.n}
    if(who==='H'&&hiding()&&!hideSt){
      const note=box.appendChild(document.createElement('div'));note.className='mut';note.style.marginBottom='6px';
      const rTxt=defaultZoneR()<1?`${Math.round(defaultZoneR()*1000)} m`:`${defaultZoneR()} km`;
      note.textContent=inPlayArea(to)?`Transit only: more than ${rTxt} from a ${playAreaLabel()} transit station or ferry port (you must end hiding within ${rTxt} of one).`:`Transit only: outside ${playAreaLabel()} (travel allowed, but you can only hide in ${playAreaLabel()}).`;
    }
    const list=box.appendChild(document.createElement('div'));list.className='pop-list';
    const addRow=(left,right,fn,disabled)=>{
      const b=list.appendChild(document.createElement('button'));
      b.innerHTML=`<span>${esc(left)}</span><span class="mono">${esc(right)}</span>`;
      b.disabled=!!disabled;b.onclick=fn;
    };
    // walking is always possible (unless frozen by Long Shot), with Impenetrable Fog & Right Turn enforced
    const route=(j.direct||[]).find(it=>it.legs.every(l=>l.mode==='WALK'));
    let way=route?[from,...route.legs.flatMap(l=>decode(l.legGeometry)),to]:[from,to];
    const fogC=who==='S'?curses().find(c=>c.fog):null;
    const rtActive=who==='S'&&curses().some(c=>c.rightTurn);
    const threeLeg=who==='S'&&curses().some(c=>c.threeLeg);
    const slowCurse=who==='S'&&curses().some(c=>c.egg||c.slowWalk);
    const walkSpeed=threeLeg?2.25:(rtActive||slowCurse)?3.0:WALK;
    if(threeLeg)way=trimPath(way,0.5);
    if(fogC&&!fogC.fogAtJunction)way=trimWalkForFog(way);
    const walkApproach=rtActive?(p.trip?.walk?(approachPoint(p.trip.path,nowMs())||p.walkFrom):(p.walkFrom||(p.from&&km(p.from,from)<=0.12?p.from:null))):null;
    const leftTurn=rtActive?detectLeftTurn(way,walkApproach):null;
    const leftBlocked=!!leftTurn;
    const length=way.reduce((n,x,i)=>i?n+km(way[i-1],x):0,0), eta=nowMs()+length/walkSpeed*3600000;
    if(who==='S'&&isFrozen()){
      const frzC=curses().find(c=>c.frozenUntil&&c.frozenUntil>nowMs());
      const m=list.appendChild(document.createElement('span'));m.className='mut';
      m.textContent=frzC?`${frzC.name}: you are frozen and cannot walk until ${uk(frzC.frozenUntil)}.`:'You are frozen and cannot walk right now.';
    }else if(fogC&&fogC.fogAtJunction){
      addRow('Roll die at street junction (Impenetrable Fog)','Required',()=>{map.closePopup();fogJunctionRoll()});
    }else if(leftBlocked){
      const m=list.appendChild(document.createElement('span'));m.className='mut';
      m.textContent=leftTurn.atStart?`Right Turn curse: left turn blocked (~${Math.round(Math.abs(leftTurn.deg))}°) — walk straight ahead, turn right, or turn 180° back.`:`Right Turn curse: route blocked (contains a ~${Math.round(Math.abs(leftTurn.deg))}° left turn) — walk straight ahead, turn right, or turn 180° back.`;
    }else{
      const wLabel=fogC?`Walk ${(length*1000).toFixed(0)} m to next junction (Fog)`:`Walk ${length.toFixed(1)} km${rtActive?' (Right Turn)':route?'':' (direct)'}`;
      addRow(wLabel,`arr ${hm(eta)}`,async()=>{
        if(!G||!canAct(who)||(G.p[who].trip&&!G.p[who].trip.walk))return;
        let line=[where(G.p[who]),...way.slice(1)], note=who==='S'?'Seeker set off on foot.':'Set off on foot.';
        if(who==='S'&&curses().some(c=>c.name==='Gambler’s Feet')){
          const roll=await rollDice(1,'Curse of the Gambler’s Feet','Roll 1 die before walking (caps this walk to 50 m × roll).',
            total=>[`Rolled ${total} — walk up to ${total*50} m.`,'ok'],{cancel:true});
          if(!roll||!G||!canAct(who)||(G.p[who].trip&&!G.p[who].trip.walk))return;
          line=trimPath([where(G.p[who]),...way.slice(1)],roll.total*.05);
          note=`Gambler’s Feet: rolled ${roll.total}, walking up to ${roll.total*50} m.`;
        }
        let t=nowMs();
        const tr={walk:true,fogStop:!!fogC,label:fogC?'next street junction':'your walking destination',path:line.map((x,i)=>({ll:x,t:i?t+=km(line[i-1],x)/walkSpeed*3600000:t}))};
        sel=null;map.closePopup();
        if(who==='S')seekerMutate(s=>{if(s.trip?.walk)s.walkFrom=approachPoint(s.trip.path,nowMs())||s.walkFrom;s.trip=tr},note);
        else{if(hideSt?.kind==='tube')rememberMetro(G.p.H,hideSt.ll,hideSt.name);else if(hideSt?.kind==='ferry')rememberPort(G.p.H,hideSt.ll,hideSt.name);G.p.H.trip=tr;log(G.phase==='carry'?'Hider (carrying Seeker) set off on foot.':note,G.phase!=='carry');render()}
      },hiding()&&eta>deadline());
    }
    if(noBoard){
      const m=list.appendChild(document.createElement('span'));m.className='mut';
      m.textContent=blackedOut?'Blackout active: transit planner hidden for 20 min (blind walking allowed).':(G.jam||0)>nowMs()?`Transit blocked (Jammed Door) until ${hm(G.jam)}.`:'Transit blocked until curse is cleared.';
    }
    for(const{t,kind:tKind,stop}of trains){
      const num=number(t), shk=isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(t):null;
      const b=list.appendChild(document.createElement('button'));
      if(shk)b.style.borderLeft=`4px solid ${shk.color}`;
      const lbl=tKind==='tube'?(num?'Tube/Local '+num:'Tube/Local'):(num?(shk?num:'Train '+num):'Train');
      b.innerHTML=`<span>${shk?shinkansenBadgeHtml(shk,true)+' ':''}${esc(lbl)}</span><span class="mono">${esc(`${hm(Date.parse(t.place.departure))}–${hm(Date.parse(stop.arrival))}`)}</span>`;
      b.onclick=()=>{
        if(!G||G.p[who].trip||!canAct(who))return;choose(t,tKind||'rail');const i=sel.stops.findIndex(x=>x.name===stop.name);map.closePopup();if(i>=0)ride(i);
      };
    }
    for(const{t,stop}of ferries){
      const op=isJP()&&typeof jpTranslateService==='function'?(jpTranslateService(t.routeShortName||'')||jpTranslateAgency(t.agencyName||'')||'Ferry'):(t.routeShortName||t.agencyName||'Ferry');
      addRow(`Ferry (${op})`,`${hm(Date.parse(t.place.departure))}–${hm(Date.parse(stop.arrival))}`,()=>{
        if(!G||G.p[who].trip||!canAct(who))return;choose(t,'ferry');const i=sel.stops.findIndex(x=>x.name===stop.name);map.closePopup();if(i>=0)ride(i);
      });
    }
    if(!ferries.length&&!p.trip&&!noBoard&&(nearKnownPort(p.pos,5)||dest?.kind==='ferry')){
      const pubHits=(isNYC()&&typeof publishedNycFerriesNear==='function'?publishedNycFerriesNear(p.pos,nowMs(),null):isJP()&&typeof publishedJpFerriesNear==='function'?publishedJpFerriesNear(p.pos,nowMs(),null):(isCH()?[]:publishedFerriesNear(p.pos,nowMs(),null))).filter(it=>km(it.endLL,to)<=6).slice(0,3);
      for(const it of pubHits){
        addRow(`Ferry (${it.operator})`,`${hm(it.dep)}–${hm(it.arr)}`,()=>boardScheduledFerry(it,false),hiding()&&it.arr>deadline());
      }
      if(!pubHits.length){
        const osmList=await loadOsmFerriesNear(p.pos).catch(()=>[]);
        const hit=osmList.find(r=>km(r.endLL,to)<=6);
        if(hit&&hit.durationMins>0&&!hit.footNo){
          const slots=osmScheduledDepartures(hit,nowMs(),3);
          for(const sl of slots){
            addRow(`OSM Ferry (${hit.operator||hit.destName})`,`${hm(sl.dep)}–${hm(sl.arr)}`,()=>boardScheduledFerry({
              id:`osm:${hit.osmId}:${sl.dep}`,fromLL:hit.startLL,endLL:hit.endLL,fromName:hit.fromName,destName:hit.destName,
              operator:hit.operator,geom:hit.geom,dep:sl.dep,arr:sl.arr,srcLabel:'OSM'
            },false),hiding()&&sl.arr>deadline());
          }
        }
        if(hit||nearKnownPort(to,5)){
          const gl=list.appendChild(document.createElement('a'));
          gl.href=gmapsTransitUrl(from,to);gl.target='_blank';gl.rel='noopener';
          gl.className='mut';gl.style.cssText='display:block;padding:4px 2px';
          gl.textContent='No published timetable for this crossing — check Google Maps ↗';
        }
      }
    }
    for(const it of ok){
      const hasFerry=it.legs.some(l=>l.mode==='FERRY');
      const modes=it.legs.filter(l=>l.mode==='BUS'||l.mode==='FERRY').map(l=>{const rn=isJP()&&typeof jpTranslateService==='function'?jpTranslateService(l.routeShortName||''):(l.routeShortName||'');return(l.mode==='FERRY'?'Ferry':'Bus')+(rn?' '+rn:'')}).join(' → ');
      addRow(modes||(hasFerry?'Ferry':'Bus'),`${hm(Date.parse(it.startTime))}–${hm(Date.parse(it.endTime))}`,async()=>{
        if(!G||G.p[who].trip||!canAct(who)||Date.parse(it.endTime)<nowMs())return;
        if(who==='S'&&!(await checkJammedDoor(modes||'transit'))){map.closePopup();return}
        if(!G||G.p[who].trip||!canAct(who)||Date.parse(it.endTime)<nowMs())return;
        const curPos=who==='S'?SDOC.pos:G.p.H.pos, t0=nowMs();
        const path=[{ll:curPos,t:t0},...it.legs.flatMap(l=>timed(decode(l.legGeometry),[anchor(l.from,l.startTime),anchor(l.to,l.endTime)]))];
        const n=it.legs.findIndex(l=>l.mode==='BUS'||l.mode==='FERRY'), leg0=it.legs[n], reach=n?Date.parse(it.legs[n-1].endTime):t0;
        const lead=[{ll:curPos,t:t0},...path.filter(x=>x.t<reach).slice(1),{ll:[leg0.from.lat,leg0.from.lon],t:reach}];
        const anchors=[anchor(leg0.from,leg0.startTime),...it.legs.filter(l=>l.mode==='BUS'||l.mode==='FERRY').flatMap(l=>[...(l.intermediateStops||[]),l.to]).map(x=>anchor(x,x.arrival))];
        const tr={path,lead,reach,anchors,dep:Date.parse(leg0.startTime),kind:hasFerry?'ferry':'bus',label:hasFerry?'your ferry destination':'your bus destination'};
        const msg=`${who==='S'?'Seeker set off':'Set off'} via ${modes||'transit'}.`;
        sel=null;map.closePopup();
        if(who==='S')seekerMutate(s=>{s.trip=tr},msg);
        else{if(hideSt?.kind==='tube')rememberMetro(G.p.H,hideSt.ll,hideSt.name);else if(hideSt?.kind==='ferry')rememberPort(G.p.H,hideSt.ll,hideSt.name);G.p.H.trip=tr;log(G.phase==='carry'?`Hider (carrying Seeker) set off via ${modes||'transit'}.`:msg,G.phase!=='carry');render()}
      });
    }
    if(pop.isOpen())pop.update();
  }catch(e){box.textContent=`Couldn’t plan a route (${e.message}).`;if(pop.isOpen())pop.update()}
}
map.on('click',e=>{
  const pt=[+e.latlng.lat.toFixed(5),+e.latlng.lng.toFixed(5)];
  if(ROLE==='H'&&G&&!G.over&&!G.paused&&!G.pausing){
    if(traceBuild&&G.pending&&traceBuild.qid===G.pending.id){
      if(traceBuild.mode==='street')selectStreetAt(pt);
      else extendTraceTo(pt);
      return;
    }
    if(G.touristPick){
      if(km(pt,G.touristPick.center)>G.touristPick.r){
        window.alert(`Pick a spot within ${Math.round((G.touristPick.r||0.5)*1000)} m of the Seeker (inside the dashed amber circle).`);return;
      }
      G.touristPick.spot=pt;save();render(true);return;
    }
    if(G.frozenDotPick){
      if(km(pt,G.frozenDotPick.center)<G.frozenDotPick.minKm){
        window.alert('Frozen Dot: place your pin at least 1,000 ft (305 m) away from the Seeker’s current position (outside the dashed circle).');return;
      }
      G.frozenDotPick.spot=pt;save();render(true);return;
    }
    if(G.mtaPick){
      if(km(pt,G.mtaPick.center)>G.mtaPick.r){
        window.alert(`Pick a spot within ${Math.round((G.mtaPick.r||0.8)*1000)} m of the Seeker (inside the dashed amber circle).`);return;
      }
      if(G.hide?.ll&&km(pt,G.hide.ll)<=km(G.mtaPick.center,G.hide.ll)){
        window.alert('Mediocre Travel Agent casting cost: the chosen spot must be further from your hiding spot than the Seeker’s current location.');return;
      }
      G.mtaPick.spot=pt;save();render(true);return;
    }
  }
  if(!G||G.over||!canAct(ROLE)||!G.p[ROLE]||(ROLE==='S'&&isFrozen())||(G.p[ROLE].trip&&!G.p[ROLE].trip.walk))return;
  offer(pt);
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
  let to=P&&(P.find((x,i)=>x.t>nowMs()&&miles(here,x.ll)>.05)||P.at(-1)).ll, from=here;
  if(!to){if(!p.from)return;from=p.from;to=here}
  const d=km(from,to);if(d<.01)return;
  return[here[0]+(to[0]-from[0])*mi/d,here[1]+(to[1]-from[1])*mi/d];
}
function showPreview(id){
  preview.clearLayers();const q=id&&lookupRule(id);if(!q||!G||ROLE!=='S')return;
  const here=where(G.p.S);
  if(q.r)ring(here,q.r,preview);
  if(q.m){ring(here,q.m,preview);const end=ahead(G.p.S,q.m);if(end)divider(here,end,preview)}
}
const second=ms=>new Date(ms).toLocaleTimeString('en-GB',{timeZone:displayTz()});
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
  const m=lookupRule(t.id).m, gone=km(start,end);ring(start,m,live);
  if($('gone')){$('gone').textContent=gone.toFixed(2);$('tsend').disabled=gone<m||!!G.pending||blocked('ask')}
}
async function send(id,extra){
  const qRule=lookupRule(id);
  if(!qRule||G.paused||G.pausing||G.pending||blocked('ask')||G.moveUntil||G.count[id]||G.banned.includes(id)||G.vetoed?.includes(id))return;
  if(qRule.noZone&&G.locked){window.alert(`${qRule.cat} questions are disabled once seekers enter the hiding zone.`);return}
  const spotC=curses().find(x=>x.spotty&&x.disabledCat);
  if(spotC&&qRule.cat===spotC.disabledCat){window.alert(`Spotty Memory: ${spotC.disabledCat} questions are currently disabled.`);return}
  let useId=id, useExtra={...(extra||{})}, rollLogs=[];
  // 1. Curse of the Void: roll 1 die; 1-4 = auto-vetoed!
  const voidC=ROLE==='S'?curses().find(x=>x.voidLeft>0):null;
  if(voidC){
    const vr=await rollDice(1,'Curse of the Void','Roll 1 die. On 1–4 this question is automatically vetoed (removed, no answer or hider reward); on 5–6 it goes through.',
      total=>total<=4?[`Rolled ${total} — Question automatically vetoed!`,'bad']:[`Rolled ${total} — Question goes through!`,'ok']);
    if(!vr||!G||G.paused||G.pausing||G.pending)return;
    if(vr.total<=4){
      const now=utcNow(), reqId='v'+now.toString(36)+Math.random().toString(36).slice(2,5);
      const catKeys=Object.keys(activeCats());
      const nextSpotCat=spotC?catKeys[Math.random()*catKeys.length|0]:null;
      const vcid=voidC.cid||voidC.name, remV=voidC.voidLeft-1;
      preview.clearLayers();map.closePopup();
      seekerMutate(s=>{
        if(useExtra?.fromTherm)s.therm=null;
        (s.voidedReqs||=[]).push({reqId,id:useId,at:now});
        if(!s.curseOps)s.curseOps={};
        s.curseOps[vcid]={...(s.curseOps[vcid]||{}),voidLeft:remV,cleared:remV<=0,updatedAt:now};
        for(const cur of curses()){
          const cid=cur.cid||cur.name;
          if(cur.bridge||cur.grass||cur.rewind)s.curseOps[cid]={...(s.curseOps[cid]||{}),cleared:true,updatedAt:now};
          else if(cur.freewheel>0){const r=cur.freewheel-1;s.curseOps[cid]={...(s.curseOps[cid]||{}),freewheel:r,cleared:r<=0,updatedAt:now}}
          else if(cur.spotty&&nextSpotCat)s.curseOps[cid]={...(s.curseOps[cid]||{}),disabledCat:nextSpotCat,updatedAt:now};
        }
      },`Curse of the Void: rolled ${vr.total} — “${lookupRule(useId).label}” automatically vetoed.${nextSpotCat?` Spotty Memory re-rolled: ${nextSpotCat} disabled.`:''}`);
      return;
    }
    rollLogs.push(`Curse of the Void: rolled ${vr.total} — question not vetoed.`);
  }
  // 2. Curse of the Chasm: roll 1 die; 1-4 = auto-randomized within category!
  const chasmC=ROLE==='S'?curses().find(x=>x.chasm>0):null;
  if(chasmC){
    const res=await rollDice(1,'Curse of the Chasm','Roll 1 die. On 1–4 this question is automatically randomized within its category; on 5–6 you ask it as chosen.',
      total=>total<=4?[`Rolled ${total} — Question randomized!`,'bad']:[`Rolled ${total} — Question kept!`,'ok']);
    if(!res||!G||G.paused||G.pausing||G.pending)return;
    if(res.total<=4){
      const cat=lookupRule(id).cat;
      const pool=activeQ().filter(q=>q.cat===cat&&q.id!==id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)&&(!q.riding||SDOC.trip?.id)&&q.r!==0);
      if(pool.length){
        const pickQ=pool[Math.random()*pool.length|0];
        useId=pickQ.id;
        if(pickQ.cat==='Radar')useExtra.r=pickQ.r;
        rollLogs.push(`Curse of the Chasm: rolled ${res.total} — randomized to ${pickQ.label}!`);
      }else{
        rollLogs.push(`Curse of the Chasm: rolled ${res.total} (no other unasked ${cat} question available).`);
      }
    }else{
      rollLogs.push(`Curse of the Chasm: rolled ${res.total} — question kept.`);
    }
  }
  const c=lookupRule(useId);
  if(ROLE==='S'){
    preview.clearLayers();map.closePopup();
    const now=nowMs(), realNow=utcNow(), reqId='q'+realNow.toString(36)+Math.random().toString(36).slice(2,5);
    const rideStops=(c.riding&&SDOC.trip?.anchors?.length)?SDOC.trip.anchors.map(a=>roundLL(a.ll)):null;
    const req={reqId,id:useId,from:where(G.p.S),ride:SDOC.trip?.id,rideStops,at:now,realAt:realNow,...useExtra};
    const catKeys=Object.keys(activeCats());
    const nextSpotCat=spotC?catKeys[Math.random()*catKeys.length|0]:null;
    if(nextSpotCat)rollLogs.push(`Spotty Memory re-rolled: ${nextSpotCat} is now disabled.`);
    seekerMutate(s=>{
      if(useExtra?.fromTherm)s.therm=null;
      s.pendingReq=req;
      if(!s.curseOps)s.curseOps={};
      for(const cur of curses()){
        const cid=cur.cid||cur.name;
        if(cur.bridge||cur.grass||cur.rewind||cur.threeLeg||(cur.osmCurse&&!cur.osmCurse.repeat)){
          s.curseOps[cid]={...(s.curseOps[cid]||{}),cleared:true,updatedAt:now};
        }else if(cur.osmCurse?.repeat){
          s.curseOps[cid]={...(s.curseOps[cid]||{}),osmOk:false,osmAt:null,updatedAt:now};
        }else if(cur.freewheel>0){
          const rem=cur.freewheel-1;
          s.curseOps[cid]={...(s.curseOps[cid]||{}),freewheel:rem,cleared:rem<=0,updatedAt:now};
        }else if(cur.chasm>0&&chasmC&&(cur.cid||cur.name)===(chasmC.cid||chasmC.name)){
          const rem=cur.chasm-1;
          s.curseOps[cid]={...(s.curseOps[cid]||{}),chasm:rem,cleared:rem<=0,updatedAt:now};
        }else if(cur.voidLeft>0&&voidC&&(cur.cid||cur.name)===(voidC.cid||voidC.name)){
          const rem=cur.voidLeft-1;
          s.curseOps[cid]={...(s.curseOps[cid]||{}),voidLeft:rem,cleared:rem<=0,updatedAt:now};
        }else if(cur.spotty&&nextSpotCat){
          s.curseOps[cid]={...(s.curseOps[cid]||{}),disabledCat:nextSpotCat,updatedAt:now};
        }
      }
    },rollLogs.join(' ')||null);
    return;
  }
  if(id===G.gilded){
    G.gilded=null;G.free=false;(G.vetoed||=[]).push(id);G.hand.push(...take(3));G.asked++;
    log(`Gilded Inquiry: “${c.label}” is vetoed. The hider draws 3 cards.`);return render();
  }
  G.pending={id,from:where(G.p.S),at:nowMs(),realAt:utcNow(),ride:G.p.S.trip?.id,...extra};G.asked++;
  G.count[id]=(G.count[id]||0)+1;preview.clearLayers();map.closePopup();
  log(`Seeker asks (${c.cat}): ${c.label}${G.pending.to?', line fixed at '+second(G.pending.at):''}`);render();
}
function ask(id){
  const q=lookupRule(id);
  if(!q||G.paused||G.pausing||G.pending||blocked('ask')||G.moveUntil||G.count[id]||G.banned.includes(id)||G.vetoed?.includes(id))return;
  if(q.noZone&&G.locked){window.alert(`${q.cat} questions are disabled once seekers enter the hiding zone.`);return}
  const spotC=curses().find(x=>x.spotty&&x.disabledCat);
  if(spotC&&q.cat===spotC.disabledCat){window.alert(`Spotty Memory: ${spotC.disabledCat} questions are currently disabled.`);return}
  if(q.cat==='Thermometer'||q.isTherm){
    const startPos=where(G.p.S);
    if(ROLE==='S'){
      seekerMutate(s=>{s.therm={id,start:startPos,auto:false}},`Thermometer started: ${q.label}`);
      return;
    }
    G.therm={id,start:startPos,auto:false};log(`Thermometer started: ${q.label}`);return render();
  }
  if(q.cat!=='Radar'&&!q.isRadar)return send(id);
  const r=q.r||+window.prompt('Radar distance in km? (e.g. 0.5 for 500 m, 12 for 12 km)');
  if(r>0)send(id,{r});
}
const thermSend=()=>{
  const t=G.therm, to=where(G.p.S);
  if(!t||G.paused||G.pausing||G.pending||blocked('ask')||km(t.start,to)<lookupRule(t.id).m)return;
  if(ROLE==='S'){
    preview.clearLayers();
    send(t.id,{from:t.start,to,fromTherm:true});
    return;
  }
  G.therm=null;
  send(t.id,{from:t.start,to});
};
async function work(q){
  if(ROLE!=='H'||working.has(q))return;working.add(q);
  const h=G.hide.ll, c=lookupRule(q.id);
  try{
    q.label=(c.cat==='Radar'&&!c.isTherm)?(km(h,q.from)<=q.r?'Yes':'No')
      :(c.cat==='Thermometer'||c.isTherm)?(miles(h,q.to)<miles(h,q.from)?'Hotter':'Colder')
      :await c.ans({h,s:q.from,ride:q.ride,rideStops:q.rideStops});
    q.error='';
  }catch(e){q.error=e.message}
  working.delete(q);if(G?.pending===q){save();render()}
}
function answer(label){
  if(ROLE!=='H'||G?.paused||!G.pending)return;
  const q=G.pending, c=lookupRule(q.id), catsObj=activeCats(), catMeta=catsObj[c.cat]||['',5,1,1];
  const mins=catMeta[1], draws=catMeta[2], keeps=catMeta[3], times=G.count[q.id]||1;
  label=label||q.label;if(!label)return;
  const ansElapsed=isTimetableOnly()?(utcNow()-(q.realAt||utcNow())):(nowMs()-q.at);
  G.penalty+=Math.max(0,ansElapsed-mins*60000);
  const isPhotoQ=c.cat==='Photo'||c.isPhoto;
  if(!isPhotoQ&&!c.isRhyme&&label!=='Cannot be answered'){
    const clObj={id:q.id,from:q.from,to:q.to,r:q.r,ride:q.ride,rideStops:q.rideStops||null,label,at:q.at||nowMs()};
    G.clues.push(clObj);
    if(G.hide?.ll){(G.clueHPos||(G.clueHPos={}))[clueKey(clObj)]=roundLL(G.hide.ll)}
  }
  log(`Hider answers “${label}” to: ${c.label}`);
  G.pending=null;
  G.last=q.from;
  G.lastEndgame=!!G.locked;
  if(isCH()){
    if(G.free){G.free=false;log('Free question — 0 coins earned.',true)}
    else{
      let earn=c.coins||catMeta[2]||10;
      const ccIdx=G.curses.findIndex(x=>x.chaliceCoins>0);
      if(ccIdx>=0){
        earn=Math.ceil(earn*1.5);
        G.curses[ccIdx].chaliceCoins--;
        if(G.curses[ccIdx].chaliceCoins<=0)G.curses.splice(ccIdx,1);
      }
      if(G.doubleNext){earn*=2;G.doubleNext=false}
      G.coins=(G.coins||0)+earn;
      log(`Earned +${earn} coins (balance: ${G.coins} coins).`,true);
    }
  }else if(G.free)G.free=false;
  else if(!G.noDraws){
    let extraDraw=0;
    const chIdx=G.curses.findIndex(x=>x.chalice>0);
    if(chIdx>=0){
      extraDraw=1;
      G.curses[chIdx].chalice--;
      if(G.curses[chIdx].chalice<=0)G.curses.splice(chIdx,1);
    }
    const rew={cards:take(draws*times+extraDraw),keep:keeps*times};
    if(!G.draw)G.draw=rew;
    else(G.drawQueue||=[]).push(rew);
  }
  save();render();
}
function draw({from,to,r}){ // outlines only; shade() does the filling
  if(r)ring(from,r,marks);else if(to)divider(from,to,marks);
}
async function sendPhoto(file){
  const img=await createImageBitmap(file), c=document.createElement('canvas'), k=Math.min(1,480/Math.max(img.width,img.height));
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  G.photos.unshift({label:lookupRule(G.pending.id).label,url:c.toDataURL('image/jpeg',.58)});
  answer('Photo sent');
}
let tracingPhoto=false, traceBuild=null;
function renderTraceCanvas(pts){
  if(!pts||pts.length<2)return{url:'',totalKm:0};
  const W=480, H=480, pad=44;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
  const meanLat=pts.reduce((s,p)=>s+p[0],0)/pts.length;
  const cosL=Math.cos(meanLat*Math.PI/180);
  const xs=pts.map(p=>p[1]*cosL), ys=pts.map(p=>p[0]);
  const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
  const span=Math.max(maxX-minX,maxY-minY,0.0005);
  const scale=(W-2*pad)/span;
  const ox=(W-(maxX-minX)*scale)/2, oy=(H-(maxY-minY)*scale)/2;
  const px=p=>[ox+(p[1]*cosL-minX)*scale, H-(oy+(p[0]-minY)*scale)];
  ctx.strokeStyle='#111111';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  pts.forEach((p,i)=>{const[x,y]=px(p);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
  ctx.stroke();
  for(const endP of [pts[0],pts.at(-1)]){
    const[x,y]=px(endP);
    ctx.fillStyle='#c8102e';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
  }
  const totalKm=pts.reduce((n,p,i)=>i?n+km(pts[i-1],p):0,0);
  ctx.fillStyle='#1d2024';ctx.font='bold 14px monospace';
  ctx.fillText('N ↑',16,26);
  ctx.fillText(`${totalKm<1?Math.round(totalKm*1000)+' m':totalKm.toFixed(2)+' km'}`,W-92,26);
  return{url:cv.toDataURL('image/jpeg',.82),totalKm};
}
// Robust turn detector: compares incoming & outgoing ~18 m chords along the trace
// so curved junctions made of micro-nodes count as 1 real turn, with ≥ 20 m spacing between turns.
function detectTraceTurns(pts){
  if(!pts||pts.length<3)return{count:0,points:[]};
  const cum=[0];
  for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+km(pts[i-1],pts[i]));
  const total=cum.at(-1);
  if(total<0.03)return{count:0,points:[]};
  const atDist=d=>{
    if(d<=0)return pts[0];
    if(d>=total)return pts.at(-1);
    let lo=0, hi=cum.length-1;
    while(lo+1<hi){const m=(lo+hi)>>1;if(cum[m]<=d)lo=m;else hi=m}
    const span=cum[hi]-cum[lo], f=span?(d-cum[lo])/span:0;
    return[pts[lo][0]+(pts[hi][0]-pts[lo][0])*f,pts[lo][1]+(pts[hi][1]-pts[lo][1])*f];
  };
  const win=0.018, step=0.006, minGap=0.022;
  const peaks=[];
  let inTurn=false, bestAng=0, bestD=0;
  for(let d=win;d<=total-win;d+=step){
    const p0=atDist(d-win), pm=atDist(d), p1=atDist(d+win);
    const b1=bearingDeg(p0,pm), b2=bearingDeg(pm,p1);
    const ang=Math.abs(((b2-b1+540)%360)-180);
    if(ang>=35){
      if(!inTurn||ang>bestAng){bestAng=ang;bestD=d}
      inTurn=true;
    }else if(inTurn){
      if(!peaks.length||bestD-peaks.at(-1).d>=minGap)peaks.push({d:bestD,ll:atDist(bestD),ang:bestAng});
      else if(bestAng>peaks.at(-1).ang)peaks[peaks.length-1]={d:bestD,ll:atDist(bestD),ang:bestAng};
      inTurn=false;bestAng=0;
    }
  }
  if(inTurn){
    if(!peaks.length||bestD-peaks.at(-1).d>=minGap)peaks.push({d:bestD,ll:atDist(bestD),ang:bestAng});
    else if(bestAng>peaks.at(-1).ang)peaks[peaks.length-1]={d:bestD,ll:atDist(bestD),ang:bestAng};
  }
  return{count:peaks.length,points:peaks.map(x=>x.ll)};
}
function traceStatus(tb){
  if(!tb||!tb.previewUrl)return{ok:false,why:'Click a road on the map to build your trace.'};
  if(tb.mode==='800m'){
    const issues=[];
    if(isJP()&&(tb.turns||0)<5)issues.push(`need ${5-(tb.turns||0)} more turn${5-(tb.turns||0)===1?'':'s'} (min 5)`);
    if((tb.dist||0)<0.70)issues.push(`need ${Math.round((0.70-(tb.dist||0))*1000)} m more (700–900 m)`);
    else if((tb.dist||0)>0.92)issues.push(`too long (${Math.round(tb.dist*1000)} m; max 920 m — tap Trim to 800 m or Undo)`);
    return{ok:issues.length===0,why:issues.join('; ')};
  }
  if(tb.mode!=='1km')return{ok:true,why:''};
  const issues=[];
  if((tb.turns||0)<5)issues.push(`need ${5-(tb.turns||0)} more turn${5-(tb.turns||0)===1?'':'s'} (min 5)`);
  if((tb.dist||0)<0.85)issues.push(`need ${(0.85-(tb.dist||0)).toFixed(2)} km more (0.85–1.15 km)`);
  else if((tb.dist||0)>1.15)issues.push(`too long (${tb.dist.toFixed(2)} km; max 1.15 km — tap Trim to 1.00 km or Undo)`);
  return{ok:issues.length===0,why:issues.join('; ')};
}
function updateTracePreview(){
  if(!traceBuild)return;
  const pts=traceBuild.pts||[];
  if(pts.length>=2){
    const {url,totalKm}=renderTraceCanvas(pts);
    const det=detectTraceTurns(pts);
    traceBuild.previewUrl=url;
    traceBuild.dist=totalKm;
    traceBuild.turns=det.count;
    traceBuild.turnPts=det.points;
  }else{
    traceBuild.previewUrl='';
    traceBuild.dist=0;
    traceBuild.turns=0;
    traceBuild.turnPts=[];
  }
}
function trimBuiltTraceTo1Km(){
  const target=traceBuild?.mode==='800m'?0.8:1.0;
  if(!traceBuild||(traceBuild.mode!=='1km'&&traceBuild.mode!=='800m')||!traceBuild.pts?.length||traceBuild.dist<=target)return;
  traceBuild.pts=trimPath(traceBuild.pts,target);
  traceBuild.trimmed=true;
  updateTracePreview();
  render(true);
}
function selectStreetAt(ll){
  if(!traceBuild||traceBuild.mode!=='street')return;
  const {els,nodeWays}=traceBuild;
  const nk=p=>`${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
  const nearW=closest(ll,els)?.el;
  const geom=nearW?.geometry||[];
  if(geom.length<2)return;
  let bestI=0, bestD=Infinity;
  geom.forEach((p,i)=>{const d=km(ll,[p.lat,p.lon]);if(d<bestD){bestD=d;bestI=i}});
  const isInt=i=>(nodeWays.get(nk(geom[i]))?.size||0)>1;
  let a=bestI, b=bestI;
  while(a>0&&!(a<bestI&&isInt(a)))a--;
  while(b<geom.length-1&&!(b>bestI&&isInt(b)))b++;
  if(b-a<1){a=0;b=geom.length-1}
  traceBuild.pts=geom.slice(a,b+1).map(p=>[p.lat,p.lon]);
  traceBuild.streetName=(nearW.tags?.name||nearW.tags?.highway||'street').replace(/_/g,' ');
  updateTracePreview();
  render(true);
}
// Shortest unvisited road path from current tip to clicked road point (no doubling back!)
function extendTraceTo(ll){
  if(!traceBuild||(traceBuild.mode!=='1km'&&traceBuild.mode!=='800m'))return;
  const {nodeLL,adj,steps}=traceBuild;
  let targetK=null, bestD=Infinity;
  for(const[k,p]of nodeLL){const d=km(ll,p);if(d<bestD){bestD=d;targetK=k}}
  if(!targetK||bestD>0.18){window.alert('Click closer to one of the grey mapped roads.');return}
  const curKeys=steps.flat();
  const startK=curKeys.at(-1);
  if(targetK===startK)return;
  const usedNodes=new Set(curKeys.slice(0,-1));
  if(usedNodes.has(targetK)){window.alert('No doubling back: pick a road you haven’t traced yet (or tap Undo).');return}
  // Dijkstra on unvisited nodes
  const dist=new Map([[startK,0]]), prev=new Map(), pq=[[0,startK]];
  const done=new Set();
  while(pq.length){
    pq.sort((a,b)=>a[0]-b[0]);
    const[d,u]=pq.shift();
    if(done.has(u))continue;
    done.add(u);
    if(u===targetK)break;
    for(const e of (adj.get(u)||[])){
      if(usedNodes.has(e.to)||done.has(e.to))continue;
      const nd=d+km(nodeLL.get(u),nodeLL.get(e.to));
      if(nd<(dist.get(e.to)??Infinity)){
        dist.set(e.to,nd);prev.set(e.to,u);pq.push([nd,e.to]);
      }
    }
  }
  if(!prev.has(targetK)){window.alert('Can’t reach that road without doubling back. Pick an adjacent road or tap Undo.');return}
  const seg=[];
  for(let cur=targetK;cur&&cur!==startK;cur=prev.get(cur))seg.push(cur);
  seg.reverse();
  traceBuild.steps.push(seg);
  rebuildTracePtsFromSteps();
  render(true);
}
function rebuildTracePtsFromSteps(){
  if(!traceBuild)return;
  const {nodeLL,steps}=traceBuild;
  const keys=steps.flat();
  const raw=keys.map(k=>nodeLL.get(k)).filter(Boolean);
  traceBuild.pts=raw;
  traceBuild.trimmed=false;
  updateTracePreview();
}
function undoTraceStep(){
  if(!traceBuild||(traceBuild.mode!=='1km'&&traceBuild.mode!=='800m')||traceBuild.steps.length<=1)return;
  traceBuild.steps.pop();
  rebuildTracePtsFromSteps();
  render(true);
}
function resetTraceSteps(){
  if(!traceBuild||(traceBuild.mode!=='1km'&&traceBuild.mode!=='800m'))return;
  traceBuild.steps=[traceBuild.steps[0]];
  rebuildTracePtsFromSteps();
  render(true);
}
async function openTraceBuilder(mode){
  if(ROLE!=='H'||!G?.pending||!G?.hide?.ll||tracingPhoto)return;
  tracingPhoto=true;render(true);
  try{
    const h=G.hide.ll;
    const rad=mode==='street'?320:1100;
    const els=await osm(`way(around:${rad},${h[0]},${h[1]})["highway"]["highway"!~"motorway|motorway_link|trunk|proposed|construction"];out geom;`);
    if(!els?.length)throw Error('no mapped streets found nearby');
    const nk=p=>`${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    const nodeLL=new Map(), adj=new Map(), nodeWays=new Map();
    for(const w of els){
      const geom=w.geometry||[];
      for(let i=0;i<geom.length;i++){
        const k=nk(geom[i]);
        if(!nodeLL.has(k))nodeLL.set(k,[geom[i].lat,geom[i].lon]);
        if(!adj.has(k))adj.set(k,[]);
        if(!nodeWays.has(k))nodeWays.set(k,new Set());
        nodeWays.get(k).add(w.id);
        if(i>0){
          const pk=nk(geom[i-1]);
          adj.get(k).push({to:pk,wid:w.id});
          adj.get(pk).push({to:k,wid:w.id});
        }
      }
    }
    traceBuild={mode,qid:G.pending.id,els,nodeLL,adj,nodeWays,steps:[],pts:[],dist:0,turns:0,turnPts:[],trimmed:false,streetName:'',previewUrl:''};
    if(mode==='street'){
      selectStreetAt(h);
    }else{
      let startK=null, bestD=Infinity;
      for(const[k,ll]of nodeLL){const d=km(h,ll);if(d<bestD){bestD=d;startK=k}}
      if(!startK)throw Error('no road node found');
      traceBuild.steps=[[startK]];
      rebuildTracePtsFromSteps();
    }
    map.setView(h,mode==='1km'?15:16);
  }catch(e){
    window.alert('Could not load nearby roads ('+e.message+'). You can upload a manual trace image instead.');
  }finally{
    tracingPhoto=false;if(G)render(true);
  }
}
function sendBuiltTrace(){
  if(ROLE!=='H'||!G?.pending||!traceBuild?.previewUrl)return;
  const st=traceStatus(traceBuild);
  if(!st.ok){window.alert('Trace incomplete: '+st.why);return}
  G.photos.unshift({label:lookupRule(G.pending.id).label,url:traceBuild.previewUrl});
  traceBuild=null;
  answer('Photo sent');
}
function hiderPanel(){
  const q=G.pending;
  let h=`<p class="big">${esc(G.hide.name)}</p>`+(typeof hiderShadeErrorBanner==='function'?hiderShadeErrorBanner():'');
  h+='<h2>Incoming question</h2>';
  if(!q){traceBuild=null;h+='<p class="mut">No question waiting.</p>';}
  else{
    if(traceBuild&&traceBuild.qid!==q.id)traceBuild=null;
    const c=lookupRule(q.id), catsObj=activeCats(), cMins=(catsObj[c.cat]||['',5])[1];
    const rTxt=q.r?(q.r<1?` (${Math.round(q.r*1000)} m)`:` (${q.r} km)`):'';
    h+=`<div class="alert"><p><b>${c.cat}:</b> ${esc(c.label)}${rTxt}${isCH()?` <span class="mono mut">(${c.coins||0} coins)</span>`:''}</p><p class="mut">${esc(c.note)} ${G.paused?'Answer deadline frozen while paused.':`Answer by ${uk(q.at+cMins*60000)}; late time is taken off your score.`}</p>`;
    if(c.isRhyme){
      h+=`<p class="mut" style="margin:6px 0">Enter 5 words (comma or space separated), one of which rhymes with <b>${esc(G.hide.name)}</b>:</p>
        <div class="q" style="margin:6px 0"><input id="rhymeInput" placeholder="e.g. moon, lake, train, glow, turn" style="flex:1;min-width:180px" ${G.paused?'disabled':''}><button class="btn-h" data-do="sendrhyme" ${G.paused?'disabled':''}>Send 5 words</button></div>
        <button data-do="cannot" ${G.paused?'disabled':''}>Can’t answer</button>`;
    }else if(c.cat==='Photo'||c.isPhoto){
      let traceUi='';
      if(c.trace){
        if(!traceBuild){
          traceUi+=`<div class="q" style="margin:6px 0"><button class="btn-h" data-do="autotrace" data-v="${c.trace}" ${G.paused||tracingPhoto?'disabled':''}>${tracingPhoto?'Loading roads on map…':'Trace roads on map'}</button></div>`;
        }else{
          const is1k=traceBuild.mode==='1km', is800=traceBuild.mode==='800m', isPath=is1k||is800, st=traceStatus(traceBuild);
          const turnsOk=(traceBuild.turns||0)>=5, distOk=is800?(traceBuild.dist>=0.70&&traceBuild.dist<=0.92):(traceBuild.dist>=0.85&&traceBuild.dist<=1.15);
          const info=is800
            ?`${isJP()?`<span style="color:var(${turnsOk?'--teal':'--red'})"><b>${turnsOk?'✓':'✗'} Turns: <span class="mono">${traceBuild.turns}/5</span> min</b></span> · `:''}<span style="color:var(${distOk?'--teal':'--red'})"><b>${distOk?'✓':'✗'} Length: <span class="mono">${Math.round((traceBuild.dist||0)*1000)} m</span> / 800 m</b></span><br><span class="mut">Click along the grey mapped roads inside your zone (target 700–900 m${isJP()?', ≥ 5 turns':''}, no doubling back).</span>`
            :is1k
            ?`<span style="color:var(${turnsOk?'--teal':'--red'})"><b>${turnsOk?'✓':'✗'} Turns: <span class="mono">${traceBuild.turns}/5</span> min</b></span> · <span style="color:var(${distOk?'--teal':'--red'})"><b>${distOk?'✓':'✗'} Length: <span class="mono">${traceBuild.dist.toFixed(2)} km</span></b></span><br><span class="mut">Click along the grey mapped roads to choose your exact path &amp; turns (target 0.85–1.15 km, ≥ 5 turns, no doubling back).</span>`
            :`Selected: <b>${esc(traceBuild.streetName||'street')}</b> (<span class="mono">${traceBuild.dist<1?Math.round(traceBuild.dist*1000)+' m':traceBuild.dist.toFixed(2)+' km'}</span>)<br><span class="mut">Click any grey road on the map to switch streets.</span>`;
          traceUi+=`<div style="margin:8px 0;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--bg)">
            <p style="margin:0 0 6px">${info}</p>
            ${traceBuild.previewUrl?`<img src="${traceBuild.previewUrl}" alt="Trace preview" style="width:100%;max-width:260px;display:block;border:1px solid var(--line);border-radius:4px;margin:4px 0 8px">`:'<p class="mut">Click a road on the map to start tracing…</p>'}
            ${!st.ok&&traceBuild.previewUrl?`<p class="mut" style="color:var(--red);margin:0 0 6px">Cannot send yet: ${esc(st.why)}.</p>`:''}
            <div class="q" style="margin:0">
              ${isPath?`<button data-do="traceundo" ${traceBuild.steps.length<=1?'disabled':''}>Undo</button><button data-do="tracereset" ${traceBuild.steps.length<=1?'disabled':''}>Reset</button>`:''}
              ${is1k&&traceBuild.dist>1.005?`<button data-do="tracetrim">Trim to 1.00 km</button>`:''}
              ${is800&&traceBuild.dist>0.805?`<button data-do="tracetrim">Trim to 800 m</button>`:''}
              <button class="btn-h" data-do="tracesend" ${G.paused||!st.ok?'disabled':''}>Send this trace</button>
              <button data-do="traceclear">Cancel</button>
            </div>
          </div>`;
        }
      }
      h+=`${traceUi}<p style="margin:6px 0"><a target="_blank" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${G.hide.ll}">Open Street View at your spot ↗</a><br><span class="mut">Tip: crop out Google’s top-left address bar and road labels before uploading.</span></p><input type="file" accept="image/*" id="photo" ${G.paused?'disabled':''}> <button data-do="cannot" ${G.paused?'disabled':''}>I can’t take this one</button>`;
    }
    else{
      if(!q.label&&!q.error)work(q);
      h+=q.label?`<p>Truthful answer: <b>${esc(q.label)}</b></p><button data-do="answer" ${G.paused?'disabled':''}>Send answer</button>`:q.error?`<p>Couldn’t work it out: ${esc(q.error)}</p><button data-do="retry">Try again</button> <button data-do="cannot">Can’t answer</button>`:'<p>Working out the answer…</p>';
    }
    h+='</div>';
  }
  return h+hiderCurseStatus()+handPanel();
}
function deck(){
  const catsObj=activeCats(), qList=activeQ();
  if(!catsObj[qtab])qtab=Object.keys(catsObj)[0];
  const t=G.therm, meta=catsObj[qtab], [format,mins,a3,a4]=meta;
  const spotC=curses().find(x=>x.spotty&&x.disabledCat);
  const tabDisabled=spotC&&spotC.disabledCat===qtab;
  const zoneLockedTab=isCH()&&G.locked&&!!a4;
  const curseWhy=askBlockReason();
  let busyWhy='';
  if(G.paused)busyWhy='Game is paused.';
  else if(G.pausing)busyWhy='Game is pausing at the next stop.';
  else if(G.moveUntil)busyWhy='Hider played Move — questions are paused until they settle.';
  else if(G.pending)busyWhy='Waiting for the Hider to answer your current question (you can keep travelling meanwhile).';
  else if(t)busyWhy='Finish or cancel your active Thermometer before asking another question.';
  else if(curseWhy)busyWhy=curseWhy;
  else if(zoneLockedTab)busyWhy=`${qtab} questions are disabled once seekers enter the 800 m hiding zone.`;
  else if(tabDisabled)busyWhy=`Spotty Memory: ${qtab} questions are disabled until you ask a question from another category.`;
  const busy=!!busyWhy;
  const visPhotos=(G.photos||[]).filter(p=>!p.hidden);
  let h=cursePanel()+visPhotos.map(p=>`<figure><img src="${p.url}" alt="${esc(p.label)}"><figcaption class="mut">${esc(p.label)}</figcaption></figure>`).join('')+(isNYC()?'<h2>Question deck (NYC · 72 questions)</h2>':isJP()?'<h2>Question deck (Japan · 62 questions)</h2>':isCH()?'<h2>Question menu (Switzerland)</h2>':'<h2>Question deck</h2>');
  if(t){const trQ=lookupRule(t.id), m=trQ.m, gone=km(t.start,where(G.p.S));
    h+=`<div class="alert">Thermometer: <span id="gone">${gone.toFixed(2)}</span> of ${m} km${gone>=m?' — <b>ready!</b>':''}<br><button id="tsend" data-do="thermsend" ${gone<m||!!G.pending||blocked('ask')||(spotC&&spotC.disabledCat===trQ.cat)?'disabled':''}>Ask now</button> <button data-do="thermstop">Cancel</button><br><label class="chk"><input type="checkbox" id="tauto" ${t.auto?'checked':''}> Auto-ask as soon as ${m} km is reached</label></div>`}
  if(busyWhy&&!t)h+=`<p class="mut deck-hint">${esc(busyWhy)}</p>`;
  h+=`<div class="q">${Object.keys(catsObj).map(c=>{
    const lockedZ=isCH()&&G.locked&&!!catsObj[c][3];
    const cBadge=isCH()?` (${catsObj[c][2]}c)`:'';
    return`<button data-do="qtab" data-v="${c}" class="${c===qtab?'on':''}">${c}${cBadge}${lockedZ?' 🔒':spotC&&spotC.disabledCat===c?' ✕':''}</button>`;
  }).join('')}</div><p>${format}</p><p class="mut">${mins} min to answer. ${isCH()?`Hider earns ${a3} coins.`:`Hider draws ${a3}, keeps ${a4}.`}</p>`;
  return h+`<div class="q">${qList.filter(q=>q.cat===qtab).map(q=>`<button data-do="ask" data-q="${q.id}" data-v="${q.id}" title="${esc(q.note)}" ${busy||G.count[q.id]||G.banned.includes(q.id)||G.vetoed?.includes(q.id)||(q.riding&&!G.p.S.trip?.id)?'disabled':''}>${esc(q.label)}${G.count[q.id]?' (asked)':''}</button>`).join('')}</div>`;
}

function summary(){
  const d=$('dlg'), el=G.over-G.seekStart;
  const bonus=ROLE==='H'?(G.bonus=bonusMinutes(el)):(G.bonus||0);
  const nextR=(G.round||1)+1, newRole=ROLE==='H'?'Seeker':'Hider';
  const partnerSwitched=ROLE==='H'?G.partnerRematch:G.rematch;
  const endName=G.hide?.name||'the hiding spot';
  d.innerHTML=`<h2>Found near ${esc(endName)}</h2>
    <p class="big mono">${hms(el+bonus*60000-G.penalty)}</p>
    <p>Hiding time${bonus?`, with a ${bonus} min bonus`:''}.</p>
    <p>Elapsed: ${hms(el)}<br>Questions asked: ${G.asked}<br>Trains taken: ${G.trains}${G.pausedTotal?`<br>Time paused: ${durText(G.pausedTotal)}`:''}</p>
    <div class="alert" style="border-color:var(--teal);margin:12px 0">
      <b>Switch roles → Round ${nextR} (Carry &amp; Release)</b>
      <p class="mut" style="margin:4px 0 8px">Swap to <b>${newRole}</b> starting from <b>${esc(endName)}</b>. The new Hider can carry the new Seeker out of remote areas — the hiding clock only starts once the new Hider lets go.</p>
      ${partnerSwitched?`<p style="margin:0 0 8px;color:var(--teal)"><b>Your partner already opened Round ${nextR} (Room <span class="mono">${esc(partnerSwitched.room)}</span>)!</b></p>`:''}
      <button id="switchBtn" class="btn-fill-s">Switch roles (become ${newRole})</button>
    </div>
    <div class="dice-act">${ROLE==='H'?'<button id="again">New game</button><button id="closeDlg">Close</button>':'<button id="again">Close</button>'}</div>`;
  $('switchBtn').onclick=()=>{d.close();switchRoles()};
  $('again').onclick=()=>{d.close();if(ROLE==='H')reset()};
  if($('closeDlg'))$('closeDlg').onclick=()=>d.close();
  if(!d.open)d.showModal();
}
function reset(){
  if(ROLE!=='H'||hiderLocked)return;
  highlight();G=board=sel=peek=boardAt=jamPromptedRid=latestSeekerDoc=null;
  seenActivePub=false;pendingEncHider=null;hiderLocked=false;hiderPinErr='';
  try{localStorage.removeItem(SAVE_KEY)}catch{}
  marks.clearLayers();route.clearLayers();live.clearLayers();preview.clearLayers();drawn=0;
  dots.H.remove();dots.S.remove();map.closePopup();
  cloudClearRoom();syncLobby();render();
}

// =========================================================================
// Mutual pause & multi-day resume (async cloud-safe, next-stop transit cut)
// =========================================================================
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
function prepareSeekerTripForPause(s,now){
  const tr=s?.trip;
  if(!tr||tr.walk)return null;
  if(tr.dep&&now<tr.dep){
    if(now<tr.reach)s.trip={walk:true,path:tr.lead,label:'the station or stop'};
    else{s.pos=tr.lead.at(-1).ll;s.trip=null}
    if(tr.kind!=='bus')s.trains=Math.max(0,(s.trains||0)-1);
    (s.logS||=[]).unshift(logEntry('Seeker’s unboarded ride was cancelled for pause.',false));
    return null;
  }
  const nextStop=(tr.anchors||[]).slice(1).find(a=>a.t>now);
  if(!nextStop){tr.walk=true;return null}
  const idx=tr.anchors.indexOf(nextStop);
  if(idx<tr.anchors.length-1||tr.path.at(-1).t>nextStop.t){
    tr.anchors=tr.anchors.slice(0,idx+1);
    tr.path=[...tr.path.filter(pt=>pt.t<nextStop.t),{ll:nextStop.ll,t:nextStop.t}];
  }
  if(nextStop.name)tr.label=nextStop.name;
  return nextStop;
}
function prepareTransitForPause(who,now){
  const p=G.p[who], tr=p?.trip;
  if(!tr||tr.walk)return null;
  if(tr.dep&&now<tr.dep){
    if(now<tr.reach)p.trip={walk:true,path:tr.lead,label:'the station or stop'};
    else{p.pos=tr.lead.at(-1).ll;p.trip=null}
    if(who==='S'&&tr.kind!=='bus'&&tr.kind!=='ferry')G.trains=Math.max(0,G.trains-1);
    log(`${who==='S'?'Seeker’s':'Your'} unboarded ride was cancelled for pause.`,who==='H');
    return null;
  }
  const nextStop=(tr.anchors||[]).slice(1).find(a=>a.t>now);
  if(!nextStop){tr.walk=true;return null}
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
  G.paused=atMs;G.pausedReal=utcNow();G.pausing=0;G.pauseReq=null;G.hPauseIntent=null;
  if(!G.seekerSnap&&G.p?.S?.pos)G.seekerSnap=buildSeekerSnap(G);
  sel=board=null;map.closePopup();highlight();preview.clearLayers();
  log(`Game paused (${uk(atMs)}). All clocks and timers are frozen.`);
  save(true);syncLobby();render();
}
function doPause(now,fromSeekerAgree){
  if(ROLE!=='H'||!G||G.over||G.paused||G.pausing)return;
  if(!G.gid)G.gid=G.hideStart;
  G.pauseReq=null;G.hPauseIntent=null;
  const waiting=[];
  const nsH=prepareTransitForPause('H',now);
  if(nsH)waiting.push({who:'H',stop:nsH});
  const sTr=G.p.S?.trip;
  if(sTr&&!sTr.walk){
    const pcPid='pc'+now.toString(36);
    if(!fromSeekerAgree){
      (G.patches||=[]).push({pid:pcPid,type:'pauseCut',at:now});
      if(G.seekerSnap){
        prepareSeekerTripForPause(G.seekerSnap,now);
        G.seekerSnap.appliedPatches=[...(G.seekerSnap.appliedPatches||[]),pcPid].slice(-30);
      }
    }
    const nsS=prepareTransitForPause('S',now);
    if(nsS)waiting.push({who:'S',stop:nsS});
  }
  if(!waiting.length)return finishPause(now);
  G.pausing=now;
  sel=board=null;map.closePopup();highlight();preview.clearLayers();
  for(const w of waiting){
    if(w.who==='S')log(`Mutual pause agreed — timer continues until Seeker reaches the next stop (${w.stop.name}, arr ${hm(w.stop.t)}).`);
    else{
      log('Mutual pause agreed — timer continues until the Hider reaches the next stop.');
      log(`Disembarking at next stop for pause: ${w.stop.name} (arr ${hm(w.stop.t)}).`,true);
    }
  }
  save();syncLobby();render();
}
function doResume(now){
  if(ROLE!=='H'||!G||G.over||!G.paused)return;
  if(!G.gid)G.gid=G.hideStart;
  if(isTimetableOnly(G)){
    const realDt=Math.max(0,now-(G.pausedReal||now));
    G.speedBaseReal=now;
    G.speedBaseGame=G.paused;
    G.paused=0;G.pausedReal=0;G.pausing=0;G.pauseReq=null;G.hPauseIntent=null;
    G.pausedTotal=(G.pausedTotal||0)+realDt;
    const rvPatch={pid:'rv'+now.toString(36),type:'resumeVirtual',at:now};
    (G.patches||=[]).push(rvPatch);
    if(G.seekerSnap)applyPatchesToSeekerDoc(G.seekerSnap,[rvPatch]);
    board=sel=boardAt=null;
    log(`Game resumed by mutual agreement after ${durText(realDt)} (${gameSpeed(G)}× Timetable-Only).`);
    save(true);syncLobby();render();
    return;
  }
  const dt=Math.max(0,now-G.paused);
  G.paused=0;G.pausedReal=0;G.pausing=0;G.pauseReq=null;G.hPauseIntent=null;G.pausedTotal=(G.pausedTotal||0)+dt;
  if(G.hideStart)G.hideStart+=dt;
  if(G.carryStart)G.carryStart+=dt;
  if(G.seekStart)G.seekStart+=dt;
  if(G.moveAt)G.moveAt+=dt;
  if(G.moveUntil)G.moveUntil+=dt;
  (G.moveReveals||[]).forEach(m=>{if(m.at)m.at+=dt});
  if(G.pending)G.pending.at+=dt;
  if(G.jam)G.jam+=dt;
  (G.traps||[]).forEach(t=>{if(t.at)t.at+=dt});
  (G.curses||[]).forEach(c=>{
    if(c.until)c.until+=dt;
    if(c.retryAt)c.retryAt+=dt;
    if(c.deadline)c.deadline+=dt;
    if(c.checkAt)c.checkAt+=dt;
    if(c.frozenUntil)c.frozenUntil+=dt;
    if(c.mtaArrived)c.mtaArrived+=dt;
    if(c.hang?.retryAt)c.hang.retryAt+=dt;
    if(c.ransom?.retryAt)c.ransom.retryAt+=dt;
  });
  for(const k in G.p){
    const p=G.p[k];
    if(p.arrived)p.arrived+=dt;
    if(p.trip)shiftTrip(p.trip,dt);
    if(k==='H'&&p.res?.length){
      p.res=p.res.filter(r=>{
        if(r.dep<=now){log(`Your booked ${uk(r.dep)} from ${r.fromName} to ${r.label} expired while paused.`,true);return false}
        return true;
      });
    }
  }
  const shPatch={pid:'sh'+now.toString(36),type:'shift',dt,now};
  (G.patches||=[]).push(shPatch);
  if(G.seekerSnap){
    applyPatchesToSeekerDoc(G.seekerSnap,[shPatch]);
  }else if(G.p?.S?.pos){
    G.seekerSnap=buildSeekerSnap(G);
    if(G.seekerSnap)G.seekerSnap.appliedPatches=[shPatch.pid];
  }
  board=sel=boardAt=null;
  log(`Game resumed by mutual agreement after ${durText(dt)}.`);
  save(true);syncLobby();render();
}
function sendPauseIntent(kind){
  if(!G||G.over||G.pausing)return;
  const realNow=utcNow(), gameT=nowMs(), want=G.paused?'resume':'pause';
  if(ROLE==='S'){
    const hWants=PUB?.hPauseIntent?.kind===want;
    if(kind==='req'){
      if(hWants&&want==='pause'){
        // Both agree to pause! Even if Hider is offline, cut Seeker's ride to next stop right now.
        seekerMutate(s=>{
          s.pauseIntent={kind:'pause',ts:realNow};
          const ns=prepareSeekerTripForPause(s,gameT);
          if(ns){s.agreedPausing=gameT;s.agreedPauseAt=0}
          else{s.agreedPausing=0;s.agreedPauseAt=gameT}
        },'Seeker agreed to pause the game.');
      }else if(hWants&&want==='resume'){
        seekerMutate(s=>{s.pauseIntent={kind:'resume',ts:realNow}},'Seeker agreed to resume — resuming as soon as Hider syncs.');
      }else if(!SDOC.pauseIntent||SDOC.pauseIntent.kind!==want){
        seekerMutate(s=>{s.pauseIntent={kind:want,ts:realNow}},`Seeker ${want==='resume'?'is ready to resume':'requested to pause'} the game.`);
      }
    }else if(kind==='cancel'){
      if(SDOC.pauseIntent){
        seekerMutate(s=>{s.pauseIntent=null;s.agreedPauseAt=0;s.agreedPausing=0},`Seeker cancelled the ${want} request.`);
      }
    }else if(kind==='decline'){
      if(hWants){
        seekerMutate(s=>{s.pauseDeclineTs=realNow;s.pauseIntent=null},`Seeker declined the ${want} request.`);
      }
    }
    return;
  }
  // Hider side
  const sWants=latestSeekerDoc?.pauseIntent?.kind===want;
  if(kind==='req'){
    if(G.paused){
      if(sWants)return doResume(realNow);
      if(G.hPauseIntent?.kind!=='resume'){G.hPauseIntent={kind:'resume',ts:realNow};G.pauseReq='H';log('Hider is ready to resume the game.');render()}
    }else{
      if(sWants)return doPause(gameT,false);
      if(G.hPauseIntent?.kind!=='pause'){G.hPauseIntent={kind:'pause',ts:realNow};G.pauseReq='H';log('Hider requested to pause the game.');render()}
    }
  }else if(kind==='cancel'){
    if(G.hPauseIntent){G.hPauseIntent=null;G.pauseReq=null;log(`Hider cancelled the ${want} request.`);render()}
  }else if(kind==='decline'){
    if(sWants){G.pauseDeclineTs=realNow;G.pauseReq=null;G.hPauseIntent=null;log(`Hider declined the ${want} request.`);render()}
  }
}

// =========================================================================
// Mutual Speed-Up (1x Live as normal; 2x-60x Timetable-Only when both agree)
// =========================================================================
const SPEED_PRESETS=[1,2,5,10,15,30,60];
function currentSpeedIntents(){
  if(!G)return{h:null,s:null,req:null};
  const h=ROLE==='H'?G.hSpeedIntent:PUB?.hSpeedIntent||null;
  const s=ROLE==='H'?latestSeekerDoc?.speedIntent||null:SDOC?.speedIntent||null;
  return{h,s,req:computeSpeedReq(gameSpeed(G),h,s)};
}
function applySpeedChange(targetSpd,realNow=utcNow()){
  if(ROLE!=='H'||!G||G.over||G.paused||G.pausing)return;
  const spd=Math.max(1,Math.min(60,Math.round(Number(targetSpd)||1)));
  const curGame=nowMs();
  const prevTT=!!G.timetableOnly;
  G.speed=spd;
  if(spd>1)G.timetableOnly=true;
  if(G.timetableOnly){
    G.speedBaseReal=realNow;
    G.speedBaseGame=curGame;
    // Freeze active rides to their current scheduled timetable anchors (no live delay shifts)
    for(const k of ['H','S']){
      if(G.p[k]?.trip&&!G.p[k].trip.walk)G.p[k].trip.shifted=true;
    }
  }
  G.hSpeedIntent=null;
  board=sel=boardAt=null;
  const modeNote=spd>1
    ?(!prevTT?'Timetable-Only mode activated — scheduled timetables only, no live delays':'Timetable-Only mode')
    :(G.timetableOnly?'Timetable-Only mode':'Live real-time mode');
  log(`Game speed set to ${spd}× by mutual agreement (${modeNote}).`,false,curGame);
  save(true);render(true);
}
function sendSpeedIntent(kind,targetVal){
  if(!G||G.over||G.paused||G.pausing)return;
  const realNow=utcNow(), curSpd=gameSpeed(G);
  const spd=Math.max(1,Math.min(60,Math.round(Number(targetVal)||1)));
  if(ROLE==='S'){
    const hSpd=PUB?.hSpeedIntent?.speed||0;
    if(kind==='req'){
      if(spd===curSpd)return;
      if(hSpd===spd){
        seekerMutate(s=>{s.speedIntent={speed:spd,ts:realNow}},`Seeker agreed to ${spd}× speed — activating as soon as Hider syncs.`);
      }else{
        seekerMutate(s=>{s.speedIntent={speed:spd,ts:realNow}},`Seeker proposed ${spd}× speed${spd>1?' (Timetable-Only mode)':''}.`);
      }
    }else if(kind==='cancel'){
      if(SDOC?.speedIntent)seekerMutate(s=>{s.speedIntent=null},'Seeker cancelled the speed change request.');
    }else if(kind==='decline'){
      if(hSpd)seekerMutate(s=>{s.speedDeclineTs=realNow;s.speedIntent=null},`Seeker declined the ${hSpd}× speed request.`);
    }
    return;
  }
  // Hider side
  const sSpd=latestSeekerDoc?.speedIntent?.speed||0;
  if(kind==='req'){
    if(spd===curSpd)return;
    if(sSpd===spd)return applySpeedChange(spd,realNow);
    G.hSpeedIntent={speed:spd,ts:realNow};
    log(`Hider proposed ${spd}× speed${spd>1?' (Timetable-Only mode)':''}.`);
    render(true);
  }else if(kind==='cancel'){
    if(G.hSpeedIntent){G.hSpeedIntent=null;log('Hider cancelled the speed change request.');render(true)}
  }else if(kind==='decline'){
    if(sSpd){G.speedDeclineTs=realNow;G.hSpeedIntent=null;log(`Hider declined the ${sSpd}× speed request.`);render(true)}
  }
}
function updateSpeedBtn(){
  const b=$('speedBtn');if(!b)return;
  if(!G||G.over||(ROLE==='S'&&seekerBlocked())){b.hidden=true;return}
  b.hidden=false;
  b.disabled=!!(G.paused||G.pausing);
  const spd=gameSpeed(G), tt=isTimetableOnly(G);
  const {h,s}=currentSpeedIntents();
  const myIn=ROLE==='H'?h:s, othIn=ROLE==='H'?s:h;
  if(othIn&&othIn.speed!==spd&&(!myIn||myIn.speed!==othIn.speed)){
    b.textContent=`Agree ${othIn.speed}×?`;b.className='speed-btn pause-alert';
  }else if(myIn&&myIn.speed!==spd){
    b.textContent=`Req ${myIn.speed}×…`;b.className='speed-btn pause-wait';
  }else if(spd>1){
    b.textContent=`${spd}× TT`;b.className='speed-btn speed-fast';
  }else if(tt){
    b.textContent='1× TT';b.className='speed-btn speed-tt';
  }else{
    b.textContent='1× Live';b.className='speed-btn';
  }
}
function speedBanner(){
  if(!G||G.over||G.paused||G.pausing)return'';
  const other=ROLE==='H'?'Seeker':'Hider', spd=gameSpeed(G), tt=isTimetableOnly(G);
  const {h,s}=currentSpeedIntents();
  const myIn=ROLE==='H'?h:s, othIn=ROLE==='H'?s:h;
  if(ROLE==='S'&&h?.speed&&s?.speed&&h.speed===s.speed&&h.speed!==spd){
    return`<div class="speed-card"><b>Both players agreed to ${h.speed}× speed</b><p class="mut" style="margin:6px 0 0">Waiting for Hider’s screen to sync…</p></div>`;
  }
  if(othIn&&othIn.speed!==spd){
    const switchWarn=!tt&&othIn.speed>1?' This will switch the game from <b>1× Live</b> to <b>Timetable-Only mode</b> (scheduled timetables only, no live delays).':' Uses scheduled timetables only (no live delays).';
    return`<div class="speed-card speed-card-ask"><b>The ${other} proposed ${othIn.speed}× game speed.</b><p class="mut" style="margin:6px 0">Currently <b>${spd}× ${tt?'Timetable-Only':'Live'}</b>.${switchWarn} Both players must agree before speed changes.</p><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="speedagree" data-v="${othIn.speed}">Agree &amp; Set ${othIn.speed}×</button><button data-do="speedopen">Counter-propose</button><button data-do="speeddecline">Decline</button></div></div>`;
  }
  if(myIn&&myIn.speed!==spd){
    return`<div class="speed-card"><b>Requested ${myIn.speed}× speed</b> — waiting for the ${other} to agree.${!tt&&myIn.speed>1?' <span class="mut">(Switches to Timetable-Only mode once agreed.)</span>':''}<div class="q" style="margin:6px 0 0"><button data-do="speedopen">Change</button><button data-do="speedcancel">Cancel request</button></div></div>`;
  }
  return'';
}
function openSpeedDialog(){
  const d=$('speedDlg');if(!d||!G||G.over||G.paused||G.pausing)return;
  const curSpd=gameSpeed(G), tt=isTimetableOnly(G), other=ROLE==='H'?'Seeker':'Hider';
  const {h,s}=currentSpeedIntents();
  const othIn=ROLE==='H'?s:h;
  let picked=othIn?.speed&&othIn.speed!==curSpd?othIn.speed:(curSpd===1?10:curSpd);
  const draw=()=>{
    const isSame=picked===curSpd, isAgree=!!(othIn&&othIn.speed===picked&&!isSame);
    const modeDesc=tt
      ?`Currently running at <b>${curSpd}× Timetable-Only</b> (scheduled timetables only, no live delays).`
      :`Currently running at <b>1× Live</b> (real-time departures &amp; delays as normal). Speeding up (<b>2×–60×</b>) switches this match to <b>Timetable-Only mode</b> once both Hider and Seeker agree.`;
    d.innerHTML=`<h2>Game Speed (Mutual Agreement)</h2>
      <p class="mut">${modeDesc}</p>
      <div class="speed-presets">${SPEED_PRESETS.map(v=>`<button type="button" data-sp="${v}" class="${picked===v?'on':''}">${v}×${v===1&&!tt?' Live':''}</button>`).join('')}</div>
      <label class="lobby-field">Custom speed (1–60×) <input id="customSpeedIn" class="mono" type="number" min="1" max="60" step="1" value="${picked}"></label>
      <p class="mut" style="margin:6px 0">${picked>1?`<b>${picked}× Timetable-Only:</b> 1 real minute = ${picked} game minutes. Only scheduled timetables are used (no live delays; question reply timers still use real wall-clock time).`:(tt?'<b>1× Timetable-Only:</b> normal pace on scheduled timetables.':'<b>1× Live:</b> runs as normal with live real-time departures &amp; delays.')}</p>
      ${othIn&&othIn.speed!==curSpd?`<p style="margin:6px 0;color:var(--teal)"><b>The ${other} currently proposed ${othIn.speed}×.</b></p>`:''}
      <div class="dice-act">
        <button id="speedProposeBtn" class="btn-fill-s" ${isSame?'disabled':''}>${isSame?`Already at ${curSpd}×`:isAgree?`Agree & Set ${picked}×`:`Propose ${picked}×`}</button>
        <button id="speedCloseBtn">Close</button>
      </div>`;
    d.querySelectorAll('[data-sp]').forEach(btn=>btn.onclick=()=>{picked=+btn.dataset.sp;draw()});
    const inp=$('customSpeedIn');
    if(inp)inp.oninput=()=>{const v=Math.max(1,Math.min(60,Math.round(Number(inp.value)||1)));picked=v;const pb=$('speedProposeBtn');if(pb){const same=v===curSpd, ag=!!(othIn&&othIn.speed===v&&!same);pb.disabled=same;pb.textContent=same?`Already at ${curSpd}×`:ag?`Agree & Set ${v}×`:`Propose ${v}×`}};
    $('speedProposeBtn').onclick=()=>{d.close();sendSpeedIntent('req',picked)};
    $('speedCloseBtn').onclick=()=>d.close();
  };
  draw();
  if(!d.open)d.showModal();
}
function updatePauseBtn(){
  const b=$('pauseBtn');if(!b)return;
  if(!G||G.over||(ROLE==='S'&&seekerBlocked())){b.hidden=true;return}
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
    return`<div class="pause-card"><b>PAUSING AT NEXT STOP</b><p class="mut" style="margin:6px 0 0">${detail} You can safely close the tab now — it locks at the exact arrival time in the cloud.</p></div>`;
  }
  if(G.paused){
    const sBothResume=ROLE==='S'&&PUB?.hPauseIntent?.kind==='resume'&&SDOC?.pauseIntent?.kind==='resume';
    let body=`<div class="pause-card"><b>GAME PAUSED</b> <span class="mut">since ${uk(G.paused)}</span><p class="mut" style="margin:6px 0">All clocks, curses, time traps and active walks are frozen in the cloud. Either player can close their browser or switch devices and open room <b class="mono">${esc(ROOM)}</b> later to resume.</p>`;
    if(sBothResume)body+=`<p class="mut" style="margin:6px 0">Both players agreed to resume — waiting for Hider’s screen to sync…</p>`;
    else if(fromOther)body+=`<p style="margin:6px 0"><b>The ${other} is ready to resume!</b></p><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="pauseagree">Agree & Resume</button><button data-do="pausedecline">Not yet</button></div>`;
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

const late=(real,sched)=>{const m=Math.round((Date.parse(real)-Date.parse(sched))/60000);return m>0?` +${m} min`:''};
function bookedPanel(p){
  const list=p?.res||[];
  if(!list.length)return'';
  const needJam=ROLE==='S'&&!p.trip&&canAct('S')&&!blocked('board')&&curses().some(c=>c.name==='Jammed Door');
  const isBlocked=ROLE==='S'&&!p.trip&&canAct('S')&&blocked('board');
  return`<h2>Booked connections (${list.length})</h2>`+list.map((r,idx)=>{
    const atSt=!p.trip&&nearResStation(p.pos,r);
    const _endLL=r.anchors.at(-1).ll, _st=activeStationOf(_endLL), destName=(r.kind==='rail'&&km(_endLL,_st.ll)<=1.5)?_st.n:r.label;
    let note='Auto-boards on arrival';
    if(atSt&&isBlocked)note='At station — blocked by curse until cleared';
    else if(atSt&&needJam)note='At station — roll Jammed Door to board!';
    else if(atSt&&!canAct(ROLE))note='At station — waiting until you can move';
    else if(atSt)note='At station — auto-boarding…';
    const rShk=r.shk||(isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(r.num||'',r.id):null);
    return`<div class="res-card"${rShk?` style="border-left-color:${rShk.color}"`:''}>
      <div class="res-top"><b class="mono">${uk(r.dep)}</b> ${rShk?shinkansenBadgeHtml(rShk,true)+' ':''}<span>${esc(r.fromName)} → <b>${esc(r.label)}</b></span></div>
      <div class="mut">${r.num?esc(r.num)+' · ':''}arr ${hm(r.arr)} · ${esc(note)}</div>
      <div class="q" style="margin:6px 0 0">
        ${atSt&&needJam?`<button class="btn-s" data-do="boardres" data-v="${esc(r.rid)}">Roll Jammed Door & board</button>`:''}
        ${idx===list.length-1&&!G.over&&!G.paused&&!G.pausing&&canAct(ROLE)&&list.length<MAX_RES?`<button data-do="planres" data-v="${esc(r.rid)}">Plan onward from ${esc(destName)}</button>`:''}
        <button data-do="unres" data-v="${esc(r.rid)}" ${G.paused||G.pausing?'disabled':''}>Cancel</button>
      </div>
    </div>`;
  }).join('');
}
function departures(p,mine){
  const nearUkSt=activeStationOf(p.pos), nearAbroadHub=!isCH()&&!isJP()&&!isNYC()&&typeof transitHub==='function'?transitHub(p.pos):null;
  const nearPort=activePortOf(p.pos);
  const atUkSt=km(p.pos,nearUkSt.ll)<=.5, atHub=!!(nearAbroadHub&&km(p.pos,nearAbroadHub.ll)<=.8), atPort=!!(nearPort&&km(p.pos,nearPort.ll)<=5);
  const here=peek||(tab==='ferry'?(atPort?nearPort:{n:'Ferries near you',ll:p.pos}):tab==='rail'?(atUkSt?nearUkSt:atHub?nearAbroadHub:{n:'Trains near you',ll:p.pos}):{n:'Stops near you',ll:p.pos});
  const ll=peek?peek.ll:(tab==='rail'&&atUkSt?nearUkSt.ll:tab==='ferry'&&atPort?nearPort.ll:p.pos);
  const canBook=!G.over&&canAct(ROLE);
  const reserveMode=!!(peek||p.trip);
  // Seeker can board trains freely even while waiting for an offline Hider to answer a question!
  const live=mine&&!reserveMode&&!G.over&&(ROLE==='S'||!G.pending);
  const etaHere=etaForStation(p,here);
  const curT=nowMs(), ttOnly=isTimetableOnly();
  const queryAt=boardAt&&boardAt>curT?boardAt:null;
  const slot=queryAt?Math.floor(queryAt/60000):'now';
  const bKey=`${tab}|${ll}|${slot}|${ttOnly?1:0}`;
  const hereDisp=isJP()&&typeof jpTranslateStation==='function'?jpTranslateStation(here.n,here.ll):here.n;
  const tabLbl=k=>isNYC()?({rail:'Rail (LIRR/MNR/SIR)',tube:'Subway & Tram',ferry:'Ferries',bus:'MTA Buses'}[k]||TABS[k][0]):TABS[k][0];
  let h=`<h2><span class="tag">${reserveMode&&canBook?'EARLY BOOKING':ttOnly?`TIMETABLE ONLY · ${gameSpeed()}×`:'REAL TIMETABLE'}</span>Departures</h2><div class="q">${Object.entries(TABS).map(([k])=>`<button data-do="tab" data-v="${k}" class="${k===tab?'on':''}">${tabLbl(k)}</button>`).join('')}</div>`;
  h+=`<p><b>${esc(hereDisp)}</b>${peek?` ${canBook?'(early booking)':'(viewing only)'} <button data-do="mine">${p.trip?'Close board':'Back to my location'}</button>`:''}</p>`;
  h+=`<div class="time-bar"><span class="mut">From <b class="mono">${queryAt?uk(queryAt):'now'}</b></span><div class="q" style="margin:0"><button data-do="btime" data-v="now" ${!queryAt?'disabled':''}>Now</button>${etaHere?`<button data-do="btime" data-v="eta" ${queryAt&&Math.abs(queryAt-etaHere)<60000?'disabled':''}>Arrival (${hm(etaHere)})</button>`:''}<button data-do="btime" data-v="-30" ${!queryAt?'disabled':''}>−30m</button><button data-do="btime" data-v="+30">+30m</button><button data-do="btime" data-v="+60">+1h</button></div></div>`;
  const staleFast=ttOnly&&!queryAt&&board?.list&&utcNow()-board.at>4000&&board.list.filter(t=>Date.parse(t.place.departure)>=curT).length<3;
  if(!board||board.key!==bKey||utcNow()-board.at>60000||staleFast)load(ll,tab,queryAt);
  const bookedIds=new Set([...(p.res||[]).map(r=>r.id),...(p.trip?.id?[p.trip.id]:[])]);
  if(sel){
    const already=bookedIds.has(sel.t.tripId);
    const missedConn=reserveMode&&etaHere&&sel.dep<etaHere;
    const fullQ=reserveMode&&(p.res||[]).length>=MAX_RES;
    const hiderSeek=G.phase==='seek'&&!G.moveUntil&&ROLE==='H';
    const depOutZone=hiderSeek&&km([sel.t.place.lat,sel.t.place.lon],G.zone.ll)>G.zoneR;
    const selShk=isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(sel.t):null;
    h+=`<p>${uk(sel.dep)} ${selShk?shinkansenBadgeHtml(selShk,false)+' ':''}<b>${esc(number(sel.t))}</b> to ${esc(sel.t.headsign)} <button data-do="back">Back</button></p>`;
    if(reserveMode&&canBook)h+=`<p class="mut" style="margin:-4px 0 8px">${missedConn?`Departs before your ${hm(etaHere)} arrival here.`:`Booking early — auto-boards when you reach ${esc(here.n)}.`}</p>`;
    h+='<div class="board">';
    return h+sel.stops.map((x,i)=>{
      const arrMs=Date.parse(x.arrival);
      const pastLim=hiding()&&arrMs>deadline();
      const outZ=depOutZone||(hiderSeek&&km([x.lat,x.lon],G.zone.ll)>G.zoneR);
      const act=reserveMode?'reserve':'ride';
      const isAbroad=abroad(x);
      let why='';
      if(tooFar(x))why='Over 10 km';
      else if(pastLim)why='Past deadline';
      else if(outZ)why='Outside zone';
      else if(already)why='Booked';
      else if(missedConn)why='Before arr';
      else if(fullQ)why='Max booked';
      const ok=reserveMode?(canBook&&!why&&sel.dep>nowMs()):(live&&!why);
      const goLbl=reserveMode?(isAbroad&&ROLE==='H'&&hiding()?'Reserve (transit)':'Reserve'):(isAbroad&&ROLE==='H'&&hiding()?'Get off (transit)':'Get off');
      return`<button data-do="${act}" data-v="${i}" ${!ok?'disabled':''}><b>●</b><span>${esc(x.name)}</span><span>${why||(ok?goLbl:'')}</span><small>arr ${uk(Date.parse(x.scheduledArrival))}${late(x.arrival,x.scheduledArrival)}${x.scheduledDeparture?', dep '+uk(Date.parse(x.scheduledDeparture)):''}${isAbroad?` · outside ${playAreaLabel()}`:''}</small></button>`;
    }).join('')+'</div>';
  }
  const cursed=live&&G.phase==='seek'&&blocked('board');
  const curseMsg=(G.jam||0)>nowMs()?`Jammed Door: blocked from boarding until ${uk(G.jam)}.`:'Cursed: no boarding until the curse is cleared.';
  if(tab==='ferry'){
    return h+(cursed?`<p class="alert">${curseMsg}</p>`:'')+ferryBoardHtml(here,ll,p,live&&!cursed,reserveMode,canBook,queryAt||nowMs(),etaHere,bookedIds);
  }
  if(board.error)h+=`<p class="mut">${esc(board.error)}</p>`;
  if(!board.list)return h+(board.error?'':'<p class="mut">Loading real departures…</p>');
  if(!board.list.length)return h+(tab==='rail'?'<p class="mut">No express/main-line train departures here for this time. Local &amp; metro services are listed under <button data-do="tab" data-v="tube" style="padding:3px 9px;font-size:11.5px;margin-left:4px">Tube, tram &amp; cable</button></p>':'<p class="mut">No departures found here for this time.</p>');
  const hasAnyShk=isJP()&&tab==='rail'&&typeof shinkansenMeta==='function'&&board.list.some(t=>!!shinkansenMeta(t));
  if(hasAnyShk){
    const shkCnt=board.list.filter(t=>!!shinkansenMeta(t)).length;
    h+=`<div class="q" style="margin:0 0 6px"><button data-do="shkfilter" data-v="0" class="${!jpShkOnly?'on':''}" style="padding:3px 8px;font-size:12px">All trains (${board.list.length})</button><button data-do="shkfilter" data-v="1" class="${jpShkOnly?'on':''}" style="padding:3px 8px;font-size:12px">🚅 Shinkansen only (${shkCnt})</button></div>`;
  }else if(jpShkOnly){jpShkOnly=false}
  const rows=board.list.map((t,i)=>({t,i,shk:isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(t):null,nycB:isNYC()&&typeof nycLineMeta==='function'?nycLineMeta(t):null})).filter(r=>(queryAt||Date.parse(r.t.place.departure)>=curT)&&(!jpShkOnly||!!r.shk));
  return h+(cursed?`<p class="alert">${curseMsg}</p>`:'')+`<div class="board">${rows.map(({t,i,shk,nycB})=>{
    const end=t.nextStops.at(-1), depMs=Date.parse(t.place.departure);
    const isB=bookedIds.has(t.tripId), tooEarly=reserveMode&&etaHere&&depMs<etaHere;
    const status=isB?'Booked':tooEarly?'Before arr':(!t.realTime?'Timetabled':late(t.place.departure,t.place.scheduledDeparture)||'On time');
    const rowCls=shk?' class="shk-row"':'', rowSty=shk?` style="border-left:4px solid ${shk.color}"`:'';
    const badgeHtml=shk?shinkansenBadgeHtml(shk,true)+' ':nycB?nycBulletHtml(nycB)+' ':'';
    return`<button data-do="pick" data-v="${i}"${rowCls}${rowSty} ${cursed?'disabled':''}><b>${uk(Date.parse(t.place.scheduledDeparture))}</b><span>${badgeHtml}<em>${esc(number(t))}</em> ${esc(t.headsign)}</span><span>${status}</span><small>arr ${uk(Date.parse(end.scheduledArrival))} at ${esc(end.name)}${t.place.track?', plat '+esc(t.place.track):''}, ${esc(tab==='rail'?t.agencyName||'':t.place.name)}</small></button>`}).join('')}</div>`;
}
function ferryBoardHtml(here,ll,p,canSailNow,reserveMode,canBook,fromMs,etaHere,bookedIds){
  const k=osmFerryKey(ll);
  let entry=osmFerryCache.get(k);
  if(!entry){loadOsmFerriesNear(ll);entry=osmFerryCache.get(k)}
  const osmList=entry?.state==='ok'?(entry.list||[]):[];
  const jpMode=isJP()&&typeof JP_PORT_MAP!=='undefined';
  const nycMode=isNYC()&&typeof NYC_PORT_MAP!=='undefined';
  const exactCode=peek?.c&&(nycMode?NYC_PORT_MAP[peek.c]:jpMode?JP_PORT_MAP[peek.c]:PORT_MAP[peek.c])?peek.c:null;
  const pubItems=nycMode?publishedNycFerriesNear(ll,fromMs,exactCode):jpMode?publishedJpFerriesNear(ll,fromMs,exactCode):(isCH()?[]:publishedFerriesNear(ll,fromMs,exactCode));

  const combined=[];
  // 1. Transitous live/GTFS ferries (if available)
  for(const t of (board?.list||[])){
    const end=t.nextStops?.at(-1);if(!end)continue;
    const dep=Date.parse(t.place.departure), arr=Date.parse(end.arrival);
    if(!dep||!arr||dep<fromMs)continue;
    combined.push({
      kind:'transitous',rawT:t,id:t.tripId,
      fromLL:[t.place.lat,t.place.lon],endLL:[end.lat,end.lon],
      fromName:t.place.name||here.n,destName:end.name||t.headsign||'Destination',
      operator:number(t)||t.agencyName||'Ferry',durMins:Math.round((arr-dep)/60000),
      dep,arr,geom:[[t.place.lat,t.place.lon],[end.lat,end.lon]],
      note:'',srcLabel:t.realTime?'Live':'Transitous'
    });
  }
  // 2. Published operator timetables (deduplicated against Transitous if same destination within 15 min)
  for(const it of pubItems){
    const dup=combined.some(x=>km(x.endLL,it.endLL)<=6&&Math.abs(x.dep-it.dep)<=900000);
    if(!dup)combined.push(it);
  }
  // 3. OSM routes that have REAL timetable/interval tags (never unscheduled)
  const pubDestLLs=pubItems.map(x=>x.endLL);
  for(const r of osmList){
    if(r.footNo||!r.durationMins)continue;
    if(pubDestLLs.some(d=>km(d,r.endLL)<=6))continue;
    for(const sl of osmScheduledDepartures(r,fromMs,6)){
      const dup=combined.some(x=>km(x.endLL,r.endLL)<=6&&Math.abs(x.dep-sl.dep)<=900000);
      if(!dup)combined.push({
        kind:'osm',id:`osm:${r.osmId}:${sl.dep}`,
        fromLL:r.startLL,endLL:r.endLL,fromName:r.fromName,destName:r.destName,
        operator:r.operator||'OSM Ferry',durMins:r.durationMins,
        dep:sl.dep,arr:sl.arr,geom:r.geom,note:'',srcLabel:sl.src
      });
    }
  }
  combined.sort((a,b)=>a.dep-b.dep||a.destName.localeCompare(b.destName));
  lastFerryBoard=combined.slice(0,22);

  let out='';
  const hiderSeek=G.phase==='seek'&&!G.moveUntil&&ROLE==='H';
  if(lastFerryBoard.length){
    out+=`<p class="mut" style="margin:6px 0 4px"><b>Scheduled ferry departures (${esc(displayTzShort())})</b> · ${reserveMode&&canBook?'tap any sailing to early-book':'tap any sailing to board at departure time'}</p><div class="board">`;
    out+=lastFerryBoard.map((it,idx)=>{
      const isB=bookedIds.has(it.id);
      const pastLim=hiding()&&it.arr>deadline();
      const beforeArr=reserveMode&&etaHere&&it.dep<etaHere;
      const outZ=hiderSeek&&(km(it.fromLL,G.zone.ll)>G.zoneR||km(it.endLL,G.zone.ll)>G.zoneR);
      const fullQ=reserveMode&&(p.res||[]).length>=MAX_RES;
      let why='';
      if(isB)why='Booked';
      else if(pastLim)why='Past deadline';
      else if(outZ)why='Outside zone';
      else if(beforeArr)why='Before arr';
      else if(fullQ)why='Max booked';
      const ok=reserveMode?(canBook&&!why&&it.dep>nowMs()):(canSailNow&&!p.trip&&!why&&it.dep>nowMs());
      const right=why||(ok?(reserveMode?'Book':'Board'):it.srcLabel);
      const depStr=hm(it.dep);
      const arrStr=hm(it.arr);
      const extra=[`arr ${arrStr} (${durText(it.durMins*60000)})`,it.fromName,it.note,it.srcLabel,!inPlayArea(it.endLL)?`outside ${playAreaLabel()}`:''].filter(Boolean).join(' · ');
      return`<button data-do="ferrygo" data-v="${idx}" data-ferryidx="${idx}" data-res="${reserveMode?1:0}" ${!ok?'disabled':''}><b>${esc(depStr)}</b><span><em>${esc(it.operator)}</em> → ${esc(it.destName)}</span><span>${esc(right)}</span><small>${esc(extra)}</small></button>`;
    }).join('')+'</div>';
  }else{
    out+=`<p class="mut" style="margin:8px 0">No scheduled passenger ferry departures found at this port${board?.list===null?' (checking feeds…)':''}.</p>`;
  }

  // Extra OSM-only crossings not in the published timetable (read-only info + Google Maps link; no anytime boarding)
  const extraOsm=osmList.filter(r=>!pubDestLLs.some(d=>km(d,r.endLL)<=6));
  lastOsmFerryList=extraOsm;
  if(extraOsm.length){
    out+=`<div class="osm-ferry-box"><div class="osm-ferry-head"><span class="mut"><b>Other OpenStreetMap crossings</b> (no published timetable)</span></div>`;
    out+=extraOsm.map((r,idx)=>{
      const tags=[];
      if(r.operator)tags.push(esc(r.operator));
      if(r.durationMins)tags.push(`Duration: ${esc(durText(r.durationMins*60000))}`);
      if(r.footNo)tags.push('Vehicle-only (foot=no)');
      return`<div class="osm-ferry-card" data-osmferry="${idx}">
        <div class="osm-ferry-title"><b>→ ${esc(r.destName)}</b>${!inPlayArea(r.endLL)?` <span class="mut">(outside ${playAreaLabel()})</span>`:''}</div>
        ${tags.length?`<div class="mut">${tags.join(' · ')}</div>`:''}
        <div class="q" style="margin:4px 0 0"><span class="mut">${r.footNo?'No foot passengers':'No timetable available — cannot board'}</span><a class="mut osm-gmaps" href="${gmapsTransitUrl(r.startLL,r.endLL)}" target="_blank" rel="noopener">Google Maps ↗</a></div>
      </div>`;
    }).join('')+'</div>';
  }else if(entry?.state==='loading'&&!lastFerryBoard.length){
    out+=`<p class="mut">Loading OSM ferry crossings…</p>`;
  }
  if(isJP()){
    out+=`<p class="mut" style="margin:8px 0 0">Japan ferries powered by published operator timetables, Transitous, &amp; OSM — <a href="https://openferry.com/destinations/japan" target="_blank" rel="noopener">OpenFerry Japan routes ↗</a></p>`;
  }
  return out;
}

function clock(){
  const el=$('clock');
  const ukEl=$('ukTime');
  if(ukEl){
    const tt=isTimetableOnly();
    const nowClk=tt?nowMs():utcNow();
    ukEl.textContent=utcSec(nowClk)+' '+displayTzLabel(nowClk);
    ukEl.title=tt?`Timetable-Only virtual clock (${gameSpeed()}× speed)`:(utcSynced?`Synced via ${utcSource} (offset ${utcOffset>=0?'+':''}${Math.round(utcOffset)} ms vs device clock)`:'Waiting for network UTC sync (using device clock)');
  }
  const syncEl=$('utcSync');
  if(syncEl)syncEl.textContent=utcSynced?'':' (syncing…)';
  if(!G){el.textContent='00:00:00';el.className='';return}
  const t=G.phase==='carry'?'Carry '+hms(nowMs()-(G.carryStart||G.gid||nowMs())):G.phase==='hide'?'Hide '+hms(G.hideStart+hideDurMs()-nowMs()):hms((G.over||(G.moveUntil?G.moveAt:nowMs()))-G.seekStart);
  const spdTag=gameSpeed()>1?`${gameSpeed()}× · `:'';
  el.textContent=G.paused?'PAUSED · '+t:G.pausing?'PAUSING · '+t:spdTag+t;
  el.className=G.paused||G.pausing?'clock-paused':'';
}
function onUtcSynced(){
  clock();
  if(typeof updateConnUi==='function')updateConnUi();
}
let rendered=0;
function render(forceDom){
  if(panelTouching&&!forceDom){pendingRender=true;return}
  pendingRender=false;
  rendered=utcNow();clock();updatePauseBtn();updateSpeedBtn();
  const applyPanel=(h,logH)=>{
    if(forceDom||h!==lastPanelHtml){$('panel').innerHTML=h;lastPanelHtml=h;clock()}
    if(forceDom||logH!==lastLogHtml){$('log').innerHTML=logH;lastLogHtml=logH}
  };
  if(typeof syncMapMode==='function')syncMapMode(false);
  if(!G){
    shade();
    let h='';
    if(ROLE==='H'){
      if(hiderLocked||pendingEncHider||seenActivePub){
        const hasMasterRec=!!pendingEncHider?.rec;
        h=`<div class="pin-lock"><h2>Hider screen locked · <span class="mono">${esc(ROOM)}</span></h2>
          <p>This room is already active and its Hider data is <b>AES-256 encrypted</b>. Enter your <b>Hider PIN</b>, <b>Master Recovery Key</b>, or pasted <span class="mono">HSREC-</span> Recovery Code to unlock.</p>
          <div class="q" style="margin:10px 0"><input id="unlockPinInput" class="mono" type="password" maxlength="256" placeholder="PIN, Master Key, or HSREC code" autocomplete="off" spellcheck="false" style="flex:1;min-width:140px"><button class="btn-h" data-do="unlockpin">Unlock Hider</button></div>
          ${hiderPinErr?`<p class="alert" style="margin-top:8px">${esc(hiderPinErr)}</p><div class="q" style="margin-top:6px"><button data-do="retrycloud">Retry cloud</button></div>`:''}
          <details class="backup-drawer">
            <summary>Lost PIN? Backup access options</summary>
            <p class="mut" style="margin:6px 0">${hasMasterRec?'<b>Master Recovery Key enabled on this room:</b> enter your personal Master Key in the box above to automatically recover the PIN and decrypt the room.':'If you saved a Recovery Code (<span class="mono">HSREC-…</span>), paste it into the box above, or import your exported PIN backup file below.'}</p>
            <div class="q" style="margin:6px 0">
              <button data-do="importvault">Import backup file (.json)</button>
              <button data-do="forceresetroom">Emergency reset room</button>
            </div>
            <input type="file" id="vaultFileInput" accept=".json,application/json" hidden>
            <p class="mut" style="margin:4px 0 0">Emergency reset permanently wipes room <b class="mono">${esc(ROOM)}</b> so you can host a fresh game if both PIN and backup were lost.</p>
          </details>
          <p class="mut" style="margin-top:12px">Are you the Seeker? <a href="seeker.html?room=${encodeURIComponent(ROOM)}">Open Seeker screen for ${esc(ROOM)} →</a></p>
          <p class="mut"><a href="index.html">Back to lobby</a></p></div>`;
      }else if(!cloudChecked){
        h=`<h2>Room <span class="mono">${esc(ROOM)}</span></h2><p>Checking cloud for an existing saved game in room <b class="mono">${esc(ROOM)}</b>…</p><p class="mut">If you started this game on another device, it will resume automatically.</p><div class="q" style="margin-top:10px"><button data-do="retrycloud">Retry cloud</button><button data-do="skipcloud">Continue now</button></div>`;
      }else{
        const defPin=HIDER_PIN||genPin();
        if(!HIDER_PIN)saveHiderPin(defPin);
        const chSel=hostModeSel==='CH', jpSel=hostModeSel==='JP', nycSel=hostModeSel==='NYC';
        const defHrs=carryStartCfg?carryStartCfg.hrs:(nycSel?1:jpSel?3.5:chSel?3:10);
        const hrsList=nycSel?[3,2,1.5,1,0.5]:jpSel?[10,8,6,4,3.5,2,1]:chSel?[6,4,3,2,1]:[10,8,6,4,2,1];
        const hrsOpts=hrsList.map(v=>`<option value="${v}"${v===defHrs?' selected':''}>${v===0.5?'30 minutes':`${v} hour${v===1?'':'s'}`}${v===10&&!chSel&&!jpSel&&!nycSel?' (anywhere in UK &amp; NI)':(v===1&&nycSel)||(v===3.5&&jpSel)||(v===3&&chSel)?' (default)':v===1&&!nycSel?' (quick game)':''}</option>`).join('');
        const carryBox=carryStartCfg
          ?`<div class="alert" style="border-color:var(--teal);margin:10px 0"><b>Round ${carryStartCfg.round} · Switched Roles (Carry &amp; Release)</b><p class="mut" style="margin:4px 0 6px">Starting from the previous Hider’s spot: <b>${esc(carryStartCfg.name)}</b> (<span class="mono">${carryStartCfg.ll[0].toFixed(4)}, ${carryStartCfg.ll[1].toFixed(4)}</span>). You (the new Hider) will carry the Seeker — the hiding clock will <b>not</b> start until you click <b>Let go of Seeker</b>.</p><label class="chk"><input type="checkbox" id="useCarry" checked> Enable Hider Carry &amp; Release before hiding clock starts</label></div>`
          :'';
        const modeLabel=nycSel?'New York City':jpSel?'Japan':chSel?'Switzerland':'Great Britain';
        h=`<h2>${carryStartCfg?`Round ${carryStartCfg.round} · `:''}Host room <span class="mono">${esc(ROOM)}</span></h2><p>Share the Seeker link or room code <b class="mono">${esc(ROOM)}</b> with the Seeker.</p>
          ${carryBox}
          <label class="lobby-field" style="margin:10px 0">Game map &amp; ruleset <select id="hostMode"><option value="GB"${!chSel&&!jpSel&&!nycSel?' selected':''}>Great Britain (100-card deck, 2 km zone)</option><option value="CH"${chSel?' selected':''}>Switzerland (Coin Shop, 30-Spot Curse Dice, 800 m zone)</option><option value="JP"${jpSel?' selected':''}>Japan (~9,000 stations, 62 questions, 100 cards, 2 km zone)</option><option value="NYC"${nycSel?' selected':''}>New York City (5 Boroughs, 72 questions, 100 cards, 402 m zone)</option></select></label>
          ${chSel&&!carryStartCfg?'<label class="lobby-field" style="margin:10px 0">Starting station <select id="chStartHub"><option value="LZ" selected>Luzern</option><option value="ZUE">Zürich HB</option><option value="BN">Bern</option><option value="BS">Basel SBB</option><option value="GE">Genève</option></select></label>':''}
          ${jpSel&&!carryStartCfg?'<label class="lobby-field" style="margin:10px 0">Starting station <select id="jpStartHub"><option value="TYO" selected>Tokyo Station</option><option value="SHJ">Shinjuku</option><option value="SOS">Shin-Osaka</option><option value="KYO">Kyoto</option><option value="NGO">Nagoya</option><option value="HKT">Hakata (Fukuoka)</option><option value="SDJ">Sendai</option><option value="SPR">Sapporo</option></select></label>':''}
          ${nycSel&&!carryStartCfg?'<label class="lobby-field" style="margin:10px 0">Starting station <select id="nycStartHub"><option value="GCT" selected>Grand Central Terminal (Midtown)</option><option value="TSQ">Times Sq–42 St</option><option value="PENN">Penn Station (34 St)</option><option value="FULT">Fulton St (Lower Manhattan)</option><option value="ATLA">Atlantic Ave–Barclays Ctr (Brooklyn)</option><option value="JAM">Jamaica Station (Queens)</option><option value="YANK">161 St–Yankee Stadium (The Bronx)</option><option value="STG">St. George Terminal (Staten Island)</option></select></label>':''}
          <p class="mut">${nycSel
            ?'<b>5-borough NYC</b> municipal limits (Manhattan, Brooklyn, Queens, The Bronx &amp; Staten Island, ET clock): <b>MTA Subway</b> (~496 stations), <b>MTA Bus Time</b> live API, <b>LIRR</b>, <b>Metro-North</b>, <b>Staten Island Railway</b>, <b>Roosevelt Island Tram</b>, and <b>NYC Ferry / Staten Island Ferry</b>. 72 questions, 100-card deck, 60-min default hide, <b>1/4 mi (402 m)</b> hiding zone.'
            :jpSel
            ?`Nationwide Japan (47 prefectures, JST clock, <b>${typeof JP_STATIONS!=='undefined'&&JP_STATIONS.length>=3000?JP_STATIONS.length.toLocaleString():'~9,000'} railway stations</b>): Shinkansen, JR/Metro/Private rail (MOTIS/Transitous + ODPT + published timetables), buses, and Japanese ferries. <b>62 questions &amp; 100-card deck</b> with all curses browser-enforced &amp; <b>2 km</b> hiding zone.`
            :chSel
            ?'Live Swiss SBB/PostAuto/tram/lake-boat timetables via Transitous (~1,700 Swiss rail stations + lake piers). Hiding is strictly inside Switzerland within <b>800 m</b> of a Swiss station or pier.'
            :'Both players start at London King’s Cross (or previous spot when switched). Ferries and international transit enabled — hiding is strictly UK-only (2 km hiding zone).'
          } Your Hider state is encrypted in the cloud with the PIN below.</p>
          <label class="lobby-field" style="margin:10px 0">Max hiding time <select id="hideHours">${hrsOpts}</select></label>
          <label class="lobby-field" style="margin:10px 0">Hider PIN (private — saved on this device) <input id="startPinInput" class="mono" maxlength="32" value="${esc(defPin)}" autocomplete="off" spellcheck="false"></label>
          ${MASTER_KEY?'<p class="mut" style="margin:-4px 0 10px;color:var(--teal)">✓ Master Recovery Key active — this room will be backed up automatically.</p>':'<label class="lobby-field" style="margin:8px 0 10px">Backup Master Recovery Key <span class="mut">(optional — unlocks any room if you lose a PIN)</span> <input id="startMasterInput" class="mono" maxlength="128" placeholder="Optional personal passphrase" autocomplete="off" spellcheck="false"></label>'}
          <button class="btn-h" data-do="start" id="startBtn">${carryStartCfg?`Start Round ${carryStartCfg.round} (Carry &amp; Release)`:`Start ${modeLabel} hiding period (up to ${defHrs} hrs)`}</button>`;
      }
    }else if(!ROOM){
      h=`<h2>Join as Seeker</h2><p>Enter the room code from the Hider screen.</p><p><input id="joinRoomInput" class="mono" placeholder="Room code" maxlength="10" autocomplete="off"> <button data-do="joinroom">Join</button></p><p class="mut"><a href="index.html">Back to lobby</a></p>`;
    }else{
      h=`<h2>Room <span class="mono">${esc(ROOM)}</span></h2><p>${cloudChecked?'Waiting for the Hider to start the game in this room…':'Checking cloud for room '+esc(ROOM)+'…'}</p><p class="mut">Once the Hider starts room <b class="mono">${esc(ROOM)}</b>, it will load automatically from the cloud — even if the Hider later closes their browser.</p><p><a href="index.html">Back to lobby</a></p>`;
    }
    applyPanel(h,'');
    return;
  }
  shade();
  if(G.clues.length<drawn){marks.clearLayers();drawn=0}
  while(drawn<G.clues.length)draw(G.clues[drawn++]);
  if(ROLE==='H'||G.over||G.phase==='carry'){
    const hPos=G.over&&G.hide?.ll?G.hide.ll:(G.p.H?where(G.p.H):where(G.p.S));
    dots.H.setTooltipContent(G.phase==='carry'?'Hider (carrying Seeker)':'Hider');
    dots.H.addTo(map).setLatLng(hPos);
  }else dots.H.remove();
  if(G.p.S){
    const sPos=G.phase==='carry'&&G.p.H?where(G.p.H):where(G.p.S);
    dots.S.setTooltipContent(G.phase==='carry'?'Seeker (carried by Hider)':'Seeker');
    dots.S.addTo(map).setLatLng(sPos);
  }
  route.clearLayers();showLive();
  G.traps.forEach(t=>{const st=activeStations().find(x=>x.c===t.c);if(st)L.circleMarker(st.ll,{radius:9,color:'#ffb000',weight:3}).bindTooltip(`Time trap: ${Math.floor((nowMs()-t.at)/360000)} min so far`).addTo(route)});
  for(let mi=0;mi<(G.moveReveals||[]).length;mi++){
    const m=G.moveReveals[mi];
    if(!m?.ll)continue;
    if(m.zone?.ll){
      L.circle(m.zone.ll,{radius:(m.zone.r||2)*1000,color:'#e85d04',weight:2,dashArray:'6 5',fillColor:'#e85d04',fillOpacity:.08,interactive:false}).addTo(route);
    }
    const tag=(G.moveReveals.length>1?`Old hiding spot #${mi+1}`:'Old hiding spot')+' (Move)';
    L.circleMarker(m.ll,{radius:8,color:'#fff',weight:2,fillColor:'#e85d04',fillOpacity:1})
      .bindTooltip(`${tag}: ${m.name} (${m.ll[0].toFixed(4)}, ${m.ll[1].toFixed(4)})`)
      .bindPopup(`<b>${esc(tag)}</b><br>${esc(m.name)}<br><span class="mono">${m.ll[0].toFixed(5)}, ${m.ll[1].toFixed(5)}</span>${m.at?`<br><span class="mut">Moved at ${uk(m.at)}</span>`:''}`)
      .addTo(route);
  }
  if(G.last&&curses().some(c=>c.rewind))L.circleMarker(G.last,{radius:8,color:'#ffb000',weight:2,dashArray:'4 3'}).bindTooltip('Rewind target (within 300 m)').addTo(route);
  if(ROLE==='H'&&traceBuild&&G.pending&&traceBuild.qid===G.pending.id){
    for(const w of (traceBuild.els||[])){
      const g=(w.geometry||[]).map(p=>[p.lat,p.lon]);
      if(g.length>=2)L.polyline(g,{color:'#62666c',weight:3,opacity:.45,interactive:false}).addTo(route);
    }
    if(traceBuild.pts?.length>=2){
      L.polyline(traceBuild.pts,{color:'#c8102e',weight:5,interactive:false}).addTo(route);
      (traceBuild.turnPts||[]).forEach((tp,ti)=>L.circleMarker(tp,{radius:5,color:'#1d2024',weight:1.5,fillColor:'#ffb000',fillOpacity:1,interactive:false}).bindTooltip('Turn '+(ti+1)).addTo(route));
      L.circleMarker(traceBuild.pts[0],{radius:6,color:'#fff',weight:2,fillColor:'#007a78',fillOpacity:1,interactive:false}).addTo(route);
      L.circleMarker(traceBuild.pts.at(-1),{radius:6,color:'#fff',weight:2,fillColor:'#c8102e',fillOpacity:1,interactive:false}).addTo(route);
    }else if(traceBuild.pts?.length===1){
      L.circleMarker(traceBuild.pts[0],{radius:6,color:'#fff',weight:2,fillColor:'#007a78',fillOpacity:1,interactive:false}).addTo(route);
    }
  }
  if(ROLE==='H'&&G.touristPick){
    L.circle(G.touristPick.center,{radius:(G.touristPick.r||0.5)*1000,color:'#ffb000',weight:2,dashArray:'6 4',fillOpacity:.06,interactive:false}).addTo(route);
    if(G.touristPick.spot)L.circleMarker(G.touristPick.spot,{radius:7,color:'#c8102e',weight:2,fillColor:'#ffb000',fillOpacity:.9}).bindTooltip('Chosen Unguided Tourist spot').addTo(route);
  }
  if(ROLE==='H'&&G.mtaPick){
    L.circle(G.mtaPick.center,{radius:(G.mtaPick.r||0.8)*1000,color:'#ffb000',weight:2,dashArray:'6 4',fillOpacity:.06,interactive:false}).addTo(route);
    if(G.mtaPick.spot)L.circleMarker(G.mtaPick.spot,{radius:7,color:'#c8102e',weight:2,fillColor:'#ffb000',fillOpacity:.9}).bindTooltip('Chosen Mediocre Travel Agent spot').addTo(route);
  }
  if(ROLE==='H'&&G.frozenDotPick){
    L.circle(G.frozenDotPick.center,{radius:305,color:'#1d6fa5',weight:2,dashArray:'6 4',fillOpacity:.06,interactive:false}).addTo(route);
    if(G.frozenDotPick.spot)L.circleMarker(G.frozenDotPick.spot,{radius:7,color:'#1d6fa5',weight:2,fillColor:'#e6f4ff',fillOpacity:.95}).bindTooltip('Frozen Dot pin (must be outside 305 m circle)').addTo(route);
  }
  for(const c of curses()){
    if(c.frozenDot&&c.target){
      L.circle(c.target,{radius:76,color:'#1d6fa5',weight:2,fillColor:'#1d6fa5',fillOpacity:.18,interactive:false}).addTo(route);
      L.circleMarker(c.target,{radius:7,color:'#1d6fa5',weight:2,fillColor:'#e6f4ff',fillOpacity:1}).bindTooltip('Frozen Dot (250 ft / 76 m hazard zone)').addTo(route);
    }
    if(c.tourist&&c.center){
      L.circle(c.center,{radius:(c.r||0.5)*1000,color:'#ffb000',weight:2,dashArray:'6 4',fillOpacity:.05,interactive:false}).addTo(route);
      if(ROLE==='H'&&c.target)L.circleMarker(c.target,{radius:7,color:'#c8102e',weight:2,fillColor:'#ffb000',fillOpacity:.9}).bindTooltip('Unguided Tourist target (hidden from Seeker)').addTo(route);
    }
    if(c.mta&&c.target){
      L.circle(c.target,{radius:50,color:'#ffb000',weight:2,fillOpacity:.15,interactive:false}).addTo(route);
      L.circleMarker(c.target,{radius:7,color:'#ffb000',weight:2,fillColor:'#ffb000',fillOpacity:.85}).bindTooltip('Mediocre Travel Agent — stay 10 min').addTo(route);
    }
  }
  if(G.phase==='carry'&&G.startSpot?.ll){
    L.circleMarker(G.startSpot.ll,{radius:6,color:'#007a78',weight:2,dashArray:'4 3',fillColor:'#fff',fillOpacity:.9}).bindTooltip(`Previous hiding spot (Carry start): ${G.startSpot.name}`).addTo(route);
  }
  const me=G.p[ROLE];
  const activeTrip=me?.trip;
  if(activeTrip)L.polyline(activeTrip.path.map(x=>x.ll),{color:'#007a78',weight:4,interactive:false}).addTo(route);
  for(const r of (me?.res||[])){
    const pts=r.geom?.length?timed(r.geom,r.anchors).map(x=>x.ll):r.anchors.map(x=>x.ll);
    L.polyline(pts,{color:'#7b2cbf',weight:3,dashArray:'7 6',interactive:false}).addTo(route);
    L.circleMarker(r.fromLL,{radius:5,color:'#7b2cbf',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`Booked ${uk(r.dep)}: ${r.fromName} → ${r.label}`).addTo(route);
    L.circleMarker(r.anchors.at(-1).ll,{radius:5,color:'#7b2cbf',weight:2,fillColor:'#7b2cbf',fillOpacity:.85}).bindTooltip(`Booked arrival ${hm(r.arr)}: ${r.label}`).addTo(route);
  }
  if(ROLE==='H'){
    const zc=hiding()?hideStationFor(where(me),me)?.ll:G.zone?.ll;
    if(zc)L.circle(zc,{radius:(hiding()?defaultZoneR():G.zoneR)*1000,color:'#c8102e',weight:1,fill:false,interactive:false}).addTo(route);
  }
  if(ROLE==='S'&&seekerBlocked()){
    let sh='';
    if(seekerLocked){
      const hasMasterRec=!!(pendingSeekerAuth?.rec||SDOC?.sAuth?.rec);
      sh=`<div class="pin-lock pin-lock-s"><h2>Seeker screen locked · <span class="mono">${esc(ROOM)}</span></h2>
        <p>Seeker controls for this room are protected by a <b>Seeker PIN</b> (ECDSA-signed). Enter your <b>Seeker PIN</b>, <b>Master Recovery Key</b>, or pasted <span class="mono">HSREC-</span> Recovery Code to unlock.</p>
        <div class="q" style="margin:10px 0"><input id="unlockPinInput" class="mono" type="password" maxlength="256" placeholder="PIN, Master Key, or HSREC code" autocomplete="off" spellcheck="false" style="flex:1;min-width:140px"><button class="btn-s" data-do="unlockpin">Unlock Seeker</button></div>
        ${seekerPinErr?`<p class="alert" style="margin-top:8px">${esc(seekerPinErr)}</p><div class="q" style="margin-top:6px"><button data-do="retrycloud">Retry cloud</button></div>`:''}
        <details class="backup-drawer">
          <summary>Lost PIN? Backup access options</summary>
          <p class="mut" style="margin:6px 0">${hasMasterRec?'<b>Master Recovery Key enabled on this room:</b> enter your personal Master Key in the box above to recover the PIN and unlock immediately.':'Paste a saved <span class="mono">HSREC-…</span> Recovery Code above, import your backup file below, or ask the Hider to click <b>PIN → Reset Seeker PIN lock</b> (lets you set a new PIN without losing any game progress!).'}</p>
          <div class="q" style="margin:6px 0">
            <button data-do="importvault">Import backup file (.json)</button>
            <button data-do="retrycloud">Check for Hider reset</button>
          </div>
          <input type="file" id="vaultFileInput" accept=".json,application/json" hidden>
        </details>
        <p class="mut" style="margin-top:12px">Are you the Hider? <a href="hider.html?room=${encodeURIComponent(ROOM)}">Open Hider screen for ${esc(ROOM)} →</a></p>
        <p class="mut"><a href="index.html">Back to lobby</a></p></div>`;
    }else if(!cloudChecked){
      sh=`<h2>Room <span class="mono">${esc(ROOM)}</span></h2><p>Checking cloud for Seeker PIN &amp; saved state in room <b class="mono">${esc(ROOM)}</b>…</p><p class="mut">If you joined this game on another device, it will sync automatically.</p><div class="q" style="margin-top:10px"><button data-do="retrycloud">Retry cloud</button><button data-do="skipcloud">Continue now</button></div>`;
    }else{
      const defSPin=SEEKER_PIN||genPin();
      const wasReset=!!(PUB?.seekerResetAt&&!PUB?.seekerPubJwk);
      sh=`<div class="pin-lock pin-lock-s"><h2>${wasReset?'Set New Seeker PIN':'Join as Seeker'} · <span class="mono">${esc(ROOM)}</span></h2>
        <p>${wasReset?'The Hider reset the Seeker PIN lock! Set a new <b>Seeker PIN</b> below to resume immediately with your current position, trips, and clues intact.':'Set a private <b>Seeker PIN</b> below to claim the Seeker role. Your moves and questions are cryptographically signed so the Hider cannot take control of the Seeker screen — and you can use this PIN to switch devices anytime.'}</p>
        <label class="lobby-field" style="margin:10px 0">Seeker PIN (private — saved on this device) <input id="claimPinInput" class="mono" maxlength="32" value="${esc(defSPin)}" autocomplete="off" spellcheck="false"></label>
        ${MASTER_KEY?'<p class="mut" style="margin:-4px 0 8px;color:var(--teal)">✓ Master Recovery Key active — your Seeker PIN will be backed up automatically.</p>':'<label class="lobby-field" style="margin:8px 0">Backup Master Recovery Key <span class="mut">(optional — unlocks any room if you lose a PIN)</span> <input id="claimMasterInput" class="mono" maxlength="128" placeholder="Optional personal passphrase" autocomplete="off" spellcheck="false"></label>'}
        ${seekerPinErr?`<p class="alert" style="margin:8px 0">${esc(seekerPinErr)}</p>`:''}
        <div class="q" style="margin:10px 0"><button class="btn-fill-s" data-do="claimseeker">${wasReset?'Save new PIN &amp; resume':'Join as Seeker'}</button></div>
        <p class="mut" style="margin-top:10px">Are you the Hider? <a href="hider.html?room=${encodeURIComponent(ROOM)}">Open Hider screen for ${esc(ROOM)} →</a></p>
        <p class="mut"><a href="index.html">Back to lobby</a></p></div>`;
    }
    const logHtml=mergedLog().map(l=>`<li>${esc(logText(l))}</li>`).join('');
    applyPanel(sh,logHtml);
    return;
  }
  const hider=ROLE==='H', p=me, mine=!G.paused&&!G.pausing&&ROLE===active(), q=G.pending, off=G.paused||G.pausing||q||p.trip?'disabled':'';
  const pinBox=pinBanner?`<div class="pin-banner"><p style="margin:0 0 6px">${pinBanner}</p><div class="q" style="margin:0"><button data-do="copypin">Copy PIN</button><button data-do="dismisspin">Dismiss</button></div></div>`:'';
  const spdBadge=isTimetableOnly()?`<span class="speed-badge">${gameSpeed()}× TIMETABLE</span>`:'';
  const rosterHtml=typeof teamChat!=='undefined'&&teamChat?teamChat.renderCompactRosterHtml():'';
  let h=`<p class="mut">${isNYC()?'NYC time':isJP()?'Japan time':isCH()?'Swiss time':'UTC time'} <span id="ukTime" class="mono"></span><span id="utcSync"></span>${spdBadge}${G.pausedTotal?` · Total paused ${durText(G.pausedTotal)}`:''}</p>`+pinBox+rosterHtml+pauseBanner()+speedBanner()+`<h2>${hider?'Hider Team':'Seeker Team'}</h2>`;
  if(G.over){
    const nextR=(G.round||1)+1, newRole=hider?'Seeker':'Hider';
    const pSw=hider?G.partnerRematch:G.rematch;
    h+=`<div class="alert" style="border-color:var(--teal)"><b>Game over — Round ${G.round||1} complete</b><p class="mut" style="margin:4px 0 8px">Switch roles to start Round ${nextR} from <b>${esc(G.hide?.name||'the ending spot')}</b> with Hider Carry &amp; Release (hiding clock starts only when the new Hider lets go of the Seeker).</p>${pSw?`<p style="margin:0 0 8px;color:var(--teal)"><b>Partner is ready in Round ${nextR} (Room <span class="mono">${esc(pSw.room)}</span>)!</b></p>`:''}<div class="q" style="margin:0"><button class="btn-fill-s" data-do="switchroles">Switch roles (become ${newRole})</button><button data-do="showsum">View summary</button></div></div>`;
  }
  else if(p.trip&&!(G.phase==='carry'&&!hider)){
    const endPt=p.trip.path.at(-1), nearEndSt=activeStationOf(endPt.ll), isUkRailDest=p.trip.kind==='rail'&&km(endPt.ll,nearEndSt.ll)<=1.5, destSt=isUkRailDest?nearEndSt:{ll:endPt.ll,n:p.trip.label,kind:p.trip.kind}, canPlanOnward=canAct(ROLE)&&(p.trip.kind==='rail'||p.trip.kind==='tube'||p.trip.kind==='ferry'||km(endPt.ll,nearEndSt.ll)<=1.5)&&(p.res||[]).length<MAX_RES;
    const rem=Math.max(0,endPt.t-nowMs());
    const tShk=p.trip.shk||(isJP()&&typeof shinkansenMeta==='function'?shinkansenMeta(p.trip.label||'',p.trip.id):null);
    h+=`<div class="alert"${tShk?` style="border-color:${tShk.color}"`:''}>${tShk?shinkansenBadgeHtml(tShk,false)+'<br>':''}${G.paused?'Journey frozen — ':''}Travelling to ${esc(p.trip.label)}${G.paused?` (${durText(rem)} left on resume)`:`, arriving ${uk(endPt.t)}`}.${!G.paused&&p.trip.dep>nowMs()?` Departs ${uk(p.trip.dep)}.`:''}${!G.paused&&!G.pausing&&canAct(ROLE)?`<div class="q" style="margin:8px 0 0">${p.trip.dep>nowMs()?'<button data-do="cancel">Cancel this ride</button>':''}${canPlanOnward?`<button class="btn-s" data-do="plan">Book onward from ${esc(destSt.n)}</button>`:''}</div>`:''}</div>`;
  }
  if(!G.over&&!G.paused&&!G.pausing&&p.trip&&canAct(ROLE)){
    const early=stopsAhead(ROLE,p.trip);
    if(early.length)h+=`<p>Get off earlier:</p><div class="q">${early.map(a=>`<button data-do="off" data-v="${a.t}">${esc(a.name)}, ${uk(a.t)}</button>`).join('')}</div>`;
  }
  if(!G.over)h+=bookedPanel(p);
  const rTxt=defaultZoneR()<1?`${Math.round(defaultZoneR()*1000)} m`:`${defaultZoneR()} km`;
  const st0Name=startStation().n;
  if(G.phase==='carry'){
    if(hider){
      const hpNow=where(p), inArea=inPlayArea(hpNow), onTransit=!!(p.trip&&!p.trip.walk);
      const canRel=!G.paused&&!G.pausing&&!onTransit&&inArea;
      const relWhy=onTransit?'Disembark at a station (or wait to arrive) before letting go of the Seeker.':!inArea?`Return inside ${playAreaLabel()} before letting go of the Seeker.`:'';
      h+=`<div class="alert" style="border-color:var(--teal)"><b>Round ${G.round||2} · Carrying the Seeker</b><p class="mut" style="margin:6px 0 8px">You started from the previous hiding spot (<b>${esc(st0Name)}</b>). The hiding clock (<b>${durText(hideDurMs())}</b>) has <b>not started yet</b>. Travel anywhere together to escape remote areas — click below whenever you want to let go of the Seeker here and start your hiding clock!</p>${relWhy?`<p class="mut" style="margin:0 0 8px">${esc(relWhy)}</p>`:''}<button class="btn-h" data-do="release" ${canRel?'':'disabled'}>Let go of Seeker here &amp; start hiding clock</button></div>`;
    }else{
      const cTr=p.trip;
      h+=`<div class="alert" style="border-color:var(--teal)"><b>Round ${G.round||2} · Being carried by the Hider</b><p class="mut" style="margin:6px 0 0">Started from <b>${esc(st0Name)}</b>. The hiding clock (<b>${durText(hideDurMs())}</b>) has <b>not started yet</b>. You are travelling with the Hider — as soon as they let you go, you will wait at that spot while their hiding period begins.</p>${cTr?`<p style="margin:6px 0 0">Currently riding with Hider to <b>${esc(cTr.label)}</b> (arr ${uk(cTr.path.at(-1).t)}).</p>`:''}</div>`;
    }
  }else if(G.phase==='hide'){
    if(hider){
      const inAreaNow=inPlayArea(p.pos), hs=hideStationFor(p.pos,p), okHide=canHideHere(p.pos,p), pastEnd=nowMs()>G.hideStart+hideDurMs();
      if(inAreaNow&&(!hs||hs.d>0.25)&&!p.trip)findMetroNear(p.pos).then(m=>{if(m&&G&&(!hs||m.d<hs.d)){rememberMetro(G.p.H,m.ll,m.name);save();render()}});
      const hideWarn=okHide?'':!inAreaNow?`<p class="alert">${pastEnd?'Time is up, but you are':'You are'} outside ${playAreaLabel()} — transiting abroad is allowed, but you can only hide inside ${playAreaLabel()}${pastEnd?'; seeking starts once you reach a valid spot':''}.</p>`:!hs?`<p class="alert">${pastEnd?'Time is up, but you':'You'} can’t hide here. Travel within ${rTxt} of a ${playAreaLabel()} rail/metro station or ferry port${pastEnd?'; seeking starts once you are in range':''}.</p>`:`<p class="alert">${pastEnd?'Time is up, but you':'You'} can’t hide here. Choose a ${playAreaLabel()} station or port more than ${rTxt} from ${esc(st0Name)}${pastEnd?'; seeking starts when you arrive':''}.</p>`;
      h+=`<p>Board a train, tram/tube or ferry below, or click the map to walk or take a bus. You can only hide within <b>${rTxt}</b> of a <b>${playAreaLabel()}</b> station or ferry port.</p>${hs?`<p class="mut">Hiding station: <b>${esc(hs.name)}</b> (${hs.d.toFixed(2)} km away)</p>`:''}<button data-do="seek" ${off||(!okHide?'disabled':'')}>Finish hiding early</button>${hideWarn}`;
    }
    else h+=`<p class="alert">${G.paused?'Hiding period paused — timer will resume when both players agree.':`Hiding period in progress. Wait at ${esc(st0Name)} — you can move at ${uk(G.hideStart+hideDurMs())} (or when the Hider finishes early).`}</p>`;
  }else if(hider){
    const lastMove=(G.moveReveals||[]).at(-1);
    if(G.moveUntil)h+=`<p class="alert">Move active until ${uk(G.moveUntil)}.${lastMove?` Your old location (${esc(lastMove.name)}) has been revealed to the Seeker.`:''} You must settle inside ${playAreaLabel()} within ${rTxt} of a station or ferry port; the Seeker is frozen.${!canHideHere(p.pos,p)?(inPlayArea(p.pos)?` (Must be within ${rTxt} of a valid station/port more than ${rTxt} from ${esc(st0Name)}.)`:` (Currently outside ${playAreaLabel()}.)`):''}</p>`;
    const outZoneNow=!G.locked&&!G.moveUntil&&G.zone&&km(where(p),G.zone.ll)>G.zoneR;
    h+=(G.locked?'<p class="alert">Endgame: your spot is locked.</p>':G.moveUntil?'':`${outZoneNow?`<p class="alert">You are outside your ${G.zoneR} km hiding zone (${esc(G.zone.name||'station')}).</p>`:`<p>Click the map to walk within your ${G.zoneR} km zone.</p>`}<button data-do="lock" ${G.paused||G.pausing||outZoneNow?'disabled':''}>Lock my hiding spot</button>`)+hiderPanel();
  }else{
    const lastMove=(G.moveReveals||[]).at(-1);
    if(G.moveUntil)h+=`<div class="alert">The Hider played <b>Move</b>! You are frozen until ${uk(G.moveUntil)}.${lastMove?`<br>Old location revealed: <b>${esc(lastMove.name)}</b> (<span class="mono">${lastMove.ll[0].toFixed(4)}, ${lastMove.ll[1].toFixed(4)}</span>)<div class="q" style="margin:6px 0 0"><button class="btn-s" data-do="focusmove">View old location on map</button></div>`:''}</div>`;
    else{
      h+=`<p>Click the map to walk (4.5 km/h) or take a bus. Get within 250 m of the Hider on foot to win.</p>`;
      if(lastMove)h+=`<p class="mut">Old hiding location (Move): <b>${esc(lastMove.name)}</b> (<span class="mono">${lastMove.ll[0].toFixed(4)}, ${lastMove.ll[1].toFixed(4)}</span>) <button data-do="focusmove" style="padding:2px 6px;font-size:11px">View on map</button></p>`;
    }
    if(q)h+='<div class="alert">Question sent to the cloud — waiting for the Hider to answer. You can keep travelling meanwhile!</div>';
  }
  const seekerBlackout=!hider&&curses().some(c=>c.blackout);
  if(mine&&!G.over&&!p.trip&&!seekerBlackout&&(ROLE==='S'||!q)){
    const st=activeStationOf(p.pos), sd=km(p.pos,st.ll);
    const hub=!isCH()&&!isJP()&&!isNYC()&&typeof transitHub==='function'?transitHub(p.pos):null, hd=hub?km(p.pos,hub.ll):Infinity;
    if(hd<sd&&hd>.3&&hd<=20)h+=`<p><button data-do="walkhub">Route to ${esc(hub.n)} (transit hub)</button></p>`;
    else if(sd>.3&&sd<=25)h+=`<p><button data-do="walk">Route to ${esc(st.n)} station</button></p>`;
  }
  if(!G.paused&&!G.pausing&&!seekerBlackout&&(peek||(!G.over&&!p.trip&&(G.phase==='carry'?hider:(hiding()||!hider)))))h+=departures(p,mine);
  else if(seekerBlackout)h+='<p class="alert"><b>Blackout:</b> Departure boards and route planners are hidden until the 20-minute blackout expires.</p>';
  if(!hider&&G.phase==='seek'&&!G.over)h+=deck();
  const srcFoot=isNYC()
    ?'Transit data: <a href="https://api.mta.info/" target="_blank">MTA Subway/LIRR/MNR/SIR</a> · <a href="https://bustime.mta.info/" target="_blank">MTA Bus Time</a> · <a href="https://www.ferry.nyc/" target="_blank">NYC Ferry / SI Ferry</a> · <a href="https://transitous.org/sources/" target="_blank">Transitous</a>.'
    :isJP()
    ?'Transit data: <a href="https://transitous.org/sources/" target="_blank">Transitous/MOTIS</a> · <a href="https://developer.odpt.org/" target="_blank">ODPT</a> · <a href="https://openferry.com/destinations/japan" target="_blank">OpenFerry</a> · Published JP Rail.'
    :'Train data: <a href="https://transitous.org/sources/" target="_blank">Transitous and its sources</a>.';
  h+=`<p class="mut">${srcFoot}</p>${hider?'<button data-do="reset">New game</button>':'<button data-do="leave">Leave room</button>'}`;
  const logHtml=mergedLog().map(l=>`<li>${esc(logText(l))}</li>`).join('');
  applyPanel(h,logHtml);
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
  if(G.paused){clock();return}
  const now=nowMs(), realNow=utcNow();let changed=false;
  if(ROLE==='H'){
    let effNow=now, pauseNow=false;
    if(G.pausing){
      const transit=Object.values(G.p).map(p=>p.trip).filter(tr=>tr&&!tr.walk);
      if(!transit.length)return finishPause(now);
      const target=Math.max(G.pausing,...transit.map(tr=>tr.path.at(-1).t));
      if(now>=target){effNow=target;pauseNow=true}
    }
    if(G.pausing){
      for(const k of ['H','S']){
        const p=G.p[k], tr=p?.trip;if(!tr)continue;
        const last=tr.path.at(-1);
        if(effNow>=last.t){
          if(k==='H')finishHiderTrip(p,tr);
          else{p.from=tr.path.at(-2)?.ll;p.pos=last.ll;p.arrived=last.t;p.trip=null}
          changed=true;
        }else if(k==='H'&&tr.id&&!pauseNow&&now-tr.checked>60000)refresh(tr,'H');
      }
      if(pauseNow)return finishPause(effNow);
    }
    if(!G.pausing){
      if(replayHiderTo(now))changed=true;
      if(G.phase==='hide'&&now>=G.hideStart+hideDurMs()&&!G.p.H.trip&&canHideHere(G.p.H.pos,G.p.H)){if(changed)save();return beginSeek()}
      if(G.moveUntil&&now>=G.moveUntil&&!G.p.H.trip&&canHideHere(G.p.H.pos,G.p.H)){
        const settleAt=Math.max(G.moveUntil,G.p.H.arrived||0);
        G.p.H.res=[];settleHideStation(G.p.H.pos);G.seekStart+=settleAt-G.moveAt;G.moveUntil=0;G.movedAt=settleAt;pushLogH('Hider has settled. The seeker may move again.',false,settleAt);changed=true;
      }
      if(G.p.S?.trip?.kind==='rail'&&G.traps?.length){
        if(checkHiderTrapsOnPath(G.p.S.trip.path,G.p.S.trip.dep||0,G.p.S.trip.anchors,now))changed=true;
      }
      if(G.phase==='seek'&&!G.moveUntil){
        G.hide.ll=where(G.p.H);
        const sk=G.p.S, afoot=!sk.trip||sk.trip.walk||now>=sk.trip.path.at(-1).t, sp=where(sk);
        if(!G.locked&&afoot&&km(sp,G.zone.ll)<=G.zoneR){lockHider('The seeker is in the zone: endgame. The hider can no longer move.');changed=true}
        if(G.locked&&afoot&&km(sp,G.hide.ll)<=FOUND_KM){G.over=now;G.bonus=bonusMinutes(now-G.seekStart);save();syncLobby();render();return summary()}
      }
    }else if(G.phase==='seek'&&!G.moveUntil){
      G.hide.ll=where(G.p.H);
    }
    if(G.jam&&now>=G.jam){G.jam=0;changed=true}
    const spH=where(G.p.S);
    for(let i=G.curses.length-1;i>=0;i--){
      const c=G.curses[i];
      if(c.until&&now>=c.until){G.curses.splice(i,1);pushLogH(`Curse of the ${c.name} has expired.`,false,c.until);changed=true;continue}
      if(c.retryAt&&now>=c.retryAt){c.retryAt=0;changed=true}
      if(c.hang?.retryAt&&now>=c.hang.retryAt){
        if((c.hang.losses||0)>=3){G.curses.splice(i,1);pushLogH('Hidden Hangman cleared after 3 losses and 10 min wait.',false,c.hang.retryAt);changed=true;continue}
        c.hang.retryAt=0;changed=true;
      }
      if(c.tourist&&touristHit(c,spH)){G.curses.splice(i,1);pushLogH('Seeker found the Unguided Tourist location and cleared the curse!',false,now);changed=true;continue}
      if(c.mta&&c.target){
        const inMta=km(spH,c.target)<=.05;
        if(inMta&&!c.mtaArrived){c.mtaArrived=now;changed=true}
        else if(!inMta&&c.mtaArrived){c.mtaStayed=(c.mtaStayed||0)+Math.max(0,now-c.mtaArrived);c.mtaArrived=0;changed=true}
        const mtaNeedMs=(c.mtaMins||10)*60000;
        if(mtaStayedMs(c,spH)>=mtaNeedMs){G.curses.splice(i,1);pushLogH(`Seeker finished ${c.mtaMins||10} min at the Mediocre Travel Agent spot — curse cleared!`,false,now);changed=true;continue}
        if(inMta&&realNow-rendered>5000)changed=true;
      }
      if(c.frozenDot){
        if(c.frozenUntil&&now>=c.frozenUntil){G.curses.splice(i,1);pushLogH('Curse of the Frozen Dot 30-min freeze has ended.',false,c.frozenUntil);changed=true;continue}
        if(!c.frozenUntil&&c.checkAt&&now>=c.checkAt){
          if(c.target&&km(spH,c.target)<=0.076){
            c.frozenUntil=c.checkAt+30*60000;
            pushLogH(`Curse of the Frozen Dot triggered! Seeker was within 250 ft of the pin — frozen until ${uk(c.frozenUntil)}.`,false,c.checkAt);
          }else{
            G.curses.splice(i,1);
            pushLogH('Curse of the Frozen Dot expired — Seeker stayed clear of the pin!',false,c.checkAt);
          }
          changed=true;continue;
        }
        if(!c.frozenUntil&&c.checkAt&&realNow-rendered>1000)changed=true;
      }
      if(c.longshot){
        if(c.frozenUntil&&now>=c.frozenUntil){G.curses.splice(i,1);pushLogH('Curse of the Long Shot 45-min freeze has ended.',false,c.frozenUntil);changed=true;continue}
        if(!c.frozenUntil&&c.deadline&&now>=c.deadline){
          c.frozenUntil=c.deadline+45*60000;
          pushLogH(`Curse of the Long Shot: 5 min expired without a guess — Seeker frozen until ${uk(c.frozenUntil)}.`,false,c.deadline);
          changed=true;
        }
      }
      if(c.rewind&&G.last){const nr=km(spH,G.last)<=.3;if(nr!==!!c.near){c.near=nr;changed=true}}
    }
    if(G.phase==='carry'){const hpCarry=where(G.p.H);G.p.S.pos=hpCarry;dots.H.setLatLng(hpCarry);dots.S.setLatLng(hpCarry)}
    else{dots.H.setLatLng(where(G.p.H));dots.S.setLatLng(where(G.p.S))}
    showLive();
    if(changed){save();render()}else clock();
  }else{
    // Seeker is 100% self-sufficient even when Hider is offline!
    if(!SDOC||seekerBlocked())return clock();
    let sDirty=false;
    const tr=SDOC.trip;
    if(SDOC.agreedPausing){
      const endT=tr&&!tr.walk?tr.path.at(-1).t:SDOC.agreedPausing;
      if(now>=endT){
        if(tr&&!tr.walk){
          SDOC.from=tr.path.at(-2)?.ll;SDOC.pos=tr.path.at(-1).ll;SDOC.arrived=endT;
          if(tr.kind==='rail'){checkSeekerTrapsOnTrip(SDOC,tr,endT);(SDOC.completedRails||=[]).push({key:tr.id+'_'+endT,dep:tr.dep||0,anchors:tr.anchors||[],path:compactPath(tr.path,tr.anchors),label:tr.label})}
          (SDOC.logS||=[]).unshift(logEntry(`Seeker arrived at ${tr.label}.`,false,endT));
          SDOC.trip=null;
        }
        SDOC.agreedPausing=0;SDOC.agreedPauseAt=endT;
        seekerMutate(null,`Game paused at ${uk(endT)}.`,{force:true});
        return;
      }
    }
    if(G.pausing||SDOC.agreedPausing){
      if(tr){
        const last=tr.path.at(-1);
        if(now>=last.t){finishSeekerTrip(SDOC,tr);sDirty=true}
        else if(tr.id&&now-tr.checked>60000)refresh(tr,'S');
      }
    }else if(replaySeekerTo(SDOC,now)){
      sDirty=true;
    }
    if(SDOC.trip?.kind==='rail'&&checkSeekerTrapsOnTrip(SDOC,SDOC.trip,now))sDirty=true;
    if(SDOC.jam&&now>=SDOC.jam){
      const jt=SDOC.jam;SDOC.jam=0;(SDOC.logS||=[]).unshift(logEntry('Jammed Door 15-min wait is over.',false,jt));sDirty=true;
    }
    // Auto-update & clear async Seeker curses (Unguided Tourist, MTA, Hangman, Long Shot, Rewind, cooldowns)
    const sp=where(SDOC);
    for(const c of curses()){
      const cid=c.cid||c.name;
      if(!SDOC.curseOps)SDOC.curseOps={};
      if(c.retryAt&&now>=c.retryAt){
        SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),retryAt:0,updatedAt:now};sDirty=true;
      }
      if(c.ransom?.retryAt&&now>=c.ransom.retryAt){
        SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),ransom:{...c.ransom,retryAt:0},updatedAt:now};sDirty=true;
      }
      if(c.hang?.retryAt&&now>=c.hang.retryAt){
        if((c.hang.losses||0)>=3){
          SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),cleared:true,updatedAt:now};
          (SDOC.logS||=[]).unshift(logEntry('Hidden Hangman cleared after 3 losses and 10 min wait.',false,c.hang.retryAt));
        }else{
          SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),hang:{...c.hang,retryAt:0},updatedAt:now};
        }
        sDirty=true;continue;
      }
      if(c.tourist&&touristHit(c,sp)){
        SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),cleared:true,updatedAt:now};
        (SDOC.logS||=[]).unshift(logEntry('Seeker found the Unguided Tourist location and cleared the curse!',false,now));
        sDirty=true;continue;
      }
      if(c.mta&&c.target){
        const inMta=km(sp,c.target)<=.05;
        const curOp=SDOC.curseOps[cid]||{};
        const baseStayed=Math.max(c.mtaStayed||0,curOp.mtaStayed||0);
        const arrAt=curOp.mtaArrived!==undefined?curOp.mtaArrived:(c.mtaArrived||0);
        if(inMta&&!arrAt){
          SDOC.curseOps[cid]={...curOp,mtaStayed:baseStayed,mtaArrived:now,updatedAt:now};sDirty=true;
        }else if(!inMta&&arrAt){
          SDOC.curseOps[cid]={...curOp,mtaStayed:baseStayed+Math.max(0,now-arrAt),mtaArrived:0,updatedAt:now};sDirty=true;
        }else if(inMta&&baseStayed+(now-arrAt)>=(c.mtaMins||10)*60000){
          const mtaNeedMs=(c.mtaMins||10)*60000;
          SDOC.curseOps[cid]={...curOp,mtaStayed:mtaNeedMs,mtaArrived:0,cleared:true,updatedAt:now};
          (SDOC.logS||=[]).unshift(logEntry(`Seeker finished ${c.mtaMins||10} min at the Mediocre Travel Agent spot — curse cleared!`,false,now));
          sDirty=true;continue;
        }else if(inMta&&realNow-rendered>5000)changed=true;
      }
      if(c.frozenDot){
        if(c.frozenUntil&&now>=c.frozenUntil){
          SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),cleared:true,updatedAt:now};
          (SDOC.logS||=[]).unshift(logEntry('Curse of the Frozen Dot 30-min freeze has ended.',false,c.frozenUntil));
          sDirty=true;continue;
        }
        if(!c.frozenUntil&&c.checkAt&&now>=c.checkAt){
          if(c.target&&km(sp,c.target)<=0.076){
            const fEnd=c.checkAt+30*60000;
            SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),frozenUntil:fEnd,updatedAt:now};
            (SDOC.logS||=[]).unshift(logEntry(`Curse of the Frozen Dot triggered! Frozen in place until ${uk(fEnd)}.`,false,c.checkAt));
          }else{
            SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),cleared:true,updatedAt:now};
            (SDOC.logS||=[]).unshift(logEntry('Curse of the Frozen Dot expired — you stayed > 250 ft from the pin!',false,c.checkAt));
          }
          sDirty=true;continue;
        }
        if(!c.frozenUntil&&c.checkAt&&realNow-rendered>1000)changed=true;
      }
      if(c.longshot){
        if(c.frozenUntil&&now>=c.frozenUntil){
          SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),cleared:true,updatedAt:now};
          (SDOC.logS||=[]).unshift(logEntry('Curse of the Long Shot 45-min freeze has ended.',false,c.frozenUntil));
          sDirty=true;continue;
        }
        if(!c.frozenUntil&&c.deadline&&now>=c.deadline){
          const freezeEnd=c.deadline+45*60000;
          SDOC.curseOps[cid]={...(SDOC.curseOps[cid]||{}),frozenUntil:freezeEnd,updatedAt:now};
          (SDOC.logS||=[]).unshift(logEntry(`Curse of the Long Shot: 5 min expired — Seeker frozen until ${uk(freezeEnd)}.`,false,c.deadline));
          sDirty=true;continue;
        }
        if(!c.frozenUntil&&c.deadline&&realNow-rendered>1000)changed=true;
      }
      if(c.rewind&&G.last){const nr=km(sp,G.last)<=.3;if(nr!==!!c.near){c.near=nr;changed=true}}
    }
    if(sDirty){
      seekerMutate(null,null,{noRender:true});
      changed=true;
    }
    const sNowPos=where(G.p.S);dots.S.setLatLng(sNowPos);if(G.phase==='carry')dots.H.setLatLng(sNowPos);
    if(!SDOC.trip&&!G.pausing&&!SDOC.agreedPausing&&SDOC.res?.length&&canAct('S')&&!blocked('board')&&curses().some(c=>c.name==='Jammed Door')&&!diceBusy){
      const r=SDOC.res.find(x=>now<x.dep&&nearResStation(SDOC.pos,x)&&jamPromptedRid!==x.rid&&(now+(km(SDOC.pos,x.fromLL)>.05?km(SDOC.pos,x.fromLL)/WALK*3600000:0)<=x.dep));
      if(r){jamPromptedRid=r.rid;rollAndBoardRes(r.rid)}
    }
    showLive();
    if(!G.pausing&&!SDOC.agreedPausing&&G.therm&&km(G.therm.start,where(G.p.S))>=lookupRule(G.therm.id).m){
      if(G.therm.auto&&!G.pending&&!blocked('ask'))return thermSend();
      if(!G.therm.ready){G.therm.ready=true;changed=true}
    }
    if(changed)render();else clock();
  }
}

// Protect taps/clicks on mobile & desktop from background DOM rebuilds
$('panel').addEventListener('pointerdown',()=>{
  panelTouching=true;
  clearTimeout(touchTimer);
  touchTimer=setTimeout(()=>{panelTouching=false;if(pendingRender)render()},450);
},{passive:true});
const endTouch=()=>{
  if(!panelTouching)return;
  panelTouching=false;
  clearTimeout(touchTimer);
  if(pendingRender)setTimeout(()=>{if(pendingRender&&!panelTouching)render()},60);
};
window.addEventListener('pointerup',endTouch,{passive:true});
window.addEventListener('pointercancel',endTouch,{passive:true});

$('panel').onclick=e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const{do:act,v}=b.dataset;
  if(act==='unlockpin')return ROLE==='H'?unlockHiderWithPin($('unlockPinInput')?.value):unlockSeekerWithPin($('unlockPinInput')?.value);
  if(act==='claimseeker'){
    const mk=cleanMasterKey($('claimMasterInput')?.value);
    if(mk&&mk.length>=4)saveMasterKey(mk);
    return claimSeekerWithPin($('claimPinInput')?.value);
  }
  if(act==='importvault'){const inp=$('vaultFileInput');if(inp){inp.value='';inp.click()}return}
  if(act==='forceresetroom'&&ROLE==='H')return forceResetLockedRoom();
  if(act==='openchat'){if(typeof teamChat!=='undefined'&&teamChat)teamChat.toggle(true);return}
  if(act==='invmate'){if(typeof copyTeammateInviteUrl==='function')copyTeammateInviteUrl(b);return}
  if(act==='copypin'){const p=activeRolePin()||'';return navigator.clipboard?.writeText(p).then(()=>{b.textContent='Copied!';setTimeout(()=>b.textContent='Copy PIN',1500)}).catch(()=>window.prompt(`${ROLE==='H'?'Hider':'Seeker'} PIN:`,p))}
  if(act==='dismisspin'){pinBanner='';return render(true)}
  if(act==='retrycloud'){wakeCloud(false);return render(true)}
  if(act==='skipcloud'){markCloudChecked();return render(true)}
  if(act==='start')return start();
  if(act==='reset')return window.confirm('End this game and start again?')&&reset();
  if(act==='leave')return window.confirm('Leave this room and return to the lobby?')&&(location.href='index.html');
  if(act==='joinroom'){
    const code=cleanRoom($('joinRoomInput')?.value);
    if(code)location.href='seeker.html?room='+encodeURIComponent(code);
    return;
  }
  if(act==='switchroles'&&G?.over)return switchRoles();
  if(act==='showsum'&&G?.over)return summary();
  if(!G||G.over||(ROLE==='S'&&seekerBlocked()))return;
  if(act==='release'&&ROLE==='H')return releaseSeeker();
  if(act==='pausereq'||act==='pauseagree')return sendPauseIntent('req');
  if(act==='pausecancel')return sendPauseIntent('cancel');
  if(act==='pausedecline')return sendPauseIntent('decline');
  if(act==='speedopen')return openSpeedDialog();
  if(act==='speedagree')return sendSpeedIntent('req',+v);
  if(act==='speedcancel')return sendSpeedIntent('cancel');
  if(act==='speeddecline')return sendSpeedIntent('decline');
  if(act==='focusmove'){
    const m=(G.moveReveals||[]).at(-1);
    if(m?.ll)map.setView(m.ll,Math.max(map.getZoom(),12));
    return;
  }
  if(G.paused)return;
  if(G.pausing&&!(ROLE==='H'&&(act==='answer'||act==='cannot'||act==='retry')))return;
  if(act==='seek'&&ROLE==='H'&&canHideHere(G.p.H.pos,G.p.H))beginSeek(true);
  if(act==='tab'){tab=v;jpShkOnly=false;sel=null;highlight();render(true)}
  if(act==='shkfilter'){jpShkOnly=v==='1';sel=null;highlight();render(true)}
  if(act==='mine'){peek=sel=boardAt=null;highlight();render(true)}
  if(act==='btime'){
    const here=peek||activeStationOf(G.p[ROLE].pos);
    if(v==='now')boardAt=null;
    else if(v==='eta')boardAt=etaForStation(G.p[ROLE],here);
    else{const curT=nowMs(), base=boardAt&&boardAt>curT?boardAt:curT;const next=base+(+v)*60000;boardAt=next>curT+60000?next:null}
    sel=null;highlight();render(true);
  }
  if(act==='plan'){
    const tr=G.p[ROLE]?.trip, end=tr?.path?.at(-1);
    if(end){
      const nearSt=activeStationOf(end.ll), isUkSt=km(end.ll,nearSt.ll)<=1.5;
      const isTube=tr.kind==='tube', isFerry=tr.kind==='ferry';
      peek=(!isTube&&!isFerry&&isUkSt)?nearSt:{ll:end.ll,n:tr.label,kind:tr.kind};
      boardAt=end.t;tab=isTube?'tube':(isFerry&&!isUkSt?'ferry':'rail');sel=null;highlight();render(true);
    }
  }
  if(act==='planres'){
    const r=(G.p[ROLE]?.res||[]).find(x=>x.rid===v);
    if(r){
      const end=r.anchors.at(-1), nearSt=activeStationOf(end.ll), isUkSt=km(end.ll,nearSt.ll)<=1.5;
      const isTube=r.kind==='tube', isFerry=r.kind==='ferry';
      peek=(!isTube&&!isFerry&&isUkSt)?nearSt:{ll:end.ll,n:r.label,kind:r.kind};
      boardAt=r.arr;tab=isTube?'tube':(isFerry&&!isUkSt?'ferry':'rail');sel=null;highlight();render(true);
    }
  }
  if(act==='unres')cancelRes(v);
  if(act==='boardres')rollAndBoardRes(v);
  if(act==='pick'){highlight();pick(+v)}
  if(act==='back'){sel=null;render(true)}
  if(act==='ride'){highlight();ride(+v)}
  if(act==='ferrygo'){const it=lastFerryBoard[+v];if(it)boardScheduledFerry(it,b.dataset.res==='1')}
  if(act==='reserve'){highlight();reserve(+v)}
  if(act==='walk')offer(activeStationOf(G.p[ROLE].pos).ll);
  if(act==='walkhub'&&typeof transitHub==='function'){const h=transitHub(G.p[ROLE].pos);offer(h.ll,h)}
  if(act==='cancel')cancelRide();
  if(act==='off')getOff(+v);
  if(act==='lock'&&ROLE==='H'){lockHider('The hider has chosen a hiding spot.',true);render(true)}
  if(act==='ask')ask(v);
  if(act==='qtab'){qtab=v;showPreview();render(true)}
  if(act==='keep')keep(+v);
  if(act==='hang')guessHang(v);
  if(act==='tumble')rollTumble(+v);
  if(act==='fog')fogJunctionRoll();
  if(act==='verifybridge')verifyBridge(+v);
  if(act==='verifygrass')verifyGrass(+v);
  if(act==='longshot')submitLongShot(+v,$('lsInput')?.value);
  if(act==='confirmtourist'&&ROLE==='H')hiderConfirmTourist(+v);
  if(act==='canceltourist'&&ROLE==='H')cancelTouristCast();
  if(act==='confirmmta'&&ROLE==='H')confirmMtaCast();
  if(act==='cancelmta'&&ROLE==='H')cancelMtaCast();
  if(act==='confirmfrozendot'&&ROLE==='H'&&typeof confirmFrozenDotCast==='function')confirmFrozenDotCast();
  if(act==='cancelfrozendot'&&ROLE==='H'&&typeof cancelFrozenDotCast==='function')cancelFrozenDotCast();
  if(act==='verifycensus'&&ROLE==='S'&&typeof verifyCensusTaker==='function')verifyCensusTaker(+v);
  if(act==='droplemon'&&ROLE==='S'&&typeof dropLemonOrWater==='function')dropLemonOrWater(+v);
  if(act==='empick'&&ROLE==='H')pickEmptyMindCard(+v);
  if(act==='autotrace'&&ROLE==='H')openTraceBuilder(v);
  if(act==='traceundo'&&ROLE==='H')undoTraceStep();
  if(act==='tracereset'&&ROLE==='H')resetTraceSteps();
  if(act==='tracetrim'&&ROLE==='H')trimBuiltTraceTo1Km();
  if(act==='tracesend'&&ROLE==='H')sendBuiltTrace();
  if(act==='traceclear'&&ROLE==='H'){traceBuild=null;render(true)}
  if(act==='recheckshade'&&ROLE==='H'&&typeof recheckAllShadeErrors==='function')recheckAllShadeErrors();
  if(act==='muteerrshade'&&ROLE==='H'&&typeof muteFaultyShades==='function')muteFaultyShades();
  if(act==='retry'&&ROLE==='H'){G.pending.error='';render(true)}
  if(act==='cannot'&&ROLE==='H')answer('Cannot be answered');
  if(act==='thermsend')thermSend();
  if(act==='thermstop'){
    live.clearLayers();
    if(ROLE==='S')seekerMutate(s=>{s.therm=null});
    else{G.therm=null;save();render(true)}
  }
  if(act==='answer'&&ROLE==='H')answer();
  if(act==='sendrhyme'&&ROLE==='H'){
    const raw=($('rhymeInput')?.value||'').trim();
    const words=raw.split(/[\s,;]+/).filter(Boolean);
    if(words.length<5){window.alert('Please enter 5 words (one rhyming with your hiding town/station).');return}
    answer('5 rhyme words: '+words.slice(0,5).join(', '));
  }
  if(act==='play'&&ROLE==='H')play(+v);
  if(act==='shopbuy'&&ROLE==='H'&&typeof buyShopItem==='function')buyShopItem(v);
  if(act==='cursedice'&&ROLE==='H'&&typeof rollSwissCurseDice==='function')rollSwissCurseDice(+v);
  if(act==='togglechref'&&ROLE==='H'){swissCurseRefOpen=!swissCurseRefOpen;render(true)}
  if(act==='swissclock'&&ROLE==='S'&&typeof openSwissClock==='function')openSwissClock(+v);
  if(act==='williamtell'&&ROLE==='S'&&typeof openWilliamTell==='function')openWilliamTell(+v);
  if(act==='swisscheese'&&ROLE==='S'&&typeof openSwissCheese==='function')openSwissCheese(+v);
  if(act==='verifyosm'&&ROLE==='S'&&typeof verifySwissOsmCurse==='function')verifySwissOsmCurse(+v);
  if(act==='dropegg'&&ROLE==='S'&&typeof clearEggWithFreeze==='function')clearEggWithFreeze(+v);
  if(act==='ransomsub'&&ROLE==='S'&&typeof submitRansom==='function')submitRansom(+v,$('ransomInput')?.value);
};
$('panel').onmouseover=e=>{const fb=e.target.closest('[data-ferryidx]');if(fb){const it=lastFerryBoard[+fb.dataset.ferryidx];if(it)hoverOsmFerry(it);showPreview();showCurseTip();return}const of=e.target.closest('[data-osmferry]');if(of){hoverOsmFerry(lastOsmFerryList[+of.dataset.osmferry]);showPreview();showCurseTip();return}const b=e.target.closest('[data-do="pick"],[data-do="ride"],[data-do="reserve"]'), v=+b?.dataset.v;
  highlight(!b?null:b.dataset.do==='pick'?board?.list?.[v]:sel&&{tripId:sel.t.tripId,place:sel.t.place,nextStops:sel.stops.slice(0,v+1)});showPreview(e.target.closest('[data-q]')?.dataset.q);showCurseTip(e.target.closest('[data-curse]'))};
$('panel').onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='unlockPinInput'){if(ROLE==='H')unlockHiderWithPin(e.target.value);else unlockSeekerWithPin(e.target.value)}if(e.key==='Enter'&&e.target.id==='claimPinInput')claimSeekerWithPin(e.target.value);if(e.key==='Enter'&&e.target.id==='lsInput'){const idx=G?.curses?.findIndex(x=>x.longshot);if(idx>=0)submitLongShot(idx,e.target.value)}if(e.key==='Enter'&&e.target.id==='ransomInput'){const idx=G?.curses?.findIndex(x=>x.ransom);if(idx>=0)submitRansom(idx,e.target.value)}};
$('panel').onchange=e=>{
  if(e.target.id==='hostMode'){const v=e.target.value;hostModeSel=v==='NYC'?'NYC':v==='CH'?'CH':v==='JP'?'JP':'GB';if(typeof qs!=='undefined')qs.set('mode',hostModeSel);if(typeof syncMapMode==='function'){activeMapMode='';syncMapMode(true)}return render(true)}
  if(e.target.id==='useCarry'){const sb=$('startBtn');if(sb&&carryStartCfg)sb.textContent=e.target.checked?`Start Round ${carryStartCfg.round} (Carry & Release)`:`Start Round ${carryStartCfg.round} hiding immediately`;return}
  if(e.target.id==='hideHours'){const sb=$('startBtn');const ml=hostModeSel==='NYC'?'New York City':hostModeSel==='JP'?'Japan':hostModeSel==='CH'?'Switzerland':'Great Britain';const hv=e.target.value==='0.5'?'30 min':`${e.target.value} hr${e.target.value==='1'?'':'s'}`;if(sb&&!carryStartCfg)sb.textContent=`Start ${ml} hiding period (up to ${hv})`;return}
  if(e.target.id==='gild'&&e.target.value&&ROLE==='H'&&!G.paused&&!G.pausing){G.gilded=e.target.value;G.gildPick=false;save();render(true)}
  if(e.target.id==='ban'&&e.target.value&&ROLE==='H'&&!G.paused&&!G.pausing){G.banned.push(e.target.value);(G.banCats||=[]).push(lookupRule(e.target.value).cat);G.banPick--;if(G.banPick<=0)G.banCats=[];save();render(true)}
  if(e.target.id==='photo'&&e.target.files[0]&&ROLE==='H')sendPhoto(e.target.files[0]);
  if(e.target.id==='touristPhoto'&&e.target.files[0]&&ROLE==='H')finishTouristCast(e.target.files[0]);
  if(e.target.id==='vaultFileInput'&&e.target.files[0])importVaultFile(e.target.files[0]);
  if(e.target.id==='tauto'&&G.therm){
    if(ROLE==='S')seekerMutate(s=>{if(s.therm)s.therm.auto=e.target.checked},null,{noRender:true});
    else{G.therm.auto=e.target.checked;save()}
  }
};
$('panel').onmouseleave=()=>{highlight();showPreview();showCurseTip()};
$('panel').onfocusin=e=>showCurseTip(e.target.closest('[data-curse]'));
$('panel').onfocusout=()=>showCurseTip();
if($('speedBtn'))$('speedBtn').onclick=openSpeedDialog;
$('pauseBtn').onclick=()=>{
  if(!G||G.over)return;
  if(G.pauseReq===ROLE)sendPauseIntent('cancel');
  else sendPauseIntent('req');
};
$('diceBtn').onclick=openFreeDice;
$('col').onclick=()=>{document.body.classList.toggle('closed');setTimeout(()=>map.invalidateSize(),50)};

// Restore local cache immediately (cloud will reconcile any newer state from other devices!)
if(ROLE==='H'){
  try{
    const raw=localStorage.getItem(SAVE_KEY)||localStorage.getItem(LEGACY_SAVE_KEY);
    if(raw){
      G=JSON.parse(raw);
      if(G){
        if(!G.gid)G.gid=G.hideStart;
        if(!G.rev)G.rev=1;
        if(!G.handledReqs)G.handledReqs=[];
        if(!G.checkedTrapTrips)G.checkedTrapTrips=[];
        if(!G.sprungTrapIds)G.sprungTrapIds=[];
        if(!G.drawQueue)G.drawQueue=[];
        if(!G.patches)G.patches=[];
        if(!G.moveReveals)G.moveReveals=[];
        if(!G.seekerSnap&&G.p?.S?.pos)G.seekerSnap=buildSeekerSnap(G);
        if(!HIDER_PIN&&hasWebCrypto)ensureHiderPin(true);
        const migratedLocal=typeof migrateLegacyCurses==='function'&&migrateLegacyCurses(G);
        repairHidingZone();
        if(migratedLocal){try{localStorage.setItem(SAVE_KEY,JSON.stringify(G))}catch{}}
      }
    }
  }catch{}
}else{
  try{
    const rawPub=localStorage.getItem(SAVE_KEY+'_pub');
    const rawS=localStorage.getItem(SAVE_KEY);
    const rawPh=localStorage.getItem(SAVE_KEY+'_photos');
    if(rawPub)PUB=JSON.parse(rawPub);
    if(rawS){SDOC=JSON.parse(rawS);if(SDOC&&SDOC.gid)hadLocalSdoc=true}
    if(rawPh)PHOTOS=JSON.parse(rawPh);
    if(PUB&&!PUB.cleared)G=buildSeekerG();
    if(SDOC?.sAuth){
      pendingSeekerAuth=SDOC.sAuth;
      if(SEEKER_PIN&&hasWebCrypto)unlockSeekerWithPin(SEEKER_PIN,SDOC.sAuth,{silent:true,sdoc:SDOC});
      else if(MASTER_KEY&&SDOC.sAuth.rec&&!isManualLocked()&&hasWebCrypto)unlockSeekerWithPin(MASTER_KEY,SDOC.sAuth,{silent:true,sdoc:SDOC});
      else if(hasWebCrypto)seekerLocked=true;
    }else if(PUB?.seekerPubJwk&&hasWebCrypto){
      seekerLocked=true;
    }
  }catch{}
}
if(typeof initShadeCache==='function')initShadeCache();
try{mapLayers()}catch(e){console.error(e);warn.addTo(map)}
initNet();
if(G&&!G.over)tick();render(true);if(G?.over)summary();
let _lastTickAt=0;
setInterval(()=>{const fast=gameSpeed()>1&&!G?.paused&&!G?.over,t=Date.now();if(!fast&&t-_lastTickAt<950)return;_lastTickAt=t;tick()},250);
