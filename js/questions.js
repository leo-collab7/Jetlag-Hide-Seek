// The question rulebook. Answers come from built-in GB geometry (borders/coastline/countries),
// OpenStreetMap (Overpass) and Open-Meteo.
// category: [format, answer time in minutes, cards the hider draws, cards kept]
const CATS={Matching:['Is your nearest … the same as mine? Yes or no.',5,3,1],
 Measuring:['Compared to me, are you closer to or further from …?',5,3,1],
 Radar:['Are you within … of me? Yes or no.',5,2,1],
 Thermometer:['After travelling …, am I hotter or colder?',5,2,1],
 Photo:['Send me a photo of …',20,1,1],
 Tentacle:['Within range of me, which … are you nearest to?',5,4,2]};

// Built-in instant GB geometry (zero network, identical for answering & map shading)
const BUILTIN_LINES={
  'International border':[
    // UK (Northern Ireland) – Republic of Ireland
    [[54.095,-6.22],[54.132,-6.332],[54.072,-6.445],[54.06,-6.6],[54.115,-6.67],[54.178,-6.72],[54.252,-6.795],[54.345,-6.855],[54.395,-6.985],[54.345,-7.12],[54.22,-7.19],[54.175,-7.235],[54.132,-7.335],[54.128,-7.475],[54.185,-7.685],[54.29,-7.88],[54.415,-8.015],[54.48,-8.095],[54.545,-7.84],[54.645,-7.75],[54.715,-7.66],[54.835,-7.48],[54.995,-7.375],[55.07,-7.255]],
    // France – Belgium (North Sea -> Luxembourg)
    [[51.089,2.545],[50.96,2.575],[50.815,2.63],[50.74,2.75],[50.695,2.88],[50.79,3.13],[50.7,3.235],[50.605,3.275],[50.475,3.475],[50.415,3.675],[50.305,4.1],[50.005,4.175],[50,4.55],[50.14,4.825],[49.94,4.915],[49.76,5.06],[49.55,5.82]],
    // Belgium – Netherlands
    [[51.37,3.365],[51.24,3.55],[51.215,3.815],[51.255,4.12],[51.37,4.28],[51.455,4.785],[51.46,5.05],[51.28,5.475],[51.1,5.8],[50.81,5.69],[50.755,6.02]],
    // Norway – Sweden (southern stretch for far northern Scotland/Shetland)
    [[58.98,11.46],[59.4,11.78],[60.05,12.4],[61.1,12.8],[62.4,12.1]]
  ],
  '1st administrative border':[
    // England – Scotland (Solway Firth -> Marshall Meadows north of Berwick)
    [[54.97,-3.12],[54.992,-3.058],[55.025,-3.005],[55.068,-2.935],[55.085,-2.885],[55.145,-2.815],[55.185,-2.735],[55.238,-2.63],[55.31,-2.54],[55.35,-2.482],[55.415,-2.35],[55.478,-2.205],[55.555,-2.215],[55.62,-2.305],[55.652,-2.248],[55.71,-2.18],[55.745,-2.115],[55.788,-2.085],[55.812,-2.035]],
    // England – Wales (Dee Estuary -> Severn Estuary)
    [[53.235,-3.06],[53.205,-3.005],[53.182,-2.942],[53.145,-2.938],[53.112,-2.928],[53.076,-2.875],[53.03,-2.872],[52.99,-2.915],[52.95,-2.995],[52.932,-3.055],[52.88,-3.085],[52.825,-3.095],[52.782,-3.088],[52.71,-3.04],[52.66,-3.035],[52.59,-3.085],[52.545,-3.135],[52.495,-3.18],[52.455,-3.195],[52.385,-3.105],[52.348,-3.045],[52.305,-3.015],[52.275,-3.005],[52.23,-3.035],[52.195,-3.065],[52.145,-3.115],[52.075,-3.128],[52.005,-3.095],[51.965,-3.05],[51.92,-2.955],[51.908,-2.86],[51.855,-2.765],[51.815,-2.705],[51.76,-2.66],[51.695,-2.67],[51.645,-2.665],[51.608,-2.652]]
  ],
  'Coastline':[
    // Great Britain mainland + major tidal estuaries (clockwise from Land's End)
    [[50.066,-5.716],[50.165,-5.68],[50.215,-5.48],[50.235,-5.36],[50.34,-5.16],[50.418,-5.085],[50.545,-4.93],[50.665,-4.76],[50.83,-4.555],[51.015,-4.535],[51.045,-4.225],[51.08,-4.06],[51.145,-4.225],[51.208,-4.12],[51.235,-3.835],[51.21,-3.47],[51.185,-3.14],[51.23,-3.005],[51.345,-2.985],[51.495,-2.725],[51.608,-2.652],[51.72,-2.48],[51.83,-2.35],[51.72,-2.52],[51.585,-2.75],[51.545,-2.99],[51.46,-3.165],[51.39,-3.275],[51.395,-3.55],[51.48,-3.7],[51.595,-3.805],[51.615,-3.945],[51.56,-4],[51.56,-4.29],[51.645,-4.28],[51.665,-4.14],[51.71,-4.34],[51.75,-4.42],[51.715,-4.695],[51.655,-4.715],[51.615,-4.935],[51.695,-5.165],[51.705,-4.94],[51.725,-5.16],[51.88,-5.31],[52.015,-4.985],[52.09,-4.685],[52.235,-4.355],[52.415,-4.088],[52.545,-4.06],[52.725,-4.06],[52.86,-4.12],[52.925,-4.15],[52.885,-4.415],[52.795,-4.77],[52.94,-4.55],[53.14,-4.275],[53.23,-4.135],[53.275,-3.91],[53.33,-3.835],[53.298,-3.72],[53.328,-3.485],[53.345,-3.385],[53.218,-3.035],[53.295,-3.12],[53.385,-3.195],[53.44,-3.045],[53.355,-2.975],[53.335,-2.74],[53.36,-2.92],[53.41,-2.995],[53.555,-3.08],[53.655,-3.015],[53.745,-2.995],[53.825,-3.055],[53.93,-3.015],[53.99,-2.88],[54.075,-2.875],[54.175,-2.83],[54.195,-2.915],[54.17,-3.055],[54.055,-3.22],[54.13,-3.245],[54.215,-3.285],[54.355,-3.42],[54.515,-3.615],[54.645,-3.57],[54.72,-3.495],[54.875,-3.395],[54.965,-3.175],[54.995,-3.265],[54.99,-3.565],[54.825,-3.595],[54.785,-4.055],[54.855,-4.35],[54.685,-4.365],[54.795,-4.575],[54.635,-4.875],[54.905,-5.025],[55.005,-5.165],[55.245,-4.855],[55.465,-4.635],[55.64,-4.825],[55.795,-4.875],[55.96,-4.825],[55.945,-4.57],[55.955,-4.725],[56.015,-4.745],[56.085,-4.835],[55.925,-4.995],[56.22,-5.085],[55.995,-5.405],[55.3,-5.61],[55.43,-5.765],[55.825,-5.585],[56.09,-5.595],[56.415,-5.48],[56.555,-5.39],[56.695,-5.28],[56.82,-5.115],[56.715,-5.96],[56.875,-5.845],[57.01,-5.835],[57.28,-5.72],[57.425,-5.44],[57.585,-5.825],[57.885,-5.455],[58.14,-5.265],[58.555,-5.06],[58.62,-4.99],[58.535,-4.26],[58.6,-3.53],[58.645,-3.025],[58.44,-3.085],[58.115,-3.655],[57.97,-3.98],[57.845,-3.965],[57.69,-4.17],[57.585,-4.415],[57.49,-4.225],[57.585,-3.865],[57.695,-3.465],[57.685,-2.725],[57.695,-2.005],[57.505,-1.775],[57.145,-2.085],[56.965,-2.21],[56.71,-2.46],[56.555,-2.575],[56.46,-2.825],[56.455,-2.975],[56.43,-3.175],[56.375,-2.88],[56.27,-2.59],[56.185,-2.99],[56.11,-3.16],[56.04,-3.395],[56.015,-3.715],[55.985,-3.385],[55.98,-3.165],[55.955,-2.975],[56.06,-2.725],[55.998,-2.505],[55.905,-2.135],[55.775,-1.995],[55.61,-1.705],[55.395,-1.595],[55.17,-1.515],[55.015,-1.425],[54.908,-1.365],[54.685,-1.195],[54.615,-1.065],[54.585,-0.965],[54.49,-0.61],[54.28,-0.395],[54.115,-0.08],[54.08,-0.19],[53.85,-0.075],[53.575,0.115],[53.74,-0.335],[53.715,-0.575],[53.7,-0.865],[53.695,-0.45],[53.575,-0.045],[53.36,0.22],[53.14,0.345],[52.93,0.03],[52.76,0.385],[52.955,0.525],[52.965,1.015],[52.935,1.295],[52.74,1.675],[52.61,1.735],[52.475,1.758],[52.23,1.625],[52.085,1.525],[51.95,1.355],[51.945,1.285],[51.845,1.275],[51.79,1.155],[51.72,0.945],[51.63,0.925],[51.53,0.795],[51.535,0.635],[51.455,0.365],[51.505,0.005],[51.49,0.165],[51.445,0.375],[51.445,0.755],[51.365,1.065],[51.39,1.385],[51.34,1.445],[51.225,1.405],[51.125,1.315],[51.08,1.175],[50.915,0.975],[50.925,0.765],[50.855,0.575],[50.835,0.445],[50.765,0.285],[50.735,0.245],[50.785,0.055],[50.82,-0.14],[50.81,-0.375],[50.785,-0.675],[50.725,-0.785],[50.84,-0.875],[50.795,-1.105],[50.855,-1.19],[50.895,-1.405],[50.755,-1.525],[50.72,-1.865],[50.715,-1.985],[50.61,-1.95],[50.615,-2.455],[50.515,-2.445],[50.695,-2.755],[50.68,-3.235],[50.615,-3.415],[50.545,-3.495],[50.435,-3.555],[50.335,-3.575],[50.22,-3.645],[50.37,-4.145],[50.355,-4.455],[50.335,-4.785],[50.15,-5.055],[49.96,-5.205],[50.12,-5.53],[50.066,-5.716]],
    // Isle of Wight, Anglesey, Arran, Skye, Mull, Islay, Outer Hebrides, Orkney, Shetland
    [[50.765,-1.3],[50.735,-1.155],[50.68,-1.08],[50.58,-1.295],[50.665,-1.585],[50.765,-1.3]],
    [[53.42,-4.33],[53.31,-4.055],[53.14,-4.325],[53.31,-4.655],[53.42,-4.33]],
    [[55.72,-5.22],[55.575,-5.11],[55.435,-5.21],[55.585,-5.36],[55.72,-5.22]],
    [[57.7,-6.33],[57.42,-6.1],[57.05,-5.96],[57.22,-6.42],[57.46,-6.78],[57.7,-6.33]],
    [[56.64,-6.16],[56.45,-5.68],[56.29,-6.18],[56.48,-6.38],[56.64,-6.16]],
    [[55.9,-6.16],[55.64,-6.04],[55.58,-6.36],[55.81,-6.5],[55.9,-6.16]],
    [[58.51,-6.26],[58.18,-6.15],[57.75,-6.85],[57.15,-7.3],[56.8,-7.64],[57.85,-7.1],[58.25,-6.95],[58.51,-6.26]],
    [[59.15,-3.05],[58.95,-2.72],[58.88,-3.25],[59.12,-3.35],[59.15,-3.05]],
    [[60.62,-1.35],[60.15,-1.12],[59.85,-1.28],[60.25,-1.55],[60.62,-1.35]],
    // Northern Ireland & Ireland coastline (for NI Measuring: Coastline accuracy)
    [[55.12,-7.30],[55.20,-6.65],[55.24,-6.15],[55.02,-5.96],[54.85,-5.80],[54.68,-5.70],[54.60,-5.92],[54.66,-5.67],[54.52,-5.50],[54.35,-5.54],[54.21,-5.89],[54.09,-6.16],[53.72,-6.24],[53.35,-6.15],[52.25,-6.33],[51.85,-8.30],[52.65,-9.50],[53.27,-9.05],[54.28,-8.60],[55.05,-8.35],[55.35,-7.35],[55.12,-7.30]]
  ]
};
// Shared internal borders between England's 9 Regions (ITL1 / admin_level=5)
const REG_BORDERS={
  NE_NW:[[55.185,-2.735],[55.025,-2.575],[54.885,-2.485],[54.785,-2.35],[54.64,-2.32],[54.52,-2.235],[54.475,-2.17]],
  NE_YH:[[54.475,-2.17],[54.52,-1.965],[54.535,-1.765],[54.48,-1.565],[54.505,-1.385],[54.515,-1.205],[54.555,-0.985],[54.56,-0.805]],
  NW_YH:[[54.475,-2.17],[54.37,-2.28],[54.27,-2.475],[54.17,-2.525],[54.02,-2.525],[53.95,-2.305],[53.88,-2.185],[53.775,-2.125],[53.68,-2.14],[53.575,-2.015],[53.495,-1.835]],
  YH_EM:[[53.495,-1.835],[53.4,-1.685],[53.325,-1.555],[53.315,-1.335],[53.375,-1.175],[53.455,-0.96],[53.505,-0.785],[53.485,-0.54],[53.505,-0.32],[53.48,-0.02],[53.505,0.12]],
  NW_EM:[[53.495,-1.835],[53.465,-1.985],[53.42,-2.015],[53.36,-2.025],[53.315,-2.01],[53.26,-2.005],[53.218,-1.995]],
  NW_WM:[[53.218,-1.995],[53.155,-2.12],[53.105,-2.23],[53.055,-2.35],[52.985,-2.495],[52.99,-2.655],[53.005,-2.765],[53.03,-2.872]],
  EM_WM:[[53.218,-1.995],[53.115,-1.835],[52.975,-1.765],[52.87,-1.675],[52.8,-1.595],[52.715,-1.645],[52.625,-1.595],[52.555,-1.475],[52.475,-1.365],[52.385,-1.205],[52.275,-1.225],[52.195,-1.275],[52.14,-1.365]],
  EM_EO:[[52.95,0.32],[52.79,0.175],[52.665,-0.015],[52.655,-0.255],[52.6,-0.46],[52.49,-0.415],[52.345,-0.435],[52.255,-0.545],[52.185,-0.62]],
  EM_SE:[[52.185,-0.62],[52.125,-0.785],[52.085,-0.925],[52.035,-1.095],[52.015,-1.245],[52.09,-1.32],[52.14,-1.365]],
  WM_SE:[[52.14,-1.365],[52.075,-1.445],[52.005,-1.545],[51.985,-1.645]],
  WM_SW:[[51.985,-1.645],[52.065,-1.775],[52.045,-1.955],[52.015,-2.135],[52.015,-2.315],[51.985,-2.455],[51.915,-2.595],[51.855,-2.765]],
  SW_SE:[[51.985,-1.645],[51.845,-1.665],[51.705,-1.685],[51.595,-1.645],[51.495,-1.565],[51.375,-1.54],[51.255,-1.615],[51.135,-1.645],[50.985,-1.675],[50.855,-1.765],[50.735,-1.715],[50.65,-1.715]],
  EO_SE_W:[[52.185,-0.62],[52.065,-0.64],[51.965,-0.7],[51.87,-0.71],[51.795,-0.695],[51.735,-0.595],[51.675,-0.515],[51.615,-0.495]],
  EO_SE_E:[[51.482,0.22],[51.455,0.38],[51.495,0.58],[51.5,0.86],[51.52,1.25]],
  LON_EO:[[51.615,-0.495],[51.64,-0.415],[51.645,-0.32],[51.665,-0.22],[51.69,-0.125],[51.685,-0.015],[51.63,0.055],[51.625,0.18],[51.595,0.295],[51.54,0.32],[51.482,0.22]],
  LON_SE:[[51.482,0.22],[51.43,0.195],[51.375,0.135],[51.31,0.065],[51.29,-0.065],[51.315,-0.155],[51.35,-0.23],[51.345,-0.32],[51.39,-0.345],[51.435,-0.465],[51.48,-0.505],[51.545,-0.495],[51.615,-0.495]]
};
BUILTIN_LINES['2nd administrative border']=[
  ...Object.values(REG_BORDERS),
  ...BUILTIN_LINES['1st administrative border']
];
// Precompute per-polyline bounding boxes so distToLines() skips distant polylines fast during tile shading
const BUILTIN_BBOX=new WeakMap();
function lineBBox(line){
  let b=BUILTIN_BBOX.get(line);
  if(b)return b;
  let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;
  for(const[lat,lon]of line){
    if(lat<minLat)minLat=lat;if(lat>maxLat)maxLat=lat;
    if(lon<minLon)minLon=lon;if(lon>maxLon)maxLon=lon;
  }
  b=[minLat,maxLat,minLon,maxLon];
  BUILTIN_BBOX.set(line,b);
  return b;
}
function distToLines(ll,lines){
  const k=Math.cos(ll[0]*Math.PI/180), kx=111.32*k;
  let best=Infinity;
  for(const line of lines){
    const[minLat,maxLat,minLon,maxLon]=lineBBox(line);
    const dy0=ll[0]<minLat?(minLat-ll[0])*111.32:ll[0]>maxLat?(ll[0]-maxLat)*111.32:0;
    const dx0=ll[1]<minLon?(minLon-ll[1])*kx:ll[1]>maxLon?(ll[1]-maxLon)*kx:0;
    if(dy0*dy0+dx0*dx0>=best*best)continue;
    for(let i=0;i<line.length-1;i++){
      const a=line[i], b=line[i+1];
      const ax=(a[1]-ll[1])*kx, ay=(a[0]-ll[0])*111.32;
      const bx=(b[1]-ll[1])*kx, by=(b[0]-ll[0])*111.32;
      const dx=bx-ax, dy=by-ay;
      const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(ax+t*dx,ay+t*dy);
      if(d<best)best=d;
    }
  }
  return best;
}
function pointInPoly(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const[x1,y1]=ring[i],[x2,y2]=ring[j];
    if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit;
  }
  return hit;
}
const _stitchReg=(...segs)=>{
  const out=[];
  for(const s of segs){
    for(const[lat,lon]of s){
      if(out.length&&Math.abs(out.at(-1)[0]-lon)<1e-6&&Math.abs(out.at(-1)[1]-lat)<1e-6)continue;
      out.push([lon,lat]);
    }
  }
  return out;
};
const _es=BUILTIN_LINES['1st administrative border'][0], _ew=BUILTIN_LINES['1st administrative border'][1];
const SCOT_POLY=[..._es.map(([lat,lon])=>[lon,lat]),[2.5,55.812],[2.5,61.5],[-9,61.5],[-9,56.5],[-7.3,55.75],[-6.65,55.45],[-6.25,55.34],[-5.95,55.22],[-5.55,55.02],[-5.32,54.78],[-5.15,54.58],[-4.85,54.55],[-3.12,54.97]];
const NI_POLY=[[-6.22,54.095],[-6.332,54.132],[-6.445,54.072],[-6.60,54.060],[-6.67,54.115],[-6.72,54.178],[-6.795,54.252],[-6.855,54.345],[-6.985,54.395],[-7.12,54.345],[-7.19,54.220],[-7.235,54.175],[-7.335,54.132],[-7.475,54.128],[-7.685,54.185],[-7.88,54.290],[-8.015,54.415],[-8.095,54.480],[-8.22,54.480],[-8.22,54.56],[-7.84,54.645],[-7.75,54.715],[-7.66,54.835],[-7.48,54.995],[-7.30,55.060],[-7.20,55.120],[-6.95,55.220],[-6.55,55.260],[-6.15,55.310],[-6.00,55.200],[-5.75,54.920],[-5.50,54.670],[-5.38,54.500],[-5.45,54.300],[-5.80,54.050],[-6.10,54.020],[-6.22,54.095]];
const WALES_POLY=[..._ew.map(([lat,lon])=>[lon,lat]),[-2.75,51.53],[-3.1,51.32],[-5.6,51.32],[-5.6,53.55],[-3.35,53.55],[-3.06,53.235]];
const GB_MAINLAND_POLY=BUILTIN_LINES['Coastline'][0].map(([lat,lon])=>[lon,lat]);
const ENG_POLY=[..._es.map(([lat,lon])=>[lon,lat]),[2.5,55.812],[2.5,51.45],[1.62,51.10],[1.30,50.85],[0.20,50.45],[-1.50,50.25],[-3.50,50.00],[-5.50,49.70],[-6.80,49.70],[-6.80,50.25],[-5.60,51.32],[-3.10,51.32],[-2.75,51.53],...[..._ew].reverse().map(([lat,lon])=>[lon,lat]),[-3.35,53.55],[-4.05,54.25],[-4.05,54.75],[-3.12,54.97]];
// Strictly the real UK only (England, Scotland, Wales, Northern Ireland) — Crown Dependencies (Isle of Man, Jersey, Guernsey) and all other territories return 'Outside UK'.
const gbCountry=ll=>pointInPoly(ll,NI_POLY)?'Northern Ireland':pointInPoly(ll,SCOT_POLY)?'Scotland':pointInPoly(ll,WALES_POLY)?'Wales':pointInPoly(ll,ENG_POLY)?'England':'Outside UK';
const isUKCountry=c=>c==='England'||c==='Scotland'||c==='Wales'||c==='Northern Ireland';
const inUK=ll=>!!ll&&isUKCountry(gbCountry(ll));
const GB_REGIONS=[
  ['London',_stitchReg(REG_BORDERS.LON_EO,REG_BORDERS.LON_SE)],
  ['North East England',_stitchReg(_es.slice(6),[[55.812,0.5],[54.56,0.5]],[...REG_BORDERS.NE_YH].reverse(),[...REG_BORDERS.NE_NW].reverse())],
  ['North West England',_stitchReg(_es.slice(0,7),REG_BORDERS.NE_NW,REG_BORDERS.NW_YH,REG_BORDERS.NW_EM,REG_BORDERS.NW_WM,[..._ew.slice(0,8)].reverse(),[[53.35,-3.35],[54.8,-4.5],[54.97,-3.12]])],
  ['Yorkshire and the Humber',_stitchReg(REG_BORDERS.NE_YH,[[54.56,0.8],[53.505,0.8]],[...REG_BORDERS.YH_EM].reverse(),[...REG_BORDERS.NW_YH].reverse())],
  ['East Midlands',_stitchReg(REG_BORDERS.YH_EM,[[53.505,0.8],[52.95,0.8]],REG_BORDERS.EM_EO,REG_BORDERS.EM_SE,[...REG_BORDERS.EM_WM].reverse(),[...REG_BORDERS.NW_EM].reverse())],
  ['West Midlands',_stitchReg(REG_BORDERS.NW_WM,_ew.slice(7,32),[...REG_BORDERS.WM_SW].reverse(),[...REG_BORDERS.WM_SE].reverse(),[...REG_BORDERS.EM_WM].reverse())],
  ['East of England',_stitchReg([...REG_BORDERS.EM_EO].reverse(),[[52.95,2.2],[51.52,2.2]],[...REG_BORDERS.EO_SE_E].reverse(),[...REG_BORDERS.LON_EO].reverse(),[...REG_BORDERS.EO_SE_W].reverse())],
  ['South West England',_stitchReg(REG_BORDERS.WM_SW,_ew.slice(31),[[51.4,-3.2],[51.2,-4.8],[49.8,-6.5],[49.8,-1.715]],[...REG_BORDERS.SW_SE].reverse())],
  ['South East England',_stitchReg(REG_BORDERS.WM_SE,[...REG_BORDERS.EM_SE].reverse(),REG_BORDERS.EO_SE_W,[...REG_BORDERS.LON_SE].reverse(),REG_BORDERS.EO_SE_E,[[51.52,2.0],[50.4,2.0],[50.4,-1.715]],[...REG_BORDERS.SW_SE].reverse())]
];
function gbRegion(ll){
  if(gbCountry(ll)!=='England')return'none';
  for(const[name,poly]of GB_REGIONS)if(pointInPoly(ll,poly))return name;
  return'none';
}

// Multi-mirror Overpass pool (private.coffee primary — 4 servers, no rate limits; overpass-api.de mirrors fallback)
const OVERPASS_MIRRORS=[
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter'
];
let osmMirrorIdx=0, osmQueue=Promise.resolve(), osmLastAt=0;
const osmCache=new Map();
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));

function osmStoreKey(q){
  let h=2166136261;
  for(let i=0;i<q.length;i++){h^=q.charCodeAt(i);h=Math.imul(h,16777619)}
  return 'hsgb_osm_'+(h>>>0).toString(36)+'_'+q.length;
}
function osmReadStore(q){
  try{
    const raw=sessionStorage.getItem(osmStoreKey(q));
    if(!raw)return null;
    const obj=JSON.parse(raw);
    if(obj&&obj.q===q&&Array.isArray(obj.els))return obj.els;
  }catch{}
  return null;
}
function osmWriteStore(q,els){
  try{
    const s=JSON.stringify({q,els});
    if(s.length>260000)return;
    sessionStorage.setItem(osmStoreKey(q),s);
  }catch{}
}
async function osmFetchOnce(url,query,timeoutMs=24000){
  const ctl=typeof AbortController==='function'?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),timeoutMs):null;
  try{
    const r=await fetch(url,{
      method:'POST',
      body:new URLSearchParams({data:'[out:json][timeout:22];'+query}),
      ...(ctl?{signal:ctl.signal}:{})
    });
    if(!r.ok){
      const err=Error('HTTP '+r.status);err.status=r.status;
      const ra=Number(r.headers?.get('Retry-After'));
      if(Number.isFinite(ra)&&ra>0&&ra<=12)err.retryAfter=ra*1000;
      throw err;
    }
    const j=await r.json();
    if(!Array.isArray(j?.elements))throw Error('invalid Overpass reply');
    return j.elements;
  }catch(e){
    if(e?.name==='AbortError')throw Error('timeout');
    throw e;
  }finally{
    if(timer)clearTimeout(timer);
  }
}
function osm(query){
  if(osmCache.has(query))return osmCache.get(query);
  const stored=osmReadStore(query);
  if(stored){
    const p=Promise.resolve(stored);
    osmCache.set(query,p);
    return p;
  }
  const run=async()=>{
    let lastErr=Error('Overpass unavailable');
    const maxAttempts=Math.max(4,OVERPASS_MIRRORS.length+2);
    for(let attempt=0;attempt<maxAttempts;attempt++){
      const wait=Math.max(0,250-(Date.now()-osmLastAt));
      if(wait)await sleep(wait);
      const idx=(osmMirrorIdx+attempt)%OVERPASS_MIRRORS.length;
      const url=OVERPASS_MIRRORS[idx];
      osmLastAt=Date.now();
      try{
        const els=await osmFetchOnce(url,query);
        osmMirrorIdx=idx;
        osmWriteStore(query,els);
        if(typeof shareCacheBC==='function')shareCacheBC('osm',query,els);
        return els;
      }catch(e){
        lastErr=e;
        const pause=e.retryAfter||Math.min(3000,450*(attempt+1));
        if(attempt+1<maxAttempts)await sleep(pause);
      }
    }
    throw Error('map data error ('+(lastErr.status||lastErr.message||'busy')+')');
  };
  const p=osmQueue.then(run,run).catch(e=>{osmCache.delete(query);throw e});
  osmQueue=p.catch(()=>{});
  osmCache.set(query,p);
  return p;
}
// km from a point to a mapped thing (its icon, line or outline).
// Handles OSM relations returned by `out center;` (whose members have no geometry) via el.center,
// and uses exact km() haversine for point features so answering & shading agree to the metre.
function far(ll,el){
  if(!el)return Infinity;
  const memParts=Array.isArray(el.members)?el.members.map(m=>m.geometry).filter(g=>Array.isArray(g)&&g.length):[];
  const hasGeom=(Array.isArray(el.geometry)&&el.geometry.length>1)||memParts.length>0;
  if(!hasGeom){
    const pt=el.center||(el.geometry&&el.geometry[0])||el;
    return pt&&pt.lat!=null&&pt.lon!=null?km(ll,[pt.lat,pt.lon]):Infinity;
  }
  const k=Math.cos(ll[0]*Math.PI/180), xy=p=>[(p.lon-ll[1])*111.32*k,(p.lat-ll[0])*111.32];
  const parts=memParts.length?memParts:[el.geometry];
  let best=Infinity;
  for(const part of parts)for(let i=0;i<part.length;i++){
    const pA=part[i], pB=part[i+1]||pA;
    if(pA?.lat==null||pB?.lat==null)continue;
    const a=xy(pA), b=xy(pB), dx=b[0]-a[0], dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)));
    best=Math.min(best,Math.hypot(a[0]+t*dx,a[1]+t*dy));
  }
  return best;
}
const closest=(ll,els)=>els.map(el=>({el,d:far(ll,el)})).sort((a,b)=>a.d-b.d)[0];
const RARE_FILTER=/aerodrome|zoo|aquarium|theme_park|diplomatic|highspeed|admin_level"="[245]/;
async function nearest(ll,filter,shape='center',type='nwr'){
  let best;
  const radii=RARE_FILTER.test(filter)?[25,100,300,1000]:[2,10,50,250,1000];
  for(const r of radii){
    const useShape=(shape==='geom'&&r>=50&&!/highspeed/.test(filter))?'center':shape;
    best=closest(ll,await osm(`${type}(around:${r*1000},${ll})${filter};out ${useShape};`));
    if(best&&best.d<=r)return best;
  }
  if(!best)throw Error('nothing found within 1,000 km');
  return best;
}
const key=x=>x.el.type+x.el.id;
const same=find=>async({h,s})=>{const[a,b]=await Promise.all([find(h),find(s)]);return a===b?'Yes':'No'};
const closer=dist=>async({h,s})=>{const[a,b]=await Promise.all([dist(h),dist(s)]);return a<b?'Closer':'Further'};
const areas=(ll,filter)=>osm(`is_in(${ll});area._${filter};out tags;`);
const admin=level=>same(async ll=>(await areas(ll,'["boundary"="administrative"]')).find(a=>a.tags?.admin_level==level)?.tags?.name||'none');
const line=(filter,shape='geom')=>closer(async ll=>(await nearest(ll,filter,shape,'way')).d);
const border=level=>line(`["boundary"="administrative"]["admin_level"="${level}"]["maritime"!="yes"]`);
const builtinCloser=name=>closer(async ll=>distToLines(ll,BUILTIN_LINES[name]));

// Verified active scheduled commercial passenger airports (GB, NI, Ireland, Crown Dependencies & near-continent).
// Excludes closed airports (Manston MSE, Doncaster Sheffield DSA, Plymouth PLH), GA/private airfields
// (Bembridge BBP, Sandown IOW, Lydd LYX, Shoreham ESH, Biggin Hill BQH, Farnborough FAB, Oxford OXF, Cambridge CBG, Carlisle CAX) & military bases.
const COMMERCIAL_AIRPORTS=`LHR|London Heathrow|51.4700|-0.4543
LGW|London Gatwick|51.1537|-0.1821
STN|London Stansted|51.8850|0.2350
LTN|London Luton|51.8747|-0.3683
LCY|London City|51.5053|0.0553
SEN|London Southend|51.5714|0.6956
MAN|Manchester|53.3537|-2.2750
BHX|Birmingham|52.4539|-1.7480
BRS|Bristol|51.3827|-2.7191
NCL|Newcastle|55.0375|-1.6917
LPL|Liverpool John Lennon|53.3336|-2.8497
EMA|East Midlands|52.8311|-1.3281
LBA|Leeds Bradford|53.8659|-1.6606
SOU|Southampton|50.9503|-1.3568
BOH|Bournemouth|50.7800|-1.8425
EXT|Exeter|50.7344|-3.4139
NQY|Cornwall Airport Newquay|50.4406|-4.9954
NWI|Norwich|52.6758|1.2828
MME|Teesside International|54.5092|-1.4294
HUY|Humberside|53.5744|-0.3508
LEQ|Land's End|50.1028|-5.6706
ISC|St Mary's (Isles of Scilly)|49.9133|-6.2917
CWL|Cardiff|51.3967|-3.3433
EDI|Edinburgh|55.9500|-3.3725
GLA|Glasgow|55.8719|-4.4331
PIK|Glasgow Prestwick|55.5094|-4.5867
ABZ|Aberdeen|57.2019|-2.1978
INV|Inverness|57.5425|-4.0475
DND|Dundee|56.4525|-3.0258
SYY|Stornoway|58.2156|-6.3311
KOI|Kirkwall|58.9578|-2.9050
LSI|Sumburgh|59.8789|-1.2956
BEB|Benbecula|57.4811|-7.3628
BRR|Barra|57.0228|-7.4431
TRE|Tiree|56.4992|-6.8692
ILY|Islay|55.6819|-6.2567
CAL|Campbeltown|55.4372|-5.6864
WIC|Wick John O'Groats|58.4589|-3.0931
OBN|Oban|56.4635|-5.3997
COL|Coll|56.6019|-6.6178
CSA|Colonsay|56.0575|-6.2431
WRY|Westray|59.3503|-2.9500
PPW|Papa Westray|59.3517|-2.9003
NDY|Sanday|59.2503|-2.5767
SOY|Stronsay|59.1553|-2.6414
EOI|Eday|59.1906|-2.7722
NRL|North Ronaldsay|59.3675|-2.4344
LWK|Tingwall|60.1922|-1.2436
FIE|Fair Isle|59.5358|-1.6281
FOA|Foula|60.1217|-2.0631
BFS|Belfast International|54.6575|-6.2158
BHD|George Best Belfast City|54.6181|-5.8725
LDY|City of Derry|55.0428|-7.1611
DUB|Dublin|53.4213|-6.2701
ORK|Cork|51.8413|-8.4911
SNN|Shannon|52.7020|-8.9248
NOC|Ireland West Knock|53.9103|-8.8185
CFN|Donegal|55.0442|-8.3410
IOM|Isle of Man|54.0833|-4.6239
JER|Jersey|49.2079|-2.1955
GCI|Guernsey|49.4350|-2.6020
ACI|Alderney|49.7061|-2.2147
LIL|Lille|50.5619|3.0894
CDG|Paris Charles de Gaulle|49.0097|2.5479
BVA|Paris Beauvais|49.4544|2.1128
OST|Ostend-Bruges|51.1989|2.8622
BRU|Brussels|50.9014|4.4844
RTM|Rotterdam The Hague|51.9569|4.4372
AMS|Amsterdam Schiphol|52.3086|4.7639
CFR|Caen-Carpiquet|49.1733|-0.4500
DOL|Deauville|49.3653|0.1543
BES|Brest Bretagne|48.4479|-4.4185
RNS|Rennes|48.0695|-1.7348
SVG|Stavanger|58.8767|5.6378
BGO|Bergen|60.2934|5.2181`.split('\n').map(r=>{const[c,n,a,o]=r.split('|');return{c,n,ll:[+a,+o]}});
function nearestAirport(ll){
  let best=null, bd=Infinity;
  for(let i=0;i<COMMERCIAL_AIRPORTS.length;i++){
    const a=COMMERCIAL_AIRPORTS[i], d=km(ll,a.ll);
    if(d<bd){bd=d;best=a}
  }
  return{ap:best,d:bd};
}

const ACTIVE_OSM='["disused"!="yes"]["abandoned"!="yes"]["construction"!="yes"]';
const MEAS_LINES={
  'High-speed train line':'["railway"="rail"]["highspeed"="yes"]'+ACTIVE_OSM,
  'Coastline':'["natural"="coastline"]',
  'International border':'["boundary"="administrative"]["admin_level"="2"]["maritime"!="yes"]',
  '1st administrative border':'["boundary"="administrative"]["admin_level"="4"]["maritime"!="yes"]',
  '2nd administrative border':'["boundary"="administrative"]["admin_level"="5"]["maritime"!="yes"]',
  'Body of water':'[~"^(natural|waterway)$"~"^(water|river|canal)$"]["name"]'+ACTIVE_OSM,
  'Rail station':'["railway"~"^(station|halt|tram_stop)$"]["station"!="miniature"]["railway:preserved"!="yes"]'+ACTIVE_OSM
};

const Q=[];
const add=(cat,label,note,ans,extra)=>Q.push({id:cat+':'+label,cat,label,note,ans,...extra});
add('Matching','Commercial airport','Active scheduled commercial passenger airports only (excludes closed, military & private/GA airfields).',same(async ll=>nearestAirport(ll).ap.c));
add('Measuring','Commercial airport','Active scheduled commercial passenger airports only (excludes closed, military & private/GA airfields).',closer(async ll=>nearestAirport(ll).d));

const PLACES=[
 ['Mountain','["natural"="peak"]["name"]'+ACTIVE_OSM],
 ['Park','["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE_OSM],
 ['Amusement park','["tourism"="theme_park"]'+ACTIVE_OSM],
 ['Zoo','["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE_OSM],
 ['Aquarium','["tourism"="aquarium"]'+ACTIVE_OSM],
 ['Golf course','["leisure"="golf_course"]["golf"!="miniature"]'+ACTIVE_OSM,'Outdoor only.'],
 ['Museum','["tourism"="museum"]'+ACTIVE_OSM],
 ['Movie theatre','["amenity"="cinema"]'+ACTIVE_OSM],
 ['Hospital','["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE_OSM],
 ['Library','["amenity"="library"]'+ACTIVE_OSM],
 ['Foreign consulate','["diplomatic"~"consulate"]["consulate"!~"honorary"]'+ACTIVE_OSM,'Excludes honorary consulates.']];
for(const[label,filter,note='Measured to the map icon.']of PLACES){
  add('Matching',label,note,same(async ll=>key(await nearest(ll,filter))));
  add('Measuring',label,note,closer(async ll=>(await nearest(ll,filter)).d));
}
add('Matching','Transit line','Ask only while riding. Yes only if your train, metro or ferry stops at the hider’s station/port.',
  async({h,ride})=>{
    const z=G?.zone;
    if(String(ride||'').startsWith('osm:'))return'No';
    if(String(ride||'').startsWith('pub:')){
      const[,fc,tc]=String(ride).split(':');
      const pts=[PORT_MAP[fc],PORT_MAP[tc]].filter(Boolean);
      if(!pts.length)return'No';
      if(z?.kind==='ferry')return pts.some(x=>km(x.ll,z.ll)<=.6)?'Yes':'No';
      return pts.some(x=>km(x.ll,h)<=.6)?'Yes':'No';
    }
    const stops=(await trip(ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
    if(z?.kind==='tube')return stops.some(x=>km([x.lat,x.lon],z.ll)<=.35)?'Yes':'No';
    if(z?.kind==='ferry')return stops.some(x=>km([x.lat,x.lon],z.ll)<=.6)?'Yes':'No';
    const hs=z?.c||station(h).c;
    return stops.some(x=>station([x.lat,x.lon]).c===hs&&(!z||km([x.lat,x.lon],z.ll)<=1))?'Yes':'No';
  },{riding:true});
add('Matching','Station name’s length','Nearest National Rail station; characters including spaces and hyphens.',same(async ll=>station(ll).n.length));
add('Matching','Street or path','Ends when its name changes, or at an intersection if unnamed.',
  same(async ll=>{const x=closest(ll,await osm(`way(around:300,${ll})["highway"];out geom;`));return x?x.el.tags?.name||x.el.id:'none'}));
add('Matching','1st administrative division','UK constituent country (England, Scotland, Wales, or Northern Ireland — excludes Crown Dependencies).',same(async ll=>gbCountry(ll)));
add('Matching','2nd administrative division','Region (Regions of England; none in Scotland/Wales).',same(async ll=>gbRegion(ll)));
[['3rd',6,'County or municipality'],['4th',8,'Borough or district']]
  .forEach(([n,level,note])=>add('Matching',n+' administrative division',note,admin(level)));
add('Matching','Landmass','One piece of land unbroken by water.',
  same(async ll=>(await areas(ll,'["place"~"^(island|islet)$"]')).map(a=>a.tags?.name).find(n=>n&&n!=='Great Britain')||'Great Britain'));

add('Measuring','High-speed train line','Dedicated or upgraded high-speed track.',line(MEAS_LINES['High-speed train line']));
add('Measuring','Rail station','Active heavy rail, light rail, metro or tram station (excludes closed, miniature & heritage-only).',closer(async ll=>{
  try{return(await nearest(ll,MEAS_LINES['Rail station'])).d}
  catch{return km(ll,station(ll).ll)}
}));
add('Measuring','International border','Enclaves count.',builtinCloser('International border'));
add('Measuring','1st administrative border','Country borders (England–Scotland & England–Wales).',builtinCloser('1st administrative border'));
add('Measuring','2nd administrative border','Region borders (England’s 9 regions & country borders).',builtinCloser('2nd administrative border'));
add('Measuring','Sea level','Compares altitude.',async({h,s})=>{const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);return Math.abs(j.elevation[0])<Math.abs(j.elevation[1])?'Closer':'Further'});
add('Measuring','Body of water','Any named water except pools.',closer(async ll=>(await nearest(ll,MEAS_LINES['Body of water'],'geom','way')).d));
add('Measuring','Coastline','Land meeting the sea or a wide tidal waterway.',builtinCloser('Coastline'));

for(const r of[.5,1,2,5,10,15,40,80,160])add('Radar',r<1?'500 m':r+' km','Checks the hider’s exact spot.',null,{r});
add('Radar','Choose','Any distance you like.',null,{r:0});
for(const m of[1,5,15,75])add('Thermometer',m+' km','Travel this far in a straight line, then ask immediately (even while still travelling).',null,{m});

[['Any building visible from transit station','Outside a station entrance: roof, both sides, top in the upper third (Street View).'],
 ['Widest street','Show both sides (Street View).'],
 ['Tree','The entire tree (Street View).'],
 ['Tallest structure in your sightline','Top and both sides, top in the upper third (Street View).'],
 ['Station entrance or exterior','Street View outside your hiding station entrance (crop/blur station name signs).'],
 ['Satellite crop of hiding spot','Zoomed-in, label-free satellite screenshot centered on your hiding spot.'],
 ['Tallest building visible from transit station','Taken outside an entrance; not the station itself (Street View).'],
 ['Trace nearest street or path','Intersection to intersection, north up (auto-generated in-game or upload).',{trace:'street'}],
 ['2 buildings','Bottom up to four storeys (Street View).'],
 ['Restaurant, café or pub exterior','Street View exterior of nearest eatery (crop out road/town signs).'],
 ['Park','Street View of a park in your zone, no zoom.'],
 ['Nearest shopfront or high street','Street View of nearest shopfront or high street (crop out place-name banners).'],
 ['Place of worship','Street View showing a clear section with 3 distinct elements.'],
 ['Nearest bridge, crossing or roundabout','Street View or label-free satellite view of the nearest bridge, crossing or roundabout.'],
 ['1 km of streets traced','Continuous, north up, 5 turns, no doubling back (auto-generated in-game or upload).',{trace:'1km'}],
 ['Tallest mountain visible from transit station','Max 3× zoom, peak in the upper third (Street View).'],
 ['Biggest body of water in your zone','Max 3× zoom, both sides or horizon (Street View / satellite).'],
 ['5 buildings','Bottom up to four storeys (Street View).']]
 .forEach(([label,note,extra])=>add('Photo',label,note,null,extra));

const _pf=name=>PLACES.find(x=>x[0]===name)?.[1]||'';
for(const[label,range,filter]of[['Museums',2,_pf('Museum')],['Libraries',2,_pf('Library')],['Movie theatres',2,_pf('Movie theatre')],['Hospitals',2,_pf('Hospital')],
 ['Metro lines',25,'["route"="subway"]'],['Zoos',25,_pf('Zoo')],['Aquariums',25,_pf('Aquarium')],['Amusement parks',25,_pf('Amusement park')]])
  add('Tentacle',`${label} within ${range} km`,'Both players must be within range.',async({h,s})=>{
    if(km(h,s)>range)return'Not within range';
    const metro=label==='Metro lines';
    const x=closest(h,await osm(`${metro?'rel':'nwr'}(around:${Math.round(range*1000)},${s})${filter};out ${metro?'geom':'center'};`));
    return x?(x.el.tags?.name||'an unnamed one').split(':')[0]:'None in range';
  });
const RULE=Object.fromEntries(Q.map(q=>[q.id,q]));
if(typeof initSwissQuestions==='function')initSwissQuestions();
if(typeof initJapanQuestions==='function')initJapanQuestions();
if(typeof initNycQuestions==='function')initNycQuestions();
const lookupRule=id=>(typeof NYC_RULE!=='undefined'&&NYC_RULE[id])||(typeof JP_RULE!=='undefined'&&JP_RULE[id])||(typeof CH_RULE!=='undefined'&&CH_RULE[id])||RULE[id];
const activeQ=()=>typeof isNYC==='function'&&isNYC()&&typeof NYC_Q!=='undefined'?NYC_Q:typeof isJP==='function'&&isJP()&&typeof JP_Q!=='undefined'?JP_Q:(typeof isCH==='function'&&isCH()&&typeof CH_Q!=='undefined'?CH_Q:Q);
const activeCats=()=>typeof isNYC==='function'&&isNYC()&&typeof NYC_CATS!=='undefined'?NYC_CATS:typeof isJP==='function'&&isJP()&&typeof JP_CATS!=='undefined'?JP_CATS:(typeof isCH==='function'&&isCH()&&typeof CH_CATS!=='undefined'?CH_CATS:CATS);
