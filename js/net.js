// Cloud-first asynchronous multiplayer sync (v14):
// - Connects to BOTH HiveMQ and EMQX MQTT-over-WSS brokers in parallel (eliminates split-brain failover and single-broker outages).
// - Optional permanent multi-week storage via any free Firebase Realtime Database URL (configure in Lobby or DEFAULT_CLOUD_DB below).
// - Full same-PC BroadcastChannel sync with instant probe/presence handshake + localStorage cache.
// - 4-document split so Hider & Seeker can play independently even when the other is offline, and switch devices freely:
//     * pub    : Hider writes, both read (public game state — zero Hider secrets)
//     * hider  : Hider writes, Hider ONLY reads (private spot, zone, hand, deck, secret Hangman words)
//     * seeker : Seeker writes, both read (Seeker pos, trips, bookings, questions, curse progress, pause intent)
//     * photos : Hider writes when photo answered, both read (kept separate so state syncs stay tiny)
//     * shade  : Either player writes per-clue cached shading specs, both read (instant load on any device)

const DEFAULT_CLOUD_DB=''; // Optional: paste your Firebase RTDB URL here, e.g. 'https://my-game-default-rtdb.europe-west1.firebasedatabase.app'
const DEFAULT_MASTER_KEY=''; // Optional: set a personal Master Recovery Key here (or in the Lobby UI) to auto-backup & unlock ANY room if you lose a PIN

const ROLE=(window.ROLE==='H'||window.ROLE==='S')?window.ROLE:'H';
const cleanRoom=s=>(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10);
const randRoom=()=>{const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:6},()=>ch[Math.random()*ch.length|0]).join('')};
function nextRoundRoom(room,gid){
  const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s=`${room||'R'}|${gid||0}|switch-v38`;
  let h1=2166136261, h2=0x9e3779b9;
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,16777619);h2=Math.imul(h2^(c+i),2246822519)}
  let out='', x1=h1>>>0, x2=h2>>>0;
  for(let i=0;i<6;i++){const v=(i%2?x2:x1);out+=ch[v%ch.length];if(i%2)x2=Math.floor(x2/ch.length)+(x1&31);else x1=Math.floor(x1/ch.length)+(x2&31)}
  return out===room?out.slice(0,5)+ch[(ch.indexOf(out[5])+1)%ch.length]:out;
}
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
const PIN_KEY=ROOM?`${SAVE}_pin_${ROLE}_${ROOM}`:'';
const LEGACY_PIN_KEY=ROOM?`${SAVE}_pin_${ROOM}`:'';

// =========================================================================
// Role PIN Security (v21):
// - Hider: AES-256-GCM encryption of private `hider` cloud doc using Hider PIN.
// - Seeker: ECDSA P-256 signed `seeker` cloud updates + AES-256-GCM encrypted signing key
//   in cloud so Seeker can switch devices freely while blocking Hider/strangers from taking control.
// =========================================================================
const hasWebCrypto=!!(typeof crypto!=='undefined'&&crypto.subtle&&typeof TextEncoder!=='undefined');
const cleanPin=s=>String(s||'').trim().slice(0,32);
const cleanMasterKey=s=>String(s||'').trim().slice(0,128);
const MASTER_KEY_STORE=`${SAVE}_master_key`;
const PIN_VAULT_STORE=`${SAVE}_pin_vault`;
const MANUAL_LOCK_KEY=ROOM?`hsgb_manual_lock_${ROLE}_${ROOM}`:'';
function genPin(){
  if(typeof crypto!=='undefined'&&crypto.getRandomValues){
    return String(100000+(crypto.getRandomValues(new Uint32Array(1))[0]%900000));
  }
  return String(100000+Math.floor(Math.random()*900000));
}
function genMasterKey(){
  const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r=randBytes(16);
  let out='';
  for(let i=0;i<16;i++){if(i&&i%4===0)out+='-';out+=ch[r[i]%ch.length]}
  return out;
}
let MASTER_KEY='';
try{MASTER_KEY=cleanMasterKey(localStorage.getItem(MASTER_KEY_STORE))||cleanMasterKey(DEFAULT_MASTER_KEY)}catch{MASTER_KEY=cleanMasterKey(DEFAULT_MASTER_KEY)}
function saveMasterKey(k){
  MASTER_KEY=cleanMasterKey(k);
  try{
    if(MASTER_KEY)localStorage.setItem(MASTER_KEY_STORE,MASTER_KEY);
    else localStorage.removeItem(MASTER_KEY_STORE);
  }catch{}
  hiderKeyCache.clear();
}
function isManualLocked(){
  try{return!!(MANUAL_LOCK_KEY&&sessionStorage.getItem(MANUAL_LOCK_KEY)==='1')}catch{return false}
}
function setManualLocked(flag){
  try{if(MANUAL_LOCK_KEY){if(flag)sessionStorage.setItem(MANUAL_LOCK_KEY,'1');else sessionStorage.removeItem(MANUAL_LOCK_KEY)}}catch{}
}
function readPinVault(){
  let v={};
  try{const raw=localStorage.getItem(PIN_VAULT_STORE);if(raw)v=JSON.parse(raw)||{}}catch{}
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const m=k&&k.match(new RegExp('^'+SAVE+'_pin_(H|S)_([A-Z0-9]{1,10})$'));
      if(!m)continue;
      const role=m[1], rm=m[2], p=cleanPin(localStorage.getItem(k));
      if(!p)continue;
      if(!v[rm])v[rm]={};
      if(!v[rm][role])v[rm][role]=p;
    }
  }catch{}
  return v;
}
function recordPinVault(room,role,pin){
  if(!room||!role||!pin)return;
  try{
    const v=readPinVault();
    if(!v[room])v[room]={};
    v[room][role]=cleanPin(pin);
    v[room].ts=utcNow();
    localStorage.setItem(PIN_VAULT_STORE,JSON.stringify(v));
  }catch{}
}
function removePinFromVault(room,role){
  if(!room||!role)return;
  try{
    const v=readPinVault();
    if(v[room]){
      delete v[room][role];
      if(!v[room].H&&!v[room].S)delete v[room];
      localStorage.setItem(PIN_VAULT_STORE,JSON.stringify(v));
    }
  }catch{}
}
function makeRecoveryCode(room,role,pin){
  const obj={v:1,r:room,role,p:pin};
  if(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)obj.db=CLOUD_DB;
  const bytes=new TextEncoder().encode(JSON.stringify(obj));
  return 'HSREC-'+b64Enc(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function parseRecoveryCode(raw){
  const s=String(raw||'').trim();
  if(!s.startsWith('HSREC-'))return null;
  try{
    let b=s.slice(6).replace(/-/g,'+').replace(/_/g,'/');
    while(b.length%4)b+='=';
    const obj=JSON.parse(new TextDecoder().decode(b64Dec(b)));
    if(!obj||!obj.r||!obj.p)return null;
    return{room:cleanRoom(obj.r),role:obj.role==='S'?'S':'H',pin:cleanPin(obj.p),db:cleanDbUrl(obj.db||'')};
  }catch{return null}
}
function buildBackupVaultJson(){
  return JSON.stringify({
    app:'hide-and-seek-backup',
    v:1,
    exportedAt:utcNow(),
    masterKey:MASTER_KEY||'',
    cloudDb:CLOUD_DB||'',
    rooms:readPinVault()
  },null,2);
}
function downloadBackupVault(){
  const blob=new Blob([buildBackupVaultJson()],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='hide-and-seek-pin-backup.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function importBackupVaultObject(obj){
  if(!obj||typeof obj!=='object')throw Error('invalid backup file');
  let count=0;
  if(obj.masterKey){saveMasterKey(obj.masterKey)}
  if(obj.cloudDb&&!CLOUD_DB){
    const u=cleanDbUrl(obj.cloudDb);
    if(u){CLOUD_DB=u;try{localStorage.setItem('hideseek_cloud_db',u)}catch{}}
  }
  const rooms=obj.rooms&&typeof obj.rooms==='object'?obj.rooms:{};
  const v=readPinVault();
  for(const[rmRaw,entry]of Object.entries(rooms)){
    const rm=cleanRoom(rmRaw);
    if(!rm||!entry||typeof entry!=='object')continue;
    if(!v[rm])v[rm]={};
    for(const r of ['H','S']){
      const p=cleanPin(entry[r]);
      if(p){
        v[rm][r]=p;v[rm].ts=entry.ts||utcNow();
        try{localStorage.setItem(`${SAVE}_pin_${r}_${rm}`,p)}catch{}
        count++;
      }
    }
  }
  try{localStorage.setItem(PIN_VAULT_STORE,JSON.stringify(v))}catch{}
  return{count,masterKey:MASTER_KEY,roomPin:ROOM?cleanPin(v[ROOM]?.[ROLE]):''};
}

let HIDER_PIN='', SEEKER_PIN='';
if(ROOM){
  // Accept private #pin=... hash (never sent to servers), save locally for this role, and strip from URL bar
  try{
    const hashParams=new URLSearchParams((location.hash||'').replace(/^#/,''));
    const rawHash=String(hashParams.get('pin')||'').trim();
    const recHash=parseRecoveryCode(rawHash);
    const hp=recHash&&recHash.room===ROOM?recHash.pin:cleanPin(rawHash);
    if(hp){
      if(ROLE==='H')HIDER_PIN=hp;
      else SEEKER_PIN=hp;
      setManualLocked(false);
      try{localStorage.setItem(PIN_KEY,hp)}catch{}
      recordPinVault(ROOM,ROLE,hp);
      try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    }
  }catch{}
  if(ROLE==='H'&&!HIDER_PIN){
    try{HIDER_PIN=cleanPin(localStorage.getItem(PIN_KEY)||localStorage.getItem(LEGACY_PIN_KEY))}catch{}
  }
  if(ROLE==='S'&&!SEEKER_PIN){
    try{SEEKER_PIN=cleanPin(localStorage.getItem(PIN_KEY))}catch{}
  }
}
let hiderLocked=false, pendingEncHider=null, seenActivePub=false, hiderPinErr='', pinBanner='';
let hiderEncSalt='', hiderPushSeq=0;
const hiderKeyCache=new Map();

// Seeker PIN + ECDSA P-256 state
let seekerLocked=false, seekerClaimed=!hasWebCrypto, seekerPinErr='', seekerAuth=null;
let seekerPrivKey=null, seekerPubJwk=null, pendingSeekerDoc=null, pendingSeekerAuth=null;
let seekerPushSeq=0, hadLocalSdoc=false, seekerVerifyKeyCache=new Map();
const seekerBlocked=()=>ROLE==='S'&&(seekerLocked||!seekerClaimed);
const activeRolePin=()=>ROLE==='H'?HIDER_PIN:SEEKER_PIN;

function b64Enc(bytes){
  let bin='';
  for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64Dec(str){
  const bin=atob(str), out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}
function randBytes(n){
  const b=new Uint8Array(n);
  if(typeof crypto!=='undefined'&&crypto.getRandomValues)crypto.getRandomValues(b);
  else for(let i=0;i<n;i++)b[i]=Math.random()*256|0;
  return b;
}
async function deriveHiderKey(pin,saltB64){
  const ck=`${ROOM}|${pin}|${saltB64}`;
  if(hiderKeyCache.has(ck))return hiderKeyCache.get(ck);
  const p=(async()=>{
    const enc=new TextEncoder();
    const baseKey=await crypto.subtle.importKey('raw',enc.encode(`${pin}|${ROOM}|hsgb-v20`),{name:'PBKDF2'},false,['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2',salt:b64Dec(saltB64),iterations:120000,hash:'SHA-256'},
      baseKey,
      {name:'AES-GCM',length:256},
      false,
      ['encrypt','decrypt']
    );
  })();
  hiderKeyCache.set(ck,p);
  return p.catch(e=>{hiderKeyCache.delete(ck);throw e});
}
async function deriveMasterAesKey(masterKey,saltB64){
  const ck=`M|${ROOM}|${masterKey}|${saltB64}`;
  if(hiderKeyCache.has(ck))return hiderKeyCache.get(ck);
  const p=(async()=>{
    const enc=new TextEncoder();
    const baseKey=await crypto.subtle.importKey('raw',enc.encode(`${masterKey}|${ROOM}|master-v46`),{name:'PBKDF2'},false,['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2',salt:b64Dec(saltB64),iterations:120000,hash:'SHA-256'},
      baseKey,
      {name:'AES-GCM',length:256},
      false,
      ['encrypt','decrypt']
    );
  })();
  hiderKeyCache.set(ck,p);
  return p.catch(e=>{hiderKeyCache.delete(ck);throw e});
}
async function wrapPinWithMaster(pin,masterKey){
  const mk=cleanMasterKey(masterKey);
  if(!hasWebCrypto||!mk||!pin)return null;
  const salt=b64Enc(randBytes(16)), iv=randBytes(12);
  const key=await deriveMasterAesKey(mk,salt);
  const plain=new TextEncoder().encode(JSON.stringify({pin:cleanPin(pin)}));
  const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);
  return{v:1,salt,iv:b64Enc(iv),ct:b64Enc(new Uint8Array(buf))};
}
async function unwrapPinWithMaster(rec,masterKey){
  const mk=cleanMasterKey(masterKey);
  if(!hasWebCrypto||!rec||!rec.salt||!rec.iv||!rec.ct||!mk)throw Error('no master recovery');
  const key=await deriveMasterAesKey(mk,rec.salt);
  const plainBuf=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64Dec(rec.iv)},key,b64Dec(rec.ct));
  const obj=JSON.parse(new TextDecoder().decode(plainBuf));
  if(!obj?.pin)throw Error('invalid recovery payload');
  return cleanPin(obj.pin);
}
async function encryptHiderDoc(doc,pin){
  if(!hiderEncSalt)hiderEncSalt=b64Enc(randBytes(16));
  const salt=hiderEncSalt, iv=randBytes(12);
  const key=await deriveHiderKey(pin,salt);
  const plain=new TextEncoder().encode(JSON.stringify(doc));
  const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);
  const rec=MASTER_KEY?await wrapPinWithMaster(pin,MASTER_KEY).catch(()=>null):null;
  const env={
    enc:1,v:13,
    gid:doc.gid||0,rev:doc.rev||1,updatedAt:doc.updatedAt||utcNow(),by:CLIENT_ID,
    salt,iv:b64Enc(iv),ct:b64Enc(new Uint8Array(buf))
  };
  if(rec)env.rec=rec;
  return env;
}
async function decryptHiderEnvelope(env,pin){
  if(!env||env.enc!==1||!env.salt||!env.iv||!env.ct||!pin)throw Error('missing PIN');
  const key=await deriveHiderKey(pin,env.salt);
  const plainBuf=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64Dec(env.iv)},key,b64Dec(env.ct));
  return JSON.parse(new TextDecoder().decode(plainBuf));
}
function saveHiderPin(pin){
  HIDER_PIN=cleanPin(pin);
  if(PIN_KEY&&HIDER_PIN){
    setManualLocked(false);
    try{localStorage.setItem(PIN_KEY,HIDER_PIN)}catch{}
    recordPinVault(ROOM,'H',HIDER_PIN);
  }
  updatePinBtn();
}
function ensureHiderPin(showNotice){
  if(ROLE!=='H'||!ROOM)return'';
  if(!HIDER_PIN){
    saveHiderPin(genPin());
    if(showNotice)pinBanner=`This room is now encrypted with Hider PIN <b>${esc(HIDER_PIN)}</b> (saved on this device; note it down to resume on another device).`;
  }
  return HIDER_PIN;
}
// Canonical JSON serializer that omits null/undefined/empty objects & arrays and sorts keys
// so ECDSA signatures verify identically over both MQTT and Firebase Realtime Database!
function canonicalJson(v){
  if(v===null||v===undefined)return undefined;
  if(typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v)){
    if(!v.length)return undefined;
    const parts=[];
    for(let i=0;i<v.length;i++){
      const c=canonicalJson(v[i]);
      parts.push(c===undefined?'null':c);
    }
    return '['+parts.join(',')+']';
  }
  const keys=Object.keys(v).sort(), parts=[];
  for(let i=0;i<keys.length;i++){
    const k=keys[i], c=canonicalJson(v[k]);
    if(c!==undefined)parts.push(JSON.stringify(k)+':'+c);
  }
  return parts.length?'{'+parts.join(',')+'}':undefined;
}
function minimalPubJwk(jwk){
  if(!jwk||!jwk.x||!jwk.y)return null;
  return{kty:'EC',crv:'P-256',x:jwk.x,y:jwk.y};
}
const samePubJwk=(a,b)=>!!(a&&b&&a.x&&a.x===b.x&&a.y===b.y);

async function deriveSeekerAesKey(pin,saltB64){
  const ck=`S|${ROOM}|${pin}|${saltB64}`;
  if(hiderKeyCache.has(ck))return hiderKeyCache.get(ck);
  const p=(async()=>{
    const enc=new TextEncoder();
    const baseKey=await crypto.subtle.importKey('raw',enc.encode(`${pin}|${ROOM}|seeker-v21`),{name:'PBKDF2'},false,['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2',salt:b64Dec(saltB64),iterations:120000,hash:'SHA-256'},
      baseKey,
      {name:'AES-GCM',length:256},
      false,
      ['encrypt','decrypt']
    );
  })();
  hiderKeyCache.set(ck,p);
  return p.catch(e=>{hiderKeyCache.delete(ck);throw e});
}
async function wrapSeekerPrivKey(privKey,pubJwk,pin){
  const salt=b64Enc(randBytes(16)), iv=randBytes(12);
  const aes=await deriveSeekerAesKey(pin,salt);
  const pkcs8=await crypto.subtle.exportKey('pkcs8',privKey);
  const encBuf=await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,pkcs8);
  const rec=MASTER_KEY?await wrapPinWithMaster(pin,MASTER_KEY).catch(()=>null):null;
  const out={v:1,createdAt:utcNow(),salt,iv:b64Enc(iv),encPriv:b64Enc(new Uint8Array(encBuf)),pubJwk:minimalPubJwk(pubJwk)};
  if(rec)out.rec=rec;
  return out;
}
async function rewrapSeekerAuthMaster(){
  if(ROLE!=='S'||!seekerClaimed||!seekerAuth||!SEEKER_PIN||!hasWebCrypto)return;
  const rec=MASTER_KEY?await wrapPinWithMaster(SEEKER_PIN,MASTER_KEY).catch(()=>null):null;
  const next={...seekerAuth};
  if(rec)next.rec=rec;else delete next.rec;
  seekerAuth=next;
  if(SDOC){
    SDOC.sAuth=seekerAuth;
    SDOC.rev=(SDOC.rev||0)+1;SDOC.updatedAt=utcNow();
    if(typeof persistSeekerCache==='function')persistSeekerCache();
    cloudPushSeeker(SDOC,true);
  }
}
async function unwrapSeekerPrivKey(sAuth,pin){
  if(!sAuth||!sAuth.salt||!sAuth.iv||!sAuth.encPriv||!sAuth.pubJwk||!pin)throw Error('missing Seeker auth');
  const aes=await deriveSeekerAesKey(pin,sAuth.salt);
  const pkcs8=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64Dec(sAuth.iv)},aes,b64Dec(sAuth.encPriv));
  return crypto.subtle.importKey('pkcs8',pkcs8,{name:'ECDSA',namedCurve:'P-256'},true,['sign']);
}
function seekerSignString(payload){
  const copy={...payload};
  delete copy.sig;
  return canonicalJson(copy)||'{}';
}
async function signSeekerPayload(payload,privKey){
  const msg=new TextEncoder().encode(seekerSignString(payload));
  const sigBuf=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},privKey,msg);
  return b64Enc(new Uint8Array(sigBuf));
}
async function getSeekerVerifyKey(pubJwk){
  const m=minimalPubJwk(pubJwk);
  if(!m)return null;
  const k=m.x+'.'+m.y;
  if(seekerVerifyKeyCache.has(k))return seekerVerifyKeyCache.get(k);
  const p=crypto.subtle.importKey('jwk',{...m,ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  seekerVerifyKeyCache.set(k,p);
  return p.catch(e=>{seekerVerifyKeyCache.delete(k);throw e});
}
async function verifySeekerSig(sdoc,pubJwk){
  if(!hasWebCrypto)return true;
  if(!sdoc||!sdoc.sig||!pubJwk)return false;
  try{
    const vk=await getSeekerVerifyKey(pubJwk);
    if(!vk)return false;
    const msg=new TextEncoder().encode(seekerSignString(sdoc));
    return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},vk,b64Dec(sdoc.sig),msg);
  }catch{return false}
}
function saveSeekerPin(pin){
  SEEKER_PIN=cleanPin(pin);
  if(PIN_KEY&&SEEKER_PIN){
    setManualLocked(false);
    try{localStorage.setItem(PIN_KEY,SEEKER_PIN)}catch{}
    recordPinVault(ROOM,'S',SEEKER_PIN);
  }
  updatePinBtn();
}
function resetSeekerAuthState(){
  seekerLocked=false;seekerClaimed=!hasWebCrypto;seekerPinErr='';
  seekerAuth=null;seekerPrivKey=null;seekerPubJwk=null;
  pendingSeekerDoc=null;pendingSeekerAuth=null;
  updatePinBtn();
}
async function claimSeekerWithPin(pinInput,opts={}){
  if(ROLE!=='S'||!ROOM)return;
  if(seekerLocked||PUB?.seekerPubJwk||pendingSeekerAuth){
    seekerLocked=true;seekerPinErr='This room already has a Seeker PIN. Enter it (or your Master Recovery Key) to unlock.';
    updatePinBtn();if(typeof render==='function')render(true);return;
  }
  const p=cleanPin(pinInput)||genPin();
  if(p.length<4){seekerPinErr='PIN must be at least 4 characters.';if(typeof render==='function')render(true);return}
  seekerPinErr='';
  if(hasWebCrypto){
    try{
      const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
      const pubJwk=minimalPubJwk(await crypto.subtle.exportKey('jwk',kp.publicKey));
      const auth=await wrapSeekerPrivKey(kp.privateKey,pubJwk,p);
      seekerPrivKey=kp.privateKey;
      seekerPubJwk=pubJwk;
      seekerAuth=auth;
    }catch(e){
      seekerPinErr='Could not initialize encryption ('+e.message+').';
      if(typeof render==='function')render(true);return;
    }
  }
  saveSeekerPin(p);
  seekerClaimed=true;seekerLocked=false;
  if(opts.showBanner!==false){
    pinBanner=`Seeker controls are protected with Seeker PIN <b>${esc(p)}</b>${MASTER_KEY?' (backed up with your Master Recovery Key)':' (set a Master Recovery Key in PIN settings as a backup)'}.`;
  }
  // Preserve progress if reclaiming after a Hider-authorized PIN reset!
  const carry=pendingSeekerDoc;
  pendingSeekerDoc=null;
  if(carry&&(!PUB||carry.gid===PUB.gid)&&(!SDOC||SDOC.gid!==carry.gid||(carry.rev||0)>=(SDOC.rev||0))){
    SDOC={...carry};
  }
  if(PUB&&(!SDOC||SDOC.gid!==PUB.gid))SDOC=makeSeekerDoc(PUB.gid);
  if(SDOC){
    if(PUB?.seekerSnap?.pos&&(PUB.seekerSnap.rev||0)>(SDOC.rev||0)&&typeof adoptSeekerSnap==='function')adoptSeekerSnap(SDOC,PUB.seekerSnap);
    if(seekerAuth)SDOC.sAuth=seekerAuth;
    if(PUB&&typeof applyPatchesToSeekerDoc==='function')applyPatchesToSeekerDoc(SDOC,PUB.patches);
    SDOC.rev=Math.max(SDOC.rev||0,PUB?.seekerRev||0,PUB?.seekerSnap?.rev||0)+1;
    SDOC.updatedAt=utcNow();
    if(typeof persistSeekerCache==='function')persistSeekerCache();
    G=typeof buildSeekerG==='function'?buildSeekerG():G;
    cloudPushSeeker(SDOC,true);
  }
  updatePinBtn();
  teamChat?.publishMember(true);teamChat?.refreshUi();
  if(typeof render==='function')render(true);
}
async function unlockSeekerWithPin(pinInput,authOverride,opts={}){
  if(ROLE!=='S')return false;
  const rawIn=String(pinInput||'').trim();
  const parsedRec=parseRecoveryCode(rawIn);
  if(parsedRec){
    if(parsedRec.room!==ROOM){
      seekerPinErr=`That Recovery Code is for room ${parsedRec.room}, not ${ROOM}.`;
      if(typeof render==='function')render(true);
      return false;
    }
    if(parsedRec.role!=='S'){
      seekerPinErr='That Recovery Code is a Hider code, not a Seeker code.';
      if(typeof render==='function')render(true);
      return false;
    }
  }
  const p=parsedRec?parsedRec.pin:cleanPin(rawIn);
  if(!p){
    if(!opts.silent){seekerPinErr='Enter your Seeker PIN, Master Recovery Key, or HSREC code.';if(typeof render==='function')render(true)}
    return false;
  }
  const auth=authOverride||pendingSeekerAuth||SDOC?.sAuth||PUB?.seekerSnap?.sAuth||null;
  if(!auth){
    if(!parsedRec&&rawIn.length>32){
      saveMasterKey(rawIn);
    }else{
      saveSeekerPin(p);
    }
    if(!opts.silent){
      seekerPinErr='Checking cloud with that PIN / key…';if(typeof render==='function')render(true);
      setTimeout(()=>{if(ROLE==='S'&&!seekerClaimed&&seekerPinErr==='Checking cloud with that PIN / key…'){seekerPinErr='No Seeker PIN lock found on the cloud yet — double-check the room code or tap Retry cloud.';if(typeof render==='function')render(true)}},3000);
    }
    wakeCloud(false);
    return false;
  }
  if(PUB?.seekerPubJwk&&!samePubJwk(PUB.seekerPubJwk,auth.pubJwk)){
    seekerPinErr='Seeker key mismatch with room state — refreshing from cloud.';
    if(typeof render==='function')render(true);
    wakeCloud(false);
    return false;
  }
  let priv=null, resolvedPin=p, viaMaster=false;
  try{
    priv=hasWebCrypto?await unwrapSeekerPrivKey(auth,p):null;
  }catch{
    if(hasWebCrypto&&auth.rec){
      const tryKeys=[];
      if(!parsedRec)tryKeys.push(cleanMasterKey(rawIn));
      if(MASTER_KEY&&!tryKeys.includes(MASTER_KEY))tryKeys.push(MASTER_KEY);
      for(const mk of tryKeys){
        if(!mk)continue;
        try{
          const recPin=await unwrapPinWithMaster(auth.rec,mk);
          priv=await unwrapSeekerPrivKey(auth,recPin);
          resolvedPin=recPin;viaMaster=true;
          if(mk!==MASTER_KEY)saveMasterKey(mk);
          break;
        }catch{}
      }
    }
  }
  if(!hasWebCrypto||priv){
    seekerPrivKey=priv;
    seekerPubJwk=minimalPubJwk(auth.pubJwk);
    seekerAuth=auth;
    saveSeekerPin(resolvedPin);
    seekerClaimed=true;seekerLocked=false;seekerPinErr='';
    if(viaMaster&&!opts.silent){
      pinBanner=`Unlocked via <b>Master Recovery Key</b>! Restored Seeker PIN: <b class="mono">${esc(resolvedPin)}</b>.`;
    }
    const adopt=opts.sdoc||pendingSeekerDoc;
    pendingSeekerDoc=null;pendingSeekerAuth=null;
    if(adopt&&(!PUB||adopt.gid===PUB.gid)){
      if(!SDOC||SDOC.gid!==adopt.gid||(adopt.rev||0)>=(SDOC.rev||0))SDOC=adopt;
    }else if(PUB&&(!SDOC||SDOC.gid!==PUB.gid)){
      SDOC=makeSeekerDoc(PUB.gid);
    }
    if(SDOC){
      if(PUB?.seekerSnap?.pos&&(PUB.seekerSnap.rev||0)>(SDOC.rev||0)&&typeof adoptSeekerSnap==='function')adoptSeekerSnap(SDOC,PUB.seekerSnap);
      SDOC.sAuth=auth;
      if(PUB&&typeof applyPatchesToSeekerDoc==='function')applyPatchesToSeekerDoc(SDOC,PUB.patches);
      if(typeof persistSeekerCache==='function')persistSeekerCache();
      G=typeof buildSeekerG==='function'?buildSeekerG():G;
      if(!adopt&&PUB?.seekerSnap)cloudPushSeeker(SDOC,true);
      if(MASTER_KEY&&!auth.rec)rewrapSeekerAuthMaster();
    }
    updatePinBtn();
    teamChat?.publishMember(true);teamChat?.refreshUi();
    if(typeof render==='function')render(true);
    return true;
  }
  seekerLocked=true;seekerClaimed=false;seekerPrivKey=null;
  seekerPinErr=opts.silent?'Stored Seeker PIN did not match — enter your Seeker PIN or Master Recovery Key to unlock.':'Incorrect Seeker PIN or Master Recovery Key — cannot unlock Seeker controls.';
  updatePinBtn();
  if(typeof render==='function')render(true);
  return false;
}
function lockSeekerDevice(){
  if(ROLE!=='S'||!ROOM)return;
  if(!window.confirm('Lock this device? Your Seeker PIN and local cache will be cleared from this browser (your signed game stays safe in the cloud).'))return;
  SEEKER_PIN='';pinBanner='';seekerPinErr='';hiderKeyCache.clear();
  setManualLocked(true);
  removePinFromVault(ROOM,'S');
  const keepAuth=seekerAuth||SDOC?.sAuth||null;
  const keepDoc=SDOC||null;
  try{
    if(PIN_KEY)localStorage.removeItem(PIN_KEY);
    localStorage.removeItem(SAVE_KEY);
  }catch{}
  seekerPrivKey=null;seekerClaimed=false;seekerLocked=true;
  pendingSeekerAuth=keepAuth;pendingSeekerDoc=keepDoc;
  if(typeof preview!=='undefined')preview.clearLayers();
  if(typeof map!=='undefined')map.closePopup();
  updatePinBtn();
  if(typeof render==='function')render(true);
  wakeCloud(false);
}
async function handleIncomingSeekerSlot(sdoc){
  if(!sdoc)return;
  if(sdoc.cleared){
    if(ROLE==='S'){
      resetSeekerAuthState();
      if(typeof onCloudSeeker==='function')onCloudSeeker(sdoc);
    }
    return;
  }
  if(ROLE==='H'){
    // Verify ECDSA signature whenever Hider has anchored Seeker's key OR incoming doc claims a key
    const anchored=(G&&sdoc.gid===(G.gid||G.hideStart))?G.seekerKey?.pubJwk:null;
    if(!anchored&&G&&sdoc.gid===(G.gid||G.hideStart)&&G.seekerResetAt&&sdoc.sAuth?.pubJwk&&(sdoc.sAuth.createdAt||0)<G.seekerResetAt){
      // Ignore stale pre-reset Seeker docs until Seeker reclaims with a fresh key
      return;
    }
    if(anchored){
      if(sdoc.sAuth?.pubJwk&&!samePubJwk(anchored,sdoc.sAuth.pubJwk)){
        console.warn('Rejected Seeker update: mismatched public key');return;
      }
      if(!(await verifySeekerSig(sdoc,anchored))){
        console.warn('Rejected Seeker update: invalid signature');return;
      }
    }else if(sdoc.sAuth?.pubJwk||sdoc.sig){
      const candidate=minimalPubJwk(sdoc.sAuth?.pubJwk);
      if(!candidate||!(await verifySeekerSig(sdoc,candidate))){
        console.warn('Rejected Seeker update: invalid initial signature');return;
      }
    }
    if(typeof onCloudSeeker==='function')onCloudSeeker(sdoc);
    return;
  }
  // ROLE === 'S'
  if(PUB&&sdoc.gid!==PUB.gid)return;
  const isPreReset=!!(PUB?.seekerResetAt&&!PUB?.seekerPubJwk&&sdoc.sAuth?.pubJwk&&(sdoc.sAuth.createdAt||0)<PUB.seekerResetAt);
  if(isPreReset){
    // Preserve Seeker's pre-reset game progress so reclaiming with a new PIN keeps everything!
    if(!pendingSeekerDoc||(sdoc.rev||0)>=(pendingSeekerDoc.rev||0))pendingSeekerDoc=sdoc;
    if(!seekerClaimed){
      pendingSeekerAuth=null;seekerLocked=false;
      markCloudChecked();updatePinBtn();
      if(typeof render==='function')render(true);
    }
    return;
  }
  const expectedPub=PUB?.seekerPubJwk||seekerPubJwk||sdoc.sAuth?.pubJwk||null;
  if(expectedPub&&hasWebCrypto){
    if(sdoc.sAuth?.pubJwk&&!samePubJwk(expectedPub,sdoc.sAuth.pubJwk)){
      console.warn('Ignored Seeker update with wrong public key');return;
    }
    if(!(await verifySeekerSig(sdoc,expectedPub))){
      console.warn('Ignored unsigned/invalid Seeker update');return;
    }
  }
  if(sdoc.sAuth?.pubJwk){
    pendingSeekerAuth=sdoc.sAuth;
    pendingSeekerDoc=sdoc;
    if(seekerClaimed&&seekerPrivKey&&samePubJwk(seekerPubJwk,sdoc.sAuth.pubJwk)){
      // Check if PIN was rotated on another Seeker device
      if(seekerAuth&&sdoc.sAuth.salt!==seekerAuth.salt){
        try{
          await unwrapSeekerPrivKey(sdoc.sAuth,SEEKER_PIN);
          seekerAuth=sdoc.sAuth;
        }catch{
          seekerPrivKey=null;seekerClaimed=false;seekerLocked=true;
          seekerPinErr='Seeker PIN was changed on another device — enter the new PIN or Master Recovery Key to unlock.';
          updatePinBtn();
          if(typeof render==='function')render(true);
          return;
        }
      }else if(sdoc.sAuth.rec&&!seekerAuth?.rec){
        seekerAuth=sdoc.sAuth;
      }
      pendingSeekerDoc=null;
      if(typeof onCloudSeeker==='function')onCloudSeeker(sdoc);
      return;
    }
    // Not yet unlocked on this device — auto-unlock via saved PIN or saved Master Recovery Key (unless manually locked)!
    if(SEEKER_PIN){
      await unlockSeekerWithPin(SEEKER_PIN,sdoc.sAuth,{silent:true,sdoc});
      return;
    }
    if(MASTER_KEY&&sdoc.sAuth.rec&&!isManualLocked()){
      const ok=await unlockSeekerWithPin(MASTER_KEY,sdoc.sAuth,{silent:true,sdoc});
      if(ok)return;
    }
    seekerLocked=true;seekerClaimed=false;
    markCloudChecked();
    updatePinBtn();
    if(typeof render==='function')render(true);
    return;
  }
  // Legacy unsigned cloud Seeker doc (before v21 upgrade): store locally so progress isn't lost
  if(typeof onCloudSeeker==='function')onCloudSeeker(sdoc);
}
function checkSeekerCloudUpgrade(){
  if(ROLE!=='S'||!PUB||PUB.cleared||!cloudChecked)return;
  if(seekerClaimed||seekerLocked)return;
  const knownAuth=pendingSeekerAuth||PUB.seekerSnap?.sAuth||null;
  if(PUB.seekerPubJwk||knownAuth){
    if(knownAuth&&!pendingSeekerAuth)pendingSeekerAuth=knownAuth;
    seekerLocked=true;
    if(SEEKER_PIN&&knownAuth)unlockSeekerWithPin(SEEKER_PIN,knownAuth,{silent:true});
    else if(MASTER_KEY&&knownAuth?.rec&&!isManualLocked())unlockSeekerWithPin(MASTER_KEY,knownAuth,{silent:true});
    else{updatePinBtn();if(typeof render==='function')render(true)}
    return;
  }
  // Existing active Seeker session on this device upgrading from v20 -> v21: auto-protect with PIN!
  if(hadLocalSdoc&&SDOC&&SDOC.gid===PUB.gid&&!SDOC.sAuth){
    claimSeekerWithPin(SEEKER_PIN||genPin(),{showBanner:true});
    return;
  }
  if(typeof render==='function')render(true);
}

function updatePinBtn(){
  const b=$('pinBtn');if(!b)return;
  if(!ROOM){b.hidden=true;return}
  b.hidden=false;
  if(ROLE==='H'){
    b.textContent=hiderLocked?'Locked':(HIDER_PIN?'PIN ✓':'Set PIN');
    b.className=hiderLocked?'pause-wait':(HIDER_PIN?'pub-on':'');
  }else{
    b.textContent=seekerLocked?'Locked':(seekerClaimed&&SEEKER_PIN?'PIN ✓':'Set PIN');
    b.className=seekerLocked?'pause-wait':(seekerClaimed&&SEEKER_PIN?'pub-on':'');
  }
}
async function handleIncomingHiderSlot(data){
  if(ROLE!=='H'||!data)return;
  if(data.cleared){
    if(!hiderLocked){
      pendingEncHider=null;seenActivePub=false;
      if(typeof onCloudHider==='function')onCloudHider(data);
    }
    return;
  }
  if(data.enc===1){
    pendingEncHider=data;
    if(!hasWebCrypto){
      hiderLocked=true;markCloudChecked();updatePinBtn();
      if(typeof render==='function')render(true);
      return;
    }
    let plain=null, resolvedPin=HIDER_PIN;
    if(HIDER_PIN){
      try{plain=await decryptHiderEnvelope(data,HIDER_PIN)}catch{}
    }
    if(!plain&&MASTER_KEY&&data.rec&&!isManualLocked()){
      try{
        const recPin=await unwrapPinWithMaster(data.rec,MASTER_KEY);
        plain=await decryptHiderEnvelope(data,recPin);
        resolvedPin=recPin;
      }catch{}
    }
    if(plain){
      hiderEncSalt=data.salt;
      if(resolvedPin)saveHiderPin(resolvedPin);
      hiderLocked=false;pendingEncHider=null;hiderPinErr='';
      updatePinBtn();
      teamChat?.publishMember(true);teamChat?.refreshUi();flushPendingTeamChat();
      if(typeof onCloudHider==='function')onCloudHider(plain);
      if(MASTER_KEY&&!data.rec&&G)cloudPushHider(G,true);
      markCloudChecked();
      return;
    }
    hiderLocked=true;
    if(HIDER_PIN)hiderPinErr='Stored PIN did not match — enter the Hider PIN or your Master Recovery Key to unlock.';
    markCloudChecked();
    updatePinBtn();
    if(typeof render==='function')render(true);
    return;
  }
  // Legacy unencrypted hider doc (e.g. upgrading an existing v19 game): adopt & upgrade to encrypted!
  if(typeof onCloudHider==='function')onCloudHider(data);
  if(G&&hasWebCrypto){
    const hadPin=!!HIDER_PIN;
    ensureHiderPin(!hadPin);
    cloudPushHider(G,true);
    if(typeof render==='function')render(true);
  }
}
async function unlockHiderWithPin(pinInput){
  if(ROLE!=='H')return false;
  const rawIn=String(pinInput||'').trim();
  const parsedRec=parseRecoveryCode(rawIn);
  if(parsedRec){
    if(parsedRec.room!==ROOM){
      hiderPinErr=`That Recovery Code is for room ${parsedRec.room}, not ${ROOM}.`;
      if(typeof render==='function')render(true);
      return false;
    }
    if(parsedRec.role!=='H'){
      hiderPinErr='That Recovery Code is a Seeker code, not a Hider code.';
      if(typeof render==='function')render(true);
      return false;
    }
  }
  const p=parsedRec?parsedRec.pin:cleanPin(rawIn);
  if(!p){hiderPinErr='Enter your Hider PIN, Master Recovery Key, or HSREC code.';if(typeof render==='function')render(true);return false}
  hiderPinErr='';
  if(pendingEncHider){
    let plain=null, resolvedPin=p, viaMaster=false;
    try{
      plain=await decryptHiderEnvelope(pendingEncHider,p);
    }catch{
      if(hasWebCrypto&&pendingEncHider.rec){
        const tryKeys=[];
        if(!parsedRec)tryKeys.push(cleanMasterKey(rawIn));
        if(MASTER_KEY&&!tryKeys.includes(MASTER_KEY))tryKeys.push(MASTER_KEY);
        for(const mk of tryKeys){
          if(!mk)continue;
          try{
            const recPin=await unwrapPinWithMaster(pendingEncHider.rec,mk);
            plain=await decryptHiderEnvelope(pendingEncHider,recPin);
            resolvedPin=recPin;viaMaster=true;
            if(mk!==MASTER_KEY)saveMasterKey(mk);
            break;
          }catch{}
        }
      }
    }
    if(plain){
      const hadRec=!!pendingEncHider.rec;
      hiderEncSalt=pendingEncHider.salt;
      saveHiderPin(resolvedPin);
      hiderLocked=false;pendingEncHider=null;hiderPinErr='';
      if(viaMaster){
        pinBanner=`Unlocked via <b>Master Recovery Key</b>! Restored Hider PIN: <b class="mono">${esc(resolvedPin)}</b>.`;
      }
      teamChat?.publishMember(true);teamChat?.refreshUi();flushPendingTeamChat();
      if(typeof onCloudHider==='function')onCloudHider(plain);
      if(MASTER_KEY&&!hadRec&&G)cloudPushHider(G,true);
      if(typeof render==='function')render(true);
      return true;
    }
    hiderPinErr=pendingEncHider.rec
      ?'Incorrect Hider PIN or Master Recovery Key — cannot decrypt this room.'
      :'Incorrect Hider PIN (this room has no Master Recovery Key attached — use the original PIN, an HSREC Recovery Code, or your exported backup file).';
    if(typeof render==='function')render(true);
    return false;
  }
  if(!parsedRec&&rawIn.length>32)saveMasterKey(rawIn);
  else saveHiderPin(p);
  hiderPinErr='Checking cloud with that PIN / key…';
  if(typeof render==='function')render(true);
  setTimeout(()=>{if(ROLE==='H'&&!G&&hiderPinErr==='Checking cloud with that PIN / key…'){hiderPinErr='No encrypted Hider game found on the cloud yet — double-check the room code or tap Retry cloud.';if(typeof render==='function')render(true)}},3000);
  wakeCloud(false);
  return false;
}
function resetSeekerLockByHider(){
  if(ROLE!=='H'||!G)return;
  if(!window.confirm('Reset the Seeker PIN lock for this room? The Seeker will be able to set a brand-new Seeker PIN on any device without losing their position, trips, or clues.'))return;
  G.seekerKey=null;
  G.seekerResetAt=utcNow();
  log('Hider reset the Seeker PIN lock (backup recovery — Seeker may now set a new PIN).',false);
  save(true);
  if(typeof render==='function')render(true);
}
function restoreSeekerPositionByHider(){
  if(ROLE!=='H'||!G||G.over)return;
  const raw=(window.prompt('Restore Seeker location after a pause/sync glitch.\nEnter a station/port name or code (e.g. MAN, Edinburgh, Zürich HB) or lat, lon:')||'').trim();
  if(!raw)return;
  let pos=null, label='';
  const llMatch=raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if(llMatch){
    const lat=+llMatch[1], lon=+llMatch[2];
    if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){
      pos=[+lat.toFixed(5),+lon.toFixed(5)];
      label=`${pos[0].toFixed(4)}, ${pos[1].toFixed(4)}`;
    }
  }
  if(!pos){
    const q=raw.toLowerCase();
    const sts=typeof activeStations==='function'?activeStations():[];
    const pts=typeof activePorts==='function'?activePorts():[];
    const hubs=typeof TRANSIT_HUBS!=='undefined'&&!(typeof isCH==='function'&&isCH())&&!(typeof isJP==='function'&&isJP())&&!(typeof isNYC==='function'&&isNYC())?TRANSIT_HUBS:[];
    const all=[...sts,...pts,...hubs];
    const hit=all.find(x=>x.c&&x.c.toLowerCase()===q)||all.find(x=>x.n&&x.n.toLowerCase()===q)||all.find(x=>x.n&&x.n.toLowerCase().includes(q));
    if(hit?.ll){pos=roundLL(hit.ll);label=hit.n}
  }
  if(!pos){window.alert('No matching station, port, or coordinates found for “'+raw+'”.');return}
  if(!window.confirm(`Move Seeker back to ${label} (${pos[0]}, ${pos[1]})? This will be logged publicly for both players.`))return;
  const now=nowMs(), realNow=utcNow(), pid='rs'+realNow.toString(36);
  G.p.S={pos,from:null,arrived:now,trip:null,res:[]};
  const snap=buildSeekerSnap(G)||{rev:G.seekerRev||1,appliedPatches:[]};
  snap.pos=pos;snap.from=null;snap.walkFrom=null;snap.arrived=now;snap.trip=null;snap.res=[];
  snap.appliedPatches=[...(snap.appliedPatches||[]),pid].slice(-30);
  snap.rev=Math.max(snap.rev||1,G.seekerRev||1)+1;
  snap.updatedAt=realNow;
  G.seekerRev=snap.rev;
  G.seekerSnap=snap;
  (G.patches||=[]).push({pid,type:'relocateSeeker',pos,name:label,at:now});
  log(`Hider restored Seeker location to ${label} (sync recovery).`,false);
  save(true);
  if(typeof render==='function')render(true);
}
function forceResetLockedRoom(){
  if(ROLE!=='H'||!ROOM)return;
  if(!window.confirm(`Emergency reset room ${ROOM}? This PERMANENTLY erases the old encrypted game in room ${ROOM} so you can host a fresh game with a new PIN.`))return;
  if(!window.confirm(`Final check: permanently wipe room ${ROOM} and start fresh?`))return;
  HIDER_PIN='';hiderEncSalt='';hiderKeyCache.clear();pinBanner='';hiderPinErr='';
  setManualLocked(false);
  removePinFromVault(ROOM,'H');
  try{if(PIN_KEY)localStorage.removeItem(PIN_KEY);if(LEGACY_PIN_KEY)localStorage.removeItem(LEGACY_PIN_KEY);localStorage.removeItem(SAVE_KEY)}catch{}
  hiderLocked=false;pendingEncHider=null;seenActivePub=false;
  cloudClearRoom();
  saveHiderPin(genPin());
  if(typeof render==='function')render(true);
}
async function importVaultFile(file){
  if(!file)return;
  try{
    const txt=await file.text();
    const res=importBackupVaultObject(JSON.parse(txt));
    if(ROLE==='H'){
      if(res.roomPin)await unlockHiderWithPin(res.roomPin);
      else if(res.masterKey)await unlockHiderWithPin(res.masterKey);
      else{hiderPinErr=`Imported ${res.count} saved PIN${res.count===1?'':'s'}, but none matched Hider room ${ROOM}.`;if(typeof render==='function')render(true)}
    }else{
      if(res.roomPin)await unlockSeekerWithPin(res.roomPin);
      else if(res.masterKey)await unlockSeekerWithPin(res.masterKey);
      else{seekerPinErr=`Imported ${res.count} saved PIN${res.count===1?'':'s'}, but none matched Seeker room ${ROOM}.`;if(typeof render==='function')render(true)}
    }
  }catch(e){
    const msg='Could not read backup file ('+(e?.message||'invalid JSON')+').';
    if(ROLE==='H')hiderPinErr=msg;else seekerPinErr=msg;
    if(typeof render==='function')render(true);
  }
}
function lockHiderDevice(){
  if(ROLE!=='H'||!ROOM)return;
  if(!window.confirm('Lock this device? Your Hider PIN and local cache will be cleared from this browser (your encrypted game stays safe in the cloud).'))return;
  HIDER_PIN='';hiderEncSalt='';hiderKeyCache.clear();pinBanner='';hiderPinErr='';
  setManualLocked(true);
  removePinFromVault(ROOM,'H');
  try{if(PIN_KEY)localStorage.removeItem(PIN_KEY);if(LEGACY_PIN_KEY)localStorage.removeItem(LEGACY_PIN_KEY);localStorage.removeItem(SAVE_KEY)}catch{}
  G=null;hiderLocked=true;seenActivePub=true;
  if(typeof marks!=='undefined')marks.clearLayers();
  if(typeof route!=='undefined')route.clearLayers();
  if(typeof live!=='undefined')live.clearLayers();
  if(typeof preview!=='undefined')preview.clearLayers();
  if(typeof dots!=='undefined'){dots.H.remove();dots.S.remove()}
  updatePinBtn();
  if(typeof render==='function')render(true);
  wakeCloud(false);
}
function openPinDialog(){
  const d=$('pinDlg');if(!d)return;
  const isH=ROLE==='H';
  const locked=isH?hiderLocked:seekerLocked;
  if(locked){
    d.innerHTML=`<h2>${isH?'Hider':'Seeker'} screen locked</h2><p class="mut">Room <b class="mono">${esc(ROOM)}</b> is protected by a ${isH?'Hider':'Seeker'} PIN. Enter your room PIN, Master Recovery Key, or <span class="mono">HSREC-</span> Recovery Code in the side panel (or open <b>Lost PIN? Backup options</b>) to unlock.</p><div class="dice-act"><button id="pinClose">Close</button></div>`;
    $('pinClose').onclick=()=>d.close();
    d.showModal();return;
  }
  if(!isH&&!seekerClaimed){
    d.innerHTML=`<h2>Seeker PIN</h2><p class="mut">Click <b>Join as Seeker</b> in the side panel to set your Seeker PIN for room <b class="mono">${esc(ROOM)}</b>.</p><div class="dice-act"><button id="pinClose">Close</button></div>`;
    $('pinClose').onclick=()=>d.close();
    d.showModal();return;
  }
  let shown=false, mkShown=false;
  const drawDlg=()=>{
    const pin=isH?ensureHiderPin(false):SEEKER_PIN;
    const page=isH?'hider.html':'seeker.html';
    const roleName=isH?'Hider':'Seeker';
    const desc=isH
      ?'Your private hiding spot, zone, cards and deck are encrypted in the cloud with <b>AES-256-GCM</b> using this PIN. The Seeker cannot open the Hider screen without it.'
      :'Every Seeker move, booking and question is cryptographically signed with an <b>ECDSA P-256</b> key encrypted by this PIN. The Hider cannot open or control the Seeker screen without it, and you can resume on any device using this PIN.';
    d.innerHTML=`<h2>${roleName} PIN &amp; Backup Recovery</h2>
      <p class="mut">${desc}</p>
      <div class="pin-code-box"><span class="mut">Room <b class="mono">${esc(ROOM)}</b> PIN:</span> <b id="pinVal" class="mono">${shown?esc(pin):'••••••'}</b> <button id="pinReveal">${shown?'Hide':'Show'}</button> <button id="pinCopy">Copy PIN</button></div>
      <div class="q" style="margin:10px 0">
        <button id="copyRoleLink" class="${isH?'btn-h':'btn-s'}">Copy private resume link</button>
        <button id="copyRecCode">Copy Recovery Code</button>
        <button id="dlVaultBtn">Export backup (.json)</button>
      </div>
      <p class="mut" style="margin:-4px 0 10px">Keep resume links, Recovery Codes (<span class="mono">HSREC-…</span>), and backup files private — paste any of them on a locked screen to unlock immediately.</p>
      <div class="pin-backup-sec">
        <b>Master Recovery Key (backup for ANY room)</b>
        <p class="mut" style="margin:4px 0 6px">${MASTER_KEY?`Active: <b class="mono">${mkShown?esc(MASTER_KEY):'••••••••••••'}</b> <button id="mkReveal" style="padding:1px 6px;font-size:11px">${mkShown?'Hide':'Show'}</button> <button id="mkCopy" style="padding:1px 6px;font-size:11px">Copy</button> — every room you host or join is backed up so you can unlock it with this key if you lose a PIN.`:'Not set yet. Set one personal passphrase below and every room you host or join will automatically allow unlock via this key if you ever lose the room PIN.'}</p>
        <div class="q" style="margin:4px 0 0"><input id="mkInput" class="mono" maxlength="128" placeholder="Set or change Master Key (4+ chars)" autocomplete="off" spellcheck="false" style="flex:1;min-width:140px"><button id="mkSave" class="btn-s">Save Key</button><button id="mkGen">Generate</button></div>
      </div>
      <label>Change ${roleName} PIN <input id="newPinInput" class="mono" maxlength="32" placeholder="4–32 characters" autocomplete="off" spellcheck="false"></label>
      <div class="dice-act">
        <button id="saveNewPin" class="btn-s">Save new PIN</button>
        ${isH&&G&&G.seekerKey?'<button id="resetSeekerPinBtn">Reset Seeker PIN lock</button>':''}
        ${isH&&G&&!G.over?'<button id="restoreSeekerPosBtn">Restore Seeker location</button>':''}
        ${G?'<button id="lockDevBtn">Lock this device</button>':''}
        <button id="pinClose">Close</button>
      </div>
      <p id="pinDlgMsg" class="mut" style="margin:8px 0 0"></p>`;
    $('pinReveal').onclick=()=>{shown=!shown;drawDlg()};
    $('pinCopy').onclick=()=>navigator.clipboard?.writeText(pin).then(()=>{$('pinCopy').textContent='Copied!';setTimeout(()=>{if($('pinCopy'))$('pinCopy').textContent='Copy PIN'},1600)}).catch(()=>window.prompt(`${roleName} PIN:`,pin));
    $('copyRoleLink').onclick=()=>{
      const qsOut=new URLSearchParams({room:ROOM});
      if(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)qsOut.set('db',CLOUD_DB);
      const url=new URL(page+'?'+qsOut.toString(),location.href).href+'#pin='+encodeURIComponent(pin);
      navigator.clipboard?.writeText(url).then(()=>{$('copyRoleLink').textContent='Private link copied!';setTimeout(()=>{if($('copyRoleLink'))$('copyRoleLink').textContent='Copy private resume link'},2000)}).catch(()=>window.prompt(`Private ${roleName} resume link (keep secret!):`,url));
    };
    $('copyRecCode').onclick=()=>{
      const code=makeRecoveryCode(ROOM,ROLE,pin);
      navigator.clipboard?.writeText(code).then(()=>{$('copyRecCode').textContent='Code copied!';setTimeout(()=>{if($('copyRecCode'))$('copyRecCode').textContent='Copy Recovery Code'},1800)}).catch(()=>window.prompt(`Room ${ROOM} Recovery Code (keep secret!):`,code));
    };
    $('dlVaultBtn').onclick=()=>{downloadBackupVault();$('pinDlgMsg').textContent='Downloaded hide-and-seek-pin-backup.json!'};
    if($('mkReveal'))$('mkReveal').onclick=()=>{mkShown=!mkShown;drawDlg()};
    if($('mkCopy'))$('mkCopy').onclick=()=>navigator.clipboard?.writeText(MASTER_KEY).then(()=>{$('mkCopy').textContent='Copied!';setTimeout(()=>{if($('mkCopy'))$('mkCopy').textContent='Copy'},1500)}).catch(()=>window.prompt('Master Recovery Key:',MASTER_KEY));
    $('mkGen').onclick=()=>{$('mkInput').value=genMasterKey()};
    $('mkSave').onclick=async()=>{
      const mk=cleanMasterKey($('mkInput').value);
      if(mk.length<4){$('pinDlgMsg').textContent='Master Recovery Key must be at least 4 characters.';return}
      saveMasterKey(mk);
      if(isH&&G)cloudPushHider(G,true);
      else if(!isH&&SDOC)await rewrapSeekerAuthMaster();
      $('pinDlgMsg').textContent='Master Recovery Key saved and this room backed up in the cloud!';
      setTimeout(()=>{if(d.open)drawDlg()},700);
    };
    if($('resetSeekerPinBtn'))$('resetSeekerPinBtn').onclick=()=>{resetSeekerLockByHider();if(d.open)drawDlg()};
    if($('restoreSeekerPosBtn'))$('restoreSeekerPosBtn').onclick=()=>{d.close();restoreSeekerPositionByHider()};
    $('saveNewPin').onclick=async()=>{
      const np=cleanPin($('newPinInput').value);
      if(np.length<4){$('pinDlgMsg').textContent='PIN must be at least 4 characters.';return}
      if(isH){
        hiderEncSalt='';hiderKeyCache.clear();
        saveHiderPin(np);
        if(G)cloudPushHider(G,true);
        $('pinDlgMsg').textContent='Hider PIN updated and cloud data re-encrypted!';
      }else{
        hiderKeyCache.clear();
        if(hasWebCrypto&&seekerPrivKey&&seekerPubJwk){
          seekerAuth=await wrapSeekerPrivKey(seekerPrivKey,seekerPubJwk,np);
          if(SDOC)SDOC.sAuth=seekerAuth;
        }
        saveSeekerPin(np);
        if(SDOC){
          SDOC.rev=(SDOC.rev||0)+1;SDOC.updatedAt=utcNow();
          if(typeof persistSeekerCache==='function')persistSeekerCache();
          cloudPushSeeker(SDOC,true);
        }
        $('pinDlgMsg').textContent='Seeker PIN updated and signing key re-encrypted!';
      }
      pinBanner='';
      setTimeout(()=>{if(d.open)drawDlg()},700);
    };
    if($('lockDevBtn'))$('lockDevBtn').onclick=()=>{d.close();if(isH)lockHiderDevice();else lockSeekerDevice()};
    $('pinClose').onclick=()=>d.close();
  };
  drawDlg();
  if(!d.open)d.showModal();
}
const CLOUD_PREFIX='hsgb-cloud/v13/';
const CLOUD_BROKERS=[
  {name:'HiveMQ',url:'wss://broker.hivemq.com:8884/mqtt'},
  {name:'EMQX',url:'wss://broker.emqx.io:8084/mqtt'}
];
const CLIENT_ID='c'+Math.random().toString(36).slice(2,10);

const logText=x=>typeof x==='string'?x:(x?.t||'');
const logEntry=(text,priv,ts=nowMs())=>({id:ts.toString(36)+Math.random().toString(36).slice(2,6),ts,t:`${uk(ts)} ${text}`,...(priv?{p:1}:{})});

let roomMeta={pub:false,host:'Hider',note:'',createdAt:utcNow()};
if(ROLE==='H'&&META_KEY){
  try{const saved=JSON.parse(localStorage.getItem(META_KEY));if(saved)roomMeta={...roomMeta,...saved}}catch{}
  if(qs.get('pub')==='1')roomMeta.pub=true;
  if(qs.get('host'))roomMeta.host=qs.get('host').trim().slice(0,24)||roomMeta.host;
  if(qs.has('note'))roomMeta.note=(qs.get('note')||'').trim().slice(0,60);
  try{localStorage.setItem(META_KEY,JSON.stringify(roomMeta))}catch{}
}

let bc=null, brokers=[], fbConnected=false, fbSources=[], fbPollTimer=null;
let cloudChecked=false, cloudCheckTimer=null, lobbyHost=null, roomFull=false;
let partnerOnline=false, partnerSeenAt=0, localPartnerSeenAt=0, presenceTimer=null;
let teamChat=null, pendingTeamChatEnc=[];
const pendingWrites={}, lastSentJson={}, knownShadeIds=new Set(); let lastShadeBulkPush=0;

function setConn(text,state,tip){
  const el=$('conn');
  if(!el)return;
  el.textContent=text;
  el.className='conn'+(state?' conn-'+state:'');
  if(tip!==undefined)el.title=tip;
}
const connectedBrokers=()=>brokers.filter(b=>b.connected);
const isCloudOnline=()=>CLOUD_DB?fbConnected:connectedBrokers().length>0;
const isLocalLive=()=>Date.now()-localPartnerSeenAt<45000;
const isPartnerLive=()=>(partnerOnline&&(Date.now()-partnerSeenAt<95000))||isLocalLive()||!!teamChat?.hasOnline(ROLE==='H'?'S':'H');

function brokerTip(){
  if(CLOUD_DB)return(fbConnected?'Firebase connected':'Firebase offline')+' — click to force sync';
  const parts=brokers.map(b=>`${b.name}: ${b.connected?'connected':'connecting…'}`);
  if(isLocalLive())parts.push('Same PC: linked');
  return parts.join(' · ')+' — click to force sync';
}

function updateConnUi(){
  if(!ROOM){setConn('No room','wait','');return}
  const other=ROLE==='H'?'Seeker':'Hider';
  const mode=CLOUD_DB?'Firebase':'Cloud';
  const cloudUp=isCloudOnline(), localUp=isLocalLive();
  if(!cloudUp&&!localUp){
    setConn(cloudChecked?'Reconnecting to cloud…':'Connecting to cloud…','wait',brokerTip());
    return;
  }
  if(!cloudUp&&localUp){
    setConn(`Same PC · ${other} online`,'ok',brokerTip());
    return;
  }
  const hCnt=teamChat?teamChat.countOnline('H'):(ROLE==='H'?1:(isPartnerLive()?1:0));
  const sCnt=teamChat?teamChat.countOnline('S'):(ROLE==='S'?1:(isPartnerLive()?1:0));
  const multi=hCnt>1||sCnt>1;
  if(multi){
    setConn(`${mode} · Hiders ${hCnt} · Seekers ${sCnt}`,'ok',brokerTip());
  }else if(isPartnerLive()){
    setConn(`${mode} synced · ${other} online`,'ok',brokerTip());
  }else{
    setConn(`${mode} synced · ${other} offline`,'ok',brokerTip());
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

// Compact Seeker state backup mirrored in both `pub` and `hider` so long multi-day pauses
// (when public MQTT brokers expire retained `seeker` topics) NEVER reset Seeker to King's Cross!
function buildSeekerSnap(g){
  if(!g)return null;
  const s=g.seekerSnap;
  if(s&&Array.isArray(s.pos)){
    return{
      rev:Math.max(s.rev||1,g.seekerRev||0),
      updatedAt:s.updatedAt||g.updatedAt||utcNow(),
      pos:roundLL(s.pos),
      from:roundLL(s.from)||null,
      walkFrom:roundLL(s.walkFrom)||null,
      arrived:s.arrived||0,
      trip:compactTrip(s.trip),
      res:compactRes(s.res),
      trains:s.trains||g.trains||0,
      jam:s.jam||0,
      therm:s.therm?{...s.therm,start:roundLL(s.therm.start)}:null,
      curseOps:s.curseOps||{},
      completedRails:(s.completedRails||[]).slice(-10),
      sprungTraps:(s.sprungTraps||[]).slice(-15),
      recentWalks:(s.recentWalks||[]).slice(-10),
      appliedPatches:(s.appliedPatches||[]).slice(-30),
      sAuth:s.sAuth||null
    };
  }
  const pS=g.p?.S;
  if(!pS||!Array.isArray(pS.pos))return null;
  return{
    rev:Math.max(1,g.seekerRev||0),
    updatedAt:g.updatedAt||utcNow(),
    pos:roundLL(pS.pos),
    from:roundLL(pS.from)||null,
    walkFrom:roundLL(pS.walkFrom)||null,
    arrived:pS.arrived||0,
    trip:compactTrip(pS.trip),
    res:compactRes(pS.res),
    trains:g.trains||0,
    jam:g.jam||0,
    therm:g.therm?{...g.therm,start:roundLL(g.therm.start)}:null,
    curseOps:{},
    completedRails:[],
    sprungTraps:[],
    recentWalks:[],
    appliedPatches:[],
    sAuth:null
  };
}

// Build public view (NO Hider secrets, NO base64 photos)
function buildPubDoc(g){
  if(!g)return{cleared:true,ts:utcNow(),by:CLIENT_ID};
  const over=!!g.over;
  const pubCurses=(g.curses||[]).map(c=>{
    const out={...c};
    if(out.tourist&&out.target){
      out.targetCells=typeof touristTargetCells==='function'?touristTargetCells(c.cid||c.name,out.target):[];
      delete out.target;
    }
    if(out.hang){
      const w=out.hang.word||'';
      const hashes=out.hang.hashes||(w?[...w].map((ch,i)=>hangHash(c.cid||c.name,i,ch)):[]);
      out.hang={
        salt:out.hang.salt||c.cid||c.name,
        hashes,
        guessed:[...(out.hang.guessed||[])],
        wrong:out.hang.wrong||0,
        losses:out.hang.losses||0,
        retryAt:out.hang.retryAt||0,
        note:out.hang.note||''
      };
    }
    return out;
  });
  return{
    v:13,
    mode:g.mode||'GB',
    startCode:g.startCode||'',
    startSpot:g.startSpot?{ll:roundLL(g.startSpot.ll),name:g.startSpot.name||''}:null,
    carryStart:g.carryStart||0,
    releasedAt:g.releasedAt||0,
    round:g.round||1,
    rematch:g.rematch||null,
    gid:g.gid||g.hideStart,
    rev:g.rev||1,
    updatedAt:g.updatedAt||utcNow(),
    by:CLIENT_ID,
    phase:g.phase,
    hideStart:g.hideStart,
    hideDur:Math.min(HIDE,Math.max(1800000,Number(g.hideDur)||HIDE)),
    paused:g.paused||0,
    pausedReal:g.pausedReal||0,
    pausing:g.pausing||0,
    pauseReq:g.pauseReq||null,
    hPauseIntent:g.hPauseIntent||null,
    pauseDeclineTs:g.pauseDeclineTs||0,
    pausedTotal:g.pausedTotal||0,
    speed:gameSpeed(g),
    timetableOnly:!!g.timetableOnly,
    speedBaseReal:g.speedBaseReal||0,
    speedBaseGame:g.speedBaseGame||0,
    hSpeedIntent:g.hSpeedIntent||null,
    speedDeclineTs:g.speedDeclineTs||0,
    seekStart:g.seekStart||0,
    moveAt:g.moveAt||0,
    moveUntil:g.moveUntil||0,
    moveReveals:g.moveReveals||[],
    hidePublic:over?{ll:roundLL(g.hide?.ll),name:g.hide?.name}:null,
    carryPos:g.phase==='carry'?{pos:roundLL(g.p.H.pos),trip:compactTrip(g.p.H.trip)}:null,
    hPosOver:over?{pos:roundLL(g.p.H.pos),trip:compactTrip(g.p.H.trip)}:null,
    locked:!!g.locked,
    pending:g.pending?{id:g.pending.id,reqId:g.pending.reqId||'',from:roundLL(g.pending.from),to:roundLL(g.pending.to),r:g.pending.r,at:g.pending.at,realAt:g.pending.realAt||0,ride:g.pending.ride,rideStops:g.pending.rideStops||null}:null,
    handledReqs:(g.handledReqs||[]).slice(-60),
    count:g.count||{},
    penalty:g.penalty||0,
    curses:pubCurses,
    banned:g.banned||[],
    vetoed:g.vetoed||[],
    traps:g.traps||[],
    sprungTrapIds:(g.sprungTrapIds||[]).slice(-40),
    trapMins:g.trapMins||0,
    curseMins:g.curseMins||0,
    clues:g.clues||[],
    logH:(g.log||[]).filter(x=>typeof x==='string'||!x.p).slice(0,100),
    asked:g.asked||0,
    last:roundLL(g.last)||null,
    patches:(g.patches||[]).slice(-20),
    bonus:over?bonusMinutes(g.over-g.seekStart):0,
    over:g.over||0,
    seekerPubJwk:g.seekerKey?.pubJwk||null,
    seekerResetAt:g.seekerResetAt||0,
    seekerRev:g.seekerRev||g.seekerSnap?.rev||0,
    seekerSnap:buildSeekerSnap(g),
    photoCount:(g.photos||[]).length
  };
}

// Build private Hider doc (for Hider switching devices freely — NEVER read by Seeker!)
function buildHiderDoc(g){
  if(!g)return{cleared:true,ts:utcNow(),by:CLIENT_ID};
  return{
    v:13,
    mode:g.mode||'GB',
    startCode:g.startCode||'',
    startSpot:g.startSpot?{ll:roundLL(g.startSpot.ll),name:g.startSpot.name||''}:null,
    carryStart:g.carryStart||0,
    releasedAt:g.releasedAt||0,
    round:g.round||1,
    rematch:g.rematch||null,
    coins:g.coins||0,
    shopMins:g.shopMins||0,
    doubleNext:!!g.doubleNext,
    gid:g.gid||g.hideStart,
    rev:g.rev||1,
    updatedAt:g.updatedAt||utcNow(),
    by:CLIENT_ID,
    phase:g.phase,
    hideStart:g.hideStart,
    hideDur:Math.min(HIDE,Math.max(1800000,Number(g.hideDur)||HIDE)),
    paused:g.paused||0,
    pausedReal:g.pausedReal||0,
    pausing:g.pausing||0,
    pauseReq:g.pauseReq||null,
    hPauseIntent:g.hPauseIntent||null,
    pauseDeclineTs:g.pauseDeclineTs||0,
    pausedTotal:g.pausedTotal||0,
    speed:gameSpeed(g),
    timetableOnly:!!g.timetableOnly,
    speedBaseReal:g.speedBaseReal||0,
    speedBaseGame:g.speedBaseGame||0,
    hSpeedIntent:g.hSpeedIntent||null,
    speedDeclineTs:g.speedDeclineTs||0,
    seekStart:g.seekStart||0,
    moveAt:g.moveAt||0,
    moveUntil:g.moveUntil||0,
    movedAt:g.movedAt||0,
    moveReveals:g.moveReveals||[],
    clueHPos:g.clueHPos||{},
    pH:{
      pos:roundLL(g.p.H.pos),
      from:roundLL(g.p.H.from),
      arrived:g.p.H.arrived||0,
      trip:compactTrip(g.p.H.trip),
      res:compactRes(g.p.H.res),
      metros:(g.p.H.metros||[]).slice(-40),
      ports:(g.p.H.ports||[]).slice(-40)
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
    sprungTrapIds:(g.sprungTrapIds||[]).slice(-40),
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
    banCats:g.banCats||[],
    lastEndgame:!!g.lastEndgame,
    touristPick:g.touristPick||null,
    mtaPick:g.mtaPick||null,
    frozenDotPick:g.frozenDotPick||null,
    emptyMindPick:g.emptyMindPick||0,
    noDraws:!!g.noDraws,
    free:!!g.free,
    pay:g.pay||null,
    last:roundLL(g.last)||null,
    pS:g.p?.S?{pos:roundLL(g.p.S.pos),from:roundLL(g.p.S.from)||null,arrived:g.p.S.arrived||0,trip:compactTrip(g.p.S.trip),res:compactRes(g.p.S.res)}:null,
    jam:g.jam||0,
    therm:g.therm?{...g.therm,start:roundLL(g.therm.start)}:null,
    seekerKey:g.seekerKey||null,
    seekerResetAt:g.seekerResetAt||0,
    seekerRev:g.seekerRev||g.seekerSnap?.rev||0,
    seekerSnap:buildSeekerSnap(g),
    patches:(g.patches||[]).slice(-20)
  };
}

// Build Seeker doc (written ONLY by Seeker, read by both Hider & Seeker)
function buildSeekerDocPayload(s){
  if(!s)return{cleared:true,ts:utcNow(),by:CLIENT_ID};
  return{
    v:13,
    gid:s.gid,
    rev:s.rev||1,
    updatedAt:s.updatedAt||utcNow(),
    by:CLIENT_ID,
    pos:roundLL(s.pos),
    from:roundLL(s.from),
    walkFrom:roundLL(s.walkFrom),
    arrived:s.arrived||0,
    trip:compactTrip(s.trip),
    res:compactRes(s.res),
    trains:s.trains||0,
    jam:s.jam||0,
    therm:s.therm?{...s.therm,start:roundLL(s.therm.start)}:null,
    pendingReq:s.pendingReq||null,
    voidedReqs:(s.voidedReqs||[]).slice(-20),
    curseOps:s.curseOps||{},
    completedRails:(s.completedRails||[]).slice(-15),
    sprungTraps:(s.sprungTraps||[]).slice(-20),
    recentWalks:(s.recentWalks||[]).slice(-25),
    appliedPatches:(s.appliedPatches||[]).slice(-30),
    pauseIntent:s.pauseIntent||null,
    pauseDeclineTs:s.pauseDeclineTs||0,
    agreedPauseAt:s.agreedPauseAt||0,
    agreedPausing:s.agreedPausing||0,
    speedIntent:s.speedIntent||null,
    speedDeclineTs:s.speedDeclineTs||0,
    releaseReq:s.releaseReq||null,
    rematch:s.rematch||null,
    sAuth:s.sAuth||seekerAuth||null,
    logS:(s.logS||[]).slice(0,100)
  };
}

// Low-level cloud write (mirrors to all connected MQTT brokers OR Firebase + BroadcastChannel)
function shareCacheBC(kind,k,v){
  if(!bc||!k||!v)return;
  try{
    const sz=JSON.stringify(v).length;
    if(sz<=260000)bc.postMessage({type:'cache',kind,k,v,from:CLIENT_ID});
  }catch{}
}
function writeSlot(slot,obj,force){
  if(!ROOM)return;
  const str=obj===null?'':JSON.stringify(obj);
  if(!force&&lastSentJson[slot]===str)return;
  lastSentJson[slot]=str;
  if(bc)try{bc.postMessage({type:'slot',slot,data:obj,role:ROLE,from:CLIENT_ID})}catch{}
  if(CLOUD_DB){
    fbWrite(slot,obj);
  }else{
    mqttWriteAll(slot,str);
  }
}
function publishTeamChatSlot(slot,obj,opts={}){
  if(!ROOM)return;
  const retain=opts.retain!==false;
  const str=obj===null?'':JSON.stringify(obj);
  if(bc)try{bc.postMessage({type:'slot',slot,data:obj,role:ROLE,from:CLIENT_ID,live:!!opts.live})}catch{}
  if(CLOUD_DB){
    if(slot.startsWith('chatmsg/')){
      const ch=slot.slice(8), mid=opts.msgId||('m'+utcNow().toString(36));
      fbWrite(`chat_msgs/${ch}/${mid}`,obj);
    }else if(!slot.startsWith('chat/')){
      fbWrite(slot,obj);
    }
  }else{
    if(retain){
      mqttWriteAll(slot,str);
    }else{
      for(const b of brokers){
        if(b.connected&&b.client)try{b.client.publish(topicOf(slot),str,{retain:false,qos:0})}catch{}
      }
    }
  }
}
function copyTeammateInviteUrl(btn){
  if(!ROOM)return;
  const isH=ROLE==='H';
  const page=isH?'hider.html':'seeker.html';
  const pin=isH?ensureHiderPin(false):SEEKER_PIN;
  if(!isH&&!seekerClaimed&&hasWebCrypto){
    window.alert('Click "Join as Seeker" to set a Seeker PIN first, then copy the teammate invite link so your co-Seeker joins your team unlocked.');
    return;
  }
  const qsOut=new URLSearchParams({room:ROOM});
  if(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)qsOut.set('db',CLOUD_DB);
  const url=new URL(page+'?'+qsOut.toString(),location.href).href+(pin?'#pin='+encodeURIComponent(pin):'');
  navigator.clipboard?.writeText(url).then(()=>{
    if(btn){
      const orig=btn.textContent;
      btn.textContent='Teammate link copied!';
      setTimeout(()=>{btn.textContent=orig},1800);
    }
  }).catch(()=>window.prompt(`Share this ${isH?'Hider':'Seeker'} Teammate link:`,url));
}
async function flushPendingTeamChat(){
  if(!teamChat||!pendingTeamChatEnc.length)return;
  const list=pendingTeamChatEnc.splice(0);
  for(const item of list){
    await teamChat.ingestSlot(item.slot,item.data,item.meta);
  }
}

function cloudPushHider(g,force){
  if(ROLE!=='H'||!ROOM||hiderLocked)return;
  const pub=buildPubDoc(g), hid=buildHiderDoc(g);
  writeSlot('pub',pub,force);
  if(g&&hasWebCrypto){
    const pin=ensureHiderPin(false);
    const seq=++hiderPushSeq;
    encryptHiderDoc(hid,pin).then(env=>{
      if(seq===hiderPushSeq&&!hiderLocked)writeSlot('hider',env,force);
    }).catch(e=>console.warn('Hider encrypt failed',e));
  }else{
    writeSlot('hider',hid,force);
  }
  if(g){
    const pJson=JSON.stringify(g.photos||[]);
    if(force||lastSentJson.photos!==pJson)writeSlot('photos',{gid:g.gid||g.hideStart,list:g.photos||[],updatedAt:utcNow(),by:CLIENT_ID},true);
  }else{
    writeSlot('photos',{cleared:true,ts:utcNow(),by:CLIENT_ID},true);
  }
}
function cloudPushSeeker(sdoc,force){
  if(ROLE!=='S'||!ROOM||seekerBlocked())return;
  const payload=buildSeekerDocPayload(sdoc);
  if(sdoc&&hasWebCrypto&&seekerPrivKey){
    const seq=++seekerPushSeq;
    signSeekerPayload(payload,seekerPrivKey).then(sig=>{
      if(seq===seekerPushSeq&&!seekerBlocked()){
        writeSlot('seeker',{...payload,sig},force);
      }
    }).catch(e=>console.warn('Seeker sign failed',e));
  }else if(sdoc&&!hasWebCrypto){
    writeSlot('seeker',payload,force);
  }
}
function cloudPushShade(sid,item,force){
  if(!ROOM||!sid||!item)return;
  knownShadeIds.add(sid);
  const slot='shade/'+sid;
  const payload={...item,sid,ts:item.ts||utcNow(),by:CLIENT_ID};
  const str=JSON.stringify(payload);
  if(!force&&lastSentJson[slot]===str)return;
  lastSentJson[slot]=str;
  if(bc)try{bc.postMessage({type:'slot',slot,data:payload,role:ROLE,from:CLIENT_ID})}catch{}
  if(CLOUD_DB){
    fbWrite(slot,payload);
  }else{
    mqttWriteAll(slot,str);
  }
}
function cloudPushAllShades(force){
  if(!ROOM||typeof getLocalShadeItems!=='function')return;
  const now=Date.now();
  if(!force&&now-lastShadeBulkPush<10000)return;
  lastShadeBulkPush=now;
  for(const{sid,item}of getLocalShadeItems()){
    cloudPushShade(sid,item,!!force);
  }
}
function cloudClearRoom(){
  if(ROLE!=='H'||!ROOM)return;
  const clr={cleared:true,ts:utcNow(),by:CLIENT_ID};
  writeSlot('pub',clr,true);
  writeSlot('hider',clr,true);
  writeSlot('seeker',clr,true);
  writeSlot('photos',clr,true);
  writeSlot('chat/all',clr,true);
  writeSlot('chat/team_H',clr,true);
  writeSlot('chat/team_S',clr,true);
  if(CLOUD_DB)fbWrite('chat_msgs',null);
  teamChat?.clearAllLocal();
  if(typeof clearShadeStorage==='function')clearShadeStorage();
  for(const slot of Object.keys(pendingWrites)){
    if(slot.startsWith('shade/'))delete pendingWrites[slot];
  }
  if(CLOUD_DB){
    fbWrite('shade',null);
  }else{
    for(const sid of knownShadeIds){
      const slot='shade/'+sid;
      delete lastSentJson[slot];
      for(const b of brokers)mqttWriteTo(b,slot,'');
    }
  }
  knownShadeIds.clear();
}

function notePartnerSeen(ts){
  partnerOnline=true;
  partnerSeenAt=Date.now();
  updateConnUi();
  syncLobby();
}

function dispatchSlot(slot,data,meta){
  if(data&&data.by===CLIENT_ID)return;
  if(slot==='presence'){
    if(!data||data.offline){
      partnerOnline=false;
      updateConnUi();syncLobby();return;
    }
    const alive=!!(data.ts&&(Math.abs(utcNow()-data.ts)<120000));
    partnerOnline=alive;
    if(alive)partnerSeenAt=Date.now();
    updateConnUi();syncLobby();
    return;
  }
  if(slot==='ping'){
    if(data&&data.from&&data.from!==ROLE){
      notePartnerSeen(data.ts);
      publishPresenceAll();
      // Immediately re-push current state so a newly connected partner syncs even if a broker lost retained data
      if(typeof onCloudReady==='function')onCloudReady(true);
    }
    return;
  }
  // Treat live (non-retained) or fresh partner state messages as proof partner is online!
  const isFromPartner=(ROLE==='H'&&slot==='seeker')||(ROLE==='S'&&(slot==='pub'||slot==='photos'));
  if(isFromPartner&&data&&!data.cleared&&((meta&&meta.live)||(data.updatedAt&&Math.abs(utcNow()-data.updatedAt)<95000))){
    notePartnerSeen(data.updatedAt);
  }
  if(slot==='pub'&&typeof onCloudPub==='function'){onCloudPub(data);if(ROLE==='S'&&!cloudChecked&&data&&!data.cleared)setTimeout(()=>{if(!cloudChecked)markCloudChecked()},250)}
  else if(slot==='hider'&&ROLE==='H')handleIncomingHiderSlot(data);
  else if(slot==='seeker')handleIncomingSeekerSlot(data);
  else if(slot==='photos'&&typeof onCloudPhotos==='function')onCloudPhotos(data);
  else if(slot==='shade'||slot.startsWith('shade/')){
    if(slot.startsWith('shade/'))knownShadeIds.add(slot.slice(6));
    else if(data?.sid)knownShadeIds.add(data.sid);
    if(typeof onCloudShade==='function')onCloudShade(data);
  }
  else if(slot.startsWith('member/')||slot.startsWith('chat/')||slot.startsWith('chatmsg/')){
    if(ROLE==='H'&&slot.includes('team_H')&&data?.enc===1&&(!HIDER_PIN||hiderLocked)){
      pendingTeamChatEnc.push({slot,data,meta:{retained:!(meta&&meta.live)}});
      return;
    }
    teamChat?.ingestSlot(slot,data,{retained:!(meta&&meta.live)});
    if(slot.startsWith('member/')){
      if(data?.team&&data.team!==ROLE&&data.online!==false)notePartnerSeen(data.ts);
      updateConnUi();syncLobby();
    }
  }
}

function markCloudChecked(){
  if(cloudChecked)return;
  cloudChecked=true;
  clearTimeout(cloudCheckTimer);
  updateConnUi();
  if(typeof onShadeCloudChecked==='function')onShadeCloudChecked();
  if(ROLE==='S')checkSeekerCloudUpgrade();
  if(typeof render==='function')render();
}

// =========================================================================
// Backend 1: Dual-Broker Zero-Config Cloud (HiveMQ + EMQX in parallel)
// =========================================================================
const topicOf=slot=>`${CLOUD_PREFIX}${ROOM}/${slot}`;

function mqttWriteTo(b,slot,str){
  if(!b?.connected||!b.client)return false;
  try{
    b.client.publish(topicOf(slot),str,{retain:true,qos:0});
    return true;
  }catch{return false}
}
function mqttWriteAll(slot,str){
  pendingWrites[slot]=str;
  let sent=0;
  for(const b of brokers){
    if(mqttWriteTo(b,slot,str))sent++;
  }
  if(sent===brokers.length&&sent>0)delete pendingWrites[slot];
}
function mqttFlushBroker(b){
  if(!b?.connected)return;
  for(const slot of Object.keys(pendingWrites)){
    mqttWriteTo(b,slot,pendingWrites[slot]);
  }
}
function mqttPublishPresenceOn(b){
  if(!b?.connected||!ROOM)return;
  try{
    b.client.publish(topicOf('presence/'+ROLE),JSON.stringify({ts:utcNow(),by:CLIENT_ID}),{retain:true,qos:0});
  }catch{}
}
function mqttSendPingOn(b){
  if(!b?.connected||!ROOM)return;
  try{
    b.client.publish(topicOf('ping'),JSON.stringify({from:ROLE,by:CLIENT_ID,ts:utcNow()}),{retain:false,qos:0});
  }catch{}
}
function publishPresenceAll(){
  if(!ROOM)return;
  if(bc)try{bc.postMessage({type:'presence',role:ROLE,ts:utcNow(),from:CLIENT_ID})}catch{}
  teamChat?.publishMember(true);
  if(CLOUD_DB){fbPublishPresence();return}
  for(const b of brokers)mqttPublishPresenceOn(b);
}

function initMqttCloud(){
  if(typeof window.mqtt?.connect!=='function'){
    setConn('Cloud library failed to load (local only)','wait','Check internet connection and refresh');
    markCloudChecked();
    return;
  }
  const other=ROLE==='H'?'S':'H';
  const chatTopics=[topicOf('member/+/+'),topicOf('chat/all'),topicOf('chatmsg/all'),topicOf('chat/team_'+ROLE),topicOf('chatmsg/team_'+ROLE)];
  const subTopics=ROLE==='H'
    ?[topicOf('hider'),topicOf('pub'),topicOf('seeker'),topicOf('photos'),topicOf('shade/+'),topicOf('presence/'+other),topicOf('ping'),...chatTopics]
    :[topicOf('pub'),topicOf('seeker'),topicOf('photos'),topicOf('shade/+'),topicOf('presence/'+other),topicOf('ping'),...chatTopics];

  brokers=CLOUD_BROKERS.map((cfg,idx)=>{
    const b={name:cfg.name,url:cfg.url,client:null,connected:false,syncTimer:null};
    const cid=`hsgb14-${ROLE}-${ROOM}-${CLIENT_ID}-${idx}`;
    const c=window.mqtt.connect(cfg.url,{
      clientId:cid,
      clean:true,
      connectTimeout:4500,
      reconnectPeriod:3000,
      keepalive:60,
      will:{topic:topicOf('presence/'+ROLE),payload:JSON.stringify({offline:true,ts:utcNow(),by:CLIENT_ID}),qos:0,retain:true}
    });
    b.client=c;
    c.on('connect',()=>{
      b.connected=true;
      updateConnUi();
      c.subscribe(subTopics,{qos:0},()=>{
        mqttPublishPresenceOn(b);
        mqttSendPingOn(b);
        // Wait 650ms for retained messages to arrive from this broker, then sync our state to it!
        clearTimeout(b.syncTimer);
        b.syncTimer=setTimeout(()=>{
          markCloudChecked();
          mqttFlushBroker(b);
          teamChat?.publishMember(true);
          teamChat?.pushAllHistory();
          if(typeof onCloudReady==='function')onCloudReady(true);
        },250);
      });
    });
    c.on('message',(topic,buf,packet)=>{
      const suffix=topic.slice((CLOUD_PREFIX+ROOM+'/').length);
      const raw=buf?buf.toString():'';
      const meta={live:!(packet&&packet.retain)};
      if(suffix==='presence/'+other){
        let d=null;try{d=raw?JSON.parse(raw):null}catch{}
        dispatchSlot('presence',d,meta);return;
      }
      if(!raw)return;
      try{dispatchSlot(suffix,JSON.parse(raw),meta)}catch{}
    });
    c.on('offline',()=>{b.connected=false;updateConnUi()});
    c.on('close',()=>{b.connected=false;updateConnUi()});
    c.on('error',()=>{b.connected=false;updateConnUi()});
    return b;
  });

  presenceTimer=setInterval(publishPresenceAll,25000);
  const bye=()=>{
    const off=JSON.stringify({offline:true,ts:utcNow(),by:CLIENT_ID});
    for(const b of brokers){
      if(b.connected&&b.client)try{b.client.publish(topicOf('presence/'+ROLE),off,{retain:true,qos:0})}catch{}
    }
  };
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
  const slots=ROLE==='H'?['hider','pub','seeker','photos','shade','member','chat_msgs/all','chat_msgs/team_H','presence/'+other]:['pub','seeker','photos','shade','member','chat_msgs/all','chat_msgs/team_S','presence/'+other];
  let anyOk=false;
  await Promise.all(slots.map(async s=>{
    try{
      const r=await fetch(fbUrl(s),{cache:'no-store'});
      if(!r.ok)return;
      anyOk=true;
      const d=await r.json();
      if(s.startsWith('presence/'))dispatchSlot('presence',d);
      else if(s==='shade'&&d&&typeof d==='object'){
        for(const[sid,item]of Object.entries(d)){
          if(item&&typeof item==='object')dispatchSlot('shade/'+sid,item);
        }
      }else if(s==='member'&&d&&typeof d==='object'){
        for(const[tm,grp]of Object.entries(d)){
          if(grp&&typeof grp==='object')for(const[cid,m]of Object.entries(grp))if(m)dispatchSlot(`member/${tm}/${cid}`,m);
        }
      }else if(s.startsWith('chat_msgs/')&&d&&typeof d==='object'){
        const ch=s.slice(10);
        for(const item of Object.values(d))if(item)dispatchSlot('chat/'+ch,item);
      }else if(d)dispatchSlot(s,d);
    }catch{}
  }));
  fbConnected=anyOk;
  markCloudChecked();
  if(anyOk){
    await fbFlush();
    if(typeof onCloudReady==='function')onCloudReady(false);
  }
}
function fbPublishPresence(){
  if(!CLOUD_DB||!ROOM)return;
  fetch(fbUrl('presence/'+ROLE),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({ts:utcNow(),by:CLIENT_ID})}).catch(()=>{});
}
function fbWatchSlot(slot){
  try{
    const es=new EventSource(fbUrl(slot));
    const handle=e=>{
      fbConnected=true;updateConnUi();
      try{
        const msg=JSON.parse(e.data);
        if(msg&&msg.path==='/'&&msg.data!==undefined){
          if(slot.startsWith('presence/'))dispatchSlot('presence',msg.data,{live:true});
          else if(slot==='shade'&&msg.data&&typeof msg.data==='object'){
            for(const[sid,item]of Object.entries(msg.data)){
              if(item&&typeof item==='object')dispatchSlot('shade/'+sid,item,{live:true});
            }
          }else if(msg.data)dispatchSlot(slot,msg.data,{live:true});
        }else if(msg&&msg.path&&msg.path!=='/'){
          if(slot==='shade'&&msg.data&&typeof msg.data==='object'){
            const sid=msg.path.replace(/^\/+/,'').split('/')[0];
            if(sid&&msg.data.k)dispatchSlot('shade/'+sid,msg.data,{live:true});
            else fetch(fbUrl('shade/'+sid),{cache:'no-store'}).then(r=>r.json()).then(d=>{if(d)dispatchSlot('shade/'+sid,d,{live:true})}).catch(()=>{});
          }else{
            fetch(fbUrl(slot),{cache:'no-store'}).then(r=>r.json()).then(d=>{
              if(slot.startsWith('presence/'))dispatchSlot('presence',d,{live:true});
              else if(d)dispatchSlot(slot,d,{live:true});
            }).catch(()=>{});
          }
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
  const slots=ROLE==='H'?['hider','pub','seeker','photos','shade','member','chat_msgs/all','chat_msgs/team_H','presence/'+other]:['pub','seeker','photos','shade','member','chat_msgs/all','chat_msgs/team_S','presence/'+other];
  fbFetchAll().then(()=>{
    fbPublishPresence();
    slots.forEach(fbWatchSlot);
  });
  fbPollTimer=setInterval(()=>fbFetchAll(),12000);
  presenceTimer=setInterval(fbPublishPresence,25000);
}

// =========================================================================
// Public Init, Wake-Up & Manual Force Sync
// =========================================================================
function wakeCloud(forcePush){
  if(!ROOM)return;
  if(bc)try{bc.postMessage({type:'probe',role:ROLE,from:CLIENT_ID})}catch{}
  if(CLOUD_DB){
    fbFetchAll().then(()=>{if(forcePush&&typeof onCloudReady==='function')onCloudReady(true)});
  }else{
    for(const b of brokers){
      if(!b.connected&&b.client){try{b.client.reconnect()}catch{}}
      else if(b.connected){
        mqttPublishPresenceOn(b);
        mqttSendPingOn(b);
        mqttFlushBroker(b);
      }
    }
    if(forcePush&&typeof onCloudReady==='function')onCloudReady(true);
  }
  updateConnUi();
  if(typeof tick==='function')tick();
}

function initNet(){
  if($('roomCode'))$('roomCode').textContent=ROOM||'—';
  if($('conn')){
    $('conn').style.cursor='pointer';
    $('conn').onclick=()=>{setConn('Syncing…','wait',brokerTip());wakeCloud(true)};
  }
  if($('copyLink'))$('copyLink').onclick=()=>{
    const qsOut=new URLSearchParams({room:ROOM});
    if(CLOUD_DB&&CLOUD_DB!==DEFAULT_CLOUD_DB)qsOut.set('db',CLOUD_DB);
    const url=new URL('seeker.html?'+qsOut.toString(),location.href).href;
    navigator.clipboard?.writeText(url).then(()=>{
      const b=$('copyLink');b.textContent='Copied!';setTimeout(()=>b.textContent='Copy link',1800);
    }).catch(()=>window.prompt('Share this Seeker link:',url));
  };
  if($('copyMateLink'))$('copyMateLink').onclick=()=>copyTeammateInviteUrl($('copyMateLink'));
  if($('pinBtn')){updatePinBtn();$('pinBtn').onclick=openPinDialog}
  if(typeof createTeamChat==='function'&&ROOM){
    teamChat=createTeamChat({
      room:ROOM,game:'hs',team:ROLE,otherTeam:ROLE==='H'?'S':'H',clientId:CLIENT_ID,
      defaultName:ROLE==='H'?(roomMeta.host||'Hider'):'Seeker',
      teamLabel:t=>t==='H'?'Hider Team':'Seeker Team',
      teamColor:t=>t==='H'?'#c8102e':'#007a78',
      formatTime:ts=>uk(ts).replace(/^[A-Za-z]+,\s*/,''),
      isLocked:()=>ROLE==='H'?hiderLocked:seekerBlocked(),
      isTeamEncrypted:()=>ROLE==='H'&&hasWebCrypto&&!!HIDER_PIN,
      encryptTeam:ROLE==='H'&&hasWebCrypto?async obj=>encryptHiderDoc(obj,ensureHiderPin(false)):null,
      decryptTeam:ROLE==='H'&&hasWebCrypto?async env=>decryptHiderEnvelope(env,HIDER_PIN):null,
      publish:publishTeamChatSlot,
      copyTeammateInvite:copyTeammateInviteUrl,
      onRosterChange:()=>{updateConnUi();syncLobby();if(typeof render==='function'&&G)render()},
      onNameChange:n=>{if(ROLE==='H'&&n){roomMeta.host=n;try{if(META_KEY)localStorage.setItem(META_KEY,JSON.stringify(roomMeta))}catch{};syncLobby()}}
    });
  }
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
  if(!ROOM){setConn('No room','wait','');markCloudChecked();return}
  if(ROLE==='H'){try{localStorage.setItem('hideseek6_last_room',ROOM)}catch{}}
  else{try{localStorage.setItem('hideseek6_last_seeker_room',ROOM)}catch{}}

  // Same-PC instant tab sync with probe + presence handshake
  if(typeof BroadcastChannel==='function'){
    bc=new BroadcastChannel('hsgb-v13-'+ROOM);
    bc.onmessage=e=>{
      const d=e.data;
      if(!d||d.from===CLIENT_ID)return;
      if(d.role&&d.role!==ROLE){localPartnerSeenAt=Date.now();updateConnUi();syncLobby()}
      if(d.type==='probe'){
        try{bc.postMessage({type:'presence',role:ROLE,ts:utcNow(),from:CLIENT_ID})}catch{}
        teamChat?.publishMember(true);
        teamChat?.pushAllHistory();
        if(typeof onCloudReady==='function')onCloudReady(true);
        return;
      }
      if(d.type==='presence'){
        if(d.role&&d.role!==ROLE){localPartnerSeenAt=Date.now();notePartnerSeen(d.ts)}
        return;
      }
      if(d.type==='cache'){
        if(d.kind==='osm'&&d.k&&Array.isArray(d.v)&&typeof osmCache!=='undefined'){
          osmCache.set(d.k,Promise.resolve(d.v));
          if(typeof osmWriteStore==='function')osmWriteStore(d.k,d.v);
        }else if(d.kind==='nom'&&d.k&&Array.isArray(d.v)&&typeof nomCache!=='undefined'){
          nomCache.set(d.k,Promise.resolve(d.v));
          if(typeof nomWriteStore==='function')nomWriteStore(d.k,d.v);
        }
        return;
      }
      if(d.type==='slot')dispatchSlot(d.slot,d.data,{live:d.live!==false});
    };
    try{bc.postMessage({type:'probe',role:ROLE,from:CLIENT_ID})}catch{}
  }

  // Public lobby listing (Hider)
  if(ROLE==='H'&&typeof hostLobby==='function'){
    lobbyHost=hostLobby(ROOM,()=>({
      open:!!roomMeta.pub&&!isPartnerLive()&&!G?.over&&!G?.paused&&!G?.pausing,
      host:roomMeta.host||'Hider',
      note:roomMeta.note||'',
      mode:typeof gameMode==='function'?gameMode():'GB',
      phase:G?(G.phase==='carry'?'carry':G.phase==='hide'?'hide':'seek'):'waiting',
      hideEnd:G&&G.phase==='hide'?G.hideStart+hideDurMs():0,
      createdAt:roomMeta.createdAt
    }));
  }

  setConn(CLOUD_DB?'Connecting to Firebase…':'Connecting to cloud…','wait',brokerTip());
  cloudCheckTimer=setTimeout(markCloudChecked,1800);
  if(CLOUD_DB)initFirebaseCloud();
  else initMqttCloud();

  setInterval(updateConnUi,8000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeCloud(false)});
  window.addEventListener('online',()=>wakeCloud(true));
  window.addEventListener('pageshow',()=>wakeCloud(false));
}
