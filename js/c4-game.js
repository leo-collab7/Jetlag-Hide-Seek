// Connect 4 Across America — Multiplayer Cloud Engine, Map, Flights, OSRM Driving, Uber/Rental, Western Amtrak & 18-Card Capitol Challenges
// Part of Jet-lag online.

const qs = new URLSearchParams(location.search);
const cleanRoom = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
const randRoom = () => { const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 6 }, () => ch[Math.random() * ch.length | 0]).join(''); };
const TEAM = (qs.get('team') || 'R').toUpperCase() === 'Y' ? 'Y' : 'R';
const OTHER = TEAM === 'R' ? 'Y' : 'R';
const TEAM_NAME = t => t === 'R' ? 'Team Red' : 'Team Yellow';
const TEAM_COL = t => t === 'R' ? '#c8102e' : '#d99b00';

let ROOM = cleanRoom(qs.get('room'));
if (TEAM === 'R' && !ROOM) {
  ROOM = randRoom();
  try { history.replaceState(null, '', `?room=${ROOM}&team=R`); } catch {}
}

const cleanDbUrl = u => { const s = (u || '').trim().replace(/\/+$/, ''); return /^https:\/\/[a-z0-9.-]+(\/[a-z0-9._~/-]*)?$/i.test(s) ? s : ''; };
let CLOUD_DB = cleanDbUrl(qs.get('db')) || '';
if (!CLOUD_DB) { try { CLOUD_DB = cleanDbUrl(localStorage.getItem('hideseek_cloud_db')); } catch {} }

const C4_PREFIX = 'c4-cloud/v1/';
const C4_BROKERS = [
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' }
];
const CLIENT_ID = 'c4_' + Math.random().toString(36).slice(2, 10);
const SAVE_KEY = ROOM ? `c4_v1_${TEAM}_${ROOM}` : 'c4_v1_tmp';
const META_KEY = ROOM ? `c4_meta_${ROOM}` : '';
const SPEED_PRESETS = [1, 2, 5, 10, 15, 30, 60];

// Helper formatters (US Central clock for Connect 4)
const c4Time = ms => new Date(ms).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' });
const c4ClockSec = ms => new Date(ms).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const c4DayKey = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const c4HourCT = ms => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const h = +parts.find(p => p.type === 'hour').value, m = +parts.find(p => p.type === 'minute').value;
  return h + m / 60;
};
const roundLL = ll => ll ? [+ll[0].toFixed(5), +ll[1].toFixed(5)] : null;
const logObj = (t, ts) => ({ id: (ts || c4Now()).toString(36) + Math.random().toString(36).slice(2, 6), ts: ts || c4Now(), t: `${c4Time(ts || c4Now())} · ${t}` });

// Global Game State (Split for Async Cloud Sync)
let META = null;       // { gid, rev, updatedAt, startedAt, restPeriod, paused, pausedReal, pausedTotal, speed, timetableOnly, speedBaseReal, speedBaseGame, winner, winLine, winStates, winDir, hostName }
let MY = null;         // My team's private authoritative doc (R or Y; shared ONLY with same-team teammates via privR/privY)
let OPP = null;        // Opponent team's strictly public doc (pubR/pubY: ONLY claimed states & mutual clock intents)
let seenOppClaims = new Set(); // State codes already notified for OPP in current game
let oppHydratedGid = 0;
let c4ToastTimer = null;
let cloudChecked = false, cloudCheckTimer = null;
let brokers = [], bc = null, lobbyHost = null, fbPoll = null, fbOk = false;
let partnerOnline = false, partnerSeenAt = 0, localPartnerAt = 0;
let teamChat = null;
const pendingWrites = {}, lastSent = {};
const actorLabel = () => {
  const n = teamChat?.getName?.() || '';
  return (n && n !== TEAM_NAME(TEAM)) ? `${n} (${TEAM_NAME(TEAM)})` : TEAM_NAME(TEAM);
};

function showC4LimitToast(alertObj) {
  if (!alertObj || typeof document === 'undefined') return;
  let el = document.getElementById('c4LimitToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'c4LimitToast';
    el.className = 'c4-limit-toast';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div><b>⚠️ API Request Limit Reached</b><br><span>${esc(alertObj.msg)}</span></div><button type="button" id="c4ToastX">×</button>`;
  el.hidden = false;
  const x = el.querySelector('#c4ToastX');
  if (x) x.onclick = () => { el.hidden = true; };
  clearTimeout(el._tm);
  el._tm = setTimeout(() => { if (el) el.hidden = true; }, 12000);
}
if (typeof c4OnApiAlert === 'function') {
  c4OnApiAlert(alertObj => {
    showC4LimitToast(alertObj);
    if (MY && META && !META.winner) {
      (MY.log || (MY.log = [])).unshift(logObj(`⚠️ ${alertObj.msg}`, c4Now()));
      if (MY.log.length > 100) MY.log.length = 100;
    }
    if (typeof render === 'function') render(true);
  });
}

let roomMeta = { pub: qs.get('pub') === '1', host: (qs.get('host') || 'Team Red').slice(0, 24), note: (qs.get('note') || '').slice(0, 60), createdAt: utcNow() };
if (TEAM === 'R' && META_KEY) {
  try { const sv = JSON.parse(localStorage.getItem(META_KEY)); if (sv) roomMeta = { ...sv, ...roomMeta }; } catch {}
  try { localStorage.setItem(META_KEY, JSON.stringify(roomMeta)); } catch {}
}

// Virtual / Live Game Clock (reuses core.js gameNow logic)
function c4Speed() { return Math.max(1, Math.min(60, Math.round(Number(META?.speed) || 1))); }
function c4TT() { return !!(META && (META.timetableOnly || c4Speed() > 1)); }
function c4Now() {
  if (!META) return utcNow();
  if (META.paused) return META.paused;
  const spd = c4Speed();
  if (!META.timetableOnly && spd === 1) return utcNow();
  const br = META.speedBaseReal || META.startedAt || utcNow();
  const bg = META.speedBaseGame || br;
  return Math.round(bg + Math.max(0, utcNow() - br) * spd);
}
function isRestTime(ms = c4Now()) {
  if (!META?.restPeriod) return false;
  const h = c4HourCT(ms);
  return h >= 21.5 || h < 4.5; // 9:30 PM – 4:30 AM US Central
}
function nextMorning430(ms = c4Now()) {
  const h = c4HourCT(ms);
  let addHrs = h >= 21.5 ? (24 - h + 4.5) : (4.5 - h);
  if (addHrs < 0.05) addHrs = 0.05;
  return Math.round(ms + addHrs * 3600000);
}

// Deterministic claim resolution across both teams (earliest completion timestamp wins!)
function computeClaims() {
  const out = {};
  const all = [];
  for (const doc of [MY, OPP]) {
    if (!doc || !doc.claims) continue;
    for (const [code, info] of Object.entries(doc.claims)) {
      if (info && info.at) all.push({ code, team: doc.team, at: info.at, card: info.card || '' });
    }
  }
  all.sort((a, b) => a.at - b.at || a.team.localeCompare(b.team));
  for (const item of all) {
    if (!out[item.code]) out[item.code] = { team: item.team, at: item.at, card: item.card };
  }
  return out;
}
function computeTreasures() {
  // Hidden-opponent rule: only your own team's buried treasures are known to you
  const list = [];
  for (const tr of (MY?.treasures || [])) {
    list.push({ ...tr, owner: MY.team });
  }
  return list;
}

// Strict Fog-of-War public projection sent to the opposing team:
// Contains ONLY claimed state codes (no card names), state-claim log lines, and mutual clock intents.
// NEVER leaks position, flights, trains, drives, Ubers, budget, vetoes, deck, challenges, or private logs.
function buildPublicTeamDoc(doc) {
  if (!doc) return null;
  const pubClaims = {};
  for (const [code, info] of Object.entries(doc.claims || {})) {
    if (info && info.at) pubClaims[code] = { at: info.at };
  }
  return {
    v: 1,
    gid: doc.gid,
    team: doc.team,
    rev: doc.rev || 1,
    updatedAt: doc.updatedAt || utcNow(),
    by: CLIENT_ID,
    name: doc.name || TEAM_NAME(doc.team),
    claims: pubClaims,
    publicLog: (doc.publicLog || []).slice(0, 40),
    pauseIntent: doc.pauseIntent || null,
    pauseDeclineTs: doc.pauseDeclineTs || 0,
    speedIntent: doc.speedIntent || null,
    speedDeclineTs: doc.speedDeclineTs || 0,
    skipNightIntent: doc.skipNightIntent || 0
  };
}

function showC4ClaimToast(claimTeam, stateCode) {
  const st = C4_STATE_MAP[stateCode];
  if (!st) return;
  const el = $('c4Toast');
  if (!el) return;
  const col = TEAM_COL(claimTeam);
  el.style.borderLeftColor = col;
  el.innerHTML = `<span class="c4-toast-dot" style="background:${col}"></span><span><b>${esc(TEAM_NAME(claimTeam))}</b> claimed <b>${esc(st.name)} (${esc(st.code)})</b>!</span><button type="button" class="c4-toast-x" aria-label="Dismiss">×</button>`;
  el.hidden = false;
  const btn = el.querySelector('.c4-toast-x');
  if (btn) btn.onclick = () => { el.hidden = true; };
  clearTimeout(c4ToastTimer);
  c4ToastTimer = setTimeout(() => { el.hidden = true; }, 7000);
}
function teamPos(doc, t = c4Now()) {
  if (!doc) return C4_AIRPORT_MAP.ORD.ll;
  const tr = doc.trip;
  if (!tr || !tr.path?.length) return doc.pos || C4_AIRPORT_MAP.ORD.ll;
  const P = tr.path, i = P.findIndex(x => x.t > t);
  if (i < 1) return i ? P.at(-1).ll : P[0].ll;
  const a = P[i - 1], b = P[i], f = (t - a.t) / (b.t - a.t || 1);
  return [a.ll[0] + (b.ll[0] - a.ll[0]) * f, a.ll[1] + (b.ll[1] - a.ll[1]) * f];
}
function makeTeamDoc(team, gid) {
  return {
    v: 1, gid, team, rev: 1, updatedAt: utcNow(),
    name: team === 'R' ? (roomMeta.host || 'Team Red') : (qs.get('host') || 'Team Yellow'),
    pos: C4_AIRPORT_MAP.ORD.ll,
    locName: "Chicago O'Hare (ORD)",
    budget: C4_START_BUDGET,
    spent: 0,
    vetoes: C4_VETOES_PER_TEAM,
    deck: c4NewDeck(),
    discard: [],
    claims: {},
    treasures: [],
    dugTreasures: [],
    trip: null,
    challenge: null, // { stateCode, cardId, venue:{name,ll,distMi}, stage:'travel'|'minigame'|'dwell', dwellEnd, dwellHrs, note }
    rental: null,    // { originCode, originName, rentedAt }
    noDriveUntil: 0,
    nextFlightTax: 0,
    nextMoveDelayUntil: 0,
    mealDays: [],
    flightsTaken: 0,
    trainsTaken: 0,
    drivesTaken: 0,
    pauseIntent: null,
    pauseDeclineTs: 0,
    speedIntent: null,
    speedDeclineTs: 0,
    skipNightIntent: 0,
    log: [],
    publicLog: [] // Strictly state-claim notifications ONLY (shared with opponent)
  };
}

// =========================================================================
// Map Initialization (Leaflet + MapLibre GL + 22 States + Airports + Live Amtrak + Live Radar)
// =========================================================================
const map = L.map('map', { zoomSnap: 0.25 }).setView([39.8, -106.2], 4.75);
const basePane = map.createPane('basePane'); basePane.style.zIndex = 150;

(function initBaseMap() {
  const bases = {};
  const osmLayer = bases['OpenStreetMap'] = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { pane: 'basePane', maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© OpenStreetMap contributors' });
  let glLoaded = false;
  if (location.protocol !== 'file:' && window.maplibregl && L.maplibreGL) {
    for (const [label, style] of [['Light grey', 'positron'], ['Streets', 'bright'], ['Detailed', 'liberty'], ['Dark', 'dark']]) {
      const layer = bases[label] = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/' + style, pane: 'basePane' });
      layer.on('add', () => {
        const glEl = layer._glContainer || layer.getContainer?.();
        if (glEl && glEl.parentNode !== basePane) basePane.appendChild(glEl);
        const m = layer.getMaplibreMap?.();
        if (m) {
          m.once('load', () => { glLoaded = true; });
          m.on('error', () => {
            if (!glLoaded && map.hasLayer(layer)) {
              try { map.removeLayer(layer); } catch {}
              osmLayer.addTo(map);
            }
          });
        }
      });
    }
  }
  const first = bases['Light grey'] || osmLayer;
  try {
    first.addTo(map);
    if (first !== osmLayer) {
      setTimeout(() => {
        if (!glLoaded && map.hasLayer(first)) {
          try { map.removeLayer(first); } catch {}
          osmLayer.addTo(map);
        }
      }, 6500);
    }
  } catch {
    try { if (first.getEvents) map.off(first.getEvents(), first); } catch {}
    osmLayer.addTo(map);
  }
  setTimeout(() => map.invalidateSize(), 120);

  const statesLayer = L.layerGroup().addTo(map);
  const capitolsLayer = L.layerGroup().addTo(map);
  const airportsLayer = L.layerGroup().addTo(map);
  const amtrakStLayer = L.layerGroup().addTo(map);
  const liveAmtrakLayer = L.layerGroup().addTo(map);
  const liveRadarLayer = L.layerGroup(); // opt-in toggle so map stays super clean

  const ctl = L.control.layers(bases, {
    '22 Western States': statesLayer,
    'State Capitols': capitolsLayer,
    'Commercial Airports': airportsLayer,
    'Western Amtrak Stations': amtrakStLayer,
    'Live Amtrak Trains (GPS)': liveAmtrakLayer,
    'Live Aircraft Radar (OpenSky)': liveRadarLayer
  }, { collapsed: true }).addTo(map);
  const a = ctl.getContainer().querySelector('.leaflet-control-layers-toggle');
  if (a) { a.textContent = 'Layers'; a.title = 'Map layers'; }
  L.control.scale({ metric: false }).addTo(map);

  window._c4Layers = { statesLayer, capitolsLayer, airportsLayer, amtrakStLayer, liveAmtrakLayer, liveRadarLayer };
  map.on('overlayadd', e => {
    if (e.layer === liveRadarLayer) refreshLiveRadar();
    if (e.layer === liveAmtrakLayer) refreshLiveAmtrak();
  });
})();

const dynamicLayer = L.layerGroup().addTo(map);
const teamDots = {
  R: L.circleMarker([41.9742, -87.9073], { radius: 9, color: '#fff', weight: 2.5, fillColor: '#c8102e', fillOpacity: 1 }).bindTooltip('Team Red'),
  Y: L.circleMarker([41.9742, -87.9073], { radius: 9, color: '#111', weight: 2.5, fillColor: '#ffb000', fillOpacity: 1 }).bindTooltip('Team Yellow')
};

const statePolys = {};
function buildStaticLayers() {
  const { statesLayer, capitolsLayer, airportsLayer, amtrakStLayer } = window._c4Layers;
  statesLayer.clearLayers(); capitolsLayer.clearLayers(); airportsLayer.clearLayers(); amtrakStLayer.clearLayers();

  // 1. 22 Western States polygons + Capitol stars
  for (const s of C4_STATES) {
    const poly = L.polygon(s.poly, { color: '#334155', weight: 1.8, fillColor: '#64748b', fillOpacity: 0.12 }).addTo(statesLayer);
    poly.bindTooltip(`<b>${s.name} (${s.code})</b><br>Capitol: ${s.capital}`, { sticky: true });
    poly.on('click', () => openStatePopup(s));
    statePolys[s.code] = poly;

    const capIcon = L.divIcon({ className: 'c4-cap-star', html: `<span>★</span>`, iconSize: [18, 18], iconAnchor: [9, 9] });
    L.marker(s.capitolLL, { icon: capIcon })
      .bindTooltip(`<b>★ ${s.capitolName}</b><br>${s.capital}, ${s.code} (Draw challenge here)`)
      .on('click', () => openCapitolPopup(s))
      .addTo(capitolsLayer);
  }

  // 2. Commercial US Airports (zoom-aware canvas rendering for all 421–699 US airports)
  renderAirportsLayer();

  // 3. Western Amtrak Stations
  for (const st of C4_AMTRAK_STATIONS) {
    L.circleMarker(st.ll, {
      radius: 4, color: '#007a78', weight: 1.8, fillColor: '#ccfbf1', fillOpacity: 1, bubblingMouseEvents: false
    })
      .bindTooltip(`🚆 <b>${st.c}</b> · ${st.n} (${st.st})`)
      .on('click', () => openAmtrakBoard(st.c))
      .addTo(amtrakStLayer);
  }
}
const airportCanvas = L.canvas({ padding: 0.4 });
function renderAirportsLayer() {
  const { airportsLayer } = window._c4Layers;
  if (!airportsLayer) return;
  airportsLayer.clearLayers();
  const z = map.getZoom(), b = map.getBounds().pad(0.25);
  const sLat = b.getSouth(), nLat = b.getNorth(), wLon = b.getWest(), eLon = b.getEast();
  const showAll = allUsAirportsScope;
  for (let i = 0; i < C4_AIRPORTS.length; i++) {
    const ap = C4_AIRPORTS[i];
    if (!showAll && !ap.west) continue;
    const isStart = ap.c === 'ORD' || ap.c === 'MDW';
    const isHub = ap.tier === 'hub', isReg = ap.tier === 'reg';
    if (!isStart && !isHub) {
      if (z < 5.2) continue;
      if (!isReg && z < 6.8) continue;
      if (ap.ll[0] < sLat || ap.ll[0] > nLat || ap.ll[1] < wLon || ap.ll[1] > eLon) continue;
    }
    const tierTxt = isHub ? 'Major Hub' : isReg ? 'Regional Hub' : 'Commercial / Regional';
    L.circleMarker(ap.ll, {
      renderer: airportCanvas,
      radius: ap.c === 'ORD' ? 7.5 : isHub ? 5.5 : isReg ? 4.3 : 3.4,
      color: ap.c === 'ORD' ? '#7b2cbf' : ap.west ? '#005BAC' : '#64748b',
      weight: isHub ? 2 : 1.5,
      fillColor: ap.c === 'ORD' ? '#f3e8ff' : isHub ? '#bae6fd' : '#f0f9ff',
      fillOpacity: 1, bubblingMouseEvents: false
    })
      .bindTooltip(`✈️ <b>${ap.c}</b> · ${ap.n} (${ap.st})<br><span class="mut">${tierTxt}${ap.c === 'ORD' ? ' · Start Hub' : ''}</span>`)
      .on('click', () => openAirportBoard(ap.c))
      .addTo(airportsLayer);
  }
}
let allUsAirportsScope = false;
buildStaticLayers();
map.on('zoomend moveend', renderAirportsLayer);
c4EnsureAllUsAirports(() => { renderAirportsLayer(); render(); });

let liveAmtrakList = [], liveRadarList = [];
async function refreshLiveAmtrak() {
  if (c4TT()) { window._c4Layers.liveAmtrakLayer.clearLayers(); return; }
  liveAmtrakList = await c4FetchLiveAmtrak();
  const lyr = window._c4Layers.liveAmtrakLayer;
  lyr.clearLayers();
  for (const tr of liveAmtrakList) {
    L.circleMarker(tr.ll, { radius: 5, color: '#fff', weight: 1.5, fillColor: '#007a78', fillOpacity: 0.95 })
      .bindTooltip(`🚆 <b>${esc(tr.route)} #${esc(tr.num)}</b><br>${tr.dest ? 'To ' + esc(tr.dest) + '<br>' : ''}${tr.spd} mph${tr.status ? ' · ' + esc(tr.status) : ''} (${tr.src})`)
      .addTo(lyr);
  }
}
async function refreshLiveRadar() {
  if (c4TT() || !map.hasLayer(window._c4Layers.liveRadarLayer)) return;
  liveRadarList = await c4FetchLiveAircraft();
  const lyr = window._c4Layers.liveRadarLayer;
  lyr.clearLayers();
  for (const ac of liveRadarList) {
    const lbl = ac.iata ? `${ac.iata} (${ac.callsign})` : ac.callsign;
    L.circleMarker(ac.ll, { radius: 3.5, color: '#005BAC', weight: 1, fillColor: '#38bdf8', fillOpacity: 0.85 })
      .bindTooltip(`✈️ <b>${esc(lbl)}</b>${ac.altFt ? ` · ${ac.altFt.toLocaleString()} ft` : ''} · ${ac.kts} kt · hdg ${ac.hdg}° (OpenSky Live)`)
      .on('click', () => { trackQuery = ac.iata || ac.callsign; uiTab = 'flights'; runFlightTracker(trackQuery); document.body.classList.remove('closed'); })
      .addTo(lyr);
  }
}
refreshLiveAmtrak();
setInterval(refreshLiveAmtrak, 90000);
setInterval(refreshLiveRadar, 60000);

// =========================================================================
// Map Popups & Travel Planning (Flights, OSRM Driving / Uber / Rental, Amtrak)
// =========================================================================
let uiTab = 'travel', flightOrigin = 'ORD', flightDestFilter = '', flightCache = null, amtrakOrigin = 'CHI';
let apSearchFrom = '', apSearchTo = '', trackQuery = '', trackState = null;

function filteredAirportsFor(q, mustInclude) {
  const s = String(q || '').trim().toLowerCase();
  const base = allUsAirportsScope ? C4_AIRPORTS : C4_AIRPORTS.filter(a => a.west);
  let out = s
    ? base.filter(a => a.c.toLowerCase().includes(s) || a.n.toLowerCase().includes(s) || a.st.toLowerCase() === s)
    : base;
  if (s && !out.length && !allUsAirportsScope) {
    // If user types an Eastern/AK/HI airport code like JFK/ATL/ANC while in Western scope, still surface it!
    out = C4_AIRPORTS.filter(a => a.c.toLowerCase().includes(s) || a.n.toLowerCase().includes(s) || a.st.toLowerCase() === s);
  }
  if (mustInclude && C4_AIRPORT_MAP[mustInclude] && !out.some(a => a.c === mustInclude)) {
    out = [C4_AIRPORT_MAP[mustInclude], ...out];
  }
  return out.slice(0, 120);
}

async function runFlightTracker(raw) {
  const q = String(raw || trackQuery || '').trim().toUpperCase();
  if (!q) return;
  trackQuery = q;
  trackState = { loading: true, query: q };
  render(true);
  const res = await c4TrackFlightNumber(q);
  trackState = { loading: false, query: q, ...res };
  if (res.liveAdsb?.ll) {
    map.setView(res.liveAdsb.ll, Math.max(map.getZoom(), 6));
  } else if (res.schedule?.from && C4_AIRPORT_MAP[res.schedule.from] && C4_AIRPORT_MAP[res.schedule.to]) {
    map.fitBounds([C4_AIRPORT_MAP[res.schedule.from].ll, C4_AIRPORT_MAP[res.schedule.to].ll], { padding: [40, 40] });
  }
  render(true);
}

function openManualFlightDialog(prefill = {}) {
  const d = $('c4Dlg'); if (!d || !META || !MY) return;
  const now = c4Now();
  const myAp = nearestAirportTo(teamPos(MY));
  const defFrom = prefill.from || (myAp.d <= 3 ? myAp.ap.c : flightOrigin) || 'ORD';
  const defTo = prefill.to || flightDestFilter || (defFrom === 'ORD' ? 'DEN' : 'LAX');
  const defFlt = prefill.fltNum || '';
  const defAir = prefill.airline || (defFlt ? c4ParseFlightCode(defFlt).airline : '');
  const hasRealDep = Number.isFinite(prefill.depMs) && prefill.depMs > now - 5 * 60000;
  const hasRealArr = hasRealDep && Number.isFinite(prefill.arrMs) && prefill.arrMs > prefill.depMs;

  const fmtTime24 = (ms, code) => {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: c4AirportTz(code), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
      return parts.find(p => p.type === 'hour').value + ':' + parts.find(p => p.type === 'minute').value;
    } catch { return ''; }
  };

  let legs = Array.isArray(prefill.legs) && prefill.legs.length
    ? prefill.legs.map(l => ({ ...l }))
    : [{
        from: defFrom,
        to: defTo,
        fltNum: defFlt,
        airline: defAir,
        depD: c4AirportDateStr(hasRealDep ? prefill.depMs : now, defFrom),
        depT: hasRealDep ? fmtTime24(prefill.depMs, defFrom) : '',
        arrD: c4AirportDateStr(hasRealArr ? prefill.arrMs : now, defTo),
        arrT: hasRealArr ? fmtTime24(prefill.arrMs, defTo) : ''
      }];
  let ticketPrice = Number.isFinite(prefill.price) && prefill.price > 0 ? String(Math.round(prefill.price)) : '';

  const optsHtml = (selCode) => C4_AIRPORTS.map(a => `<option value="${a.c}"${a.c === selCode ? ' selected' : ''}>${a.c} — ${esc(a.n)} (${a.st})</option>`).join('');

  const saveDomToLegs = () => {
    legs.forEach((leg, i) => {
      if ($(`mfFrom_${i}`)) leg.from = $(`mfFrom_${i}`).value;
      if ($(`mfTo_${i}`)) leg.to = $(`mfTo_${i}`).value;
      if ($(`mfNum_${i}`)) leg.fltNum = $(`mfNum_${i}`).value.trim().toUpperCase();
      if ($(`mfAir_${i}`)) leg.airline = $(`mfAir_${i}`).value.trim();
      if ($(`mfDepD_${i}`)) leg.depD = $(`mfDepD_${i}`).value;
      if ($(`mfDepT_${i}`)) leg.depT = $(`mfDepT_${i}`).value;
      if ($(`mfArrD_${i}`)) leg.arrD = $(`mfArrD_${i}`).value;
      if ($(`mfArrT_${i}`)) leg.arrT = $(`mfArrT_${i}`).value;
    });
    if ($('mfPrice')) ticketPrice = $('mfPrice').value;
  };

  const evaluateLegs = () => {
    const parsed = [], issues = [];
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i], orig = C4_AIRPORT_MAP[l.from], dst = C4_AIRPORT_MAP[l.to];
      if (!orig || !dst) { issues.push(`Leg ${i + 1}: select valid airports.`); continue; }
      if (l.from === l.to) issues.push(`Leg ${i + 1}: origin and destination must differ.`);
      if (i > 0 && l.from !== legs[i - 1].to) issues.push(`Leg ${i + 1}: must depart from ${legs[i - 1].to} (previous leg’s arrival airport).`);
      const dMs = c4LocalDateTimeToMs(l.depD, l.depT, l.from);
      const aMs = c4LocalDateTimeToMs(l.arrD, l.arrT, l.to);
      if (!Number.isFinite(dMs) || !Number.isFinite(aMs)) {
        issues.push(`Leg ${i + 1} (${l.from}→${l.to}): enter exact local departure & arrival times.`);
      } else if (aMs <= dMs) {
        issues.push(`Leg ${i + 1} (${l.from}→${l.to}): arrival must be after departure (check date if overnight).`);
      } else {
        if (i === 0 && dMs < c4Now() + 5 * 60000) issues.push('Leg 1 departure must be at least 5 minutes in the future.');
        if (i > 0 && parsed[i - 1] && Number.isFinite(parsed[i - 1].arr)) {
          const layMins = Math.round((dMs - parsed[i - 1].arr) / 60000);
          if (layMins < 15) issues.push(`Layover at ${l.from} is ${layMins}m (must be at least 15 min after Leg ${i} lands).`);
        }
      }
      const fltNum = (l.fltNum || '').trim().toUpperCase() || `${l.from}-${l.to}`;
      const airline = (l.airline || '').trim() || c4ParseFlightCode(fltNum).airline || 'Commercial Airline';
      parsed.push({
        fltNum, airline, carrierCode: c4ParseFlightCode(fltNum).carrierIata,
        from: l.from, to: l.to, fromName: orig.n, toName: dst.n, fromLL: orig.ll, toLL: dst.ll,
        dep: dMs, arr: aMs,
        durMins: (Number.isFinite(dMs) && Number.isFinite(aMs) && aMs > dMs) ? Math.round((aMs - dMs) / 60000) : 0,
        distMi: Math.round(miles(orig.ll, dst.ll))
      });
    }
    return { parsed, issues };
  };

  const renderDialog = () => {
    const firstFrom = legs[0].from, finalTo = legs[legs.length - 1].to;
    const isConn = legs.length > 1;
    d.innerHTML = `<h2>✈️ Book Verified Real Flight${isConn ? ` (${legs.length} Legs)` : ''}</h2>
      <p class="mut" style="margin:0 0 8px">Enter exact real flight times &amp; total USD ticket price from <b>Google Flights</b> or <b>FlightAware</b> (supports <b>nonstop</b> and <b>connecting flights</b> across all ${C4_AIRPORTS.length} US airports — zero estimated defaults).</p>
      <div class="q" style="margin:0 0 8px;font-size:12px">
        <a id="mfGfLink" href="${c4GoogleFlightsUrl(firstFrom, finalTo, now, true)}" target="_blank" rel="noopener">Google Flights (${firstFrom}→${finalTo}, all stops) ↗</a>
        <a id="mfFaLink" href="${c4FlightAwareUrl(legs[0].fltNum, firstFrom, finalTo)}" target="_blank" rel="noopener">FlightAware ↗</a>
      </div>
      <div id="mfLegsWrap" style="max-height:46vh;overflow-y:auto;padding-right:2px">
        ${legs.map((l, i) => `
          <div class="c4-leg-card">
            <div class="c4-leg-head">
              <b>Leg ${i + 1}${legs.length > 1 ? ` of ${legs.length}` : ' (Nonstop)'}</b>
              ${i > 0 ? `<button type="button" data-rmleg="${i}" style="padding:1px 6px;font-size:11px">× Remove</button>` : ''}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <label style="margin:3px 0">Origin <select id="mfFrom_${i}">${optsHtml(l.from)}</select></label>
              <label style="margin:3px 0">Destination <select id="mfTo_${i}">${optsHtml(l.to)}</select></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <label style="margin:3px 0">Flight # <input id="mfNum_${i}" class="mono" value="${esc(l.fltNum)}" placeholder="e.g. UA2488"></label>
              <label style="margin:3px 0">Airline <input id="mfAir_${i}" value="${esc(l.airline)}" placeholder="United Airlines"></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <label style="margin:3px 0">Dep Date (Origin Local) <input id="mfDepD_${i}" type="date" value="${esc(l.depD)}"></label>
              <label style="margin:3px 0">Dep Time (Origin Local) <input id="mfDepT_${i}" type="time" value="${esc(l.depT)}"></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <label style="margin:3px 0">Arr Date (Dest Local) <input id="mfArrD_${i}" type="date" value="${esc(l.arrD)}"></label>
              <label style="margin:3px 0">Arr Time (Dest Local) <input id="mfArrT_${i}" type="time" value="${esc(l.arrT)}"></label>
            </div>
          </div>`).join('')}
      </div>
      <div class="q" style="margin:6px 0">
        ${legs.length < 4 ? `<button type="button" id="mfAddLeg" class="btn-s" style="padding:4px 9px;font-size:12px">+ Add Connecting Leg (Stop ${legs.length})</button>` : '<span class="mut">Max 4 legs reached.</span>'}
      </div>
      <label style="margin:6px 0">Total Real Ticket Price ($ USD${isConn ? ' for full itinerary' : ''})
        <input id="mfPrice" class="mono" type="number" min="1" max="5000" step="1" value="${esc(ticketPrice)}" placeholder="Enter exact Google Flights total $">
      </label>
      <div id="mfSummary" class="mut mono" style="margin:6px 0;font-size:11.5px;line-height:1.45"></div>
      <div class="dice-act"><button id="mfBook" class="btn-fill-s">Book ${isConn ? `Connecting Flight (${legs.length} Legs)` : 'This Real Flight'}</button><button id="mfCancel">Cancel</button></div>`;

    const syncSummary = () => {
      saveDomToLegs();
      const firstF = legs[0].from, lastT = legs[legs.length - 1].to;
      $('mfGfLink').href = c4GoogleFlightsUrl(firstF, lastT, now, true);
      $('mfGfLink').textContent = `Google Flights (${firstF}→${lastT}, all stops) ↗`;
      $('mfFaLink').href = c4FlightAwareUrl(legs[0].fltNum, firstF, lastT);
      const { parsed, issues } = evaluateLegs();
      if (!issues.length && parsed.length) {
        const lines = [];
        for (let i = 0; i < parsed.length; i++) {
          const p = parsed[i];
          if (i > 0) {
            const layMs = p.dep - parsed[i - 1].arr;
            lines.push(`⏱ Layover at ${p.from}: ${durText(layMs)}`);
          }
          lines.push(`Leg ${i + 1}: ${p.from} ${c4AirportTime(p.dep, p.from)} → ${p.to} ${c4AirportTime(p.arr, p.to)} (${durText(p.durMins * 60000)})`);
        }
        const totDur = parsed.at(-1).arr - parsed[0].dep;
        const totMi = parsed.reduce((s, x) => s + x.distMi, 0);
        if (parsed.length > 1) lines.push(`Total: ${parsed.map(x => x.from).concat(parsed.at(-1).to).join(' → ')} · ${durText(totDur)} (${totMi} mi)`);
        $('mfSummary').innerHTML = lines.map(esc).join('<br>');
      } else {
        $('mfSummary').innerHTML = `<span style="color:var(--amber)">${esc(issues[0] || 'Enter exact real departure and arrival times.')}</span>`;
      }
    };

    legs.forEach((_, i) => {
      $(`mfTo_${i}`).onchange = () => {
        saveDomToLegs();
        // Auto-chain next leg's origin airport to this leg's destination!
        if (i + 1 < legs.length) {
          legs[i + 1].from = legs[i].to;
          if ($(`mfFrom_${i + 1}`)) $(`mfFrom_${i + 1}`).value = legs[i].to;
        }
        syncSummary();
      };
      $(`mfFrom_${i}`).onchange = syncSummary;
      $(`mfDepD_${i}`).onchange = syncSummary;
      $(`mfDepT_${i}`).onchange = syncSummary;
      $(`mfArrD_${i}`).onchange = () => {
        saveDomToLegs();
        if (i + 1 < legs.length && !legs[i + 1].depT) {
          legs[i + 1].depD = legs[i].arrD;
          legs[i + 1].arrD = legs[i].arrD;
          if ($(`mfDepD_${i + 1}`)) $(`mfDepD_${i + 1}`).value = legs[i].arrD;
          if ($(`mfArrD_${i + 1}`)) $(`mfArrD_${i + 1}`).value = legs[i].arrD;
        }
        syncSummary();
      };
      $(`mfArrT_${i}`).onchange = syncSummary;
      $(`mfNum_${i}`).oninput = () => {
        const p = c4ParseFlightCode($(`mfNum_${i}`).value);
        if (p.airline && !$(`mfAir_${i}`).value.trim()) $(`mfAir_${i}`).value = p.airline;
        syncSummary();
      };
      $(`mfAir_${i}`).oninput = syncSummary;
    });

    d.querySelectorAll('[data-rmleg]').forEach(btn => {
      btn.onclick = () => {
        saveDomToLegs();
        const rmIdx = +btn.dataset.rmleg;
        legs.splice(rmIdx, 1);
        if (rmIdx < legs.length && rmIdx > 0) legs[rmIdx].from = legs[rmIdx - 1].to;
        renderDialog();
      };
    });

    if ($('mfAddLeg')) {
      $('mfAddLeg').onclick = () => {
        saveDomToLegs();
        const prev = legs[legs.length - 1];
        const nextFrom = prev.to;
        const fallbackDst = (flightDestFilter && flightDestFilter !== nextFrom) ? flightDestFilter : (nextFrom === 'LAX' ? 'SFO' : nextFrom === 'DEN' ? 'BOI' : 'LAX');
        legs.push({
          from: nextFrom,
          to: fallbackDst,
          fltNum: '',
          airline: '',
          depD: prev.arrD || c4AirportDateStr(now, nextFrom),
          depT: '',
          arrD: prev.arrD || c4AirportDateStr(now, fallbackDst),
          arrT: ''
        });
        renderDialog();
      };
    }

    $('mfCancel').onclick = () => d.close();
    $('mfBook').onclick = () => {
      saveDomToLegs();
      const { parsed, issues } = evaluateLegs();
      if (issues.length) { window.alert(issues[0]); return; }
      const price = Math.round(Number($('mfPrice').value) || 0);
      if (price <= 0) { window.alert('Enter the exact real ticket price in USD.'); return; }
      const first = parsed[0], last = parsed.at(-1);
      const totDist = parsed.reduce((s, x) => s + x.distMi, 0);
      const totDur = Math.round((last.arr - first.dep) / 60000);
      const fltNums = parsed.map(x => x.fltNum).join(' + ');
      const airlines = [...new Set(parsed.map(x => x.airline))].join(' / ');
      d.close();
      bookFlight({
        id: `real:${parsed.map(x => x.fltNum).join('_')}:${first.dep}`,
        fltNum: fltNums,
        airline: airlines,
        carrierCode: first.carrierCode,
        from: first.from, to: last.to,
        fromName: first.fromName, toName: last.toName,
        fromLL: first.fromLL, toLL: last.toLL,
        dep: first.dep, schedDep: first.dep, arr: last.arr,
        durMins: totDur, distMi: totDist,
        price, delayMins: 0,
        legs: parsed,
        source: parsed.length > 1 ? `Verified Connecting (${parsed.length} legs)` : 'Verified Real Flight'
      });
    };

    syncSummary();
  };

  renderDialog();
  if (!d.open) d.showModal();
}

function openApiSettingsDialog() {
  const d = $('c4Dlg'); if (!d) return;
  const k = c4GetApiKeys();
  const c = C4_API_STATE.counts;
  const alerts = c4GetActiveApiAlerts();
  d.innerHTML = `<h2>🔑 Live API Keys &amp; Quota Status</h2>
    <p class="mut" style="margin:0 0 8px"><b>Zero estimates mode:</b> All flights, traffic drive times, Uber &amp; Amtrak fares come strictly from live APIs or verified manual entry. You are notified immediately if any API reaches its request limit.</p>
    ${alerts.length ? `<div class="alert" style="margin:0 0 8px;border-color:var(--red)"><b>⚠️ Active Limit Alerts:</b><br>${alerts.map(a => esc(a.msg)).join('<br>')}</div>` : ''}
    <p class="mut mono" style="margin:0 0 8px">Session requests — TomTom: ${c.tomtom || 0} · Bright Data: ${c.brightdata || 0} · AviationStack: ${c.aviationstack || 0}</p>
    <label><b>TomTom Routing API Key</b> <span class="mut">(LIVE traffic drive times &amp; pedestrian routing)</span>
      <input id="apiTomtom" class="mono" type="password" value="${esc(k.tomtomKey)}" placeholder="TomTom Routing API key"></label>
    <label><b>Bright Data SERP API Key &amp; Zone</b> <span class="mut">(Live Google Flights &amp; prices)</span>
      <div style="display:grid;grid-template-columns:2fr 1fr;gap:6px">
        <input id="apiBdKey" class="mono" type="password" value="${esc(k.brightdataKey)}" placeholder="Bright Data API key">
        <input id="apiBdZone" class="mono" value="${esc(k.brightdataZone)}" placeholder="serp_api1">
      </div>
      <input id="apiBdProxy" class="mono" value="${esc(k.brightdataProxy)}" placeholder="Optional CORS proxy URL for Bright Data (leave blank for direct)" style="margin-top:4px">
    </label>
    <label><b>AviationStack API Key</b> <span class="mut">(Live departure boards &amp; flight # tracker — HTTPS on all plans)</span>
      <input id="apiAvs" class="mono" type="password" value="${esc(k.avstackKey)}" placeholder="AviationStack access_key"></label>
    <hr style="border:0;border-top:1px solid var(--line);margin:10px 0">
    <p class="mut" style="margin:0 0 6px"><b>Optional Additional Providers</b></p>
    <label><b>SerpApi Key</b> <span class="mut">(Optional Google Flights)</span>
      <input id="apiSerp" class="mono" type="password" value="${esc(k.serpKey)}" placeholder="SerpApi key"></label>
    <label><b>AirLabs API Key</b> <span class="mut">(Optional live schedules)</span>
      <input id="apiAirlabs" class="mono" type="password" value="${esc(k.airlabsKey)}" placeholder="AirLabs api_key"></label>
    <label><b>AeroDataBox RapidAPI Key</b> <span class="mut">(Optional live FIDS)</span>
      <input id="apiAdb" class="mono" type="password" value="${esc(k.adbKey)}" placeholder="X-RapidAPI-Key"></label>
    <label><b>Mapbox Access Token</b> <span class="mut">(Optional live driving-traffic backup)</span>
      <input id="apiMapbox" class="mono" type="password" value="${esc(k.mapboxToken)}" placeholder="pk.eyJ1..."></label>
    <label><b>Custom Uber Estimate API URL</b> <span class="mut">(Optional live UberX endpoint)</span>
      <input id="apiUber" class="mono" value="${esc(k.uberUrl)}" placeholder="https://your-proxy.example.com/uber-estimate"></label>
    <div class="dice-act">
      <button id="apiSave" class="btn-fill-s">Save &amp; Refresh</button>
      <button id="apiRestore">Restore Built-in Keys</button>
      <button id="apiClear">Clear All</button>
      <button id="apiClose">Close</button>
    </div>`;
  const setK = (key, val, hasDefault) => {
    try {
      if (val) localStorage.setItem(key, val);
      else if (hasDefault) localStorage.setItem(key, '__NONE__');
      else localStorage.removeItem(key);
    } catch {}
  };
  $('apiSave').onclick = () => {
    setK('c4_tomtom_key', $('apiTomtom').value.trim(), true);
    setK('c4_brightdata_key', $('apiBdKey').value.trim(), true);
    setK('c4_brightdata_zone', $('apiBdZone').value.trim() || 'serp_api1', true);
    setK('c4_brightdata_proxy', $('apiBdProxy').value.trim(), false);
    setK('hideseek_flight_api_key', $('apiAvs').value.trim(), true);
    setK('hideseek_serpapi_key', $('apiSerp').value.trim(), false);
    setK('c4_airlabs_key', $('apiAirlabs').value.trim(), false);
    setK('c4_aerodatabox_key', $('apiAdb').value.trim(), false);
    setK('c4_mapbox_token', $('apiMapbox').value.trim(), false);
    setK('hideseek_uber_api', $('apiUber').value.trim(), false);
    c4ClearApiAlert();
    flightCache = null; _routeCache.clear(); _walkCache.clear(); d.close(); render(true);
  };
  $('apiRestore').onclick = () => {
    ['c4_tomtom_key', 'c4_brightdata_key', 'c4_brightdata_zone', 'hideseek_flight_api_key'].forEach(x => { try { localStorage.removeItem(x); } catch {} });
    c4ClearApiAlert();
    flightCache = null; _routeCache.clear(); _walkCache.clear(); d.close(); render(true);
  };
  $('apiClear').onclick = () => {
    ['c4_tomtom_key', 'c4_brightdata_key', 'hideseek_flight_api_key'].forEach(x => { try { localStorage.setItem(x, '__NONE__'); } catch {} });
    ['c4_brightdata_zone', 'c4_brightdata_proxy', 'c4_airlabs_key', 'c4_amadeus_id', 'c4_amadeus_secret', 'c4_amadeus_env', 'hideseek_serpapi_key', 'c4_aerodatabox_key', 'c4_mapbox_token', 'c4_ors_key', 'hideseek_uber_api'].forEach(x => { try { localStorage.removeItem(x); } catch {} });
    c4ClearApiAlert();
    flightCache = null; _routeCache.clear(); _walkCache.clear(); d.close(); render(true);
  };
  $('apiClose').onclick = () => d.close();
  if (!d.open) d.showModal();
}

function openStatePopup(s) {
  const claims = computeClaims(), cl = claims[s.code];
  const nearAps = C4_AIRPORTS.filter(a => a.c !== 'ORD').map(a => ({ a, d: miles(s.capitolLL, a.ll) })).sort((x, y) => x.d - y.d).slice(0, 2);
  const nearTr = C4_AMTRAK_STATIONS.filter(a => a.c !== 'CHI').map(a => ({ a, d: miles(s.capitolLL, a.ll) })).sort((x, y) => x.d - y.d)[0];
  const box = document.createElement('div'); box.className = 'pop pop-wide';
  box.innerHTML = `<b>${esc(s.name)} (${s.code})</b>
    <div class="mut" style="margin-bottom:6px">Status: ${cl ? `<b style="color:${TEAM_COL(cl.team)}">Claimed by ${TEAM_NAME(cl.team)}</b>` : '<b>Unclaimed</b>'}<br>
    Capitol: <b>${esc(s.capitolName)}</b> (${esc(s.capital)})<br>
    Nearest airports: ${nearAps.map(x => `<b>${x.a.c}</b> (${Math.round(x.d)} mi)`).join(', ')}<br>
    Nearest Amtrak: <b>${nearTr.a.c}</b> (${Math.round(nearTr.d)} mi)</div>
    <div class="pop-list">
      <button id="pDriveCap"><span>🚗 Drive / Uber to ${esc(s.capital)} Capitol</span><span class="mono">OSRM</span></button>
      <button id="pFlyNear"><span>✈️ Check flights to ${nearAps[0].a.c}</span><span class="mono">${Math.round(nearAps[0].d)} mi</span></button>
    </div>`;
  L.popup({ minWidth: 270, maxWidth: 360 }).setLatLng(s.capitolLL).setContent(box).openOn(map);
  box.querySelector('#pDriveCap').onclick = () => { map.closePopup(); offerDriveTo(s.capitolLL, s.capitolName, { stateCode: s.code }); };
  box.querySelector('#pFlyNear').onclick = () => {
    map.closePopup();
    const myAp = nearestAirportTo(teamPos(MY));
    flightOrigin = myAp.d <= 2.5 ? myAp.ap.c : flightOrigin;
    flightDestFilter = nearAps[0].a.c;
    uiTab = 'flights'; flightCache = null; render(true);
  };
}
function openCapitolPopup(s) { openStatePopup(s); }
function openAirportBoard(code) {
  flightOrigin = code; flightDestFilter = ''; uiTab = 'flights'; flightCache = null;
  document.body.classList.remove('closed');
  render(true);
}
function openAmtrakBoard(code) {
  amtrakOrigin = code; uiTab = 'amtrak';
  document.body.classList.remove('closed');
  render(true);
}
function nearestAirportTo(ll) {
  let best = C4_AIRPORTS[0], bd = Infinity;
  for (const a of C4_AIRPORTS) { const d = miles(ll, a.ll); if (d < bd) { bd = d; best = a; } }
  return { ap: best, d: bd };
}
function nearestAmtrakTo(ll) {
  let best = C4_AMTRAK_STATIONS[0], bd = Infinity;
  for (const a of C4_AMTRAK_STATIONS) { const d = miles(ll, a.ll); if (d < bd) { bd = d; best = a; } }
  return { st: best, d: bd };
}
function nearestCapitolTo(ll) {
  let best = C4_STATES[0], bd = Infinity;
  for (const s of C4_STATES) { const d = km(ll, s.capitolLL); if (d < bd) { bd = d; best = s; } }
  return { st: best, d: bd };
}

function canMoveNow() {
  if (!META || !MY || META.winner || META.paused) return { ok: false, why: META?.paused ? 'Game is paused.' : 'Game not active.' };
  if (isRestTime()) return { ok: false, why: 'Rest Period (9:30 PM – 4:30 AM CT) — wait or skip night.' };
  if (MY.trip) return { ok: false, why: 'Already in transit.' };
  if (MY.challenge?.stage === 'dwell') return { ok: false, why: 'Finish your active challenge timer first.' };
  if (MY.nextMoveDelayUntil && c4Now() < MY.nextMoveDelayUntil) {
    return { ok: false, why: `Spicy Food recovery cooldown until ${c4Time(MY.nextMoveDelayUntil)} (-0.5 hrs next move).` };
  }
  return { ok: true, why: '' };
}

function launchGroundTrip(mode, from, toLL, label, geomSrc, distMi, driveMins, pickupMins, cost, timeSource, extraFn) {
  if (!canMoveNow().ok) return;
  if (MY.budget < cost) { window.alert(`Not enough budget ($${MY.budget} remaining).`); return; }
  const t0 = c4Now();
  const geom = (geomSrc && geomSrc.length >= 2) ? geomSrc : [from, toLL];
  const waitM = Math.max(0, Math.round(Number(pickupMins) || 0));
  const moveM = Math.max(1, Math.round(Number(driveMins) || 1));
  const startMove = t0 + waitM * 60000;
  const endMove = startMove + moveM * 60000;
  const run = [0];
  for (let i = 1; i < geom.length; i++) run.push(run[i - 1] + miles(geom[i - 1], geom[i]));
  const tot = run.at(-1) || 1;
  const path = [];
  if (waitM > 0) path.push({ ll: roundLL(from), t: t0 });
  for (let i = 0; i < geom.length; i++) {
    path.push({ ll: roundLL(geom[i]), t: Math.round(startMove + (endMove - startMove) * (run[i] / tot)) });
  }
  const modeName = mode === 'uber' ? 'UberX' : mode === 'rental' ? 'Rental Car' : 'a walk';
  const distTxt = Number.isFinite(distMi) ? `, ${distMi} mi` : '';
  const waitTxt = waitM > 0 ? ` (+${waitM}m wait)` : '';
  mutateMy(m => {
    m.budget -= cost; m.spent += cost;
    if (mode !== 'walk') m.drivesTaken = (m.drivesTaken || 0) + 1;
    if (extraFn) extraFn(m, t0);
    m.trip = { kind: mode, label: label || 'Destination', dep: startMove, arr: endMove, cost, distMi: distMi || null, timeSource: timeSource || '', path };
  }, `${actorLabel()} took ${modeName} to ${label || 'destination'} ($${cost}${distTxt}, ${durText(moveM * 60000)}${waitTxt} · ${timeSource || 'verified'}, arr ${c4Time(endMove)}).`);
}

function openGroundBookingDialog(mode, from, toLL, label, rt, walkRt, uberQuote) {
  const d = $('c4Dlg'); if (!d || !META || !MY) return;
  const isUber = mode === 'uber', isRent = mode === 'rental', isWalk = mode === 'walk';
  const hasRental = !!MY.rental;
  const useRt = isWalk ? walkRt : rt;
  const directMi = +miles(from, toLL).toFixed(1);

  // ONLY auto-fill drive time if we have LIVE traffic (TomTom/Mapbox), live Uber duration, or real OSM footpath routing for walking!
  // Never fabricate straight-line speed or pretend free-flow OSRM is live traffic!
  let prefillMins = '', timeHint = '';
  if (isWalk) {
    if (walkRt?.ok) { prefillMins = String(walkRt.durMins); timeHint = `${walkRt.distMi} mi via ${walkRt.src}`; }
    else timeHint = 'Walk router unavailable — check Google Maps Walking and enter exact minutes.';
  } else if (isUber && uberQuote?.ok && uberQuote.durMins) {
    prefillMins = String(uberQuote.durMins);
    timeHint = `Live Uber API duration (${uberQuote.durMins}m)${rt?.ok ? ` · ${rt.distMi} mi road` : ''}`;
  } else if (rt?.ok && rt.hasTraffic) {
    prefillMins = String(rt.durMins);
    timeHint = `${rt.distMi} mi · ${rt.src}${rt.trafficDelayMins ? ` (+${rt.trafficDelayMins}m traffic)` : ''}`;
  } else if (rt?.ok) {
    timeHint = `${rt.distMi} mi road route (${rt.src}). Check Google Maps above and enter the exact live traffic drive time.`;
  } else {
    timeHint = `${directMi} mi straight-line (${rt?.src || 'live traffic unavailable'}). Check Google Maps above for the exact live drive time.`;
  }

  const prefillPrice = isWalk ? '0' : (isUber && uberQuote?.ok ? String(uberQuote.price) : '');
  const prefillWait = isWalk ? '0' : (isUber && uberQuote?.ok && uberQuote.pickupMins != null ? String(uberQuote.pickupMins) : '0');
  const title = isUber ? '🚕 Book Verified UberX' : isRent ? (hasRental ? '🚙 Drive Rental Car (Verified Time & Fuel)' : '🚙 Rent & Drive Car (Verified Quote & Time)') : '🚶 Walk (Verified Time)';
  const gmapsUrl = isWalk ? c4GmapsWalkUrl(from, toLL) : c4GmapsDriveUrl(from, toLL);

  d.innerHTML = `<h2>${title}</h2>
    <p class="mut" style="margin:0 0 8px">Destination: <b>${esc(label || 'Destination')}</b><br>${esc(timeHint)}</p>
    <div class="q" style="margin:0 0 10px;font-size:12px">
      <a href="${gmapsUrl}" target="_blank" rel="noopener">Open Google Maps (${isWalk ? 'Walking' : 'Live Traffic'}) ↗</a>
      ${isUber ? `<a href="${c4UberDeepLink(from, toLL, label)}" target="_blank" rel="noopener">Check Live Uber App Price ↗</a>` : ''}
    </div>
    <div style="display:grid;grid-template-columns:1fr ${isWalk ? '' : '1fr'};gap:8px">
      <label style="margin:4px 0">${isWalk ? 'Walk Time (mins)' : 'Real Drive Time (mins)'}
        <input id="gbMins" class="mono" type="number" min="1" max="2400" step="1" value="${prefillMins}" placeholder="from Google Maps">
      </label>
      ${isWalk ? '' : `<label style="margin:4px 0">${isUber ? 'Uber Pickup ETA (mins)' : hasRental ? 'Prep / Refuel Wait (mins)' : 'Rental Counter Wait (mins)'}
        <input id="gbWait" class="mono" type="number" min="0" max="180" step="1" value="${prefillWait}">
      </label>`}
    </div>
    ${isWalk ? '' : `<label style="margin:6px 0">${isUber ? 'Real UberX Fare ($ USD from Uber app)' : hasRental ? 'Real Fuel / Toll Cost ($ USD, 0 if none)' : 'Real Rental Car + Fuel Cost ($ USD)'}
      <input id="gbCost" class="mono" type="number" min="0" max="5000" step="1" value="${prefillPrice}" placeholder="${isUber ? 'Enter exact Uber price' : hasRental ? 'e.g. 0 or fuel $' : 'Enter real rental total $'}">
    </label>`}
    <p id="gbPreview" class="mut mono" style="margin:6px 0"></p>
    <div class="dice-act">
      <button id="gbGo" class="btn-fill-s">${isUber ? 'Confirm UberX Ride' : isRent ? 'Start Drive' : 'Start Walk'}</button>
      <button id="gbCancel">Cancel</button>
    </div>`;

  const syncPrev = () => {
    const mins = Math.round(Number($('gbMins')?.value) || 0);
    const wait = Math.round(Number($('gbWait')?.value) || 0);
    const cost = isWalk ? 0 : Math.round(Number($('gbCost')?.value));
    if (mins > 0) {
      const arr = c4Now() + (mins + Math.max(0, wait)) * 60000;
      const costStr = Number.isFinite(cost) && cost >= 0 ? `$${cost}` : 'enter $';
      $('gbPreview').textContent = `Total: ${costStr} · ${durText((mins + Math.max(0, wait)) * 60000)} → arr ${c4Time(arr)}`;
    } else {
      $('gbPreview').textContent = `Enter the real ${isWalk ? 'walking' : 'driving'} duration in minutes from Google Maps.`;
    }
  };
  ['gbMins', 'gbWait', 'gbCost'].forEach(id => { if ($(id)) $(id).oninput = syncPrev; });
  syncPrev();

  $('gbCancel').onclick = () => d.close();
  $('gbGo').onclick = () => {
    const mins = Math.round(Number($('gbMins')?.value) || 0);
    const wait = isWalk ? 0 : Math.max(0, Math.round(Number($('gbWait')?.value) || 0));
    const rawCost = isWalk ? '0' : ($('gbCost')?.value ?? '').trim();
    const cost = isWalk ? 0 : Math.round(Number(rawCost));
    if (!Number.isFinite(mins) || mins < 1) { window.alert(`Enter the real ${isWalk ? 'walk' : 'drive'} time in minutes.`); return; }
    if (!isWalk && (rawCost === '' || !Number.isFinite(cost) || cost < 0)) {
      window.alert(isUber ? 'Enter the real UberX fare in USD from the Uber app.' : 'Enter the real rental/fuel cost in USD (0 if none).');
      return;
    }
    if (isUber && cost <= 0) { window.alert('Enter a real UberX fare greater than $0.'); return; }
    if (MY.budget < cost) { window.alert(`Not enough budget! Cost = $${cost} (you have $${MY.budget}).`); return; }
    const timeSrc = isWalk
      ? (walkRt?.ok && mins === walkRt.durMins ? walkRt.src : 'Verified Google Maps walk')
      : (rt?.ok && rt.hasTraffic && mins === rt.durMins ? rt.src : 'Verified Google Maps');
    d.close();
    launchGroundTrip(mode, from, toLL, label, useRt?.geom, useRt?.distMi, mins, wait, cost, timeSrc, isRent ? (m, t0) => {
      if (!m.rental) {
        const nAp = nearestAirportTo(from);
        m.rental = { originCode: nAp.ap.c, originName: nAp.ap.n, rentedAt: t0 };
      }
    } : null);
  };
  if (!d.open) d.showModal();
}

async function offerDriveTo(toLL, label, opts = {}) {
  if (!META || !MY) return;
  const from = teamPos(MY);
  const directMi = +miles(from, toLL).toFixed(1);
  const box = document.createElement('div'); box.className = 'pop pop-wide';
  box.innerHTML = `<b>🚗 ${esc(label || 'Drive Destination')}</b><span class="mut">Fetching real road route${c4HasTrafficApi() ? ' (live traffic)' : ''}${c4GetApiKeys().uberUrl ? ' &amp; live Uber API' : ''}…</span>`;
  const pop = L.popup({ minWidth: 300, maxWidth: 390 }).setLatLng(toLL).setContent(box).openOn(map);

  const [rt, walkRt, uberQuote] = await Promise.all([
    c4RouteDrive(from, toLL),
    directMi <= 4.0 ? c4RouteWalk(from, toLL) : Promise.resolve({ ok: false }),
    c4FetchUberQuote(from, toLL)
  ]);

  const hasRental = !!MY.rental;
  const drunkBlocked = (MY.noDriveUntil || 0) > c4Now();
  const moveOk = canMoveNow();

  const routeLine = rt.ok
    ? (rt.hasTraffic
        ? `${rt.distMi} mi · <b>${durText(rt.durMins * 60000)}</b>${rt.trafficDelayMins ? ` (+${rt.trafficDelayMins}m traffic)` : ''} · ${esc(rt.src)}`
        : `${rt.distMi} mi road · <span style="color:var(--amber)">${esc(rt.src)}</span>`)
    : `${directMi} mi straight-line · <span style="color:var(--amber)">${esc(rt.src)}</span>`;

  const uberRight = uberQuote.ok
    ? `$${uberQuote.price}${uberQuote.pickupMins != null ? ` · ${uberQuote.pickupMins}m ETA` : ''}`
    : 'Check Uber ↗';
  const rentRight = rt.ok && rt.hasTraffic
    ? `${durText(rt.durMins * 60000)} · enter $`
    : 'Verify time & $';
  const showWalk = walkRt.ok ? walkRt.distMi <= 4.0 : directMi <= 3.0;
  const walkRight = walkRt.ok ? `$0 · ${durText(walkRt.durMins * 60000)}` : '$0 · verify time';

  box.innerHTML = `<b>🚗 ${esc(label || 'Destination')}</b>
    <div class="mut" style="margin-bottom:6px">${routeLine}</div>
    ${!moveOk.ok ? `<p class="mut" style="color:var(--red);margin:0 0 6px">${esc(moveOk.why)}</p>` : ''}
    ${drunkBlocked ? `<p class="mut" style="color:var(--amber);margin:0 0 6px">🍺 Get Intoxicated: driving rental cars blocked until ${c4Time(MY.noDriveUntil)} (Uber &amp; flights OK!)</p>` : ''}
    <div class="pop-list">
      <button id="goUber" ${!moveOk.ok ? 'disabled' : ''}>
        <span>🚕 ${uberQuote.ok ? esc(uberQuote.product || 'UberX') + ' (Live API)' : 'UberX (Enter Real Fare & ETA)'}</span><span class="mono">${esc(uberRight)}</span>
      </button>
      <button id="goRent" ${!moveOk.ok || drunkBlocked ? 'disabled' : ''}>
        <span>🚙 ${hasRental ? 'Drive Rental Car' : 'Rent &amp; Drive Car'}</span><span class="mono">${esc(rentRight)}</span>
      </button>
      ${showWalk ? `<button id="goWalk" ${!moveOk.ok ? 'disabled' : ''}><span>🚶 Walk${walkRt.ok ? ` (${walkRt.distMi} mi · OSM)` : ''}</span><span class="mono">${esc(walkRight)}</span></button>` : ''}
    </div>
    <div class="q" style="margin:6px 0 0;font-size:11px">
      <a href="${c4GmapsDriveUrl(from, toLL)}" target="_blank" rel="noopener">Google Maps (Live Traffic) ↗</a>
      <a href="${c4UberDeepLink(from, toLL, label)}" target="_blank" rel="noopener">Live Uber Price ↗</a>
      <button id="goTrafficApi" style="padding:1px 6px;font-size:10px;width:auto">🔑 Traffic/Uber API</button>
    </div>`;
  pop.update();

  box.querySelector('#goTrafficApi').onclick = () => { map.closePopup(); openApiSettingsDialog(); };
  box.querySelector('#goUber').onclick = () => { map.closePopup(); openGroundBookingDialog('uber', from, toLL, label, rt, walkRt, uberQuote); };
  box.querySelector('#goRent').onclick = () => { map.closePopup(); openGroundBookingDialog('rental', from, toLL, label, rt, walkRt, uberQuote); };
  if (box.querySelector('#goWalk')) {
    box.querySelector('#goWalk').onclick = () => { map.closePopup(); openGroundBookingDialog('walk', from, toLL, label, rt, walkRt, uberQuote); };
  }
}

// Book a Domestic US Flight
async function bookFlight(flt) {
  const mv = canMoveNow();
  if (!mv.ok) { window.alert(mv.why); return; }
  const myAp = nearestAirportTo(teamPos(MY));
  if (myAp.ap.c !== flt.from || myAp.d > 3.2) {
    window.alert(`You must be at ${flt.from} (${C4_AIRPORT_MAP[flt.from]?.n}) to board this flight. Drive/Uber to ${flt.from} first!`);
    return;
  }
  let usePrice = flt.price;
  if (!Number.isFinite(usePrice) || usePrice <= 0) {
    openManualFlightDialog({
      from: flt.from, to: flt.to, fltNum: flt.fltNum, airline: flt.airline,
      depMs: flt.dep, arrMs: flt.arr, price: null
    });
    return;
  }
  const tax = MY.nextFlightTax || 0;
  let dropFee = 0;
  if (MY.rental && MY.rental.originCode !== flt.from) {
    const rawDrop = window.prompt(`Returning your rental car from ${MY.rental.originCode} at ${flt.from}.
Enter the real one-way rental drop-off fee ($ USD, or 0 if already included / none):`, '0');
    if (rawDrop === null) return;
    const nDrop = Math.round(Number(rawDrop));
    if (Number.isFinite(nDrop) && nDrop > 0) dropFee = nDrop;
  }
  const totalCost = usePrice + tax + dropFee;
  if (MY.budget < totalCost) { window.alert(`Not enough budget! Flight + fees = $${totalCost} (you have $${MY.budget}).`); return; }

  const legs = Array.isArray(flt.legs) && flt.legs.length
    ? flt.legs
    : [{ fltNum: flt.fltNum, airline: flt.airline, from: flt.from, to: flt.to, fromName: flt.fromName, toName: flt.toName, fromLL: flt.fromLL, toLL: flt.toLL, dep: flt.dep, arr: flt.arr, durMins: flt.durMins, distMi: flt.distMi }];
  const routeStr = legs.map(l => l.from).concat(legs.at(-1).to).join(' → ');
  const stops = legs.slice(0, -1).map(l => l.to);
  const depLocal = c4AirportTime(flt.dep, flt.from), arrLocal = c4AirportTime(flt.arr, flt.to);
  const stopsDesc = stops.length ? ` (via ${stops.join(', ')})` : '';
  if (tax > 0) {
    const ans = window.prompt(`Claim Immediately, But… surcharge (+$${tax})!\n${flt.airline} ${flt.fltNum} (${routeStr})\n${depLocal} → ${arrLocal}\nType the exact 3-letter final destination airport code (${flt.to}) to confirm (total $${totalCost}):`);
    if (!ans || ans.trim().toUpperCase() !== flt.to) { window.alert('Booking cancelled — airport code did not match.'); return; }
  } else {
    const extraNote = dropFee ? ` (includes $${dropFee} one-way rental car drop-off)` : (MY.rental ? ' (returns rental car at airport)' : '');
    if (!window.confirm(`Book ${flt.airline} ${flt.fltNum} (${routeStr})\nDeparts ${depLocal} → Arrives ${arrLocal}\nTotal: $${totalCost}${extraNote}?`)) return;
  }

  // Smooth multi-leg great-circle curved flight arcs + layover holds at connecting hubs
  const t0 = c4Now();
  const pts = [{ ll: roundLL(legs[0].fromLL), t: t0 }];
  const stepsPerLeg = legs.length > 1 ? 16 : 24;
  for (let k = 0; k < legs.length; k++) {
    const lg = legs[k], a = lg.fromLL, b = lg.toLL;
    if (k > 0) pts.push({ ll: roundLL(a), t: lg.dep }); // layover hold at connecting airport
    for (let i = 0; i <= stepsPerLeg; i++) {
      const f = i / stepsPerLeg;
      const arch = Math.sin(f * Math.PI) * Math.min(3.2, (lg.distMi || 400) / 450);
      const ll = [+(a[0] + (b[0] - a[0]) * f + arch).toFixed(5), +(a[1] + (b[1] - a[1]) * f).toFixed(5)];
      pts.push({ ll, t: Math.round(lg.dep + (lg.arr - lg.dep) * f) });
    }
  }
  const compactLegs = legs.map(l => ({
    fltNum: l.fltNum, airline: l.airline, from: l.from, to: l.to,
    fromLL: roundLL(l.fromLL), toLL: roundLL(l.toLL),
    dep: l.dep, arr: l.arr, distMi: l.distMi
  }));
  mutateMy(m => {
    m.budget -= totalCost; m.spent += totalCost;
    m.nextFlightTax = 0;
    m.rental = null; // rental returned at airport before flying
    m.flightsTaken = (m.flightsTaken || 0) + legs.length;
    m.trip = {
      kind: 'flight', id: flt.id, fltNum: flt.fltNum, airline: flt.airline,
      from: flt.from, to: flt.to, routeStr, stops, legs: compactLegs,
      label: `${flt.to} (${flt.toName})`,
      dep: flt.dep, arr: flt.arr, cost: totalCost, distMi: flt.distMi, path: pts
    };
  }, `${actorLabel()} booked ${stops.length ? 'connecting flight ' : ''}${flt.airline} ${flt.fltNum} (${routeStr}) for $${totalCost}${tax ? ' (incl. +$150 surcharge)' : ''} · ${depLocal} → ${arrLocal}${stopsDesc}.`);
}

// Verified Western Amtrak Booking Dialog (ZERO estimated schedules or fares!)
function openManualAmtrakDialog(prefill = {}) {
  const d = $('c4Dlg'); if (!d || !META || !MY) return;
  const now = c4Now();
  const mySt = nearestAmtrakTo(teamPos(MY));
  const defFrom = prefill.from || (mySt.d <= 3 ? mySt.st.c : amtrakOrigin) || 'CHI';
  const defTo = prefill.to || (defFrom === 'CHI' ? 'DEN' : 'SEA');
  const defRoute = prefill.route || '';
  const hasRealDep = Number.isFinite(prefill.depMs) && prefill.depMs > now;
  const hasRealArr = hasRealDep && Number.isFinite(prefill.arrMs) && prefill.arrMs > prefill.depMs;

  const fmtTime24CT = (ms) => {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
      return parts.find(p => p.type === 'hour').value + ':' + parts.find(p => p.type === 'minute').value;
    } catch { return ''; }
  };
  const ctDate = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const depD = ctDate(hasRealDep ? prefill.depMs : now), depT = hasRealDep ? fmtTime24CT(prefill.depMs) : '';
  const arrD = ctDate(hasRealArr ? prefill.arrMs : now), arrT = hasRealArr ? fmtTime24CT(prefill.arrMs) : '';

  const optsHtml = (selCode) => C4_AMTRAK_STATIONS.map(s => `<option value="${s.c}"${s.c === selCode ? ' selected' : ''}>${s.c} — ${esc(s.n)} (${s.st})</option>`).join('');
  d.innerHTML = `<h2>🚆 Book Verified Amtrak Train</h2>
    <p class="mut" style="margin:0 0 8px">${hasRealDep ? 'Live Amtraker schedule pre-filled — enter the exact real USD fare from Amtrak.com.' : 'Enter exact real departure/arrival times (US Central) and real USD fare from <b>Amtrak.com</b> (zero estimated schedules or prices).'}</p>
    <div class="q" style="margin:0 0 8px;font-size:12px">
      <a href="${c4AmtrakBookingUrl(defFrom, defTo)}" target="_blank" rel="noopener">Check Real Fares &amp; Times on Amtrak.com ↗</a>
    </div>
    <label>Origin Station <select id="maFrom">${optsHtml(defFrom)}</select></label>
    <label>Destination Station <select id="maTo">${optsHtml(defTo)}</select></label>
    <label style="margin:4px 0">Train Name / # <input id="maRoute" value="${esc(defRoute)}" placeholder="e.g. California Zephyr #5"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <label style="margin:4px 0">Dep Date (US Central) <input id="maDepD" type="date" value="${depD}"></label>
      <label style="margin:4px 0">Dep Time (US Central) <input id="maDepT" type="time" value="${depT}"></label>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <label style="margin:4px 0">Arr Date (US Central) <input id="maArrD" type="date" value="${arrD}"></label>
      <label style="margin:4px 0">Arr Time (US Central) <input id="maArrT" type="time" value="${arrT}"></label>
    </div>
    <label style="margin:6px 0">Real Amtrak Ticket Price ($ USD) <input id="maPrice" class="mono" type="number" min="1" max="5000" step="1" value="" placeholder="Enter exact Amtrak.com price"></label>
    <div class="dice-act"><button id="maGo" class="btn-fill-s">Board Verified Train</button><button id="maCancel">Cancel</button></div>`;

  $('maCancel').onclick = () => d.close();
  $('maGo').onclick = () => {
    const mv = canMoveNow();
    if (!mv.ok) { window.alert(mv.why); return; }
    const fc = $('maFrom').value, tc = $('maTo').value;
    if (fc === tc) { window.alert('Origin and destination stations must be different.'); return; }
    const orig = C4_AMTRAK_MAP[fc], dest = C4_AMTRAK_MAP[tc];
    const curSt = nearestAmtrakTo(teamPos(MY));
    if (curSt.st.c !== fc || curSt.d > 3.0) {
      window.alert(`You must be within 3 miles of ${orig.n} (${fc}) to board. Drive/Uber there first!`);
      return;
    }
    const dMs = c4LocalDateTimeToMs($('maDepD').value, $('maDepT').value, 'ORD');
    const aMs = c4LocalDateTimeToMs($('maArrD').value, $('maArrT').value, 'ORD');
    const price = Math.round(Number($('maPrice').value) || 0);
    const route = ($('maRoute').value || '').trim() || `Amtrak ${fc}→${tc}`;
    if (!Number.isFinite(dMs) || !Number.isFinite(aMs) || aMs <= dMs) {
      window.alert('Enter valid real departure and arrival times (arrival must be after departure).'); return;
    }
    if (dMs < c4Now()) { window.alert('Departure time has already passed.'); return; }
    if (price <= 0) { window.alert('Enter the exact real Amtrak ticket price in USD.'); return; }
    if (MY.budget < price) { window.alert(`Not enough budget! Amtrak fare = $${price} (you have $${MY.budget}).`); return; }
    const t0 = c4Now();
    const path = Array.isArray(prefill.pathStops) && prefill.pathStops.length
      ? [{ ll: roundLL(orig.ll), t: t0 }, { ll: roundLL(orig.ll), t: dMs }, ...prefill.pathStops]
      : [{ ll: roundLL(orig.ll), t: t0 }, { ll: roundLL(orig.ll), t: dMs }, { ll: roundLL(dest.ll), t: aMs }];
    d.close();
    mutateMy(m => {
      m.budget -= price; m.spent += price;
      m.rental = null;
      m.trainsTaken = (m.trainsTaken || 0) + 1;
      m.trip = {
        kind: 'amtrak', id: prefill.id || `amtk:${fc}:${tc}:${dMs}`, route,
        from: fc, to: tc, label: `${dest.n} (${tc})`,
        dep: dMs, arr: aMs, cost: price, path
      };
    }, `${actorLabel()} boarded Amtrak ${route} (${fc} → ${tc}) for $${price} — dep ${c4Time(dMs)}, arr ${c4Time(aMs)}.`);
  };
  if (!d.open) d.showModal();
}

function bookAmtrak(train, stop) {
  const stopIdx = train.nextStops.findIndex(x => x.code === stop.code);
  const pathStops = train.nextStops.slice(0, stopIdx + 1).map(ns => ({ ll: roundLL(ns.ll), t: ns.arr }));
  openManualAmtrakDialog({
    id: train.id,
    route: `${train.route}${train.num ? ' #' + train.num : ''}`,
    from: train.from,
    to: stop.code,
    depMs: train.dep,
    arrMs: stop.arr,
    pathStops
  });
}

// =========================================================================
// Capitol Challenge Flow (18-Card Deck, Same Deck Per Team, Vetoes & Claims)
// =========================================================================
let drawingBusy = false;
async function drawCapitolChallenge(stateCode) {
  if (drawingBusy || !META || !MY || META.winner || META.paused) return;
  if (isRestTime()) { window.alert('Rest Period is active (9:30 PM – 4:30 AM CT).'); return; }
  const claims = computeClaims();
  if (claims[stateCode]) { window.alert(`${C4_STATE_MAP[stateCode].name} is already claimed!`); return; }
  if (MY.trip) { window.alert('Arrive at the State Capitol before drawing a challenge.'); return; }
  if (MY.challenge) { window.alert('You already have an active challenge in progress.'); return; }
  const stObj = C4_STATE_MAP[stateCode];
  if (km(teamPos(MY), stObj.capitolLL) > C4_CAPITOL_RADIUS_KM) {
    window.alert(`Travel within 0.4 mi of the ${stObj.capitolName} to draw a challenge card.`);
    return;
  }
  drawingBusy = true; render(true);
  try {
    let deck = [...(MY.deck || [])];
    let discard = [...(MY.discard || [])];
    if (!deck.length) { deck = c4NewDeck(); discard = []; }
    const cardId = deck.shift();
    const card = C4_CARD_MAP[cardId];

    // Instant Claim card (Claim Immediately, But… x2)
    if (card.mode === 'instant_tax') {
      const now = c4Now();
      mutateMy(m => {
        m.deck = deck; m.discard = [...discard, cardId];
        m.nextFlightTax = (m.nextFlightTax || 0) + 150;
        m.claims[stateCode] = { at: now, card: card.name };
        (m.publicLog || (m.publicLog = [])).unshift(logObj(`🏁 ${TEAM_NAME(TEAM)} claimed ${stObj.name} (${stObj.code})!`, now));
        if (m.publicLog.length > 40) m.publicLog.length = 40;
      }, `${actorLabel()} drew “${card.name}” at ${stObj.capitolName} — CLAIMED ${stObj.name} immediately! (+$150 next flight surcharge)`, true);
      checkWinAfterClaim();
      return;
    }

    // Locate real OSM venue within 20 miles of the State Capitol
    const venue = await c4FindChallengeVenue(stObj.capitolLL, card);
    mutateMy(m => {
      m.deck = deck;
      m.challenge = {
        stateCode, cardId, venue,
        stage: venue.distMi <= 0.15 ? 'ready' : 'travel',
        dwellEnd: 0, dwellHrs: card.hrs, note: ''
      };
    }, `${actorLabel()} drew “${card.name}” at ${stObj.capitolName} (${stObj.code}) — target: ${venue.name} (${venue.distMi} mi).`);
  } finally {
    drawingBusy = false; render(true);
  }
}

async function vetoActiveChallenge() {
  if (!MY?.challenge || MY.challenge.stage === 'dwell' || META?.paused) return;
  if ((MY.vetoes || 0) <= 0) { window.alert('You have used all 2 vetoes!'); return; }
  const oldCard = C4_CARD_MAP[MY.challenge.cardId], sc = MY.challenge.stateCode;
  if (!window.confirm(`Use 1 of your ${MY.vetoes} remaining vetoes to discard “${oldCard.name}” and draw a new challenge for ${C4_STATE_MAP[sc].name}?`)) return;
  mutateMy(m => {
    m.vetoes = Math.max(0, (m.vetoes || 0) - 1);
    m.discard = [...(m.discard || []), m.challenge.cardId];
    m.challenge = null;
  }, `${actorLabel()} VETOED “${oldCard.name}” (${MY.vetoes - 1} vetoes left).`);
  // If still at capitol, draw replacement automatically
  if (km(teamPos(MY), C4_STATE_MAP[sc].capitolLL) <= C4_CAPITOL_RADIUS_KM) {
    drawCapitolChallenge(sc);
  }
}

async function beginActiveChallenge() {
  if (!MY?.challenge || MY.challenge.stage === 'dwell' || META?.paused) return;
  if (isRestTime()) { window.alert('Rest Period is active (9:30 PM – 4:30 AM CT).'); return; }
  const ch = MY.challenge, card = C4_CARD_MAP[ch.cardId], stObj = C4_STATE_MAP[ch.stateCode];
  if (computeClaims()[ch.stateCode]) {
    mutateMy(m => { m.discard = [...(m.discard || []), ch.cardId]; m.challenge = null; }, `${stObj.name} was already claimed by the opponent — challenge cancelled.`);
    return;
  }
  const distToVenue = miles(teamPos(MY), ch.venue.ll);
  if (distToVenue > 0.45) {
    window.alert(`Travel within 0.4 mi of ${ch.venue.name} first (currently ${distToVenue.toFixed(1)} mi away).`);
    return;
  }
  if (MY.budget < card.cost) {
    window.alert(`You need $${card.cost} for “${card.name}” (only $${MY.budget} left). Use a Veto or abandon!`);
    return;
  }
  // Local Paper Puzzle: exact 15% chance no local newspaper is available -> free auto-redraw!
  if (card.mode === 'paper' && !ch.paperChecked && Math.random() < 0.15) {
    window.alert('📰 Local Paper Puzzle (15% RNG): No local newspaper in stock! Free automatic redraw — no veto spent.');
    mutateMy(m => {
      m.discard = [...(m.discard || []), ch.cardId];
      m.challenge = null;
    }, `${TEAM_NAME(TEAM)} hit the 15% “No Paper” auto-redraw on Local Paper Puzzle in ${stObj.name}!`);
    return;
  }

  // Run browser-enforced interactive mini-game (Bowling, Bugs, Dance, Busk, Paper Wordle, Museum Trivia, Painting, Spicy)
  const res = await c4PlayMiniGame(card, stObj);
  if (!res?.ok || !MY?.challenge) return;

  const now = c4Now();
  const hrs = res.hrsOverride != null ? res.hrsOverride : card.hrs;
  const dwellEnd = Math.round(now + hrs * 3600000);
  const netCost = card.cost - (res.cashDelta || 0);

  mutateMy(m => {
    m.budget -= netCost;
    if (card.cost > 0) m.spent += card.cost;
    m.challenge = { ...m.challenge, stage: 'dwell', dwellStart: now, dwellEnd, dwellHrs: hrs, note: res.note || '', cashDelta: res.cashDelta || 0 };
  }, `${actorLabel()} started “${card.name}” in ${stObj.name} (${hrs} hrs, ${card.cost ? '$' + card.cost : res.cashDelta ? '+$' + res.cashDelta : '$0'}${res.note ? ' · ' + res.note : ''}) — completes ${c4Time(dwellEnd)}.`);
}

function abandonChallenge() {
  if (!MY?.challenge || META?.paused) return;
  const card = C4_CARD_MAP[MY.challenge.cardId];
  if (!window.confirm(`Abandon “${card.name}” without claiming the state? (Card goes to discard.)`)) return;
  mutateMy(m => {
    m.discard = [...(m.discard || []), m.challenge.cardId];
    m.challenge = null;
  }, `${TEAM_NAME(TEAM)} abandoned “${card.name}”.`);
}

function takeDailyMealStop() {
  const mv = canMoveNow();
  if (!mv.ok) { window.alert(mv.why); return; }
  const day = c4DayKey(c4Now());
  if ((MY.mealDays || []).includes(day)) { window.alert('You already ate your daily meal today!'); return; }
  if (MY.budget < 25) { window.alert('Not enough budget ($25).'); return; }
  const end = c4Now() + 30 * 60000;
  mutateMy(m => {
    m.budget -= 25; m.spent += 25;
    m.mealDays = [...new Set([...(m.mealDays || []), day])];
    m.trip = { kind: 'meal', label: 'Daily Meal Stop', dep: c4Now(), arr: end, cost: 25, path: [{ ll: roundLL(teamPos(m)), t: c4Now() }, { ll: roundLL(teamPos(m)), t: end }] };
  }, `${TEAM_NAME(TEAM)} took a 30-min Daily Meal stop ($25).`);
}

function digOpponentTreasure(tr) {
  if (!MY || !tr || tr.owner === TEAM || META?.paused) return;
  if (miles(teamPos(MY), tr.ll) > 0.5) { window.alert('Travel within 0.5 mi of the treasure spot to dig it up!'); return; }
  mutateMy(m => {
    m.budget += 50;
    m.dugTreasures = [...new Set([...(m.dugTreasures || []), tr.id])];
  }, `${TEAM_NAME(TEAM)} dug up ${TEAM_NAME(tr.owner)}’s buried treasure in ${tr.stateCode} for +$50!`);
}

function checkWinAfterClaim() {
  if (!META || META.winner) return;
  const claims = computeClaims();
  for (const t of ['R', 'Y']) {
    const win = c4CheckWin(claims, t);
    if (win) {
      if (TEAM === 'R') {
        META.winner = t; META.winDir = win.dir; META.winStates = win.states; META.winLine = win.line; META.overAt = c4Now();
        pushMeta(true);
      } else {
        // Also display immediately on Team Y
        META = { ...META, winner: t, winDir: win.dir, winStates: win.states, winLine: win.line, overAt: c4Now() };
      }
      showVictoryDialog();
      return;
    }
  }
}

function showVictoryDialog() {
  const d = $('c4Dlg'); if (!d || !META?.winner) return;
  const claims = computeClaims();
  const rCnt = Object.values(claims).filter(x => x.team === 'R').length;
  const yCnt = Object.values(claims).filter(x => x.team === 'Y').length;
  d.innerHTML = `<h2>🏆 ${TEAM_NAME(META.winner)} Wins Connect 4!</h2>
    <p class="big" style="color:${TEAM_COL(META.winner)}">${META.winStates.join(' → ')}</p>
    <p><b>${esc(META.winDir)}</b> straight line across 4 Western states!</p>
    <p class="mut">States claimed: Red ${rCnt} · Yellow ${yCnt}<br>
    Elapsed race time: ${hms((META.overAt || c4Now()) - META.startedAt)}</p>
    <div class="dice-act">${TEAM === 'R' ? '<button id="c4NewGame" class="btn-h">New Race</button>' : ''}<button id="c4CloseWin">Close</button></div>`;
  if ($('c4NewGame')) $('c4NewGame').onclick = () => { d.close(); resetRace(); };
  $('c4CloseWin').onclick = () => d.close();
  if (!d.open) d.showModal();
}

// =========================================================================
// Mutual Speed-Up (1x Live or 2x–60x Timetable-Only), Pause & Skip Night
// =========================================================================
function applySpeedChange(targetSpd, realNow = utcNow()) {
  if (TEAM !== 'R' || !META || META.winner || META.paused) return;
  const spd = Math.max(1, Math.min(60, Math.round(Number(targetSpd) || 1)));
  const curGame = c4Now();
  META.speed = spd;
  if (spd > 1) META.timetableOnly = true;
  if (META.timetableOnly) { META.speedBaseReal = realNow; META.speedBaseGame = curGame; }
  flightCache = null;
  mutateMy(m => { m.speedIntent = null; }, `Game speed set to ${spd}× by mutual agreement (${META.timetableOnly ? 'Timetable-Only mode' : 'Live mode'}).`);
  pushMeta(true);
  if (META.timetableOnly) { window._c4Layers.liveAmtrakLayer.clearLayers(); window._c4Layers.liveRadarLayer.clearLayers(); }
  render(true);
}

function sendSpeedIntent(kind, val) {
  if (!META || !MY || META.winner || META.paused) return;
  const realNow = utcNow(), curSpd = c4Speed();
  const spd = Math.max(1, Math.min(60, Math.round(Number(val) || 1)));
  const oppSpd = OPP?.speedIntent?.speed || 0;
  if (kind === 'req') {
    if (spd === curSpd) return;
    if (TEAM === 'R' && (oppSpd === spd || !OPP)) return applySpeedChange(spd, realNow);
    mutateMy(m => { m.speedIntent = { speed: spd, ts: realNow }; }, `${TEAM_NAME(TEAM)} proposed ${spd}× game speed${spd > 1 ? ' (Timetable-Only)' : ''}.`);
  } else if (kind === 'cancel') {
    mutateMy(m => { m.speedIntent = null; }, `${TEAM_NAME(TEAM)} cancelled the speed request.`);
  } else if (kind === 'decline') {
    mutateMy(m => { m.speedDeclineTs = realNow; m.speedIntent = null; }, `${TEAM_NAME(TEAM)} declined the speed request.`);
  }
}

function openSpeedDialog() {
  const d = $('speedDlg'); if (!d || !META || META.winner || META.paused) return;
  const curSpd = c4Speed(), tt = c4TT(), oppSpd = OPP?.speedIntent?.speed || 0;
  let picked = oppSpd && oppSpd !== curSpd ? oppSpd : (curSpd === 1 ? 15 : curSpd);
  const draw = () => {
    const same = picked === curSpd, agree = oppSpd === picked && !same;
    d.innerHTML = `<h2>Game Speed (Mutual Agreement)</h2>
      <p class="mut">${tt ? `Currently running at <b>${curSpd}× Timetable-Only</b> (scheduled flights, OSRM drives &amp; Amtrak).` : 'Currently running at <b>1× Live</b> (real-time Amtrak GPS, live aircraft radar &amp; live flight status). Setting 2×–60× switches to <b>Timetable-Only</b> once both teams agree.'}</p>
      <div class="speed-presets">${SPEED_PRESETS.map(v => `<button type="button" data-sp="${v}" class="${picked === v ? 'on' : ''}">${v}×${v === 1 && !tt ? ' Live' : ''}</button>`).join('')}</div>
      <label class="lobby-field">Custom speed (1–60×) <input id="customSpeedIn" class="mono" type="number" min="1" max="60" step="1" value="${picked}"></label>
      <div class="dice-act">
        <button id="spGo" class="btn-fill-s" ${same ? 'disabled' : ''}>${same ? `Already ${curSpd}×` : agree ? `Agree & Set ${picked}×` : `Propose ${picked}×`}</button>
        <button id="spClose">Close</button>
      </div>`;
    d.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { picked = +b.dataset.sp; draw(); });
    $('customSpeedIn').oninput = e => { picked = Math.max(1, Math.min(60, Math.round(Number(e.target.value) || 1))); const pb = $('spGo'); pb.disabled = picked === curSpd; pb.textContent = picked === curSpd ? `Already ${curSpd}×` : `Propose ${picked}×`; };
    $('spGo').onclick = () => { d.close(); sendSpeedIntent('req', picked); };
    $('spClose').onclick = () => d.close();
  };
  draw();
  if (!d.open) d.showModal();
}

function sendPauseIntent(kind) {
  if (!META || !MY || META.winner) return;
  const realNow = utcNow(), want = META.paused ? 'resume' : 'pause';
  const oppWants = OPP?.pauseIntent?.kind === want;
  if (kind === 'req') {
    if (TEAM === 'R' && (oppWants || !OPP)) {
      if (META.paused) {
        const realDt = Math.max(0, realNow - (META.pausedReal || realNow));
        META.speedBaseReal = realNow; META.speedBaseGame = META.paused;
        META.timetableOnly = true; // preserve exact virtual clock across pauses cleanly
        META.paused = 0; META.pausedReal = 0; META.pausedTotal = (META.pausedTotal || 0) + realDt;
        mutateMy(m => { m.pauseIntent = null; }, `Race resumed after ${durText(realDt)}.`);
        pushMeta(true);
      } else {
        META.paused = c4Now(); META.pausedReal = realNow;
        mutateMy(m => { m.pauseIntent = null; }, `Race paused at ${c4Time(META.paused)}.`);
        pushMeta(true);
      }
      render(true);
      return;
    }
    mutateMy(m => { m.pauseIntent = { kind: want, ts: realNow }; }, `${TEAM_NAME(TEAM)} requested to ${want} the race.`);
  } else if (kind === 'cancel') {
    mutateMy(m => { m.pauseIntent = null; }, `${TEAM_NAME(TEAM)} cancelled the ${want} request.`);
  } else if (kind === 'decline') {
    mutateMy(m => { m.pauseDeclineTs = realNow; m.pauseIntent = null; }, `${TEAM_NAME(TEAM)} declined the ${want} request.`);
  }
}

function skipNightMutual() {
  if (!META || !MY || !isRestTime() || META.paused || META.winner) return;
  const target = nextMorning430(c4Now()), realNow = utcNow();
  if (TEAM === 'R' && (!OPP || (OPP.skipNightIntent && Math.abs(OPP.skipNightIntent - target) < 3600000))) {
    META.timetableOnly = true; META.speedBaseReal = realNow; META.speedBaseGame = target;
    flightCache = null;
    mutateMy(m => { m.skipNightIntent = 0; }, `Both teams skipped the Rest Period straight to 4:30 AM CT (${c4Time(target)})!`);
    pushMeta(true); render(true);
    return;
  }
  mutateMy(m => { m.skipNightIntent = target; }, `${TEAM_NAME(TEAM)} voted to skip Rest Period to 4:30 AM CT.`);
}

// =========================================================================
// Cloud Sync (Dual-Broker MQTT + Optional Firebase RTDB + BroadcastChannel)
// =========================================================================
function setConn(text, cls) {
  const el = $('conn'); if (!el) return;
  el.textContent = text; el.className = 'conn' + (cls ? ' conn-' + cls : '');
}
function updateConnUi() {
  const up = CLOUD_DB ? fbOk : brokers.some(b => b.connected);
  const local = Date.now() - localPartnerAt < 45000;
  const rCnt = teamChat ? teamChat.countOnline('R') : (TEAM === 'R' ? 1 : (partnerOnline ? 1 : 0));
  const yCnt = teamChat ? teamChat.countOnline('Y') : (TEAM === 'Y' ? 1 : (partnerOnline ? 1 : 0));
  const oppUp = (partnerOnline && Date.now() - partnerSeenAt < 95000) || local || (TEAM === 'R' ? yCnt > 0 : rCnt > 0);
  if (!up && !local) setConn('Connecting to cloud…', 'wait');
  else if (rCnt > 1 || yCnt > 1) setConn(`${CLOUD_DB ? 'Firebase' : 'Cloud'} · Red ${rCnt} · Yellow ${yCnt}`, 'ok');
  else setConn(`${CLOUD_DB ? 'Firebase' : 'Cloud'} synced · ${TEAM_NAME(OTHER)} ${oppUp ? 'online' : 'offline'}`, 'ok');
}
function publishC4ChatSlot(slot, obj, opts = {}) {
  if (!ROOM) return;
  const retain = opts.retain !== false;
  const str = obj === null ? '' : JSON.stringify(obj);
  if (bc) try { bc.postMessage({ type: 'slot', slot, data: obj, from: CLIENT_ID, team: TEAM, live: !!opts.live }); } catch {}
  if (CLOUD_DB) {
    const fbPath = slot.startsWith('chatmsg/') ? `chat_msgs/${slot.slice(8)}/${opts.msgId || ('m' + utcNow().toString(36))}` : slot;
    if (!slot.startsWith('chat/')) {
      fetch(`${CLOUD_DB}/c4v1/${encodeURIComponent(ROOM)}/${fbPath}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: str }).catch(() => {});
    }
  } else {
    if (retain) {
      pendingWrites[slot] = str;
      for (const b of brokers) if (b.connected && b.client) try { b.client.publish(`${C4_PREFIX}${ROOM}/${slot}`, str, { retain: true, qos: 0 }); } catch {}
    } else {
      for (const b of brokers) if (b.connected && b.client) try { b.client.publish(`${C4_PREFIX}${ROOM}/${slot}`, str, { retain: false, qos: 0 }); } catch {}
    }
  }
}
function copyC4TeammateInvite(btn) {
  if (!ROOM) return;
  const q = new URLSearchParams({ room: ROOM, team: TEAM });
  if (CLOUD_DB) q.set('db', CLOUD_DB);
  const url = new URL('connect4.html?' + q.toString(), location.href).href;
  navigator.clipboard?.writeText(url).then(() => {
    if (btn) { const orig = btn.textContent; btn.textContent = 'Teammate link copied!'; setTimeout(() => { btn.textContent = orig; }, 1600); }
  }).catch(() => window.prompt(`Share ${TEAM_NAME(TEAM)} teammate link:`, url));
}
function writeSlot(slot, obj, force) {
  if (!ROOM) return;
  const str = JSON.stringify(obj);
  if (!force && lastSent[slot] === str) return;
  lastSent[slot] = str;
  if (bc) try { bc.postMessage({ type: 'slot', slot, data: obj, from: CLIENT_ID, team: TEAM }); } catch {}
  if (CLOUD_DB) {
    fetch(`${CLOUD_DB}/c4v1/${encodeURIComponent(ROOM)}/${slot}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: str })
      .then(r => { fbOk = r.ok; updateConnUi(); }).catch(() => { fbOk = false; updateConnUi(); });
  } else {
    pendingWrites[slot] = str;
    for (const b of brokers) if (b.connected && b.client) try { b.client.publish(`${C4_PREFIX}${ROOM}/${slot}`, str, { retain: true, qos: 0 }); } catch {}
  }
}
function pushMeta(force) {
  if (TEAM !== 'R' || !META) return;
  META.rev = (META.rev || 0) + 1; META.updatedAt = utcNow(); META.by = CLIENT_ID;
  try { localStorage.setItem(SAVE_KEY + '_meta', JSON.stringify(META)); } catch {}
  writeSlot('meta', META, force);
}
function mutateMy(fn, logMsg, force) {
  if (!MY) return;
  if (fn) fn(MY);
  if (logMsg) {
    (MY.log || (MY.log = [])).unshift(logObj(logMsg, c4Now()));
    if (MY.log.length > 100) MY.log.length = 100;
  }
  MY.rev = (MY.rev || 0) + 1; MY.updatedAt = utcNow(); MY.by = CLIENT_ID;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(MY)); } catch {}
  writeSlot('priv' + TEAM, MY, !!force);
  writeSlot('pub' + TEAM, buildPublicTeamDoc(MY), !!force);
  render();
}
function dispatchSlot(slot, data) {
  if (!data || data.by === CLIENT_ID) return;
  if (slot === 'meta') {
    if (data.cleared) {
      META = MY = OPP = null;
      seenOppClaims = new Set(); oppHydratedGid = 0;
      try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '_meta'); } catch {}
      render(true); return;
    }
    if (!META || data.gid !== META.gid || (data.rev || 0) > (META.rev || 0)) {
      const newGame = !META || data.gid !== META.gid;
      META = data;
      try { localStorage.setItem(SAVE_KEY + '_meta', JSON.stringify(META)); } catch {}
      if (!MY || MY.gid !== META.gid) {
        MY = makeTeamDoc(TEAM, META.gid);
        if (TEAM === 'Y') mutateMy(null, 'Team Yellow joined at Chicago O’Hare (ORD) with $5,000!', true);
      }
      if (newGame) { flightCache = null; OPP = null; seenOppClaims = new Set(); oppHydratedGid = 0; }
      if (META.winner) showVictoryDialog();
      render(true);
    }
  } else if (slot === 'priv' + OTHER) {
    // Hard fog-of-war guard: never ingest opponent's private team state
    return;
  } else if (slot === 'pub' + OTHER) {
    if (data.cleared) return;
    if (META && data.gid !== META.gid) return;
    if (OPP && OPP.gid === data.gid && (data.rev || 0) <= (OPP.rev || 0)) return;
    const incomingClaims = data.claims || {};
    const firstForGame = oppHydratedGid !== data.gid;
    if (firstForGame) {
      seenOppClaims = new Set();
      oppHydratedGid = data.gid;
      const nowMs = c4Now();
      for (const [sc, info] of Object.entries(incomingClaims)) {
        seenOppClaims.add(sc);
        // Notify if actively playing (cloud already checked) or claimed within the last 90s of game time
        if (cloudChecked || (info?.at && nowMs - info.at <= 90000)) {
          showC4ClaimToast(OTHER, sc);
        }
      }
    } else {
      for (const sc of Object.keys(incomingClaims)) {
        if (!seenOppClaims.has(sc)) {
          seenOppClaims.add(sc);
          showC4ClaimToast(OTHER, sc);
        }
      }
    }
    OPP = data;
    partnerOnline = true; partnerSeenAt = Date.now(); updateConnUi();
    // Host reconciles mutual intents (speed, pause, skip-night, win check)
    if (TEAM === 'R' && META && !META.winner) {
      const realNow = utcNow();
      if (MY?.speedIntent?.speed && OPP.speedIntent?.speed === MY.speedIntent.speed && OPP.speedIntent.speed !== c4Speed()) {
        applySpeedChange(OPP.speedIntent.speed, realNow);
      }
      const want = META.paused ? 'resume' : 'pause';
      if (MY?.pauseIntent?.kind === want && OPP.pauseIntent?.kind === want) {
        sendPauseIntent('req');
      }
      if (isRestTime() && MY?.skipNightIntent && OPP.skipNightIntent) {
        skipNightMutual();
      }
      checkWinAfterClaim();
    } else if (META && !META.winner) {
      checkWinAfterClaim();
    }
    render();
  } else if (slot === 'priv' + TEAM) {
    if (data.cleared) return;
    if (MY && MY.gid === data.gid && (data.rev || 0) <= (MY.rev || 0)) return;
    MY = data;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(MY)); } catch {}
    render();
  } else if (slot.startsWith('member/') || slot.startsWith('chat/') || slot.startsWith('chatmsg/')) {
    teamChat?.ingestSlot(slot, data, { retained: false });
    if (slot.startsWith('member/')) {
      if (data?.team === OTHER && data.online !== false) { partnerOnline = true; partnerSeenAt = Date.now(); }
      updateConnUi(); lobbyHost?.sync();
    }
  }
}

function initCloud() {
  if ($('roomCode')) $('roomCode').textContent = ROOM || '—';
  const badge = $('c4TeamBadge');
  if (badge) {
    badge.textContent = TEAM === 'R' ? 'TEAM RED' : 'TEAM YELLOW';
    badge.className = 'badge ' + (TEAM === 'R' ? 'badge-h' : 'badge-y');
  }
  if ($('copyMateLink')) $('copyMateLink').onclick = () => copyC4TeammateInvite($('copyMateLink'));
  if ($('copyLink')) $('copyLink').onclick = () => {
    const q = new URLSearchParams({ room: ROOM, team: OTHER });
    if (CLOUD_DB) q.set('db', CLOUD_DB);
    const url = new URL('connect4.html?' + q.toString(), location.href).href;
    navigator.clipboard?.writeText(url).then(() => { $('copyLink').textContent = 'Copied!'; setTimeout(() => { $('copyLink').textContent = 'Invite opponent'; }, 1600); }).catch(() => window.prompt('Share opponent link:', url));
  };
  if (typeof createTeamChat === 'function' && ROOM) {
    teamChat = createTeamChat({
      room: ROOM, game: 'c4', team: TEAM, otherTeam: OTHER, clientId: CLIENT_ID,
      defaultName: TEAM === 'R' ? (roomMeta.host || 'Team Red') : 'Team Yellow',
      teamLabel: TEAM_NAME,
      teamColor: TEAM_COL,
      formatTime: ts => c4Time(ts).replace(/^[A-Za-z]+,\s*/, ''),
      publish: publishC4ChatSlot,
      copyTeammateInvite: copyC4TeammateInvite,
      onRosterChange: () => { updateConnUi(); lobbyHost?.sync(); render(); }
    });
  }
  if ($('pubBtn') && TEAM === 'R') {
    $('pubBtn').hidden = false;
    const updP = () => { $('pubBtn').textContent = roomMeta.pub ? 'Public' : 'Private'; $('pubBtn').className = roomMeta.pub ? 'pub-on' : ''; };
    updP();
    $('pubBtn').onclick = () => { roomMeta.pub = !roomMeta.pub; try { localStorage.setItem(META_KEY, JSON.stringify(roomMeta)); } catch {} updP(); lobbyHost?.sync(); };
  }
  if (!ROOM) { cloudChecked = true; render(true); return; }

  // Restore local cache
  try {
    const rm = localStorage.getItem(SAVE_KEY + '_meta'), rt = localStorage.getItem(SAVE_KEY);
    if (rm) META = JSON.parse(rm);
    if (rt) MY = JSON.parse(rt);
    if (META && MY && MY.gid !== META.gid) MY = null;
  } catch {}

  if (typeof BroadcastChannel === 'function') {
    bc = new BroadcastChannel('c4-v1-' + ROOM);
    bc.onmessage = e => {
      const d = e.data; if (!d || d.from === CLIENT_ID) return;
      if (d.team && d.team !== TEAM) { localPartnerAt = Date.now(); updateConnUi(); }
      if (d.type === 'probe') {
        if (TEAM === 'R' && META) bc.postMessage({ type: 'slot', slot: 'meta', data: META, from: CLIENT_ID, team: TEAM });
        if (MY) {
          bc.postMessage({ type: 'slot', slot: 'pub' + TEAM, data: buildPublicTeamDoc(MY), from: CLIENT_ID, team: TEAM });
          if (d.team === TEAM) bc.postMessage({ type: 'slot', slot: 'priv' + TEAM, data: MY, from: CLIENT_ID, team: TEAM });
        }
        teamChat?.publishMember(true);
        teamChat?.pushAllHistory();
        return;
      }
      if (d.type === 'slot') {
        if (d.slot === 'priv' + OTHER) return;
        dispatchSlot(d.slot, d.data);
      }
    };
    try { bc.postMessage({ type: 'probe', from: CLIENT_ID, team: TEAM }); } catch {}
  }

  if (TEAM === 'R' && typeof hostLobby === 'function') {
    lobbyHost = hostLobby(ROOM, () => ({
      open: !!roomMeta.pub && !partnerOnline && !META?.winner && !META?.paused,
      host: roomMeta.host || 'Team Red',
      note: roomMeta.note || 'Connect 4 Across America ($5,000)',
      mode: 'C4',
      phase: META ? 'racing' : 'waiting',
      createdAt: roomMeta.createdAt
    }));
  }

  cloudCheckTimer = setTimeout(() => { cloudChecked = true; render(true); }, 1800);
  if (CLOUD_DB) {
    const fetchFb = async () => {
      for (const s of ['meta', 'pub' + OTHER, 'priv' + TEAM, 'member', 'chat_msgs/all', 'chat_msgs/team_' + TEAM]) {
        try {
          const r = await fetch(`${CLOUD_DB}/c4v1/${encodeURIComponent(ROOM)}/${s}.json`, { cache: 'no-store' });
          if (r.ok) {
            fbOk = true; const d = await r.json();
            if (!d) continue;
            if (s === 'member') { for (const [tm, grp] of Object.entries(d)) if (grp) for (const [cid, m] of Object.entries(grp)) if (m) dispatchSlot(`member/${tm}/${cid}`, m); }
            else if (s.startsWith('chat_msgs/')) { const ch = s.slice(10); for (const item of Object.values(d)) if (item) dispatchSlot('chat/' + ch, item); }
            else dispatchSlot(s, d);
          }
        } catch {}
      }
      cloudChecked = true; updateConnUi(); render();
    };
    fetchFb();
    fbPoll = setInterval(fetchFb, 6000);
  } else if (typeof window.mqtt?.connect === 'function') {
    const subs = [`${C4_PREFIX}${ROOM}/meta`, `${C4_PREFIX}${ROOM}/pub${OTHER}`, `${C4_PREFIX}${ROOM}/priv${TEAM}`, `${C4_PREFIX}${ROOM}/member/+/+`, `${C4_PREFIX}${ROOM}/chat/all`, `${C4_PREFIX}${ROOM}/chatmsg/all`, `${C4_PREFIX}${ROOM}/chat/team_${TEAM}`, `${C4_PREFIX}${ROOM}/chatmsg/team_${TEAM}`];
    brokers = C4_BROKERS.map((cfg, idx) => {
      const b = { name: cfg.name, client: null, connected: false };
      const c = window.mqtt.connect(cfg.url, { clientId: `c4-${TEAM}-${ROOM}-${CLIENT_ID}-${idx}`, clean: true, connectTimeout: 5000, reconnectPeriod: 3500 });
      b.client = c;
      c.on('connect', () => {
        b.connected = true; updateConnUi();
        c.subscribe(subs, { qos: 0 }, () => {
          setTimeout(() => {
            cloudChecked = true;
            for (const sl of Object.keys(pendingWrites)) try { c.publish(`${C4_PREFIX}${ROOM}/${sl}`, pendingWrites[sl], { retain: true, qos: 0 }); } catch {}
            if (TEAM === 'R' && META) pushMeta(true);
            if (MY) {
              writeSlot('priv' + TEAM, MY, true);
              writeSlot('pub' + TEAM, buildPublicTeamDoc(MY), true);
            }
            teamChat?.publishMember(true);
            teamChat?.pushAllHistory();
            render();
          }, 300);
        });
      });
      c.on('message', (topic, buf) => {
        const sl = topic.slice((C4_PREFIX + ROOM + '/').length);
        try { dispatchSlot(sl, JSON.parse(buf.toString())); } catch {}
      });
      c.on('offline', () => { b.connected = false; updateConnUi(); });
      c.on('close', () => { b.connected = false; updateConnUi(); });
      return b;
    });
  } else {
    cloudChecked = true;
  }
}

function startNewRace() {
  if (TEAM !== 'R') return;
  const now = utcNow();
  const restOn = $('c4RestChk') ? $('c4RestChk').checked : true;
  const tName = ($('c4HostName')?.value || roomMeta.host || 'Team Red').trim().slice(0, 24);
  roomMeta.host = tName;
  META = {
    v: 1, gid: now, rev: 1, updatedAt: now, startedAt: now,
    restPeriod: restOn, paused: 0, pausedReal: 0, pausedTotal: 0,
    speed: 1, timetableOnly: false, speedBaseReal: 0, speedBaseGame: 0,
    winner: null, winDir: '', winStates: [], winLine: null, overAt: 0
  };
  MY = makeTeamDoc('R', now);
  MY.name = tName;
  OPP = null; flightCache = null; seenOppClaims = new Set(); oppHydratedGid = 0;
  mutateMy(null, `Connect 4 Across America started at Chicago O’Hare (ORD)! Both teams have $5,000, 2 vetoes, and the 18-card Capitol deck.`, true);
  pushMeta(true);
  lobbyHost?.sync();
  render(true);
}
function resetRace() {
  if (TEAM !== 'R') return;
  const clr = { cleared: true, ts: utcNow(), by: CLIENT_ID };
  writeSlot('meta', clr, true);
  writeSlot('pubR', clr, true); writeSlot('pubY', clr, true);
  writeSlot('privR', clr, true); writeSlot('privY', clr, true);
  writeSlot('teamR', clr, true); writeSlot('teamY', clr, true);
  writeSlot('chat/all', clr, true); writeSlot('chat/team_R', clr, true); writeSlot('chat/team_Y', clr, true);
  teamChat?.clearAllLocal();
  META = MY = OPP = null; flightCache = null; seenOppClaims = new Set(); oppHydratedGid = 0;
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '_meta'); } catch {}
  render(true);
}

// =========================================================================
// Main Loop (Tick) & Rendering
// =========================================================================
function tick() {
  updateClock();
  if (!META || !MY || META.paused || META.winner) return;
  const now = c4Now();
  let dirty = false;

  // 1. Complete active trip (flight / Uber / rental / walk / Amtrak / meal)
  if (MY.trip && now >= MY.trip.arr) {
    const tr = MY.trip, destLL = tr.path.at(-1).ll;
    MY.pos = destLL;
    MY.locName = tr.label;
    MY.trip = null;
    if (MY.challenge && MY.challenge.stage === 'travel' && miles(destLL, MY.challenge.venue.ll) <= 0.45) {
      MY.challenge.stage = 'ready';
    }
    (MY.log || (MY.log = [])).unshift(logObj(`${TEAM_NAME(TEAM)} arrived at ${tr.label}.`, tr.arr));
    dirty = true;
  }

  // 2. Complete active challenge dwell timer -> CLAIM STATE!
  if (MY.challenge?.stage === 'dwell' && now >= MY.challenge.dwellEnd) {
    const ch = MY.challenge, card = C4_CARD_MAP[ch.cardId], stObj = C4_STATE_MAP[ch.stateCode];
    const claims = computeClaims();
    const alreadyTaken = claims[ch.stateCode] && claims[ch.stateCode].team !== TEAM;
    MY.discard = [...(MY.discard || []), ch.cardId];
    if (card.meal) MY.mealDays = [...new Set([...(MY.mealDays || []), c4DayKey(ch.dwellEnd)])];
    if (card.noDriveHrs) MY.noDriveUntil = ch.dwellEnd + card.noDriveHrs * 3600000;
    if (card.nextMoveDelayHrs) MY.nextMoveDelayUntil = ch.dwellEnd + card.nextMoveDelayHrs * 3600000;
    if (card.mode === 'treasure') {
      (MY.treasures || (MY.treasures = [])).push({ id: 'tr_' + ch.dwellEnd.toString(36), stateCode: ch.stateCode, ll: roundLL(ch.venue.ll), name: ch.venue.name });
    }
    MY.challenge = null;
    let claimedNow = false;
    if (!alreadyTaken) {
      MY.claims[ch.stateCode] = { at: ch.dwellEnd, card: card.name };
      (MY.log || (MY.log = [])).unshift(logObj(`🏁 ${TEAM_NAME(TEAM)} completed “${card.name}” and CLAIMED ${stObj.name} (${stObj.code})!`, ch.dwellEnd));
      (MY.publicLog || (MY.publicLog = [])).unshift(logObj(`🏁 ${TEAM_NAME(TEAM)} claimed ${stObj.name} (${stObj.code})!`, ch.dwellEnd));
      if (MY.publicLog.length > 40) MY.publicLog.length = 40;
      claimedNow = true;
    } else {
      (MY.log || (MY.log = [])).unshift(logObj(`${TEAM_NAME(TEAM)} finished “${card.name}”, but ${stObj.name} was already claimed!`, ch.dwellEnd));
    }
    dirty = true;
    if (claimedNow) {
      mutateMy(null, null, true);
      checkWinAfterClaim();
      return;
    }
  }

  if (dirty) {
    mutateMy(null, null, false);
    checkWinAfterClaim();
  } else {
    updateMapDots();
  }
}

function updateClock() {
  const el = $('clock'); if (!el) return;
  if (!META) { el.textContent = '00:00:00'; el.className = ''; return; }
  const now = c4Now();
  const elapsed = hms((META.overAt || now) - META.startedAt);
  const spdTag = c4Speed() > 1 ? `${c4Speed()}× · ` : '';
  el.textContent = META.paused ? 'PAUSED · ' + elapsed : spdTag + elapsed;
  el.className = META.paused ? 'clock-paused' : '';
  const clkEl = $('c4LocalClk');
  if (clkEl) clkEl.textContent = c4ClockSec(now) + ' CT';
}

function updateMapDots() {
  if (!META || !MY) return;
  teamDots[TEAM].setLatLng(teamPos(MY)).addTo(map);
  teamDots[OTHER].remove();
}

function updateMapVisuals() {
  const claims = computeClaims();
  for (const s of C4_STATES) {
    const p = statePolys[s.code], cl = claims[s.code];
    if (!p) continue;
    if (cl?.team === 'R') p.setStyle({ color: '#c8102e', weight: 2.4, fillColor: '#c8102e', fillOpacity: 0.34 });
    else if (cl?.team === 'Y') p.setStyle({ color: '#b47b00', weight: 2.4, fillColor: '#ffb000', fillOpacity: 0.36 });
    else p.setStyle({ color: '#475569', weight: 1.5, fillColor: '#64748b', fillOpacity: 0.09 });
  }
  dynamicLayer.clearLayers();
  if (!META) { teamDots.R.remove(); teamDots.Y.remove(); return; }
  updateMapDots();

  // Draw ONLY your own team's active trip (opponent location & flights are strictly hidden)
  if (MY?.trip?.path?.length) {
    const col = TEAM_COL(MY.team), isFlt = MY.trip.kind === 'flight';
    L.polyline(MY.trip.path.map(x => x.ll), { color: col, weight: isFlt ? 3 : 4, dashArray: isFlt ? '7 6' : null, opacity: 0.9, interactive: false }).addTo(dynamicLayer);
    if (isFlt && Array.isArray(MY.trip.legs) && MY.trip.legs.length > 1) {
      for (let i = 0; i < MY.trip.legs.length - 1; i++) {
        const lg = MY.trip.legs[i], nxt = MY.trip.legs[i + 1];
        if (lg?.toLL) {
          L.circleMarker(lg.toLL, { radius: 5.5, color: col, weight: 2, fillColor: '#fef08a', fillOpacity: 1 })
            .bindTooltip(`⏱ Connection at <b>${esc(lg.to)}</b> (${durText(Math.max(0, nxt.dep - lg.arr))} layover)`)
            .addTo(dynamicLayer);
        }
      }
    }
  }

  // Draw my active challenge venue pin
  if (MY?.challenge?.venue?.ll) {
    const v = MY.challenge.venue;
    L.circleMarker(v.ll, { radius: 8, color: '#fff', weight: 2, fillColor: '#7b2cbf', fillOpacity: 0.95 })
      .bindTooltip(`🎯 Challenge Venue: ${esc(v.name)}`)
      .on('click', () => offerDriveTo(v.ll, v.name))
      .addTo(dynamicLayer);
  }

  // Draw ONLY your own team's buried $50 treasures (opponent locations are strictly hidden)
  for (const tr of computeTreasures()) {
    L.circleMarker(tr.ll, { radius: 6, color: '#854d0e', weight: 2, fillColor: '#facc15', fillOpacity: 0.95 })
      .bindTooltip(`💰 Your Buried $50 Treasure (${tr.stateCode})`)
      .addTo(dynamicLayer);
  }

  // Draw tracked live flight # (OpenSky ADS-B position + route arc)
  if (trackState && !trackState.loading) {
    const sch = trackState.schedule, ad = trackState.liveAdsb;
    if (sch?.from && sch?.to && C4_AIRPORT_MAP[sch.from] && C4_AIRPORT_MAP[sch.to]) {
      L.polyline([C4_AIRPORT_MAP[sch.from].ll, C4_AIRPORT_MAP[sch.to].ll], { color: '#0284c7', weight: 2.5, dashArray: '6 5', interactive: false }).addTo(dynamicLayer);
    }
    if (ad?.ll) {
      L.circleMarker(ad.ll, { radius: 8, color: '#fff', weight: 2.5, fillColor: '#0284c7', fillOpacity: 1 })
        .bindTooltip(`✈️ <b>${esc(trackState.parsed.iata)} (${esc(ad.callsign)})</b>${ad.altFt ? `<br>${ad.altFt.toLocaleString()} ft · ${ad.kts} kt` : ''}`)
        .addTo(dynamicLayer);
    }
  }

  // Draw winning Connect 4 line!
  if (META.winLine?.length === 2) {
    L.polyline(META.winLine, { color: '#fff', weight: 9, opacity: 0.85, interactive: false }).addTo(dynamicLayer);
    L.polyline(META.winLine, { color: TEAM_COL(META.winner), weight: 5, opacity: 1, interactive: false }).addTo(dynamicLayer);
  }
}

function updateHeaderBtns() {
  const sb = $('speedBtn'), pb = $('pauseBtn');
  if (!META || META.winner) { if (sb) sb.hidden = true; if (pb) pb.hidden = true; return; }
  if (sb) {
    sb.hidden = false; sb.disabled = !!META.paused;
    const spd = c4Speed(), tt = c4TT(), oppS = OPP?.speedIntent?.speed, myS = MY?.speedIntent?.speed;
    if (oppS && oppS !== spd && myS !== oppS) { sb.textContent = `Agree ${oppS}×?`; sb.className = 'speed-btn pause-alert'; }
    else if (myS && myS !== spd) { sb.textContent = `Req ${myS}×…`; sb.className = 'speed-btn pause-wait'; }
    else if (spd > 1) { sb.textContent = `${spd}× TT`; sb.className = 'speed-btn speed-fast'; }
    else if (tt) { sb.textContent = '1× TT'; sb.className = 'speed-btn speed-tt'; }
    else { sb.textContent = '1× Live'; sb.className = 'speed-btn'; }
  }
  if (pb) {
    pb.hidden = false;
    const want = META.paused ? 'resume' : 'pause';
    const oppW = OPP?.pauseIntent?.kind === want, myW = MY?.pauseIntent?.kind === want;
    if (oppW && !myW) { pb.textContent = META.paused ? 'Agree & Resume' : 'Agree & Pause'; pb.className = 'pause-btn pause-alert'; }
    else if (myW) { pb.textContent = 'Cancel ' + want; pb.className = 'pause-btn pause-wait'; }
    else { pb.textContent = META.paused ? 'Resume' : 'Pause'; pb.className = 'pause-btn' + (META.paused ? ' pause-ready' : ''); }
  }
}

let lastHtml = '', lastLog = '';
function render(force) {
  updateClock(); updateHeaderBtns(); updateMapVisuals();
  let h = '';
  if (!META) {
    if (TEAM === 'R') {
      h = `<h2>Connect 4 Across America · <span class="mono">${esc(ROOM)}</span></h2>
        <p class="mut">Race across all <b>22 contiguous US states west of the Mississippi River</b> from <b>Chicago O’Hare (ORD)</b>. Claim 4 states in a straight North–South or East–West line (no diagonals) by visiting each state’s Capitol building and completing a card from your 18-card challenge deck!</p>
        <div class="alert" style="border-color:var(--teal);margin:10px 0">
          <b>Rules &amp; Starting Setup</b>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:12px">
            <li><b>$5,000</b> travel &amp; challenge budget for each team</li>
            <li><b>18-card Capitol challenge deck</b> (same 18 cards for each team) + <b>2 Vetoes</b></li>
            <li><b>100% Real Data Only (Zero Estimates):</b> Live Flights (Bright Data SERP + AviationStack + OpenSky ADS-B + Google Flights), Live Traffic Driving (TomTom Traffic + verified Uber/Rental entry), &amp; Live Western Amtrak (Amtraker GPS + Amtrak.com). Automatic alerts if any API reaches its request limit.</li>
            <li><b>Hidden Opponent (Fog of War):</b> Neither team sees the other team’s location, flights, drives, budget, or active challenges — only claimed states are revealed and notified.</li>
            <li><b>1× Live</b> or <b>Mutual Speed-Up up to 60×</b></li>
          </ul>
        </div>
        <label class="lobby-field">Your Team Name <input id="c4HostName" maxlength="24" value="${esc(roomMeta.host || 'Team Red')}"></label>
        <label class="chk" style="margin:8px 0 12px"><input type="checkbox" id="c4RestChk" checked> Enforce overnight Rest Period (9:30 PM – 4:30 AM CT, with mutual Skip Night)</label>
        <div class="q"><button class="btn-h" data-do="startc4">Start Connect 4 Race ($5,000)</button><button data-do="openopp">Open Team Yellow tab (test both)</button></div>
        <p class="mut" style="margin-top:10px"><a href="index.html">Back to Jet-lag online lobby</a></p>`;
    } else {
      h = `<h2>Join Connect 4 · <span class="mono">${esc(ROOM || '—')}</span></h2>
        <p>${cloudChecked ? 'Waiting for Team Red to start the race in this room…' : 'Checking cloud for room ' + esc(ROOM) + '…'}</p>
        <p class="mut"><a href="index.html">Back to Jet-lag online lobby</a></p>`;
    }
    $('panel').innerHTML = h; lastHtml = h; $('log').innerHTML = ''; return;
  }

  if (!MY || MY.gid !== META.gid) {
    MY = makeTeamDoc(TEAM, META.gid);
  }
  const now = c4Now(), claims = computeClaims();
  const rStates = Object.keys(claims).filter(c => claims[c].team === 'R');
  const yStates = Object.keys(claims).filter(c => claims[c].team === 'Y');
  const myPos = teamPos(MY), myAp = nearestAirportTo(myPos), myTr = nearestAmtrakTo(myPos), myCap = nearestCapitolTo(myPos);
  const myThreats = c4FindWinningMoves(claims, TEAM), oppThreats = c4FindWinningMoves(claims, OTHER);
  const today = c4DayKey(now), ateToday = (MY.mealDays || []).includes(today);
  const resting = isRestTime(now);

  // Header banners (pause, speed, rest, threats, winner)
  h += `<p class="mut">US Central <span id="c4LocalClk" class="mono">${c4ClockSec(now)} CT</span>${c4TT() ? ` <span class="speed-badge">${c4Speed()}× TIMETABLE</span>` : ' · Live'}${resting ? ' · <b style="color:var(--amber)">REST PERIOD</b>' : ''}</p>`;

  const apiAlerts = c4GetActiveApiAlerts();
  if (apiAlerts.length) {
    h += `<div class="c4-limit-banner">
      <b>⚠️ API Request Limit Reached</b>
      ${apiAlerts.map(a => `<div class="c4-limit-row"><span>${esc(a.msg)}</span><button data-do="dismisslimit" data-v="${esc(a.providerId)}" style="padding:1px 6px;font-size:11px">Dismiss</button></div>`).join('')}
      <div class="q" style="margin:5px 0 0"><button data-do="apiconfig" style="padding:2px 8px;font-size:11px">🔑 Manage API Keys</button></div>
    </div>`;
  }

  if (META.winner) {
    h += `<div class="alert" style="border-color:${TEAM_COL(META.winner)}"><b>🏆 ${TEAM_NAME(META.winner)} Wins Connect 4!</b><br>Winning line (${esc(META.winDir)}): <b class="mono">${META.winStates.join(' → ')}</b><div class="q" style="margin:8px 0 0"><button data-do="showwin">Victory Summary</button>${TEAM === 'R' ? '<button class="btn-h" data-do="resetc4">New Race</button>' : ''}</div></div>`;
  }

  // Mutual Pause & Speed banners
  const wantP = META.paused ? 'resume' : 'pause';
  if (META.paused) {
    h += `<div class="pause-card"><b>RACE PAUSED</b> since ${c4Time(META.paused)}.<div class="q" style="margin:6px 0 0">${OPP?.pauseIntent?.kind === 'resume' ? '<button class="btn-fill-s" data-do="pagree">Agree &amp; Resume</button>' : MY.pauseIntent?.kind === 'resume' ? '<button data-do="pcancel">Cancel resume</button>' : '<button class="btn-fill-s" data-do="preq">Request resume</button>'}</div></div>`;
  } else if (OPP?.pauseIntent?.kind === 'pause' && MY.pauseIntent?.kind !== 'pause') {
    h += `<div class="pause-card pause-card-ask"><b>${TEAM_NAME(OTHER)} wants to pause.</b><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="pagree">Agree &amp; Pause</button><button data-do="pdecline">Decline</button></div></div>`;
  }
  const oppS = OPP?.speedIntent?.speed;
  if (!META.paused && !META.winner && oppS && oppS !== c4Speed() && MY.speedIntent?.speed !== oppS) {
    h += `<div class="speed-card speed-card-ask"><b>${TEAM_NAME(OTHER)} proposed ${oppS}× speed</b> (Timetable-Only).<div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="sagree" data-v="${oppS}">Agree &amp; Set ${oppS}×</button><button data-do="sdecline">Decline</button></div></div>`;
  }
  if (resting && !META.paused && !META.winner) {
    h += `<div class="alert" style="border-color:var(--amber)"><b>🌙 Rest Period (9:30 PM – 4:30 AM CT)</b><br><span class="mut">Travel &amp; challenges pause overnight. Both teams can skip straight to 4:30 AM!</span><div class="q" style="margin:6px 0 0"><button class="btn-fill-s" data-do="skipnight">${MY.skipNightIntent ? 'Waiting for opponent to skip…' : 'Agree & Skip to 4:30 AM CT'}</button></div></div>`;
  }

  // Live Team Roster + Quick Chat
  if (teamChat) h += teamChat.renderCompactRosterHtml();

  // Scoreboard & Budget Card (opponent budget, location, and flights are strictly hidden)
  const rMeta = TEAM === 'R' ? `${rStates.length} states · $${MY.budget.toLocaleString()}` : `${rStates.length} states`;
  const yMeta = TEAM === 'Y' ? `${yStates.length} states · $${MY.budget.toLocaleString()}` : `${yStates.length} states`;
  h += `<div class="c4-score">
    <div class="c4-sc-col" style="border-top:3px solid #c8102e"><b>Team Red${TEAM === 'R' ? ' (You)' : ''}</b><div class="mono">${rMeta}</div><div class="mut">${rStates.join(', ') || 'None yet'}</div></div>
    <div class="c4-sc-col" style="border-top:3px solid #d99b00"><b>Team Yellow${TEAM === 'Y' ? ' (You)' : ''}</b><div class="mono">${yMeta}</div><div class="mut">${yStates.join(', ') || 'None yet'}</div></div>
  </div>`;

  if (myThreats.length) h += `<div class="tip" style="border-left-color:var(--teal)"><b>🔥 Winning move available!</b> Claim ${myThreats.map(x => `<b>${x.code}</b>`).join(' or ')} to win Connect 4!</div>`;
  if (oppThreats.length) h += `<div class="tip" style="border-left-color:var(--red)"><b>⚠️ Block alert!</b> ${TEAM_NAME(OTHER)} wins if they claim ${oppThreats.map(x => `<b>${x.code}</b>`).join(' or ')}!</div>`;

  // Status pills for my team
  const statusBits = [
    `<b>$${MY.budget.toLocaleString()}</b> left`,
    `Vetoes: <b>${MY.vetoes}/${C4_VETOES_PER_TEAM}</b>`,
    `Deck: <b>${MY.deck.length}/18</b>`,
    `Daily meal: <b>${ateToday ? '✓ Done' : 'Needed'}</b>`
  ];
  if (MY.rental) statusBits.push(`🚙 Rental (${MY.rental.originCode})`);
  if (MY.nextFlightTax > 0) statusBits.push(`<b style="color:var(--red)">+$${MY.nextFlightTax} next flight</b>`);
  if ((MY.noDriveUntil || 0) > now) statusBits.push(`<b style="color:var(--amber)">🍺 No Driving until ${c4Time(MY.noDriveUntil)}</b>`);
  h += `<p class="mut" style="margin:8px 0">${statusBits.join(' · ')}</p>`;


  // Active Trip Banner (supports nonstop & multi-leg connecting flights with live layover status)
  if (MY.trip) {
    const rem = Math.max(0, MY.trip.arr - now);
    const kindIcon = MY.trip.kind === 'flight' ? '✈️' : MY.trip.kind === 'amtrak' ? '🚆' : MY.trip.kind === 'uber' ? '🚕' : MY.trip.kind === 'rental' ? '🚙' : MY.trip.kind === 'meal' ? '🍽️' : '🚶';
    const isRealFlt = MY.trip.kind === 'flight' && MY.trip.fltNum && MY.trip.fltNum !== 'EST';
    const legs = Array.isArray(MY.trip.legs) && MY.trip.legs.length > 1 ? MY.trip.legs : null;
    let activeLeg = null, layoverInfo = '', legLine = '';
    if (legs) {
      for (let i = 0; i < legs.length; i++) {
        const lg = legs[i];
        if (now < lg.dep) {
          activeLeg = lg;
          layoverInfo = i > 0
            ? `⏱ Layover at <b>${esc(lg.from)}</b> · Leg ${i + 1}/${legs.length} (${esc(lg.fltNum)}) departs ${c4AirportTime(lg.dep, lg.from)} (${durText(lg.dep - now)})`
            : `Boarding Leg 1/${legs.length} (${esc(lg.fltNum)}) · Dep ${c4AirportTime(lg.dep, lg.from)}`;
          break;
        }
        if (now >= lg.dep && now <= lg.arr) {
          activeLeg = lg;
          legLine = `In flight — Leg ${i + 1}/${legs.length}: ${esc(lg.fltNum)} (${lg.from} → ${lg.to}, arr ${c4AirportTime(lg.arr, lg.to)})`;
          break;
        }
      }
      if (!activeLeg) activeLeg = legs.at(-1);
    }
    const trackFlt = activeLeg ? activeLeg.fltNum : MY.trip.fltNum;
    const trackFrom = activeLeg ? activeLeg.from : MY.trip.from;
    const trackTo = activeLeg ? activeLeg.to : MY.trip.to;
    const depTxt = MY.trip.kind === 'flight' ? c4AirportTime(MY.trip.dep, MY.trip.from) : c4Time(MY.trip.dep);
    const arrTxt = MY.trip.kind === 'flight' ? c4AirportTime(MY.trip.arr, MY.trip.to) : c4Time(MY.trip.arr);
    h += `<div class="alert" style="border-color:var(--teal)"><b>${kindIcon} ${MY.trip.routeStr ? esc(MY.trip.routeStr) + ' · ' : (isRealFlt ? esc(MY.trip.fltNum) + ' · ' : '')}In Transit → ${esc(MY.trip.label)}</b><br>
      ${layoverInfo ? `<span class="mono" style="color:var(--amber)">${layoverInfo}</span><br>` : legLine ? `<span class="mono">${legLine}</span><br>` : ''}
      <span class="mono">${!legs && now < MY.trip.dep ? `Boarding · Dep ${depTxt} · ` : ''}Final Arr ${arrTxt} (${durText(rem)} left)</span>
      ${isRealFlt ? `<div class="q" style="margin:6px 0 0;font-size:12px"><a href="${c4FlightAwareUrl(trackFlt, trackFrom, trackTo)}" target="_blank" rel="noopener">FlightAware (${esc(trackFlt)}) ↗</a><a href="${c4FlightRadarUrl(trackFlt, trackFrom)}" target="_blank" rel="noopener">FlightRadar24 ↗</a><button data-do="tracknow" data-v="${esc(trackFlt)}" style="padding:2px 7px;font-size:11px">Live Radar</button></div>` : ''}
    </div>`;
  }

  // Active Capitol Challenge Panel OR Draw at Capitol button
  if (MY.challenge) {
    const ch = MY.challenge, card = C4_CARD_MAP[ch.cardId], stObj = C4_STATE_MAP[ch.stateCode];
    const distM = miles(myPos, ch.venue.ll);
    const atVenue = distM <= 0.45;
    h += `<div class="alert" style="border-color:#7b2cbf">
      <b>🃏 Active Challenge (${stObj.name} · ${stObj.code}): ${esc(card.name)}</b><br>
      <span class="mut">${esc(card.summary)}</span><br>
      <span class="mono">Base: ${card.hrs} hrs · Cost: $${card.cost}${card.meal ? ' · Counts as Meal' : ''}</span><br>
      <span>Venue: <b>${esc(ch.venue.name)}</b> (${distM.toFixed(1)} mi away)</span>`;
    if (ch.stage === 'dwell') {
      const rem = Math.max(0, ch.dwellEnd - now);
      h += `<p class="mono" style="margin:6px 0 0;color:var(--teal)"><b>Completing challenge…</b> finishes ${c4Time(ch.dwellEnd)} (${durText(rem)} left)${ch.note ? '<br>' + esc(ch.note) : ''}</p>`;
    } else {
      h += `<div class="q" style="margin:8px 0 0">
        ${!atVenue ? `<button class="btn-s" data-do="routevenue">Drive / Uber to Venue (${distM.toFixed(1)} mi)</button>` : `<button class="btn-fill-s" data-do="beginchal" ${MY.trip || META.paused || resting ? 'disabled' : ''}>Start Challenge${card.cost ? ' ($' + card.cost + ')' : ''}</button>`}
        <button data-do="vetochal" ${MY.vetoes <= 0 || META.paused ? 'disabled' : ''}>Veto (${MY.vetoes} left)</button>
        <button data-do="abandonchal" ${META.paused ? 'disabled' : ''}>Abandon</button>
      </div>`;
    }
    h += `</div>`;
  } else if (!MY.trip && !META.winner && myCap.d <= C4_CAPITOL_RADIUS_KM && !claims[myCap.st.code]) {
    h += `<div class="alert" style="border-color:var(--teal)">
      <b>★ You are at the ${esc(myCap.st.capitolName)}!</b><br>
      <span class="mut">${esc(myCap.st.name)} is unclaimed. Draw a challenge card from your 18-card deck to claim it!</span>
      <div class="q" style="margin:8px 0 0"><button class="btn-fill-s" data-do="drawcap" data-v="${myCap.st.code}" ${drawingBusy || META.paused || resting ? 'disabled' : ''}>${drawingBusy ? 'Finding local venue…' : `Draw Challenge Card (${myCap.st.code})`}</button></div>
    </div>`;
  }

  // Navigation Tabs: Travel / Flights / Amtrak / States (22) / Deck (18)
  h += `<h2>Command Panel</h2>
    <div class="q">
      <button data-do="uitab" data-v="travel" class="${uiTab === 'travel' ? 'on' : ''}">Nearby &amp; Drive</button>
      <button data-do="uitab" data-v="flights" class="${uiTab === 'flights' ? 'on' : ''}">✈️ Flights</button>
      <button data-do="uitab" data-v="amtrak" class="${uiTab === 'amtrak' ? 'on' : ''}">🚆 Amtrak</button>
      <button data-do="uitab" data-v="states" class="${uiTab === 'states' ? 'on' : ''}">🗺️ 22 States</button>
      <button data-do="uitab" data-v="deck" class="${uiTab === 'deck' ? 'on' : ''}">🃏 Deck (${MY.deck.length})</button>
    </div>`;

  if (uiTab === 'travel') {
    const nearCaps = C4_STATES.map(s => ({ s, d: miles(myPos, s.capitolLL) })).sort((a, b) => a.d - b.d).slice(0, 4);
    h += `<p class="mut" style="margin:0 0 8px">Current spot: <b>${esc(MY.locName)}</b>. Click anywhere on the map for road routing &amp; verified Uber / Rental Car booking (no fabricated fares or traffic times), or pick a quick destination below:</p>
      <div class="pop-list" style="max-height:none">
        <button data-do="driveto" data-ll="${myAp.ap.ll.join(',')}" data-lbl="${esc(myAp.ap.n)} (${myAp.ap.c})"><span>✈️ Nearest Airport: <b>${myAp.ap.c}</b> (${esc(myAp.ap.n)})</span><span class="mono">${myAp.d.toFixed(1)} mi</span></button>
        <button data-do="driveto" data-ll="${myTr.st.ll.join(',')}" data-lbl="${esc(myTr.st.n)} (${myTr.st.c})"><span>🚆 Nearest Amtrak: <b>${myTr.st.c}</b> (${esc(myTr.st.n)})</span><span class="mono">${myTr.d.toFixed(1)} mi</span></button>
        ${nearCaps.map(({ s, d }) => `<button data-do="driveto" data-ll="${s.capitolLL.join(',')}" data-lbl="${esc(s.capitolName)}"><span>★ ${esc(s.name)} Capitol (${esc(s.capital)})${claims[s.code] ? ` · ${TEAM_NAME(claims[s.code].team)}` : ''}</span><span class="mono">${Math.round(d)} mi</span></button>`).join('')}
      </div>
      <div class="q" style="margin-top:10px">
        ${!ateToday && !MY.trip && !META.winner ? '<button data-do="mealstop">🍽️ Take Daily Meal Stop ($25 · 30m)</button>' : ''}
        <button data-do="openflights">✈️ Flight Board (${myAp.ap.c})</button>
      </div>`;
  } else if (uiTab === 'flights') {
    const atOrigin = myAp.ap.c === flightOrigin && myAp.d <= 3.2;
    const fKeyBase = `${flightOrigin}|${flightDestFilter}|${allUsAirportsScope ? 1 : 0}|${c4HasLiveApi() ? 1 : 0}`;
    const cacheMaxAge = flightCache?.res?.flights?.length ? 900000 : 60000;
    const cacheFresh = flightCache && flightCache.base === fKeyBase && (Date.now() - flightCache.fetchedAt < cacheMaxAge);
    if (!cacheFresh) {
      const reqToken = `${fKeyBase}|${Date.now()}`;
      flightCache = { base: fKeyBase, token: reqToken, fetchedAt: Date.now(), res: null };
      c4FetchFlights(flightOrigin, flightDestFilter, now, c4TT(), allUsAirportsScope).then(res => {
        if (flightCache?.token === reqToken) { flightCache.res = res; flightCache.fetchedAt = Date.now(); render(); }
      });
    }
    const westCount = C4_AIRPORTS.filter(a => a.west).length;
    const fromList = filteredAirportsFor(apSearchFrom, flightOrigin);
    const toList = filteredAirportsFor(apSearchTo, flightDestFilter).filter(a => a.c !== flightOrigin);
    const apOpts = fromList.map(a => `<option value="${a.c}"${a.c === flightOrigin ? ' selected' : ''}>${a.c} — ${esc(a.n)} (${a.st})</option>`).join('');
    const dstOpts = `<option value="">All connected ${allUsAirportsScope ? 'US' : 'Western'} airports</option>` + toList.map(a => `<option value="${a.c}"${a.c === flightDestFilter ? ' selected' : ''}>${a.c} — ${esc(a.n)} (${a.st})</option>`).join('');

    // Top action bar: Book Verified Real Flight + Refresh + API Settings + Airport Scope Toggle
    h += `<div class="q" style="margin-bottom:8px">
        <button class="btn-fill-s" data-do="manualflt">+ Book Real Flight</button>
        <button data-do="refreshflt" title="Re-query live flight APIs now">↻ Refresh</button>
        <button data-do="apiconfig" title="Configure TomTom, Bright Data SERP, AviationStack &amp; quota alerts">🔑 API Keys${c4HasLiveApi() ? ' ✓' : ''}</button>
        <button data-do="togglescope" style="font-size:11px;padding:4px 8px">${allUsAirportsScope ? `All US (${C4_AIRPORTS.length})` : `West+CHI (${westCount})`}</button>
      </div>`;

    // Live Flight # Tracker & Verifier (e.g. UA2488)
    h += `<div class="c4-track-box">
        <div class="q" style="margin:0">
          <input id="c4TrackIn" class="mono" value="${esc(trackQuery)}" maxlength="10" placeholder="Track real flight # (e.g. UA2488)" style="flex:1;min-width:140px;padding:4px 7px;font-size:12px">
          <button data-do="trackbtn" class="btn-s" style="padding:4px 9px;font-size:12px">Track</button>
        </div>`;
    if (trackState) {
      if (trackState.loading) {
        h += `<p class="mut" style="margin:6px 0 0">Tracking <b>${esc(trackState.query)}</b> via live schedule &amp; OpenSky ADS-B…</p>`;
      } else if (!trackState.ok) {
        h += `<p class="mut" style="margin:6px 0 0;color:var(--red)">${esc(trackState.error)}</p>`;
      } else {
        const sc = trackState.schedule, ad = trackState.liveAdsb, p = trackState.parsed;
        h += `<div style="margin-top:6px;font-size:12px">
          <b>${esc(p.iata)}</b> <span class="mut">(${esc(p.airline || p.icao)})</span>`;
        if (sc) {
          h += `<br><b>${sc.from} → ${sc.to}</b> · ${Number.isFinite(sc.depMs) ? c4AirportTime(sc.depMs, sc.from) : '—'} → ${Number.isFinite(sc.arrMs) ? c4AirportTime(sc.arrMs, sc.to) : '—'}${sc.status ? ` · <b>${esc(sc.status)}</b>` : ''}${sc.gate ? ` · Gate ${esc(sc.gate)}` : ''} <span class="mut">(${esc(sc.source)})</span>`;
        } else {
          h += `<br><span class="mut">No live schedule API key configured for automatic route lookup — verify exact route &amp; time on FlightAware / FR24 below or add a free AirLabs key.</span>`;
        }
        if (ad) {
          h += `<br><span style="color:var(--teal)">📡 Airborne now (OpenSky ADS-B): ${ad.altFt ? ad.altFt.toLocaleString() + ' ft · ' : ''}${ad.kts} kt · hdg ${ad.hdg}°</span>`;
        }
        h += `<div class="q" style="margin:5px 0 0;font-size:11px">
            <a href="${trackState.faUrl}" target="_blank" rel="noopener">FlightAware (${esc(p.icao)}) ↗</a>
            <a href="${trackState.fr24Url}" target="_blank" rel="noopener">FlightRadar24 ↗</a>
            ${sc && C4_AIRPORT_MAP[sc.from] && C4_AIRPORT_MAP[sc.to] ? `<button data-do="loadtracked" class="btn-s" style="padding:2px 7px;font-size:11px">Book ${esc(sc.fltNum)} (${sc.from}→${sc.to})</button>` : ''}
            <button data-do="cleartrack" style="padding:1px 6px;font-size:11px">Clear</button>
          </div>
        </div>`;
      }
    }
    h += `</div>`;

    // Searchable Origin & Destination Selectors (all 421–699 US commercial airports)
    h += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">
        <div>
          <input id="fltFromSearch" value="${esc(apSearchFrom)}" placeholder="Search origin (e.g. ORD, Boise)" style="width:100%;padding:4px 7px;font-size:12px;margin-bottom:3px">
          <select id="fltFromSel" style="width:100%;font-size:12px">${apOpts}</select>
        </div>
        <div>
          <input id="fltToSearch" value="${esc(apSearchTo)}" placeholder="Search dest (e.g. LAX, BOI)" style="width:100%;padding:4px 7px;font-size:12px;margin-bottom:3px">
          <select id="fltToSel" style="width:100%;font-size:12px">${dstOpts}</select>
        </div>
      </div>
      <div class="q" style="margin-bottom:8px;font-size:12px">
        <a href="${c4GoogleFlightsUrl(flightOrigin, flightDestFilter || (flightOrigin === 'ORD' ? 'LAX' : 'DEN'), now, true)}" target="_blank" rel="noopener">Google Flights (All / Stops) ↗</a>
        <a href="${c4FlightAwareUrl('', flightOrigin, flightDestFilter)}" target="_blank" rel="noopener">FlightAware ↗</a>
        <a href="${c4FlightRadarUrl('', flightOrigin)}" target="_blank" rel="noopener">FlightRadar24 ↗</a>
        ${!atOrigin && C4_AIRPORT_MAP[flightOrigin] ? `<button data-do="driveto" data-ll="${C4_AIRPORT_MAP[flightOrigin].ll.join(',')}" data-lbl="${esc(C4_AIRPORT_MAP[flightOrigin].n)}" style="padding:2px 7px;font-size:11px">Drive/Uber to ${flightOrigin}</button>` : '<span class="mut" style="color:var(--teal)">✓ At airport</span>'}
      </div>`;

    if (!flightCache.res) {
      h += '<p class="mut">Loading flights &amp; fares…</p>';
    } else {
      const { flights, mode, providerLabel, warning } = flightCache.res;
      h += `<div class="tip" style="margin:0 0 8px;border-left-color:${mode === 'live_priced' ? 'var(--teal)' : mode === 'live_sched' ? '#0284c7' : 'var(--amber)'}">
        <b>${esc(providerLabel)}</b>${warning ? `<br><span class="mut">${esc(warning)}</span>` : ''}
      </div>`;
      if (!flights.length) {
        h += '<p class="mut">No live flights returned for this search (zero estimated schedules shown). Check Google Flights above and click <b>+ Book Real Flight</b>.</p>';
      } else {
        const mv = canMoveNow().ok && atOrigin;
        const tax = MY.nextFlightTax || 0;
        h += `<div class="board">${flights.slice(0, 24).map((f, idx) => {
          const hasPrice = Number.isFinite(f.price) && f.price > 0;
          const tot = hasPrice ? (f.price + tax) : 0;
          const depStr = c4AirportTime(f.dep, f.from), arrStr = c4AirportTime(f.arr, f.to);
          const priceStr = hasPrice ? ('$' + tot) : 'Enter real $';
          const gateStr = (f.terminal || f.gate) ? ` · ${f.terminal ? 'T' + f.terminal : ''}${f.gate ? ' Gate ' + f.gate : ''}` : '';
          return `<button data-do="bookflt" data-v="${idx}" ${!mv || (hasPrice && MY.budget < tot) ? 'disabled' : ''}>
            <b>${esc(depStr.replace(/\s+[A-Z]{2,4}$/, ''))}</b>
            <span><em>${esc(f.fltNum)}</em> → <b>${f.to}</b> (${esc(C4_AIRPORT_MAP[f.to]?.st || '')})</span>
            <span style="color:${hasPrice ? '#4ade80' : '#38bdf8'}">${priceStr}</span>
            <small>${esc(f.airline)} · dep ${esc(depStr)} → arr ${esc(arrStr)} (${durText(f.durMins * 60000)}, ${f.distMi} mi)${f.delayMins ? ` · +${f.delayMins}m delay` : ''}${esc(gateStr)} · ${esc(f.source)}</small>
          </button>`;
        }).join('')}</div>`;
      }
    }
  } else if (uiTab === 'amtrak') {
    const atSt = myTr.st.c === amtrakOrigin && myTr.d <= 3.0;
    const trains = c4LiveAmtrakDeparturesAt(amtrakOrigin, liveAmtrakList, now);
    const stOpts = C4_AMTRAK_STATIONS.map(s => `<option value="${s.c}"${s.c === amtrakOrigin ? ' selected' : ''}>${s.c} — ${s.n} (${s.st})</option>`).join('');
    h += `<div class="q" style="margin-bottom:6px">
        <button class="btn-fill-s" data-do="manualamtk">+ Book Verified Amtrak Train</button>
        <button data-do="refreshamtk">↻ Refresh Live Trains</button>
        <a href="${c4AmtrakBookingUrl(amtrakOrigin)}" target="_blank" rel="noopener" style="align-self:center;font-size:12px">Amtrak.com ↗</a>
      </div>
      <div class="q" style="margin-bottom:6px"><select id="amtkFromSel" style="flex:1">${stOpts}</select>
        ${!atSt ? `<button data-do="driveto" data-ll="${C4_AMTRAK_MAP[amtrakOrigin].ll.join(',')}" data-lbl="${esc(C4_AMTRAK_MAP[amtrakOrigin].n)}" style="padding:4px 8px;font-size:12px">Drive/Uber to ${amtrakOrigin}</button>` : '<span class="mut" style="color:var(--teal);align-self:center">✓ At station</span>'}
      </div>
      <p class="mut" style="margin:0 0 8px">Live Western US Amtrak departures via <b>Amtraker</b> (${liveAmtrakList.length} live western trains active · zero estimated timetables or fares).</p>`;
    if (!trains.length) h += '<p class="mut">No currently active live Amtrak trains scheduled to depart this station right now. Check <b>Amtrak.com</b> above and click <b>+ Book Verified Amtrak Train</b> to enter real times &amp; fare.</p>';
    else {
      const mv = canMoveNow().ok && atSt;
      h += trains.slice(0, 10).map((tr, ti) => `<div class="res-card" style="border-left-color:var(--teal)">
        <div class="res-top"><b class="mono">${c4Time(tr.dep)}</b> <span><b>${esc(tr.route)}${tr.num ? ' #' + esc(tr.num) : ''}</b> → ${esc(tr.headsign)}${tr.status ? ` <span class="mut">(${esc(tr.status)})</span>` : ''}</span></div>
        <div class="q" style="margin:6px 0 0">${tr.nextStops.slice(0, 6).map((st, si) => `<button data-do="bookamtk" data-v="${ti}:${si}" style="padding:3px 7px;font-size:11px" ${!mv ? 'disabled' : ''}>${st.code} (${st.st}) · ${durText(st.durMins * 60000)} · enter real $</button>`).join('')}</div>
      </div>`).join('');
    }
    window._lastAmtk = trains;
  } else if (uiTab === 'states') {
    h += `<div class="c4-st-grid">${C4_STATES.map(s => {
      const cl = claims[s.code];
      const bg = cl?.team === 'R' ? 'border-color:#c8102e;color:#c8102e' : cl?.team === 'Y' ? 'border-color:#d99b00;color:#b47b00' : '';
      return `<button data-do="focusst" data-v="${s.code}" style="${bg}"><b>${s.code}</b><small>${esc(s.capital)}</small></button>`;
    }).join('')}</div>`;
  } else if (uiTab === 'deck') {
    const inDeck = new Set(MY.deck || []);
    h += `<p class="mut" style="margin:0 0 8px">Same 18-card challenge deck for each player. Travel within 0.4 mi of any unclaimed State Capitol building to draw!</p>
      <div class="swiss-ref-list" style="max-height:360px">${C4_DECK_DEF.map(c => {
        const rem = inDeck.has(c.id);
        return `<div style="${rem ? '' : 'opacity:0.45;text-decoration:line-through'}"><b>${esc(c.name)}</b> <span class="mono">(${c.hrs}h · $${c.cost})</span><br><span class="mut">${esc(c.summary)}</span></div>`;
      }).join('')}</div>`;
  }

  h += `<p class="mut" style="margin-top:14px">Map &amp; Car Routing: OpenStreetMap / OSRM · Amtrak GPS: amtrak.io · Radar: OpenSky · <a href="index.html">Lobby</a></p>`;

  const logs = [...(MY.log || []), ...(OPP?.publicLog || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 100);
  const logH = logs.map(l => `<li>${esc(l.t)}</li>`).join('');
  if (force || h !== lastHtml) { $('panel').innerHTML = h; lastHtml = h; }
  if (force || logH !== lastLog) { $('log').innerHTML = logH; lastLog = logH; }
}

// =========================================================================
// UI Event Handlers & Map Click (OSRM Car Routing anywhere West of Mississippi)
// =========================================================================
map.on('click', e => {
  if (!META || !MY || META.winner || META.paused) return;
  const pt = [+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)];
  const st = c4StateAt(pt);
  const nearChicago = miles(pt, C4_AIRPORT_MAP.ORD.ll) <= 35;
  if (!st && !nearChicago) {
    L.popup().setLatLng(pt).setContent('<b>Outside Play Area</b><br><span class="mut">Connect 4 Across America is played strictly in the 22 states west of the Mississippi River (+ Chicago ORD/CHI start).</span>').openOn(map);
    return;
  }
  offerDriveTo(pt, st ? `${st.name} (${pt[0].toFixed(3)}, ${pt[1].toFixed(3)})` : 'Chicago area');
});

$('panel').onclick = e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const { do: act, v } = b.dataset;
  if (act === 'openchat') { teamChat?.toggle(true); return; }
  if (act === 'invmate') { copyC4TeammateInvite(b); return; }
  if (act === 'startc4') return startNewRace();
  if (act === 'openopp') { window.open(`connect4.html?room=${encodeURIComponent(ROOM)}&team=Y`, '_blank'); return; }
  if (act === 'resetc4') return window.confirm('Start a brand-new Connect 4 race?') && resetRace();
  if (act === 'showwin') return showVictoryDialog();
  if (act === 'uitab') { uiTab = v; return render(true); }
  if (act === 'openflights') { flightOrigin = nearestAirportTo(teamPos(MY)).ap.c; uiTab = 'flights'; flightCache = null; return render(true); }
  if (act === 'driveto') { const [lat, lon] = b.dataset.ll.split(',').map(Number); return offerDriveTo([lat, lon], b.dataset.lbl); }
  if (act === 'bookflt') { const flt = flightCache?.res?.flights?.[+v]; if (flt) bookFlight(flt); return; }
  if (act === 'manualflt') return openManualFlightDialog();
  if (act === 'refreshflt') { flightCache = null; return render(true); }
  if (act === 'manualamtk') return openManualAmtrakDialog();
  if (act === 'refreshamtk') { refreshLiveAmtrak().then(() => render(true)); return; }
  if (act === 'dismisslimit') { c4ClearApiAlert(v); return render(true); }
  if (act === 'apiconfig') return openApiSettingsDialog();
  if (act === 'togglescope') { allUsAirportsScope = !allUsAirportsScope; flightCache = null; renderAirportsLayer(); return render(true); }
  if (act === 'trackbtn') return runFlightTracker($('c4TrackIn')?.value);
  if (act === 'tracknow') { uiTab = 'flights'; return runFlightTracker(v); }
  if (act === 'cleartrack') { trackState = null; trackQuery = ''; return render(true); }
  if (act === 'loadtracked' && trackState?.schedule) {
    const sc = trackState.schedule;
    return openManualFlightDialog({ fltNum: sc.fltNum, airline: sc.airline, from: sc.from, to: sc.to, depMs: sc.depMs, arrMs: sc.arrMs });
  }
  if (act === 'bookamtk') { const [ti, si] = v.split(':').map(Number); const tr = window._lastAmtk?.[ti]; if (tr?.nextStops?.[si]) bookAmtrak(tr, tr.nextStops[si]); return; }
  if (act === 'drawcap') return drawCapitolChallenge(v);
  if (act === 'routevenue' && MY?.challenge?.venue) return offerDriveTo(MY.challenge.venue.ll, MY.challenge.venue.name);
  if (act === 'beginchal') return beginActiveChallenge();
  if (act === 'vetochal') return vetoActiveChallenge();
  if (act === 'abandonchal') return abandonChallenge();
  if (act === 'mealstop') return takeDailyMealStop();
  if (act === 'dig') { const tr = computeTreasures().find(x => x.id === v); if (tr) digOpponentTreasure(tr); return; }
  if (act === 'focusst') { const s = C4_STATE_MAP[v]; if (s) { map.setView(s.capitolLL, 6.5); openStatePopup(s); } return; }
  if (act === 'preq' || act === 'pagree') return sendPauseIntent('req');
  if (act === 'pcancel') return sendPauseIntent('cancel');
  if (act === 'pdecline') return sendPauseIntent('decline');
  if (act === 'sagree') return sendSpeedIntent('req', +v);
  if (act === 'sdecline') return sendSpeedIntent('decline');
  if (act === 'skipnight') return skipNightMutual();
};
$('panel').onchange = e => {
  if (e.target.id === 'fltFromSel') { flightOrigin = e.target.value; flightDestFilter = ''; flightCache = null; render(true); }
  if (e.target.id === 'fltToSel') { flightDestFilter = e.target.value; flightCache = null; render(true); }
  if (e.target.id === 'amtkFromSel') { amtrakOrigin = e.target.value; render(true); }
};
$('panel').oninput = e => {
  if (e.target.id === 'fltFromSearch') {
    apSearchFrom = e.target.value;
    const sel = $('fltFromSel');
    if (sel) {
      const list = filteredAirportsFor(apSearchFrom, flightOrigin);
      sel.innerHTML = list.map(a => `<option value="${a.c}"${a.c === flightOrigin ? ' selected' : ''}>${a.c} — ${esc(a.n)} (${a.st})</option>`).join('');
      if (apSearchFrom.trim().length === 3 && C4_AIRPORT_MAP[apSearchFrom.trim().toUpperCase()]) {
        flightOrigin = apSearchFrom.trim().toUpperCase(); sel.value = flightOrigin; flightCache = null; render(true);
      }
    }
  } else if (e.target.id === 'fltToSearch') {
    apSearchTo = e.target.value;
    const sel = $('fltToSel');
    if (sel) {
      const list = filteredAirportsFor(apSearchTo, flightDestFilter).filter(a => a.c !== flightOrigin);
      sel.innerHTML = `<option value="">All connected ${allUsAirportsScope ? 'US' : 'Western'} airports</option>` + list.map(a => `<option value="${a.c}"${a.c === flightDestFilter ? ' selected' : ''}>${a.c} — ${esc(a.n)} (${a.st})</option>`).join('');
      if (apSearchTo.trim().length === 3 && C4_AIRPORT_MAP[apSearchTo.trim().toUpperCase()] && apSearchTo.trim().toUpperCase() !== flightOrigin) {
        flightDestFilter = apSearchTo.trim().toUpperCase(); sel.value = flightDestFilter; flightCache = null; render(true);
      }
    }
  } else if (e.target.id === 'c4TrackIn') {
    trackQuery = e.target.value;
  }
};
$('panel').onkeydown = e => {
  if (e.key === 'Enter' && e.target.id === 'c4TrackIn') runFlightTracker(e.target.value);
};
$('speedBtn').onclick = openSpeedDialog;
$('pauseBtn').onclick = () => {
  if (!META || META.winner) return;
  const want = META.paused ? 'resume' : 'pause';
  sendPauseIntent(MY?.pauseIntent?.kind === want ? 'cancel' : 'req');
};
$('col').onclick = () => { document.body.classList.toggle('closed'); setTimeout(() => map.invalidateSize(), 50); };

initCloud();
render(true);
let _c4LastTick = 0;
setInterval(() => {
  const fast = c4Speed() > 1 && !META?.paused && !META?.winner, t = Date.now();
  if (!fast && t - _c4LastTick < 950) return;
  _c4LastTick = t; tick();
}, 250);
