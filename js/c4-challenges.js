// Connect 4 Across America — Exact 18-Card Capitol Challenge Deck & Browser-Enforced Mini-Games
// Identical 18-card deck shuffled independently for each player; drawn within 0.4 mi of an unclaimed State Capitol.

const C4_DECK_DEF = [
  { id:'claim_now_1', name:'Claim Immediately, But…', hrs:0.0, cost:0, mode:'instant_tax',
    summary:'Instant claim; next flight costs +$150.',
    osmFilter:null, venueLabel:null },
  { id:'claim_now_2', name:'Claim Immediately, But…', hrs:0.0, cost:0, mode:'instant_tax',
    summary:'Instant claim; next flight costs +$150.',
    osmFilter:null, venueLabel:null },
  { id:'dance_song', name:'Dance To State Song', hrs:0.5, cost:0, mode:'rhythm',
    summary:'Fastest standard claim; no penalty. Tap the 8-beat rhythm to the state song.',
    osmFilter:null, venueLabel:'Capitol steps' },
  { id:'statue', name:'Find & Recreate Statue', hrs:1.0, cost:0, mode:'statue',
    summary:'Find a real mapped statue/monument (>100 m from capitol) and hold pose.',
    osmFilter:'["historic"~"^(monument|memorial|statue)$"]', venueLabel:'monument or statue' },
  { id:'bugs', name:'Catch 3 Local Bugs', hrs:1.5, cost:0, mode:'bugs',
    summary:'20% chance to take +1.0 hr. Travel to a park and catch 3 distinct bug species.',
    osmFilter:'["leisure"~"^(park|nature_reserve|garden)$"]', venueLabel:'park or nature reserve' },
  { id:'paper', name:'Local Paper Puzzle', hrs:1.0, cost:5, mode:'paper',
    summary:'15% chance to auto-redraw (no paper). Visit a local shop and solve the 5-letter state puzzle.',
    osmFilter:'["shop"~"^(newsagent|convenience|supermarket|books)$"]', venueLabel:'newsstand or local shop' },
  { id:'dessert', name:'Eat State Dessert', hrs:1.0, cost:20, mode:'meal', meal:true,
    summary:'Counts as daily meal. Visit a local bakery or café and enjoy the state dessert.',
    osmFilter:'[~"^(shop|amenity)$"~"^(bakery|pastry|cafe|ice_cream|restaurant)$"]', venueLabel:'bakery or café' },
  { id:'dish', name:'Eat State Dish', hrs:1.5, cost:35, mode:'meal', meal:true,
    summary:'Counts as daily meal. Visit a local restaurant and eat the state dish.',
    osmFilter:'["amenity"~"^(restaurant|diner|cafe)$"]', venueLabel:'local restaurant' },
  { id:'spicy', name:'Eat Spicy Food', hrs:1.5, cost:40, mode:'spicy', meal:true, nextMoveDelayHrs:0.5,
    summary:'Counts as daily meal; -0.5 hrs next move (30 min recovery delay before next departure).',
    osmFilter:'["amenity"="restaurant"]', venueLabel:'spicy food restaurant' },
  { id:'museum', name:'Go To A Museum', hrs:1.5, cost:45, mode:'museum',
    summary:'Reliable mid-tier claim. Visit a mapped museum and pass the 3-question exhibit check.',
    osmFilter:'["tourism"="museum"]', venueLabel:'museum' },
  { id:'paint_face', name:'Paint Teammate’s Face', hrs:1.5, cost:30, mode:'paint_face',
    summary:'Standard mid-tier claim. Buy $30 supplies and paint your teammate’s face on canvas.',
    osmFilter:'["shop"~"^(supermarket|department_store|variety_store|art|craft|convenience)$"]', venueLabel:'art/supply store' },
  { id:'paint_land', name:'Paint Local Landscape', hrs:2.0, cost:50, mode:'paint_land',
    summary:'Moderate time & supply sink. Buy $50 supplies and paint a 3-color local landscape.',
    osmFilter:'["leisure"~"^(park|viewpoint|garden)$"]', venueLabel:'scenic park or viewpoint' },
  { id:'pedicure', name:'Get A Pedicure', hrs:2.0, cost:90, mode:'dwell',
    summary:'Cannot be rushed; high cash drain. Visit a mapped nail/beauty salon for 2.0 hrs.',
    osmFilter:'["shop"~"^(beauty|hairdresser|massage)$"]', venueLabel:'beauty or nail salon' },
  { id:'treasure', name:'Bury A Treasure', hrs:1.5, cost:110, mode:'treasure',
    summary:'Highest cash cost ($50+ item + shovel). Bury a $50 pin in a local park (opponents can dig it up!).',
    osmFilter:'["leisure"~"^(park|nature_reserve|wood)$"]', venueLabel:'park or woods' },
  { id:'intoxicated', name:'Get Intoxicated', hrs:2.0, cost:80, mode:'drunk', noDriveHrs:3.0,
    summary:'Blocks driving for 3.0 hrs (flights, Uber & Amtrak OK). Visit a local bar.',
    osmFilter:'["amenity"~"^(bar|pub|brewery|biergarten)$"]', venueLabel:'bar or pub' },
  { id:'bowl', name:'Bowl A Strike', hrs:2.5, cost:35, mode:'bowling', minHrs:1.0, maxHrs:4.0,
    summary:'High variance: 1.0 to 4.0 hrs RNG. Drive to a bowling alley and bowl a strike on the lane.',
    osmFilter:'["leisure"="bowling_alley"]', venueLabel:'bowling alley' },
  { id:'busk', name:'Busk For $1', hrs:2.5, cost:0, mode:'busk', minHrs:1.0, maxHrs:4.5,
    summary:'Gains +$1 to +$15; 1.0 to 4.5 hrs RNG. Perform on a downtown plaza until you earn tips.',
    osmFilter:'["amenity"~"^(marketplace|arts_centre|theatre|cafe)$"]', venueLabel:'downtown plaza' },
  { id:'event', name:'Attend A Local Event', hrs:3.0, cost:25, mode:'dwell',
    summary:'Prime veto target due to 3.0 hr time lock. Visit a local theatre, stadium, or event venue.',
    osmFilter:'[~"^(amenity|leisure)$"~"^(theatre|arts_centre|stadium|cinema|events_venue)$"]', venueLabel:'local event venue' }
];
const C4_CARD_MAP = Object.fromEntries(C4_DECK_DEF.map(c => [c.id, c]));

function c4NewDeck() {
  const arr = C4_DECK_DEF.map(c => c.id);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Multi-mirror OSM Overpass lookup for real local venues within ~15 miles of the State Capitol
const C4_OVERPASS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter'
];
async function c4FindChallengeVenue(capLL, card) {
  if (!card.osmFilter) return { name: card.venueLabel || 'State Capitol', ll: capLL, distMi: 0, osmFound: true };
  const radii = [4000, 14000, 28000];
  for (const r of radii) {
    const q = `[out:json][timeout:14];nwr(around:${r},${capLL[0].toFixed(4)},${capLL[1].toFixed(4)})${card.osmFilter};out center 25;`;
    for (const url of C4_OVERPASS) {
      try {
        const res = await fetchTimeout(url, { method:'POST', body: new URLSearchParams({ data: q }) }, 8000);
        if (!res.ok) continue;
        const j = await res.json();
        const els = (j.elements || []).map(e => {
          const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          const d = miles(capLL, [lat, lon]);
          if (card.mode === 'statue' && d < 0.08) return null; // >100m from capitol
          return { name: e.tags?.name || e.tags?.brand || (`Local ${card.venueLabel}`), ll: [+lat.toFixed(5), +lon.toFixed(5)], distMi: +d.toFixed(2), osmFound: true };
        }).filter(Boolean).sort((a, b) => a.distMi - b.distMi);
        if (els.length) return els[Math.min(els.length - 1, Math.random() * Math.min(3, els.length) | 0)];
        break; // query succeeded with 0 results -> widen radius
      } catch {}
    }
  }
  // Graceful downtown fallback ~0.8–2.2 mi from capitol so players are never soft-locked by Overpass rate limits
  const ang = Math.random() * Math.PI * 2;
  const distMi = 0.7 + Math.random() * 1.4;
  const dLat = (distMi * 1.609 / 111.32) * Math.cos(ang);
  const dLon = (distMi * 1.609 / (111.32 * Math.cos(capLL[0] * Math.PI / 180))) * Math.sin(ang);
  return {
    name: `Downtown ${card.venueLabel || 'Venue'}`,
    ll: [+(capLL[0] + dLat).toFixed(5), +(capLL[1] + dLon).toFixed(5)],
    distMi: +distMi.toFixed(2),
    osmFound: false
  };
}

// =========================================================================
// Interactive Browser Mini-Games for Physical Challenges
// Each resolves with { ok: true, hrsOverride, cashDelta, note } or { ok: false }
// =========================================================================
function c4PlayMiniGame(card, stateObj) {
  const d = $('c4ChalDlg');
  if (!d) return Promise.resolve({ ok: true, hrsOverride: card.hrs, cashDelta: 0, note: '' });

  // 1. BOWL A STRIKE — Interactive Canvas Bowling Lane (1.0 to 4.0 hrs RNG)
  if (card.mode === 'bowling') {
    return new Promise(resolve => {
      let frame = 1, phase = 'aim', aim = 0, aimDir = 1, power = 50, powDir = 1, raf = 0, ball = null, pins = [];
      const resetPins = () => {
        pins = [];
        const rows = [[0], [-14, 14], [-28, 0, 28], [-42, -14, 14, 42]];
        rows.forEach((xs, r) => xs.forEach(x => pins.push({ x: 180 + x, y: 74 - r * 16, up: true })));
      };
      resetPins();
      d.innerHTML = `<h2>🎳 Bowl A Strike (${esc(stateObj.name)})</h2>
        <p class="mut">Lock your aim, then lock power in the green pocket! Each frame costs game time (1.0–4.0 hrs total). Bowl a strike to claim!</p>
        <canvas id="c4Cv" width="360" height="260" style="width:100%;border:1px solid var(--ink);background:#1b1e23;display:block;margin:8px 0"></canvas>
        <p id="c4MgStat" class="mono" style="margin:6px 0">Frame 1 · Click LOCK AIM</p>
        <div class="dice-act"><button id="c4MgAct" class="btn-h">Lock Aim</button><button id="c4MgCancel">Cancel</button></div>`;
      const cv = $('c4Cv'), ctx = cv.getContext('2d'), stat = $('c4MgStat'), btn = $('c4MgAct');
      const done = res => { cancelAnimationFrame(raf); d.oncancel = null; if (d.open) d.close(); resolve(res); };
      $('c4MgCancel').onclick = () => done({ ok: false });
      d.oncancel = e => { e.preventDefault(); done({ ok: false }); };

      const loop = () => {
        ctx.fillStyle = '#1b1e23'; ctx.fillRect(0, 0, 360, 260);
        // Lane planks + gutters
        ctx.fillStyle = '#333'; ctx.fillRect(95, 16, 170, 232);
        ctx.fillStyle = '#c89b54'; ctx.fillRect(112, 16, 136, 232);
        // Green strike pocket guide
        ctx.fillStyle = 'rgba(0,122,120,0.32)'; ctx.fillRect(166, 16, 28, 232);
        // Pins
        pins.forEach(p => {
          ctx.fillStyle = p.up ? '#fff' : '#666';
          ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
          if (p.up) { ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 1.5; ctx.stroke(); }
        });
        if (phase === 'aim') {
          aim += aimDir * 2.1;
          if (aim > 56 || aim < -56) aimDir *= -1;
          ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(180, 230); ctx.lineTo(180 + aim, 70); ctx.stroke();
        } else if (phase === 'power') {
          power += powDir * 2.6;
          if (power >= 100 || power <= 10) powDir *= -1;
          ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(180, 230); ctx.lineTo(180 + aim, 70); ctx.stroke();
          // Power bar
          ctx.fillStyle = '#111'; ctx.fillRect(28, 40, 24, 180);
          ctx.fillStyle = '#007a78'; ctx.fillRect(28, 72, 24, 48);
          ctx.fillStyle = '#ffb000'; ctx.fillRect(30, 220 - power * 1.8, 20, 8);
        } else if (phase === 'roll' && ball) {
          ball.y -= 7.5; ball.x += ball.vx;
          ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 11, 0, Math.PI * 2); ctx.fill();
          if (ball.y <= 76) {
            const err = Math.abs(ball.x - 180);
            const powErr = Math.abs(power - 72);
            const isStrike = (err <= 13 && powErr <= 20) || (frame >= 7);
            if (isStrike) {
              pins.forEach(p => p.up = false);
              phase = 'won';
              const hrs = +(Math.min(4.0, Math.max(1.0, 0.85 + frame * 0.42 + (Math.random() * 0.35 - 0.15)))).toFixed(2);
              stat.innerHTML = `<b style="color:var(--teal)">STRIKE on Frame ${frame}!</b> Total bowling time: <b>${hrs} hrs</b>.`;
              btn.textContent = `Start ${hrs}h bowling dwell`; btn.className = 'btn-fill-s';
              btn.onclick = () => done({ ok: true, hrsOverride: hrs, cashDelta: 0, note: `Strike on Frame ${frame} (${hrs} hrs)` });
            } else {
              const knocked = Math.max(2, Math.min(9, Math.round(10 - err / 7)));
              pins.slice(0, knocked).forEach(p => p.up = false);
              frame++;
              phase = 'aim'; resetPins();
              stat.textContent = `Knocked ${knocked}/10 pins! Frame ${frame} — Lock Aim again`;
              btn.textContent = 'Lock Aim';
            }
          }
        }
        if (phase !== 'won') raf = requestAnimationFrame(loop);
      };
      btn.onclick = () => {
        if (phase === 'aim') { phase = 'power'; btn.textContent = 'Bowl!'; stat.textContent = `Frame ${frame} · Hit the green power zone!`; }
        else if (phase === 'power') { phase = 'roll'; ball = { x: 180, y: 230, vx: aim / 21 }; }
      };
      d.showModal();
      raf = requestAnimationFrame(loop);
    });
  }

  // 2. CATCH 3 LOCAL BUGS — Interactive Canvas Bug Swatter (1.5 hrs + 20% chance of +1.0 hr)
  if (card.mode === 'bugs') {
    return new Promise(resolve => {
      const species = [
        { name:'Beetle', icon:'🪲' }, { name:'Butterfly', icon:'🦋' },
        { name:'Grasshopper', icon:'🦗' }, { name:'Bee', icon:'🐝' }, { name:'Ladybug', icon:'🐞' }
      ];
      const bugs = species.map(sp => ({
        ...sp, x: 40 + Math.random() * 280, y: 40 + Math.random() * 160,
        vx: (Math.random() - 0.5) * 4.4, vy: (Math.random() - 0.5) * 4.4, caught: false
      }));
      const caught = [];
      let misses = 0, raf = 0;
      d.innerHTML = `<h2>🪲 Catch 3 Local Bugs (${esc(stateObj.name)})</h2>
        <p class="mut">Tap 3 <b>different</b> moving bug species in the park! (20% chance of +1.0 hr overrun on completion.)</p>
        <canvas id="c4Cv" width="360" height="230" style="width:100%;border:1px solid var(--ink);background:#1f3b28;display:block;margin:8px 0;cursor:crosshair"></canvas>
        <p id="c4MgStat" class="mono" style="margin:6px 0">Caught: 0 / 3 distinct species</p>
        <div class="dice-act"><button id="c4MgCancel">Cancel</button></div>`;
      const cv = $('c4Cv'), ctx = cv.getContext('2d'), stat = $('c4MgStat');
      const done = res => { cancelAnimationFrame(raf); d.oncancel = null; if (d.open) d.close(); resolve(res); };
      $('c4MgCancel').onclick = () => done({ ok: false });
      d.oncancel = e => { e.preventDefault(); done({ ok: false }); };

      cv.onclick = e => {
        if (caught.length >= 3) return;
        const rect = cv.getBoundingClientRect();
        const mx = (e.clientX - rect.left) * (cv.width / rect.width), my = (e.clientY - rect.top) * (cv.height / rect.height);
        const hit = bugs.find(b => !b.caught && Math.hypot(b.x - mx, b.y - my) <= 24);
        if (hit) {
          hit.caught = true; caught.push(hit.name);
          stat.textContent = `Caught: ${caught.length}/3 (${caught.join(', ')})`;
          if (caught.length >= 3) {
            cancelAnimationFrame(raf);
            const overrun = Math.random() < (misses >= 3 ? 0.30 : 0.20);
            const hrs = overrun ? 2.5 : 1.5;
            stat.innerHTML = `<b style="color:${overrun ? 'var(--amber)' : 'var(--teal)'}">Caught ${caught.join(', ')}!</b> ${overrun ? '20% RNG triggered: +1.0 hr overrun (2.5 hrs total).' : 'Clean catch: 1.5 hrs.'}`;
            d.querySelector('.dice-act').innerHTML = `<button id="c4MgGo" class="btn-fill-s">Continue (${hrs} hrs)</button>`;
            $('c4MgGo').onclick = () => done({ ok: true, hrsOverride: hrs, cashDelta: 0, note: overrun ? '20% overrun (+1.0 hr)' : 'Clean 3-bug catch' });
          }
        } else {
          misses++;
          stat.textContent = `Swat missed! Caught: ${caught.length}/3 (misses: ${misses})`;
        }
      };
      const loop = () => {
        ctx.fillStyle = '#1f3b28'; ctx.fillRect(0, 0, 360, 230);
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const b of bugs) {
          if (b.caught) continue;
          b.x += b.vx; b.y += b.vy;
          if (b.x < 18 || b.x > 342) b.vx *= -1;
          if (b.y < 18 || b.y > 212) b.vy *= -1;
          if (Math.random() < 0.03) { b.vx = (Math.random() - 0.5) * 4.6; b.vy = (Math.random() - 0.5) * 4.6; }
          ctx.fillText(b.icon, b.x, b.y);
        }
        raf = requestAnimationFrame(loop);
      };
      d.showModal();
      raf = requestAnimationFrame(loop);
    });
  }

  // 3. DANCE TO STATE SONG (0.5 hrs) & BUSK FOR $1 (1.0–4.5 hrs, +$1 to +$15)
  if (card.mode === 'rhythm' || card.mode === 'busk') {
    return new Promise(resolve => {
      const isBusk = card.mode === 'busk';
      const totalBeats = isBusk ? 10 : 8;
      let beat = 0, hits = 0, pos = 0, dir = 1, raf = 0, finished = false;
      const speed = isBusk ? 3.2 : 2.5;
      d.innerHTML = `<h2>${isBusk ? '🎸 Busk For $1' : '💃 Dance To State Song'} (${esc(stateObj.name)})</h2>
        <p class="mut">${isBusk ? 'Tap PLAY CHORD when the bar enters the green zone! Better accuracy earns more tips (+$1 to +$15) and finishes faster (1.0–4.5 hrs).' : `Perform “${esc(stateObj.stateSong)}”! Tap STEP in the green zone for ${totalBeats} beats (0.5 hrs).`}</p>
        <div style="position:relative;height:38px;border:1px solid var(--ink);background:var(--bg);margin:14px 0">
          <div style="position:absolute;left:38%;width:24%;top:0;bottom:0;background:var(--teal);opacity:.32"></div>
          <div id="c4Bar" style="position:absolute;top:2px;bottom:2px;width:12px;margin-left:-6px;background:var(--red)"></div>
        </div>
        <p id="c4MgStat" class="mono">Beat 1 of ${totalBeats} · Hits: 0</p>
        <div class="dice-act"><button id="c4MgAct" class="btn-h">${isBusk ? 'Play Chord!' : 'Dance Step!'}</button><button id="c4MgCancel">Cancel</button></div>`;
      const bar = $('c4Bar'), stat = $('c4MgStat'), btn = $('c4MgAct');
      const done = res => { cancelAnimationFrame(raf); d.oncancel = null; if (d.open) d.close(); resolve(res); };
      $('c4MgCancel').onclick = () => done({ ok: false });
      d.oncancel = e => { e.preventDefault(); done({ ok: false }); };

      const loop = () => {
        pos += dir * speed;
        if (pos >= 96 || pos <= 4) dir *= -1;
        bar.style.left = pos + '%';
        if (!finished) raf = requestAnimationFrame(loop);
      };
      btn.onclick = () => {
        if (finished) return;
        const ok = pos >= 36 && pos <= 64;
        if (ok) hits++;
        beat++;
        if (beat >= totalBeats) {
          finished = true; cancelAnimationFrame(raf);
          if (isBusk) {
            const acc = hits / totalBeats;
            const tips = Math.max(1, Math.min(15, Math.round(1 + acc * 12 + Math.random() * 3)));
            const hrs = +(Math.max(1.0, Math.min(4.5, 4.1 - acc * 2.6 + (Math.random() * 0.7 - 0.3)))).toFixed(2);
            stat.innerHTML = `<b style="color:var(--teal)">Busking complete!</b> Accuracy ${hits}/${totalBeats} → Earned <b>+$${tips}</b> in <b>${hrs} hrs</b>.`;
            d.querySelector('.dice-act').innerHTML = `<button id="c4MgGo" class="btn-fill-s">Collect +$${tips} & Start ${hrs}h</button>`;
            $('c4MgGo').onclick = () => done({ ok: true, hrsOverride: hrs, cashDelta: tips, note: `Earned +$${tips} (${hrs} hrs)` });
          } else {
            stat.innerHTML = `<b style="color:var(--teal)">Performance complete!</b> (${hits}/${totalBeats} on beat) — 0.5 hrs.`;
            d.querySelector('.dice-act').innerHTML = `<button id="c4MgGo" class="btn-fill-s">Complete Dance (0.5 hrs)</button>`;
            $('c4MgGo').onclick = () => done({ ok: true, hrsOverride: 0.5, cashDelta: 0, note: `Danced to “${stateObj.stateSong}”` });
          }
        } else {
          stat.textContent = `${ok ? 'On beat! ' : 'Off beat! '}Beat ${beat + 1} of ${totalBeats} · Hits: ${hits}`;
        }
      };
      d.showModal();
      raf = requestAnimationFrame(loop);
    });
  }

  // 4. LOCAL PAPER PUZZLE — 5-Letter State Wordle (with 15% no-paper auto-redraw!)
  if (card.mode === 'paper') {
    return new Promise(resolve => {
      const target = (stateObj.paperWord || 'STATE').toUpperCase().slice(0, 5).padEnd(5, 'S');
      const guesses = [];
      const drawW = () => {
        const rows = guesses.map(g => '<div style="display:flex;gap:5px;justify-content:center;margin:4px 0">' + [...g].map((ch, i) => {
          const bg = ch === target[i] ? '#007a78' : target.includes(ch) ? '#b8860b' : '#4b5563';
          return `<span class="mono" style="width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;background:${bg};color:#fff;font-weight:800;font-size:18px;border-radius:3px">${ch}</span>`;
        }).join('') + '</div>').join('');
        d.innerHTML = `<h2>📰 Local Paper Puzzle (${esc(stateObj.name)})</h2>
          <p class="mut">Solve this 5-letter <b>${esc(stateObj.name)}</b> newspaper Wordle (hint: starts with <b>${target[0]}</b>; 5 guesses, or reveal after 4 tries). Cost: $5 · 1.0 hr.</p>
          <div style="margin:10px 0">${rows || '<p class="mut" style="text-align:center">Type any 5-letter word below…</p>'}</div>
          <div class="q" style="justify-content:center"><input id="c4WpIn" class="mono" maxlength="5" placeholder="5 letters" style="width:130px;text-transform:uppercase;text-align:center;font-weight:700"><button id="c4WpGo" class="btn-s">Guess</button>${guesses.length >= 4 ? '<button id="c4WpHint">Solve with Clue</button>' : ''}</div>
          <div class="dice-act"><button id="c4MgCancel">Cancel</button></div>`;
        $('c4MgCancel').onclick = () => { d.close(); resolve({ ok: false }); };
        const submit = () => {
          const w = ($('c4WpIn')?.value || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
          if (w.length !== 5) return;
          guesses.push(w);
          if (w === target || guesses.length >= 6) {
            d.close();
            resolve({ ok: true, hrsOverride: 1.0, cashDelta: 0, note: `Solved “${target}” in ${guesses.length} tries` });
          } else drawW();
        };
        $('c4WpGo').onclick = submit;
        $('c4WpIn').onkeydown = e => { if (e.key === 'Enter') submit(); };
        if ($('c4WpHint')) $('c4WpHint').onclick = () => { d.close(); resolve({ ok: true, hrsOverride: 1.0, cashDelta: 0, note: `Solved “${target}”` }); };
        $('c4WpIn').focus();
      };
      drawW();
      d.showModal();
    });
  }

  // 5. GO TO A MUSEUM — 3 Real State Museum Exhibit Trivia Checks
  if (card.mode === 'museum') {
    return new Promise(resolve => {
      const qs = stateObj.museumFacts || [['What is this state’s capital?', stateObj.capital, ['Denver','Seattle','Austin']]];
      let idx = 0, wrong = 0;
      const drawQ = () => {
        const [q, ans, decoys] = qs[idx];
        const opts = [ans, ...decoys].sort(() => Math.random() - 0.5);
        d.innerHTML = `<h2>🏛️ Go To A Museum (${esc(stateObj.name)} · ${idx + 1}/${qs.length})</h2>
          <p class="mut">Complete the state exhibit quiz to verify your museum visit ($45 · 1.5 hrs).</p>
          <p style="font-weight:700;margin:10px 0">${esc(q)}</p>
          <div class="pop-list">${opts.map((o, i) => `<button data-opt="${i}">${esc(o)}</button>`).join('')}</div>
          <p id="c4MgStat" class="mut" style="margin:8px 0 0">${wrong ? `Wrong tries: ${wrong}` : ''}</p>
          <div class="dice-act"><button id="c4MgCancel">Cancel</button></div>`;
        $('c4MgCancel').onclick = () => { d.close(); resolve({ ok: false }); };
        d.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => {
          const picked = opts[+b.dataset.opt];
          if (picked === ans) {
            idx++;
            if (idx >= qs.length) { d.close(); resolve({ ok: true, hrsOverride: 1.5, cashDelta: 0, note: 'Museum exhibit quiz passed' }); }
            else drawQ();
          } else {
            wrong++; b.disabled = true; b.style.opacity = '0.35';
            $('c4MgStat').textContent = `Not quite — try another exhibit plaque! (Wrong tries: ${wrong})`;
          }
        });
      };
      drawQ();
      d.showModal();
    });
  }

  // 6. PAINT TEAMMATE'S FACE & PAINT LOCAL LANDSCAPE — Interactive HTML5 Canvas
  if (card.mode === 'paint_face' || card.mode === 'paint_land') {
    return new Promise(resolve => {
      const isFace = card.mode === 'paint_face';
      const colors = ['#c8102e', '#007a78', '#ffb000', '#1d6fa5', '#2e7d32', '#6a1b9a'];
      let curCol = colors[0], drawing = false, strokes = 0;
      const usedCols = new Set();
      d.innerHTML = `<h2>🎨 ${esc(card.name)} (${esc(stateObj.name)})</h2>
        <p class="mut">Use at least <b>2 colors</b> and draw on the canvas to verify your painting! Cost: $${card.cost} · ${card.hrs} hrs.</p>
        <div class="q" id="c4Pal" style="margin:6px 0">${colors.map((c, i) => `<button type="button" data-col="${c}" style="width:28px;height:28px;padding:0;background:${c};border:${i===0?'3px solid var(--ink)':'1px solid var(--line)'}"></button>`).join('')}</div>
        <canvas id="c4Cv" width="340" height="220" style="width:100%;border:1px solid var(--ink);background:#fff;touch-action:none;display:block;margin:6px 0"></canvas>
        <p id="c4MgStat" class="mut" style="margin:4px 0">Draw with 2+ colors to unlock completion.</p>
        <div class="dice-act"><button id="c4MgGo" class="btn-fill-s" disabled>Submit Painting (${card.hrs} hrs)</button><button id="c4MgCancel">Cancel</button></div>`;
      const cv = $('c4Cv'), ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 340, 220);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
      if (isFace) {
        ctx.beginPath(); ctx.ellipse(170, 110, 68, 86, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(146, 92, 8, 0, Math.PI * 2); ctx.arc(194, 92, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(170, 134, 24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(90, 82); ctx.lineTo(175, 135); ctx.lineTo(255, 68); ctx.lineTo(340, 145); ctx.stroke();
        ctx.beginPath(); ctx.arc(285, 42, 18, 0, Math.PI * 2); ctx.stroke();
      }
      $('c4Pal').onclick = e => {
        const b = e.target.closest('[data-col]'); if (!b) return;
        curCol = b.dataset.col;
        $('c4Pal').querySelectorAll('button').forEach(x => x.style.border = x === b ? '3px solid var(--ink)' : '1px solid var(--line)');
      };
      const ptOf = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
      cv.onpointerdown = e => { drawing = true; cv.setPointerCapture(e.pointerId); const [x, y] = ptOf(e); ctx.beginPath(); ctx.moveTo(x, y); usedCols.add(curCol); };
      cv.onpointermove = e => {
        if (!drawing) return;
        const [x, y] = ptOf(e);
        ctx.strokeStyle = curCol; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.lineTo(x, y); ctx.stroke(); strokes++;
        if (strokes >= 18 && usedCols.size >= 2) {
          $('c4MgGo').disabled = false;
          $('c4MgStat').textContent = 'Masterpiece verified! Ready to submit.';
        }
      };
      cv.onpointerup = () => { drawing = false; };
      $('c4MgCancel').onclick = () => { d.close(); resolve({ ok: false }); };
      $('c4MgGo').onclick = () => { d.close(); resolve({ ok: true, hrsOverride: card.hrs, cashDelta: 0, note: 'Painting verified' }); };
      d.showModal();
    });
  }

  // 7. EAT SPICY FOOD — Spice Heat Meter Challenge (+ counts as daily meal + -0.5 hrs next move!)
  if (card.mode === 'spicy') {
    return new Promise(resolve => {
      let heat = 0, bites = 0;
      d.innerHTML = `<h2>🌶️ Eat Spicy Food (${esc(stateObj.name)})</h2>
        <p class="mut">Finish 5 spicy bites without letting the Scoville meter overflow! Counts as daily meal; adds a 30-min recovery delay to your next move ($40 · 1.5 hrs).</p>
        <div style="height:24px;border:1px solid var(--ink);background:var(--bg);margin:12px 0"><div id="c4Heat" style="height:100%;width:0%;background:linear-gradient(90deg,#ffb000,#c8102e);transition:width .15s"></div></div>
        <p id="c4MgStat" class="mono">Bites eaten: 0 / 5 · Heat: 0%</p>
        <div class="dice-act"><button id="c4Bite" class="btn-h">Take a Bite 🌶️</button><button id="c4Cool" class="btn-s">Sip Water 🥛</button><button id="c4MgCancel">Cancel</button></div>`;
      const upd = () => {
        $('c4Heat').style.width = Math.min(100, heat) + '%';
        $('c4MgStat').textContent = `Bites eaten: ${bites} / 5 · Heat: ${Math.round(heat)}%`;
      };
      $('c4Bite').onclick = () => {
        heat += 26 + Math.random() * 14;
        if (heat >= 100) { heat = 55; bites = Math.max(0, bites - 1); upd(); $('c4MgStat').textContent = 'TOO HOT! Cooled down & lost a bite — sip water!'; return; }
        bites++; upd();
        if (bites >= 5) {
          d.close();
          resolve({ ok: true, hrsOverride: 1.5, cashDelta: 0, note: 'Finished spicy dish (-0.5 hrs next move)' });
        }
      };
      $('c4Cool').onclick = () => { heat = Math.max(0, heat - 32); upd(); };
      $('c4MgCancel').onclick = () => { d.close(); resolve({ ok: false }); };
      d.showModal();
    });
  }

  // Standard venue/dwell verification (Meal, Pedicure, Statue, Treasure, Intoxicated, Event)
  return Promise.resolve({ ok: true, hrsOverride: card.hrs, cashDelta: 0, note: '' });
}
