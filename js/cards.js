// The 100-card hider deck: 55 time bonuses, 21 power-ups and time traps,
// and 24 official Jet Lag Hide + Seek (Base Pack + Vol. 1 Expansion) curses — all browser-enforced with official casting costs & time limits.
// curse: [name, casting cost, effect, options]
const CURSES=[
 ['Drained Brain',{hand:1},'Ban three questions from different categories for the rest of the run (cannot ban a currently pending question).',{ban:1}],
 ['Gambler’s Feet',{die:[2,4,6]},'For 60 min, roll a die before walking; caps each walk to 50 m × roll.',{mins:60}],
 ['Jammed Door',{cards:2},'For 3 h, roll two dice before boarding any train, tube, ferry or bus; under 7, blocked from boarding for 15 min.',{mins:180}],
 ['Hidden Hangman',{cards:2},'Beat the hider at 5-letter hangman before asking or boarding (7 wrong = loss & 10 min wait; clears after 3 losses + 10 min).',{block:'both',hangman:1}],
 ['Unguided Tourist',{off:1},'Hider picks a spot within 500 m of you and sends a Street View photo. Walk within 40 m of that spot before using transport or asking.',{block:'both',tourist:1}],
 ['Impenetrable Fog',{die:[1,3,5]},'For 60 min, at every street junction you must roll a die to choose which street direction to walk next.',{mins:60,fog:1}],
 ['Express Route',{mins:15},'Stay on your train: no getting off for 30 min or until the line ends, whichever is sooner.',{express:1}],
 ['Gilded Inquiry',{free:1},'The hider secretly picks a question. If it is asked, it is automatically vetoed and the hider draws & keeps 3 new cards.',{}],
 ['Prosperous Home',{mins:20},'Expand the radius of your hiding zone by 50% (2 km to 3 km).',{zone:1.5}],
 ['Rewind',{lastEndgame:1},'The seeker must ask their next question from within 300 m of where their last question was asked.',{block:'ask',rewind:1}],
 ['Overflowing Chalice',{cards:1},'For the next 3 questions the seeker asks, the hider draws 1 extra card (still keeps the normal amount).',{chalice:3}],
 ['Spotty Memory',{bonus:1},'A die roll disables one question category until a question is asked, then re-rolls a new disabled category for the rest of the run.',{spotty:1}],
 ['U-Turn',{wrongWay:1},'The seeker must disembark their current transit at the very next stop (must have onward service within 1 hour).',{uturn:1}],
 ['Bridge Troll',{farFromHider:48},'The seeker must ask their next question from under / within 80 m of a mapped bridge.',{block:'ask',bridge:1}],
 ['Urban Explorer',{cards:2},'For the rest of the run, the seeker cannot ask questions while on transit or within 150 m of a rail/metro station.',{urban:1}],
 ['Freewheeler',{farFromHider:80},'The seeker’s next 3 questions must be asked while aboard moving transit.',{freewheel:3}],
 ['Chasm',{cardType:'random'},'For the next 3 questions the seeker asks, roll a die; on 1–4, that question is automatically randomized within its category.',{chasm:3}],
 ['Void',{cardType:'veto'},'For the next 3 questions the seeker asks, roll a die; on 1–4, that question is automatically vetoed (no answer or reward).',{voidLeft:3}],
 ['Mediocre Travel Agent',{off:1},'Hider picks a spot within 800 m (further from the hider). Walk within 50 m and stay there for 10 min before asking another question.',{block:'ask',mta:1}],
 ['Endless Tumble',{die:[5,6]},'Roll a die and land a 5 or 6 before asking (3 min cooldown after each missed attempt).',{block:'ask',tumble:1}],
 ['Right Turn',{cards:1},'For 60 min, you may only turn right at street junctions (left turns blocked; +50% walking detour penalty).',{mins:60,rightTurn:1}],
 ['Long Shot',{nearHider:80},'Seeker has 5 min to submit 1 guess of the hider’s hiding station/port. If wrong or time expires, seeker is frozen for 45 min.',{longshot:1}],
 ['Grass-Toucher',{offStreet:75},'The seeker’s next question must be asked at least 75 m (250 ft) away from any named street.',{block:'ask',grass:1}],
 ['Empty Mind',{noDraws:1},'Immediately search the remaining deck and choose any 3 cards to add to your hand. You cannot draw cards from questions for the rest of the round.',{emptyMind:3}]
];
const CAT_LIST=['Matching','Measuring','Radar','Thermometer','Photo','Tentacle'];
const VALID_CURSES=new Set(CURSES.map(c=>c[0]));
const LEGACY_CURSE_MAP={
  'Egg Partner':'Overflowing Chalice',
  'Bird Guide':'Spotty Memory',
  'Cairn':'U-Turn',
  'Water Weight':'Bridge Troll',
  'Zipped Lip':'Urban Explorer',
  'Archaeologist':'Freewheeler',
  'Hide-and-Seek-Ception':'Chasm',
  'Passenger Princess':'Void',
  'Pong Champion':'Mediocre Travel Agent',
  'Queue':'Long Shot',
  'Quill':'Grass-Toucher',
  'Seabird':'Empty Mind'
};
// Automatically upgrades any saved game started in an older version so removed physical curses
// (like Queue, Egg Partner, Cairn, etc.) are replaced 1-to-1 with enforceable curses across hand/deck/draw/discard/active.
function migrateLegacyCurses(g){
  if(!g||g.mode==='CH'||g.mode==='JP'||g.mode==='NYC')return false;
  let changed=false;
  const piles=[g.hand,g.deck,g.discard,g.draw?.cards,...(g.drawQueue||[]).map(q=>q?.cards)].filter(Array.isArray);
  const used=new Set();
  for(const list of piles)for(const c of list)if(c?.k==='curse'&&VALID_CURSES.has(c.v))used.add(c.v);
  const pickReplacement=oldName=>{
    const mapped=LEGACY_CURSE_MAP[oldName];
    if(mapped&&VALID_CURSES.has(mapped)&&!used.has(mapped)){used.add(mapped);return mapped}
    const unused=CURSES.find(x=>!used.has(x[0]))?.[0];
    if(unused){used.add(unused);return unused}
    return mapped&&VALID_CURSES.has(mapped)?mapped:CURSES[0][0];
  };
  const fixCard=c=>{
    if(c?.k==='curse'&&!VALID_CURSES.has(c.v)){
      c.v=pickReplacement(c.v);
      changed=true;
    }
  };
  for(const list of piles)for(const c of list)fixCard(c);
  if(g.pay?.card)fixCard(g.pay.card);
  if(Array.isArray(g.curses)){
    const before=g.curses.length;
    g.curses=g.curses.filter(c=>c&&VALID_CURSES.has(c.name));
    if(g.curses.length!==before)changed=true;
  }
  return changed;
}
const POWER={veto:'Veto Question',random:'Randomize Question',swap:'Discard & Draw',expand:'Expand Hand',dup:'Duplicate',move:'Move',trap:'Time Trap'};
const cardName=c=>c.k==='bonus'?`+${c.v} min`:c.k==='pct'?`+${c.v}% time`:c.k==='curse'?'Curse: '+c.v:c.k==='swap'?`Discard ${c.v}, Draw ${c.v+1}`:c.k==='expand'?`Expand Hand +${c.v}, Draw 1`:POWER[c.k];
const activeCurses=()=>typeof isNYC==='function'&&isNYC()&&typeof NYC_CURSES!=='undefined'?NYC_CURSES:typeof isJP==='function'&&isJP()&&typeof JP_CURSES!=='undefined'?JP_CURSES:CURSES;
const isPower=c=>!!POWER[c.k]&&c.k!=='trap';
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function newDeck(modeOverride){
  const m=modeOverride||(typeof gameMode==='function'?gameMode():'GB');
  if(m==='NYC'&&typeof newNycDeck==='function')return newNycDeck();
  if(m==='JP'&&typeof newJpDeck==='function')return newJpDeck();
  const d=[], add=(n,c)=>{while(n--)d.push({...c})};
  for(const[n,v]of[[22,5],[12,10],[7,15],[2,20],[2,30]])add(n,{k:'bonus',v});
  for(const[n,v]of[[4,5],[4,10],[2,15]])add(n,{k:'pct',v});
  add(3,{k:'veto'});add(3,{k:'random'});add(3,{k:'swap',v:1});add(2,{k:'swap',v:2});add(2,{k:'expand',v:1});add(1,{k:'dup'});add(1,{k:'move'});
  add(2,{k:'swap',v:3});add(1,{k:'expand',v:2});add(3,{k:'trap'});
  CURSES.forEach(c=>add(1,{k:'curse',v:c[0]}));
  return shuffle(d);
}
function take(n){
  const out=[];
  while(n--){if(!G.deck.length)G.deck=shuffle(G.discard.splice(0));if(G.deck.length)out.push(G.deck.pop())}
  return out;
}
const curses=()=>(G?.curses||[]).filter(c=>!c.until||c.until>nowMs());
const isFrozen=()=>curses().some(c=>c.frozenUntil&&c.frozenUntil>nowMs());
function seekerAtStation(sp){
  if(!sp)return false;
  const stFn=typeof activeStationOf==='function'?activeStationOf:station;
  if(km(sp,stFn(sp).ll)<=0.15)return true;
  if(!(typeof isCH==='function'&&isCH())&&!(typeof isJP==='function'&&isJP())&&!(typeof isNYC==='function'&&isNYC())&&typeof METROS!=='undefined'&&METROS.some(m=>km(sp,m.ll)<=0.15))return true;
  const pts=typeof activePorts==='function'?activePorts():(typeof PORTS!=='undefined'?PORTS:[]);
  if(pts.some(pt=>km(sp,pt.ll)<=0.15))return true;
  return false;
}
function askBlockReason(){
  if(!G)return'';
  const now=nowMs(), sp=G.p?.S?where(G.p.S):null, tr=G.p?.S?.trip;
  const onTransit=!!(tr&&!tr.walk&&now>=(tr.dep||0));
  for(const c of curses()){
    if(c.frozenUntil&&c.frozenUntil>now)return`${c.name}: frozen until ${uk(c.frozenUntil)}.`;
    if(c.block==='both')return`Blocked by Curse of the ${c.name} — clear it first.`;
    if(c.rewind){
      if(G.last&&(!sp||km(sp,G.last)>0.3))return'Rewind: return within 300 m of where your last question was asked to ask again.';
      continue;
    }
    if(c.bridge){
      if(!c.bridgeOk||!c.bridgeAt||!sp||km(sp,c.bridgeAt)>0.1)return'Bridge Troll: move within 80 m of a mapped bridge and verify below to ask.';
      continue;
    }
    if(c.grass){
      if(!c.grassOk||!c.grassAt||!sp||km(sp,c.grassAt)>0.06)return'Grass-Toucher: move at least 75 m away from any named street and verify below to ask.';
      continue;
    }
    if(c.osmCurse){
      const tol=(c.osmCurse.rad||100)/1000+0.04;
      if(!c.osmOk||!c.osmAt||!sp||km(sp,c.osmAt)>tol)return`${c.name}: move within ${c.osmCurse.rad} m of a ${c.osmCurse.label} and verify below to ask.`;
      continue;
    }
    if(c.swissClock)return'Swiss Clock Curse: complete the 15.0 s (±0.5 s) blind clap stopwatch below to ask.';
    if(c.williamTell)return'William Tell Curse: hit the 3 m apple target below to ask.';
    if(c.swissCheese)return'Swiss Cheese Curse: plug all 6 holes in the cheese puzzle below to continue.';
    if(c.walkMin)return`${c.name}: complete a single continuous walk of at least ${Math.round(c.walkMin*1000)} m before asking.`;
    if(c.census)return'Census Taker: visit a town/city hall within 1 mi (1.6 km) and estimate its population below to ask.';
    if(c.ransom)return`Ransom Note: unscramble the 6-letter ${typeof isNYC==='function'&&isNYC()?'NYC':typeof isJP==='function'&&isJP()?'Japanese':'Swiss'} transit word below to ask.`;
    if(c.block==='ask')return`Blocked by Curse of the ${c.name} — clear it first.`;
    if(c.urban&&(onTransit||seekerAtStation(sp)))return'Urban Explorer: leave transit and move >150 m from any rail/metro station to ask.';
    if(c.freewheel>0&&!onTransit)return`Freewheeler: board moving transit to ask (${c.freewheel} question${c.freewheel===1?'':'s'} left).`;
  }
  return'';
}
const blocked=kind=>{
  if(kind==='walk')return isFrozen();
  if(kind==='ask')return!!askBlockReason();
  if(kind==='board')return isFrozen()||curses().some(c=>c.block==='board'||c.block==='both')||(G?.jam||0)>nowMs();
  return false;
};
const bonusMinutes=el=>typeof isCH==='function'&&isCH()?Math.round((G.shopMins||0)+(G.trapMins||0)+(G.curseMins||0)):Math.round(G.hand.reduce((n,c)=>n+(c.k==='bonus'?c.v:c.k==='pct'?el*c.v/6e6:0),(G.trapMins||0)+(G.curseMins||0)));
const die=()=>1+(Math.random()*6|0);

// Offline-safe deterministic hash for Hidden Hangman, Long Shot & Unguided Tourist (never leaks secrets in pub!)
function hangHash(salt,pos,ch){
  const s=`${salt}|${pos}|${String(ch||'').toUpperCase()}|hsgb13`;
  let h=2166136261;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return(h>>>0).toString(36);
}
// Grid-cell hashing for Unguided Tourist (~28 m cells; 3x3 neighborhood = ~42 m detection with zero plaintext coords in pub)
const UT_DLAT=0.00025, UT_DLON=0.00042;
function touristCellKey(ll){
  return `${Math.round(ll[0]/UT_DLAT)},${Math.round(ll[1]/UT_DLON)}`;
}
function touristTargetCells(cid,ll){
  if(!ll)return[];
  const cy=Math.round(ll[0]/UT_DLAT), cx=Math.round(ll[1]/UT_DLON), out=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)out.push(hangHash(cid,77,`${cy+dy},${cx+dx}`));
  return out;
}
function touristHit(c,sp){
  if(!c?.tourist||!sp)return false;
  if(c.target)return km(sp,c.target)<=0.04;
  if(c.targetCells?.length)return c.targetCells.includes(hangHash(c.cid||c.name,77,touristCellKey(sp)));
  return false;
}
const normPlace=s=>String(s||'').toLowerCase().replace(/\b(station|rail|underground|metro|tram|subway|ferry|port|pier|harbour|terminal)\b/g,'').replace(/[^a-z0-9]/g,'');
function longshotHashesForZone(cid,z){
  const vals=new Set();
  if(z?.c)vals.add(String(z.c).toLowerCase().replace(/[^a-z0-9]/g,''));
  if(z?.name){
    vals.add(normPlace(z.name));
    vals.add(String(z.name).toLowerCase().replace(/[^a-z0-9]/g,''));
  }
  return[...vals].filter(Boolean).map(v=>hangHash(cid,99,v));
}
function hangMasked(c){
  const g=c.hang, salt=g.salt||c.cid||c.name;
  if(g.word)return[...g.word].map(ch=>(g.guessed||[]).includes(ch)?ch:'_').join(' ');
  const hashes=g.hashes||[];
  return hashes.map((h,pos)=>{
    for(const ch of (g.guessed||[]))if(hangHash(salt,pos,ch)===h)return ch;
    return'_';
  }).join(' ');
}

// In-game dice roller modal (auto-recovers if dialog dismissed unexpectedly)
const DIE_FACES=['','⚀','⚁','⚂','⚃','⚄','⚅'];
const HANG_WORDS=['TRAIN','TRACK','METRO','CROSS','DOVER','WALES','FERRY','GUARD','STEAM','RIVER','COAST','SHORE','ABBEY','MANOR','TOWER','LODGE','MOORS','DOWNS','HEATH','CHASE','GREEN','FIELD','BROOK','CREEK','HAVEN','QUAYS','WHARF','PLAZA','CLOCK','BELLS','CROWN','ROYAL','NORTH','SOUTH','GLENS','LOCHS','FIRTH','ISLES','DEPOT','RAILS'];
const randomWord=()=>HANG_WORDS[Math.random()*HANG_WORDS.length|0];
let diceBusy=false;
const dieHtml=(v,spin='')=>`<div class="die${spin?' spin':''}"><span class="pip">${v?DIE_FACES[v]:'?'}</span><span class="num">${v||'—'}</span></div>`;
function rollDice(count,title,desc,evaluate,opts={}){
  const d=$('diceDlg');
  if(!d)return Promise.resolve(null);
  if(diceBusy&&!d.open)diceBusy=false;
  if(diceBusy)return Promise.resolve(null);
  diceBusy=true;
  return new Promise(resolve=>{
    let result=null, timer=null, done=false;
    const finish=val=>{
      if(done)return;done=true;
      if(timer)clearInterval(timer);
      diceBusy=false;d.oncancel=null;d.onclose=null;
      if(d.open)try{d.close()}catch{}
      resolve(val);
    };
    const extraHtml=opts.extraHtml||'';
    d.innerHTML=`<h2>${esc(title)}</h2><p class="mut">${esc(desc)}</p>${extraHtml}<div class="dice-row" id="dRow">${Array.from({length:count},()=>dieHtml(0)).join('')}</div><p class="dice-res" id="dRes"></p><div class="dice-act"><button id="dRoll">Roll ${count===1?'die':count+' dice'}</button>${opts.cancel?'<button id="dCancel">Cancel</button>':''}</div>`;
    const row=$('dRow'), resEl=$('dRes'), act=d.querySelector('.dice-act');
    d.oncancel=e=>{e.preventDefault();if(result)finish(result);else if(opts.cancel)finish(null)};
    d.onclose=()=>{if(!done)finish(result||null)};
    if($('dCancel'))$('dCancel').onclick=()=>finish(null);
    $('dRoll').onclick=()=>{
      $('dRoll').disabled=true;if($('dCancel'))$('dCancel').disabled=true;
      let step=0;
      timer=setInterval(()=>{
        const tmp=Array.from({length:count},die);
        row.innerHTML=tmp.map(v=>dieHtml(v,true)).join('');
        if(++step>=8){
          clearInterval(timer);timer=null;
          const rolls=Array.from({length:count},die), total=rolls.reduce((a,b)=>a+b,0);
          result={rolls,total};
          row.innerHTML=rolls.map(v=>dieHtml(v,false)).join('');
          const [msg,cls]=evaluate?evaluate(total,rolls):[`Rolled ${rolls.join(' + ')}${count>1?' = '+total:''}.`,''];
          resEl.textContent=msg;resEl.className='dice-res'+(cls?' '+cls:'');
          act.innerHTML='<button id="dOk">Continue</button>';
          $('dOk').onclick=()=>finish(result);
          $('dOk').focus();
        }
      },55);
    };
    d.showModal();
    $('dRoll').focus();
  });
}
function openFreeDice(){
  const d=$('diceDlg');
  if(!d)return;
  if(diceBusy&&!d.open)diceBusy=false;
  if(diceBusy)return;
  diceBusy=true;
  let timer=null;
  const hist=[];
  const close=()=>{if(timer)clearInterval(timer);diceBusy=false;d.oncancel=null;d.onclose=null;if(d.open)try{d.close()}catch{}};
  d.innerHTML=`<h2>In-game dice</h2><p class="mut">Roll 1 or 2 six-sided dice anytime.</p><div class="dice-row" id="dRow">${dieHtml(0)}</div><p class="dice-res" id="dRes"></p><div class="dice-act"><button id="r1">Roll 1 die</button><button id="r2">Roll 2 dice</button><button id="dClose">Close</button></div><p class="mut" id="dHist"></p>`;
  const row=$('dRow'), resEl=$('dRes'), histEl=$('dHist');
  const go=n=>{
    if(timer)clearInterval(timer);
    let step=0;
    timer=setInterval(()=>{
      const tmp=Array.from({length:n},die);
      row.innerHTML=tmp.map(v=>dieHtml(v,true)).join('');
      if(++step>=7){
        clearInterval(timer);timer=null;
        const rolls=Array.from({length:n},die), total=rolls.reduce((a,b)=>a+b,0);
        row.innerHTML=rolls.map(v=>dieHtml(v,false)).join('');
        resEl.textContent=n===1?`Rolled ${total}`:`Rolled ${rolls[0]} + ${rolls[1]} = ${total}`;
        resEl.className='dice-res';
        hist.unshift(n===1?String(total):`${rolls[0]}+${rolls[1]}=${total}`);
        histEl.textContent='Recent: '+hist.slice(0,8).join(', ');
      }
    },50);
  };
  $('r1').onclick=()=>go(1);
  $('r2').onclick=()=>go(2);
  $('dClose').onclick=close;
  d.oncancel=e=>{e.preventDefault();close()};
  d.onclose=close;
  d.showModal();
}
async function checkJammedDoor(service){
  if((G.jam||0)>nowMs()){window.alert(`Jammed Door: blocked from boarding until ${uk(G.jam)}.`);return false}
  const jamC=curses().find(c=>c.name==='Jammed Door');
  if(!jamC)return true;
  const jMins=jamC.jamMins||15;
  const res=await rollDice(2,'Curse of the Jammed Door',`Roll 2 dice before boarding${service?' '+service:''}. You need 7 or higher; under 7 blocks boarding for ${jMins} min.`,
    (total,rolls)=>total>=7?[`Rolled ${rolls[0]} + ${rolls[1]} = ${total} — Door opens!`,'ok']:[`Rolled ${rolls[0]} + ${rolls[1]} = ${total} — Door jammed! Wait ${jMins} min.`,'bad']);
  if(!res)return false;
  const msg=`Jammed Door (${service||'boarding'}): rolled ${res.rolls[0]} + ${res.rolls[1]} = ${res.total}.`;
  if(res.total<7){
    const until=utcNow()+jMins*60000;
    if(ROLE==='S'){
      seekerMutate(s=>{s.jam=until},msg);
    }else{
      G.jam=until;log(msg);render();
    }
    return false;
  }
  if(ROLE==='S')seekerMutate(null,msg);else log(msg);
  return true;
}

// Compass & geometry helpers for Impenetrable Fog & Right Turn
function bearingDeg(a,b){
  const k=Math.cos(a[0]*Math.PI/180), dy=b[0]-a[0], dx=(b[1]-a[1])*k;
  return(Math.atan2(dx,dy)*180/Math.PI+360)%360;
}
function compassName(deg){
  const dirs=['North','NE','East','SE','South','SW','West','NW'];
  return dirs[Math.round(((deg%360)+360)%360/45)%8];
}
function destPoint(ll,deg,distKm){
  const rad=deg*Math.PI/180, k=Math.max(0.2,Math.cos(ll[0]*Math.PI/180));
  return[+(ll[0]+(distKm/111.32)*Math.cos(rad)).toFixed(5),+(ll[1]+(distKm/(111.32*k))*Math.sin(rad)).toFixed(5)];
}
// Point ~backKm behind the current position along a timed path (for accurate walking heading)
function approachPoint(path,upToMs,backKm=0.025){
  if(!path?.length)return null;
  const tNow=upToMs||path.at(-1).t;
  const pts=[];
  for(let i=0;i<path.length;i++){
    const pt=path[i];
    if(pt.t<=tNow)pts.push(pt.ll);
    else{
      if(i>0&&path[i-1].t<tNow){
        const a=path[i-1], f=(tNow-a.t)/(pt.t-a.t);
        pts.push([a.ll[0]+(pt.ll[0]-a.ll[0])*f,a.ll[1]+(pt.ll[1]-a.ll[1])*f]);
      }
      break;
    }
  }
  if(pts.length<2)return null;
  let dist=0;
  for(let i=pts.length-1;i>0;i--){
    const seg=km(pts[i-1],pts[i]);
    if(dist+seg>=backKm){
      const need=backKm-dist, f=seg?need/seg:0;
      return[pts[i][0]+(pts[i-1][0]-pts[i][0])*f,pts[i][1]+(pts[i-1][1]-pts[i][1])*f];
    }
    dist+=seg;
  }
  return dist>=0.005?pts[0]:null;
}
function rightTurnBlocked(from,pos,to){
  if(!from||!pos||!to||km(from,pos)<0.005||km(pos,to)<0.005)return false;
  const bIn=bearingDeg(from,pos), bOut=bearingDeg(pos,to);
  let diff=((bOut-bIn+540)%360)-180; // positive = right turn, negative = left turn
  return diff<-35&&diff>-150;
}
// Checks BOTH the initial turn from the Seeker's current walking heading AND every turn along the planned walking polyline.
// Returns {deg, at, atStart} for the sharpest left turn (-35° to -150°; 180° U-turns allowed), or null if valid.
function detectLeftTurn(way,approach){
  if(!way||way.length<2)return null;
  let pts=way.filter(Boolean);
  // Ignore tiny (<10 m) off-road snap stubs at start/end of a routed street polyline
  if(pts.length>=4&&km(pts[0],pts[1])<0.010)pts=pts.slice(1);
  if(pts.length>=4&&km(pts[pts.length-2],pts[pts.length-1])<0.010)pts=pts.slice(0,-1);
  const clean=[pts[0]];
  for(let i=1;i<pts.length;i++)if(km(clean.at(-1),pts[i])>=0.001)clean.push(pts[i]);
  if(clean.length<2)return null;
  let hasApp=false;
  if(approach&&km(approach,clean[0])>=0.006){
    clean.unshift(approach);
    hasApp=true;
  }
  const cum=[0];
  for(let i=1;i<clean.length;i++)cum.push(cum[i-1]+km(clean[i-1],clean[i]));
  const total=cum.at(-1);
  if(total<0.010)return null;
  const atDist=d=>{
    if(d<=0)return clean[0];
    if(d>=total)return clean.at(-1);
    let lo=0, hi=cum.length-1;
    while(lo+1<hi){const m=(lo+hi)>>1;if(cum[m]<=d)lo=m;else hi=m}
    const span=cum[hi]-cum[lo], f=span?(d-cum[lo])/span:0;
    return[clean[lo][0]+(clean[hi][0]-clean[lo][0])*f,clean[lo][1]+(clean[hi][1]-clean[lo][1])*f];
  };
  let dStart=hasApp?cum[1]:0.006, dEnd=total-0.006;
  if(dStart>dEnd)dStart=dEnd=total/2;
  let worst=null;
  for(const win of [0.012,0.022]){
    for(let d=dStart;d<=dEnd+1e-9;d+=0.003){
      const wIn=Math.min(win,d), wOut=Math.min(win,total-d);
      if(wIn<0.005||wOut<0.005)continue;
      const p0=atDist(d-wIn), pm=atDist(d), p1=atDist(d+wOut);
      const diff=((bearingDeg(pm,p1)-bearingDeg(p0,pm)+540)%360)-180;
      if(diff<-35&&diff>-150){
        if(!worst||diff<worst.deg)worst={deg:diff,at:pm,atStart:hasApp&&Math.abs(d-cum[1])<0.008};
      }
    }
  }
  return worst;
}
// Trims a walking polyline at the first street junction/turn while Impenetrable Fog is active
function trimWalkForFog(way){
  if(!way||way.length<2)return way;
  const out=[way[0]];
  let dist=0, prevB=null;
  for(let i=1;i<way.length;i++){
    const seg=km(way[i-1],way[i]);
    const b=seg>0.004?bearingDeg(way[i-1],way[i]):prevB;
    if(dist>=0.035&&prevB!=null&&b!=null){
      const turn=Math.abs(((b-prevB+540)%360)-180);
      if(turn>=32)return out;
    }
    if(dist+seg>=0.16){
      const f=seg?(0.16-dist)/seg:0;
      out.push([+(way[i-1][0]+(way[i][0]-way[i-1][0])*f).toFixed(5),+(way[i-1][1]+(way[i][1]-way[i-1][1])*f).toFixed(5)]);
      return out;
    }
    out.push(way[i]);
    dist+=seg;
    if(b!=null)prevB=b;
  }
  return out;
}
// Fetch outgoing street branches at the Seeker's current junction (OSM Overpass + 4-way fallback)
async function getJunctionExits(pos){
  const fallback=()=>[0,90,180,270].map(deg=>({
    label:`${compassName(deg)} (120 m)`,
    path:[pos,destPoint(pos,deg,0.12)]
  }));
  try{
    const els=await osm(`way(around:130,${pos[0]},${pos[1]})["highway"]["highway"!~"motorway|motorway_link|trunk|proposed|construction"];out geom;`);
    if(!els?.length)return fallback();
    const nodeLL=new Map(), adj=new Map();
    const nk=p=>`${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    for(const w of els){
      const geom=w.geometry||[], name=w.tags?.name||w.tags?.ref||w.tags?.highway||'street';
      for(let i=0;i<geom.length;i++){
        const k=nk(geom[i]);
        if(!nodeLL.has(k))nodeLL.set(k,[geom[i].lat,geom[i].lon]);
        if(!adj.has(k))adj.set(k,[]);
        if(i>0){
          const pk=nk(geom[i-1]);
          adj.get(k).push({to:pk,name});
          adj.get(pk).push({to:k,name});
        }
      }
    }
    let bestJ=null, bestJD=Infinity, bestN=null, bestND=Infinity;
    for(const[k,ll]of nodeLL){
      const d=km(pos,ll), deg=new Set((adj.get(k)||[]).map(e=>e.to)).size;
      if(d<bestND){bestND=d;bestN=k}
      if(deg>=3&&d<bestJD){bestJD=d;bestJ=k}
    }
    const startK=(bestJ&&bestJD<=0.065)?bestJ:bestN;
    if(!startK)return fallback();
    const startLL=nodeLL.get(startK);
    const nbrs=adj.get(startK)||[];
    const branches=[], seenTo=new Set();
    for(const edge of nbrs){
      if(seenTo.has(edge.to))continue;
      seenTo.add(edge.to);
      const path=[pos];
      if(km(pos,startLL)>0.004)path.push(startLL);
      let prev=startK, cur=edge.to, walked=km(startLL,nodeLL.get(cur));
      path.push(nodeLL.get(cur));
      const visited=new Set([startK,cur]);
      while(walked<0.22){
        const nexts=(adj.get(cur)||[]).filter(e=>e.to!==prev&&!visited.has(e.to));
        const uniq=new Set((adj.get(cur)||[]).map(e=>e.to)).size;
        if(uniq>=3||nexts.length!==1)break;
        const nxt=nexts[0];
        const seg=km(nodeLL.get(cur),nodeLL.get(nxt.to));
        if(walked+seg>0.24){
          const a=nodeLL.get(cur), b=nodeLL.get(nxt.to), f=seg?(0.22-walked)/seg:0;
          path.push([+(a[0]+(b[0]-a[0])*f).toFixed(5),+(a[1]+(b[1]-a[1])*f).toFixed(5)]);
          break;
        }
        walked+=seg;
        prev=cur;cur=nxt.to;visited.add(cur);
        path.push(nodeLL.get(cur));
      }
      const b=bearingDeg(startLL,path[Math.min(2,path.length-1)]);
      if(branches.some(ex=>Math.abs(((ex.b-b+540)%360)-180)<22))continue;
      branches.push({b,name:edge.name,label:`${compassName(b)} via ${edge.name}`,path});
    }
    if(branches.length<2)return fallback();
    branches.sort((a,b)=>a.b-b.b);
    return branches.slice(0,6);
  }catch{return fallback()}
}
let fogRolling=false;
async function fogJunctionRoll(){
  if(ROLE!=='S'||!G||G.over||G.paused||G.pausing||fogRolling||!SDOC)return;
  if(SDOC.trip&&!SDOC.trip.walk){window.alert('Wait until you are off transit to roll for a walking junction.');return}
  if(isFrozen()){window.alert('You are currently frozen by Curse of the Long Shot.');return}
  fogRolling=true;
  try{
    const pos=where(SDOC);
    let exits=await getJunctionExits(pos);
    if(curses().some(c=>c.rightTurn)){
      const app=SDOC.trip?.walk?approachPoint(SDOC.trip.path,utcNow()):SDOC.walkFrom;
      const ok=exits.filter(ex=>!detectLeftTurn(ex.path,app));
      if(ok.length)exits=ok;
    }
    const faceMap=Array.from({length:6},(_,i)=>exits[i%exits.length]);
    const listHtml='<ul class="fog-map">'+exits.map((ex,idx)=>{
      const nums=[1,2,3,4,5,6].filter(n=>(n-1)%exits.length===idx);
      return`<li><b class="mono">${nums.join(', ')}</b> → ${esc(ex.label)}</li>`;
    }).join('')+'</ul>';
    const res=await rollDice(1,'Curse of the Impenetrable Fog — Junction','Every street junction for 1 hour requires a die roll. Roll to pick your direction:',
      total=>[`Rolled ${total} → ${faceMap[total-1].label}`,'ok'],{cancel:true,extraHtml:listHtml});
    if(!res||!G||G.paused||G.pausing)return;
    const chosen=faceMap[res.total-1];
    let speed=WALK;
    if(curses().some(c=>c.rightTurn))speed=3.0;
    let line=chosen.path;
    if(curses().some(c=>c.name==='Gambler’s Feet')){
      const gf=await rollDice(1,'Curse of the Gambler’s Feet','Roll 1 die to cap this walk (50 m × roll).',
        total=>[`Rolled ${total} — walk up to ${total*50} m.`,'ok'],{cancel:true});
      if(!gf)return;
      line=trimPath(line,gf.total*0.05);
    }
    let t=utcNow();
    const tr={walk:true,fogStop:true,label:chosen.label,path:line.map((x,i)=>({ll:x,t:i?t+=km(line[i-1],x)/speed*3600000:t}))};
    map.closePopup();
    seekerMutate(s=>{
      s.trip=tr;
      const fogC=curses().find(c=>c.fog);
      if(fogC){
        if(!s.curseOps)s.curseOps={};
        s.curseOps[fogC.cid||fogC.name]={...(s.curseOps[fogC.cid||fogC.name]||{}),fogAtJunction:false,updatedAt:utcNow()};
      }
    },`Impenetrable Fog: rolled ${res.total} — walking ${chosen.label}.`);
  }finally{fogRolling=false}
}

function keep(i){
  if(ROLE!=='H'||G?.paused||G?.pausing||!G.draw)return;
  curseHover=null;
  G.hand.push(...G.draw.cards.splice(i,1));
  if(!--G.draw.keep){
    G.discard.push(...G.draw.cards);
    G.draw=(G.drawQueue?.length)?G.drawQueue.shift():null;
  }
  save();render();
}
const discard=i=>G.discard.push(...G.hand.splice(i,1));
async function play(i){
  if(G?.paused||G?.pausing)return;
  curseHover=null;
  const c=G.hand[i];G.msg='';
  if(!c)return;
  if(G.touristPick||G.mtaPick||G.frozenDotPick||G.emptyMindPick>0){G.msg='Finish or cancel your active card selection above first.';return render()}
  if(G.pay){
    const p=G.pay;
    if(p.dup){G.hand.push({...c});G.pay=null;log(`Duplicated ${cardName(c)}.`,true)}
    else if(p.type==='bonus'&&c.k!=='bonus'&&c.k!=='pct')G.msg='Pick a time bonus.';
    else if(p.type==='mins'&&c.k!=='bonus')G.msg='Pick a flat time bonus.';
    else if(p.type==='power'&&!isPower(c))G.msg='Pick a power-up.';
    else if(p.type==='random'&&c.k!=='random')G.msg='Pick a Randomize Question card.';
    else if(p.type==='veto'&&c.k!=='veto')G.msg='Pick a Veto Question card.';
    else if(p.type==='curse'&&c.k!=='curse')G.msg='Pick a Curse card to discard first.';
    else{
      p.n-=p.type==='mins'?c.v:1;discard(i);
      if(p.n<=0){
        if(p.thenCards>0){G.pay={card:p.card,n:p.thenCards,type:'any'}}
        else{G.pay=null;effect(p.card)}
      }
    }
    save();return render();
  }
  if(G.hand.length>G.max){discard(i);save();return render()}
  if(c.k==='move'&&G.locked){G.msg='Not during the endgame.';return render()}
  if(c.k==='bonus'||c.k==='pct'){G.msg='Time bonuses count if you still hold them at the end.';return render()}
  if((c.k==='veto'||c.k==='random')&&!G.pending){G.msg='There is no question to use it on.';return render()}
  let need=c.k==='swap'?c.v:0, type='any';
  if(c.k==='curse'){
    const cList=activeCurses();
    if(!(typeof isJP==='function'&&isJP())&&!(typeof isNYC==='function'&&isNYC())&&!VALID_CURSES.has(c.v)){migrateLegacyCurses(G);save();return render(true)}
    const entry=cList.find(x=>x[0]===c.v);
    if(!entry){G.msg='Unknown curse card.';return render()}
    const[,cost,,o]=entry;
    const bonuses=G.hand.filter((x,idx)=>idx!==i&&(x.k==='bonus'||x.k==='pct')).length;
    const otherCurses=G.hand.filter((x,idx)=>idx!==i&&x.k==='curse').length;
    const sp=where(G.p.S);
    if(o.block&&curses().some(x=>x.block))G.msg='Only one curse blocking questions or transport at a time.';
    else if(c.v==='Gilded Inquiry'&&(G.gilded||G.gildPick))G.msg='You already have an active Gilded Inquiry.';
    else if(o.urban&&curses().some(x=>x.freewheel>0||x.urban))G.msg='Cannot stack Urban Explorer with Freewheeler or itself.';
    else if(o.freewheel&&curses().some(x=>x.urban||x.freewheel>0))G.msg='Cannot stack Freewheeler with Urban Explorer or itself.';
    else if(o.zone&&(G.phase!=='seek'||G.locked))G.msg='Can only grow the zone during seeking before endgame.';
    else if(cost.lastEndgame&&(!G.last||!G.lastEndgame))G.msg='Rewind casting cost: the last question must have been asked during the endgame.';
    else if(o.longshot&&(G.phase!=='seek'||!G.zone))G.msg='Can only be played during seeking.';
    else if(o.emptyMind&&G.noDraws)G.msg='You already used Empty Mind this round.';
    else if(o.emptyMind&&(G.deck.length+G.discard.length)<3)G.msg='Fewer than 3 cards remain in the deck.';
    else if(cost.curse&&(!otherCurses||G.hand.length-1<(cost.curse+(cost.cards||0))))G.msg='Casting cost: you must hold another Curse card plus 1 other card to discard.';
    else if((cost.cards||0)>G.hand.length-1||(cost.bonus&&!bonuses)||(cost.power&&!G.hand.some((x,idx)=>idx!==i&&isPower(x))))G.msg='You can’t pay the casting cost.';
    else if(cost.cardType&&!G.hand.some((x,idx)=>idx!==i&&x.k===cost.cardType))G.msg=`Casting cost: you must hold a ${POWER[cost.cardType]} card to discard.`;
    else if(cost.mins&&G.hand.reduce((n,x)=>n+(x.k==='bonus'?x.v:0),0)<cost.mins)G.msg=`You need ${cost.mins} minutes of flat time bonuses.`;
    else if(cost.farFromHider&&(!G.hide?.ll||km(sp,G.hide.ll)<cost.farFromHider))G.msg=`Casting cost: the seeker must be at least ${cost.farFromHider} km from you.`;
    else if(cost.nearHider&&(!G.hide?.ll||km(sp,G.hide.ll)>cost.nearHider))G.msg=`Casting cost: the seeker must be within ${cost.nearHider} km of you.`;
    else if(cost.off&&G.p.S.trip&&!G.p.S.trip.walk)G.msg='Casting cost: the seeker must be off transport.';
    else if(cost.wrongWay){
      const tr=G.p.S.trip, nxt=tr&&!tr.walk&&utcNow()>=(tr.dep||0)&&(tr.anchors||[]).slice(1).find(a=>a.t>utcNow());
      if(!nxt)G.msg='The seeker isn’t aboard moving transit with another stop ahead.';
      else if(!G.hide?.ll||km(nxt.ll,G.hide.ll)<=km(sp,G.hide.ll))G.msg='Casting cost: the seeker’s next stop must be further from you than their current position.';
    }else if(o.express&&!(G.p.S.trip?.anchors&&G.p.S.trip.kind!=='bus'&&G.p.S.trip.kind!=='ferry'&&utcNow()>=(G.p.S.trip.dep||0)))G.msg='The seeker isn’t aboard a train right now.';
    if(G.msg)return render();
    // Official U-Turn check: next stop must have onward service within 1 hour
    if(cost.wrongWay){
      const tr=G.p.S.trip, nxt=tr&&!tr.walk&&(tr.anchors||[]).slice(1).find(a=>a.t>utcNow());
      if(nxt){
        try{
          const deps=await departuresAt(nxt.ll,tr.kind==='bus'?'bus':tr.kind==='tube'?'tube':'rail',nxt.t);
          const uWin=typeof isNYC==='function'&&isNYC()?1800000:3600000;
          const hasNext=deps.some(d=>d.tripId!==tr.id&&Date.parse(d.place.departure)<=nxt.t+uWin);
          i=G.hand.indexOf(c);if(i<0)return;
          if(!hasNext){G.msg=`Cannot cast U-Turn: ${nxt.name} has no other transit departure within ${uWin===1800000?'30 minutes':'1 hour'}.`;return render()}
        }catch{}
      }
    }
    if(cost.nearWater){
      const nearW=await osm(`nwr(around:${cost.nearWater},${sp[0]},${sp[1]})[~"^(natural|waterway)$"~"^(water|river|canal|bay|coastline)$"];out ids 1;`)
        .then(x=>x.length>0).catch(()=>null);
      i=G.hand.indexOf(c);if(i<0)return;
      if(nearW===false){G.msg=`Casting cost: Seekers must be within ${cost.nearWater} m (1,000 ft) of a body of water.`;return render()}
      if(nearW===null&&!window.confirm(`Couldn’t verify nearby water. Are the Seekers within ${cost.nearWater} m of a body of water?`))return;
    }
    if(cost.offStreet){
      const hPos=G.hide?.ll||where(G.p.H);
      const nearRoad=await osm(`way(around:${cost.offStreet},${hPos[0]},${hPos[1]})["highway"]["name"];out ids 1;`)
        .then(x=>x.length>0).catch(()=>null);
      i=G.hand.indexOf(c);if(i<0)return;
      if(nearRoad===true){G.msg=`Casting cost: you must be at least ${cost.offStreet} m from any named street to cast Grass-Toucher.`;return render()}
      if(nearRoad===null&&!window.confirm(`Couldn’t check map streets. Are you at least ${cost.offStreet} m from any named street?`))return;
    }
    if(cost.die){
      const fizzle=cost.die;
      const res=await rollDice(1,'Cast: '+c.v,`Roll 1 die. Rolling ${fizzle.join(', ')} has no effect.`,
        total=>fizzle.includes(total)?[`Rolled ${total} — Curse has no effect.`,'bad']:[`Rolled ${total} — Curse is cast!`,'ok'],{cancel:true});
      if(!res)return;
      i=G.hand.indexOf(c);if(i<0)return;
      if(fizzle.includes(res.total)){discard(i);log(`Rolled ${res.total}: ${c.v} has no effect.`);return render()}
    }
    if(cost.free)G.free=true;
    let thenCards=0;
    if(cost.curse){need=cost.curse;type='curse';thenCards=cost.cards||0}
    else{
      need=cost.cards||cost.bonus||cost.power||cost.mins||(cost.cardType?1:0);
      if(cost.mins)type='mins';
      if(cost.bonus)type='bonus';
      if(cost.power)type='power';
      if(cost.cardType)type=cost.cardType;
    }
    if(cost.hand){G.hand.splice(i,1);G.discard.push(c,...G.hand.splice(0));effect(c);save();return render()}
    G.hand.splice(i,1);G.discard.push(c);
    if(need)G.pay={card:c,n:need,type,thenCards};else effect(c);
    save();return render();
  }else if(c.k==='swap'&&need>G.hand.length-1){G.msg='Not enough other cards to discard.';return render()}
  G.hand.splice(i,1);G.discard.push(c);
  if(need)G.pay={card:c,n:need,type};else effect(c);
  save();render();
}
function effect(c){
  if(c.k==='veto'&&G.pending){(G.vetoed||=[]).push(G.pending.id);G.pending=null;log('Question vetoed: no reward, and it is removed for this round.')}
  if(c.k==='random'){
    const now=lookupRule(G.pending.id), pool=activeQ().filter(q=>q.cat===now.cat&&q.id!==now.id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)&&!q.riding&&q.r!==0);
    const q=pool[Math.random()*pool.length|0];
    if(q){Object.assign(G.pending,{id:q.id,label:'',error:'',r:q.r});log(`Question randomised to: ${q.label}`)}
  }
  if(c.k==='swap')G.hand.push(...take(c.v+1));
  if(c.k==='expand'){G.max+=c.v;G.hand.push(...take(1))}
  if(c.k==='dup'&&G.hand.length)G.pay={dup:true};
  if(c.k==='trap'){
    const stList=typeof activeStations==='function'?activeStations():STATIONS;
    const t=(window.prompt('Trap which station? Name or code (e.g. KGX, TYO)')||'').trim().toLowerCase();
    const s=t&&(stList.find(x=>x.c.toLowerCase()===t)||stList.find(x=>x.n.toLowerCase().includes(t)));
    if(!s){G.hand.push(G.discard.pop());G.msg='No station matched; card kept.';return}
    const nowT=utcNow();G.traps.push({id:'t'+nowT.toString(36)+Math.random().toString(36).slice(2,5),c:s.c,at:nowT});log(`A time trap has been set at ${s.n}.`);
  }
  if(c.k==='move'){
    const oldLL=roundLL(where(G.p.H)||G.hide?.ll);
    const oldName=G.hide?.name||G.zone?.name||'Old hiding spot';
    const oldZone=G.zone?{ll:roundLL(G.zone.ll),r:G.zoneR||(typeof defaultZoneR==='function'?defaultZoneR():2),name:G.zone.name||oldName}:null;
    const moveMins=(typeof isNYC==='function'&&isNYC())?20:60;
    G.discard.push(...G.hand.splice(0));G.moveAt=utcNow();G.moveUntil=G.moveAt+moveMins*60000;G.pending=null;
    (G.moveReveals||(G.moveReveals=[])).push({ll:oldLL,name:oldName,zone:oldZone,at:G.moveAt});
    G.p.H.pos=oldLL;G.p.H.trip=null;G.p.H.res=[];
    if(G.hide)G.hide.ll=oldLL;
    log(`Hider played Move — revealed old location: ${oldName} (${oldLL[0].toFixed(4)}, ${oldLL[1].toFixed(4)}). Seeker is frozen for ${moveMins} min.`);
  }
  if(c.k==='curse'){
    const entry=activeCurses().find(x=>x[0]===c.v);
    if(!entry)return;
    const[name,,text,o]=entry;
    if(o.frozenDot){
      G.frozenDotPick={center:roundLL(where(G.p.S)),minKm:0.305,spot:null};
      log('Hider is placing a Frozen Dot pin (≥ 1,000 ft / 305 m from Seeker)…',true);
      return;
    }
    if(name==='Gilded Inquiry'){G.gildPick=true;log('Hider casts the Curse of the Gilded Inquiry.');return}
    if(o.emptyMind){
      if(G.deck.length<3&&G.discard.length)G.deck.push(...shuffle(G.discard.splice(0)));
      G.noDraws=true;
      G.emptyMindPick=Math.min(o.emptyMind,G.deck.length);
      log('Hider casts the Curse of the Empty Mind: choosing 3 cards from the deck (no more question draws this round).');
      return;
    }
    if(o.tourist){
      const trRad=o.touristR||0.5;
      G.touristPick={center:roundLL(where(G.p.S)),r:trRad,spot:null};
      log(`Hider is choosing an Unguided Tourist spot within ${Math.round(trRad*1000)} m of the Seeker…`,true);
      return;
    }
    if(o.mta){
      const mRad=o.mtaR||0.8, mMins=o.mtaMins||10;
      G.mtaPick={center:roundLL(where(G.p.S)),r:mRad,mins:mMins,spot:null};
      log(`Hider is choosing a Mediocre Travel Agent destination within ${Math.round(mRad*1000)} m of the Seeker…`,true);
      return;
    }
    if(o.uturn){
      const tr=G.p.S.trip, now=utcNow(), nxt=tr&&!tr.walk&&(tr.anchors||[]).slice(1).find(a=>a.t>now);
      if(nxt){
        const idx=tr.anchors.indexOf(nxt);
        const anchors=tr.anchors.slice(0,idx+1);
        tr.anchors=anchors;
        tr.label=nxt.name;
        tr.path=[...tr.path.filter(pt=>pt.t<nxt.t),{ll:nxt.ll,t:nxt.t}];
        const uPid='ut'+now.toString(36);
        (G.patches||=[]).push({pid:uPid,type:'uturn',tripId:tr.id,anchors,label:nxt.name});
        if(G.seekerSnap?.trip?.id===tr.id){
          G.seekerSnap.trip.anchors=anchors;G.seekerSnap.trip.label=nxt.name;
          G.seekerSnap.trip.path=[...G.seekerSnap.trip.lead,...anchors];
          G.seekerSnap.appliedPatches=[...(G.seekerSnap.appliedPatches||[]),uPid].slice(-30);
        }
        log(`Hider casts Curse of the U-Turn: Seeker must disembark at the very next stop (${nxt.name}, arr ${hm(nxt.t)}).`);
      }
      return;
    }
    const cid='c'+utcNow().toString(36)+Math.random().toString(36).slice(2,5);
    const cast={
      cid,name,text,block:o.block,rewind:o.rewind,tumble:o.tumble,tries:0,
      fog:o.fog,rightTurn:o.rightTurn,
      bridge:o.bridge,grass:o.grass,urban:o.urban,
      census:o.census,origin:(o.census||o.osmCurse?.minTravelKm)?roundLL(where(G.p.S)):null,
      osmCurse:o.osmCurse||null,lemonDrop:o.lemonDrop||0,slowWalk:o.slowWalk||0,egg:o.egg||0,jamMins:o.jamMins||0,
      freewheel:o.freewheel||0,chasm:o.chasm||0,voidLeft:o.voidLeft||0,chalice:o.chalice||0,
      until:o.mins?utcNow()+o.mins*60000:0
    };
    if((o.jpRansom||o.nycRansom)&&typeof scrambleWord==='function'){
      const rPool=o.nycRansom&&typeof NYC_RANSOM_WORDS!=='undefined'?NYC_RANSOM_WORDS:JP_RANSOM_WORDS;
      const word=rPool[Math.random()*rPool.length|0];
      cast.ransom={scrambled:scrambleWord(word),hash:hangHash(cid,88,word),wrong:0,retryAt:0};
    }
    if(o.hangman){
      const raw=(window.prompt('Enter a secret 5-letter word for Hangman (leave blank for a random word):')||'').trim().toUpperCase();
      const word=/^[A-Z]{5}$/.test(raw)?raw:randomWord();
      cast.hang={word,salt:cid,hashes:[...word].map((ch,idx)=>hangHash(cid,idx,ch)),guessed:[],wrong:0,losses:0,retryAt:0};
    }
    if(o.spotty){
      const cats=typeof activeCats==='function'?Object.keys(activeCats()):CAT_LIST;
      const r=die();
      cast.spotty=true;
      cast.disabledCat=cats[(r-1)%cats.length];
    }
    if(o.longshot){
      cast.longshot=true;
      cast.deadline=utcNow()+300000;
      cast.hashes=longshotHashesForZone(cid,G.zone);
      cast.frozenUntil=0;
      cast.guess='';
    }
    if(o.ban){G.banPick=3;G.banCats=[]}
    if(o.zone){G.zoneR=+(G.zoneR*o.zone).toFixed(2);log(`Hider casts the Curse of the Prosperous Home: hiding zone expanded to ${G.zoneR} km.`);return}
    G.curses.push(cast);if(o.express)express(cast);
    log(`Hider casts the Curse of the ${name}${cast.disabledCat?` (${cast.disabledCat} disabled)`:''}.`);
  }
}

function returnDiscardedCurse(name){
  for(let i=(G.discard||[]).length-1;i>=0;i--){
    if(G.discard[i]?.k==='curse'&&G.discard[i]?.v===name){
      G.hand.push(G.discard.splice(i,1)[0]);
      return;
    }
  }
}
// Hider finishes casting Unguided Tourist after picking spot within 500 m and uploading Street View photo
async function finishTouristCast(file){
  if(ROLE!=='H'||!G?.touristPick?.spot||!file)return;
  const img=await createImageBitmap(file), cv=document.createElement('canvas'), k=Math.min(1,480/Math.max(img.width,img.height));
  cv.width=img.width*k;cv.height=img.height*k;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
  const url=cv.toDataURL('image/jpeg',.62);
  const cid='c'+utcNow().toString(36)+Math.random().toString(36).slice(2,5);
  const photoId='ut_'+cid;
  G.photos.unshift({id:photoId,hidden:true,label:'Unguided Tourist — Street View',url});
  const pk=G.touristPick;
  const utR=pk.r||0.5;
  G.curses.push({
    cid,name:'Unguided Tourist',
    text:`Find this Street View location (within ${Math.round(utR*1000)} m of where you were cursed) and walk within 40 m of it before using transport or asking.`,
    block:'both',tourist:1,center:pk.center,r:utR,target:pk.spot,photoId
  });
  G.touristPick=null;
  log('Hider casts the Curse of the Unguided Tourist and sent a Street View photo.');
  save(true);render(true);
}
function cancelTouristCast(){
  if(ROLE!=='H'||!G?.touristPick)return;
  if(!(typeof isCH==='function'&&isCH()))returnDiscardedCurse('Unguided Tourist');
  G.touristPick=null;
  save();render(true);
}
function confirmMtaCast(){
  if(ROLE!=='H'||!G?.mtaPick?.spot)return;
  const pk=G.mtaPick, cid='c'+utcNow().toString(36)+Math.random().toString(36).slice(2,5);
  const mMins=pk.mins||10;
  G.curses.push({
    cid,name:'Mediocre Travel Agent',
    text:`Walk within 50 m of the chosen vacation spot and stay there for ${mMins} minutes before asking another question.`,
    block:'ask',mta:1,target:pk.spot,mtaMins:mMins,mtaStayed:0,mtaArrived:0
  });
  G.mtaPick=null;
  log('Hider casts the Curse of the Mediocre Travel Agent.');
  save();render(true);
}
function cancelMtaCast(){
  if(ROLE!=='H'||!G?.mtaPick)return;
  returnDiscardedCurse('Mediocre Travel Agent');
  G.mtaPick=null;
  save();render(true);
}
function pickEmptyMindCard(idx){
  if(ROLE!=='H'||!G?.emptyMindPick||!G.deck[idx])return;
  const [card]=G.deck.splice(idx,1);
  G.hand.push(card);
  G.emptyMindPick=Math.max(0,G.emptyMindPick-1);
  log(`Empty Mind: added ${cardName(card)} from the deck.`,true);
  save();render(true);
}

let curseHover=null;
function curseCost(cost){
  const parts=[];
  if(cost.hand)parts.push('Discard your hand');
  if(cost.curse)parts.push('Discard another Curse');
  if(cost.cards)parts.push(`Discard ${cost.cards} card${cost.cards>1?'s':''}`);
  if(cost.nearWater)parts.push(`Seekers within ${cost.nearWater} m (1,000 ft) of water`);
  if(cost.power)parts.push('Discard a power-up');
  if(cost.cardType)parts.push(`Discard a ${POWER[cost.cardType]} card`);
  if(cost.mins)parts.push(`Discard ${cost.mins}+ min of flat time bonuses`);
  if(cost.bonus)parts.push('Discard a time bonus');
  if(cost.free)parts.push('Seeker’s next question is free');
  if(cost.die)parts.push(`Roll a die (${cost.die.join(', ')} = no effect)`);
  if(cost.off)parts.push('Seeker off transport');
  if(cost.lastEndgame)parts.push('Last question must have been asked during the endgame');
  if(cost.farFromHider)parts.push(`Seeker at least ${cost.farFromHider} km from you`);
  if(cost.nearHider)parts.push(`Seeker within ${cost.nearHider} km of you`);
  if(cost.wrongWay)parts.push('Seeker aboard transit heading away from you (next stop serviced within 1 h)');
  if(cost.offStreet)parts.push(`You must be ≥ ${cost.offStreet} m from any named street`);
  if(cost.noDraws)parts.push('No more question card draws for the rest of the round');
  return parts.join('; ');
}
function curseTip(c){
  if(c.k!=='curse')return'';
  const[,cost,text]=activeCurses().find(y=>y[0]===c.v)||[];
  if(!text)return'';
  const cc=curseCost(cost);
  return(cc?`Cost: ${cc}. `:'')+text;
}
function curseTipHtml(name){
  const[,cost,text]=activeCurses().find(y=>y[0]===name)||[];
  if(!text)return'';
  const cc=curseCost(cost);
  return`<b>${esc(name)}</b>${cc?`<br><span class="mut">Cost: ${esc(cc)}</span>`:''}<br>${esc(text)}`;
}
function cardBtn(act,i,c){
  const mMinTip=(typeof isNYC==='function'&&isNYC())?20:60;
  const tip=c.k==='curse'?curseTip(c):c.k==='move'?`Discard your hand, reveal your old location & zone to the Seeker, freeze the Seeker for ${mMinTip} min, and relocate to a new ${typeof playAreaLabel==='function'?playAreaLabel():'UK'} hiding spot.`:'';
  return`<button data-do="${act}" data-v="${i}"${c.k==='curse'?` data-curse="${esc(c.v)}"`:''}${tip?` title="${esc(tip)}"`:''}${G?.paused||G?.pausing?' disabled':''}>${esc(cardName(c))}</button>`;
}
function showCurseTip(btn){
  const name=btn?.dataset?.curse;
  curseHover=name?{do:btn.dataset.do,name}:null;
  const dt=$('draw-tip'), ht=$('hand-tip');
  if(dt)dt.hidden=true;
  if(ht)ht.hidden=true;
  if(!name)return;
  const box=btn.dataset.do==='keep'?dt:ht, html=curseTipHtml(name);
  if(box&&html){box.innerHTML=html;box.hidden=false}
}
function handPanel(){
  if(typeof isCH==='function'&&isCH()&&typeof swissHiderShopPanel==='function')return swissHiderShopPanel();
  let h=`<h2>Your cards (${G.hand.length} of ${G.max})${G.noDraws?' · <span class="mut">Empty Mind (no draws)</span>':''}</h2>`;
  if(G.touristPick){
    const sp=G.touristPick.spot, tRadM=Math.round((G.touristPick.r||0.5)*1000);
    h+=`<div class="alert"><b>Unguided Tourist — Choose location (within ${tRadM} m)</b><br>
      <span class="mut">1. Click anywhere inside the dashed ${tRadM} m circle around the Seeker on the map.</span><br>
      ${sp?`<span class="mut">Chosen spot: <b class="mono">${sp[0].toFixed(5)}, ${sp[1].toFixed(5)}</b> (${Math.round(km(sp,G.touristPick.center)*1000)} m from Seeker). Click map again to move it.</span><br>
        <a target="_blank" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${sp[0]},${sp[1]}">2. Open Google Street View at chosen spot ↗</a><br>
        <span class="mut">3. Upload Street View screenshot (crop out address bar):</span><br>
        <input type="file" accept="image/*" id="touristPhoto" style="margin:6px 0">`:`<span class="mut">Click the map inside the ${tRadM} m circle to place the target pin.</span>`}
      <div class="q" style="margin:6px 0 0"><button data-do="canceltourist">Cancel (keep card)</button></div></div>`;
  }
  if(G.frozenDotPick){
    const sp=G.frozenDotPick.spot;
    h+=`<div class="alert"><b>Frozen Dot — Place pin (≥ 1,000 ft / 305 m from Seeker)</b><br>
      <span class="mut">Click anywhere on the map outside the dashed 305 m circle around the Seeker. In 15 minutes, if the Seeker is within 250 ft (76 m) of your pin, they freeze for 30 min.</span><br>
      ${sp?`<span class="mut">Pin placed at <b class="mono">${sp[0].toFixed(5)}, ${sp[1].toFixed(5)}</b> (${Math.round(km(sp,G.frozenDotPick.center)*1000)} m from Seeker).</span><br>`:''}
      <div class="q" style="margin:6px 0 0">${sp?'<button class="btn-h" data-do="confirmfrozendot">Place Frozen Dot (15 min timer)</button>':''}<button data-do="cancelfrozendot">Cancel (keep card)</button></div></div>`;
  }
  if(G.mtaPick){
    const sp=G.mtaPick.spot, mRadM=Math.round((G.mtaPick.r||0.8)*1000);
    h+=`<div class="alert"><b>Mediocre Travel Agent — Choose spot (within ${mRadM} m, further from you)</b><br>
      <span class="mut">Click anywhere inside the dashed ${mRadM} m circle around the Seeker that is further from your hiding spot.</span><br>
      ${sp?`<span class="mut">Chosen spot: <b class="mono">${sp[0].toFixed(5)}, ${sp[1].toFixed(5)}</b> (${Math.round(km(sp,G.mtaPick.center)*1000)} m from Seeker).</span><br>`:''}
      <div class="q" style="margin:6px 0 0">${sp?'<button class="btn-h" data-do="confirmmta">Send Seeker here</button>':''}<button data-do="cancelmta">Cancel (keep card)</button></div></div>`;
  }
  if(G.emptyMindPick>0&&G.deck?.length){
    const seen=new Map();
    G.deck.forEach((c,idx)=>{const n=cardName(c);if(!seen.has(n))seen.set(n,{c,idx,count:0});seen.get(n).count++});
    h+=`<div class="alert"><b>Empty Mind:</b> Choose ${G.emptyMindPick} more card${G.emptyMindPick===1?'':'s'} from the remaining deck (${G.deck.length} left):<div class="q" style="margin-top:6px">${[...seen.values()].map(x=>`<button data-do="empick" data-v="${x.idx}">${esc(cardName(x.c))}${x.count>1?` (×${x.count})`:''}</button>`).join('')}</div></div>`;
  }
  const drawTip=curseHover?.do==='keep'&&G.draw?.cards.some(c=>c.k==='curse'&&c.v===curseHover.name)?curseTipHtml(curseHover.name):'';
  const handTip=curseHover?.do==='play'&&G.hand.some(c=>c.k==='curse'&&c.v===curseHover.name)?curseTipHtml(curseHover.name):'';
  if(!drawTip&&!handTip)curseHover=null;
  const extraDraws=G.drawQueue?.length?` <span class="mut">(+${G.drawQueue.length} more waiting)</span>`:'';
  if(G.draw)h+=`<div class="alert">Keep ${G.draw.keep} of these.${extraDraws}<div class="q">${G.draw.cards.map((c,i)=>cardBtn('keep',i,c)).join('')}</div><p class="tip" id="draw-tip"${drawTip?'':' hidden'}>${drawTip}</p></div>`;
  if(G.pay){
    const payLabel=G.pay.type==='curse'?'Curse card':G.pay.type==='bonus'?'time bonus':G.pay.type==='power'?'power-up':G.pay.type==='mins'?'minutes of flat time bonuses':G.pay.type==='random'?'Randomize Question card':G.pay.type==='veto'?'Veto Question card':'card(s)';
    h+=`<p class="alert">${G.pay.dup?'Pick a card to duplicate.':`Discard ${G.pay.n} more ${payLabel}: tap below.`}</p>`;
  }else if(G.hand.length>G.max)h+='<p class="alert">Over your hand limit. Tap a card to discard it.</p>';
  if(G.msg)h+=`<p class="mut">${esc(G.msg)}</p>`;
  if(G.banPick){
    const used=G.banCats||G.banned.map(id=>lookupRule(id)?.cat);
    h+=`<p>Ban ${G.banPick} more: <select id="ban"><option value="">Choose a question</option>${activeQ().filter(q=>!used.includes(q.cat)&&q.id!==G.pending?.id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)).map(q=>`<option value="${esc(q.id)}">${esc(q.cat+': '+q.label)}</option>`).join('')}</select></p>`;
  }
  if(G.gildPick)h+=`<p>Secretly pick a question: <select id="gild"><option value="">Choose a question</option>${activeQ().filter(q=>!G.banned.includes(q.id)&&!G.count[q.id]&&!G.vetoed?.includes(q.id)).map(q=>`<option value="${esc(q.id)}">${esc(q.cat+': '+q.label)}</option>`).join('')}</select></p>`;
  return h+`<div class="q">${G.hand.map((c,i)=>cardBtn('play',i,c)).join('')}</div><p class="tip" id="hand-tip"${handTip?'':' hidden'}>${handTip}</p>`;
}
function hangPanel(c,idx){
  const g=c.hang, masked=hangMasked(c), now=nowMs();
  const wait=g.retryAt&&g.retryAt>now;
  if(wait){
    const after3=(g.losses||0)>=3;
    return`<p class="mut">${after3?'3 losses reached — curse clears automatically':'10-min lockout after a loss — next word unlocks'} at <b class="mono">${uk(g.retryAt)}</b>.</p>`;
  }
  const revealed=masked.replace(/\s+/g,'');
  const keys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(ch=>{
    const used=(g.guessed||[]).includes(ch), hit=used&&revealed.includes(ch);
    return`<button data-do="hang" data-v="${idx}:${ch}" class="${used?(hit?'hit':'miss'):''}" ${used||G?.paused||G?.pausing?'disabled':''}>${ch}</button>`;
  }).join('');
  return`<div class="hang-word">${masked}</div><p class="mut">Wrong guesses: ${g.wrong||0} of 7 · Losses: ${g.losses||0}/3${g.note?' — '+esc(g.note):''}</p><div class="hang-keys">${keys}</div>`;
}
function guessHang(val){
  if(G?.paused||G?.pausing)return;
  const [idxStr,ch]=val.split(':'), idx=+idxStr, c=G.curses[idx];
  if(!c?.hang||(c.hang.guessed||[]).includes(ch))return;
  if(c.hang.retryAt&&c.hang.retryAt>nowMs())return;
  if(ROLE==='S'){
    const cid=c.cid||c.name, g=c.hang;
    const salt=g.salt||cid, hashes=g.hashes||[];
    const guessed=[...(g.guessed||[]),ch];
    const hit=hashes.some((h,pos)=>hangHash(salt,pos,ch)===h);
    const wrong=(g.wrong||0)+(hit?0:1);
    const solved=hashes.length>0&&hashes.every((h,pos)=>guessed.some(x=>hangHash(salt,pos,x)===h));
    if(solved){
      const word=hashes.map((h,pos)=>guessed.find(x=>hangHash(salt,pos,x)===h)||'?').join('');
      seekerCurseOp(cid,op=>{op.cleared=true;op.hang={salt,hashes,guessed,wrong,losses:g.losses||0,retryAt:0,note:''}},`Seeker solved Hidden Hangman (${word}) and cleared the curse!`);
    }else if(wrong>=7){
      const losses=(g.losses||0)+1, retryAt=utcNow()+600000;
      const nw=randomWord(), ns=cid+'_'+utcNow().toString(36);
      const nh=[...nw].map((x,pos)=>hangHash(ns,pos,x));
      seekerCurseOp(cid,op=>{op.hang={salt:ns,hashes:nh,guessed:[],wrong:0,losses,retryAt,note:losses>=3?'3 losses — clears after 10 min wait.':'7 wrong guesses — 10 min wait before new word.'}},`Hidden Hangman: loss ${losses}/3 (10 min wait).`);
    }else{
      seekerCurseOp(cid,op=>{op.hang={salt,hashes,guessed,wrong,losses:g.losses||0,retryAt:0,note:''}});
    }
    return;
  }
  const g=c.hang;g.guessed.push(ch);g.note='';
  if(!g.word.includes(ch))g.wrong++;
  if([...g.word].every(x=>g.guessed.includes(x))){
    G.curses.splice(idx,1);log(`Seeker solved Hidden Hangman (${g.word}) and cleared the curse!`);
  }else if(g.wrong>=7){
    const prev=g.word, losses=(g.losses||0)+1, retryAt=utcNow()+600000;
    const nw=randomWord(), ns=(c.cid||c.name)+'_'+utcNow().toString(36);
    c.hang={word:nw,salt:ns,hashes:[...nw].map((x,pos)=>hangHash(ns,pos,x)),guessed:[],wrong:0,losses,retryAt,note:`Missed “${prev}” — 10 min wait.`};
    log(`Hidden Hangman: missed ${prev} (loss ${losses}/3, 10 min wait).`);
  }
  save();render();
}
async function rollTumble(idx){
  if(G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c)return;
  if(c.retryAt&&c.retryAt>nowMs()){window.alert(`Wait until ${uk(c.retryAt)} before rolling again.`);return}
  const res=await rollDice(1,'Curse of the Endless Tumble','Roll a 5 or 6 to clear the curse. Missing starts a 3-minute cooldown.',
    total=>total>=5?[`Rolled ${total} — Curse cleared!`,'ok']:[`Rolled ${total} — Need 5 or 6. Wait 3 min before trying again.`,'bad']);
  if(!res)return;
  const until=res.total>=5?0:utcNow()+180000;
  if(ROLE==='S'){
    const cid=c.cid||c.name, tries=(c.tries||0)+1;
    if(res.total>=5)seekerCurseOp(cid,op=>{op.tries=tries;op.retryAt=0;op.cleared=true},`Endless Tumble: rolled ${res.total} (attempt ${tries}) — curse cleared!`);
    else seekerCurseOp(cid,op=>{op.tries=tries;op.retryAt=until},`Endless Tumble: rolled ${res.total} (attempt ${tries}) — 3 min cooldown.`);
    return;
  }
  if(G.curses[idx]!==c)return;
  c.tries=(c.tries||0)+1;
  if(res.total>=5){G.curses.splice(idx,1);log(`Endless Tumble: rolled ${res.total} (attempt ${c.tries}) — curse cleared!`)}
  else{c.retryAt=until;log(`Endless Tumble: rolled ${res.total} (attempt ${c.tries}) — 3 min cooldown.`)}
  save();render();
}
async function verifyBridge(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c||!c.bridge)return;
  const sp=where(G.p.S);
  try{
    const els=await osm(`way(around:80,${sp[0]},${sp[1]})["bridge"]["bridge"!="no"];out ids 1;`);
    if(els?.length){
      seekerCurseOp(c.cid||c.name,op=>{op.bridgeOk=true;op.bridgeAt=roundLL(sp)},'Bridge Troll: Seeker verified within 80 m of a bridge — ready to ask!');
    }else{
      window.alert('No mapped bridge found within 80 m of your current position. Walk under or next to a bridge and try again.');
    }
  }catch(e){window.alert('Could not check map bridges right now ('+e.message+'). Try again in a moment.')}
}
async function verifyGrass(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c||!c.grass)return;
  const sp=where(G.p.S);
  try{
    const els=await osm(`way(around:75,${sp[0]},${sp[1]})["highway"]["name"];out ids 1;`);
    if(!els?.length){
      seekerCurseOp(c.cid||c.name,op=>{op.grassOk=true;op.grassAt=roundLL(sp)},'Grass-Toucher: Seeker verified ≥ 75 m from any named street — ready to ask!');
    }else{
      window.alert('You are still within 75 m of a named street. Walk further into a park, field, or off-road path and try again.');
    }
  }catch(e){window.alert('Could not check map streets right now ('+e.message+'). Try again in a moment.')}
}
function submitLongShot(idx,raw){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c||!c.longshot||(c.frozenUntil&&c.frozenUntil>nowMs()))return;
  const q=String(raw||'').trim();
  if(!q){window.alert('Enter a station name or 3-letter code first.');return}
  const ql=q.toLowerCase();
  const stList=typeof activeStations==='function'?activeStations():STATIONS;
  const ptList=typeof activePorts==='function'?activePorts():(typeof PORTS!=='undefined'?PORTS:[]);
  const stMatch=stList.find(x=>x.c.toLowerCase()===ql||x.n.toLowerCase()===ql)||stList.find(x=>x.n.toLowerCase().includes(ql));
  const ptMatch=!stMatch?(ptList.find(x=>x.c.toLowerCase()===ql||x.n.toLowerCase()===ql)||ptList.find(x=>x.n.toLowerCase().includes(ql))):null;
  const candidates=new Set([normPlace(q),ql.replace(/[^a-z0-9]/g,'')]);
  if(stMatch){candidates.add(stMatch.c.toLowerCase());candidates.add(normPlace(stMatch.n))}
  if(ptMatch){candidates.add(ptMatch.c.toLowerCase());candidates.add(normPlace(ptMatch.n))}
  const hashes=c.hashes||[];
  const hit=[...candidates].filter(Boolean).some(v=>hashes.includes(hangHash(c.cid||c.name,99,v)));
  const label=stMatch?`${stMatch.n} (${stMatch.c})`:ptMatch?ptMatch.n:q;
  const cid=c.cid||c.name;
  if(hit){
    seekerCurseOp(cid,op=>{op.longshotGuess=label;op.longshotResult='hit';op.cleared=true},`Curse of the Long Shot: Seeker guessed ${label} — CORRECT! Curse cleared.`);
  }else{
    const freezeEnd=utcNow()+45*60000;
    seekerCurseOp(cid,op=>{op.longshotGuess=label;op.longshotResult='miss';op.frozenUntil=freezeEnd},`Curse of the Long Shot: Seeker guessed ${label} — INCORRECT! Frozen for 45 min (until ${uk(freezeEnd)}).`);
  }
}
function hiderConfirmTourist(idx){
  if(ROLE!=='H'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c||!c.tourist)return;
  G.curses.splice(idx,1);
  log('Hider confirmed Seeker found the Unguided Tourist location — curse cleared!');
  save();render();
}
function mtaStayedMs(c,sp){
  const base=c.mtaStayed||0;
  if(!c.mtaArrived||!sp||!c.target||km(sp,c.target)>0.05)return base;
  return base+Math.max(0,nowMs()-c.mtaArrived);
}
function hiderCurseStatus(){
  const list=curses();
  if(!list.length)return'';
  const sp=G.p?.S?where(G.p.S):null;
  return'<h2>Active curses on Seeker</h2>'+list.map(c=>{
    const idx=G.curses.indexOf(c);
    let extra='';
    if(c.until)extra+=` <span class="mut">until ${uk(c.until)}</span>`;
    if(c.hang)extra+=`<br><span class="mut">Word: <b class="mono">${esc(c.hang.word||hangMasked(c))}</b> (${c.hang.wrong||0}/7 wrong, ${c.hang.losses||0}/3 losses)</span>`;
    if(c.name==='Jammed Door'&&(G.jam||0)>nowMs())extra+=`<br><span class="mono">Locked out until ${uk(G.jam)}</span>`;
    if(c.disabledCat)extra+=`<br><span class="mut">Disabled category: <b>${esc(c.disabledCat)}</b></span>`;
    if(c.chalice>0)extra+=`<br><span class="mut">+1 draw card on next ${c.chalice} question${c.chalice===1?'':'s'}</span>`;
    if(c.chaliceCoins>0)extra+=`<br><span class="mut">+50% bonus coins on next ${c.chaliceCoins} question${c.chaliceCoins===1?'':'s'}</span>`;
    if(c.blackout)extra+=`<br><span class="mut">Seeker’s map shading &amp; timetables are blacked out</span>`;
    if(c.osmCurse)extra+=`<br><span class="mut">Must verify within ${c.osmCurse.rad} m of a ${esc(c.osmCurse.label)}${c.osmCurse.repeat?' before each question':''}</span>`;
    if(c.walkMin)extra+=`<br><span class="mut">Must walk ≥ ${Math.round(c.walkMin*1000)} m continuously</span>`;
    if(c.freewheel>0)extra+=`<br><span class="mut">${c.freewheel} transit question${c.freewheel===1?'':'s'} remaining</span>`;
    if(c.chasm>0)extra+=`<br><span class="mut">${c.chasm} randomized-roll question${c.chasm===1?'':'s'} remaining</span>`;
    if(c.voidLeft>0)extra+=`<br><span class="mut">${c.voidLeft} auto-veto roll${c.voidLeft===1?'':'s'} remaining</span>`;
    if(c.tourist&&c.target&&sp){
      const d=Math.round(km(sp,c.target)*1000);
      extra+=`<br><span class="mut">Seeker is ${d} m from target (auto-clears ≤ 40 m).</span> <button data-do="confirmtourist" data-v="${idx}" ${G.paused||G.pausing?'disabled':''}>Confirm found</button>`;
    }
    if(c.mta&&c.target&&sp){
      const stayed=mtaStayedMs(c,sp), reqM=c.mtaMins||10;
      extra+=`<br><span class="mut">Seeker is ${Math.round(km(sp,c.target)*1000)} m away · ${(stayed/60000).toFixed(1)}/${reqM} min spent.</span>`;
    }
    if(c.census){extra+=`<br><span class="mut">Seeker must visit a town/city hall within 1 mi &amp; guess its population (±25%, or +30 min bonus).</span>`}
    if(c.frozenDot){
      if(c.frozenUntil&&c.frozenUntil>nowMs())extra+=`<br><span class="mono">Seeker FROZEN until ${uk(c.frozenUntil)}</span>`;
      else if(c.checkAt)extra+=`<br><span class="mut">Frozen Dot checks at ${uk(c.checkAt)} (freezes 30 min if within 76 m of pin).</span>`;
    }
    if(c.longshot){
      if(c.frozenUntil&&c.frozenUntil>nowMs())extra+=`<br><span class="mono">Seeker FROZEN until ${uk(c.frozenUntil)}</span>`;
      else if(c.deadline)extra+=`<br><span class="mut">Guess deadline: ${uk(c.deadline)}</span>`;
    }
    return`<div class="alert"><b>Curse of the ${esc(c.name)}</b>${extra}</div>`;
  }).join('');
}
function cursePanel(){
  const dis=G?.paused||G?.pausing?' disabled':'';
  const now=nowMs(), sp=G.p?.S?where(G.p.S):null;
  return curses().map(c=>{
    const idx=G.curses.indexOf(c);
    let body=`<b>Curse of the ${esc(c.name)}</b><br>${esc(c.text)}`;
    if(c.name==='Jammed Door'&&(G.jam||0)>now)body+=`<br><span class="mono">Locked out of boarding until ${uk(G.jam)}</span>`;
    if(c.hang)return`<div class="alert">${body}${hangPanel(c,idx)}</div>`;
    if(c.tourist){
      const ph=(G.photos||[]).find(p=>p.id===c.photoId), tRadM=Math.round((c.r||0.5)*1000);
      return`<div class="alert">${body}${ph?`<figure style="margin:8px 0"><img src="${ph.url}" alt="Unguided Tourist Street View"></figure>`:'<p class="mut">Loading Street View photo…</p>'}<span class="mut">Search inside the ${tRadM} m amber ring on your map. Walk within 40 m of the pictured spot to auto-clear.</span></div>`;
    }
    if(c.mta&&c.target&&sp){
      const dist=Math.round(km(sp,c.target)*1000), stayed=mtaStayedMs(c,sp), reqM=c.mtaMins||10;
      return`<div class="alert">${body}<br><span class="mono">${dist} m from vacation spot · ${(stayed/60000).toFixed(1)} of ${reqM}.0 min spent</span><br><span class="mut">${dist<=50?`Timer running — stay within 50 m until ${reqM} min is complete!`:'Walk to the amber vacation pin on your map.'}</span></div>`;
    }
    if(c.tumble){
      const wait=c.retryAt&&c.retryAt>now;
      return`<div class="alert">${body}<br>${wait?`<span class="mono">Next try at ${uk(c.retryAt)}</span> `:''}<button data-do="tumble" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Roll die (need 5 or 6)</button>${c.tries?` <span class="mut">Attempts: ${c.tries}</span>`:''}</div>`;
    }
    if(c.bridge){
      const ok=c.bridgeOk&&c.bridgeAt&&sp&&km(sp,c.bridgeAt)<=0.1;
      return`<div class="alert">${body}<br>${ok?'<b style="color:var(--teal)">Verified at a bridge — ask your next question here!</b>':`<button data-do="verifybridge" data-v="${idx}"${dis}>Verify within 80 m of a bridge</button>`}</div>`;
    }
    if(c.grass){
      const ok=c.grassOk&&c.grassAt&&sp&&km(sp,c.grassAt)<=0.06;
      return`<div class="alert">${body}<br>${ok?'<b style="color:var(--teal)">Verified ≥ 75 m off named streets — ask your next question here!</b>':`<button data-do="verifygrass" data-v="${idx}"${dis}>Verify ≥ 75 m from named streets</button>`}</div>`;
    }
    if(c.longshot){
      if(c.frozenUntil&&c.frozenUntil>now){
        return`<div class="alert">${body}<br><b style="color:var(--red)">FROZEN until ${uk(c.frozenUntil)}</b>${c.guess?` <span class="mut">(guessed: ${esc(c.guess)})</span>`:' <span class="mut">(time expired)</span>'}</div>`;
      }
      const rem=Math.max(0,(c.deadline||0)-now);
      return`<div class="alert">${body}<br><span class="mono">Time left to guess: ${hms(rem)}</span><div class="q" style="margin:6px 0 0"><input id="lsInput" placeholder="Station name or code (e.g. EDB)" style="flex:1;min-width:160px"${dis}><button class="btn-s" data-do="longshot" data-v="${idx}"${dis}>Submit 1 guess</button></div></div>`;
    }
    if(c.rewind&&G.last&&sp){
      const dist=km(sp,G.last);
      return`<div class="alert">${body}<br>${dist<=0.3?'<b style="color:var(--teal)">Within 300 m of your last question — ask your next question here!</b>':`<span class="mono">${dist.toFixed(2)} km from last question (walk within 0.30 km to ask)</span>`}</div>`;
    }
    if(c.fog){
      return`<div class="alert">${body}<br><span class="mut">Active until ${uk(c.until)} — every street junction requires a die roll.</span><div class="q" style="margin:6px 0 0"><button class="btn-s" data-do="fog" data-v="${idx}"${dis}>Roll die at street junction</button></div></div>`;
    }
    if(c.rightTurn){
      return`<div class="alert">${body}<br><span class="mut">Active until ${uk(c.until)} (enforced on walks).</span></div>`;
    }
    if(c.spotty){
      return`<div class="alert">${body}<br>Disabled category right now: <b>${esc(c.disabledCat||'—')}</b></div>`;
    }
    if(c.chalice>0){
      return`<div class="alert">${body}<br><span class="mut">${c.chalice} question${c.chalice===1?'':'s'} remaining.</span></div>`;
    }
    if(c.freewheel>0){
      return`<div class="alert">${body}<br><span class="mut">${c.freewheel} question${c.freewheel===1?'':'s'} remaining (must be on moving transit).</span></div>`;
    }
    if(c.chasm>0){
      return`<div class="alert">${body}<br><span class="mut">${c.chasm} randomized-roll question${c.chasm===1?'':'s'} remaining.</span></div>`;
    }
    if(c.voidLeft>0){
      return`<div class="alert">${body}<br><span class="mut">${c.voidLeft} auto-veto roll${c.voidLeft===1?'':'s'} remaining.</span></div>`;
    }
    if(c.swissClock){
      const wait=c.retryAt&&c.retryAt>now;
      return`<div class="alert">${body}<br>${wait?`<span class="mono">Next try at ${uk(c.retryAt)}</span> `:''}<button class="btn-s" data-do="swissclock" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Start 15s Blind Clap</button></div>`;
    }
    if(c.williamTell){
      const wait=c.retryAt&&c.retryAt>now;
      return`<div class="alert">${body}<br>${wait?`<span class="mono">Next try at ${uk(c.retryAt)}</span> `:''}<button class="btn-s" data-do="williamtell" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Aim at Apple (3 m)</button></div>`;
    }
    if(c.swissCheese){
      const wait=c.retryAt&&c.retryAt>now;
      return`<div class="alert">${body}<br>${wait?`<span class="mono">Next try at ${uk(c.retryAt)}</span> `:''}<button class="btn-s" data-do="swisscheese" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Plug Swiss Cheese Holes</button></div>`;
    }
    if(c.census){
      return`<div class="alert">${body}<div class="q" style="margin:6px 0 0"><button class="btn-s" data-do="verifycensus" data-v="${idx}"${dis}>Verify at town/city hall &amp; guess population</button><button data-do="droplemon" data-v="${idx}"${dis}>Forfeit (+30m Hider bonus)</button></div></div>`;
    }
    if(c.frozenDot){
      if(c.frozenUntil&&c.frozenUntil>now)return`<div class="alert">${body}<br><b style="color:var(--red)">FROZEN IN PLACE until ${uk(c.frozenUntil)}</b></div>`;
      const rem=Math.max(0,(c.checkAt||0)-now), dist=c.target&&sp?Math.round(km(sp,c.target)*1000):0;
      return`<div class="alert">${body}<br><span class="mono">Checks in ${hms(rem)} · You are ${dist} m from the Frozen Dot (stay &gt; 76 m away!)</span></div>`;
    }
    if(c.osmCurse){
      const tol=(c.osmCurse.rad||100)/1000+0.04;
      const ok=c.osmOk&&c.osmAt&&sp&&km(sp,c.osmAt)<=tol;
      const needM=c.osmCurse.minTravelKm&&c.origin&&sp?Math.round(km(sp,c.origin)*1000):null;
      const minM=c.osmCurse.minTravelKm?Math.round(c.osmCurse.minTravelKm*1000):0;
      const moveNote=needM!==null&&needM<minM?`<br><span class="mono">Travelled ${needM} m / ${minM} m required from cursed spot</span>`:'';
      return`<div class="alert">${body}${c.disabledCat?`<br>Disabled category: <b>${esc(c.disabledCat)}</b>`:''}${c.until?`<br><span class="mut">Until ${uk(c.until)}</span>`:''}${moveNote}<br>${ok?`<b style="color:var(--teal)">Verified at ${esc(c.osmCurse.label)} — ask your question here!</b>`:`<div class="q" style="margin:6px 0 0"><button class="btn-s" data-do="verifyosm" data-v="${idx}"${dis}>Verify within ${c.osmCurse.rad} m of ${esc(c.osmCurse.label)}</button>${c.lemonDrop?`<button data-do="droplemon" data-v="${idx}"${dis}>Forfeit (+${c.lemonDrop}m Hider bonus)</button>`:''}</div>`}</div>`;
    }
    if(c.walkMin){
      return`<div class="alert">${body}<br><span class="mut">Click the map and complete a continuous walk of at least <b>${Math.round(c.walkMin*1000)} m</b> to auto-clear.</span></div>`;
    }
    if(c.ransom){
      const wait=c.ransom.retryAt&&c.ransom.retryAt>now;
      return`<div class="alert">${body}<br>Scrambled word: <b class="mono" style="letter-spacing:3px;font-size:16px">${esc(c.ransom.scrambled)}</b> <span class="mut">(${c.ransom.wrong||0}/3 wrong)</span><br>${wait?`<span class="mono">Cooldown until ${uk(c.ransom.retryAt)}</span>`:`<div class="q" style="margin:6px 0 0"><input id="ransomInput" class="mono" maxlength="8" placeholder="Unscramble 6 letters" style="flex:1;min-width:140px"${dis}><button class="btn-s" data-do="ransomsub" data-v="${idx}"${dis}>Submit</button></div>`}</div>`;
    }
    if(c.egg){
      if(c.frozenUntil&&c.frozenUntil>now)return`<div class="alert">${body}<br><b style="color:var(--red)">FROZEN until ${uk(c.frozenUntil)}</b></div>`;
      const eggBtn=c.lemonDrop?`<button data-do="droplemon" data-v="${idx}"${dis}>Drop egg (+${c.lemonDrop}m Hider bonus)</button>`:`<button data-do="dropegg" data-v="${idx}"${dis}>Drop egg (take 15 min freeze)</button>`;
      return`<div class="alert">${body}<br><span class="mut">Active until ${uk(c.until)} (walk speed 3.0 km/h; cancelling rides early freezes 10 min).</span><div class="q" style="margin:6px 0 0">${eggBtn}</div></div>`;
    }
    if(c.threeLeg){
      return`<div class="alert">${body}<br><span class="mut">Active until next question or ${uk(c.until)} (walking speed 2.25 km/h, max 500 m per walk).</span></div>`;
    }
    if(c.blackout){
      return`<div class="alert">${body}<br><b style="color:var(--red)">Map shading, departure boards &amp; route planner hidden until ${uk(c.until)}.</b></div>`;
    }
    if(c.chaliceCoins>0){
      return`<div class="alert">${body}<br><span class="mut">${c.chaliceCoins} question${c.chaliceCoins===1?'':'s'} remaining (+50% coins to Hider).</span></div>`;
    }
    return`<div class="alert">${body}${c.until?`<br><span class="mut">Until ${uk(c.until)}</span>`:''}</div>`;
  }).join('');
}
// keep the seeker aboard until the first stop at least 30 minutes away, or the end of the line
async function express(cast){
  const tr=G.p.S.trip, soonest=utcNow()+1800000;
  if(!tr||tr.walk||!tr.id){cast.until=soonest;save();return render()}
  try{
    const stops=(await trip(tr.id)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
    const from=stops.findIndex(x=>x.name===tr.anchors[0].name), after=stops.slice(from+1).filter(x=>x.arrival&&!x.cancelled);
    let end=after.findIndex(x=>Date.parse(x.arrival)>=soonest);if(end<0)end=after.length-1;
    const forced=after.slice(0,end+1).map(x=>anchor(x,x.arrival));
    if(G.p.S.trip!==tr||!forced.length)return;
    if(forced.at(-1).t>tr.path.at(-1).t){
      tr.anchors=[tr.anchors[0],...forced];tr.label=forced.at(-1).name;tr.path=tr.geom?.length?[...tr.lead,...timed(tr.geom,tr.anchors)]:[...tr.lead,...tr.anchors];
      (G.patches||=[]).push({pid:'ex'+utcNow().toString(36),type:'express',tripId:tr.id,anchors:tr.anchors,label:tr.label,until:tr.path.at(-1).t});
    }
    cast.until=tr.path.at(-1).t;log(`Express Route: the seeker must stay aboard to ${tr.label}.`);
  }catch{G.msg='Couldn’t load the train’s stops. Hold the seeker aboard for 30 minutes.';cast.until=soonest}
  save();render();
}
