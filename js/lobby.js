const _now=()=>typeof utcNow==='function'?utcNow():Date.now();
// Serverless public lobby discovery:
// - Online across devices: public MQTT over WSS (EMQX primary, HiveMQ fallback) using retained messages + Last Will.
// - Same PC (testing / offline fallback): instant BroadcastChannel.
const LOBBY_PREFIX='hsgb-uk-lobby/v8/rooms/';
const LOBBY_BC='hsgb-v8-lobby';
const LOBBY_BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
const LOBBY_STALE=75000;
const LOBBY_HEARTBEAT=20000;

function connectMqtt(opts,onConnect,onMessage,onStatus){
  if(typeof window.mqtt?.connect!=='function'){
    onStatus&&onStatus('Local lobby only','wait');
    return null;
  }
  let idx=0, client=null, dead=false, failTimer=null;
  const start=()=>{
    if(dead)return;
    const url=LOBBY_BROKERS[idx];
    const brokerName=idx===0?'HiveMQ':'EMQX';
    onStatus&&onStatus(`Connecting (${brokerName})…`,'wait');
    const cid='hsgb-'+Math.random().toString(36).slice(2,10);
    const c=window.mqtt.connect(url,{
      clientId:cid,
      clean:true,
      connectTimeout:6000,
      reconnectPeriod:4000,
      keepalive:30,
      ...(opts||{})
    });
    client=c;
    clearTimeout(failTimer);
    failTimer=setTimeout(()=>{
      if(!dead&&!c.connected&&idx+1<LOBBY_BROKERS.length){
        try{c.end(true)}catch{}
        idx++;start();
      }
    },6500);
    c.on('connect',()=>{
      clearTimeout(failTimer);
      onStatus&&onStatus('Online lobby live','ok');
      onConnect&&onConnect(c);
    });
    c.on('message',(topic,buf)=>onMessage&&onMessage(topic,buf?buf.toString():''));
    c.on('offline',()=>onStatus&&onStatus('Reconnecting…','wait'));
    c.on('error',()=>{
      if(!c.connected&&idx+1<LOBBY_BROKERS.length){
        clearTimeout(failTimer);
        try{c.end(true)}catch{}
        idx++;start();
      }
    });
  };
  start();
  return{
    get client(){return client},
    end(){
      dead=true;clearTimeout(failTimer);
      if(client)try{client.end(true)}catch{}
    }
  };
}

// Used by index.html to watch open public rooms live
function watchLobby(onRooms,onStatus){
  const rooms=new Map();
  let lbc=null, mqttWrap=null;
  const emit=()=>{
    const now=_now(), out=[];
    for(const[k,r]of rooms){
      if(!r||!r.open||now-(r.ts||0)>LOBBY_STALE){rooms.delete(k);continue}
      out.push(r);
    }
    out.sort((a,b)=>(b.createdAt||b.ts)-(a.createdAt||a.ts));
    onRooms(out);
  };
  const ingest=(data,via)=>{
    if(!data||!data.room)return;
    const code=String(data.room).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10);
    if(!code)return;
    if(!data.open){rooms.delete(code);emit();return}
    const prev=rooms.get(code);
    const merged={
      room:code,
      host:String(data.host||'Anonymous').slice(0,24),
      note:String(data.note||'').slice(0,60),
      mode:data.mode==='C4'?'C4':data.mode==='NYC'?'NYC':data.mode==='CH'?'CH':data.mode==='JP'?'JP':'GB',
      phase:data.phase||'waiting',
      hideEnd:Number(data.hideEnd)||0,
      createdAt:Number(data.createdAt)||prev?.createdAt||_now(),
      open:true,
      ts:Number(data.ts)||_now(),
      via:prev?.via==='local'||via==='local'?'local':'online'
    };
    rooms.set(code,merged);
    emit();
  };
  if(typeof BroadcastChannel==='function'){
    lbc=new BroadcastChannel(LOBBY_BC);
    lbc.onmessage=e=>{
      const d=e.data;
      if(!d)return;
      if(d.type==='announce'&&d.info)ingest(d.info,'local');
      else if(d.type==='remove'&&d.room){rooms.delete(d.room);emit()}
    };
    try{lbc.postMessage({type:'probe'})}catch{}
  }
  mqttWrap=connectMqtt(null,
    c=>{c.subscribe(LOBBY_PREFIX+'+');emit()},
    (topic,payload)=>{
      const code=topic.slice(LOBBY_PREFIX.length);
      if(!payload){rooms.delete(code);emit();return}
      try{ingest(JSON.parse(payload),'online')}catch{}
    },
    onStatus
  );
  const pruneTimer=setInterval(emit,5000);
  return{
    refresh(){
      if(lbc)try{lbc.postMessage({type:'probe'})}catch{}
      const c=mqttWrap?.client;
      if(c?.connected){try{c.unsubscribe(LOBBY_PREFIX+'+',()=>c.subscribe(LOBBY_PREFIX+'+'))}catch{}}
      emit();
    },
    destroy(){
      clearInterval(pruneTimer);
      if(lbc)try{lbc.close()}catch{}
      if(mqttWrap)mqttWrap.end();
    }
  };
}

// Used by hider.html to advertise or remove a public room
function hostLobby(room,getInfo){
  const topic=LOBBY_PREFIX+room;
  let lbc=null, mqttWrap=null, hb=null, advertised=false;
  const publish=(forceClear)=>{
    const info=forceClear?null:getInfo();
    const shouldList=!!(info&&info.open);
    if(shouldList){
      advertised=true;
      const payload=JSON.stringify({...info,room,ts:_now()});
      if(lbc)try{lbc.postMessage({type:'announce',info:{...info,room,ts:_now()}})}catch{}
      if(mqttWrap?.client?.connected){
        try{mqttWrap.client.publish(topic,payload,{retain:true,qos:0})}catch{}
      }
    }else if(advertised||forceClear){
      advertised=false;
      if(lbc)try{lbc.postMessage({type:'remove',room})}catch{}
      if(mqttWrap?.client?.connected){
        try{mqttWrap.client.publish(topic,JSON.stringify({room,open:false}),{retain:true,qos:0})}catch{}
      }
    }
  };
  if(typeof BroadcastChannel==='function'){
    lbc=new BroadcastChannel(LOBBY_BC);
    lbc.onmessage=e=>{
      if(e.data?.type==='probe'){
        const info=getInfo();
        if(info?.open)try{lbc.postMessage({type:'announce',info:{...info,room,ts:_now()}})}catch{}
      }
    };
  }
  const ensureMqtt=()=>{
    if(mqttWrap)return;
    mqttWrap=connectMqtt({
      will:{topic,payload:JSON.stringify({room,open:false}),qos:0,retain:true}
    },()=>publish(false),null,null);
  };
  const sync=()=>{
    const info=getInfo();
    if(info?.open)ensureMqtt();
    publish(false);
  };
  hb=setInterval(()=>{if(getInfo()?.open)publish(false)},LOBBY_HEARTBEAT);
  const cleanup=()=>publish(true);
  window.addEventListener('pagehide',cleanup);
  window.addEventListener('beforeunload',cleanup);
  sync();
  return{
    sync,
    clear:()=>publish(true),
    destroy(){
      clearInterval(hb);
      window.removeEventListener('pagehide',cleanup);
      window.removeEventListener('beforeunload',cleanup);
      publish(true);
      if(lbc)try{lbc.close()}catch{}
      if(mqttWrap)mqttWrap.end();
    }
  };
}
