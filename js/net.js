// Two-screen multiplayer sync:
// - Same PC (testing): instant BroadcastChannel between hider.html and seeker.html tabs.
// - Online (two users/devices): WebRTC P2P via PeerJS using the same room code.
// - Public Lobby: optional listing via js/lobby.js so strangers can join without a code.
const ROLE=(window.ROLE==='H'||window.ROLE==='S')?window.ROLE:'H';
const cleanRoom=s=>(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10);
const randRoom=()=>{const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:6},()=>ch[Math.random()*ch.length|0]).join('')};
const qs=new URLSearchParams(location.search);
let ROOM=cleanRoom(qs.get('room'));
if(ROLE==='H'&&!ROOM){
  ROOM=randRoom();
  try{history.replaceState(null,'','?room='+ROOM)}catch{}
}
const SAVE_KEY=ROOM?`${SAVE}_${ROLE}_${ROOM}`:SAVE;
const META_KEY=ROOM?`${SAVE}_meta_${ROOM}`:'';
const logText=x=>typeof x==='string'?x:x.t;

const ICE_CONFIG={iceServers:[
  {urls:'stun:stun.l.google.com:19302'},
  {urls:'stun:stun1.l.google.com:19302'},
  {urls:'stun:stun.cloudflare.com:3478'}
]};

let roomMeta={pub:false,host:'Hider',note:'',createdAt:Date.now()};
if(ROLE==='H'&&META_KEY){
  try{const saved=JSON.parse(localStorage.getItem(META_KEY));if(saved)roomMeta={...roomMeta,...saved}}catch{}
  if(qs.get('pub')==='1')roomMeta.pub=true;
  if(qs.get('host'))roomMeta.host=qs.get('host').trim().slice(0,24)||roomMeta.host;
  if(qs.has('note'))roomMeta.note=(qs.get('note')||'').trim().slice(0,60);
  try{localStorage.setItem(META_KEY,JSON.stringify(roomMeta))}catch{}
}

let bc=null, peer=null, peerConn=null, peerReady=false, localLinked=false, lastSent='';
let retryTimer=null, peerStartTimer=null, heartbeatTimer=null, relistTimer=null, lastLocalSeen=0;
let lobbyHost=null, roomFull=false;

function setConn(text,state){
  const el=$('conn');
  if(!el)return;
  el.textContent=text;
  el.className='conn'+(state?' conn-'+state:'');
}
const isLocalAlive=()=>localLinked&&(Date.now()-lastLocalSeen<25000);
const isSeekerConnected=()=>isLocalAlive()||!!peerConn?.open;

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
function scheduleRelist(){
  clearTimeout(relistTimer);
  if(roomMeta.pub&&!isSeekerConnected()&&!G?.over){
    relistTimer=setTimeout(()=>{if(!isSeekerConnected())syncLobby()},12000);
  }
}

function updateHostConn(){
  const localAlive=isLocalAlive();
  const onlineAlive=!!peerConn?.open;
  if(onlineAlive&&localAlive)setConn('Seeker connected (online + local)','ok');
  else if(onlineAlive)setConn('Seeker connected (online)','ok');
  else if(localAlive)setConn('Seeker connected (same PC)','ok');
  else if(peerReady)setConn(roomMeta.pub?'Listed in lobby — waiting…':'Waiting for Seeker (online + local)','wait');
  else setConn('Waiting for Seeker (same-PC ready)','wait');
  if(onlineAlive||localAlive){clearTimeout(relistTimer);syncLobby()}
}

// Strip all Hider secrets before sending state to the Seeker screen
function seekerView(g){
  if(!g)return null;
  const over=!!g.over;
  const pubCurses=(g.curses||[]).map(c=>{
    const out={...c};
    if(out.hang){
      const w=out.hang.word||'';
      out.hang={
        masked:[...w].map(ch=>out.hang.guessed.includes(ch)?ch:'_').join(' '),
        guessed:[...out.hang.guessed],
        wrong:out.hang.wrong,
        note:out.hang.note||''
      };
    }
    return out;
  });
  return{
    gid:g.gid||g.hideStart,
    phase:g.phase,
    hideStart:g.hideStart,
    paused:g.paused||0,
    pausing:g.pausing||0,
    pauseReq:g.pauseReq||null,
    pausedTotal:g.pausedTotal||0,
    seekStart:g.seekStart||0,
    moveAt:g.moveAt||0,
    moveUntil:g.moveUntil||0,
    p:over?{H:g.p.H,S:g.p.S}:{S:g.p.S},
    hide:over?{ll:g.hide?.ll,name:g.hide?.name}:null,
    locked:!!g.locked,
    pending:g.pending?{id:g.pending.id,from:g.pending.from,to:g.pending.to,r:g.pending.r,at:g.pending.at,ride:g.pending.ride}:null,
    hiderWaiting:!!g.draw,
    count:g.count||{},
    penalty:g.penalty||0,
    curses:pubCurses,
    banned:g.banned||[],
    vetoed:g.vetoed||[],
    traps:g.traps||[],
    trapMins:g.trapMins||0,
    curseMins:g.curseMins||0,
    jam:g.jam||0,
    therm:g.therm||null,
    photos:g.photos||[],
    clues:g.clues||[],
    log:(g.log||[]).filter(x=>typeof x==='string'||!x.p).map(logText),
    asked:g.asked||0,
    trains:g.trains||0,
    last:g.last||null,
    bonus:over?bonusMinutes(g.over-g.seekStart):0,
    over:g.over||0
  };
}

function sendToSeeker(msg){
  if(bc)try{bc.postMessage({...msg,_from:'H'})}catch{}
  if(peerConn?.open)try{peerConn.send(msg)}catch{}
}
function netPush(force){
  if(ROLE!=='H'||!ROOM)return;
  const snap=seekerView(G);
  const s=JSON.stringify(snap);
  if(!force&&s===lastSent)return;
  lastSent=s;
  sendToSeeker({type:'state',state:snap});
}
function netAct(act,payload){
  if(ROLE!=='S'||!ROOM)return false;
  const msg={type:'act',act,payload:payload||{}};
  let sent=false;
  if(localLinked&&bc){try{bc.postMessage({...msg,_from:'S'});sent=true}catch{}}
  if(peerConn?.open){try{peerConn.send(msg);sent=true}catch{}}
  if(!sent&&bc){try{bc.postMessage({...msg,_from:'S'});sent=true}catch{}}
  if(!sent)window.alert('Not connected to the Hider screen yet. Check the room code and wait for connection.');
  return sent;
}

function onPeerMessage(msg){
  if(!msg||typeof msg!=='object')return;
  if(ROLE==='H'){
    if(msg.type==='hello'||msg.type==='ping'){
      if(msg._via==='local'){localLinked=true;lastLocalSeen=Date.now()}
      updateHostConn();
      if(typeof tick==='function')tick();
      netPush(msg.type==='hello');
      return;
    }
    if(msg.type==='act'){
      if(msg._via==='local'){localLinked=true;lastLocalSeen=Date.now();updateHostConn()}
      if(typeof applySeekerAction==='function')applySeekerAction(msg.act,msg.payload);
      return;
    }
  }else{
    if(msg.type==='full'){
      roomFull=true;
      setConn('Room full','wait');
      if(peerConn)try{peerConn.close()}catch{}
      peerConn=null;
      if(typeof render==='function')render();
      return;
    }
    if(msg.type==='host-ready'){
      if(bc)try{bc.postMessage({type:'hello',_from:'S'})}catch{}
      return;
    }
    if(msg.type==='state'){
      roomFull=false;
      if(msg._via==='local'){
        localLinked=true;lastLocalSeen=Date.now();
        if(peerStartTimer){clearTimeout(peerStartTimer);peerStartTimer=null}
        setConn('Connected (same PC)','ok');
      }else{
        setConn('Connected (online)','ok');
      }
      if(typeof receiveSeekerState==='function')receiveSeekerState(msg.state);
    }
  }
}

function initPeerHost(attempt=0){
  if(typeof window.Peer!=='function'){updateHostConn();return}
  try{
    if(peer){try{peer.destroy()}catch{};peer=null}
    peer=new Peer('hsgb6-'+ROOM,{debug:0,config:ICE_CONFIG});
    peer.on('open',()=>{peerReady=true;updateHostConn();syncLobby()});
    peer.on('connection',conn=>{
      // Reject a second Seeker if one is already actively connected
      if((peerConn&&peerConn.open&&peerConn!==conn)||isLocalAlive()){
        conn.on('open',()=>{try{conn.send({type:'full'})}catch{};setTimeout(()=>{try{conn.close()}catch{}},300)});
        return;
      }
      peerConn=conn;
      conn.on('open',()=>{clearTimeout(relistTimer);updateHostConn();syncLobby();netPush(true)});
      conn.on('data',d=>onPeerMessage({...d,_via:'peer'}));
      conn.on('close',()=>{if(peerConn===conn)peerConn=null;updateHostConn();scheduleRelist()});
      conn.on('error',()=>{if(peerConn===conn)peerConn=null;updateHostConn();scheduleRelist()});
    });
    peer.on('error',e=>{
      peerReady=false;updateHostConn();
      if(e?.type==='unavailable-id'&&attempt<3)setTimeout(()=>initPeerHost(attempt+1),2200);
    });
    peer.on('disconnected',()=>{peerReady=false;updateHostConn();setTimeout(()=>{try{peer&&!peer.destroyed&&peer.reconnect()}catch{}},3000)});
  }catch{peerReady=false;updateHostConn()}
}

function initPeerSeeker(){
  if(localLinked||roomFull||typeof window.Peer!=='function')return;
  if(peer&&!peer.destroyed){connectPeerHost();return}
  try{
    peer=new Peer({debug:0,config:ICE_CONFIG});
    peer.on('open',connectPeerHost);
    peer.on('error',()=>{
      if(!localLinked&&!roomFull&&!peerConn?.open)setConn('Waiting for Hider…','wait');
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{if(!localLinked&&!roomFull&&!peerConn?.open)connectPeerHost()},3500);
    });
  }catch{if(!localLinked)setConn('Waiting for Hider…','wait')}
}
function connectPeerHost(){
  if(localLinked||roomFull||!peer||peer.destroyed||peerConn?.open)return;
  try{
    const conn=peer.connect('hsgb6-'+ROOM,{reliable:true});
    peerConn=conn;
    conn.on('open',()=>{setConn('Connected (online)','ok');conn.send({type:'hello'})});
    conn.on('data',d=>onPeerMessage({...d,_via:'peer'}));
    conn.on('close',()=>{
      if(peerConn===conn)peerConn=null;
      if(roomFull)return;
      if(!localLinked)setConn('Disconnected — reconnecting…','wait');
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{if(!localLinked&&!roomFull&&!peerConn?.open)connectPeerHost()},2500);
    });
    conn.on('error',()=>{
      if(peerConn===conn)peerConn=null;
      if(roomFull)return;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{if(!localLinked&&!roomFull&&!peerConn?.open)connectPeerHost()},3000);
    });
  }catch{}
}

function initNet(){
  if($('roomCode'))$('roomCode').textContent=ROOM||'—';
  if($('copyLink'))$('copyLink').onclick=()=>{
    const url=new URL('seeker.html?room='+encodeURIComponent(ROOM),location.href).href;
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
      updatePubBtn();updateHostConn();syncLobby();
    };
  }
  if(!ROOM){setConn('No room','wait');return}
  if(typeof BroadcastChannel==='function'){
    bc=new BroadcastChannel('hsgb-v6-'+ROOM);
    bc.onmessage=e=>{
      const d=e.data;
      if(!d||d._from===ROLE)return;
      onPeerMessage({...d,_via:'local'});
    };
  }
  if(ROLE==='H'){
    try{localStorage.setItem('hideseek6_last_room',ROOM)}catch{}
    setConn('Starting room…','wait');
    if(bc)try{bc.postMessage({type:'host-ready',_from:'H'})}catch{}
    if(typeof hostLobby==='function'){
      lobbyHost=hostLobby(ROOM,()=>({
        open:!!roomMeta.pub&&!isSeekerConnected()&&!G?.over&&!G?.paused&&!G?.pausing,
        host:roomMeta.host||'Hider',
        note:roomMeta.note||'',
        phase:G?(G.phase==='hide'?'hide':'seek'):'waiting',
        hideEnd:G&&G.phase==='hide'?G.hideStart+HIDE:0,
        createdAt:roomMeta.createdAt
      }));
    }
    initPeerHost();
    setInterval(updateHostConn,5000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&typeof tick==='function')tick()});
  }else{
    try{localStorage.setItem('hideseek6_last_seeker_room',ROOM)}catch{}
    setConn('Connecting to room…','wait');
    if(bc)try{bc.postMessage({type:'hello',_from:'S'})}catch{}
    // If no same-PC Hider tab answers within 450 ms, also connect online via PeerJS
    peerStartTimer=setTimeout(()=>initPeerSeeker(),450);
    // Periodic heartbeat keeps local/online Hider updated & wakes background tabs during same-PC testing
    heartbeatTimer=setInterval(()=>{
      if(!ROOM||roomFull)return;
      if(localLinked&&bc){try{bc.postMessage({type:'ping',_from:'S'})}catch{}}
      else if(peerConn?.open){try{peerConn.send({type:'ping'})}catch{}}
      else if(bc){try{bc.postMessage({type:'hello',_from:'S'})}catch{}}
    },4000);
  }
}
