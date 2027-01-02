// Connect 4 Across America — Western US Map, Airports, Live Flights, OSRM Driving, Uber/Rental & Western Amtrak
// Strictly the 22 contiguous US states west of the Mississippi River (+ Chicago ORD/CHI kickoff gateway).

const C4_START_BUDGET = 5000;
const C4_VETOES_PER_TEAM = 2;
const C4_CAPITOL_RADIUS_KM = 0.65; // ~0.4 mi around the State Capitol building to draw/claim

// =========================================================================
// 22 Contiguous US States West of the Mississippi River
// Each has exact State Capitol coordinates, timezone, state cultural data
// (for online challenges), and clean geographic boundary polygons ([lat, lon]).
// =========================================================================
const C4_STATES = [
  {code:'WA',name:'Washington',capital:'Olympia',capitolName:'Washington State Capitol',capitolLL:[47.0358,-122.9050],tz:'America/Los_Angeles',
    stateSong:'Washington, My Home',stateDish:'Cedar-Plank Pacific Salmon',stateDessert:'Apple Crisp',paperWord:'CEDAR',
    museumFacts:[
      ['What is the capital city of Washington?','Olympia',['Seattle','Spokane','Tacoma']],
      ['Which volcano is the highest peak in Washington?','Mount Rainier',['Mount Hood','Mount Shasta','Mount Whitney']],
      ['Washington produces more of which fruit than any other US state?','Apples',['Oranges','Peaches','Cherries']]
    ],
    poly:[[49.00,-124.73],[49.00,-117.04],[46.00,-116.92],[46.00,-118.99],[45.55,-122.68],[46.26,-124.08],[47.90,-124.68],[48.38,-124.73],[48.12,-122.75],[49.00,-122.76]]},
  {code:'OR',name:'Oregon',capital:'Salem',capitolName:'Oregon State Capitol',capitolLL:[44.9384,-123.0301],tz:'America/Los_Angeles',
    stateSong:'Oregon, My Oregon',stateDish:'Dungeness Crab Roll',stateDessert:'Marionberry Pie',paperWord:'PINES',
    museumFacts:[
      ['What is the deepest lake in the United States, located in Oregon?','Crater Lake',['Lake Tahoe','Flathead Lake','Lake Pend Oreille']],
      ['Which river forms most of the northern border of Oregon?','Columbia River',['Snake River','Colorado River','Missouri River']],
      ['What is the capital of Oregon?','Salem',['Portland','Eugene','Bend']]
    ],
    poly:[[46.26,-124.08],[45.55,-122.68],[46.00,-118.99],[46.00,-116.92],[45.55,-116.47],[44.20,-117.20],[42.00,-117.03],[42.00,-124.21],[43.35,-124.40],[45.00,-124.02]]},
  {code:'CA',name:'California',capital:'Sacramento',capitolName:'California State Capitol',capitolLL:[38.5766,-121.4936],tz:'America/Los_Angeles',
    stateSong:'I Love You, California',stateDish:'Mission Burrito & Tri-Tip',stateDessert:'Sourdough Bread Pudding',paperWord:'COAST',
    museumFacts:[
      ['Which city is the state capital of California?','Sacramento',['San Francisco','Los Angeles','San Jose']],
      ['What is the highest mountain in the contiguous United States?','Mount Whitney',['Mount Rainier','Pikes Peak','Mount Elbert']],
      ['Which national park in California is famous for El Capitan and Half Dome?','Yosemite',['Sequoia','Joshua Tree','Redwood']]
    ],
    poly:[[42.00,-124.21],[42.00,-120.00],[39.00,-120.00],[35.00,-114.63],[32.72,-114.62],[32.53,-117.12],[34.05,-119.15],[34.45,-120.47],[36.60,-121.90],[37.80,-122.52],[40.44,-124.41]]},
  {code:'ID',name:'Idaho',capital:'Boise',capitolName:'Idaho State Capitol',capitolLL:[43.6177,-116.1997],tz:'America/Boise',
    stateSong:'Here We Have Idaho',stateDish:'Finger Steaks & Idaho Potatoes',stateDessert:'Huckleberry Cobbler',paperWord:'SPUDS',
    museumFacts:[
      ['What is the capital city of Idaho?','Boise',['Idaho Falls','Pocatello','Coeur d’Alene']],
      ['Which deep gorge along the Idaho–Oregon border is deeper than the Grand Canyon?','Hells Canyon',['Royal Gorge','Black Canyon','Glen Canyon']],
      ['What is Idaho’s official nickname?','The Gem State',['The Silver State','The Treasure State','The Equality State']]
    ],
    poly:[[49.00,-117.04],[49.00,-116.05],[47.98,-116.05],[47.25,-115.30],[46.60,-114.32],[45.55,-114.50],[44.45,-113.00],[44.50,-111.05],[42.00,-111.05],[42.00,-117.03],[44.20,-117.20],[45.55,-116.47],[46.00,-116.92]]},
  {code:'NV',name:'Nevada',capital:'Carson City',capitolName:'Nevada State Capitol',capitolLL:[39.1640,-119.7662],tz:'America/Los_Angeles',
    stateSong:'Home Means Nevada',stateDish:'Basque Lamb Stew',stateDessert:'Basque Burnt Cheesecake',paperWord:'BASIN',
    museumFacts:[
      ['What is the capital of Nevada?','Carson City',['Reno','Las Vegas','Henderson']],
      ['Which famous dam sits on the Nevada–Arizona border?','Hoover Dam',['Glen Canyon Dam','Grand Coulee Dam','Oroville Dam']],
      ['What is Nevada’s official state nickname?','The Silver State',['The Golden State','The Copper State','The Beehive State']]
    ],
    poly:[[42.00,-120.00],[42.00,-114.04],[37.00,-114.04],[36.02,-114.74],[35.00,-114.63],[39.00,-120.00]]},
  {code:'MT',name:'Montana',capital:'Helena',capitolName:'Montana State Capitol',capitolLL:[46.5857,-112.0184],tz:'America/Denver',
    stateSong:'Montana',stateDish:'Bison Burger',stateDessert:'Flathead Cherry Pie',paperWord:'PEAKS',
    museumFacts:[
      ['What is the capital city of Montana?','Helena',['Billings','Bozeman','Missoula']],
      ['Which famous scenic highway runs through Glacier National Park?','Going-to-the-Sun Road',['Beartooth Highway','Million Dollar Highway','Tioga Pass']],
      ['What is Montana’s official nickname?','The Treasure State',['The Cowboy State','The Mountain State','The Frontier State']]
    ],
    poly:[[49.00,-116.05],[49.00,-104.05],[45.00,-104.05],[45.00,-111.05],[44.50,-111.05],[44.45,-113.00],[45.55,-114.50],[46.60,-114.32],[47.25,-115.30],[47.98,-116.05]]},
  {code:'WY',name:'Wyoming',capital:'Cheyenne',capitolName:'Wyoming State Capitol',capitolLL:[41.1403,-104.8202],tz:'America/Denver',
    stateSong:'Wyoming',stateDish:'Elk Chili',stateDessert:'Chokecherry Cobbler',paperWord:'TETON',
    museumFacts:[
      ['What is the capital of Wyoming?','Cheyenne',['Casper','Laramie','Jackson']],
      ['Which national park in Wyoming was the world’s first national park (1872)?','Yellowstone',['Grand Teton','Glacier','Yosemite']],
      ['Wyoming is known as “The Equality State” because it was first to grant what?','Women’s suffrage',['Free public transit','Universal healthcare','State income tax']]
    ],
    poly:[[45.00,-111.05],[45.00,-104.05],[41.00,-104.05],[41.00,-111.05]]},
  {code:'UT',name:'Utah',capital:'Salt Lake City',capitolName:'Utah State Capitol',capitolLL:[40.7774,-111.8882],tz:'America/Denver',
    stateSong:'Utah… This Is The Place',stateDish:'Pastrami Burger & Fry Sauce',stateDessert:'Green Jell-O Salad',paperWord:'ARCHS',
    museumFacts:[
      ['Which historic 1869 railroad event happened at Promontory Summit, Utah?','Completion of the First Transcontinental Railroad',['First Amtrak trip','Invention of the diesel locomotive','Opening of the Moffat Tunnel']],
      ['How many national parks ("The Mighty 5") are located in Utah?','5',['3','4','7']],
      ['What is Utah’s state nickname?','The Beehive State',['The Canyon State','The Desert State','The Silver State']]
    ],
    poly:[[42.00,-114.04],[42.00,-111.05],[41.00,-111.05],[41.00,-109.05],[37.00,-109.05],[37.00,-114.04]]},
  {code:'AZ',name:'Arizona',capital:'Phoenix',capitolName:'Arizona State Capitol',capitolLL:[33.4481,-112.0970],tz:'America/Phoenix',
    stateSong:'Arizona March Song',stateDish:'Sonoran Hot Dog',stateDessert:'Prickly Pear Sorbet',paperWord:'CACTI',
    museumFacts:[
      ['Which river carved the Grand Canyon in northern Arizona?','Colorado River',['Rio Grande','Gila River','Snake River']],
      ['Most of Arizona (outside the Navajo Nation) does not observe what?','Daylight Saving Time',['Mountain Standard Time','Leap Years','Federal Holidays']],
      ['What is the capital and largest city of Arizona?','Phoenix',['Tucson','Flagstaff','Sedona']]
    ],
    poly:[[37.00,-114.04],[37.00,-109.05],[31.33,-109.05],[31.33,-111.07],[32.49,-114.81],[35.00,-114.63],[36.02,-114.74]]},
  {code:'CO',name:'Colorado',capital:'Denver',capitolName:'Colorado State Capitol',capitolLL:[39.7393,-104.9849],tz:'America/Denver',
    stateSong:'Where the Columbines Grow',stateDish:'Pork Green Chili',stateDessert:'Palisade Peach Cobbler',paperWord:'ASPEN',
    museumFacts:[
      ['Why is Colorado nicknamed the "Centennial State"?','It joined the US in 1876, 100 years after 1776',['It has 100 mountain peaks','It was founded by 100 settlers','It spans 100 miles north to south']],
      ['Which step on the Colorado State Capitol sits exactly one mile above sea level?','The 13th/15th west step (5,280 ft)',['The roof dome','The basement floor','The north gate']],
      ['What is the highest peak in Colorado and the entire Rocky Mountains?','Mount Elbert',['Pikes Peak','Longs Peak','Mount Evans']]
    ],
    poly:[[41.00,-109.05],[41.00,-102.05],[37.00,-102.05],[37.00,-109.05]]},
  {code:'NM',name:'New Mexico',capital:'Santa Fe',capitolName:'New Mexico State Capitol (The Roundhouse)',capitolLL:[35.6824,-105.9396],tz:'America/Denver',
    stateSong:'O Fair New Mexico',stateDish:'Hatch Green Chile Enchiladas',stateDessert:'Biscochitos',paperWord:'CHILE',
    museumFacts:[
      ['What is the highest-elevation state capital in the United States?','Santa Fe (~7,199 ft)',['Denver','Cheyenne','Salt Lake City']],
      ['What is the nickname of the circular New Mexico State Capitol building?','The Roundhouse',['The Pueblo','The Sun Dome','The Rotunda']],
      ['Which annual October event in Albuquerque is the largest of its kind in the world?','International Balloon Fiesta',['Rodeo Finals','Film Festival','Jazz Festival']]
    ],
    poly:[[37.00,-109.05],[37.00,-103.00],[32.00,-103.06],[32.00,-106.62],[31.78,-106.53],[31.78,-108.21],[31.33,-108.21],[31.33,-109.05]]},
  {code:'ND',name:'North Dakota',capital:'Bismarck',capitolName:'North Dakota State Capitol',capitolLL:[46.8208,-100.7828],tz:'America/Chicago',
    stateSong:'North Dakota Hymn',stateDish:'Knoephla Soup',stateDessert:'Chokecherry Jelly Torte',paperWord:'BISON',
    museumFacts:[
      ['What makes the North Dakota State Capitol visually unusual?','It is a 19-story Art Deco skyscraper ("Skyscraper on the Prairie")',['It is underground','It has two domes','It is built entirely of logs']],
      ['Which US President has a national park named after him in North Dakota?','Theodore Roosevelt',['Abraham Lincoln','Ulysses S. Grant','Dwight Eisenhower']],
      ['What is the capital city of North Dakota?','Bismarck',['Fargo','Grand Forks','Minot']]
    ],
    poly:[[49.00,-104.05],[49.00,-97.23],[45.94,-96.56],[45.94,-104.05]]},
  {code:'SD',name:'South Dakota',capital:'Pierre',capitolName:'South Dakota State Capitol',capitolLL:[44.3672,-100.3464],tz:'America/Chicago',
    stateSong:'Hail! South Dakota!',stateDish:'Chislic (Cubed Steak)',stateDessert:'Kuchen',paperWord:'HILLS',
    museumFacts:[
      ['Which monument in South Dakota’s Black Hills features four US presidents?','Mount Rushmore',['Crazy Horse Memorial','Devils Tower','Badlands Arch']],
      ['What is the capital of South Dakota?','Pierre',['Sioux Falls','Rapid City','Aberdeen']],
      ['Which major river divides South Dakota into "East River" and "West River"?','Missouri River',['Mississippi River','Platte River','Red River']]
    ],
    poly:[[45.94,-104.05],[45.94,-96.56],[43.50,-96.45],[42.49,-96.45],[43.00,-98.50],[43.00,-104.05]]},
  {code:'NE',name:'Nebraska',capital:'Lincoln',capitolName:'Nebraska State Capitol',capitolLL:[40.8081,-96.6997],tz:'America/Chicago',
    stateSong:'Beautiful Nebraska',stateDish:'Runza Sandwich',stateDessert:'Butter Brickle Ice Cream',paperWord:'CORNS',
    museumFacts:[
      ['What makes the Nebraska State Legislature unique among all 50 US states?','It is unicameral (one chamber) and officially nonpartisan',['It meets only every 4 years','It has 500 members','It has no governor']],
      ['What is the capital city of Nebraska?','Lincoln',['Omaha','Grand Island','Kearney']],
      ['Which city in Nebraska hosts the NCAA Men’s College World Series every June?','Omaha',['Lincoln','Scottsbluff','North Platte']]
    ],
    poly:[[43.00,-104.05],[43.00,-98.50],[42.49,-96.45],[41.25,-95.92],[40.00,-95.31],[40.00,-102.05],[41.00,-102.05],[41.00,-104.05]]},
  {code:'KS',name:'Kansas',capital:'Topeka',capitolName:'Kansas State Capitol',capitolLL:[39.0481,-95.6781],tz:'America/Chicago',
    stateSong:'Home on the Range',stateDish:'Kansas City Burnt Ends',stateDessert:'Apple Pie with Cheddar',paperWord:'WHEAT',
    museumFacts:[
      ['What is the capital city of Kansas?','Topeka',['Wichita','Kansas City','Lawrence']],
      ['What is Kansas’s official state song?','Home on the Range',['America the Beautiful','Red River Valley','Take Me Home']],
      ['Which geographic landmark is located near Lebanon, Kansas?','Geographic center of the contiguous United States',['Lowest point in North America','Continental Divide','Source of the Mississippi']]
    ],
    poly:[[40.00,-102.05],[40.00,-95.31],[39.10,-94.61],[37.00,-94.62],[37.00,-102.05]]},
  {code:'OK',name:'Oklahoma',capital:'Oklahoma City',capitolName:'Oklahoma State Capitol',capitolLL:[35.4922,-97.5033],tz:'America/Chicago',
    stateSong:'Oklahoma!',stateDish:'Chicken-Fried Steak & Okra',stateDessert:'Fried Pecan Pie',paperWord:'PLAIN',
    museumFacts:[
      ['What famously sat right on the grounds of the Oklahoma State Capitol until 1986?','Active working oil wells',['A working steam railroad','A rocket launchpad','A bison herd']],
      ['Which historic highway has more drivable miles in Oklahoma than in any other state?','Route 66',['Lincoln Highway','Pacific Coast Highway','Oregon Trail']],
      ['What is the capital of Oklahoma?','Oklahoma City',['Tulsa','Norman','Stillwater']]
    ],
    poly:[[37.00,-103.00],[37.00,-94.62],[35.38,-94.43],[33.64,-94.48],[33.85,-96.50],[34.25,-98.50],[34.56,-100.00],[36.50,-100.00],[36.50,-103.00]]},
  {code:'TX',name:'Texas',capital:'Austin',capitolName:'Texas State Capitol',capitolLL:[30.2747,-97.7404],tz:'America/Chicago',
    stateSong:'Texas, Our Texas',stateDish:'Central Texas Smoked Brisket',stateDessert:'Pecan Pie',paperWord:'STARS',
    museumFacts:[
      ['How does the Texas State Capitol dome compare in height to the US Capitol?','It is taller (302 ft vs 288 ft)',['It is half the height','It has no dome','It is the exact same height']],
      ['What is the capital city of Texas?','Austin',['Houston','Dallas','San Antonio']],
      ['Texas is the only contiguous US state with what independent infrastructure?','Its own standalone electric power grid (ERCOT)',['Its own currency','Its own time zone','Its own postal service']]
    ],
    poly:[[36.50,-103.00],[36.50,-100.00],[34.56,-100.00],[34.25,-98.50],[33.85,-96.50],[33.64,-94.48],[33.55,-94.04],[32.00,-94.04],[29.70,-93.84],[28.90,-95.30],[27.80,-97.10],[25.96,-97.15],[26.35,-99.05],[29.25,-100.80],[29.00,-103.15],[31.78,-106.53],[32.00,-106.62],[32.00,-103.06]]},
  {code:'MN',name:'Minnesota',capital:'Saint Paul',capitolName:'Minnesota State Capitol',capitolLL:[44.9551,-93.1022],tz:'America/Chicago',
    stateSong:'Hail! Minnesota',stateDish:'Juicy Lucy Burger',stateDessert:'Blueberry Muffin',paperWord:'LAKES',
    museumFacts:[
      ['What is the capital city of Minnesota?','Saint Paul',['Minneapolis','Duluth','Rochester']],
      ['Where does the Mississippi River begin?','Lake Itasca, Minnesota',['Lake Superior','Lake Michigan','Lake Winnipeg']],
      ['Which famous nickname is printed on Minnesota license plates?','10,000 Lakes',['Land of Pines','The North Star','Gateway to the West']]
    ],
    poly:[[49.00,-97.23],[49.00,-95.15],[48.00,-89.49],[46.78,-92.10],[45.75,-92.88],[44.75,-92.80],[43.50,-91.22],[43.50,-96.45],[45.94,-96.56]]},
  {code:'IA',name:'Iowa',capital:'Des Moines',capitolName:'Iowa State Capitol',capitolLL:[41.5912,-93.6037],tz:'America/Chicago',
    stateSong:'The Song of Iowa',stateDish:'Breaded Pork Tenderloin Sandwich',stateDessert:'Scotcharoos',paperWord:'FIELDS',
    museumFacts:[
      ['How many domes does the gold-leafed Iowa State Capitol have?','Five domes',['One dome','Two domes','Zero domes']],
      ['Iowa is the only US state whose eastern and western borders are formed entirely by what?','Navigable rivers (Mississippi & Missouri)',['Mountain ranges','Straight latitude lines','Great Lakes']],
      ['What is the capital of Iowa?','Des Moines',['Cedar Rapids','Davenport','Iowa City']]
    ],
    poly:[[43.50,-96.45],[43.50,-91.22],[42.50,-90.65],[41.50,-90.15],[40.38,-91.42],[40.58,-95.77],[41.25,-95.92],[42.49,-96.45]]},
  {code:'MO',name:'Missouri',capital:'Jefferson City',capitolName:'Missouri State Capitol',capitolLL:[38.5792,-92.1729],tz:'America/Chicago',
    stateSong:'The Missouri Waltz',stateDish:'Toasted Ravioli & KC BBQ',stateDessert:'Gooey Butter Cake',paperWord:'OZARK',
    museumFacts:[
      ['What is the capital city of Missouri?','Jefferson City',['St. Louis','Kansas City','Springfield']],
      ['Which iconic 630-foot stainless-steel monument stands on the Mississippi River in St. Louis?','Gateway Arch',['Liberty Memorial','Space Needle','Washington Monument']],
      ['How many other states border Missouri (tied with Tennessee for most in the US)?','8 states',['5 states','6 states','10 states']]
    ],
    poly:[[40.58,-95.77],[40.38,-91.42],[39.10,-90.70],[38.62,-90.18],[37.00,-89.18],[36.00,-89.70],[36.50,-90.15],[36.50,-94.62],[39.10,-94.61],[40.00,-95.31]]},
  {code:'AR',name:'Arkansas',capital:'Little Rock',capitolName:'Arkansas State Capitol',capitolLL:[34.7467,-92.2889],tz:'America/Chicago',
    stateSong:'Arkansas',stateDish:'Fried Catfish & Hushpuppies',stateDessert:'Possum Pie',paperWord:'QUART',
    museumFacts:[
      ['What is the only active public diamond mine in the United States, located in Arkansas?','Crater of Diamonds State Park',['Hot Springs Mine','Ozark Gem Cavern','Emerald Hollow']],
      ['What is the capital city of Arkansas?','Little Rock',['Fayetteville','Fort Smith','Hot Springs']],
      ['What is Arkansas’s official state nickname?','The Natural State',['The Pelican State','The Show-Me State','The Sooner State']]
    ],
    poly:[[36.50,-94.62],[36.50,-90.15],[35.15,-90.06],[33.00,-91.15],[33.00,-94.04],[33.55,-94.04],[33.64,-94.48],[35.38,-94.43]]},
  {code:'LA',name:'Louisiana',capital:'Baton Rouge',capitolName:'Louisiana State Capitol',capitolLL:[30.4571,-91.1874],tz:'America/Chicago',
    stateSong:'Give Me Louisiana',stateDish:'Seafood Gumbo & Jambalaya',stateDessert:'Beignets',paperWord:'BAYOU',
    museumFacts:[
      ['How tall is the Art Deco Louisiana State Capitol (the tallest state capitol in the US)?','450 feet (34 stories)',['210 feet','300 feet','600 feet']],
      ['What are county equivalents called in Louisiana?','Parishes',['Boroughs','Townships','Districts']],
      ['What is the capital city of Louisiana?','Baton Rouge',['New Orleans','Shreveport','Lafayette']]
    ],
    poly:[[33.00,-94.04],[33.00,-91.15],[31.00,-91.63],[31.00,-89.84],[30.15,-89.55],[29.10,-89.15],[29.25,-91.50],[29.70,-93.84],[32.00,-94.04]]}
];
const C4_STATE_MAP = Object.fromEntries(C4_STATES.map(s => [s.code, s]));

// =========================================================================
// Geometric Point-in-State & True Connect 4 Win / Threat Detection
// Checks East-West (horizontal), North-South (vertical), and Diagonal straight lines!
// =========================================================================
function c4Pip(lat, lon, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [y1, x1] = poly[i], [y2, x2] = poly[j];
    if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) hit = !hit;
  }
  return hit;
}
function c4StateAt(ll) {
  if (!ll) return null;
  for (let i = 0; i < C4_STATES.length; i++) {
    if (c4Pip(ll[0], ll[1], C4_STATES[i].poly)) return C4_STATES[i];
  }
  return null;
}

// Precompute state bounding boxes for ultra-fast line scans
const _C4_BBOX = Object.fromEntries(C4_STATES.map(s => {
  const lats = s.poly.map(p => p[0]), lons = s.poly.map(p => p[1]);
  return [s.code, [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)]];
}));

// Evaluate a straight ray from (lat0,lon0) to (lat1,lon1) returning ordered contiguous runs of owned states
function _scanRay(lat0, lon0, lat1, lon1, steps, claims, team, targetLen) {
  const seq = [];
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const lat = lat0 + (lat1 - lat0) * f, lon = lon0 + (lon1 - lon0) * f;
    let code = null;
    for (let k = 0; k < C4_STATES.length; k++) {
      const s = C4_STATES[k], bb = _C4_BBOX[s.code];
      if (lat < bb[0] || lat > bb[1] || lon < bb[2] || lon > bb[3]) continue;
      if (c4Pip(lat, lon, s.poly)) { code = s.code; break; }
    }
    if (code !== prev) {
      if (code) seq.push({ code, lat, lon });
      else if (seq.length && seq.at(-1).code !== null) seq.push({ code: null, lat, lon });
      prev = code;
    }
  }
  // Find contiguous run of >= targetLen distinct states all owned by `team` (no opponent or gap in between)
  let run = [];
  for (const pt of seq) {
    if (pt.code && claims[pt.code]?.team === team) {
      if (!run.some(x => x.code === pt.code)) run.push(pt);
      if (run.length >= targetLen) {
        return {
          states: run.slice(0, targetLen).map(x => x.code),
          line: [[run[0].lat, run[0].lon], [run[targetLen - 1].lat, run[targetLen - 1].lon]]
        };
      }
    } else {
      run = [];
    }
  }
  return null;
}

function c4CheckWin(claims, team) {
  const owned = Object.keys(claims || {}).filter(c => claims[c]?.team === team);
  if (owned.length < 4) return null;
  // 1. North-South vertical lines (longitude sweep -124.5 to -89.5)
  for (let lon = -124.4; lon <= -89.6; lon += 0.25) {
    const hit = _scanRay(49.0, lon, 26.0, lon, 140, claims, team, 4);
    if (hit) return { ...hit, dir: 'North–South' };
  }
  // 2. East-West horizontal lines (latitude sweep 26.5 to 48.8)
  for (let lat = 26.5; lat <= 48.8; lat += 0.25) {
    const hit = _scanRay(lat, -124.7, lat, -89.4, 180, claims, team, 4);
    if (hit) return { ...hit, dir: 'East–West' };
  }
  // 3. NW-SE and SW-NE diagonal lines
  for (let b = -140; b <= -55; b += 0.7) {
    const h1 = _scanRay(49.0, b - 49.0 * 0.85, 26.0, b - 26.0 * 0.85, 160, claims, team, 4);
    if (h1) return { ...h1, dir: 'Diagonal (NW–SE)' };
  }
  for (let b = -175; b <= -95; b += 0.7) {
    const h2 = _scanRay(26.0, b + 26.0 * 0.85, 49.0, b + 49.0 * 0.85, 160, claims, team, 4);
    if (h2) return { ...h2, dir: 'Diagonal (SW–NE)' };
  }
  return null;
}

// Find unclaimed states that would immediately give `team` a Connect 4 win!
function c4FindWinningMoves(claims, team) {
  const owned = Object.keys(claims || {}).filter(c => claims[c]?.team === team);
  if (owned.length < 3) return [];
  const winners = [];
  for (const s of C4_STATES) {
    if (claims?.[s.code]) continue;
    const test = { ...(claims || {}), [s.code]: { team } };
    const w = c4CheckWin(test, team);
    if (w) winners.push({ code: s.code, dir: w.dir, states: w.states });
  }
  return winners;
}

// =========================================================================
// Commercial Airports: Chicago O'Hare (Start) + 39 Western US Airports
// =========================================================================
const C4_AIRPORTS = `ORD|Chicago O'Hare International|41.9742|-87.9073|IL|hub|America/Chicago
SEA|Seattle-Tacoma International|47.4502|-122.3088|WA|hub|America/Los_Angeles
GEG|Spokane International|47.6199|-117.5338|WA|reg|America/Los_Angeles
PDX|Portland International|45.5898|-122.5951|OR|hub|America/Los_Angeles
SMF|Sacramento International|38.6954|-121.5908|CA|reg|America/Los_Angeles
SFO|San Francisco International|37.6213|-122.3790|CA|hub|America/Los_Angeles
LAX|Los Angeles International|33.9416|-118.4085|CA|hub|America/Los_Angeles
SAN|San Diego International|32.7338|-117.1933|CA|reg|America/Los_Angeles
BOI|Boise Airport|43.5644|-116.2228|ID|reg|America/Boise
RNO|Reno-Tahoe International|39.4991|-119.7681|NV|reg|America/Los_Angeles
LAS|Harry Reid Intl (Las Vegas)|36.0840|-115.1537|NV|hub|America/Los_Angeles
HLN|Helena Regional|46.6068|-111.9827|MT|sm|America/Denver
BZN|Bozeman Yellowstone Intl|45.7772|-111.1530|MT|reg|America/Denver
BIL|Billings Logan International|45.8077|-108.5429|MT|reg|America/Denver
CYS|Cheyenne Regional|41.1557|-104.8118|WY|sm|America/Denver
JAC|Jackson Hole Airport|43.6073|-110.7377|WY|sm|America/Denver
SLC|Salt Lake City International|40.7899|-111.9791|UT|hub|America/Denver
PHX|Phoenix Sky Harbor Intl|33.4373|-112.0078|AZ|hub|America/Phoenix
TUS|Tucson International|32.1161|-110.9410|AZ|reg|America/Phoenix
DEN|Denver International|39.8561|-104.6737|CO|hub|America/Denver
COS|Colorado Springs Airport|38.8058|-104.7008|CO|reg|America/Denver
ABQ|Albuquerque Intl Sunport|35.0402|-106.6090|NM|reg|America/Denver
SAF|Santa Fe Regional|35.6171|-106.0894|NM|sm|America/Denver
BIS|Bismarck Municipal|46.7727|-100.7467|ND|sm|America/Chicago
FAR|Hector Intl (Fargo)|46.9207|-96.8158|ND|reg|America/Chicago
PIR|Pierre Regional|44.3827|-100.2859|SD|sm|America/Chicago
RAP|Rapid City Regional|44.0453|-103.0574|SD|sm|America/Denver
FSD|Sioux Falls Regional|43.5820|-96.7420|SD|reg|America/Chicago
LNK|Lincoln Airport|40.8510|-96.7592|NE|sm|America/Chicago
OMA|Eppley Airfield (Omaha)|41.3032|-95.8941|NE|reg|America/Chicago
MCI|Kansas City International|39.2976|-94.7139|MO|hub|America/Chicago
ICT|Wichita Dwight D. Eisenhower|37.6499|-97.4331|KS|reg|America/Chicago
OKC|Will Rogers World (OKC)|35.3931|-97.6007|OK|reg|America/Chicago
TUL|Tulsa International|36.1984|-95.8881|OK|reg|America/Chicago
DFW|Dallas/Fort Worth Intl|32.8998|-97.0403|TX|hub|America/Chicago
AUS|Austin-Bergstrom Intl|30.1975|-97.6664|TX|hub|America/Chicago
IAH|Houston George Bush Intl|29.9902|-95.3368|TX|hub|America/Chicago
SAT|San Antonio International|29.5337|-98.4698|TX|reg|America/Chicago
MSP|Minneapolis–Saint Paul Intl|44.8848|-93.2223|MN|hub|America/Chicago
DSM|Des Moines International|41.5340|-93.6631|IA|reg|America/Chicago
STL|St. Louis Lambert Intl|38.7487|-90.3700|MO|hub|America/Chicago
LIT|Bill & Hillary Clinton (Little Rock)|34.7294|-92.2243|AR|reg|America/Chicago
BTR|Baton Rouge Metropolitan|30.5332|-91.1496|LA|sm|America/Chicago
MSY|Louis Armstrong New Orleans|29.9934|-90.2580|LA|hub|America/Chicago`.split('\n').map(r => {
  const [c, n, a, o, st, tier, tz] = r.split('|');
  return { c, n, ll: [+a, +o], st, tier, tz };
});
const C4_AIRPORT_MAP = Object.fromEntries(C4_AIRPORTS.map(a => [a.c, a]));

// Primary hub connections for every small/regional airport
const C4_REGIONAL_HUBS = {
  GEG:['SEA','DEN','SLC','MSP','PHX','ORD'],
  SMF:['SEA','PDX','LAX','LAS','DEN','SLC','PHX','DFW'],
  SAN:['SFO','LAX','LAS','PHX','DEN','SLC','SEA','DFW','ORD'],
  BOI:['SEA','PDX','SLC','DEN','LAS','PHX','SFO','LAX','ORD','MSP'],
  RNO:['LAS','SFO','LAX','DEN','SLC','PHX','SEA','PDX','DFW'],
  HLN:['DEN','SLC','SEA','MSP'],
  BZN:['DEN','SLC','SEA','MSP','ORD','LAS','PHX','DFW','LAX'],
  BIL:['DEN','SLC','MSP','SEA','LAS','PHX'],
  CYS:['DEN'],
  JAC:['DEN','SLC','ORD','DFW','LAX','SFO','SEA','MSP'],
  TUS:['PHX','DEN','LAX','LAS','DFW','IAH','ORD','SLC','SEA'],
  COS:['DEN','DFW','PHX','LAS','ORD','IAH','SLC'],
  ABQ:['DEN','PHX','LAS','DFW','IAH','LAX','SLC','ORD','AUS','MCI'],
  SAF:['DEN','PHX','DFW','LAX'],
  BIS:['DEN','MSP','ORD','LAS','PHX'],
  FAR:['MSP','DEN','ORD','DFW','LAS','PHX'],
  PIR:['DEN','MSP'],
  RAP:['DEN','MSP','ORD','DFW','SLC','LAS','PHX'],
  FSD:['MSP','DEN','ORD','DFW','LAS','PHX'],
  LNK:['DEN','ORD','MSP'],
  OMA:['DEN','ORD','MSP','DFW','IAH','LAS','PHX','STL','MCI','SLC'],
  ICT:['DEN','DFW','ORD','IAH','LAS','PHX','STL','MSP'],
  OKC:['DFW','DEN','IAH','ORD','LAS','PHX','STL','SLC','SEA','LAX','AUS'],
  TUL:['DFW','DEN','IAH','ORD','LAS','PHX','STL','MCI'],
  SAT:['DFW','IAH','DEN','PHX','LAS','LAX','ORD','STL','MCI','SLC','MSY'],
  DSM:['ORD','DEN','MSP','DFW','PHX','LAS','STL','IAH'],
  LIT:['DFW','IAH','DEN','ORD','STL','LAS'],
  BTR:['DFW','IAH','ORD'],
  // Also allow direct regional shortcuts used in fast gameplay
};
const C4_HUB_CODES = C4_AIRPORTS.filter(a => a.tier === 'hub').map(a => a.c);
const C4_AIRLINES = [
  { code:'UA', name:'United', hubs:['ORD','DEN','SFO','IAH','LAX'] },
  { code:'DL', name:'Delta', hubs:['MSP','SLC','SEA','LAX','AUS'] },
  { code:'AA', name:'American', hubs:['DFW','PHX','ORD','LAX'] },
  { code:'WN', name:'Southwest', hubs:['DEN','LAS','PHX','DAL','AUS','MCI','STL','SMF','MSY','HOU'] },
  { code:'AS', name:'Alaska', hubs:['SEA','PDX','SFO','LAX','SAN'] },
  { code:'F9', name:'Frontier', hubs:['DEN','LAS','PHX','DFW'] }
];

function c4RouteExists(fromCode, toCode) {
  if (fromCode === toCode) return false;
  const a = C4_AIRPORT_MAP[fromCode], b = C4_AIRPORT_MAP[toCode];
  if (!a || !b) return false;
  if (a.tier === 'hub' && b.tier === 'hub') return true;
  if (a.tier === 'hub' && (C4_REGIONAL_HUBS[toCode] || []).includes(fromCode)) return true;
  if (b.tier === 'hub' && (C4_REGIONAL_HUBS[fromCode] || []).includes(toCode)) return true;
  return false;
}

function c4GoogleFlightsUrl(fromCode, toCode, ms) {
  const d = new Date(ms || utcNow()).toISOString().slice(0, 10);
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(`One way flights from ${fromCode} to ${toCode} on ${d}`)}`;
}
function c4FlightRadarUrl(fltNum, fromCode, toCode) {
  if (fltNum) return `https://www.flightradar24.com/data/flights/${encodeURIComponent(fltNum.replace(/\s+/g,'').toLowerCase())}`;
  return `https://www.flightradar24.com/data/airports/${encodeURIComponent((fromCode||'ord').toLowerCase())}/departures`;
}
function c4GmapsDriveUrl(a, b) {
  return `https://www.google.com/maps/dir/?api=1&origin=${a[0].toFixed(5)},${a[1].toFixed(5)}&destination=${b[0].toFixed(5)},${b[1].toFixed(5)}&travelmode=driving`;
}
function c4UberDeepLink(a, b, label) {
  return `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=${a[0].toFixed(5)}&pickup[longitude]=${a[1].toFixed(5)}&dropoff[latitude]=${b[0].toFixed(5)}&dropoff[longitude]=${b[1].toFixed(5)}&dropoff[nickname]=${encodeURIComponent(label||'Destination')}`;
}

// Optional API keys stored in localStorage
function c4GetSerpApiKey() { try { return (localStorage.getItem('hideseek_serpapi_key') || '').trim(); } catch { return ''; } }
function c4GetFlightApiCfg() {
  try {
    return {
      provider: (localStorage.getItem('hideseek_flight_provider') || 'aviationstack').trim(),
      key: (localStorage.getItem('hideseek_flight_api_key') || '').trim()
    };
  } catch { return { provider:'aviationstack', key:'' }; }
}
function c4GetUberApiUrl() { try { return (localStorage.getItem('hideseek_uber_api') || '').trim(); } catch { return ''; } }

// Deterministic hash for realistic, consistent flight numbers & walk-up ticket pricing
function _c4Hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Built-in realistic domestic US schedule + walk-up fare engine (instant, works offline & in 60x Timetable-Only)
function c4BuiltInFlights(fromCode, toFilter, fromMs, liveMode) {
  const orig = C4_AIRPORT_MAP[fromCode];
  if (!orig) return [];
  const dests = toFilter
    ? [C4_AIRPORT_MAP[toFilter]].filter(d => d && c4RouteExists(fromCode, d.c))
    : C4_AIRPORTS.filter(d => d.c !== fromCode && d.c !== 'ORD' && c4RouteExists(fromCode, d.c));

  const tzOff = tzOffsetMins(orig.tz, fromMs) * 60000;
  const baseDay = new Date(fromMs + tzOff);
  baseDay.setUTCHours(0, 0, 0, 0);
  const day0 = baseDay.getTime() - tzOff;
  const out = [];

  for (const dest of dests) {
    const distMi = miles(orig.ll, dest.ll);
    const durMins = Math.max(42, Math.round(34 + distMi / 7.8));
    const isMajorPair = orig.tier === 'hub' && dest.tier === 'hub';
    const isSmall = orig.tier === 'sm' || dest.tier === 'sm';
    const interval = isMajorPair ? (distMi < 900 ? 75 : 105) : isSmall ? 240 : 145;
    const h = _c4Hash(fromCode + '>' + dest.c);
    const phase = h % interval;
    const carriers = C4_AIRLINES.filter(al => al.hubs.includes(fromCode) || al.hubs.includes(dest.c));
    const carrierPool = carriers.length ? carriers : [C4_AIRLINES[0], C4_AIRLINES[1], C4_AIRLINES[2]];

    let picked = 0;
    const maxPerDest = toFilter ? 8 : (isMajorPair ? 2 : 1);
    for (let d = 0; d <= 1 && picked < maxPerDest; d++) {
      const dStart = day0 + d * 86400000;
      for (let m = 5 * 60 + 30 + phase; m <= 22 * 60 + 15 && picked < maxPerDest; m += interval) {
        const dep = dStart + m * 60000;
        if (dep < fromMs + 35 * 60000) continue; // 35-min airport check-in/security cutoff
        if (dep > fromMs + (toFilter ? 28 : 14) * 3600000) continue;
        const al = carrierPool[(h + picked + d) % carrierPool.length];
        const fltNum = al.code + (200 + ((h + m * 7) % 2400));
        // Realistic same-day walk-up US domestic fare ($115 - $520)
        const basePrice = 95 + distMi * 0.21 + (isSmall ? 65 : 0) + (al.code === 'F9' ? -35 : 0);
        const leadHrs = (dep - fromMs) / 3600000;
        const walkupMult = leadHrs < 2 ? 1.28 : leadHrs < 5 ? 1.12 : 1.0;
        const jitter = ((_c4Hash(fltNum + d) % 35) - 15);
        const price = Math.max(89, Math.round((basePrice * walkupMult + jitter) / 5) * 5);
        // Optional subtle realistic delay in 1x Live mode only
        const delayMins = (liveMode && (_c4Hash(fltNum + Math.floor(fromMs / 3600000)) % 9 === 0)) ? (10 + (_c4Hash(fltNum) % 25)) : 0;
        const effDep = dep + delayMins * 60000;
        const arr = effDep + durMins * 60000;
        out.push({
          id: `flt:${fltNum}:${dep}`,
          fltNum,
          airline: al.name,
          carrierCode: al.code,
          from: fromCode,
          to: dest.c,
          fromName: orig.n,
          toName: dest.n,
          fromLL: orig.ll,
          toLL: dest.ll,
          dep: effDep,
          schedDep: dep,
          arr,
          durMins,
          distMi: Math.round(distMi),
          price,
          delayMins,
          source: 'Published US Schedule'
        });
        picked++;
      }
    }
  }
  out.sort((a, b) => a.dep - b.dep || a.price - b.price);
  return out;
}

// Live Google Flights (SerpApi) & FlightRadar / AviationStack enrichment (graceful fallback to built-in schedule)
async function c4FetchFlights(fromCode, toFilter, fromMs, ttOnly) {
  const base = c4BuiltInFlights(fromCode, toFilter, fromMs, !ttOnly);
  if (ttOnly) return base;
  const serpKey = c4GetSerpApiKey();
  const fltCfg = c4GetFlightApiCfg();

  // 1. Optional Google Flights live pricing via SerpApi (when user configures key + picks a destination)
  if (serpKey && toFilter) {
    try {
      const dt = new Date(fromMs).toISOString().slice(0, 10);
      const u = `https://serpapi.com/search.json?engine=google_flights&departure_id=${encodeURIComponent(fromCode)}&arrival_id=${encodeURIComponent(toFilter)}&outbound_date=${dt}&type=2&currency=USD&api_key=${encodeURIComponent(serpKey)}`;
      const r = await fetchTimeout(u, {}, 6500);
      if (r.ok) {
        const j = await r.json();
        const flts = [...(j.best_flights || []), ...(j.other_flights || [])];
        const liveOut = [];
        for (const f of flts) {
          if (!f.flights?.length || f.flights.length > 1) continue; // direct flights
          const seg = f.flights[0];
          const depMs = Date.parse(seg.departure_airport?.time?.replace(' ', 'T') || '');
          const arrMs = Date.parse(seg.arrival_airport?.time?.replace(' ', 'T') || '');
          if (!Number.isFinite(depMs) || depMs < fromMs + 35 * 60000) continue;
          const orig = C4_AIRPORT_MAP[fromCode], dest = C4_AIRPORT_MAP[toFilter];
          liveOut.push({
            id: `gf:${seg.flight_number || 'GF'}:${depMs}`,
            fltNum: seg.flight_number || 'GF',
            airline: seg.airline || 'Airline',
            carrierCode: (seg.flight_number || 'GF').slice(0, 2),
            from: fromCode, to: toFilter,
            fromName: orig.n, toName: dest.n,
            fromLL: orig.ll, toLL: dest.ll,
            dep: depMs, schedDep: depMs,
            arr: Number.isFinite(arrMs) ? arrMs : depMs + (seg.duration || 90) * 60000,
            durMins: seg.duration || Math.round((arrMs - depMs) / 60000),
            distMi: Math.round(miles(orig.ll, dest.ll)),
            price: Number(f.price) || 220,
            delayMins: 0,
            source: 'Google Flights (Live)'
          });
        }
        if (liveOut.length) return liveOut.sort((a, b) => a.dep - b.dep);
      }
    } catch {}
  }

  // 2. Optional AviationStack / AeroDataBox live departures (when user configures key)
  if (fltCfg.key && fltCfg.provider === 'aviationstack') {
    try {
      const u = `https://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(fltCfg.key)}&dep_iata=${encodeURIComponent(fromCode)}${toFilter ? '&arr_iata=' + encodeURIComponent(toFilter) : ''}&limit=30`;
      const r = await fetchTimeout(u, {}, 6000);
      if (r.ok) {
        const j = await r.json();
        const liveOut = [];
        for (const f of (j.data || [])) {
          const dst = C4_AIRPORT_MAP[f.arrival?.iata];
          const orig = C4_AIRPORT_MAP[fromCode];
          if (!dst || !orig || dst.c === 'ORD') continue;
          const depMs = Date.parse(f.departure?.estimated || f.departure?.scheduled || '');
          const arrMs = Date.parse(f.arrival?.estimated || f.arrival?.scheduled || '');
          if (!Number.isFinite(depMs) || depMs < fromMs + 35 * 60000) continue;
          const distMi = Math.round(miles(orig.ll, dst.ll));
          const durMins = Number.isFinite(arrMs) ? Math.max(35, Math.round((arrMs - depMs) / 60000)) : Math.round(34 + distMi / 7.8);
          liveOut.push({
            id: `as:${f.flight?.iata || 'FL'}:${depMs}`,
            fltNum: f.flight?.iata || f.flight?.number || 'FL',
            airline: f.airline?.name || 'Airline',
            carrierCode: f.airline?.iata || 'US',
            from: fromCode, to: dst.c,
            fromName: orig.n, toName: dst.n,
            fromLL: orig.ll, toLL: dst.ll,
            dep: depMs, schedDep: Date.parse(f.departure?.scheduled || '') || depMs,
            arr: Number.isFinite(arrMs) ? arrMs : depMs + durMins * 60000,
            durMins, distMi,
            price: Math.max(95, Math.round((105 + distMi * 0.22) / 5) * 5),
            delayMins: Number(f.departure?.delay) || 0,
            source: 'AviationStack (Live)'
          });
        }
        if (liveOut.length) return liveOut.sort((a, b) => a.dep - b.dep);
      }
    } catch {}
  }

  return base;
}

// Live Aircraft Radar over Western US (OpenSky Network free keyless API, 1x Live mode only)
async function c4FetchLiveAircraft() {
  try {
    const r = await fetchTimeout('https://opensky-network.org/api/states/all?lamin=25.5&lomin=-125.0&lamax=49.2&lomax=-87.5', {}, 5500);
    if (!r.ok) return [];
    const j = await r.json();
    const out = [];
    for (const s of (j.states || [])) {
      const callsign = String(s[1] || '').trim(), lon = s[5], lat = s[6], onGround = s[8], vel = s[9], hdg = s[10];
      if (onGround || !Number.isFinite(lat) || !Number.isFinite(lon) || !callsign) continue;
      if (!/^(AAL|UAL|DAL|SWA|ASA|FFT|SKW|ENY|RPA|QXE|SCX|JBU|NKS)/.test(callsign)) continue;
      out.push({ id: s[0], callsign, ll: [lat, lon], kts: Math.round((vel || 0) * 1.944), hdg: Math.round(hdg || 0) });
      if (out.length >= 65) break;
    }
    return out;
  } catch { return []; }
}

// =========================================================================
// Western US Amtrak Network (Strictly West of the Mississippi + CHI gateway)
// Live GPS & status via amtrak.io (CORS-enabled, no key) + api-v3.amtraker.com
// =========================================================================
const C4_AMTRAK_STATIONS = `CHI|Chicago Union Station|41.8787|-87.6403|IL
MSP|St. Paul–Minneapolis Union Depot|44.9478|-93.0853|MN
FAR|Fargo Amtrak|46.8810|-96.7851|ND
MOT|Minot Amtrak|48.2364|-101.2980|ND
WPT|Wolf Point Amtrak|48.0906|-105.6405|MT
HAV|Havre Amtrak|48.5542|-109.6783|MT
WGL|West Glacier Amtrak|48.4956|-113.9818|MT
WFH|Whitefish Amtrak|48.4136|-114.3358|MT
SPK|Spokane Amtrak|47.6562|-117.4176|WA
SEA|Seattle King Street Station|47.5984|-122.3299|WA
OLW|Olympia–Lacey Amtrak|46.9914|-122.7939|WA
PDX|Portland Union Station|45.5290|-122.6766|OR
SLM|Salem Amtrak|44.9325|-123.0282|OR
EUG|Eugene Amtrak|44.0554|-123.0924|OR
SAC|Sacramento Valley Station|38.5844|-121.5008|CA
EMY|Emeryville (SF Bay)|37.8404|-122.2917|CA
LAX|Los Angeles Union Station|34.0562|-118.2365|CA
SAN|San Diego Santa Fe Depot|32.7168|-117.1695|CA
RNO|Reno Amtrak|39.5284|-119.8116|NV
SLC|Salt Lake City Central|40.7618|-111.9087|UT
GJT|Grand Junction Amtrak|39.0642|-108.5707|CO
DEN|Denver Union Station|39.7531|-105.0000|CO
LNK|Lincoln Amtrak|40.8159|-96.7138|NE
OMA|Omaha Amtrak|41.2507|-95.9277|NE
OSC|Osceola (Des Moines area)|41.0372|-93.7654|IA
KCY|Kansas City Union Station|39.0853|-94.5858|MO
JEF|Jefferson City Amtrak|38.5792|-92.1711|MO
STL|St. Louis Gateway Station|38.6242|-90.2036|MO
TOP|Topeka Amtrak|39.0510|-95.6626|KS
NEW|Newton (Wichita area)|38.0468|-97.3455|KS
ABQ|Albuquerque Alvarado Transp Ctr|35.0823|-106.6479|NM
LMY|Lamy (Santa Fe shuttle)|35.4810|-105.8794|NM
FLG|Flagstaff Amtrak|35.1972|-111.6487|AZ
TUS|Tucson Amtrak|32.2230|-110.9668|AZ
OKC|Oklahoma City Santa Fe Depot|35.4658|-97.5126|OK
FTW|Fort Worth Central Station|32.7484|-97.3266|TX
DAL|Dallas Eddie Bernice Johnson Union|32.7760|-96.8075|TX
AUS|Austin Amtrak|30.2696|-97.7574|TX
SAS|San Antonio Amtrak|29.4193|-98.4777|TX
ELP|El Paso Union Depot|31.7576|-106.4959|TX
HOS|Houston Amtrak|29.7676|-95.3676|TX
LRK|Little Rock Union Station|34.7501|-92.2869|AR
NOL|New Orleans Union Passenger Term|29.9459|-90.0784|LA`.split('\n').map(r => {
  const [c, n, a, o, st] = r.split('|');
  return { c, n, ll: [+a, +o], st };
});
const C4_AMTRAK_MAP = Object.fromEntries(C4_AMTRAK_STATIONS.map(s => [s.c, s]));

const C4_AMTRAK_CORRIDORS = [
  { id:'cascades', name:'Amtrak Cascades', freq:180, off:30, startH:6, endH:20, farePerMi:0.22,
    stops:[['SEA',0],['OLW',78],['PDX',210],['SLM',285],['EUG',355]] },
  { id:'starlight', name:'Coast Starlight', freq:1440, off:590, startH:0, endH:23, farePerMi:0.18,
    stops:[['SEA',0],['OLW',80],['PDX',215],['SLM',290],['EUG',365],['SAC',1260],['EMY',1365],['LAX',2080]] },
  { id:'zephyr', name:'California Zephyr', freq:1440, off:840, startH:0, endH:23, farePerMi:0.17,
    stops:[['CHI',0],['OSC',345],['OMA',545],['LNK',620],['DEN',1100],['GJT',1580],['SLC',1890],['RNO',2550],['SAC',2840],['EMY',2945]] },
  { id:'empire', name:'Empire Builder', freq:1440, off:905, startH:0, endH:23, farePerMi:0.17,
    stops:[['CHI',0],['MSP',495],['FAR',800],['MOT',1080],['WPT',1340],['HAV',1580],['WGL',1820],['WFH',1865],['SPK',2180],['SEA',2660]] },
  { id:'chief', name:'Southwest Chief', freq:1440, off:870, startH:0, endH:23, farePerMi:0.17,
    stops:[['CHI',0],['KCY',445],['TOP',535],['NEW',720],['LMY',1390],['ABQ',1480],['FLG',1820],['LAX',2580]] },
  { id:'eagle', name:'Texas Eagle', freq:1440, off:825, startH:0, endH:23, farePerMi:0.18,
    stops:[['CHI',0],['STL',330],['LRK',830],['DAL',1290],['FTW',1375],['AUS',1610],['SAS',1780]] },
  { id:'sunset', name:'Sunset Limited', freq:1440, off:540, startH:0, endH:23, farePerMi:0.17,
    stops:[['NOL',0],['HOS',560],['SAS',895],['ELP',1620],['TUS',2010],['LAX',2620]] },
  { id:'mrr', name:'Missouri River Runner', freq:360, off:480, startH:7, endH:19, farePerMi:0.20,
    stops:[['STL',0],['JEF',155],['KCY',340]] },
  { id:'heartland', name:'Heartland Flyer', freq:720, off:505, startH:7, endH:20, farePerMi:0.20,
    stops:[['OKC',0],['FTW',245]] },
  { id:'capcorr', name:'Capitol Corridor', freq:90, off:15, startH:5, endH:22, farePerMi:0.28,
    stops:[['SAC',0],['EMY',105]] },
  { id:'surfliner', name:'Pacific Surfliner', freq:90, off:30, startH:6, endH:22, farePerMi:0.26,
    stops:[['LAX',0],['SAN',175]] }
];

function c4AmtrakDepartures(stCode, fromMs) {
  const orig = C4_AMTRAK_MAP[stCode];
  if (!orig) return [];
  const baseDay = new Date(fromMs); baseDay.setUTCHours(0, 0, 0, 0);
  const day0 = baseDay.getTime(), out = [];
  for (const cor of C4_AMTRAK_CORRIDORS) {
    for (const dir of [1, -1]) {
      const seq = dir === 1 ? cor.stops : [...cor.stops].reverse().map(([c, m], _, arr) => [c, arr[0][1] - m]);
      const idx = seq.findIndex(([c]) => c === stCode);
      if (idx < 0 || idx >= seq.length - 1) continue;
      const [, oOff] = seq[idx];
      let picked = 0;
      const maxP = cor.freq <= 360 ? 3 : 2;
      for (let d = -2; d <= 2 && picked < maxP; d++) {
        const dStart = day0 + d * 86400000;
        const startM = cor.freq >= 1440 ? cor.off : cor.startH * 60 + (cor.off % cor.freq);
        const endM = cor.freq >= 1440 ? cor.off : cor.endH * 60 + 30;
        for (let tM = startM; tM <= endM && picked < maxP; tM += cor.freq) {
          const tripStart = dStart + tM * 60000;
          const dep = tripStart + oOff * 60000;
          if (dep < fromMs + 5 * 60000 || dep > fromMs + 36 * 3600000) continue;
          const nextStops = [];
          for (let k = idx + 1; k < seq.length; k++) {
            const [sc, sm] = seq[k], st = C4_AMTRAK_MAP[sc];
            if (!st || sc === 'CHI') continue; // strictly west of Mississippi destinations
            const arr = tripStart + sm * 60000;
            const distMi = Math.round(miles(orig.ll, st.ll));
            const price = Math.max(18, Math.round((12 + distMi * cor.farePerMi) / 2) * 2);
            nextStops.push({ code: sc, name: st.n, st: st.st, ll: st.ll, arr, durMins: Math.round((arr - dep) / 60000), price });
          }
          if (!nextStops.length) continue;
          out.push({
            id: `amtk:${cor.id}:${dir}:${dep}`,
            route: cor.name,
            from: stCode, fromName: orig.n, fromLL: orig.ll,
            dep, headsign: nextStops.at(-1).name, nextStops
          });
          picked++;
        }
      }
    }
  }
  out.sort((a, b) => a.dep - b.dep);
  return out.slice(0, 18);
}

// Live CORS-enabled Amtrak GPS feed strictly filtered west of the Mississippi River
async function c4FetchLiveAmtrak() {
  const out = [];
  const keepWest = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= 25 && lat <= 49.5 && lon >= -125 && lon <= -87.4;
  // Primary: amtrak.io (CORS enabled, no key)
  try {
    const r = await fetchTimeout('https://amtrak.io/api/trains', {}, 5500);
    if (r.ok) {
      const j = await r.json();
      const list = Array.isArray(j?.data) ? j.data : (Array.isArray(j) ? j : []);
      for (const tr of list) {
        const lat = Number(tr.lat ?? tr.latitude), lon = Number(tr.lon ?? tr.longitude);
        if (!keepWest(lat, lon)) continue;
        out.push({
          id: String(tr.trainID || tr.id || tr.number || ''),
          num: String(tr.number || tr.trainNum || ''),
          route: String(tr.routeName || tr.route || 'Amtrak'),
          ll: [lat, lon],
          spd: Math.round(Number(tr.velocity || tr.speed || 0)),
          status: String(tr.trainTimely || tr.status || ''),
          dest: String(tr.destName || tr.destination || ''),
          src: 'amtrak.io'
        });
      }
      if (out.length) return out;
    }
  } catch {}
  // Fallback: api-v3.amtraker.com (CORS enabled, no key)
  try {
    const r = await fetchTimeout('https://api-v3.amtraker.com/v3/trains', {}, 5500);
    if (r.ok) {
      const j = await r.json();
      for (const arr of Object.values(j || {})) {
        if (!Array.isArray(arr)) continue;
        for (const tr of arr) {
          const lat = Number(tr.lat), lon = Number(tr.lon);
          if (!keepWest(lat, lon)) continue;
          out.push({
            id: String(tr.trainID || tr.trainNum || ''),
            num: String(tr.trainNum || ''),
            route: String(tr.routeName || 'Amtrak'),
            ll: [lat, lon],
            spd: Math.round(Number(tr.velocity || 0)),
            status: String(tr.trainTimely || ''),
            dest: String(tr.destName || ''),
            src: 'Amtraker'
          });
        }
      }
    }
  } catch {}
  return out;
}

// =========================================================================
// OSRM / OpenStreetMap Car Routing + Uber & Rental Car Pricing
// =========================================================================
const _osrmCache = new Map();
async function c4RouteDrive(fromLL, toLL) {
  const k = `${fromLL[0].toFixed(4)},${fromLL[1].toFixed(4)}>${toLL[0].toFixed(4)},${toLL[1].toFixed(4)}`;
  if (_osrmCache.has(k)) return _osrmCache.get(k);
  const directMi = miles(fromLL, toLL);
  const fallback = () => {
    const roadMi = Math.max(0.3, directMi * 1.24);
    const speedMph = roadMi > 40 ? 60 : roadMi > 10 ? 42 : 25;
    return {
      distMi: +roadMi.toFixed(1),
      durMins: Math.max(3, Math.round(roadMi / speedMph * 60)),
      geom: [fromLL, toLL],
      src: 'Direct estimate'
    };
  };
  try {
    const u = `https://router.project-osrm.org/route/v1/driving/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?overview=simplified&geometries=geojson`;
    const r = await fetchTimeout(u, {}, 6000);
    if (!r.ok) return fallback();
    const j = await r.json();
    const rt = j?.routes?.[0];
    if (!rt) return fallback();
    const geom = (rt.geometry?.coordinates || []).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]);
    const res = {
      distMi: +(rt.distance / 1609.344).toFixed(1),
      durMins: Math.max(2, Math.round(rt.duration / 60)),
      geom: geom.length >= 2 ? geom : [fromLL, toLL],
      src: 'OSRM (OpenStreetMap)'
    };
    _osrmCache.set(k, res);
    return res;
  } catch { return fallback(); }
}

function c4EstimateUber(distMi, durMins, fromAirport) {
  const base = 2.75 + (fromAirport ? 4.50 : 0);
  const fare = base + distMi * 1.55 + durMins * 0.28;
  const minFare = 9;
  const price = Math.max(minFare, Math.round(fare));
  // Real Uber rides over ~220 miles are rarely accepted
  return { price, maxAllowed: distMi <= 240, pickupMins: fromAirport ? 8 : 5 };
}

function c4EstimateRental(distMi, hasRentalAlready) {
  const fuel = Math.max(2, Math.round(distMi * 0.18));
  const dailyFee = hasRentalAlready ? 0 : 68; // $68/day rental car + fuel
  const pickupMins = hasRentalAlready ? 0 : 15;
  return { price: dailyFee + fuel, dailyFee, fuel, pickupMins };
}
