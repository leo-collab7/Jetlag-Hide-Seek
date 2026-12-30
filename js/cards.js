// The 100-card hider deck: 55 time bonuses, 21 power-ups and time traps, 24 curses.
// curse: [name, casting cost, effect, options]. check: full card text not verified.
const CURSES=[
 ['Drained Brain',{hand:1},'Ban three questions from different categories for the rest of the run.',{ban:1}],
 ['Gambler’s Feet',{die:[2,4,6]},'For 60 min roll a die before walking; take only that many steps (in-game: caps each walk to 50 m × roll).',{mins:60}],
 ['Jammed Door',{cards:2},'For 3 h, roll two dice before boarding any train, tube, ferry or bus; under 7, blocked for 15 min.',{mins:180}],
 ['Egg Partner',{cards:2},'Get an egg before asking. It travels with you unbroken; breaking it gives the hider 60 min.',{block:'ask',egg:'get'}],
 ['Bird Guide',{say:'Film a bird.'},'Film a bird for at least as long as the hider did (up to 15 min) before asking.',{block:'ask',askTarget:'How many minutes did you film a bird (1–15)?'}],
 ['Cairn',{say:'Build a rock tower.'},'Build a rock tower as tall as the hider’s before asking.',{block:'ask',askTarget:'How many rocks tall is your cairn?'}],
 ['Unguided Tourist',{off:1},'Find the Street View spot within 150 m before using transport or asking.',{block:'both',tourist:1}],
 ['Water Weight',{water:300},'Get 2 litres of liquid and carry it for the rest of the run before asking.',{block:'ask',waterCarry:1}],
 ['Endless Tumble',{die:[5,6]},'Roll a die 30 m and land a 5 or 6 before asking.',{block:'ask',tumble:1}],
 ['Right Turn',{cards:1},'For 60 min turn only right at street junctions.',{mins:60}],
 ['Hidden Hangman',{cards:2},'Beat the hider at five-letter hangman before asking or boarding.',{block:'both',hangman:1}],
 ['Zipped Lip',{power:1},'Seekers may talk to each other only by gestures and closed-mouth, non-word sounds. No real effect with one seeker.',{}],
 ['Archaeologist',{say:'Send a photo of a structure whose age you can verify to the century.'},'Find a verifiable structure from the same century or earlier before asking.',{block:'ask',askTarget:'Which century is your structure from (e.g. 18th)?'}],
 ['Express Route',{mins:15},'Stay on your train: no getting off for 30 min or until the line ends, whichever is sooner.',{express:1}],
 ['Gilded Inquiry',{free:1},'The hider secretly picks a question. If it is asked, it is vetoed and the hider keeps 3 new cards.',{}],
 ['Hide-and-Seek-Ception',{hand:1},'One seeker hides within 150 m and the others find them.',{two:1}],
 ['Impenetrable Fog',{die:[1,3,5]},'Roll a die to choose the path at each junction of named streets (random number if over six ways).',{mins:60,fog:1,done:1,check:1}],
 ['Passenger Princess',{cards:2},'One seeker may not help for 60 min.',{two:1}],
 ['Pong Champion',{say:'Land a die in a cup within three tries.'},'Land a die in a cup before asking; it must stay in. No practice or outside help; 5 min between tries.',{block:'ask',pong:1}],
 ['Prosperous Home',{mins:30},'Your zone grows by 50% (2 km to 3 km).',{zone:3}],
 ['Queue',{say:'You must be standing in a queue.'},'Spend 5 min queuing (lines may be combined, never repeated; each with 2 or more ahead, no cutting) before asking.',{block:'ask',queue:1}],
 ['Rewind',{say:'Pay the cost on your printed card.'},'Go back to where the last question was asked before asking again.',{block:'ask',rewind:1}],
 ['Quill',{away:.15},'Before asking, photograph found handwriting (not printed, never reused) spelling the question type.',{block:'ask'}],
 ['Seabird',{water:800,off:1},'Photograph a bird within 3 m of water before asking. Clears by itself after 60 min.',{block:'ask',mins:60,done:1}]];
const POWER={veto:'Veto Question',random:'Randomize Question',swap:'Discard & Draw',expand:'Expand Hand',dup:'Duplicate',move:'Move',trap:'Time Trap'};
const cardName=c=>c.k==='bonus'?`+${c.v} min`:c.k==='pct'?`+${c.v}% time`:c.k==='curse'?'Curse: '+c.v:c.k==='swap'?`Discard ${c.v}, Draw ${c.v+1}`:c.k==='expand'?`Expand Hand +${c.v}, Draw 1`:POWER[c.k];
const isPower=c=>!!POWER[c.k]&&c.k!=='trap';
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function newDeck(){
  const d=[], add=(n,c)=>{while(n--)d.push({...c})};
  for(const[n,v]of[[22,5],[12,10],[7,15],[2,20],[2,30]])add(n,{k:'bonus',v});
  for(const[n,v]of[[4,5],[4,10],[2,15]])add(n,{k:'pct',v}); // Vol. 1 percentage values are placeholders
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
const blocked=kind=>curses().some(c=>c.block===kind||c.block==='both')||(kind==='board'&&(G?.jam||0)>nowMs());
const bonusMinutes=el=>Math.round(G.hand.reduce((n,c)=>n+(c.k==='bonus'?c.v:c.k==='pct'?el*c.v/6e6:0),(G.trapMins||0)+(G.curseMins||0)));
const die=()=>1+(Math.random()*6|0);

// Offline-safe per-letter hash for Hidden Hangman (works asynchronously without exposing plaintext word in pub)
function hangHash(salt,pos,ch){
  const s=`${salt}|${pos}|${String(ch||'').toUpperCase()}|hsgb13`;
  let h=2166136261;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return(h>>>0).toString(36);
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
    d.innerHTML=`<h2>${esc(title)}</h2><p class="mut">${esc(desc)}</p><div class="dice-row" id="dRow">${Array.from({length:count},()=>dieHtml(0)).join('')}</div><p class="dice-res" id="dRes"></p><div class="dice-act"><button id="dRoll">Roll ${count===1?'die':count+' dice'}</button>${opts.cancel?'<button id="dCancel">Cancel</button>':''}</div>`;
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
  if(!curses().some(c=>c.name==='Jammed Door'))return true;
  const res=await rollDice(2,'Curse of the Jammed Door',`Roll 2 dice before boarding${service?' '+service:''}. You need 7 or higher; under 7 blocks boarding for 15 min.`,
    (total,rolls)=>total>=7?[`Rolled ${rolls[0]} + ${rolls[1]} = ${total} — Door opens!`,'ok']:[`Rolled ${rolls[0]} + ${rolls[1]} = ${total} — Door jammed! Wait 15 min.`,'bad']);
  if(!res)return false;
  const msg=`Jammed Door (${service||'boarding'}): rolled ${res.rolls[0]} + ${res.rolls[1]} = ${res.total}.`;
  if(res.total<7){
    const until=utcNow()+900000;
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
  if(G.pay){
    const p=G.pay;
    if(p.dup){G.hand.push({...c});G.pay=null;log(`Duplicated ${cardName(c)}.`,true)}
    else if(p.type==='bonus'&&c.k!=='bonus'&&c.k!=='pct')G.msg='Pick a time bonus.';
    else if(p.type==='mins'&&c.k!=='bonus')G.msg='Pick a flat time bonus.';
    else if(p.type==='power'&&!isPower(c))G.msg='Pick a power-up.';
    else{p.n-=p.type==='mins'?c.v:1;discard(i);if(p.n<=0){G.pay=null;effect(p.card)}}
    save();return render();
  }
  if(G.hand.length>G.max){discard(i);save();return render()}
  if(c.k==='move'&&G.locked){G.msg='Not during the endgame.';return render()}
  if(c.k==='bonus'||c.k==='pct'){G.msg='Time bonuses count if you still hold them at the end.';return render()}
  if((c.k==='veto'||c.k==='random')&&!G.pending){G.msg='There is no question to use it on.';return render()}
  let need=c.k==='swap'?c.v:0, type='any';
  if(c.k==='curse'){
    const[,cost,,o]=CURSES.find(x=>x[0]===c.v);
    const bonuses=G.hand.filter(x=>x.k==='bonus'||x.k==='pct').length;
    if(o.two)G.msg='Needs two seekers, so it can’t be played here.';
    else if(o.block&&curses().some(x=>x.block))G.msg='Only one curse blocking questions or transport at a time.';
    else if(o.zone&&(G.phase!=='seek'||G.locked))G.msg='Can only grow the zone during seeking before endgame.';
    else if(o.rewind&&!G.last)G.msg='No question has been asked yet.';
    else if((cost.cards||0)>G.hand.length-1||(cost.bonus&&!bonuses)||(cost.power&&!G.hand.some(isPower)))G.msg='You can’t pay the casting cost.';
    else if(cost.mins&&G.hand.reduce((n,x)=>n+(x.k==='bonus'?x.v:0),0)<cost.mins)G.msg=`You need ${cost.mins} minutes of time bonuses.`;
    else if(cost.away&&km(where(G.p.S),station(where(G.p.S)).ll)<cost.away)G.msg='The seeker must be at least 150 m from every station.';
    else if(cost.off&&G.p.S.trip&&!G.p.S.trip.walk)G.msg='The seeker must be off transport.';
    else if(o.express&&!(G.p.S.trip?.anchors&&G.p.S.trip.kind!=='bus'&&G.p.S.trip.kind!=='ferry'&&utcNow()>=(G.p.S.trip.dep||0)))G.msg='The seeker isn’t aboard a train right now.';
    else if(cost.say&&!window.confirm('Casting cost: '+cost.say+' Done?'))return;
    if(G.msg)return render();
    if(cost.water){
      const dist=typeof cost.water==='number'?cost.water:800;
      const found=await osm(`way(around:${dist},${where(G.p.S)})[~"^(natural|waterway)$"~"^(water|coastline|river|stream|canal)$"];out ids 1;`)
        .then(x=>x.length).catch(()=>window.confirm(`Couldn’t check the map. Is the seeker within ${dist} m of water?`));
      i=G.hand.indexOf(c);if(i<0)return;
      if(!found){G.msg=`No water within ${dist} m of the seeker.`;return render()}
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
    need=cost.cards||cost.bonus||cost.power||cost.mins||0;if(cost.mins)type='mins';if(cost.bonus)type='bonus';if(cost.power)type='power';
    if(cost.hand){G.hand.splice(i,1);G.discard.push(c,...G.hand.splice(0));effect(c);save();return render()}
  }else if(c.k==='swap'&&need>G.hand.length-1){G.msg='Not enough other cards to discard.';return render()}
  G.hand.splice(i,1);G.discard.push(c);
  if(need)G.pay={card:c,n:need,type};else effect(c);
  save();render();
}
function effect(c){
  if(c.k==='veto'&&G.pending){(G.vetoed||=[]).push(G.pending.id);G.pending=null;log('Question vetoed: no reward, and it is removed for this round.')}
  if(c.k==='random'){
    const now=RULE[G.pending.id], pool=Q.filter(q=>q.cat===now.cat&&q.id!==now.id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)&&!q.riding&&q.r!==0);
    const q=pool[Math.random()*pool.length|0];
    if(q){Object.assign(G.pending,{id:q.id,label:'',error:'',r:q.r});log(`Question randomised to: ${q.label}`)}
  }
  if(c.k==='swap')G.hand.push(...take(c.v+1));
  if(c.k==='expand'){G.max+=c.v;G.hand.push(...take(1))}
  if(c.k==='dup'&&G.hand.length)G.pay={dup:true};
  if(c.k==='trap'){
    const t=(window.prompt('Trap which station? Name or code (e.g. KGX, NIBF)')||'').trim().toLowerCase();
    const s=t&&(STATIONS.find(x=>x.c.toLowerCase()===t)||STATIONS.find(x=>x.n.toLowerCase().includes(t)));
    if(!s){G.hand.push(G.discard.pop());G.msg='No station matched; card kept.';return}
    G.traps.push({c:s.c,at:utcNow()});log(`A time trap has been set at ${s.n}.`);
  }
  if(c.k==='move'){
    G.discard.push(...G.hand.splice(0));G.moveAt=utcNow();G.moveUntil=G.moveAt+3600000;G.pending=null;
    G.p.H.pos=G.hide.ll;G.p.H.res=[];log(`Hider is moving from ${G.hide.name}. Seeker is frozen for 60 min.`);
  }
  if(c.k==='curse'){
    const[name,,text,o]=CURSES.find(x=>x[0]===c.v);
    if(name==='Gilded Inquiry'){G.gildPick=true;log('Hider casts the Curse of the Gilded Inquiry.');return}
    const cid='c'+utcNow().toString(36)+Math.random().toString(36).slice(2,5);
    const cast={cid,name,text,block:o.block,check:o.check,rewind:o.rewind,queue:o.queue,queued:0,done:o.done,egg:o.egg,waterCarry:o.waterCarry,tumble:o.tumble,tries:0,fog:o.fog,pong:o.pong,until:o.mins?utcNow()+o.mins*60000:0};
    if(o.hangman){
      const raw=(window.prompt('Enter a secret 5-letter word for Hangman (leave blank for a random word):')||'').trim().toUpperCase();
      const word=/^[A-Z]{5}$/.test(raw)?raw:randomWord();
      cast.hang={word,salt:cid,hashes:[...word].map((ch,idx)=>hangHash(cid,idx,ch)),guessed:[],wrong:0};
    }
    if(o.tourist){
      const sp=where(G.p.S), ang=Math.random()*Math.PI*2, dist=0.08+Math.random()*0.06; // 80–140 m
      const lat=sp[0]+(dist/111.32)*Math.cos(ang), lon=sp[1]+(dist/(111.32*Math.cos(sp[0]*Math.PI/180)))*Math.sin(ang);
      cast.target=[+lat.toFixed(5),+lon.toFixed(5)];
    }
    if(o.askTarget){
      const val=(window.prompt(o.askTarget)||'').trim();
      if(val)cast.targetNote=val;
    }
    G.curses.push(cast);if(o.express)express(cast);
    if(o.ban)G.banPick=3;if(o.zone)G.zoneR=o.zone;
    log(`Hider casts the Curse of the ${name}.`);
  }
}
let curseHover=null;
function curseCost(cost,o){
  const parts=[];
  if(cost.hand)parts.push('Discard your hand');
  if(cost.cards)parts.push(`Discard ${cost.cards} card${cost.cards>1?'s':''}`);
  if(cost.power)parts.push('Discard a power-up');
  if(cost.mins)parts.push(`Discard ${cost.mins}+ min of time bonuses`);
  if(cost.bonus)parts.push('Discard a time bonus');
  if(cost.free)parts.push('Seeker’s next question is free');
  if(cost.die)parts.push(`Roll a die (${cost.die.join(', ')} = no effect)`);
  if(cost.away)parts.push(`Seeker at least ${Math.round(cost.away*1000)} m from any station`);
  if(cost.off)parts.push('Seeker off transport');
  if(cost.water)parts.push(`Seeker within ${typeof cost.water==='number'?cost.water:800} m of water`);
  if(cost.say)parts.push(cost.say.replace(/\.$/,''));
  if(o?.two)parts.push('Needs two seekers — unplayable here');
  return parts.join('; ');
}
function curseTip(c){
  if(c.k!=='curse')return'';
  const[,cost,text,o]=CURSES.find(y=>y[0]===c.v)||[];
  if(!text)return'';
  const cc=curseCost(cost,o);
  return(cc?`Cost: ${cc}. `:'')+text;
}
function curseTipHtml(name){
  const[,cost,text,o]=CURSES.find(y=>y[0]===name)||[];
  if(!text)return'';
  const cc=curseCost(cost,o);
  return`<b>${esc(name)}</b>${cc?`<br><span class="mut">Cost: ${esc(cc)}</span>`:''}<br>${esc(text)}`;
}
function cardBtn(act,i,c){
  const tip=c.k==='curse'?curseTip(c):'';
  return`<button data-do="${act}" data-v="${i}"${c.k==='curse'?` data-curse="${esc(c.v)}" title="${esc(tip)}"`:''}${G?.paused||G?.pausing?' disabled':''}>${esc(cardName(c))}</button>`;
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
  let h=`<h2>Your cards (${G.hand.length} of ${G.max})</h2>`;
  const drawTip=curseHover?.do==='keep'&&G.draw?.cards.some(c=>c.k==='curse'&&c.v===curseHover.name)?curseTipHtml(curseHover.name):'';
  const handTip=curseHover?.do==='play'&&G.hand.some(c=>c.k==='curse'&&c.v===curseHover.name)?curseTipHtml(curseHover.name):'';
  if(!drawTip&&!handTip)curseHover=null;
  const extraDraws=G.drawQueue?.length?` <span class="mut">(+${G.drawQueue.length} more waiting)</span>`:'';
  if(G.draw)h+=`<div class="alert">Keep ${G.draw.keep} of these.${extraDraws}<div class="q">${G.draw.cards.map((c,i)=>cardBtn('keep',i,c)).join('')}</div><p class="tip" id="draw-tip"${drawTip?'':' hidden'}>${drawTip}</p></div>`;
  if(G.pay)h+=`<p class="alert">${G.pay.dup?'Pick a card to duplicate.':`Discard ${G.pay.n} more ${G.pay.type==='bonus'?'time bonus':G.pay.type==='power'?'power-up':G.pay.type==='mins'?'minutes of time bonuses':'card(s)'}: tap below.`}</p>`;
  else if(G.hand.length>G.max)h+='<p class="alert">Over your hand limit. Tap a card to discard it.</p>';
  if(G.msg)h+=`<p class="mut">${esc(G.msg)}</p>`;
  if(G.banPick){const used=G.banned.map(id=>RULE[id].cat);
    h+=`<p>Ban ${G.banPick} more: <select id="ban"><option value="">Choose a question</option>${Q.filter(q=>!used.includes(q.cat)&&q.id!==G.pending?.id&&!G.count[q.id]&&!G.vetoed?.includes(q.id)).map(q=>`<option value="${esc(q.id)}">${esc(q.cat+': '+q.label)}</option>`).join('')}</select></p>`}
  if(G.gildPick)h+=`<p>Secretly pick a question: <select id="gild"><option value="">Choose a question</option>${Q.filter(q=>!G.banned.includes(q.id)&&!G.count[q.id]&&!G.vetoed?.includes(q.id)).map(q=>`<option value="${esc(q.id)}">${esc(q.cat+': '+q.label)}</option>`).join('')}</select></p>`;
  return h+`<div class="q">${G.hand.map((c,i)=>cardBtn('play',i,c)).join('')}</div><p class="tip" id="hand-tip"${handTip?'':' hidden'}>${handTip}</p>`;
}
function hangPanel(c,idx){
  const g=c.hang, masked=hangMasked(c);
  const revealed=masked.replace(/\s+/g,'');
  const keys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(ch=>{
    const used=(g.guessed||[]).includes(ch), hit=used&&revealed.includes(ch);
    return`<button data-do="hang" data-v="${idx}:${ch}" class="${used?(hit?'hit':'miss'):''}" ${used||G?.paused||G?.pausing?'disabled':''}>${ch}</button>`;
  }).join('');
  return`<div class="hang-word">${masked}</div><p class="mut">Wrong guesses: ${g.wrong||0} of 6${g.note?' — '+esc(g.note):''}</p><div class="hang-keys">${keys}</div>`;
}
function guessHang(val){
  if(G?.paused||G?.pausing)return;
  const [idxStr,ch]=val.split(':'), idx=+idxStr, c=G.curses[idx];
  if(!c?.hang||(c.hang.guessed||[]).includes(ch))return;
  if(ROLE==='S'){
    const cid=c.cid||c.name, g=c.hang;
    const salt=g.salt||cid, hashes=g.hashes||[];
    const guessed=[...(g.guessed||[]),ch];
    const hit=hashes.some((h,pos)=>hangHash(salt,pos,ch)===h);
    const wrong=(g.wrong||0)+(hit?0:1);
    const solved=hashes.length>0&&hashes.every((h,pos)=>guessed.some(x=>hangHash(salt,pos,x)===h));
    if(solved){
      const word=hashes.map((h,pos)=>guessed.find(x=>hangHash(salt,pos,x)===h)||'?').join('');
      seekerCurseOp(cid,op=>{op.cleared=true;op.hang={salt,hashes,guessed,wrong,note:''}},`Seeker solved Hidden Hangman (${word}) and cleared the curse!`);
    }else if(wrong>=6){
      const nw=randomWord(), ns=cid+'_'+utcNow().toString(36);
      const nh=[...nw].map((x,pos)=>hangHash(ns,pos,x));
      seekerCurseOp(cid,op=>{op.hang={salt:ns,hashes:nh,guessed:[],wrong:0,note:'6 wrong guesses — try a new 5-letter word.'}},'Hidden Hangman: 6 wrong guesses; new 5-letter word started.');
    }else{
      seekerCurseOp(cid,op=>{op.hang={salt,hashes,guessed,wrong,note:''}});
    }
    return;
  }
  const g=c.hang;g.guessed.push(ch);g.note='';
  if(!g.word.includes(ch))g.wrong++;
  if([...g.word].every(x=>g.guessed.includes(x))){
    G.curses.splice(idx,1);log(`Seeker solved Hidden Hangman (${g.word}) and cleared the curse!`);
  }else if(g.wrong>=6){
    const prev=g.word, nw=randomWord(), ns=(c.cid||c.name)+'_'+utcNow().toString(36);
    c.hang={word:nw,salt:ns,hashes:[...nw].map((x,pos)=>hangHash(ns,pos,x)),guessed:[],wrong:0,note:`Missed “${prev}” — try a new word.`};
    log(`Hidden Hangman: missed ${prev}; new 5-letter word started.`);
  }
  save();render();
}
async function rollTumble(idx){
  if(G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c)return;
  const res=await rollDice(1,'Curse of the Endless Tumble','Roll a 5 or 6 to clear the curse.',
    total=>total>=5?[`Rolled ${total} — Curse cleared!`,'ok']:[`Rolled ${total} — Need 5 or 6. Roll again!`,'bad']);
  if(!res)return;
  if(ROLE==='S'){
    const cid=c.cid||c.name, tries=(c.tries||0)+1;
    if(res.total>=5)seekerCurseOp(cid,op=>{op.tries=tries;op.cleared=true},`Endless Tumble: rolled ${res.total} (attempt ${tries}) — curse cleared!`);
    else seekerCurseOp(cid,op=>{op.tries=tries},`Endless Tumble: rolled ${res.total} (attempt ${tries}).`);
    return;
  }
  if(G.curses[idx]!==c)return;
  c.tries=(c.tries||0)+1;
  if(res.total>=5){G.curses.splice(idx,1);log(`Endless Tumble: rolled ${res.total} (attempt ${c.tries}) — curse cleared!`)}
  else log(`Endless Tumble: rolled ${res.total} (attempt ${c.tries}).`);
  save();render();
}
async function rollFog(idx){
  if(G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c)return;
  const res=await rollDice(1,'Impenetrable Fog — Junction','Follow the street exit matching the die roll.',
    total=>[`Rolled ${total} — take exit #${total}.`,'ok']);
  if(!res)return;
  if(ROLE==='S'){seekerMutate(null,`Impenetrable Fog junction roll: ${res.total}.`);return}
  log(`Impenetrable Fog junction roll: ${res.total}.`);render();
}
function hiderCurseStatus(){
  const list=curses();
  if(!list.length)return'';
  return'<h2>Active curses on Seeker</h2>'+list.map(c=>`<div class="alert"><b>Curse of the ${esc(c.name)}</b>${c.until?` <span class="mut">until ${uk(c.until)}</span>`:''}${c.hang?`<br><span class="mut">Word: <b class="mono">${esc(c.hang.word||hangMasked(c))}</b> (${c.hang.wrong||0}/6 wrong)</span>`:''}${c.name==='Jammed Door'&&(G.jam||0)>nowMs()?`<br><span class="mono">Locked out until ${uk(G.jam)}</span>`:''}</div>`).join('');
}
function cursePanel(){
  const dis=G?.paused||G?.pausing?' disabled':'';
  return curses().map(c=>{
    const idx=G.curses.indexOf(c);
    let body=`<b>Curse of the ${esc(c.name)}</b><br>${esc(c.text)}${c.check?' <span class="mut">Check your printed card.</span>':''}`;
    if(c.targetNote)body+=`<br><span class="mut">Target: ${esc(c.targetNote)}</span>`;
    if(c.name==='Jammed Door'&&(G.jam||0)>nowMs())body+=`<br><span class="mono">Locked out of boarding until ${uk(G.jam)}</span>`;
    if(c.hang)return`<div class="alert">${body}${hangPanel(c,idx)}</div>`;
    if(c.tumble)return`<div class="alert">${body}<br><button data-do="tumble" data-v="${idx}"${dis}>Roll die (need 5 or 6)</button>${c.tries?` <span class="mut">Attempts: ${c.tries}</span>`:''}</div>`;
    if(c.egg==='get')return`<div class="alert">${body}<br><button data-do="egg" data-v="${idx}"${dis}>Got an egg</button></div>`;
    if(c.egg==='carry')return`<div class="alert"><b>Egg Partner (carrying)</b><br>Keep your egg unbroken for the rest of the run.<br><button data-do="egg" data-v="${idx}"${dis}>Egg broke (+60 min to hider)</button></div>`;
    if(c.waterCarry&&!c.carrying)return`<div class="alert">${body}<br><button data-do="watergot" data-v="${idx}"${dis}>Got 2 L of liquid</button></div>`;
    if(c.carrying)return`<div class="alert"><b>Water Weight (carrying)</b><br>Carrying 2 L of liquid for the rest of the run.</div>`;
    if(c.pong){
      const wait=c.retryAt&&c.retryAt>nowMs();
      return`<div class="alert">${body}<br>${wait?`<span class="mono">Retry after ${uk(c.retryAt)}</span> `:''}<button data-do="clear" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Landed it! (Done)</button> <button data-do="pongmiss" data-v="${idx}" ${wait||G?.paused||G?.pausing?'disabled':''}>Missed (5 min wait)</button></div>`;
    }
    if(c.target){
      const dist=km(where(G.p.S),c.target);
      return`<div class="alert">${body}<br><a target="_blank" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${c.target}">Open target Street View</a><br><span class="mut">Walk within 40 m of the spot to auto-clear.</span> <button data-do="clear" data-v="${idx}"${dis}>${dist<=.04?'Arrived — Clear':'Clear manually'}</button></div>`;
    }
    if(c.rewind&&G.last){
      const dist=km(where(G.p.S),G.last);
      return`<div class="alert">${body}<br><span class="mono">${dist.toFixed(2)} km from last question (need ≤ 0.30 km)</span><br><button data-do="clear" data-v="${idx}" ${dist>.3||G?.paused||G?.pausing?'disabled':''}>Done</button></div>`;
    }
    if(c.fog)return`<div class="alert">${body}<br><button data-do="fog" data-v="${idx}"${dis}>Roll for junction</button> ${c.until?'Until '+uk(c.until)+' ':''}<button data-do="clear" data-v="${idx}"${dis}>Done</button></div>`;
    return`<div class="alert">${body}<br>${c.queue?queueRow(c):''}${c.until?'Until '+uk(c.until)+' ':''}${!c.until||c.done?`<button data-do="clear" data-v="${idx}" ${(c.queue&&queued(c)<300000)||G?.paused||G?.pausing?'disabled':''}>Done</button>`:''}</div>`;
  }).join('');
}
function clearCurse(i){
  if(G?.paused||G?.pausing)return;
  const c=G.curses[i];if(!c)return;
  if(c.rewind&&G.last&&km(where(G.p.S),G.last)>.3){window.alert('Go back to within 300 m of your last question first.');return}
  if(ROLE==='S'){
    seekerCurseOp(c.cid||c.name,op=>{op.cleared=true},`Seeker clears the Curse of the ${c.name}.`);
    return;
  }
  G.curses.splice(i,1);log(`Seeker clears the Curse of the ${c.name}.`);save();render();
}
function eggAction(i){
  if(G?.paused||G?.pausing)return;
  const c=G.curses[i];if(!c)return;
  if(ROLE==='S'){
    const cid=c.cid||c.name;
    if(c.egg==='get')seekerCurseOp(cid,op=>{op.egg='carry'},'Seeker got an Egg Partner. Keep it unbroken!');
    else seekerCurseOp(cid,op=>{op.egg='broke';op.cleared=true},'Egg Partner broke! +60 min bonus for the hider.');
    return;
  }
  if(c.egg==='get'){c.block=null;c.egg='carry';log('Seeker got an Egg Partner. Keep it unbroken!')}
  else{G.curseMins=(G.curseMins||0)+60;G.curses.splice(i,1);log('Egg Partner broke! +60 min bonus for the hider.')}
  save();render();
}
const queued=c=>(c.queued||0)+(c.joined?nowMs()-c.joined:0);
const queueRow=c=>`${(queued(c)/60000).toFixed(1)} of 5 min queued <button data-do="queue" data-v="${G.curses.indexOf(c)}"${G?.paused||G?.pausing?' disabled':''}>${c.joined?'I’ve left the line':'I’m in a line'}</button> `;
// keep the seeker aboard until the first stop at least 30 minutes away, or the end of the line
async function express(cast){
  const tr=G.p.S.trip, soonest=utcNow()+1800000;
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
