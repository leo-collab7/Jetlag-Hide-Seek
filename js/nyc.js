// New York City Game Mode (Jet Lag Home Game — Medium Scale, All 5 Boroughs)
// Covers official NYC municipal limits (Manhattan, Brooklyn, Queens, The Bronx, Staten Island).
// Transit pipelines:
//  1. MTA Bus Time API (OneBusAway + SIRI StopMonitoring JSON/JSONP) using API key
//  2. MTA Subway, Staten Island Railway (SIR), LIRR & Metro-North (GTFS-RT Protobuf + Transitous + Published schedules)
//  3. Full ~496 NYC Subway & SIR stations hydrated from NY State Open Data (data.ny.gov/resource/39hk-dx4f.json)
//  4. Staten Island Ferry & NYC Ferry published timetables + Transitous + OSM route=ferry

const DEFAULT_MTA_BUS_KEY='f19b9f2d-7da4-49b2-9586-891e67e5be03';

function getMtaBusKey(){
  try{
    const k=(localStorage.getItem('hideseek_mta_bus_key')||'').trim();
    if(k)return k;
  }catch{}
  return DEFAULT_MTA_BUS_KEY;
}

// Official MTA line colors for circular subway/rail bullet icons
const NYC_LINE_COLORS={
  '1':'#EE352E','2':'#EE352E','3':'#EE352E',
  '4':'#00933C','5':'#00933C','6':'#00933C','6X':'#00933C',
  '7':'#B933AD','7X':'#B933AD',
  'A':'#0039A6','C':'#0039A6','E':'#0039A6',
  'B':'#FF6319','D':'#FF6319','F':'#FF6319','FX':'#FF6319','M':'#FF6319',
  'G':'#6CBE45',
  'J':'#996633','Z':'#996633',
  'L':'#A7A9AC',
  'N':'#FCCC0A','Q':'#FCCC0A','R':'#FCCC0A','W':'#FCCC0A',
  'S':'#808183','GS':'#808183','FS':'#808183','H':'#808183',
  'SIR':'#0039A6','SI':'#0039A6',
  'LIRR':'#0039A6','MNR':'#0039A6','TRAM':'#C8102E'
};

function nycLineMeta(tOrStr){
  const raw=typeof tOrStr==='string'?tOrStr:[tOrStr?.routeShortName,tOrStr?.displayName,tOrStr?.agencyName,tOrStr?.tripShortName].filter(Boolean).join(' ');
  if(!raw)return null;
  if(/\bLIRR\b|Long Island Rail/i.test(raw))return{code:'LIRR',color:'#0039A6',dark:false,pill:true};
  if(/\bMNR\b|Metro-North/i.test(raw))return{code:'MNR',color:'#0039A6',dark:false,pill:true};
  if(/\bSIR\b|Staten Island Rail/i.test(raw))return{code:'SIR',color:'#0039A6',dark:false,pill:true};
  if(/Roosevelt Island Tram|RIOC/i.test(raw))return{code:'TRAM',color:'#C8102E',dark:false,pill:true};
  const m=String(typeof tOrStr==='object'?(tOrStr.routeShortName||tOrStr.displayName||''):raw).trim().match(/^(1|2|3|4|5|6X?|7X?|A|B|C|D|E|FX?|G|J|L|M|N|Q|R|S|W|Z|SI|SIR)\b/i);
  if(m){
    const code=m[1].toUpperCase()==='SI'?'SIR':m[1].toUpperCase();
    const color=NYC_LINE_COLORS[code]||'#0039A6';
    return{code,color,dark:/^(N|Q|R|W)$/.test(code),pill:code.length>2};
  }
  return null;
}
function nycBulletHtml(meta){
  if(!meta)return'';
  const cls=meta.pill?'nyc-pill':'nyc-bullet';
  return`<span class="${cls}" style="background:${meta.color};color:${meta.dark?'#111':'#fff'}">${esc(meta.code)}</span>`;
}
function nycRoutesBulletsHtml(routesStr){
  if(!routesStr)return'';
  return String(routesStr).split(/[\s,\/]+/).filter(Boolean).slice(0,10).map(r=>{
    const m=nycLineMeta(r);
    return m?nycBulletHtml(m):`<span class="nyc-pill" style="background:#4b5563;color:#fff">${esc(r)}</span>`;
  }).join(' ');
}

// =========================================================================
// Official NYC Municipal Borders — All 5 Boroughs ([lon, lat] polygons)
// Excludes New Jersey, Nassau County (LI), and Westchester County.
// =========================================================================
const NYC_BOROUGHS=[
  ['Manhattan','New York County','Manhattan Island',
    [[-74.022,40.700],[-74.020,40.716],[-74.015,40.735],[-74.008,40.768],[-73.982,40.798],[-73.954,40.834],[-73.938,40.865],[-73.928,40.878],[-73.910,40.878],[-73.908,40.866],[-73.918,40.858],[-73.926,40.838],[-73.933,40.810],[-73.914,40.798],[-73.918,40.782],[-73.941,40.777],[-73.944,40.760],[-73.962,40.746],[-73.972,40.728],[-73.972,40.710],[-73.998,40.702],[-74.015,40.684],[-74.026,40.686],[-74.022,40.700]]],
  ['The Bronx','Bronx County','Bronx Mainland',
    [[-73.933,40.800],[-73.926,40.838],[-73.918,40.858],[-73.928,40.878],[-73.918,40.916],[-73.840,40.910],[-73.816,40.892],[-73.796,40.886],[-73.780,40.876],[-73.765,40.850],[-73.782,40.832],[-73.792,40.802],[-73.822,40.804],[-73.854,40.804],[-73.884,40.797],[-73.912,40.798],[-73.933,40.800]]],
  ['Brooklyn','Kings County','Long Island',
    [[-74.045,40.612],[-74.041,40.648],[-74.025,40.678],[-74.006,40.694],[-73.996,40.706],[-73.972,40.708],[-73.967,40.722],[-73.965,40.733],[-73.954,40.739],[-73.936,40.728],[-73.918,40.711],[-73.902,40.694],[-73.888,40.686],[-73.865,40.684],[-73.855,40.668],[-73.856,40.645],[-73.885,40.610],[-73.905,40.578],[-73.942,40.570],[-74.006,40.570],[-74.036,40.595],[-74.045,40.612]]],
  ['Queens','Queens County','Long Island',
    [[-73.964,40.738],[-73.954,40.739],[-73.936,40.728],[-73.918,40.711],[-73.902,40.694],[-73.888,40.686],[-73.865,40.684],[-73.855,40.668],[-73.856,40.645],[-73.885,40.610],[-73.938,40.556],[-73.938,40.542],[-73.855,40.574],[-73.740,40.590],[-73.742,40.614],[-73.748,40.635],[-73.726,40.654],[-73.724,40.698],[-73.700,40.738],[-73.725,40.768],[-73.746,40.788],[-73.782,40.800],[-73.835,40.799],[-73.875,40.785],[-73.910,40.784],[-73.938,40.774],[-73.962,40.752],[-73.964,40.742],[-73.964,40.738]]],
  ['Staten Island','Richmond County','Staten Island',
    [[-74.256,40.500],[-74.248,40.538],[-74.222,40.562],[-74.205,40.595],[-74.204,40.638],[-74.165,40.646],[-74.115,40.648],[-74.072,40.648],[-74.054,40.612],[-74.062,40.588],[-74.118,40.548],[-74.178,40.514],[-74.230,40.496],[-74.256,40.500]]]
];
// Special small NYC islands (for Landmass question accuracy)
const NYC_SUB_ISLANDS=[
  ['Roosevelt Island','Manhattan',[[ -73.963,40.749],[-73.952,40.769],[-73.941,40.774],[-73.940,40.764],[-73.955,40.748],[-73.963,40.749]]],
  ['Governors Island','Manhattan',[[-74.027,40.684],[-74.010,40.684],[-74.010,40.696],[-74.027,40.696],[-74.027,40.684]]],
  ['City Island','The Bronx',[[-73.794,40.834],[-73.780,40.834],[-73.780,40.858],[-73.794,40.858],[-73.794,40.834]]]
];

function nycBorough(ll){
  if(!ll)return'Outside NYC';
  for(const[,boro,ring]of NYC_SUB_ISLANDS)if(_chPip(ll,ring))return boro;
  for(const[boro,,,ring]of NYC_BOROUGHS)if(_chPip(ll,ring))return boro;
  return'Outside NYC';
}
function nycCounty(ll){
  const b=nycBorough(ll);
  if(b==='Manhattan')return'New York County';
  if(b==='Brooklyn')return'Kings County';
  if(b==='Queens')return'Queens County';
  if(b==='The Bronx')return'Bronx County';
  if(b==='Staten Island')return'Richmond County';
  return'Outside NYC';
}
function nycLandmass(ll){
  if(!ll)return'Outside NYC';
  for(const[isl,,ring]of NYC_SUB_ISLANDS)if(_chPip(ll,ring))return isl;
  for(const[,,lm,ring]of NYC_BOROUGHS)if(_chPip(ll,ring))return lm;
  return'Outside NYC';
}
const inNYC=ll=>nycBorough(ll)!=='Outside NYC';

// Built-in NYC lines for instant zero-latency Measuring & Map Borders
const NYC_BOROUGH_POLYLINES=NYC_BOROUGHS.map(([, , , ring])=>ring.map(([lon,lat])=>[lat,lon]));
const NYC_STATE_BORDER=[
  // NY-NJ border along Hudson River, Upper Bay, Kill Van Kull & Arthur Kill
  [[40.916,-73.918],[40.852,-73.952],[40.790,-73.988],[40.742,-74.015],[40.700,-74.030],[40.665,-74.055],[40.646,-74.115],[40.642,-74.178],[40.600,-74.208],[40.558,-74.228],[40.515,-74.256],[40.495,-74.260]]
];
const NYC_COUNTY_BORDERS=[
  // Manhattan-Bronx (Harlem River / Spuyten Duyvil)
  [[40.878,-73.928],[40.873,-73.912],[40.858,-73.918],[40.835,-73.927],[40.808,-73.932],[40.798,-73.914]],
  // Manhattan-Queens/Brooklyn (East River)
  [[40.798,-73.914],[40.775,-73.942],[40.752,-73.958],[40.728,-73.968],[40.708,-73.978],[40.700,-74.005]],
  // Brooklyn-Queens border
  [[40.739,-73.954],[40.728,-73.936],[40.711,-73.918],[40.694,-73.902],[40.686,-73.888],[40.684,-73.865],[40.668,-73.855],[40.645,-73.856],[40.610,-73.885]],
  // Queens-Nassau County border
  [[40.788,-73.746],[40.768,-73.725],[40.738,-73.700],[40.698,-73.724],[40.654,-73.726],[40.635,-73.748],[40.600,-73.742]],
  // Bronx-Westchester County border
  [[40.916,-73.918],[40.903,-73.840],[40.892,-73.816],[40.886,-73.796]],
  // Staten Island - Brooklyn (The Narrows)
  [[40.648,-74.054],[40.605,-74.048],[40.570,-74.035]],
  ...NYC_STATE_BORDER
];
const NYC_NEC_HIGHSPEED=[
  // Amtrak Northeast Corridor (Acela) through NYC: Hudson Tunnel -> Penn Station -> Sunnyside -> Hell Gate Bridge -> Pelham
  [[40.758,-74.018],[40.7505,-73.9935],[40.749,-73.968],[40.753,-73.935],[40.775,-73.922],[40.799,-73.914],[40.818,-73.890],[40.840,-73.852],[40.865,-73.822],[40.892,-73.802]]
];
const NYC_INTL_BORDER=[
  // US–Canada border (nearest points in NY / Quebec / Ontario)
  [[45.005,-74.90],[45.005,-73.35],[45.010,-71.50]]
];
const NYC_COAST_LINES=NYC_BOROUGH_POLYLINES;

// Commercial passenger airports inside official NYC municipal borders (JFK & LGA)
const NYC_COMMERCIAL_AIRPORTS=[
  {c:'JFK',n:'John F. Kennedy International Airport',ll:[40.6413,-73.7781]},
  {c:'LGA',n:'LaGuardia Airport',ll:[40.7769,-73.8740]}
];
function nearestNycAirport(ll){
  let best=NYC_COMMERCIAL_AIRPORTS[0], bd=Infinity;
  for(const a of NYC_COMMERCIAL_AIRPORTS){const d=km(ll,a.ll);if(d<bd){bd=d;best=a}}
  return{ap:best,d:bd};
}

// =========================================================================
// Major NYC Hubs + Complete LIRR (in NYC), Metro-North (in NYC), SIR (21),
// Roosevelt Island Tram, and Subway seed stations (auto-hydrates all ~496 from data.ny.gov!)
// =========================================================================
const NYC_HUBS=Object.fromEntries(`GCT,Grand Central Terminal,40.7527,-73.9772,Manhattan
TSQ,Times Sq–42 St,40.7559,-73.9870,Manhattan
PENN,Penn Station (34 St),40.7506,-73.9935,Manhattan
UNSQ,14 St–Union Sq,40.7357,-73.9906,Manhattan
FULT,Fulton St,40.7102,-74.0076,Manhattan
HERL,34 St–Herald Sq,40.7497,-73.9878,Manhattan
ATLA,Atlantic Ave–Barclays Ctr,40.6844,-73.9777,Brooklyn
JAYS,Jay St–MetroTech,40.6923,-73.9873,Brooklyn
CONY,Coney Island–Stillwell Ave,40.5774,-73.9812,Brooklyn
JHRA,Jackson Hts–Roosevelt Ave,40.7466,-73.8913,Queens
JAM,Jamaica Station,40.7003,-73.8085,Queens
FLSH,Flushing–Main St,40.7596,-73.8300,Queens
CTSQ,Court Sq,40.7470,-73.9453,Queens
125L,125 St (Lexington / MNR),40.8051,-73.9391,Manhattan
YANK,161 St–Yankee Stadium,40.8279,-73.9258,The Bronx
FORD,Fordham,40.8615,-73.8907,The Bronx
STG,St. George Terminal (SIR),40.6437,-74.0736,Staten Island`.split('\n').map(r=>{const[c,n,a,o,k]=r.split(',');return[c,{c,n,ll:[+a,+o],k}]}));

// Format: code|name|lat|lon|borough|mode|routes|gtfsId
const NYC_STATIONS=`GCT|Grand Central Terminal|40.7527|-73.9772|Manhattan|rail|MNR LIRR 4 5 6 7 S|631
PENN|Penn Station (34 St)|40.7506|-73.9935|Manhattan|rail|LIRR 1 2 3 A C E|128
TSQ|Times Sq–42 St|40.7559|-73.9870|Manhattan|subway|1 2 3 7 N Q R W S A C E|127
UNSQ|14 St–Union Sq|40.7357|-73.9906|Manhattan|subway|4 5 6 L N Q R W|635
FULT|Fulton St|40.7102|-74.0076|Manhattan|subway|2 3 4 5 A C J Z|229
HERL|34 St–Herald Sq|40.7497|-73.9878|Manhattan|subway|B D F M N Q R W|D17
COLC|59 St–Columbus Circle|40.7682|-73.9819|Manhattan|subway|1 A B C D|125
LEX59|Lexington Ave/59 St|40.7625|-73.9679|Manhattan|subway|4 5 6 N R W|629
LEX53|Lexington Ave/53 St|40.7576|-73.9691|Manhattan|subway|E M 6|F11
BRYP|42 St–Bryant Park|40.7542|-73.9846|Manhattan|subway|B D F M 7|D16
W4TH|W 4 St–Wash Sq|40.7323|-74.0005|Manhattan|subway|A B C D E F M|A32
14A|14 St / 8 Ave|40.7409|-74.0017|Manhattan|subway|A C E L|A31
CANL|Canal St|40.7188|-74.0002|Manhattan|subway|6 J Z N Q R W|639
CHMB|Chambers St|40.7141|-74.0086|Manhattan|subway|1 2 3 A C|137
WTC|World Trade Center / Cortlandt|40.7126|-74.0099|Manhattan|subway|E 1 R W|E01
SFRY|South Ferry / Whitehall St|40.7021|-74.0137|Manhattan|subway|1 R W|142
BRKLB|Brooklyn Bridge–City Hall|40.7131|-74.0041|Manhattan|subway|4 5 6 J Z|640
DELN|Delancey St–Essex St|40.7186|-73.9881|Manhattan|subway|F J M Z|F15
86LEX|86 St (Lexington Ave)|40.7795|-73.9556|Manhattan|subway|4 5 6|626
86Q|86 St (2nd Ave)|40.7779|-73.9518|Manhattan|subway|Q|Q04
72B|72 St (Broadway)|40.7785|-73.9820|Manhattan|subway|1 2 3|123
96B|96 St (Broadway)|40.7939|-73.9723|Manhattan|subway|1 2 3|120
116C|116 St–Columbia University|40.8077|-73.9641|Manhattan|subway|1|117
125A|125 St (St Nicholas Ave)|40.8111|-73.9523|Manhattan|subway|A B C D|A15
125L|125 St (Lexington Ave)|40.8041|-73.9376|Manhattan|subway|4 5 6|621
145A|145 St (St Nicholas Ave)|40.8248|-73.9442|Manhattan|subway|A B C D|A12
168A|168 St–Washington Hts|40.8407|-73.9396|Manhattan|subway|1 A C|A09
INWD|Inwood–207 St|40.8681|-73.9199|Manhattan|subway|A|A02
215S|215 St|40.8694|-73.9153|Manhattan|subway|1|107
ROOS|Roosevelt Island (F)|40.7591|-73.9533|Manhattan|subway|F|B06
TRAMM|Roosevelt Island Tramway (Manhattan)|40.7613|-73.9640|Manhattan|tram|TRAM|TRAMM
TRAMR|Roosevelt Island Tramway (Island)|40.7574|-73.9541|Manhattan|tram|TRAM|TRAMR
ATLA|Atlantic Ave–Barclays Ctr|40.6844|-73.9777|Brooklyn|rail|LIRR 2 3 4 5 B D N Q R|235
JAYS|Jay St–MetroTech|40.6923|-73.9873|Brooklyn|subway|A C F R|A41
BORH|Borough Hall / Court St|40.6932|-73.9900|Brooklyn|subway|2 3 4 5 R|232
HOYT|Hoyt–Schermerhorn Sts|40.6885|-73.9850|Brooklyn|subway|A C G|A42
DEKB|DeKalb Ave|40.6906|-73.9818|Brooklyn|subway|B Q R|R30
BEDF|Bedford Ave|40.7173|-73.9569|Brooklyn|subway|L|L08
METR|Metropolitan Ave / Lorimer St|40.7128|-73.9514|Brooklyn|subway|G L|G29
MARC|Marcy Ave|40.7084|-73.9578|Brooklyn|subway|J M Z|M16
MYRT|Myrtle–Wyckoff Aves|40.6998|-73.9124|Brooklyn|subway|L M|L17
BDWYJ|Broadway Junction|40.6789|-73.9032|Brooklyn|subway|A C J L Z|A51
UTIC|Crown Hts–Utica Ave|40.6689|-73.9329|Brooklyn|subway|3 4|250
FLAT|Flatbush Ave–Brooklyn College|40.6328|-73.9476|Brooklyn|subway|2 5|247
CHUR|Church Ave (BQ)|40.6505|-73.9630|Brooklyn|subway|B Q|D28
36BK|36 St (4th Ave)|40.6551|-74.0035|Brooklyn|subway|D N R|R36
59BK|59 St (4th Ave)|40.6414|-74.0179|Brooklyn|subway|N R|R41
95BK|Bay Ridge–95 St|40.6166|-74.0309|Brooklyn|subway|R|R45
SMIT|Smith–9 Sts|40.6736|-73.9959|Brooklyn|subway|F G|F22
CONY|Coney Island–Stillwell Ave|40.5774|-73.9812|Brooklyn|subway|D F N Q|D43
BRGH|Brighton Beach|40.5776|-73.9614|Brooklyn|subway|B Q|D40
CANR|Canarsie–Rockaway Pkwy|40.6461|-73.9019|Brooklyn|subway|L|L29
EUCL|Euclid Ave|40.6754|-73.8721|Brooklyn|subway|A C|A55
CTSQ|Court Sq|40.7470|-73.9453|Queens|subway|7 E G M|719
QBPZ|Queensboro Plaza|40.7506|-73.9402|Queens|subway|7 N W|718
QPLZ|Queens Plaza|40.7489|-73.9372|Queens|subway|E M R|G21
ASTR|Astoria–Ditmars Blvd|40.7750|-73.9120|Queens|subway|N W|R01
JHRA|Jackson Hts–Roosevelt Ave|40.7466|-73.8913|Queens|subway|7 E F M R|710
WDSD|61 St–Woodside|40.7456|-73.9030|Queens|rail|LIRR 7|712
FH71|Forest Hills–71 Ave|40.7217|-73.8445|Queens|subway|E F M R|G08
KEWG|Kew Gardens–Union Tpke|40.7144|-73.8310|Queens|subway|E F|F06
JAMC|Jamaica Center–Parsons/Archer|40.7021|-73.8011|Queens|subway|E J Z|G05
SUTP|Sutphin Blvd–Archer Ave–JFK|40.7005|-73.8080|Queens|subway|E J Z|G06
179F|Jamaica–179 St|40.7126|-73.7838|Queens|subway|F|F01
FLSH|Flushing–Main St|40.7596|-73.8300|Queens|subway|7|701
METS|Mets–Willets Point|40.7546|-73.8456|Queens|subway|7|702
HWRD|Howard Beach–JFK Airport|40.6605|-73.8303|Queens|subway|A|H03
BRCH|Broad Channel|40.6084|-73.8159|Queens|subway|A S|H04
FARR|Far Rockaway–Mott Ave|40.6039|-73.7554|Queens|subway|A|H11
RCKP|Rockaway Park–Beach 116 St|40.5809|-73.8356|Queens|subway|A S|H15
MDLV|Middle Village–Metropolitan Ave|40.7114|-73.8896|Queens|subway|M|M01
OZN|Ozone Park–Lefferts Blvd|40.6859|-73.8258|Queens|subway|A|A65
YANK|161 St–Yankee Stadium|40.8279|-73.9258|The Bronx|subway|4 B D|414
149GC|149 St–Grand Concourse|40.8184|-73.9274|The Bronx|subway|2 4 5|222
3AV149|3 Ave–149 St|40.8161|-73.9178|The Bronx|subway|2 5|221
FRDH|Fordham Rd (Grand Concourse)|40.8613|-73.8977|The Bronx|subway|B D|D05
WODL|Woodlawn|40.8860|-73.8788|The Bronx|subway|4|401
NORW|Norwood–205 St|40.8748|-73.8789|The Bronx|subway|D|D01
242V|Van Cortlandt Park–242 St|40.8892|-73.8986|The Bronx|subway|1|101
WAKF|Wakefield–241 St|40.9031|-73.8506|The Bronx|subway|2|201
DYRE|Eastchester–Dyre Ave|40.8883|-73.8308|The Bronx|subway|5|501
PELH|Pelham Bay Park|40.8525|-73.8281|The Bronx|subway|6|601
PKCH|Parkchester|40.8332|-73.8608|The Bronx|subway|6|608
HUNT|Hunts Point Ave|40.8209|-73.8905|The Bronx|subway|6|613
WESTF|West Farms Sq–E Tremont Ave|40.8403|-73.8800|The Bronx|subway|2 5|214
LIRR_GCM|Grand Central Madison (LIRR)|40.7536|-73.9776|Manhattan|rail|LIRR|
LIRR_JAM|Jamaica (LIRR)|40.6996|-73.8087|Queens|rail|LIRR|
LIRR_FH|Forest Hills (LIRR)|40.7195|-73.8449|Queens|rail|LIRR|
LIRR_KG|Kew Gardens (LIRR)|40.7096|-73.8307|Queens|rail|LIRR|
LIRR_ENY|East New York (LIRR)|40.6759|-73.9029|Brooklyn|rail|LIRR|
LIRR_NOS|Nostrand Avenue (LIRR)|40.6785|-73.9495|Brooklyn|rail|LIRR|
LIRR_LIC|Long Island City (LIRR)|40.7412|-73.9562|Queens|rail|LIRR|
LIRR_HPA|Hunterspoint Avenue (LIRR)|40.7424|-73.9472|Queens|rail|LIRR|
LIRR_FL|Flushing–Main Street (LIRR)|40.7580|-73.8310|Queens|rail|LIRR|
LIRR_MWP|Mets–Willets Point (LIRR)|40.7525|-73.8439|Queens|rail|LIRR|
LIRR_MH|Murray Hill (LIRR)|40.7627|-73.8144|Queens|rail|LIRR|
LIRR_BWY|Broadway (LIRR)|40.7616|-73.8017|Queens|rail|LIRR|
LIRR_AUB|Auburndale (LIRR)|40.7614|-73.7899|Queens|rail|LIRR|
LIRR_BAY|Bayside (LIRR)|40.7630|-73.7718|Queens|rail|LIRR|
LIRR_DGL|Douglaston (LIRR)|40.7681|-73.7496|Queens|rail|LIRR|
LIRR_LN|Little Neck (LIRR)|40.7751|-73.7408|Queens|rail|LIRR|
LIRR_HOL|Hollis (LIRR)|40.7102|-73.7667|Queens|rail|LIRR|
LIRR_QV|Queens Village (LIRR)|40.7175|-73.7364|Queens|rail|LIRR|
LIRR_STA|St. Albans (LIRR)|40.6911|-73.7654|Queens|rail|LIRR|
LIRR_LM|Locust Manor (LIRR)|40.6751|-73.7650|Queens|rail|LIRR|
LIRR_LAU|Laurelton (LIRR)|40.6685|-73.7517|Queens|rail|LIRR|
LIRR_RSD|Rosedale (LIRR)|40.6659|-73.7357|Queens|rail|LIRR|
LIRR_FR|Far Rockaway (LIRR)|40.6087|-73.7508|Queens|rail|LIRR|
MNR_125|Harlem–125th Street (MNR)|40.8053|-73.9391|Manhattan|rail|MNR|
MNR_YKS|Yankees–E 153rd Street (MNR)|40.8256|-73.9303|The Bronx|rail|MNR|
MNR_MH|Morris Heights (MNR)|40.8542|-73.9196|The Bronx|rail|MNR|
MNR_UH|University Heights (MNR)|40.8613|-73.9140|The Bronx|rail|MNR|
MNR_MBH|Marble Hill (MNR)|40.8746|-73.9122|Manhattan|rail|MNR|
MNR_SD|Spuyten Duyvil (MNR)|40.8789|-73.9227|The Bronx|rail|MNR|
MNR_RVD|Riverdale (MNR)|40.9044|-73.9138|The Bronx|rail|MNR|
MNR_MEL|Melrose (MNR)|40.8255|-73.9154|The Bronx|rail|MNR|
MNR_TRM|Tremont (MNR)|40.8473|-73.9000|The Bronx|rail|MNR|
MNR_FRD|Fordham (MNR)|40.8615|-73.8907|The Bronx|rail|MNR|
MNR_BOT|Botanical Garden (MNR)|40.8669|-73.8817|The Bronx|rail|MNR|
MNR_WB|Williams Bridge (MNR)|40.8785|-73.8706|The Bronx|rail|MNR|
MNR_WDL|Woodlawn (MNR)|40.8955|-73.8628|The Bronx|rail|MNR|
MNR_WKF|Wakefield (MNR)|40.9061|-73.8554|The Bronx|rail|MNR|
STG|St. George (SIR)|40.6437|-74.0736|Staten Island|rail|SIR|S31
SIR_TOM|Tompkinsville (SIR)|40.6369|-74.0748|Staten Island|rail|SIR|S30
SIR_STP|Stapleton (SIR)|40.6279|-74.0752|Staten Island|rail|SIR|S29
SIR_CLF|Clifton (SIR)|40.6213|-74.0714|Staten Island|rail|SIR|S28
SIR_GRS|Grasmere (SIR)|40.6031|-74.0841|Staten Island|rail|SIR|S27
SIR_OLD|Old Town (SIR)|40.5966|-74.0874|Staten Island|rail|SIR|S26
SIR_DON|Dongan Hills (SIR)|40.5888|-74.0961|Staten Island|rail|SIR|S25
SIR_JEF|Jefferson Ave (SIR)|40.5836|-74.1033|Staten Island|rail|SIR|S24
SIR_GRC|Grant City (SIR)|40.5790|-74.1097|Staten Island|rail|SIR|S23
SIR_NDP|New Dorp (SIR)|40.5735|-74.1172|Staten Island|rail|SIR|S22
SIR_OAK|Oakwood Heights (SIR)|40.5651|-74.1263|Staten Island|rail|SIR|S21
SIR_BAY|Bay Terrace (SIR)|40.5564|-74.1369|Staten Island|rail|SIR|S20
SIR_GRK|Great Kills (SIR)|40.5512|-74.1514|Staten Island|rail|SIR|S19
SIR_ELT|Eltingville (SIR)|40.5446|-74.1646|Staten Island|rail|SIR|S18
SIR_ANN|Annadale (SIR)|40.5405|-74.1782|Staten Island|rail|SIR|S17
SIR_HUG|Huguenot (SIR)|40.5337|-74.1918|Staten Island|rail|SIR|S16
SIR_PRB|Prince's Bay (SIR)|40.5255|-74.2001|Staten Island|rail|SIR|S15
SIR_PLP|Pleasant Plains (SIR)|40.5224|-74.2178|Staten Island|rail|SIR|S14
SIR_RMV|Richmond Valley (SIR)|40.5196|-74.2291|Staten Island|rail|SIR|S13
SIR_ARK|Arthur Kill (SIR)|40.5166|-74.2421|Staten Island|rail|SIR|S11
SIR_TOT|Tottenville (SIR)|40.5128|-74.2520|Staten Island|rail|SIR|S09`.split('\n').map(r=>{const[c,n,a,o,k,mode,routes,gtfsId]=r.split('|');return{c,n,ll:[+a,+o],k,mode:mode||'subway',routes:routes||'',gtfsId:gtfsId||''}});

// =========================================================================
// NYC Ferry & Staten Island Ferry Terminals (all 5 boroughs)
// =========================================================================
const NYC_PORTS=`SIWHT|Whitehall Terminal (Staten Island Ferry)|40.7011|-74.0132|Manhattan
SISTG|St. George Terminal (SI Ferry & NYC Ferry)|40.6438|-74.0725|Staten Island
NYP11|Wall St / Pier 11 (NYC Ferry)|40.7032|-74.0061|Manhattan
NYP79|Midtown West / Pier 79 (NYC Ferry)|40.7598|-74.0044|Manhattan
NYBPC|Battery Park City / Vesey St (NYC Ferry)|40.7145|-74.0176|Manhattan
NYE34|East 34th St (NYC Ferry)|40.7440|-73.9711|Manhattan
NYSTY|Stuyvesant Cove (NYC Ferry)|40.7318|-73.9729|Manhattan
NYE90|East 90th St (NYC Ferry)|40.7775|-73.9422|Manhattan
NYDMB|DUMBO / Fulton Ferry (NYC Ferry)|40.7033|-73.9958|Brooklyn
NYSWB|South Williamsburg (NYC Ferry)|40.7087|-73.9698|Brooklyn
NYNWB|North Williamsburg (NYC Ferry)|40.7209|-73.9647|Brooklyn
NYGRP|Greenpoint (NYC Ferry)|40.7313|-73.9636|Brooklyn
NYBNY|Brooklyn Navy Yard (NYC Ferry)|40.7014|-73.9739|Brooklyn
NYRHK|Red Hook (NYC Ferry)|40.6780|-74.0195|Brooklyn
NYPR6|Atlantic Ave / BBP Pier 6 (NYC Ferry)|40.6929|-74.0017|Brooklyn
NYBAT|Sunset Park / BAT (NYC Ferry)|40.6462|-74.0265|Brooklyn
NYBYR|Bay Ridge (NYC Ferry)|40.6395|-74.0383|Brooklyn
NYCRH|Corlears Hook (NYC Ferry)|40.7102|-73.9781|Manhattan
NYHPS|Hunters Point South (NYC Ferry)|40.7422|-73.9617|Queens
NYLIC|Long Island City (NYC Ferry)|40.7481|-73.9585|Queens
NYAST|Astoria (NYC Ferry)|40.7717|-73.9361|Queens
NYROO|Roosevelt Island (NYC Ferry)|40.7615|-73.9529|Manhattan
NYRCK|Rockaway Beach / Beach 108 St (NYC Ferry)|40.5838|-73.8318|Queens
NYSDV|Soundview (NYC Ferry)|40.8041|-73.8501|The Bronx
NYTHN|Throgs Neck / Ferry Point Park (NYC Ferry)|40.8049|-73.8295|The Bronx`.split('\n').map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k,kind:'ferry'}});

const NYC_PORT_MAP=Object.fromEntries(NYC_PORTS.map(p=>[p.c,p]));

// Published Staten Island Ferry & NYC Ferry corridors (Eastern Time, America/New_York)
const NYC_FERRY_CORRIDORS=[
  {id:'sif',op:'Staten Island Ferry (24/7)',interval:30,off:0,startH:0,endH:23,
    stops:[['SIWHT',0],['SISTG',25]]},
  {id:'nycf_er',op:'NYC Ferry — East River',interval:25,off:5,startH:6,endH:22,
    stops:[['NYP11',0],['NYDMB',6],['NYSWB',15],['NYNWB',21],['NYGRP',27],['NYE34',33],['NYHPS',38]]},
  {id:'nycf_ast',op:'NYC Ferry — Astoria',interval:30,off:12,startH:6,endH:22,
    stops:[['NYP11',0],['NYBNY',10],['NYE34',22],['NYLIC',28],['NYROO',34],['NYAST',42],['NYE90',49]]},
  {id:'nycf_sb',op:'NYC Ferry — South Brooklyn',interval:40,off:8,startH:6,endH:21,
    stops:[['NYCRH',0],['NYDMB',10],['NYP11',16],['NYPR6',23],['NYRHK',31],['NYBAT',41],['NYBYR',49]]},
  {id:'nycf_rws',op:'NYC Ferry — Rockaway–Soundview',interval:45,off:15,startH:6,endH:21,
    stops:[['NYRCK',0],['NYBAT',40],['NYP11',58],['NYSTY',70],['NYE34',77],['NYE90',90],['NYSDV',107],['NYTHN',118]]},
  {id:'nycf_stg',op:'NYC Ferry — St. George',interval:35,off:10,startH:6,endH:22,
    stops:[['NYP79',0],['NYBPC',14],['SISTG',32],['NYBYR',46],['NYPR6',60],['NYP11',68]]}
];

function publishedNycFerriesNear(ll,fromMs,exactPortCode){
  const originCodes=new Set();
  if(exactPortCode&&NYC_PORT_MAP[exactPortCode])originCodes.add(exactPortCode);
  else for(const pt of NYC_PORTS)if(km(ll,pt.ll)<=1.8)originCodes.add(pt.c);
  if(!originCodes.size)return[];
  const tzOff=tzOffsetMins('America/New_York',fromMs)*60000;
  const baseDay=new Date(fromMs+tzOff);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime()-tzOff, out=[];
  for(const cor of NYC_FERRY_CORRIDORS){
    for(const dir of [1,-1]){
      const seq=dir===1?cor.stops:[...cor.stops].reverse().map(([c,m],_,arr)=>[c,arr[0][1]-m]);
      const idx=seq.findIndex(([c])=>originCodes.has(c));
      if(idx<0||idx>=seq.length-1)continue;
      const [oCode,oOff]=seq[idx], fp=NYC_PORT_MAP[oCode];
      if(!fp)continue;
      for(let k=idx+1;k<seq.length;k++){
        const [tCode,tOff]=seq[k], tp=NYC_PORT_MAP[tCode];
        if(!tp)continue;
        const dur=Math.max(5,tOff-oOff);
        let picked=0;
        for(let d=0;d<=1&&picked<3;d++){
          const dStart=day0+d*86400000;
          for(let m=cor.startH*60+cor.off;m<=cor.endH*60+55&&picked<3;m+=cor.interval){
            const dep=dStart+(m+oOff)*60000;
            if(dep<fromMs+60000||dep>fromMs+6*3600000)continue;
            const arr=dep+dur*60000;
            const geom=seq.slice(idx,k+1).map(([sc])=>NYC_PORT_MAP[sc]?.ll).filter(Boolean);
            out.push({
              kind:'pub',
              id:`pub:NYC:${cor.id}:${dir}:${oCode}:${tCode}:${dep}`,
              fromCode:oCode,toCode:tCode,
              fromLL:fp.ll,endLL:tp.ll,
              fromName:fp.n,destName:tp.n,
              operator:cor.op,durMins:dur,
              dep,arr,geom,note:'',srcLabel:'NYC Ferry / SI Ferry'
            });
            picked++;
          }
        }
      }
    }
  }
  out.sort((a,b)=>a.dep-b.dep||a.destName.localeCompare(b.destName));
  return out;
}

// =========================================================================
// Fast Spatial Grid & Full ~496 MTA Subway + SIR Hydration (data.ny.gov)
// =========================================================================
let nycStGrid=null, nycDedupGrid=null;
let nycStationsLoaded=false, nycStationsLoading=false;
const NYC_ST_CACHE_KEY='hideseek6_nyc_stations_v1';
const NYC_ST_CACHE_TTL=30*86400000;

function rebuildNycStationGrid(){
  nycStGrid=new Map();nycDedupGrid=new Map();
  for(let i=0;i<NYC_STATIONS.length;i++){
    const s=NYC_STATIONS[i];
    const k=Math.floor(s.ll[0]*20)+','+Math.floor(s.ll[1]*20);
    if(!nycStGrid.has(k))nycStGrid.set(k,[]);
    nycStGrid.get(k).push(s);
    const dk=Math.round(s.ll[0]*800)+','+Math.round(s.ll[1]*600);
    if(!nycDedupGrid.has(dk))nycDedupGrid.set(dk,[]);
    nycDedupGrid.get(dk).push(s);
  }
}
function nycStation(ll){
  if(!nycStGrid)rebuildNycStationGrid();
  const y=Math.floor(ll[0]*20), x=Math.floor(ll[1]*20), c=Math.cos(ll[0]*Math.PI/180);
  let best=null, bd=Infinity;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const b=nycStGrid.get((y+dy)+','+(x+dx));if(!b)continue;
    for(let i=0;i<b.length;i++){
      const s=b[i], d=(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
      if(d<bd){bd=d;best=s}
    }
  }
  if(best)return best;
  const dFn=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
  return NYC_STATIONS.reduce((a,b)=>dFn(b)<dFn(a)?b:a);
}
const nycPort=ll=>{const x=Math.cos(ll[0]*Math.PI/180),d=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*x)**2;return NYC_PORTS.reduce((a,b)=>d(b)<d(a)?b:a)};

function mergeNycStations(list){
  if(!Array.isArray(list)||!list.length)return 0;
  if(!nycDedupGrid)rebuildNycStationGrid();
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  let added=0;
  for(const it of list){
    if(!it||!it.n||!it.ll||!Number.isFinite(it.ll[0])||!Number.isFinite(it.ll[1]))continue;
    if(!inNYC(it.ll))continue;
    const lat=+it.ll[0].toFixed(5), lon=+it.ll[1].toFixed(5), nn=norm(it.n);
    if(!nn)continue;
    const gy=Math.round(lat*800), gx=Math.round(lon*600);
    let dup=false;
    for(let dy=-1;dy<=1&&!dup;dy++)for(let dx=-1;dx<=1&&!dup;dx++){
      const b=nycDedupGrid.get((gy+dy)+','+(gx+dx));if(!b)continue;
      for(const e of b){
        if(Math.abs(e.ll[0]-lat)<0.0005&&Math.abs(e.ll[1]-lon)<0.0006){
          if(it.gtfsId&&!e.gtfsId)e.gtfsId=it.gtfsId;
          if(it.routes&&(!e.routes||it.routes.length>e.routes.length))e.routes=it.routes;
          dup=true;break;
        }
        if(Math.abs(e.ll[0]-lat)<0.0012&&Math.abs(e.ll[1]-lon)<0.0015&&norm(e.n)===nn&&e.mode===it.mode){
          if(it.gtfsId&&!e.gtfsId)e.gtfsId=it.gtfsId;
          dup=true;break;
        }
      }
    }
    if(dup)continue;
    const rec={
      c:String(it.c||('NY'+NYC_STATIONS.length)).replace(/\|/g,'').slice(0,14),
      n:String(it.n).replace(/\|/g,'').trim(),
      ll:[lat,lon],
      k:String(it.k||nycBorough([lat,lon])).replace(/\|/g,'').trim(),
      mode:it.mode||'subway',
      routes:String(it.routes||'').replace(/\|/g,'').trim(),
      gtfsId:String(it.gtfsId||'').replace(/\|/g,'').trim()
    };
    NYC_STATIONS.push(rec);
    const dk=gy+','+gx;if(!nycDedupGrid.has(dk))nycDedupGrid.set(dk,[]);nycDedupGrid.get(dk).push(rec);
    const sk=Math.floor(lat*20)+','+Math.floor(lon*20);if(!nycStGrid.has(sk))nycStGrid.set(sk,[]);nycStGrid.get(sk).push(rec);
    added++;
  }
  if(added>0&&typeof rebuildNycStationsLayer==='function')rebuildNycStationsLayer();
  return added;
}

(function restoreCachedNycStations(){
  try{
    const raw=localStorage.getItem(NYC_ST_CACHE_KEY);
    if(!raw)return;
    const obj=JSON.parse(raw);
    if(!obj||!obj.ts||Date.now()-obj.ts>NYC_ST_CACHE_TTL||typeof obj.data!=='string')return;
    const parsed=obj.data.split('\n').filter(Boolean).map(r=>{
      const[c,n,a,o,k,mode,routes,gtfsId]=r.split('|');
      return{c,n,ll:[+a,+o],k,mode:mode||'subway',routes:routes||'',gtfsId:gtfsId||''};
    });
    if(parsed.length>=350){mergeNycStations(parsed);nycStationsLoaded=true}
  }catch{}
})();

const NYC_BORO_MAP={M:'Manhattan',Bk:'Brooklyn',Q:'Queens',Bx:'The Bronx',SI:'Staten Island'};
async function ensureAllNycStations(){
  if(nycStationsLoaded||nycStationsLoading)return;
  nycStationsLoading=true;
  try{
    const r=await fetch('https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000');
    if(r.ok){
      const rows=await r.json();
      if(Array.isArray(rows)&&rows.length>=300){
        const list=rows.map(x=>{
          const lat=Number(x.gtfs_latitude), lon=Number(x.gtfs_longitude);
          if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
          const boro=NYC_BORO_MAP[x.borough]||nycBorough([lat,lon]);
          const routes=String(x.daytime_routes||'').trim();
          const isSir=/\bSIR\b/i.test(routes)||x.division==='SIR';
          return{
            c:'S_'+(x.gtfs_stop_id||x.station_id||''),
            n:String(x.stop_name||'Subway Station').trim()+(isSir?' (SIR)':''),
            ll:[lat,lon],k:boro,mode:isSir?'rail':'subway',routes,gtfsId:String(x.gtfs_stop_id||'')
          };
        }).filter(Boolean);
        mergeNycStations(list);
        nycStationsLoaded=true;
        try{
          const data=NYC_STATIONS.map(s=>`${s.c}|${s.n}|${s.ll[0]}|${s.ll[1]}|${s.k}|${s.mode}|${s.routes}|${s.gtfsId}`).join('\n');
          localStorage.setItem(NYC_ST_CACHE_KEY,JSON.stringify({ts:Date.now(),count:NYC_STATIONS.length,data}));
        }catch{}
        if(typeof render==='function'&&typeof G!=='undefined'&&G)render();
      }
    }
  }catch{}finally{nycStationsLoading=false}
}

// =========================================================================
// Pipeline 1: Direct MTA Bus Time API (OneBusAway + SIRI StopMonitoring)
// Uses the user's MTA Bus Time key with fetch + automatic JSONP fallback!
// =========================================================================
function mtaJsonp(url,timeoutMs=6500){
  return new Promise((resolve,reject)=>{
    if(typeof document==='undefined')return reject(Error('no dom'));
    const cb='__mtaCb_'+Math.random().toString(36).slice(2,10);
    const sc=document.createElement('script');
    let done=false;
    const cleanup=()=>{
      if(done)return;done=true;
      clearTimeout(tm);
      try{delete window[cb]}catch{window[cb]=undefined}
      sc.remove();
    };
    const tm=setTimeout(()=>{cleanup();reject(Error('MTA Bus Time timeout'))},timeoutMs);
    window[cb]=data=>{cleanup();resolve(data)};
    sc.onerror=()=>{cleanup();reject(Error('MTA Bus Time script error'))};
    sc.src=url+(url.includes('?')?'&':'?')+'callback='+cb;
    document.head.appendChild(sc);
  });
}
async function mtaBusGetJson(url){
  try{
    const r=await fetchTimeout(url,{},4500);
    if(r.ok)return await r.json();
  }catch{}
  return mtaJsonp(url,6500);
}
async function fetchMtaBusDepartures(ll,fromMs){
  const key=getMtaBusKey();
  if(!key||!inNYC(ll))return[];
  try{
    const stopsUrl=`https://bustime.mta.info/api/where/stops-for-location.json?lat=${ll[0].toFixed(5)}&lon=${ll[1].toFixed(5)}&latSpan=0.0055&lonSpan=0.0075&key=${encodeURIComponent(key)}`;
    const sj=await mtaBusGetJson(stopsUrl);
    const rawStops=sj?.data?.stops||[];
    if(!rawStops.length)return[];
    const near=rawStops
      .filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon))
      .sort((a,b)=>km(ll,[a.lat,a.lon])-km(ll,[b.lat,b.lon]))
      .slice(0,4);
    const out=[];
    await Promise.all(near.map(async st=>{
      const ref=st.code||String(st.id||'').replace(/^MTA_/,'');
      if(!ref)return;
      const monUrl=`https://bustime.mta.info/api/siri/stop-monitoring.json?key=${encodeURIComponent(key)}&OperatorRef=MTA&MonitoringRef=${encodeURIComponent(ref)}&MaximumStopVisits=6&StopMonitoringDetailLevel=calls`;
      const mj=await mtaBusGetJson(monUrl).catch(()=>null);
      const visits=mj?.Siri?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit||[];
      for(const v of visits){
        const j=v?.MonitoredVehicleJourney;if(!j)continue;
        const call=j.MonitoredCall||{};
        const depStr=call.ExpectedDepartureTime||call.ExpectedArrivalTime||call.AimedDepartureTime||call.AimedArrivalTime;
        const depMs=depStr?Date.parse(depStr):0;
        if(!depMs||depMs<fromMs-30000)continue;
        const effDep=Math.max(depMs,fromMs+60000);
        const depIso=new Date(effDep).toISOString();
        const routeName=j.PublishedLineName||String(j.LineRef||'').split('_').pop()||'MTA Bus';
        const head=j.DestinationName||'Terminus';
        const onward=j.OnwardCalls?.OnwardCall||[];
        const nextStops=[];
        let prevT=effDep, prevLL=[st.lat,st.lon];
        for(let i=0;i<onward.length&&nextStops.length<18;i++){
          const oc=onward[i];
          const onName=oc.StopPointName;if(!onName||onName===st.name)continue;
          const tMs=Date.parse(oc.ExpectedArrivalTime||oc.AimedArrivalTime||'');
          const arrMs=(Number.isFinite(tMs)&&tMs>prevT)?tMs:(prevT+120000);
          prevT=arrMs;
          // Interpolate stop coords towards destination if SIRI omits onward lat/lon
          const dLat=j.DestinationLocation?.Latitude, dLon=j.DestinationLocation?.Longitude;
          const frac=(i+1)/(Math.min(onward.length,18)+1);
          const sLat=Number.isFinite(dLat)?(st.lat+(dLat-st.lat)*frac):(prevLL[0]+0.0012);
          const sLon=Number.isFinite(dLon)?(st.lon+(dLon-st.lon)*frac):(prevLL[1]+0.0012);
          prevLL=[sLat,sLon];
          const arrIso=new Date(arrMs).toISOString();
          nextStops.push({name:onName,lat:+sLat.toFixed(5),lon:+sLon.toFixed(5),arrival:arrIso,scheduledArrival:arrIso});
        }
        if(!nextStops.length&&Number.isFinite(j.DestinationLocation?.Latitude)){
          const dLL=[j.DestinationLocation.Latitude,j.DestinationLocation.Longitude];
          const estMin=Math.max(5,Math.round(km([st.lat,st.lon],dLL)/16*60));
          const arrIso=new Date(effDep+estMin*60000).toISOString();
          nextStops.push({name:head,lat:dLL[0],lon:dLL[1],arrival:arrIso,scheduledArrival:arrIso});
        }
        if(!nextStops.length)continue;
        out.push({
          tripId:`pub:MTABUS:${ref}:${j.FramedVehicleJourneyRef?.DatedVehicleJourneyRef||routeName}:${effDep}`,
          displayName:routeName,routeShortName:routeName,tripShortName:'',
          mode:'BUS',headsign:head,agencyName:'MTA Bus Time (Live)',realTime:true,
          place:{name:st.name,lat:st.lat,lon:st.lon,departure:depIso,scheduledDeparture:call.AimedDepartureTime||depIso},
          nextStops
        });
      }
    }));
    out.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
    return out.slice(0,18);
  }catch{return[]}
}

// =========================================================================
// Pipeline 2: Direct MTA GTFS-RT Subway / SIR / LIRR / MNR Protobuf Decoder
// + Published NYC Commuter Rail & Subway corridor fallback (ET)
// =========================================================================
const MTA_GTFSRT_FEEDS={
  '1234567S':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs',
  'ACE':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-ace',
  'BDFM':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-bdfm',
  'G':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-g',
  'JZ':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-jz',
  'L':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l',
  'NQRW':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-nqrw',
  'SIR':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-si',
  'LIRR':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/lirr%2Fgtfs-lirr',
  'MNR':'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/mnr%2Fgtfs-mnr'
};
// Minimal zero-dependency Protobuf wire reader for GTFS-RT FeedMessage -> TripUpdate -> StopTimeUpdate
function _pbReadVarint(b,p){
  let lo=0, hi=0, s=0;
  while(p.i<b.length){
    const c=b[p.i++];
    if(s<28)lo|=(c&127)<<s;else hi|=(c&127)<<(s-28);
    if(!(c&128))break;
    s+=7;
  }
  return hi*268435456+(lo>>>0);
}
function _pbSkip(b,p,wt){
  if(wt===0)_pbReadVarint(b,p);
  else if(wt===1)p.i+=8;
  else if(wt===2){const l=_pbReadVarint(b,p);p.i+=l}
  else if(wt===5)p.i+=4;
}
function _pbStr(b,s,e){return new TextDecoder().decode(b.subarray(s,e))}
function parseGtfsRtTripUpdates(buf){
  const b=new Uint8Array(buf), p={i:0}, out=[];
  while(p.i<b.length){
    const tag=_pbReadVarint(b,p), fn=tag>>>3, wt=tag&7;
    if(fn===2&&wt===2){
      const len=_pbReadVarint(b,p), end=p.i+len, ep={i:p.i};
      while(ep.i<end){
        const et=_pbReadVarint(b,ep), efn=et>>>3, ewt=et&7;
        if(efn===3&&ewt===2){
          const tl=_pbReadVarint(b,ep), tend=ep.i+tl, tp={i:ep.i};
          let tripId='', routeId='', stops=[];
          while(tp.i<tend){
            const tt=_pbReadVarint(b,tp), tfn=tt>>>3, twt=tt&7;
            if(tfn===1&&twt===2){
              const dl=_pbReadVarint(b,tp), dend=tp.i+dl, dp={i:tp.i};
              while(dp.i<dend){
                const dt=_pbReadVarint(b,dp), dfn=dt>>>3, dwt=dt&7;
                if(dfn===1&&dwt===2){const l=_pbReadVarint(b,dp);tripId=_pbStr(b,dp.i,dp.i+l);dp.i+=l}
                else if(dfn===5&&dwt===2){const l=_pbReadVarint(b,dp);routeId=_pbStr(b,dp.i,dp.i+l);dp.i+=l}
                else _pbSkip(b,dp,dwt);
              }
              tp.i=dend;
            }else if(tfn===2&&twt===2){
              const sl=_pbReadVarint(b,tp), send=tp.i+sl, sp={i:tp.i};
              let stopId='', arr=0, dep=0;
              while(sp.i<send){
                const st=_pbReadVarint(b,sp), sfn=st>>>3, swt=st&7;
                if((sfn===2||sfn===3)&&swt===2){
                  const el=_pbReadVarint(b,sp), eend=sp.i+el, xp={i:sp.i};
                  while(xp.i<eend){
                    const xt=_pbReadVarint(b,xp), xfn=xt>>>3, xwt=xt&7;
                    if(xfn===2&&xwt===0){const ts=_pbReadVarint(b,xp)*1000;if(sfn===2)arr=ts;else dep=ts}
                    else _pbSkip(b,xp,xwt);
                  }
                  sp.i=eend;
                }else if(sfn===4&&swt===2){const l=_pbReadVarint(b,sp);stopId=_pbStr(b,sp.i,sp.i+l);sp.i+=l}
                else _pbSkip(b,sp,swt);
              }
              if(stopId&&(arr||dep))stops.push({stopId,arr:arr||dep,dep:dep||arr});
              tp.i=send;
            }else _pbSkip(b,tp,twt);
          }
          if(routeId&&stops.length>=2)out.push({tripId,routeId,stops});
          ep.i=tend;
        }else _pbSkip(b,ep,ewt);
      }
      p.i=end;
    }else _pbSkip(b,p,wt);
  }
  return out;
}
function feedsForNycStation(st){
  const r=String(st?.routes||'').toUpperCase(), feeds=new Set();
  if(/\b(1|2|3|4|5|6|7|S)\b/.test(r))feeds.add('1234567S');
  if(/\b(A|C|E)\b/.test(r))feeds.add('ACE');
  if(/\b(B|D|F|M)\b/.test(r))feeds.add('BDFM');
  if(/\bG\b/.test(r))feeds.add('G');
  if(/\b(J|Z)\b/.test(r))feeds.add('JZ');
  if(/\bL\b/.test(r))feeds.add('L');
  if(/\b(N|Q|R|W)\b/.test(r))feeds.add('NQRW');
  if(/\bSIR\b/.test(r))feeds.add('SIR');
  if(/\bLIRR\b/.test(r))feeds.add('LIRR');
  if(/\bMNR\b/.test(r))feeds.add('MNR');
  return[...feeds];
}
async function fetchMtaRailGtfsRt(ll,kind,fromMs){
  const near=NYC_STATIONS.filter(s=>km(ll,s.ll)<=0.5&&(kind==='rail'?s.mode==='rail':s.mode==='subway'));
  if(!near.length)return[];
  const byGtfs=new Map();
  for(const s of NYC_STATIONS)if(s.gtfsId)byGtfs.set(s.gtfsId,s);
  const feedKeys=[...new Set(near.flatMap(feedsForNycStation))].slice(0,3);
  const wantIds=new Set(near.map(s=>s.gtfsId).filter(Boolean));
  if(!feedKeys.length||!wantIds.size)return[];
  const out=[];
  await Promise.all(feedKeys.map(async fk=>{
    const url=MTA_GTFSRT_FEEDS[fk];if(!url)return;
    try{
      const r=await fetchTimeout(url,{},4500);
      if(!r.ok)return;
      const updates=parseGtfsRtTripUpdates(await r.arrayBuffer());
      for(const u of updates){
        const idx=u.stops.findIndex(st=>wantIds.has(st.stopId.replace(/[NS]$/,'')));
        if(idx<0||idx>=u.stops.length-1)continue;
        const cur=u.stops[idx];
        if(cur.dep<fromMs+30000||cur.dep>fromMs+90*60000)continue;
        const orig=byGtfs.get(cur.stopId.replace(/[NS]$/,''));
        if(!orig)continue;
        const nextStops=[];
        for(let i=idx+1;i<u.stops.length;i++){
          const ns=byGtfs.get(u.stops[i].stopId.replace(/[NS]$/,''));
          if(!ns)continue;
          const iso=new Date(u.stops[i].arr).toISOString();
          nextStops.push({name:ns.n,lat:ns.ll[0],lon:ns.ll[1],arrival:iso,scheduledArrival:iso});
        }
        if(!nextStops.length)continue;
        const depIso=new Date(cur.dep).toISOString();
        out.push({
          tripId:`pub:MTART:${fk}:${u.tripId}:${cur.dep}`,
          displayName:u.routeId,routeShortName:u.routeId,tripShortName:'',
          mode:kind==='rail'?'RAIL':'SUBWAY',
          headsign:nextStops.at(-1).name,agencyName:'MTA Live GTFS-RT',realTime:true,
          place:{name:orig.n,lat:orig.ll[0],lon:orig.ll[1],departure:depIso,scheduledDeparture:depIso},
          nextStops
        });
      }
    }catch{}
  }));
  out.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  return out.slice(0,18);
}

// Published NYC commuter rail (LIRR, Metro-North, SIR) & Roosevelt Island Tram fallback (ET)
const NYC_ST_MAP=Object.fromEntries(NYC_STATIONS.map(s=>[s.c,s]));
const NYC_RAIL_CORRIDORS=[
  // LIRR within NYC
  {id:'lirr_main',name:'LIRR Main Line',agency:'MTA LIRR',mode:'RAIL',interval:15,off:4,startH:0,endH:23,
    stops:[['PENN',0],['WDSD',11],['LIRR_FH',16],['LIRR_KG',19],['LIRR_JAM',22],['LIRR_HOL',28],['LIRR_QV',32]]},
  {id:'lirr_gcm',name:'LIRR Grand Central',agency:'MTA LIRR',mode:'RAIL',interval:15,off:9,startH:5,endH:23,
    stops:[['LIRR_GCM',0],['WDSD',10],['LIRR_JAM',21],['LIRR_STA',27],['LIRR_LM',31],['LIRR_LAU',34],['LIRR_RSD',37]]},
  {id:'lirr_atl',name:'LIRR Atlantic Branch',agency:'MTA LIRR',mode:'RAIL',interval:15,off:2,startH:0,endH:23,
    stops:[['ATLA',0],['LIRR_NOS',5],['LIRR_ENY',10],['LIRR_JAM',20],['LIRR_FR',50]]},
  {id:'lirr_pw',name:'LIRR Port Washington',agency:'MTA LIRR',mode:'RAIL',interval:30,off:12,startH:5,endH:23,
    stops:[['PENN',0],['WDSD',11],['LIRR_MWP',16],['LIRR_FL',19],['LIRR_MH',22],['LIRR_BWY',24],['LIRR_AUB',26],['LIRR_BAY',29],['LIRR_DGL',32],['LIRR_LN',35]]},
  // Metro-North within NYC
  {id:'mnr_hud',name:'MNR Hudson Line',agency:'MTA Metro-North',mode:'RAIL',interval:25,off:6,startH:5,endH:23,
    stops:[['GCT',0],['MNR_125',10],['MNR_YKS',15],['MNR_MH',20],['MNR_UH',22],['MNR_MBH',25],['MNR_SD',28],['MNR_RVD',32]]},
  {id:'mnr_har',name:'MNR Harlem Line',agency:'MTA Metro-North',mode:'RAIL',interval:20,off:2,startH:5,endH:23,
    stops:[['GCT',0],['MNR_125',10],['MNR_MEL',15],['MNR_TRM',18],['MNR_FRD',21],['MNR_BOT',24],['MNR_WB',27],['MNR_WDL',30],['MNR_WKF',33]]},
  // Staten Island Railway (24/7)
  {id:'sir_all',name:'SIR',agency:'MTA Staten Island Railway',mode:'RAIL',interval:30,off:0,startH:0,endH:23,
    stops:[['STG',0],['SIR_TOM',2],['SIR_STP',4],['SIR_CLF',6],['SIR_GRS',9],['SIR_OLD',11],['SIR_DON',13],['SIR_JEF',15],['SIR_GRC',17],['SIR_NDP',19],['SIR_OAK',21],['SIR_BAY',23],['SIR_GRK',25],['SIR_ELT',27],['SIR_ANN',29],['SIR_HUG',31],['SIR_PRB',33],['SIR_PLP',35],['SIR_RMV',37],['SIR_ARK',39],['SIR_TOT',42]]},
  // Roosevelt Island Tramway (every 10 min)
  {id:'rioc_tram',name:'TRAM Roosevelt Island',agency:'RIOC Tramway',mode:'TRAM',interval:10,off:0,startH:6,endH:23,
    stops:[['TRAMM',0],['TRAMR',4]]}
];

function publishedNycRailNear(ll,kind,fromMs){
  const wantMode=kind==='rail'?'RAIL':'TRAM';
  const nearby=new Set();
  for(const s of NYC_STATIONS)if(km(ll,s.ll)<=0.6)nearby.add(s.c);
  if(!nearby.size)return[];
  const tzOff=tzOffsetMins('America/New_York',fromMs)*60000;
  const baseDay=new Date(fromMs+tzOff);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime()-tzOff, out=[];
  for(const cor of NYC_RAIL_CORRIDORS){
    if(cor.mode!==wantMode)continue;
    for(const dir of [1,-1]){
      const seq=dir===1?cor.stops:[...cor.stops].reverse().map(([c,m],_,arr)=>[c,arr[0][1]-m]);
      const idx=seq.findIndex(([c])=>nearby.has(c));
      if(idx<0||idx>=seq.length-1)continue;
      const [oCode,oOff]=seq[idx], oSt=NYC_ST_MAP[oCode], eSt=NYC_ST_MAP[seq.at(-1)[0]];
      if(!oSt||!eSt)continue;
      let picked=0;
      for(let d=0;d<=1&&picked<3;d++){
        const dStart=day0+d*86400000;
        for(let tMin=cor.startH*60+cor.off;tMin<=cor.endH*60+55&&picked<3;tMin+=cor.interval){
          const tripStart=dStart+tMin*60000, depMs=tripStart+oOff*60000;
          if(depMs<fromMs+60000||depMs>fromMs+4*3600000)continue;
          const depIso=new Date(depMs).toISOString(), nextStops=[];
          for(let k=idx+1;k<seq.length;k++){
            const [sc,sm]=seq[k], st=NYC_ST_MAP[sc];if(!st)continue;
            const arrMs=tripStart+sm*60000, arrIso=new Date(arrMs).toISOString();
            nextStops.push({name:st.n,lat:st.ll[0],lon:st.ll[1],arrival:arrIso,scheduledArrival:arrIso});
          }
          if(!nextStops.length)continue;
          out.push({
            tripId:`pub:NYCR:${cor.id}:${dir}:${depMs}`,
            displayName:cor.name,routeShortName:cor.name,tripShortName:'',
            mode:cor.mode,headsign:eSt.n,agencyName:cor.agency+' (Published)',realTime:false,
            place:{name:oSt.n,lat:oSt.ll[0],lon:oSt.ll[1],departure:depIso,scheduledDeparture:depIso},
            nextStops
          });
          picked++;
        }
      }
    }
  }
  out.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  return out;
}

// =========================================================================
// Exact Home Game Rules — MEDIUM Size Format (from Spreadsheet)
// 72 Questions Total:
//   Matching (20) + Measuring (21) + Thermometer (3) + Radar (10) + Tentacle (4) + Photo (14)
// =========================================================================
const NYC_CATS={
  Matching:['Is your nearest … the same as my nearest …? Yes or no.',5,3,1],
  Measuring:['Compared to me, are you closer to or further from …?',5,3,1],
  Thermometer:['I just travelled (at least) … Am I hotter or colder?',5,2,1],
  Radar:['Are you within … of me? Yes or no.',5,2,1],
  Tentacle:['Of all the … within 1 mi (1.6 km) of me, which are you closest to?',5,4,2],
  Photo:['Send a photo of … (Medium Game: 10 min)',10,1,1]
};

const NYC_Q=[];
const NYC_RULE={};
function initNycQuestions(){
  if(NYC_Q.length)return;
  const addN=(cat,label,note,ans,extra)=>{
    const id='NYC:'+cat+':'+label;
    const obj={id,cat,label,note,ans,nyc:true,...extra};
    NYC_Q.push(obj);
    NYC_RULE[id]=obj;
  };
  const ACTIVE=typeof ACTIVE_OSM!=='undefined'?ACTIVE_OSM:'["disused"!="yes"]["abandoned"!="yes"]["construction"!="yes"]';

  // ---- 1. MATCHING (20 questions — Draw 3, Pick 1, 5 min) ----
  addN('Matching','Commercial Airport','Active commercial airports inside NYC (JFK, LaGuardia).',
    same(async ll=>nearestNycAirport(ll).ap.c),{nycInstant:'airport'});
  addN('Matching','Transit Line','Ask while riding. Yes only if your subway, train, bus, or ferry stops at the hider’s station/landing.',
    async({h,ride,rideStops})=>{
      const z=G?.zone, target=z?.ll||h;
      if(!ride)return'No';
      if(Array.isArray(rideStops)&&rideStops.length){
        if(rideStops.some(pt=>km(pt,target)<=0.45))return'Yes';
      }
      if(String(ride).startsWith('osm:'))return'No';
      if(String(ride).startsWith('pub:')){
        const parts=String(ride).split(':');
        if(parts[1]==='NYCR'){
          const cor=NYC_RAIL_CORRIDORS.find(x=>x.id===parts[2]);
          const pts=(cor?.stops||[]).map(([c])=>NYC_ST_MAP[c]).filter(Boolean);
          return pts.some(x=>km(x.ll,target)<=0.45)?'Yes':'No';
        }
        if(parts[1]==='NYC'){
          const cor=NYC_FERRY_CORRIDORS.find(x=>x.id===parts[2]);
          const pts=(cor?.stops||[]).map(([c])=>NYC_PORT_MAP[c]).filter(Boolean);
          return pts.some(x=>km(x.ll,target)<=0.5)?'Yes':'No';
        }
        return'No';
      }
      const stops=(await trip(ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
      return stops.some(x=>km([x.lat,x.lon],target)<=0.45)?'Yes':'No';
    },{riding:true,isTransitLine:true});
  addN('Matching','Station’s Name Length','Nearest NYC subway/rail station name length (characters including spaces/hyphens).',
    same(async ll=>nycStation(ll).n.length),{nycInstant:'station_len'});
  addN('Matching','Street or Path','Ends when its name changes, or at an intersection if unnamed.',
    same(async ll=>{const x=closest(ll,await osm(`way(around:250,${ll})["highway"];out geom;`));return x?x.el.tags?.name||x.el.id:'none'}));
  addN('Matching','1st Admin (State)','US State (New York inside NYC municipal limits).',
    same(async ll=>inNYC(ll)?'New York':'Outside NYC'),{nycInstant:'state'});
  addN('Matching','2nd Admin (County)','NYC County (New York, Kings, Queens, Bronx, or Richmond County).',
    same(async ll=>nycCounty(ll)),{nycInstant:'county'});
  addN('Matching','3rd Admin (Municipality | City | Town)','Municipality (New York City inside municipal limits).',
    same(async ll=>inNYC(ll)?'New York City':'Outside NYC'),{nycInstant:'muni'});
  addN('Matching','4th Admin (Borough)','NYC Borough (Manhattan, Brooklyn, Queens, The Bronx, or Staten Island).',
    same(async ll=>nycBorough(ll)),{nycInstant:'borough'});
  addN('Matching','Mountain','Nearest named hill or peak.',
    same(async ll=>key(await nearest(ll,'["natural"="peak"]["name"]'+ACTIVE))),{placeLabel:'Mountain'});
  addN('Matching','Landmass','Island or mainland landmass (Manhattan Island, Long Island, Staten Island, Bronx Mainland, Roosevelt Island, Governors Island, City Island).',
    same(async ll=>nycLandmass(ll)),{nycInstant:'landmass'});
  addN('Matching','Park','Nearest public park.',
    same(async ll=>key(await nearest(ll,'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE))),{placeLabel:'Park'});
  addN('Matching','Amusement Park','Nearest amusement or theme park (e.g. Luna Park / Coney Island).',
    same(async ll=>key(await nearest(ll,'["tourism"="theme_park"]'+ACTIVE))),{placeLabel:'Amusement park'});
  addN('Matching','Zoo','Nearest zoo (Bronx Zoo, Central Park Zoo, Prospect Park Zoo, Queens Zoo, Staten Island Zoo).',
    same(async ll=>key(await nearest(ll,'["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE))),{placeLabel:'Zoo'});
  addN('Matching','Aquarium','Nearest aquarium (New York Aquarium).',
    same(async ll=>key(await nearest(ll,'["tourism"="aquarium"]'+ACTIVE))),{placeLabel:'Aquarium'});
  addN('Matching','Golf Course','Nearest outdoor golf course.',
    same(async ll=>key(await nearest(ll,'["leisure"="golf_course"]["golf"!="miniature"]'+ACTIVE))),{placeLabel:'Golf course'});
  addN('Matching','Museum','Nearest museum.',
    same(async ll=>key(await nearest(ll,'["tourism"="museum"]'+ACTIVE))),{placeLabel:'Museum'});
  addN('Matching','Movie Theatre','Nearest movie theatre / cinema.',
    same(async ll=>key(await nearest(ll,'["amenity"="cinema"]'+ACTIVE))),{placeLabel:'Movie theatre'});
  addN('Matching','Hospital','Nearest hospital.',
    same(async ll=>key(await nearest(ll,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE))),{placeLabel:'Hospital'});
  addN('Matching','Library','Nearest public library (NYPL / BPL / QPL).',
    same(async ll=>key(await nearest(ll,'["amenity"="library"]'+ACTIVE))),{placeLabel:'Library'});
  addN('Matching','Foreign Consulate','Nearest foreign consulate (excludes honorary consulates).',
    same(async ll=>key(await nearest(ll,'["diplomatic"~"consulate"]["consulate"!~"honorary"]'+ACTIVE))),{placeLabel:'Foreign consulate'});

  // ---- 2. MEASURING (21 questions — Draw 3, Pick 1, 5 min) ----
  addN('Measuring','A Commercial Airport','Distance to nearest NYC commercial airport (JFK or LGA).',
    closer(async ll=>nearestNycAirport(ll).d),{nycInstant:'airport_meas'});
  addN('Measuring','A High Speed Train Line','Distance to Amtrak Northeast Corridor (Acela) high-speed track.',
    closer(async ll=>distToLines(ll,NYC_NEC_HIGHSPEED)),{nycInstant:'nec_meas'});
  addN('Measuring','A Rail Station','Distance to nearest active Subway, SIR, LIRR, or Metro-North station.',
    closer(async ll=>km(ll,nycStation(ll).ll)),{nycInstant:'railst_meas'});
  addN('Measuring','An International Border','Distance to the US–Canada international border.',
    closer(async ll=>distToLines(ll,NYC_INTL_BORDER)),{nycInstant:'intl_border'});
  addN('Measuring','A 1st Admin Border (State)','Distance to the New York–New Jersey state border.',
    closer(async ll=>distToLines(ll,NYC_STATE_BORDER)),{nycInstant:'state_border'});
  addN('Measuring','A 2nd Admin Border (County)','Distance to nearest NYC county border.',
    closer(async ll=>distToLines(ll,NYC_COUNTY_BORDERS)),{nycInstant:'county_border'});
  addN('Measuring','4th Admin Border (Borough)','Distance to nearest NYC borough boundary.',
    closer(async ll=>distToLines(ll,NYC_COUNTY_BORDERS)),{nycInstant:'borough_border'});
  addN('Measuring','Sea Level','Compares altitude above sea level (Open-Meteo elevation).',
    async({h,s})=>{const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);return Math.abs(j.elevation[0])<Math.abs(j.elevation[1])?'Closer':'Further'});
  addN('Measuring','A Body of Water','Distance to nearest named river, bay, lake, or reservoir.',
    closer(async ll=>(await nearest(ll,MEAS_LINES['Body of water'],'geom','way')).d),{measLabel:'Body of water'});
  addN('Measuring','A Coastline','Distance to NYC shoreline / tidal waterfront.',
    closer(async ll=>distToLines(ll,NYC_COAST_LINES)),{nycInstant:'coastline'});
  addN('Measuring','A Mountain','Distance to nearest named hill or peak.',
    closer(async ll=>(await nearest(ll,'["natural"="peak"]["name"]'+ACTIVE)).d),{measFilter:'["natural"="peak"]["name"]'+ACTIVE});
  addN('Measuring','A Park','Distance to nearest public park.',
    closer(async ll=>(await nearest(ll,'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE)).d),{measFilter:'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE});
  addN('Measuring','Amusement Park','Distance to nearest amusement / theme park.',
    closer(async ll=>(await nearest(ll,'["tourism"="theme_park"]'+ACTIVE)).d),{measFilter:'["tourism"="theme_park"]'+ACTIVE});
  addN('Measuring','Zoo','Distance to nearest zoo.',
    closer(async ll=>(await nearest(ll,'["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE)).d),{measFilter:'["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE});
  addN('Measuring','Aquarium','Distance to nearest aquarium.',
    closer(async ll=>(await nearest(ll,'["tourism"="aquarium"]'+ACTIVE)).d),{measFilter:'["tourism"="aquarium"]'+ACTIVE});
  addN('Measuring','Golf Course','Distance to nearest outdoor golf course.',
    closer(async ll=>(await nearest(ll,'["leisure"="golf_course"]["golf"!="miniature"]'+ACTIVE)).d),{measFilter:'["leisure"="golf_course"]["golf"!="miniature"]'+ACTIVE});
  addN('Measuring','Museum','Distance to nearest museum.',
    closer(async ll=>(await nearest(ll,'["tourism"="museum"]'+ACTIVE)).d),{measFilter:'["tourism"="museum"]'+ACTIVE});
  addN('Measuring','Movie Theatre','Distance to nearest movie theatre.',
    closer(async ll=>(await nearest(ll,'["amenity"="cinema"]'+ACTIVE)).d),{measFilter:'["amenity"="cinema"]'+ACTIVE});
  addN('Measuring','Hospital','Distance to nearest hospital.',
    closer(async ll=>(await nearest(ll,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE)).d),{measFilter:'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE});
  addN('Measuring','Library','Distance to nearest public library.',
    closer(async ll=>(await nearest(ll,'["amenity"="library"]'+ACTIVE)).d),{measFilter:'["amenity"="library"]'+ACTIVE});
  addN('Measuring','Foreign Consulate','Distance to nearest foreign consulate.',
    closer(async ll=>(await nearest(ll,'["diplomatic"~"consulate"]["consulate"!~"honorary"]'+ACTIVE)).d),{measFilter:'["diplomatic"~"consulate"]["consulate"!~"honorary"]'+ACTIVE});

  // ---- 3. THERMOMETER (3 Medium questions — Draw 2, Pick 1, 5 min) ----
  for(const[m,lbl]of[[0.805,'0.5 mi (805 m)'],[4.828,'3 mi (4.8 km)'],[16.093,'10 mi (16 km)']])
    addN('Thermometer',lbl,'Travel this far in a straight line, then ask hotter or colder.',null,{m,isTherm:true});

  // ---- 4. RADAR (10 questions — Draw 2, Pick 1, 5 min) ----
  for(const[r,lbl]of[[0.402,'0.25 mi (402 m)'],[0.805,'0.50 mi (805 m)'],[1.609,'1 mi (1.6 km)'],[4.828,'3 mi (4.8 km)'],[8.047,'5 mi (8.0 km)'],[16.093,'10 mi (16.0 km)'],[40.234,'25 mi (40.0 km)'],[80.467,'50 mi (80.5 km)'],[160.934,'100 mi (160.9 km)']])
    addN('Radar',lbl,'Checks the hider’s exact spot.',null,{r,isRadar:true});
  addN('Radar','Choose','Any distance you like (km).',null,{r:0,isRadar:true});

  // ---- 5. TENTACLES (4 Medium & Up questions — Draw 4, Pick 2, 5 min) ----
  const nycTents=[
    ['Museums',1.609,'1 mi (1.6 km)','["tourism"="museum"]'+ACTIVE],
    ['Libraries',1.609,'1 mi (1.6 km)','["amenity"="library"]'+ACTIVE],
    ['Movie Theatres',1.609,'1 mi (1.6 km)','["amenity"="cinema"]'+ACTIVE],
    ['Hospitals',1.609,'1 mi (1.6 km)','["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE]
  ];
  for(const[label,range,rLbl,filter]of nycTents){
    addN('Tentacle',`${label} within ${rLbl}`,'Medium & Up: Both players must be within 1 mi (1.6 km). Draw 4, Pick 2.',
      async({h,s})=>{
        if(km(h,s)>range)return'Not within range';
        const x=closest(h,await osm(`nwr(around:${Math.round(range*1000)},${s})${filter};out center;`));
        return x?(x.el.tags?.name||'an unnamed one').split(':')[0]:'None in range';
      },{isTentacle:true,tentRange:range,tentFilter:filter});
  }

  // ---- 6. PHOTOS (14 Medium questions — 6 All Games + 8 Medium & Up, 10 min, Draw 1) ----
  [
    ['A Tree','Must include the entire tree (Street View).'],
    ['The Sky','Point directly up at the sky from your hiding spot (Street View sky).'],
    ['You','Selfie mode / street-level perspective from your spot.'],
    ['Widest Street','Must include both sides of the street (Street View).'],
    ['Tallest structure in your sightline','Top and both sides, top in the upper 1/3rd of frame (Street View).'],
    ['Any building visible from station','Directly outside station entrance: roof, both sides, top in upper 1/3rd (Street View).'],
    ['Tallest building visible from station','Directly outside station entrance: roof, both sides, top in upper 1/3rd (Street View).'],
    ['Trace Nearest Street / Path','Intersection to intersection, north up (auto-generated in-game or upload).',{trace:'street'}],
    ['Two Buildings','Must include 5’×5’ section with three distinct elements (Street View).'],
    ['Restaurant Interior','No zoom, taken from outside through window (Street View).'],
    ['Train Platform','Must include 5’×5’ section with three distinct elements (Street View / station view).'],
    ['Park','No zoom, perpendicular to ground, 5’ away from any obstruction (Street View).'],
    ['Grocery Store Aisle','No zoom, stand at end of aisle / bodega interior view.'],
    ['Place of Worship','Must include 5’×5’ section with three distinct elements (Street View).']
  ].forEach(([label,note,extra])=>addN('Photo',label,note,null,{isPhoto:true,...extra}));
}

// =========================================================================
// Exact Home Game 100-Card Deck — MEDIUM Size Format (from Spreadsheet)
// 55 Time Bonuses (Medium: 25×3m, 15×6m, 10×9m, 3×12m, 2×18m)
// + 21 Power Ups (4×Randomize, 4×Veto, 2×Duplicate, 1×Move [20m], 4×D1D2, 4×D2D3, 2×Expand+1D1)
// + 24 Curses (Medium scale values, all 24 browser-enforced!)
// =========================================================================
const NYC_CURSES=[
  ['Zoologist',{cards:1},'Seekers must verify within 150 m of a mapped zoo, aquarium, park, or nature reserve before asking another question.',{block:'ask',osmCurse:{filter:'[~"^(tourism|leisure|natural)$"~"^(zoo|aquarium|park|nature_reserve|wood|water)$"]',rad:150,label:'zoo, aquarium, park, or nature reserve'}}],
  ['Unguided Tourist',{off:1},'Medium: Hider picks a spot within 500 ft (152 m) and sends a Street View photo; walk within 40 m before using transit or asking.',{block:'both',tourist:1,touristR:0.152}],
  ['Endless Tumble',{die:[5,6]},'Roll a die and land a 5 or 6 before asking another question (3 min cooldown on miss).',{block:'ask',tumble:1}],
  ['Hidden Hangman',{cards:2},'Beat the Hider at 5-letter Hangman before asking or boarding (7 wrong = 10 min wait; clears after 3 losses).',{block:'both',hangman:1}],
  ['Overflowing Chalice',{cards:1},'For the next 3 questions Seekers ask, Hider draws 1 extra card (keeps normal amount).',{chalice:3}],
  ['Mediocre Travel Agent',{off:1},'Medium: Hider picks a spot within 0.25 mi (402 m) further from Hider; walk within 50 m and stay 5 min before asking.',{block:'ask',mta:1,mtaR:0.402,mtaMins:5}],
  ['Luxury Car',{cards:1},'Seekers must verify within 150 m of a mapped hotel, car dealership, or parking facility before asking another question.',{block:'ask',osmCurse:{filter:'[~"^(tourism|shop|amenity)$"~"^(hotel|car|parking)$"]',rad:150,label:'hotel, car dealership, or parking'}}],
  ['U-Turn',{wrongWay:1},'Medium: Seekers must disembark current transit at the very next stop (serviced within 30 min).',{uturn:1}],
  ['Bridge Troll',{farFromHider:1.5},'Medium: Seekers must ask their next question from under / within 80 m of a mapped bridge (Cost: Seeker ≥ 1.5 km away).',{block:'ask',bridge:1}],
  ['Water Weight',{nearWater:300},'Medium: Walk speed 3.0 km/h; verify within 100 m of a shop/fountain to acquire 2 L of water (or forfeit for +45 min bonus).',{block:'ask',slowWalk:3.0,osmCurse:{filter:'[~"^(shop|amenity)$"~"^(convenience|supermarket|drinking_water|vending_machine)$"]',rad:100,label:'bodega, supermarket, or water fountain'},lemonDrop:45}],
  ['Jammed Door',{cards:2},'Medium: For 1 hour, roll 2d6 before boarding any subway, bus, train, or ferry; under 7 blocks boarding for 10 min.',{mins:60,jamMins:10}],
  ['Cairn',{cards:1},'Seekers must verify within 150 m of a mapped park, monument, plaza, or viewpoint before asking another question.',{block:'ask',osmCurse:{filter:'[~"^(leisure|tourism|historic|place)$"~"^(park|viewpoint|monument|memorial|square)$"]',rad:150,label:'park, monument, plaza, or viewpoint'}}],
  ['Urban Explorer',{cards:2},'For the rest of the run, Seekers cannot ask questions while on transit or within 150 m of a transit station.',{urban:1}],
  ['Impressionable Consumer',{free:1},'Seekers must travel ≥ 100 ft (30 m) and verify within 100 m of a mapped shop, mall, or deli before asking.',{block:'ask',osmCurse:{filter:'[~"^(shop|amenity)$"~"^(convenience|department_store|mall|supermarket|clothes|bakery)$"]',rad:100,minTravelKm:0.03,label:'shop, mall, or deli'}}],
  ['Egg Partner',{cards:2},'Medium: For 40 min, fragile egg caps walking speed at 3.0 km/h and cancelling rides early triggers a 10 min freeze (or drop egg for +45 min Hider bonus).',{egg:1,mins:40,lemonDrop:45}],
  ['Distant Cuisine',{off:1},'Seekers must verify within 100 m of a mapped restaurant, café, or diner before asking another question.',{block:'ask',osmCurse:{filter:'["amenity"~"^(restaurant|cafe|fast_food)$"]',rad:100,label:'restaurant or café'}}],
  ['Right Turn',{cards:1},'Medium: For 40 minutes, Seekers can only turn right at street intersections (180° allowed at dead ends).',{mins:40,rightTurn:1}],
  ['Labyrinth',{die:[1,3,5]},'Medium: For 20 minutes, roll a die at every street junction to pick which street direction to walk next.',{mins:20,fog:1}],
  ['Bird Guide',{cards:1},'Seekers must verify within 150 m of a mapped park, garden, or body of water before asking another question.',{block:'ask',osmCurse:{filter:'[~"^(leisure|natural|waterway)$"~"^(park|garden|water|river|stream)$"]',rad:150,label:'park, garden, or body of water'}}],
  ['Spotty Memory',{bonus:1},'Roll a die to disable 1 question category until a question is asked, then re-rolls a new disabled category for the rest of the run.',{spotty:1}],
  ['Drained Brain',{hand:1},'Permanently ban 3 seeker questions from different categories for the rest of the run.',{ban:1}],
  ['Ransom Note',{cards:1},'Before asking their next question, Seekers must unscramble a 6-letter NYC transit word (3 min cooldown after 3 misses).',{block:'ask',nycRansom:1}],
  ['Lemon Phylactery',{power:1},'Medium: Seekers must verify within 100 m of a bodega, supermarket, or grocery store before asking (or forfeit for +45 min Hider bonus).',{block:'ask',osmCurse:{filter:'["shop"~"^(convenience|supermarket|greengrocer)$"]',rad:100,label:'bodega, supermarket, or grocery'},lemonDrop:45}],
  ['Gambler’s Feet',{die:[2,4,6]},'Medium: For 40 minutes, roll 1 die before walking; caps each walk to 50 m × roll.',{mins:40}]
];

const NYC_RANSOM_WORDS=['SUBWAY','QUEENS','HARLEM','HUDSON','STATEN','BOWERY','FULTON','PELHAM','INWOOD','HOLLIS','LINDEN','JEROME','DEKALB','BERGEN','NASSAU','CHURCH','PRINCE','SPRING','RECTOR','MORRIS','CORONA','SUTTON','MURRAY','MYRTLE'];

function newNycDeck(){
  const d=[], add=(n,c)=>{while(n--)d.push({...c})};
  // Exact 55 Time Bonuses (Medium values from spreadsheet: 25×3m, 15×6m, 10×9m, 3×12m, 2×18m)
  for(const[n,v]of[[25,3],[15,6],[10,9],[3,12],[2,18]])add(n,{k:'bonus',v});
  // Exact 21 Power Ups from spreadsheet
  add(4,{k:'random'});add(4,{k:'veto'});add(2,{k:'dup'});add(1,{k:'move'});
  add(4,{k:'swap',v:1});add(4,{k:'swap',v:2});add(2,{k:'expand',v:1});
  // Exact 24 Medium Home Game Curses
  NYC_CURSES.forEach(c=>add(1,{k:'curse',v:c[0]}));
  return shuffle(d);
}
