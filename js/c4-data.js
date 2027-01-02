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
// Checks strictly East-West (horizontal) and North-South (vertical) straight lines — NO diagonal lines!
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
  // Strictly North–South (vertical) and East–West (horizontal) straight lines only — no diagonal wins.
  // 1. North–South vertical lines (longitude sweep -124.5 to -89.5)
  for (let lon = -124.5; lon <= -89.5; lon += 0.2) {
    const hit = _scanRay(49.0, lon, 25.8, lon, 160, claims, team, 4);
    if (hit) return { ...hit, dir: 'North–South' };
  }
  // 2. East–West horizontal lines (latitude sweep 26.0 to 49.0)
  for (let lat = 26.0; lat <= 49.0; lat += 0.2) {
    const hit = _scanRay(lat, -124.8, lat, -89.2, 200, claims, team, 4);
    if (hit) return { ...hit, dir: 'East–West' };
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
// ALL Commercial US Airports (421 Built-In FAA Primary & Commercial Service
// across all 50 states + Live OurAirports CSV Hydration up to ~699 scheduled US airports)
// =========================================================================
const C4_WESTERN_STATE_SET = new Set(C4_STATES.map(s => s.code));
const C4_STATE_TZ = {
  WA:'America/Los_Angeles',OR:'America/Los_Angeles',CA:'America/Los_Angeles',NV:'America/Los_Angeles',
  ID:'America/Boise',MT:'America/Denver',WY:'America/Denver',UT:'America/Denver',CO:'America/Denver',NM:'America/Denver',AZ:'America/Phoenix',
  ND:'America/Chicago',SD:'America/Chicago',NE:'America/Chicago',KS:'America/Chicago',OK:'America/Chicago',TX:'America/Chicago',
  MN:'America/Chicago',IA:'America/Chicago',MO:'America/Chicago',AR:'America/Chicago',LA:'America/Chicago',
  WI:'America/Chicago',IL:'America/Chicago',MS:'America/Chicago',AL:'America/Chicago',TN:'America/Chicago',
  MI:'America/New_York',IN:'America/New_York',OH:'America/New_York',KY:'America/New_York',GA:'America/New_York',FL:'America/New_York',
  SC:'America/New_York',NC:'America/New_York',VA:'America/New_York',WV:'America/New_York',MD:'America/New_York',DE:'America/New_York',
  DC:'America/New_York',PA:'America/New_York',NJ:'America/New_York',NY:'America/New_York',CT:'America/New_York',RI:'America/New_York',
  MA:'America/New_York',VT:'America/New_York',NH:'America/New_York',ME:'America/New_York',
  AK:'America/Anchorage',HI:'Pacific/Honolulu',PR:'America/Puerto_Rico',VI:'America/St_Thomas'
};

const C4_AIRPORTS = `ORD|Chicago O'Hare International|41.9742|-87.9073|IL|hub|America/Chicago
MDW|Chicago Midway International|41.7868|-87.7522|IL|hub|America/Chicago
SEA|Seattle-Tacoma International|47.4502|-122.3088|WA|hub|America/Los_Angeles
PAE|Seattle Paine Field International|47.9063|-122.2815|WA|reg|America/Los_Angeles
GEG|Spokane International|47.6199|-117.5338|WA|reg|America/Los_Angeles
BLI|Bellingham International|48.7927|-122.5375|WA|sm|America/Los_Angeles
PSC|Tri-Cities Airport (Pasco)|46.2647|-119.1190|WA|sm|America/Los_Angeles
YKM|Yakima Air Terminal|46.5682|-120.5440|WA|sm|America/Los_Angeles
EAT|Pangborn Memorial (Wenatchee)|47.3988|-120.2069|WA|sm|America/Los_Angeles
PUW|Pullman-Moscow Regional|46.7439|-117.1096|WA|sm|America/Los_Angeles
ALW|Walla Walla Regional|46.0949|-118.2880|WA|sm|America/Los_Angeles
FRD|Friday Harbor Airport|48.5220|-123.0244|WA|sm|America/Los_Angeles
ESD|Orcas Island Airport|48.7082|-122.9105|WA|sm|America/Los_Angeles
PDX|Portland International|45.5898|-122.5951|OR|hub|America/Los_Angeles
EUG|Eugene Airport (Mahlon Sweet)|44.1246|-123.2119|OR|reg|America/Los_Angeles
MFR|Rogue Valley Intl-Medford|42.3742|-122.8735|OR|reg|America/Los_Angeles
RDM|Redmond Municipal (Roberts Field)|44.2541|-121.1500|OR|reg|America/Los_Angeles
OTH|Southwest Oregon Regional (North Bend)|43.4171|-124.2460|OR|sm|America/Los_Angeles
SLE|Salem-Willamette Valley Airport|44.9095|-123.0025|OR|sm|America/Los_Angeles
PDT|Eastern Oregon Regional (Pendleton)|45.6950|-118.8414|OR|sm|America/Los_Angeles
LAX|Los Angeles International|33.9416|-118.4085|CA|hub|America/Los_Angeles
SFO|San Francisco International|37.6213|-122.3790|CA|hub|America/Los_Angeles
SAN|San Diego International|32.7338|-117.1933|CA|hub|America/Los_Angeles
SMF|Sacramento International|38.6954|-121.5908|CA|hub|America/Los_Angeles
SJC|San Jose Mineta International|37.3639|-121.9289|CA|hub|America/Los_Angeles
OAK|Oakland San Francisco Bay|37.7126|-122.2197|CA|hub|America/Los_Angeles
SNA|John Wayne Airport (Orange County)|33.6762|-117.8675|CA|hub|America/Los_Angeles
ONT|Ontario International|34.0560|-117.6012|CA|hub|America/Los_Angeles
BUR|Hollywood Burbank Airport|34.2007|-118.3587|CA|hub|America/Los_Angeles
LGB|Long Beach Airport|33.8177|-118.1516|CA|reg|America/Los_Angeles
PSP|Palm Springs International|33.8297|-116.5067|CA|reg|America/Los_Angeles
FAT|Fresno Yosemite International|36.7762|-119.7181|CA|reg|America/Los_Angeles
SBA|Santa Barbara Municipal|34.4262|-119.8404|CA|reg|America/Los_Angeles
STS|Charles M. Schulz–Sonoma County|38.5089|-122.8129|CA|reg|America/Los_Angeles
SBP|San Luis Obispo County Regional|35.2368|-120.6424|CA|sm|America/Los_Angeles
MRY|Monterey Regional|36.5870|-121.8429|CA|sm|America/Los_Angeles
BFL|Meadows Field (Bakersfield)|35.4336|-119.0568|CA|sm|America/Los_Angeles
ACV|California Redwood Coast–Humboldt|40.9781|-124.1086|CA|sm|America/Los_Angeles
RDD|Redding Regional|40.5090|-122.2934|CA|sm|America/Los_Angeles
SMX|Santa Maria Public|34.8989|-120.4575|CA|sm|America/Los_Angeles
SCK|Stockton Metropolitan|37.8942|-121.2383|CA|sm|America/Los_Angeles
BIH|Eastern Sierra Regional (Bishop)|37.3731|-118.3636|CA|sm|America/Los_Angeles
MMH|Mammoth Yosemite Airport|37.6240|-118.8378|CA|sm|America/Los_Angeles
CLD|McClellan-Palomar (Carlsbad)|33.1283|-117.2800|CA|sm|America/Los_Angeles
CEC|Del Norte County (Crescent City)|41.7802|-124.2365|CA|sm|America/Los_Angeles
IPL|Imperial County Airport|32.8342|-115.5787|CA|sm|America/Los_Angeles
MCE|Merced Yosemite Regional|37.2847|-120.5139|CA|sm|America/Los_Angeles
VIS|Visalia Municipal|36.3187|-119.3929|CA|sm|America/Los_Angeles
SBD|San Bernardino International|34.0954|-117.2349|CA|sm|America/Los_Angeles
BOI|Boise Airport|43.5644|-116.2228|ID|reg|America/Boise
IDA|Idaho Falls Regional|43.5146|-112.0708|ID|sm|America/Boise
SUN|Friedman Memorial (Sun Valley)|43.5044|-114.2962|ID|sm|America/Boise
PIH|Pocatello Regional|42.9098|-112.5958|ID|sm|America/Boise
TWF|Magic Valley Regional (Twin Falls)|42.4818|-114.4877|ID|sm|America/Boise
LWS|Lewiston–Nez Perce County|46.3745|-117.0154|ID|sm|America/Los_Angeles
LAS|Harry Reid Intl (Las Vegas)|36.0840|-115.1537|NV|hub|America/Los_Angeles
RNO|Reno-Tahoe International|39.4991|-119.7681|NV|reg|America/Los_Angeles
EKO|Elko Regional|40.8249|-115.7917|NV|sm|America/Los_Angeles
BLD|Boulder City Municipal|35.9475|-114.8610|NV|sm|America/Los_Angeles
BZN|Bozeman Yellowstone International|45.7772|-111.1530|MT|reg|America/Denver
MSO|Missoula Montana Airport|46.9163|-114.0906|MT|reg|America/Denver
FCA|Glacier Park Intl (Kalispell)|48.3105|-114.2560|MT|reg|America/Denver
BIL|Billings Logan International|45.8077|-108.5429|MT|reg|America/Denver
GTF|Great Falls International|47.4820|-111.3707|MT|sm|America/Denver
HLN|Helena Regional|46.6068|-111.9827|MT|sm|America/Denver
BTM|Bert Mooney Airport (Butte)|45.9548|-112.4975|MT|sm|America/Denver
WYS|Yellowstone Airport (West Yellowstone)|44.6884|-111.1176|MT|sm|America/Denver
SDY|Sidney-Richland Municipal|47.7069|-104.1926|MT|sm|America/Denver
GGW|Wokal Field / Glasgow Intl|48.2125|-106.6147|MT|sm|America/Denver
GDV|Dawson Community (Glendive)|47.1386|-104.8072|MT|sm|America/Denver
HVR|Havre City-County|48.5430|-109.7623|MT|sm|America/Denver
OLF|L.M. Clayton (Wolf Point)|48.0944|-105.5744|MT|sm|America/Denver
JAC|Jackson Hole Airport|43.6073|-110.7377|WY|reg|America/Denver
CPR|Casper/Natrona County Intl|42.9080|-106.4644|WY|sm|America/Denver
COD|Yellowstone Regional (Cody)|44.5202|-109.0238|WY|sm|America/Denver
GCC|Northeast Wyoming Regional (Gillette)|44.3489|-105.5394|WY|sm|America/Denver
LAR|Laramie Regional|41.3120|-105.6750|WY|sm|America/Denver
RKS|Southwest Wyoming Regional (Rock Springs)|41.5942|-109.0652|WY|sm|America/Denver
SHR|Sheridan County Airport|44.7692|-106.9803|WY|sm|America/Denver
RIW|Central Wyoming Regional (Riverton)|43.0642|-108.4598|WY|sm|America/Denver
CYS|Cheyenne Regional|41.1557|-104.8118|WY|sm|America/Denver
SLC|Salt Lake City International|40.7899|-111.9791|UT|hub|America/Denver
PVU|Provo Municipal Airport|40.2192|-111.7234|UT|reg|America/Denver
SGU|St. George Regional|37.0364|-113.5103|UT|sm|America/Denver
OGD|Ogden-Hinckley Airport|41.1959|-112.0122|UT|sm|America/Denver
CDC|Cedar City Regional|37.7010|-113.0988|UT|sm|America/Denver
CNY|Canyonlands Regional (Moab)|38.7550|-109.7548|UT|sm|America/Denver
VEL|Vernal Regional|40.4408|-109.5099|UT|sm|America/Denver
PHX|Phoenix Sky Harbor International|33.4373|-112.0078|AZ|hub|America/Phoenix
TUS|Tucson International|32.1161|-110.9410|AZ|reg|America/Phoenix
AZA|Phoenix-Mesa Gateway|33.3078|-111.6555|AZ|reg|America/Phoenix
FLG|Flagstaff Pulliam Airport|35.1385|-111.6712|AZ|sm|America/Phoenix
YUM|Yuma International|32.6566|-114.6060|AZ|sm|America/Phoenix
PRC|Prescott Regional (Ernest A. Love)|34.6545|-112.4196|AZ|sm|America/Phoenix
PGA|Page Municipal Airport|36.9261|-111.4483|AZ|sm|America/Phoenix
SOW|Show Low Regional|34.2655|-110.0056|AZ|sm|America/Phoenix
GCN|Grand Canyon National Park|35.9524|-112.1470|AZ|sm|America/Phoenix
DEN|Denver International|39.8561|-104.6737|CO|hub|America/Denver
COS|Colorado Springs Airport|38.8058|-104.7008|CO|reg|America/Denver
ASE|Aspen-Pitkin County Airport|39.2232|-106.8688|CO|reg|America/Denver
EGE|Eagle County Regional (Vail)|39.6426|-106.9177|CO|reg|America/Denver
GJT|Grand Junction Regional|39.1224|-108.5267|CO|sm|America/Denver
DRO|Durango-La Plata County|37.1515|-107.7538|CO|sm|America/Denver
MTJ|Montrose Regional|38.5098|-107.8942|CO|sm|America/Denver
HDN|Yampa Valley Regional (Steamboat)|40.4812|-107.2177|CO|sm|America/Denver
GUC|Gunnison-Crested Butte Regional|38.5339|-106.9332|CO|sm|America/Denver
PUB|Pueblo Memorial Airport|38.2891|-104.4966|CO|sm|America/Denver
ALS|San Luis Valley Regional (Alamosa)|37.4349|-105.8666|CO|sm|America/Denver
CEZ|Cortez Municipal|37.3030|-108.6281|CO|sm|America/Denver
TEX|Telluride Regional|37.9538|-107.9085|CO|sm|America/Denver
ABQ|Albuquerque International Sunport|35.0402|-106.6090|NM|reg|America/Denver
SAF|Santa Fe Regional|35.6171|-106.0894|NM|sm|America/Denver
ROW|Roswell Air Center|33.3016|-104.5306|NM|sm|America/Denver
HOB|Lea County Regional (Hobbs)|32.6875|-103.2170|NM|sm|America/Denver
FMN|Four Corners Regional (Farmington)|36.7412|-108.2300|NM|sm|America/Denver
CNM|Cavern City Air Terminal (Carlsbad)|32.3375|-104.2633|NM|sm|America/Denver
CVN|Clovis Regional|34.4251|-103.0793|NM|sm|America/Denver
SVC|Grant County Airport (Silver City)|32.6365|-108.1563|NM|sm|America/Denver
FAR|Hector International (Fargo)|46.9207|-96.8158|ND|reg|America/Chicago
BIS|Bismarck Municipal|46.7727|-100.7467|ND|sm|America/Chicago
MOT|Minot International|48.2594|-101.2803|ND|sm|America/Chicago
GFK|Grand Forks International|47.9493|-97.1761|ND|sm|America/Chicago
XWA|Williston Basin International|48.2608|-103.7510|ND|sm|America/Chicago
DIK|Dickinson Theodore Roosevelt Regional|46.7974|-102.8019|ND|sm|America/Denver
DVL|Devils Lake Regional|48.1142|-98.9088|ND|sm|America/Chicago
JMS|Jamestown Regional|46.9297|-98.6782|ND|sm|America/Chicago
FSD|Sioux Falls Regional (Joe Foss)|43.5820|-96.7420|SD|reg|America/Chicago
RAP|Rapid City Regional|44.0453|-103.0574|SD|reg|America/Denver
ABR|Aberdeen Regional|45.4491|-98.4218|SD|sm|America/Chicago
PIR|Pierre Regional|44.3827|-100.2859|SD|sm|America/Chicago
ATY|Watertown Regional|44.9140|-97.1547|SD|sm|America/Chicago
OMA|Eppley Airfield (Omaha)|41.3032|-95.8941|NE|hub|America/Chicago
LNK|Lincoln Airport|40.8510|-96.7592|NE|sm|America/Chicago
GRI|Central Nebraska Regional (Grand Island)|40.9675|-98.3096|NE|sm|America/Chicago
EAR|Kearney Regional|40.7270|-99.0068|NE|sm|America/Chicago
BFF|Western Nebraska Regional (Scottsbluff)|41.8740|-103.5956|NE|sm|America/Denver
LBF|North Platte Regional|41.1262|-100.6836|NE|sm|America/Chicago
AIA|Alliance Municipal|42.0532|-102.8038|NE|sm|America/Denver
CDR|Chadron Municipal|42.8376|-103.0954|NE|sm|America/Denver
MCK|McCook Ben Nelson Regional|40.2063|-100.5922|NE|sm|America/Chicago
ICT|Wichita Dwight D. Eisenhower|37.6499|-97.4331|KS|reg|America/Chicago
MHK|Manhattan Regional|39.1410|-96.6708|KS|sm|America/Chicago
SLN|Salina Regional|38.7910|-97.6522|KS|sm|America/Chicago
HYS|Hays Regional|38.8422|-99.2732|KS|sm|America/Chicago
GCK|Garden City Regional|37.9275|-100.7244|KS|sm|America/Chicago
DDC|Dodge City Regional|37.7634|-99.9656|KS|sm|America/Chicago
LBL|Liberal Mid-America Regional|37.0442|-100.9599|KS|sm|America/Chicago
OKC|Will Rogers World (Oklahoma City)|35.3931|-97.6007|OK|reg|America/Chicago
TUL|Tulsa International|36.1984|-95.8881|OK|reg|America/Chicago
LAW|Lawton-Fort Sill Regional|34.5677|-98.4166|OK|sm|America/Chicago
SWO|Stillwater Regional|36.1612|-97.0857|OK|sm|America/Chicago
DFW|Dallas/Fort Worth International|32.8998|-97.0403|TX|hub|America/Chicago
DAL|Dallas Love Field|32.8471|-96.8518|TX|hub|America/Chicago
IAH|Houston George Bush Intercontinental|29.9902|-95.3368|TX|hub|America/Chicago
HOU|Houston William P. Hobby|29.6454|-95.2789|TX|hub|America/Chicago
AUS|Austin-Bergstrom International|30.1975|-97.6664|TX|hub|America/Chicago
SAT|San Antonio International|29.5337|-98.4698|TX|hub|America/Chicago
ELP|El Paso International|31.8072|-106.3776|TX|reg|America/Denver
MAF|Midland International Air & Space|31.9425|-102.2019|TX|reg|America/Chicago
LBB|Lubbock Preston Smith International|33.6636|-101.8228|TX|reg|America/Chicago
AMA|Rick Husband Amarillo International|35.2194|-101.7059|TX|reg|America/Chicago
CRP|Corpus Christi International|27.7704|-97.5012|TX|reg|America/Chicago
MFE|McAllen Miller International|26.1758|-98.2386|TX|reg|America/Chicago
HRL|Valley International (Harlingen)|26.2285|-97.6544|TX|sm|America/Chicago
BRO|Brownsville/South Padre Island|25.9068|-97.4259|TX|sm|America/Chicago
LRD|Laredo International|27.5438|-99.4616|TX|sm|America/Chicago
GRK|Killeen Regional (Skylark/Hood)|31.0672|-97.8289|TX|sm|America/Chicago
ABI|Abilene Regional|32.4113|-99.6819|TX|sm|America/Chicago
ACT|Waco Regional|31.6113|-97.2305|TX|sm|America/Chicago
CLL|Easterwood Airport (College Station)|30.5886|-96.3638|TX|sm|America/Chicago
TYR|Tyler Pounds Regional|32.3541|-95.4024|TX|sm|America/Chicago
GGG|East Texas Regional (Longview)|32.3840|-94.7115|TX|sm|America/Chicago
BPT|Jack Brooks Regional (Beaumont)|29.9508|-94.0207|TX|sm|America/Chicago
SJT|San Angelo Regional (Mathis)|31.3577|-100.4963|TX|sm|America/Chicago
SPS|Wichita Falls Regional|33.9888|-98.4919|TX|sm|America/Chicago
DRT|Del Rio International|29.3742|-100.9272|TX|sm|America/Chicago
VCT|Victoria Regional|28.8526|-96.9185|TX|sm|America/Chicago
MSP|Minneapolis–Saint Paul International|44.8848|-93.2223|MN|hub|America/Chicago
DLH|Duluth International|46.8420|-92.1936|MN|sm|America/Chicago
RST|Rochester International|43.9083|-92.5000|MN|sm|America/Chicago
BJI|Bemidji Regional|47.5094|-94.9337|MN|sm|America/Chicago
BRD|Brainerd Lakes Regional|46.3983|-94.1381|MN|sm|America/Chicago
INL|Falls International (Intl Falls)|48.5662|-93.4031|MN|sm|America/Chicago
HIB|Range Regional (Hibbing)|47.3866|-92.8390|MN|sm|America/Chicago
STC|St. Cloud Regional|45.5466|-94.0599|MN|sm|America/Chicago
TVF|Thief River Falls Regional|48.0656|-96.1850|MN|sm|America/Chicago
DSM|Des Moines International|41.5340|-93.6631|IA|reg|America/Chicago
CID|The Eastern Iowa Airport (Cedar Rapids)|41.8847|-91.7108|IA|reg|America/Chicago
MLI|Quad Cities International (Moline)|41.4485|-90.5075|IL|sm|America/Chicago
SUX|Sioux Gateway Airport (Sioux City)|42.4026|-96.3844|IA|sm|America/Chicago
ALO|Waterloo Regional|42.5571|-92.4003|IA|sm|America/Chicago
DBQ|Dubuque Regional|42.4020|-90.7095|IA|sm|America/Chicago
MCW|Mason City Municipal|43.1578|-93.3313|IA|sm|America/Chicago
FOD|Fort Dodge Regional|42.5512|-94.1926|IA|sm|America/Chicago
BRL|Southeast Iowa Regional (Burlington)|40.7832|-91.1255|IA|sm|America/Chicago
STL|St. Louis Lambert International|38.7487|-90.3700|MO|hub|America/Chicago
MCI|Kansas City International|39.2976|-94.7139|MO|hub|America/Chicago
SGF|Springfield-Branson National|37.2457|-93.3886|MO|reg|America/Chicago
COU|Columbia Regional|38.8181|-92.2196|MO|sm|America/Chicago
JLN|Joplin Regional|37.1518|-94.4983|MO|sm|America/Chicago
CGI|Cape Girardeau Regional|37.2253|-89.5708|MO|sm|America/Chicago
TBN|Waynesville-St. Robert (Fort Leonard Wood)|37.7416|-92.1407|MO|sm|America/Chicago
IRK|Kirksville Regional|40.0935|-92.5449|MO|sm|America/Chicago
LIT|Bill & Hillary Clinton Intl (Little Rock)|34.7294|-92.2243|AR|reg|America/Chicago
XNA|Northwest Arkansas National|36.2819|-94.3068|AR|reg|America/Chicago
FSM|Fort Smith Regional|35.3366|-94.3674|AR|sm|America/Chicago
TXK|Texarkana Regional|33.4537|-93.9910|AR|sm|America/Chicago
HRO|Boone County Airport (Harrison)|36.2615|-93.1547|AR|sm|America/Chicago
HOT|Memorial Field (Hot Springs)|34.4780|-93.0962|AR|sm|America/Chicago
ELD|South Arkansas Regional (El Dorado)|33.2210|-92.8133|AR|sm|America/Chicago
JBR|Jonesboro Municipal|35.8317|-90.6464|AR|sm|America/Chicago
MSY|Louis Armstrong New Orleans Intl|29.9934|-90.2580|LA|hub|America/Chicago
BTR|Baton Rouge Metropolitan|30.5332|-91.1496|LA|reg|America/Chicago
SHV|Shreveport Regional|32.4466|-93.8256|LA|sm|America/Chicago
LFT|Lafayette Regional|30.2053|-91.9876|LA|sm|America/Chicago
MLU|Monroe Regional|32.5109|-92.0377|LA|sm|America/Chicago
AEX|Alexandria International|31.3274|-92.5486|LA|sm|America/Chicago
LCH|Lake Charles Regional|30.1261|-93.2233|LA|sm|America/Chicago
ATL|Hartsfield-Jackson Atlanta Intl|33.6407|-84.4277|GA|hub|America/New_York
SAV|Savannah/Hilton Head International|32.1276|-81.2021|GA|reg|America/New_York
AGS|Augusta Regional|33.3699|-81.9645|GA|sm|America/New_York
CSG|Columbus Airport (GA)|32.5163|-84.9389|GA|sm|America/New_York
ABY|Southwest Georgia Regional (Albany)|31.5355|-84.1945|GA|sm|America/New_York
BQK|Brunswick Golden Isles|31.2588|-81.4665|GA|sm|America/New_York
VLD|Valdosta Regional|30.7825|-83.2767|GA|sm|America/New_York
MCO|Orlando International|28.4312|-81.3081|FL|hub|America/New_York
MIA|Miami International|25.7959|-80.2870|FL|hub|America/New_York
FLL|Fort Lauderdale-Hollywood Intl|26.0742|-80.1506|FL|hub|America/New_York
TPA|Tampa International|27.9755|-82.5332|FL|hub|America/New_York
RSW|Southwest Florida Intl (Fort Myers)|26.5362|-81.7552|FL|hub|America/New_York
JAX|Jacksonville International|30.4941|-81.6879|FL|hub|America/New_York
PBI|Palm Beach International|26.6832|-80.0956|FL|hub|America/New_York
SRQ|Sarasota-Bradenton International|27.3954|-82.5544|FL|reg|America/New_York
SFB|Orlando Sanford International|28.7776|-81.2375|FL|reg|America/New_York
PIE|St. Pete-Clearwater International|27.9102|-82.6874|FL|reg|America/New_York
PNS|Pensacola International|30.4734|-87.1866|FL|reg|America/Chicago
VPS|Destin-Fort Walton Beach|30.4832|-86.5254|FL|reg|America/Chicago
ECP|Northwest Florida Beaches (Panama City)|30.3571|-85.7954|FL|reg|America/Chicago
PGD|Punta Gorda Airport|26.9202|-81.9905|FL|reg|America/New_York
EYW|Key West International|24.5561|-81.7596|FL|reg|America/New_York
TLH|Tallahassee International|30.3965|-84.3503|FL|sm|America/New_York
DAB|Daytona Beach International|29.1799|-81.0581|FL|sm|America/New_York
MLB|Melbourne Orlando International|28.1028|-80.6453|FL|sm|America/New_York
GNV|Gainesville Regional|29.6900|-82.2718|FL|sm|America/New_York
VRB|Vero Beach Regional|27.6556|-80.4179|FL|sm|America/New_York
JFK|John F. Kennedy International|40.6413|-73.7781|NY|hub|America/New_York
LGA|LaGuardia Airport|40.7769|-73.8740|NY|hub|America/New_York
EWR|Newark Liberty International|40.6895|-74.1745|NJ|hub|America/New_York
BUF|Buffalo Niagara International|42.9405|-78.7322|NY|reg|America/New_York
ROC|Frederick Douglass Greater Rochester|43.1189|-77.6724|NY|reg|America/New_York
SYR|Syracuse Hancock International|43.1112|-76.1063|NY|reg|America/New_York
ALB|Albany International|42.7483|-73.8017|NY|reg|America/New_York
ISP|Long Island MacArthur (Islip)|40.7952|-73.1002|NY|reg|America/New_York
HPN|Westchester County (White Plains)|41.0670|-73.7076|NY|reg|America/New_York
SWF|New York Stewart International|41.5041|-74.1048|NY|sm|America/New_York
ITH|Ithaca Tompkins International|42.4910|-76.4584|NY|sm|America/New_York
ELM|Elmira/Corning Regional|42.1599|-76.8916|NY|sm|America/New_York
BGM|Greater Binghamton Airport|42.2087|-75.9798|NY|sm|America/New_York
PBG|Plattsburgh International|44.6509|-73.4681|NY|sm|America/New_York
IAG|Niagara Falls International|43.1073|-78.9462|NY|sm|America/New_York
ART|Watertown International (NY)|43.9919|-76.0217|NY|sm|America/New_York
OGS|Ogdensburg International|44.6819|-75.4655|NY|sm|America/New_York
SLK|Adirondack Regional (Saranac Lake)|44.3853|-74.2062|NY|sm|America/New_York
ACY|Atlantic City International|39.4576|-74.5772|NJ|sm|America/New_York
TTN|Trenton-Mercer Airport|40.2767|-74.8135|NJ|sm|America/New_York
BOS|Boston Logan International|42.3656|-71.0096|MA|hub|America/New_York
ORH|Worcester Regional|42.2673|-71.8757|MA|sm|America/New_York
ACK|Nantucket Memorial|41.2531|-70.0602|MA|sm|America/New_York
MVY|Martha's Vineyard Airport|41.3931|-70.6143|MA|sm|America/New_York
HYA|Cape Cod Gateway (Hyannis)|41.6693|-70.2804|MA|sm|America/New_York
PVC|Provincetown Municipal|42.0719|-70.2214|MA|sm|America/New_York
PVD|Rhode Island T.F. Green Intl|41.7240|-71.4282|RI|reg|America/New_York
BDL|Bradley International (Hartford)|41.9389|-72.6832|CT|hub|America/New_York
HVN|Tweed New Haven Airport|41.2637|-72.8868|CT|sm|America/New_York
MHT|Manchester-Boston Regional|42.9326|-71.4357|NH|reg|America/New_York
PSM|Portsmouth International at Pease|43.0779|-70.8233|NH|sm|America/New_York
LEB|Lebanon Municipal (NH)|43.6261|-72.3042|NH|sm|America/New_York
BTV|Patrick Leahy Burlington Intl|44.4719|-73.1533|VT|reg|America/New_York
RUT|Rutland Southern Vermont Regional|43.5294|-72.9496|VT|sm|America/New_York
PWM|Portland International Jetport (ME)|43.6462|-70.3093|ME|reg|America/New_York
BGR|Bangor International|44.8074|-68.8281|ME|sm|America/New_York
PQI|Presque Isle International|46.6889|-68.0448|ME|sm|America/New_York
BHB|Hancock County-Bar Harbor|44.4498|-68.3616|ME|sm|America/New_York
RKD|Knox County Regional (Rockland)|44.0601|-69.0992|ME|sm|America/New_York
PHL|Philadelphia International|39.8744|-75.2424|PA|hub|America/New_York
PIT|Pittsburgh International|40.4915|-80.2329|PA|hub|America/New_York
MDT|Harrisburg International|40.1935|-76.7634|PA|reg|America/New_York
ABE|Lehigh Valley International (Allentown)|40.6521|-75.4408|PA|sm|America/New_York
AVP|Wilkes-Barre/Scranton Intl|41.3385|-75.7234|PA|sm|America/New_York
SCE|State College Regional|40.8493|-77.8487|PA|sm|America/New_York
ERI|Erie International|42.0831|-80.1739|PA|sm|America/New_York
LBE|Arnold Palmer Regional (Latrobe)|40.2759|-79.4048|PA|sm|America/New_York
IPT|Williamsport Regional|41.2418|-76.9211|PA|sm|America/New_York
AOO|Altoona-Blair County|40.2964|-78.3200|PA|sm|America/New_York
JST|John Murtha Johnstown-Cambria|40.3161|-78.8339|PA|sm|America/New_York
DUJ|DuBois Regional|41.1783|-78.8987|PA|sm|America/New_York
BFD|Bradford Regional|41.8031|-78.6401|PA|sm|America/New_York
LNS|Lancaster Airport (PA)|40.1217|-76.2961|PA|sm|America/New_York
ILG|Wilmington Airport (DE)|39.6787|-75.6065|DE|sm|America/New_York
BWI|Baltimore/Washington International|39.1774|-76.6684|MD|hub|America/New_York
SBY|Salisbury Regional|38.3405|-75.5103|MD|sm|America/New_York
HGR|Hagerstown Regional|39.7079|-77.7295|MD|sm|America/New_York
DCA|Ronald Reagan Washington National|38.8512|-77.0402|VA|hub|America/New_York
IAD|Washington Dulles International|38.9531|-77.4565|VA|hub|America/New_York
RIC|Richmond International|37.5052|-77.3197|VA|reg|America/New_York
ORF|Norfolk International|36.8946|-76.2012|VA|reg|America/New_York
ROA|Roanoke-Blacksburg Regional|37.3255|-79.9754|VA|sm|America/New_York
CHO|Charlottesville Albemarle|38.1386|-78.4529|VA|sm|America/New_York
PHF|Newport News/Williamsburg Intl|37.1319|-76.4930|VA|sm|America/New_York
LYH|Lynchburg Regional|37.3267|-79.2004|VA|sm|America/New_York
SHD|Shenandoah Valley Regional|38.2638|-78.8964|VA|sm|America/New_York
CRW|West Virginia Intl Yeager (Charleston)|38.3731|-81.5932|WV|sm|America/New_York
HTS|Tri-State Airport (Huntington)|38.3667|-82.5580|WV|sm|America/New_York
CKB|North Central West Virginia (Clarksburg)|39.2966|-80.2281|WV|sm|America/New_York
MGW|Morgantown Municipal|39.6429|-79.9163|WV|sm|America/New_York
LWB|Greenbrier Valley (Lewisburg)|37.8583|-80.3995|WV|sm|America/New_York
BKW|Raleigh County Memorial (Beckley)|37.7873|-81.1242|WV|sm|America/New_York
PKB|Mid-Ohio Valley Regional (Parkersburg)|39.3451|-81.4392|WV|sm|America/New_York
CLT|Charlotte Douglas International|35.2140|-80.9431|NC|hub|America/New_York
RDU|Raleigh-Durham International|35.8801|-78.7880|NC|hub|America/New_York
GSO|Piedmont Triad International (Greensboro)|36.0978|-79.9373|NC|reg|America/New_York
AVL|Asheville Regional|35.4362|-82.5418|NC|reg|America/New_York
ILM|Wilmington International (NC)|34.2706|-77.9026|NC|reg|America/New_York
FAY|Fayetteville Regional|34.9912|-78.8803|NC|sm|America/New_York
OAJ|Albert J. Ellis (Jacksonville NC)|34.8292|-77.6121|NC|sm|America/New_York
EWN|Coastal Carolina Regional (New Bern)|35.0730|-77.0429|NC|sm|America/New_York
PGV|Pitt-Greenville Airport|35.6352|-77.3853|NC|sm|America/New_York
USA|Concord-Padgett Regional|35.3878|-80.7091|NC|sm|America/New_York
CHS|Charleston International|32.8986|-80.0405|SC|hub|America/New_York
MYR|Myrtle Beach International|33.6797|-78.9283|SC|reg|America/New_York
GSP|Greenville-Spartanburg International|34.8957|-82.2189|SC|reg|America/New_York
CAE|Columbia Metropolitan|33.9388|-81.1195|SC|reg|America/New_York
HHH|Hilton Head Island Airport|32.2244|-80.6975|SC|sm|America/New_York
FLO|Florence Regional|34.1854|-79.7239|SC|sm|America/New_York
BNA|Nashville International|36.1263|-86.6774|TN|hub|America/Chicago
MEM|Memphis International|35.0424|-89.9767|TN|hub|America/Chicago
TYS|McGhee Tyson Airport (Knoxville)|35.8110|-83.9940|TN|reg|America/New_York
CHA|Chattanooga Metropolitan|35.0353|-85.2038|TN|reg|America/New_York
TRI|Tri-Cities Airport (TN/VA)|36.4752|-82.4074|TN|sm|America/New_York
MKL|McKellar-Sipes Regional (Jackson TN)|35.5999|-88.9156|TN|sm|America/Chicago
BHM|Birmingham-Shuttlesworth International|33.5629|-86.7535|AL|reg|America/Chicago
HSV|Huntsville International|34.6372|-86.7751|AL|reg|America/Chicago
MOB|Mobile Regional|30.6912|-88.2428|AL|sm|America/Chicago
BFM|Mobile International (Brookley)|30.6268|-88.0681|AL|sm|America/Chicago
MGM|Montgomery Regional|32.3006|-86.3940|AL|sm|America/Chicago
DHN|Dothan Regional|31.3213|-85.4496|AL|sm|America/Chicago
MSL|Northwest Alabama Regional (Muscle Shoals)|34.7453|-87.6102|AL|sm|America/Chicago
JAN|Jackson-Medgar Wiley Evers Intl|32.3112|-90.0759|MS|reg|America/Chicago
GPT|Gulfport-Biloxi International|30.4073|-89.0701|MS|sm|America/Chicago
GTR|Golden Triangle Regional (Columbus MS)|33.4503|-88.5914|MS|sm|America/Chicago
PIB|Hattiesburg-Laurel Regional|31.4671|-89.3371|MS|sm|America/Chicago
MEI|Meridian Regional (Key Field)|32.3326|-88.7519|MS|sm|America/Chicago
TUP|Tupelo Regional|34.2681|-88.7699|MS|sm|America/Chicago
GLH|Greenville Mid-Delta|33.4829|-90.9856|MS|sm|America/Chicago
CVG|Cincinnati/Northern Kentucky Intl|39.0488|-84.6678|KY|hub|America/New_York
SDF|Louisville Muhammad Ali Intl|38.1744|-85.7360|KY|reg|America/New_York
LEX|Blue Grass Airport (Lexington)|38.0365|-84.6059|KY|reg|America/New_York
PAH|Barkley Regional (Paducah)|37.0608|-88.7738|KY|sm|America/Chicago
OWB|Owensboro-Daviess County|37.7401|-87.1668|KY|sm|America/Chicago
CLE|Cleveland Hopkins International|41.4117|-81.8498|OH|hub|America/New_York
CMH|John Glenn Columbus International|39.9980|-82.8919|OH|hub|America/New_York
LCK|Rickenbacker International (Columbus)|39.8138|-82.9278|OH|sm|America/New_York
DAY|Dayton International|39.9024|-84.2194|OH|reg|America/New_York
CAK|Akron-Canton Airport|40.9161|-81.4422|OH|sm|America/New_York
TOL|Eugene F. Kranz Toledo Express|41.5868|-83.8078|OH|sm|America/New_York
DTW|Detroit Metropolitan Wayne County|42.2124|-83.3534|MI|hub|America/New_York
GRR|Gerald R. Ford Intl (Grand Rapids)|42.8808|-85.5228|MI|reg|America/New_York
FNT|Bishop International (Flint)|42.9654|-83.7436|MI|sm|America/New_York
TVC|Cherry Capital Airport (Traverse City)|44.7414|-85.5822|MI|sm|America/New_York
AZO|Kalamazoo/Battle Creek Intl|42.2349|-85.5521|MI|sm|America/New_York
LAN|Capital Region Intl (Lansing)|42.7787|-84.5874|MI|sm|America/New_York
MBS|MBS International (Saginaw)|43.5329|-84.0796|MI|sm|America/New_York
MQT|Marquette Sawyer Regional|46.3536|-87.3954|MI|sm|America/New_York
PLN|Pellston Regional|45.5709|-84.7967|MI|sm|America/New_York
APN|Alpena County Regional|45.0781|-83.5603|MI|sm|America/New_York
CIU|Chippewa County Intl (Sault Ste Marie)|46.2508|-84.4724|MI|sm|America/New_York
ESC|Delta County (Escanaba)|45.7227|-87.0937|MI|sm|America/New_York
IMT|Ford Airport (Iron Mountain)|45.8184|-88.1145|MI|sm|America/Chicago
CMX|Houghton County Memorial|47.1684|-88.4891|MI|sm|America/New_York
IWD|Gogebic-Iron County (Ironwood)|46.5275|-90.1314|MI|sm|America/Chicago
MKG|Muskegon County Airport|43.1695|-86.2382|MI|sm|America/New_York
IND|Indianapolis International|39.7173|-86.2944|IN|hub|America/New_York
FWA|Fort Wayne International|40.9785|-85.1951|IN|sm|America/New_York
SBN|South Bend International|41.7087|-86.3173|IN|sm|America/New_York
EVV|Evansville Regional|38.0370|-87.5324|IN|sm|America/Chicago
LAF|Purdue University Airport|40.4123|-86.9369|IN|sm|America/New_York
PIA|General Wayne A. Downing Peoria|40.6642|-89.6933|IL|sm|America/Chicago
BMI|Central Illinois Regional (Bloomington)|40.4771|-88.9159|IL|sm|America/Chicago
CMI|University of Illinois Willard (Champaign)|40.0392|-88.2781|IL|sm|America/Chicago
SPI|Abraham Lincoln Capital (Springfield IL)|39.8441|-89.6779|IL|sm|America/Chicago
RFD|Chicago Rockford International|42.1954|-89.0972|IL|sm|America/Chicago
BLV|MidAmerica St. Louis (Belleville)|38.5452|-89.8352|IL|sm|America/Chicago
DEC|Decatur Airport|39.8346|-88.8657|IL|sm|America/Chicago
MWA|Veterans Airport of Southern Illinois|37.7550|-89.0111|IL|sm|America/Chicago
UIN|Quincy Regional|39.9427|-91.1946|IL|sm|America/Chicago
MKE|Milwaukee Mitchell International|42.9472|-87.8966|WI|hub|America/Chicago
MSN|Dane County Regional (Madison)|43.1399|-89.3375|WI|reg|America/Chicago
GRB|Green Bay Austin Straubel Intl|44.4851|-88.1296|WI|sm|America/Chicago
ATW|Appleton International|44.2581|-88.5191|WI|sm|America/Chicago
CWA|Central Wisconsin (Mosinee)|44.7776|-89.6668|WI|sm|America/Chicago
LSE|La Crosse Regional|43.8790|-91.2567|WI|sm|America/Chicago
EAU|Chippewa Valley Regional (Eau Claire)|44.8658|-91.4843|WI|sm|America/Chicago
RHI|Rhinelander-Oneida County|45.6312|-89.4675|WI|sm|America/Chicago
ANC|Ted Stevens Anchorage International|61.1744|-149.9964|AK|hub|America/Anchorage
FAI|Fairbanks International|64.8151|-147.8564|AK|reg|America/Anchorage
JNU|Juneau International|58.3550|-134.5763|AK|sm|America/Anchorage
KTN|Ketchikan International|55.3556|-131.7137|AK|sm|America/Anchorage
SIT|Sitka Rocky Gutierrez|57.0471|-135.3616|AK|sm|America/Anchorage
BET|Bethel Airport|60.7798|-161.8380|AK|sm|America/Anchorage
ADQ|Kodiak Airport|57.7500|-152.4939|AK|sm|America/Anchorage
SCC|Deadhorse Airport (Prudhoe Bay)|70.1947|-148.4652|AK|sm|America/Anchorage
OME|Nome Airport|64.5122|-165.4453|AK|sm|America/Anchorage
OTZ|Ralph Wien Memorial (Kotzebue)|66.8847|-162.5985|AK|sm|America/Anchorage
BRW|Wiley Post–Will Rogers (Utqiagvik)|71.2854|-156.7660|AK|sm|America/Anchorage
HNL|Daniel K. Inouye Intl (Honolulu)|21.3187|-157.9225|HI|hub|Pacific/Honolulu
OGG|Kahului Airport (Maui)|20.8986|-156.4305|HI|hub|Pacific/Honolulu
KOA|Ellison Onizuka Kona International|19.7388|-156.0456|HI|reg|Pacific/Honolulu
LIH|Lihue Airport (Kauai)|21.9760|-159.3390|HI|reg|Pacific/Honolulu
ITO|Hilo International|19.7214|-155.0485|HI|sm|Pacific/Honolulu
LNY|Lanai Airport|20.7856|-156.9514|HI|sm|Pacific/Honolulu
MKK|Molokai Airport|21.1529|-157.0963|HI|sm|Pacific/Honolulu`.split('\n').map(r => {
  const [c, n, a, o, st, tier, tz] = r.split('|');
  return { c, n, ll: [+a, +o], st, tier, tz, west: C4_WESTERN_STATE_SET.has(st) || c === 'ORD' || c === 'MDW' };
});
const C4_AIRPORT_MAP = Object.fromEntries(C4_AIRPORTS.map(a => [a.c, a]));

// Live hydration of ALL scheduled-service US commercial airports from OurAirports (public domain, updated nightly)
const C4_AP_CACHE_KEY = 'c4_us_airports_ourairports_v1';
const C4_AP_CACHE_TTL = 14 * 86400000;
let c4AirportsHydrated = false, c4AirportsHydrating = false;

function _parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function _mergeUsAirports(list) {
  let added = 0;
  for (const a of (list || [])) {
    if (!a || !a.c || a.c.length !== 3 || C4_AIRPORT_MAP[a.c]) continue;
    if (!Number.isFinite(a.ll?.[0]) || !Number.isFinite(a.ll?.[1])) continue;
    const rec = {
      c: a.c.toUpperCase(),
      n: String(a.n || a.c).trim(),
      ll: [+a.ll[0].toFixed(4), +a.ll[1].toFixed(4)],
      st: String(a.st || '').toUpperCase().slice(0, 2),
      tier: a.tier || 'sm',
      tz: a.tz || C4_STATE_TZ[a.st] || 'America/Chicago',
      west: C4_WESTERN_STATE_SET.has(a.st) || a.c === 'ORD' || a.c === 'MDW'
    };
    C4_AIRPORTS.push(rec);
    C4_AIRPORT_MAP[rec.c] = rec;
    added++;
  }
  if (added > 0) {
    C4_AIRPORTS.sort((x, y) => {
      const tw = t => t === 'hub' ? 0 : t === 'reg' ? 1 : 2;
      return (y.west - x.west) || (tw(x.tier) - tw(y.tier)) || x.c.localeCompare(y.c);
    });
  }
  return added;
}

(function restoreCachedUsAirports() {
  try {
    const raw = localStorage.getItem(C4_AP_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (!obj || !obj.ts || Date.now() - obj.ts > C4_AP_CACHE_TTL || !Array.isArray(obj.list)) return;
    _mergeUsAirports(obj.list);
    c4AirportsHydrated = true;
  } catch {}
})();

async function c4EnsureAllUsAirports(onUpdate) {
  if (c4AirportsHydrated || c4AirportsHydrating) return C4_AIRPORTS.length;
  c4AirportsHydrating = true;
  const urls = [
    'https://davidmegginson.github.io/ourairports-data/airports.csv',
    'https://cdn.jsdelivr.net/gh/davidmegginson/ourairports-data@main/airports.csv'
  ];
  try {
    let csv = '';
    for (const u of urls) {
      try {
        const r = await fetchTimeout(u, {}, 9000);
        if (r.ok) { csv = await r.text(); break; }
      } catch {}
    }
    if (!csv) return C4_AIRPORTS.length;
    const lines = csv.split(/\r?\n/);
    if (lines.length < 10) return C4_AIRPORTS.length;
    const hdr = _parseCsvLine(lines[0]);
    const idx = name => hdr.indexOf(name);
    const iType = idx('type'), iName = idx('name'), iLat = idx('latitude_deg'), iLon = idx('longitude_deg'),
          iCountry = idx('iso_country'), iRegion = idx('iso_region'), iSched = idx('scheduled_service'),
          iIata = idx('iata_code'), iMuni = idx('municipality');
    const extras = [];
    for (let i = 1; i < lines.length; i++) {
      const ln = lines[i];
      if (!ln || !ln.includes(',"US",')) continue;
      const cols = _parseCsvLine(ln);
      if (cols[iCountry] !== 'US' || cols[iSched] !== 'yes') continue;
      const tp = cols[iType];
      if (tp !== 'large_airport' && tp !== 'medium_airport' && tp !== 'small_airport') continue;
      const iata = (cols[iIata] || '').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(iata) || C4_AIRPORT_MAP[iata]) continue;
      const lat = +cols[iLat], lon = +cols[iLon];
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const st = (cols[iRegion] || '').replace(/^US-/, '').toUpperCase().slice(0, 2);
      const rawName = (cols[iName] || iata).trim();
      const muni = (cols[iMuni] || '').trim();
      const name = (muni && !rawName.toLowerCase().includes(muni.toLowerCase())) ? `${rawName} (${muni})` : rawName;
      const tier = tp === 'large_airport' ? 'hub' : tp === 'medium_airport' ? 'reg' : 'sm';
      const tz = C4_STATE_TZ[st] || (lon < -114.5 ? 'America/Los_Angeles' : lon < -102 ? 'America/Denver' : lon < -86.5 ? 'America/Chicago' : 'America/New_York');
      extras.push({ c: iata, n: name, ll: [+lat.toFixed(4), +lon.toFixed(4)], st, tier, tz });
    }
    const added = _mergeUsAirports(extras);
    c4AirportsHydrated = true;
    try { localStorage.setItem(C4_AP_CACHE_KEY, JSON.stringify({ ts: Date.now(), list: extras })); } catch {}
    if (added > 0 && typeof onUpdate === 'function') onUpdate(added);
  } finally {
    c4AirportsHydrating = false;
  }
  return C4_AIRPORTS.length;
}

// =========================================================================
// Airport-Local Time Formatting & Timezone Conversion
// =========================================================================
function c4AirportTz(code) {
  return C4_AIRPORT_MAP[code]?.tz || 'America/Chicago';
}
function c4AirportTime(ms, code, includeDay) {
  const tz = c4AirportTz(code);
  const opts = { timeZone: tz, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
  if (includeDay) opts.weekday = 'short';
  try { return new Date(ms).toLocaleString('en-US', opts); }
  catch { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
}
function c4AirportDateStr(ms, code) {
  const tz = c4AirportTz(code);
  try { return new Date(ms).toLocaleDateString('en-CA', { timeZone: tz }); }
  catch { return new Date(ms).toISOString().slice(0, 10); }
}
function c4LocalDateTimeToMs(dateStr, timeStr, airportCode, tzOverride) {
  const mD = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const mT = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!mD || !mT) return NaN;
  const tz = (tzOverride && typeof tzOverride === 'string' && tzOverride.includes('/')) ? tzOverride : c4AirportTz(airportCode);
  const wallUtc = Date.UTC(+mD[1], +mD[2] - 1, +mD[3], +mT[1], +mT[2], 0, 0);
  const off1 = tzOffsetMins(tz, wallUtc) * 60000;
  let est = wallUtc - off1;
  const off2 = tzOffsetMins(tz, est) * 60000;
  if (off2 !== off1) est = wallUtc - off2;
  return est;
}

// =========================================================================
// US Airline IATA <-> ICAO Mapping & External Verification Links
// =========================================================================
const C4_CARRIER_INFO = {
  UA: { icao: 'UAL', name: 'United Airlines' },
  AA: { icao: 'AAL', name: 'American Airlines' },
  DL: { icao: 'DAL', name: 'Delta Air Lines' },
  WN: { icao: 'SWA', name: 'Southwest Airlines' },
  AS: { icao: 'ASA', name: 'Alaska Airlines' },
  B6: { icao: 'JBU', name: 'JetBlue' },
  NK: { icao: 'NKS', name: 'Spirit Airlines' },
  F9: { icao: 'FFT', name: 'Frontier Airlines' },
  G4: { icao: 'AAY', name: 'Allegiant Air' },
  SY: { icao: 'SCX', name: 'Sun Country Airlines' },
  HA: { icao: 'HAL', name: 'Hawaiian Airlines' },
  MX: { icao: 'MXY', name: 'Breeze Airways' },
  XP: { icao: 'VXP', name: 'Avelo Airlines' },
  OO: { icao: 'SKW', name: 'SkyWest Airlines' },
  YX: { icao: 'RPA', name: 'Republic Airways' },
  MQ: { icao: 'ENY', name: 'Envoy Air' },
  '9E': { icao: 'EDV', name: 'Endeavor Air' },
  OH: { icao: 'JIA', name: 'PSA Airlines' },
  YV: { icao: 'ASH', name: 'Mesa Airlines' },
  QX: { icao: 'QXE', name: 'Horizon Air' },
  '9K': { icao: 'KAP', name: 'Cape Air' },
  '3M': { icao: 'SIL', name: 'Silver Airways' },
  KG: { icao: 'LYM', name: 'Denver Air Connection' },
  '4B': { icao: 'BTQ', name: 'Boutique Air' }
};
const C4_ICAO_TO_IATA = Object.fromEntries(Object.entries(C4_CARRIER_INFO).map(([iata, v]) => [v.icao, iata]));

function c4ParseFlightCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let m = clean.match(/^([A-Z]{3})(\d{1,4}[A-Z]?)$/);
  if (m && C4_ICAO_TO_IATA[m[1]]) {
    const iata = C4_ICAO_TO_IATA[m[1]];
    return { iata: iata + m[2], icao: m[1] + m[2], carrierIata: iata, carrierIcao: m[1], num: m[2], airline: C4_CARRIER_INFO[iata]?.name || iata };
  }
  m = clean.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
  if (m) {
    const info = C4_CARRIER_INFO[m[1]];
    return { iata: m[1] + m[2], icao: (info?.icao || m[1]) + m[2], carrierIata: m[1], carrierIcao: info?.icao || m[1], num: m[2], airline: info?.name || m[1] };
  }
  return { iata: clean, icao: clean, carrierIata: '', carrierIcao: '', num: '', airline: '' };
}

function c4GoogleFlightsUrl(fromCode, toCode, ms, allowStops) {
  const d = c4AirportDateStr(ms || utcNow(), fromCode);
  const q = allowStops
    ? `One way flights from ${fromCode} to ${toCode} on ${d}`
    : `One way nonstop flights from ${fromCode} to ${toCode} on ${d}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}
function c4FlightAwareUrl(fltNum, fromCode, toCode) {
  if (fltNum) {
    const p = c4ParseFlightCode(fltNum);
    return `https://www.flightaware.com/live/flight/${encodeURIComponent(p.icao || p.iata)}`;
  }
  if (fromCode && toCode) return `https://www.flightaware.com/live/findflight?origin=K${encodeURIComponent(fromCode)}&destination=K${encodeURIComponent(toCode)}`;
  return `https://www.flightaware.com/live/airport/K${encodeURIComponent(fromCode || 'ORD')}`;
}
function c4FlightRadarUrl(fltNum, fromCode) {
  if (fltNum) {
    const p = c4ParseFlightCode(fltNum);
    return `https://www.flightradar24.com/data/flights/${encodeURIComponent((p.iata || fltNum).toLowerCase())}`;
  }
  return `https://www.flightradar24.com/data/airports/${encodeURIComponent((fromCode || 'ord').toLowerCase())}/departures`;
}
function c4GmapsDriveUrl(a, b) {
  return `https://www.google.com/maps/dir/?api=1&origin=${a[0].toFixed(5)},${a[1].toFixed(5)}&destination=${b[0].toFixed(5)},${b[1].toFixed(5)}&travelmode=driving`;
}
function c4GmapsWalkUrl(a, b) {
  return `https://www.google.com/maps/dir/?api=1&origin=${a[0].toFixed(5)},${a[1].toFixed(5)}&destination=${b[0].toFixed(5)},${b[1].toFixed(5)}&travelmode=walking`;
}
function c4UberDeepLink(a, b, label) {
  return `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=${a[0].toFixed(5)}&pickup[longitude]=${a[1].toFixed(5)}&dropoff[latitude]=${b[0].toFixed(5)}&dropoff[longitude]=${b[1].toFixed(5)}&dropoff[nickname]=${encodeURIComponent(label || 'Destination')}`;
}

// =========================================================================
// Live API Config, Pre-Configured Keys & Request-Limit Tracking
// ZERO estimated schedules, ZERO estimated prices, ZERO estimated drive times!
// =========================================================================
const C4_DEFAULT_KEYS = {
  tomtomKey: 'oVcUcxA8krjyYp5HIYqIvLoXOZVj6SC4',
  brightdataKey: '50839712-0eda-4214-9b45-aca137ab90b5',
  brightdataZone: 'serp_api1',
  avstackKey: '33482774e0f28b7df4815035d2cd878f'
};

const _c4ApiListeners = new Set();
const C4_API_STATE = {
  alerts: {},  // providerId -> { provider, code, msg, ts, dismissed }
  counts: {}   // providerId -> session request count
};

function c4OnApiAlert(fn) { _c4ApiListeners.add(fn); }
function _c4NotifyApiListeners(alertObj) {
  for (const fn of _c4ApiListeners) { try { fn(alertObj); } catch {} }
}
function c4CountApiReq(providerId) {
  C4_API_STATE.counts[providerId] = (C4_API_STATE.counts[providerId] || 0) + 1;
}
function c4ReportApiLimit(providerId, providerName, code, detail) {
  const prev = C4_API_STATE.alerts[providerId];
  const now = Date.now();
  const msg = `${providerName} request limit reached${code ? ` (${code})` : ''}${detail ? `: ${detail}` : ''}`;
  const isNew = !prev || prev.dismissed || (now - prev.ts > 120000) || prev.msg !== msg;
  const obj = { providerId, provider: providerName, code: String(code || 'LIMIT'), msg, ts: now, dismissed: false };
  C4_API_STATE.alerts[providerId] = obj;
  if (isNew) _c4NotifyApiListeners(obj);
  return obj;
}
function c4ClearApiAlert(providerId) {
  if (providerId && C4_API_STATE.alerts[providerId]) {
    C4_API_STATE.alerts[providerId].dismissed = true;
  } else if (!providerId) {
    for (const k of Object.keys(C4_API_STATE.alerts)) C4_API_STATE.alerts[k].dismissed = true;
  }
}
function c4GetActiveApiAlerts() {
  return Object.values(C4_API_STATE.alerts).filter(a => a && !a.dismissed);
}
function _c4IsLimitStatus(status, errCode, errMsg) {
  const s = Number(status) || 0;
  const txt = `${errCode || ''} ${errMsg || ''}`.toLowerCase();
  if (s === 429 || s === 402) return true;
  if (/usage_limit|rate_limit|daily_usage_limit|monthly_limit|quota|limit.?reach|limit.?exceed|too many request|out of credit|insufficient.?balance|client_10110|policy_20220|policy_20222|over_query_limit/.test(txt)) return true;
  return false;
}

function c4GetApiKeys() {
  const g = (k, defVal = '') => {
    try {
      const v = localStorage.getItem(k);
      if (v === '__NONE__') return '';
      if (v && v.trim()) return v.trim();
      return defVal;
    } catch { return defVal; }
  };
  return {
    brightdataKey: g('c4_brightdata_key', C4_DEFAULT_KEYS.brightdataKey),
    brightdataZone: g('c4_brightdata_zone', C4_DEFAULT_KEYS.brightdataZone),
    brightdataProxy: g('c4_brightdata_proxy', ''),
    serpKey: g('hideseek_serpapi_key', ''),
    airlabsKey: g('c4_airlabs_key', ''),
    adbKey: g('c4_aerodatabox_key', ''),
    avstackKey: g('hideseek_flight_api_key', C4_DEFAULT_KEYS.avstackKey),
    amadeusId: g('c4_amadeus_id', ''),
    amadeusSecret: g('c4_amadeus_secret', ''),
    amadeusEnv: g('c4_amadeus_env', 'test') || 'test',
    tomtomKey: g('c4_tomtom_key', C4_DEFAULT_KEYS.tomtomKey),
    mapboxToken: g('c4_mapbox_token', ''),
    orsKey: g('c4_ors_key', ''),
    uberUrl: g('hideseek_uber_api', '')
  };
}
function c4HasLiveApi() {
  const k = c4GetApiKeys();
  return !!(k.brightdataKey || k.serpKey || k.avstackKey || k.airlabsKey || k.adbKey || (k.amadeusId && k.amadeusSecret));
}
function c4HasTrafficApi() {
  const k = c4GetApiKeys();
  return !!(k.tomtomKey || k.mapboxToken);
}

// Amadeus OAuth2 token cache
let _amadeusToken = { key: '', token: '', exp: 0 };
async function _getAmadeusToken(id, secret, env) {
  const k = `${env}|${id}`;
  if (_amadeusToken.key === k && Date.now() < _amadeusToken.exp - 30000) return _amadeusToken.token;
  const host = env === 'prod' ? 'https://api.amadeus.com' : 'https://test.api.amadeus.com';
  const r = await fetchTimeout(`${host}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret })
  }, 7000);
  if (r.status === 429) c4ReportApiLimit('amadeus', 'Amadeus', 'HTTP 429', 'Rate/quota limit reached.');
  if (!r.ok) throw Error(`Amadeus auth HTTP ${r.status}`);
  const j = await r.json();
  _amadeusToken = { key: k, token: j.access_token, exp: Date.now() + (j.expires_in || 1500) * 1000 };
  return j.access_token;
}

function _parseIsoDurMins(iso) {
  const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?$/i);
  return m ? (+(m[1] || 0)) * 60 + (+(m[2] || 0)) : 0;
}

// Local CORS proxy auto-detection (activated automatically when served via `python3 serve_c4.py`)
let _c4LocalProxyPromise = null;
let _c4HasLocalProxy = false;
function c4DetectLocalProxy() {
  if (_c4LocalProxyPromise) return _c4LocalProxyPromise;
  if (typeof location === 'undefined' || (location.protocol !== 'http:' && location.protocol !== 'https:')) {
    _c4LocalProxyPromise = Promise.resolve(false);
    return _c4LocalProxyPromise;
  }
  _c4LocalProxyPromise = fetchTimeout('/api/health', { cache: 'no-store' }, 1200)
    .then(r => r.ok ? r.json() : null)
    .then(j => { _c4HasLocalProxy = !!(j && j.ok && j.proxy === 'c4-local'); return _c4HasLocalProxy; })
    .catch(() => { _c4HasLocalProxy = false; return false; });
  return _c4LocalProxyPromise;
}
if (typeof window !== 'undefined') c4DetectLocalProxy();

function _parseApiTimeToMs(str, airportCode, tzOverride) {
  if (!str) return NaN;
  const s = String(str).trim();
  if (/[Zz]$|[+-]\d{2}:?\d{2}$/.test(s)) return Date.parse(s.replace(' ', 'T'));
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m) return c4LocalDateTimeToMs(m[1], m[2], airportCode, tzOverride);
  return Date.parse(s);
}

// AviationStack ALWAYS puts airport local wall-clock time in departure/arrival timestamps
// while appending a fake "+00:00" offset (e.g. "2027-01-02T14:30:00+00:00" for 2:30 PM CST).
// Strip the fake offset and convert strictly using the airport's real IANA timezone!
function _parseAvstackTimeToMs(str, airportCode, apiTz) {
  if (!str) return NaN;
  const s = String(str).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m) return c4LocalDateTimeToMs(m[1], m[2], airportCode, apiTz);
  return Date.parse(s);
}

function _parseClockOnDate(timeTxt, dateStr, airportCode) {
  if (!timeTxt || !dateStr) return NaN;
  const m = String(timeTxt).trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return NaN;
  let hh = +m[1], mm = +m[2];
  const ap = (m[3] || '').toUpperCase();
  if (ap === 'PM' && hh < 12) hh += 12;
  if (ap === 'AM' && hh === 12) hh = 0;
  return c4LocalDateTimeToMs(dateStr, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, airportCode);
}

// Fetch AviationStack via local proxy (if serve_c4.py is running) or direct HTTPS with HTTP fallback
async function _fetchAvstackFlights(queryParams) {
  await c4DetectLocalProxy();
  if (_c4HasLocalProxy) {
    const r = await fetchTimeout(`/api/aviationstack?${queryParams}`, {}, 10000);
    const j = await r.json().catch(() => null);
    return { r, j };
  }
  const httpsUrl = `https://api.aviationstack.com/v1/flights?${queryParams}`;
  try {
    const r = await fetchTimeout(httpsUrl, {}, 9000);
    const j = await r.json().catch(() => null);
    if (j?.error?.code === 'https_access_restricted' && typeof location !== 'undefined' && location.protocol !== 'https:') {
      const r2 = await fetchTimeout(`http://api.aviationstack.com/v1/flights?${queryParams}`, {}, 9000);
      const j2 = await r2.json().catch(() => null);
      return { r: r2, j: j2 };
    }
    return { r, j };
  } catch (e) {
    if (typeof location !== 'undefined' && location.protocol !== 'https:') {
      const r2 = await fetchTimeout(`http://api.aviationstack.com/v1/flights?${queryParams}`, {}, 9000);
      const j2 = await r2.json().catch(() => null);
      return { r: r2, j: j2 };
    }
    throw e;
  }
}

// Parse Bright Data SERP JSON payload for Google Flights (strictly real extracted records, ZERO invented fields)
function _extractBrightDataFlights(payload, fromCode, toCode, dt, fromMs) {
  const orig = C4_AIRPORT_MAP[fromCode], dst = C4_AIRPORT_MAP[toCode];
  if (!orig || !dst || !payload) return [];
  let obj = payload;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch { return []; }
  }
  if (obj && typeof obj.body === 'string') {
    try { obj = JSON.parse(obj.body); } catch {}
  } else if (obj && obj.body && typeof obj.body === 'object') {
    obj = obj.body;
  }
  const candidates = [];
  const collect = (node, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (item && typeof item === 'object' && (item.flights || item.price || item.departure_airport || item.departure_time || item.airline || item.departure)) {
          candidates.push(item);
        }
        collect(item, depth + 1);
      }
      return;
    }
    for (const k of ['best_flights', 'other_flights', 'flights', 'flight_results', 'results', 'items', 'organic', 'travel', 'flights_results']) {
      if (Array.isArray(node[k])) collect(node[k], depth + 1);
      else if (node[k] && typeof node[k] === 'object') collect(node[k], depth + 1);
    }
  };
  collect(obj);

  const out = [], seen = new Set();
  for (const item of candidates) {
    const seg = Array.isArray(item.flights) ? (item.flights.length === 1 ? item.flights[0] : null) : item;
    if (!seg) continue;
    const rawPrice = item.price ?? seg.price ?? item.total_price;
    const priceNum = typeof rawPrice === 'number' ? Math.round(rawPrice) : Number(String(rawPrice || '').replace(/[^0-9.]/g, ''));
    const depRaw = seg.departure_airport?.time || seg.departure_time || seg.dep_time || seg.departure?.time || '';
    const arrRaw = seg.arrival_airport?.time || seg.arrival_time || seg.arr_time || seg.arrival?.time || '';
    let depMs = _parseApiTimeToMs(depRaw, fromCode);
    if (!Number.isFinite(depMs)) depMs = _parseClockOnDate(depRaw, dt, fromCode);
    let arrMs = _parseApiTimeToMs(arrRaw, toCode);
    if (!Number.isFinite(arrMs)) arrMs = _parseClockOnDate(arrRaw, dt, toCode);
    if (!Number.isFinite(depMs) || !Number.isFinite(arrMs)) continue;
    if (arrMs <= depMs) arrMs += 86400000;
    if (depMs < fromMs - 5 * 60000) continue;
    const fltNum = String(seg.flight_number || seg.flight_iata || '').replace(/\s+/g, '').toUpperCase();
    const airline = String(seg.airline || seg.airline_name || (fltNum ? c4ParseFlightCode(fltNum).airline : '') || 'Airline').trim();
    const durMins = Math.max(20, Math.round((arrMs - depMs) / 60000));
    const key = `${airline}|${fltNum}|${depMs}|${arrMs}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `bd:${fltNum || airline.slice(0, 4)}:${depMs}`,
      fltNum: fltNum || 'LIVE',
      airline,
      carrierCode: fltNum.slice(0, 2),
      from: fromCode, to: toCode,
      fromName: orig.n, toName: dst.n,
      fromLL: orig.ll, toLL: dst.ll,
      dep: depMs, schedDep: depMs, arr: arrMs,
      durMins, distMi: Math.round(miles(orig.ll, dst.ll)),
      price: (Number.isFinite(priceNum) && priceNum > 0) ? Math.round(priceNum) : null,
      delayMins: 0,
      source: 'Bright Data SERP (Live)'
    });
  }
  return out;
}

const _MAINLINE_CARRIERS = new Set(['UA', 'AA', 'DL', 'WN', 'AS', 'B6', 'NK', 'F9', 'G4', 'SY', 'HA', 'MX', 'XP']);

function _parseAvstackRecords(rows, orig, fromCode, toFilter, fromMs, allUsScope) {
  const byFlight = new Map();
  for (const f of (rows || [])) {
    const dstCode = (f.arrival?.iata || '').toUpperCase();
    const dst = C4_AIRPORT_MAP[dstCode];
    if (!dst || dst.c === fromCode) continue;
    if (toFilter && dst.c !== toFilter) continue;
    const depTz = f.departure?.timezone || orig.tz;
    const arrTz = f.arrival?.timezone || dst.tz;
    const depMs = _parseAvstackTimeToMs(f.departure?.estimated || f.departure?.scheduled, fromCode, depTz);
    const schedMs = _parseAvstackTimeToMs(f.departure?.scheduled, fromCode, depTz);
    let arrMs = _parseAvstackTimeToMs(f.arrival?.estimated || f.arrival?.scheduled, dstCode, arrTz);
    if (!Number.isFinite(depMs) || !Number.isFinite(arrMs)) continue;
    if (arrMs <= depMs && (arrMs + 86400000 - depMs) <= 16 * 3600000) arrMs += 86400000;
    if (arrMs <= depMs) continue;
    if (depMs < fromMs - 5 * 60000) continue;

    const fltNum = (f.flight?.iata || ((f.airline?.iata || '') + (f.flight?.number || ''))).replace(/\s+/g, '').toUpperCase();
    if (!fltNum) continue;
    const cCode = (f.airline?.iata || fltNum.slice(0, 2)).toUpperCase();
    const opCode = (f.flight?.codeshared?.flight_iata || fltNum).replace(/\s+/g, '').toUpperCase();
    const dedupKey = `${opCode}|${Math.round(depMs / 180000)}|${dst.c}`;
    const isCodeshare = !!f.flight?.codeshared;
    const isMainline = _MAINLINE_CARRIERS.has(cCode);
    const rank = (isMainline ? 2 : 0) + (isCodeshare ? 0 : 1);

    const rec = {
      id: `as:${fltNum}:${depMs}`,
      fltNum,
      airline: f.airline?.name || C4_CARRIER_INFO[cCode]?.name || cCode,
      carrierCode: cCode,
      from: fromCode, to: dst.c,
      fromName: orig.n, toName: dst.n,
      fromLL: orig.ll, toLL: dst.ll,
      dep: depMs, schedDep: Number.isFinite(schedMs) ? schedMs : depMs, arr: arrMs,
      durMins: Math.max(20, Math.round((arrMs - depMs) / 60000)),
      distMi: Math.round(miles(orig.ll, dst.ll)),
      price: null, // NEVER fabricate ticket price!
      delayMins: Number(f.departure?.delay) || 0,
      gate: f.departure?.gate || '', terminal: f.departure?.terminal || '',
      westDest: !!dst.west,
      _rank: rank,
      source: 'AviationStack (Live)'
    };
    const prev = byFlight.get(dedupKey);
    if (!prev || rec._rank > prev._rank) byFlight.set(dedupKey, rec);
  }
  let out = [...byFlight.values()];
  if (!toFilter && !allUsScope) {
    const westOnly = out.filter(f => f.westDest);
    if (westOnly.length) out = westOnly;
  }
  out.sort((a, b) => a.dep - b.dep || a.to.localeCompare(b.to));
  return out;
}

// Primary Real-Data Flight & Price Fetcher — NEVER fabricates schedules, flight numbers, durations, or prices!
async function c4FetchFlights(fromCode, toFilter, fromMs, ttOnly, allUsScope) {
  const orig = C4_AIRPORT_MAP[fromCode];
  if (!orig) return { flights: [], mode: 'none', providerLabel: 'Invalid airport', warning: '' };

  await c4DetectLocalProxy();
  const keys = c4GetApiKeys();
  const warnings = [];
  const dt = c4AirportDateStr(fromMs, fromCode);

  // 1. Bright Data SERP API — Live Google Flights schedules & USD prices
  //    Runs when destination is selected AND local proxy (`python3 serve_c4.py`) or custom proxy URL is active
  //    (avoids stalling 11s on browser CORS preflight rejections when opened without proxy).
  if (keys.brightdataKey && toFilter && C4_AIRPORT_MAP[toFilter]) {
    const endpoint = keys.brightdataProxy || (_c4HasLocalProxy ? '/api/brightdata' : '');
    if (endpoint) {
      try {
        c4CountApiReq('brightdata');
        const searchUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(`One way nonstop flights from ${fromCode} to ${toFilter} on ${dt}`)}&hl=en&gl=us&curr=USD&brd_json=1`;
        const r = await fetchTimeout(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + keys.brightdataKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            zone: keys.brightdataZone || 'serp_api1',
            url: searchUrl,
            format: 'json',
            country: 'us'
          })
        }, 16000);
        const brdErr = r.headers?.get('x-brd-err-code') || r.headers?.get('x-luminati-error') || '';
        if (r.ok) {
          const j = await r.json().catch(() => null);
          const liveOut = _extractBrightDataFlights(j, fromCode, toFilter, dt, fromMs);
          if (liveOut.length) {
            liveOut.sort((a, b) => a.dep - b.dep || (a.price || 99999) - (b.price || 99999));
            const hasP = liveOut.some(f => f.price != null);
            return {
              flights: liveOut,
              mode: hasP ? 'live_priced' : 'live_sched',
              providerLabel: hasP ? 'Bright Data SERP (Live Flights & Prices)' : 'Bright Data SERP (Live Flights)',
              warning: ''
            };
          }
          warnings.push('Bright Data SERP returned 0 parsed nonstop flights for this pair');
        } else {
          const errBody = await r.text().catch(() => '');
          if (_c4IsLimitStatus(r.status, brdErr, errBody)) {
            c4ReportApiLimit('brightdata', 'Bright Data SERP API', brdErr || `HTTP ${r.status}`, errBody.slice(0, 140) || 'Quota/rate limit reached.');
            warnings.push(`Bright Data SERP LIMIT REACHED (HTTP ${r.status}${brdErr ? ' ' + brdErr : ''})`);
          } else {
            warnings.push(`Bright Data SERP HTTP ${r.status}${brdErr ? ' (' + brdErr + ')' : ''}`);
          }
        }
      } catch (e) {
        warnings.push(`Bright Data SERP: ${e?.message || 'proxy request failed'}`);
      }
    } else {
      warnings.push('Bright Data SERP skipped in direct browser mode (run `python3 serve_c4.py` for CORS-free live Google Flights prices)');
    }
  }

  // 2. SerpApi Google Flights — REAL Google Flights nonstop schedules + exact USD prices (if configured)
  if (keys.serpKey && toFilter && C4_AIRPORT_MAP[toFilter]) {
    try {
      c4CountApiReq('serpapi');
      const u = `https://serpapi.com/search.json?engine=google_flights&departure_id=${encodeURIComponent(fromCode)}&arrival_id=${encodeURIComponent(toFilter)}&outbound_date=${dt}&type=2&stops=1&currency=USD&api_key=${encodeURIComponent(keys.serpKey)}`;
      const r = await fetchTimeout(u, {}, 8500);
      if (r.ok) {
        const j = await r.json();
        if (j.error) {
          if (_c4IsLimitStatus(r.status, '', j.error)) c4ReportApiLimit('serpapi', 'SerpApi', 'LIMIT', j.error);
          warnings.push(`SerpApi: ${j.error}`);
        } else {
          const dst = C4_AIRPORT_MAP[toFilter];
          const flts = [...(j.best_flights || []), ...(j.other_flights || [])];
          const liveOut = [];
          for (const f of flts) {
            if (!f.flights?.length || f.flights.length > 1) continue;
            const seg = f.flights[0];
            const depMs = _parseApiTimeToMs(seg.departure_airport?.time, fromCode);
            const arrMs = _parseApiTimeToMs(seg.arrival_airport?.time, toFilter);
            if (!Number.isFinite(depMs) || !Number.isFinite(arrMs) || depMs < fromMs - 5 * 60000) continue;
            const fltNum = String(seg.flight_number || '').replace(/\s+/g, '');
            const durMins = Number(seg.duration) || Math.round((arrMs - depMs) / 60000);
            const pNum = Number(f.price);
            liveOut.push({
              id: `gf:${fltNum || 'GF'}:${depMs}`,
              fltNum: fltNum || 'LIVE',
              airline: seg.airline || 'Airline',
              carrierCode: fltNum.slice(0, 2),
              from: fromCode, to: toFilter,
              fromName: orig.n, toName: dst.n,
              fromLL: orig.ll, toLL: dst.ll,
              dep: depMs, schedDep: depMs, arr: arrMs,
              durMins, distMi: Math.round(miles(orig.ll, dst.ll)),
              price: (Number.isFinite(pNum) && pNum > 0) ? Math.round(pNum) : null,
              delayMins: 0,
              source: 'Google Flights (SerpApi Live)'
            });
          }
          if (liveOut.length) {
            liveOut.sort((a, b) => a.dep - b.dep || (a.price || 99999) - (b.price || 99999));
            return { flights: liveOut, mode: 'live_priced', providerLabel: 'Google Flights (SerpApi Live)', warning: '' };
          }
        }
      } else {
        if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('serpapi', 'SerpApi', `HTTP ${r.status}`, 'Monthly/rate search limit reached.');
        warnings.push(`SerpApi HTTP ${r.status}`);
      }
    } catch (e) { warnings.push('SerpApi: ' + (e?.message || 'CORS/network error')); }
  }

  // 3. Amadeus Self-Service API — REAL live flights + REAL USD prices (if configured)
  if (keys.amadeusId && keys.amadeusSecret && toFilter && C4_AIRPORT_MAP[toFilter]) {
    try {
      c4CountApiReq('amadeus');
      const tok = await _getAmadeusToken(keys.amadeusId, keys.amadeusSecret, keys.amadeusEnv);
      const host = keys.amadeusEnv === 'prod' ? 'https://api.amadeus.com' : 'https://test.api.amadeus.com';
      const u = `${host}/v2/shopping/flight-offers?originLocationCode=${encodeURIComponent(fromCode)}&destinationLocationCode=${encodeURIComponent(toFilter)}&departureDate=${dt}&adults=1&nonStop=true&currencyCode=USD&max=25`;
      const r = await fetchTimeout(u, { headers: { Authorization: 'Bearer ' + tok } }, 8000);
      if (r.ok) {
        const j = await r.json();
        const dst = C4_AIRPORT_MAP[toFilter];
        const carriers = j.dictionaries?.carriers || {};
        const liveOut = [];
        for (const off of (j.data || [])) {
          const seg = off.itineraries?.[0]?.segments?.[0];
          if (!seg || off.itineraries[0].segments.length > 1) continue;
          const depMs = _parseApiTimeToMs(seg.departure?.at, fromCode);
          const arrMs = _parseApiTimeToMs(seg.arrival?.at, toFilter);
          if (!Number.isFinite(depMs) || !Number.isFinite(arrMs) || depMs < fromMs - 5 * 60000) continue;
          const fltNum = (seg.carrierCode || '') + (seg.number || '');
          const durMins = _parseIsoDurMins(seg.duration) || Math.max(20, Math.round((arrMs - depMs) / 60000));
          const price = Math.round(Number(off.price?.grandTotal || off.price?.total) || 0);
          liveOut.push({
            id: `ama:${fltNum}:${depMs}`,
            fltNum,
            airline: carriers[seg.carrierCode] || C4_CARRIER_INFO[seg.carrierCode]?.name || seg.carrierCode || 'Airline',
            carrierCode: seg.carrierCode || '',
            from: fromCode, to: toFilter,
            fromName: orig.n, toName: dst.n,
            fromLL: orig.ll, toLL: dst.ll,
            dep: depMs, schedDep: depMs, arr: arrMs,
            durMins, distMi: Math.round(miles(orig.ll, dst.ll)),
            price: price > 0 ? price : null,
            delayMins: 0,
            source: 'Amadeus (Live)'
          });
        }
        if (liveOut.length) {
          liveOut.sort((a, b) => a.dep - b.dep || (a.price || 99999) - (b.price || 99999));
          return { flights: liveOut, mode: 'live_priced', providerLabel: 'Amadeus Live Flights & Prices', warning: '' };
        }
      } else {
        if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('amadeus', 'Amadeus', `HTTP ${r.status}`, 'Monthly/rate quota reached.');
        warnings.push(`Amadeus HTTP ${r.status}`);
      }
    } catch (e) { warnings.push('Amadeus: ' + (e?.message || 'failed')); }
  }

  // 4. AviationStack — Live real scheduled departures & airport-local timezone parsing (NEVER invents fares!)
  if (keys.avstackKey) {
    try {
      c4CountApiReq('aviationstack');
      const baseQs = `access_key=${encodeURIComponent(keys.avstackKey)}&dep_iata=${encodeURIComponent(fromCode)}${toFilter ? '&arr_iata=' + encodeURIComponent(toFilter) : ''}&flight_status=scheduled&limit=100`;
      const { r, j } = await _fetchAvstackFlights(baseQs);
      if (j?.error) {
        const ec = j.error.code || `HTTP ${r.status}`;
        const em = j.error.message || 'API error';
        if (_c4IsLimitStatus(r.status, ec, em)) {
          c4ReportApiLimit('aviationstack', 'AviationStack', ec, em);
          warnings.push(`AviationStack LIMIT REACHED (${ec}): ${em}`);
        } else {
          warnings.push(`AviationStack (${ec}): ${em}`);
        }
      } else if (r.ok && j) {
        let liveOut = _parseAvstackRecords(j.data, orig, fromCode, toFilter, fromMs, allUsScope);
        // If specific destination had 0 scheduled rows, check once without status filter (e.g. boarding/delayed flights)
        if (!liveOut.length && toFilter) {
          c4CountApiReq('aviationstack');
          const fbQs = `access_key=${encodeURIComponent(keys.avstackKey)}&dep_iata=${encodeURIComponent(fromCode)}&arr_iata=${encodeURIComponent(toFilter)}&limit=50`;
          const fb = await _fetchAvstackFlights(fbQs).catch(() => null);
          if (fb?.r?.ok && fb?.j && !fb.j.error) {
            liveOut = _parseAvstackRecords(fb.j.data, orig, fromCode, toFilter, fromMs, allUsScope);
          }
        }
        if (liveOut.length) {
          return {
            flights: liveOut,
            mode: 'live_sched',
            providerLabel: `AviationStack Live Departures (${liveOut.length} real flights · enter real $ on booking)`,
            warning: warnings.length ? warnings.join(' · ') : ''
          };
        }
        const rawCount = (j.data || []).length;
        warnings.push(rawCount > 0
          ? `AviationStack returned ${rawCount} flight(s) from ${fromCode}${toFilter ? ' to ' + toFilter : ''}, none upcoming after ${c4AirportTime(fromMs, fromCode)}${ttOnly ? ' (virtual clock ahead of today’s live board)' : ''}`
          : `No nonstop scheduled flights found on AviationStack from ${fromCode}${toFilter ? ' to ' + toFilter : ''} (try + Book Real Flight for connecting flights!)`);
      } else {
        if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('aviationstack', 'AviationStack', `HTTP ${r.status}`, 'Monthly/rate request limit reached.');
        warnings.push(`AviationStack HTTP ${r.status}`);
      }
    } catch (e) { warnings.push('AviationStack: ' + (e?.message || 'network/CORS error — run `python3 serve_c4.py` if browser blocked it')); }
  }

  // 5. AirLabs API v9 (optional, if configured)
  if (keys.airlabsKey) {
    try {
      c4CountApiReq('airlabs');
      const u = `https://airlabs.co/api/v9/schedules?dep_iata=${encodeURIComponent(fromCode)}${toFilter ? '&arr_iata=' + encodeURIComponent(toFilter) : ''}&api_key=${encodeURIComponent(keys.airlabsKey)}`;
      const r = await fetchTimeout(u, {}, 7500);
      const j = await r.json().catch(() => null);
      if (j?.error) {
        const ec = j.error.code || `HTTP ${r.status}`;
        if (_c4IsLimitStatus(r.status, ec, j.error.message)) c4ReportApiLimit('airlabs', 'AirLabs', ec, j.error.message);
        warnings.push(`AirLabs: ${j.error.message || ec}`);
      } else if (r.ok && j) {
        const liveOut = [];
        for (const f of (j.response || [])) {
          if (f.cs_flight_iata) continue;
          const dstCode = (f.arr_iata || '').toUpperCase();
          const dst = C4_AIRPORT_MAP[dstCode];
          if (!dst || dst.c === fromCode) continue;
          if (toFilter && dst.c !== toFilter) continue;
          const depMs = (f.dep_estimated_ts || f.dep_time_ts) ? (f.dep_estimated_ts || f.dep_time_ts) * 1000 : _parseApiTimeToMs(f.dep_estimated || f.dep_time, fromCode);
          const schedDepMs = f.dep_time_ts ? f.dep_time_ts * 1000 : _parseApiTimeToMs(f.dep_time, fromCode);
          const arrMs = (f.arr_estimated_ts || f.arr_time_ts) ? (f.arr_estimated_ts || f.arr_time_ts) * 1000 : _parseApiTimeToMs(f.arr_estimated || f.arr_time, dstCode);
          if (!Number.isFinite(depMs) || !Number.isFinite(arrMs) || arrMs <= depMs || depMs < fromMs - 5 * 60000) continue;
          const fltNum = (f.flight_iata || ((f.airline_iata || '') + (f.flight_number || ''))).toUpperCase();
          if (!fltNum) continue;
          const durMins = Number(f.duration) || Math.max(20, Math.round((arrMs - depMs) / 60000));
          const cCode = (f.airline_iata || fltNum.slice(0, 2)).toUpperCase();
          liveOut.push({
            id: `al:${fltNum}:${depMs}`,
            fltNum,
            airline: C4_CARRIER_INFO[cCode]?.name || cCode,
            carrierCode: cCode,
            from: fromCode, to: dst.c,
            fromName: orig.n, toName: dst.n,
            fromLL: orig.ll, toLL: dst.ll,
            dep: depMs, schedDep: Number.isFinite(schedDepMs) ? schedDepMs : depMs, arr: arrMs,
            durMins, distMi: Math.round(miles(orig.ll, dst.ll)),
            price: null,
            delayMins: Number(f.dep_delayed || f.delayed) || 0,
            gate: f.dep_gate || '', terminal: f.dep_terminal || '',
            source: 'AirLabs (Live Schedule)'
          });
        }
        if (liveOut.length) {
          liveOut.sort((a, b) => a.dep - b.dep);
          return { flights: liveOut, mode: 'live_sched', providerLabel: 'AirLabs Live Departures (Enter real fare on booking)', warning: warnings.join(' · ') };
        }
      } else {
        if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('airlabs', 'AirLabs', `HTTP ${r.status}`, 'Monthly request limit reached.');
        warnings.push(`AirLabs HTTP ${r.status}`);
      }
    } catch (e) { warnings.push('AirLabs: ' + (e?.message || 'failed')); }
  }

  // 6. AeroDataBox (optional, if configured)
  if (keys.adbKey) {
    try {
      c4CountApiReq('aerodatabox');
      const u = `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${encodeURIComponent(fromCode)}?offsetMinutes=0&durationMinutes=720&direction=Departure&withCodeshared=false&withCancelled=false`;
      const r = await fetchTimeout(u, { headers: { 'X-RapidAPI-Key': keys.adbKey, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' } }, 7500);
      if (r.ok) {
        const j = await r.json();
        const liveOut = [];
        for (const f of (j.departures || [])) {
          const dstCode = (f.arrival?.airport?.iata || '').toUpperCase();
          const dst = C4_AIRPORT_MAP[dstCode];
          if (!dst || dst.c === fromCode) continue;
          if (toFilter && dst.c !== toFilter) continue;
          const depStr = f.departure?.revisedTime?.utc || f.departure?.scheduledTime?.utc || f.departure?.scheduledTime?.local;
          const schedStr = f.departure?.scheduledTime?.utc || f.departure?.scheduledTime?.local;
          const arrStr = f.arrival?.revisedTime?.utc || f.arrival?.scheduledTime?.utc || f.arrival?.scheduledTime?.local;
          const depMs = _parseApiTimeToMs(depStr, fromCode);
          const schedMs = _parseApiTimeToMs(schedStr, fromCode);
          const arrMs = _parseApiTimeToMs(arrStr, dstCode);
          if (!Number.isFinite(depMs) || !Number.isFinite(arrMs) || arrMs <= depMs || depMs < fromMs - 5 * 60000) continue;
          const fltNum = String(f.number || '').replace(/\s+/g, '').toUpperCase();
          if (!fltNum) continue;
          liveOut.push({
            id: `adb:${fltNum}:${depMs}`,
            fltNum,
            airline: f.airline?.name || 'Airline',
            carrierCode: (f.airline?.iata || fltNum.slice(0, 2)).toUpperCase(),
            from: fromCode, to: dst.c,
            fromName: orig.n, toName: dst.n,
            fromLL: orig.ll, toLL: dst.ll,
            dep: depMs, schedDep: Number.isFinite(schedMs) ? schedMs : depMs, arr: arrMs,
            durMins: Math.max(20, Math.round((arrMs - depMs) / 60000)),
            distMi: Math.round(miles(orig.ll, dst.ll)),
            price: null,
            delayMins: Number.isFinite(schedMs) ? Math.max(0, Math.round((depMs - schedMs) / 60000)) : 0,
            gate: f.departure?.gate || '', terminal: f.departure?.terminal || '',
            source: 'AeroDataBox (Live FIDS)'
          });
        }
        if (liveOut.length) {
          liveOut.sort((a, b) => a.dep - b.dep);
          return { flights: liveOut, mode: 'live_sched', providerLabel: 'AeroDataBox Live FIDS (Enter real fare on booking)', warning: warnings.join(' · ') };
        }
      } else {
        if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('aerodatabox', 'AeroDataBox', `HTTP ${r.status}`, 'Monthly/rate quota reached.');
        warnings.push(`AeroDataBox HTTP ${r.status}`);
      }
    } catch (e) { warnings.push('AeroDataBox: ' + (e?.message || 'failed')); }
  }

  // ZERO fabricated/estimated schedules or prices!
  const warnText = warnings.length
    ? `${warnings.join(' · ')}. Click “+ Book Real Flight” to enter nonstop or connecting Google Flights times & price.`
    : 'No live flight data returned. Select a destination or click “+ Book Real Flight” to enter nonstop or connecting Google Flights times & price.';
  return {
    flights: [],
    mode: 'none',
    providerLabel: 'No Live Flights Returned (Zero Estimates)',
    warning: warnText
  };
}

// =========================================================================
// Live Flight # Tracker & Verifier (AviationStack / AirLabs / AeroDataBox + OpenSky ADS-B)
// =========================================================================
async function c4TrackFlightNumber(rawCode) {
  const parsed = c4ParseFlightCode(rawCode);
  if (!parsed.iata) return { ok: false, error: 'Enter a valid flight number (e.g. UA2488, DL412, AA100).' };
  const keys = c4GetApiKeys();
  const result = {
    ok: true,
    parsed,
    schedule: null,
    liveAdsb: null,
    faUrl: c4FlightAwareUrl(parsed.iata),
    fr24Url: c4FlightRadarUrl(parsed.iata),
    sources: []
  };

  const adsbPromise = (async () => {
    try {
      const r = await fetchTimeout('https://opensky-network.org/api/states/all?lamin=18.0&lomin=-168.0&lamax=72.0&lomax=-65.0', {}, 6500);
      if (r.status === 429) { c4ReportApiLimit('opensky', 'OpenSky ADS-B', 'HTTP 429', 'Rate limit reached — wait a minute.'); return null; }
      if (!r.ok) return null;
      const j = await r.json();
      const want = parsed.icao.toUpperCase();
      for (const s of (j.states || [])) {
        const cs = String(s[1] || '').trim().toUpperCase();
        if (cs === want || cs === parsed.iata.toUpperCase()) {
          const lon = s[5], lat = s[6];
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            return {
              callsign: cs, ll: [+lat.toFixed(5), +lon.toFixed(5)],
              altFt: s[7] != null ? Math.round(s[7] * 3.28084) : null,
              kts: s[9] != null ? Math.round(s[9] * 1.94384) : null,
              hdg: s[10] != null ? Math.round(s[10]) : null,
              onGround: !!s[8]
            };
          }
        }
      }
    } catch {}
    return null;
  })();

  const schedPromise = (async () => {
    if (keys.avstackKey) {
      try {
        c4CountApiReq('aviationstack');
        const qs = `access_key=${encodeURIComponent(keys.avstackKey)}&flight_iata=${encodeURIComponent(parsed.iata)}&limit=5`;
        const { r, j } = await _fetchAvstackFlights(qs);
        if (j?.error && _c4IsLimitStatus(r.status, j.error.code, j.error.message)) {
          c4ReportApiLimit('aviationstack', 'AviationStack', j.error.code || `HTTP ${r.status}`, j.error.message);
        } else if (r.ok && j) {
          const list = (j.data || []).filter(x => x.departure?.iata && x.arrival?.iata);
          const f = list.find(x => x.flight_status === 'scheduled' || x.flight_status === 'active') || list[0];
          if (f) {
            const from = f.departure.iata.toUpperCase(), to = f.arrival.iata.toUpperCase();
            return {
              source: 'AviationStack (Live)',
              fltNum: f.flight?.iata || parsed.iata,
              airline: f.airline?.name || parsed.airline,
              from, to,
              depMs: _parseAvstackTimeToMs(f.departure.estimated || f.departure.scheduled, from, f.departure.timezone),
              schedDepMs: _parseAvstackTimeToMs(f.departure.scheduled, from, f.departure.timezone),
              arrMs: _parseAvstackTimeToMs(f.arrival.estimated || f.arrival.scheduled, to, f.arrival.timezone),
              status: f.flight_status || '',
              gate: f.departure.gate || '', terminal: f.departure.terminal || '',
              aircraft: f.aircraft?.iata || ''
            };
          }
        } else if (_c4IsLimitStatus(r.status, '', '')) {
          c4ReportApiLimit('aviationstack', 'AviationStack', `HTTP ${r.status}`, 'Request limit reached.');
        }
      } catch {}
    }
    if (keys.airlabsKey) {
      try {
        c4CountApiReq('airlabs');
        const r = await fetchTimeout(`https://airlabs.co/api/v9/flight?flight_iata=${encodeURIComponent(parsed.iata)}&api_key=${encodeURIComponent(keys.airlabsKey)}`, {}, 6500);
        const j = await r.json().catch(() => null);
        if (j?.error && _c4IsLimitStatus(r.status, j.error.code, j.error.message)) {
          c4ReportApiLimit('airlabs', 'AirLabs', j.error.code, j.error.message);
        } else if (r.ok && j?.response?.dep_iata && j.response.arr_iata) {
          const f = j.response, from = f.dep_iata.toUpperCase(), to = f.arr_iata.toUpperCase();
          return {
            source: 'AirLabs (Live)',
            fltNum: f.flight_iata || parsed.iata,
            airline: f.airline_name || parsed.airline,
            from, to,
            depMs: f.dep_estimated_ts ? f.dep_estimated_ts * 1000 : _parseApiTimeToMs(f.dep_estimated || f.dep_time, from),
            schedDepMs: f.dep_time_ts ? f.dep_time_ts * 1000 : _parseApiTimeToMs(f.dep_time, from),
            arrMs: f.arr_estimated_ts ? f.arr_estimated_ts * 1000 : _parseApiTimeToMs(f.arr_estimated || f.arr_time, to),
            status: f.status || '',
            gate: f.dep_gate || '', terminal: f.dep_terminal || '',
            aircraft: f.aircraft_icao || ''
          };
        }
      } catch {}
    }
    if (keys.adbKey) {
      try {
        c4CountApiReq('aerodatabox');
        const r = await fetchTimeout(`https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(parsed.iata)}`, {
          headers: { 'X-RapidAPI-Key': keys.adbKey, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' }
        }, 6500);
        if (r.status === 429) c4ReportApiLimit('aerodatabox', 'AeroDataBox', 'HTTP 429', 'Quota reached.');
        if (r.ok) {
          const arr = await r.json();
          const f = Array.isArray(arr) ? arr[0] : null;
          if (f && f.departure?.airport?.iata && f.arrival?.airport?.iata) {
            const from = f.departure.airport.iata.toUpperCase(), to = f.arrival.airport.iata.toUpperCase();
            return {
              source: 'AeroDataBox (Live)',
              fltNum: parsed.iata,
              airline: f.airline?.name || parsed.airline,
              from, to,
              depMs: _parseApiTimeToMs(f.departure.revisedTime?.utc || f.departure.scheduledTime?.utc, from),
              schedDepMs: _parseApiTimeToMs(f.departure.scheduledTime?.utc, from),
              arrMs: _parseApiTimeToMs(f.arrival.revisedTime?.utc || f.arrival.scheduledTime?.utc, to),
              status: f.status || '',
              gate: f.departure.gate || '', terminal: f.departure.terminal || '',
              aircraft: f.aircraft?.model || ''
            };
          }
        }
      } catch {}
    }
    return null;
  })();

  const [adsb, sched] = await Promise.all([adsbPromise, schedPromise]);
  result.liveAdsb = adsb;
  result.schedule = sched;
  if (sched) result.sources.push(sched.source);
  if (adsb) result.sources.push('OpenSky Live ADS-B');
  return result;
}

// Live Aircraft Radar over US (OpenSky Network)
async function c4FetchLiveAircraft() {
  try {
    const r = await fetchTimeout('https://opensky-network.org/api/states/all?lamin=24.5&lomin=-125.5&lamax=49.5&lomax=-66.5', {}, 6000);
    if (r.status === 429) { c4ReportApiLimit('opensky', 'OpenSky ADS-B', 'HTTP 429', 'Radar rate limit reached.'); return []; }
    if (!r.ok) return [];
    const j = await r.json();
    const out = [];
    for (const s of (j.states || [])) {
      const callsign = String(s[1] || '').trim().toUpperCase(), lon = s[5], lat = s[6], onGround = s[8], altM = s[7], vel = s[9], hdg = s[10];
      if (onGround || !Number.isFinite(lat) || !Number.isFinite(lon) || !callsign) continue;
      if (!/^(AAL|UAL|DAL|SWA|ASA|FFT|SKW|ENY|RPA|QXE|SCX|JBU|NKS|AAY|HAL|MXY|VXP|EDV|JIA|ASH)/.test(callsign)) continue;
      const p = c4ParseFlightCode(callsign);
      out.push({
        id: s[0], callsign, iata: p.iata !== callsign ? p.iata : '',
        ll: [lat, lon], altFt: altM != null ? Math.round(altM * 3.28084) : null,
        kts: Math.round((vel || 0) * 1.944), hdg: Math.round(hdg || 0)
      });
      if (out.length >= 120) break;
    }
    return out;
  } catch { return []; }
}

// =========================================================================
// Western US Amtrak Network (Strictly Real Live Feeds — ZERO Estimated Schedules or Fares!)
// Live GPS & real station departure/arrival times via api-v3.amtraker.com & amtrak.io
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

function c4AmtrakBookingUrl(fromCode, toCode) {
  return `https://www.amtrak.com/tickets/departure.html`;
}

// Live CORS-enabled Amtrak GPS + real station timetables strictly west of the Mississippi River
async function c4FetchLiveAmtrak() {
  const out = [];
  const keepWest = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= 25 && lat <= 49.5 && lon >= -125 && lon <= -87.4;
  // Primary: api-v3.amtraker.com (includes real per-station dep/arr ISO timestamps!)
  try {
    const r = await fetchTimeout('https://api-v3.amtraker.com/v3/trains', {}, 6500);
    if (r.ok) {
      const j = await r.json();
      for (const arr of Object.values(j || {})) {
        if (!Array.isArray(arr)) continue;
        for (const tr of arr) {
          const lat = Number(tr.lat), lon = Number(tr.lon);
          const sts = Array.isArray(tr.stations) ? tr.stations : [];
          const hasWestStop = sts.some(s => C4_AMTRAK_MAP[s.code]);
          if (!keepWest(lat, lon) && !hasWestStop) continue;
          out.push({
            id: String(tr.trainID || tr.trainNum || ''),
            num: String(tr.trainNum || ''),
            route: String(tr.routeName || 'Amtrak'),
            ll: keepWest(lat, lon) ? [lat, lon] : (C4_AMTRAK_MAP[sts[0]?.code]?.ll || [39.8, -105]),
            spd: Math.round(Number(tr.velocity || 0)),
            status: String(tr.trainTimely || ''),
            dest: String(tr.destName || ''),
            stations: sts.map(s => ({
              code: String(s.code || '').toUpperCase(),
              name: String(s.name || s.code || ''),
              dep: Date.parse(s.dep || s.schDep || ''),
              arr: Date.parse(s.arr || s.schArr || ''),
              status: String(s.status || '')
            })),
            src: 'Amtraker Live'
          });
        }
      }
      if (out.length) return out;
    }
  } catch {}
  // Secondary: amtrak.io (CORS enabled, no key)
  try {
    const r = await fetchTimeout('https://amtrak.io/api/trains', {}, 6000);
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
          stations: [],
          src: 'amtrak.io Live'
        });
      }
    }
  } catch {}
  return out;
}

// Extract real upcoming departures from live Amtraker train schedules (ZERO fabricated times or fares!)
function c4LiveAmtrakDeparturesAt(stCode, liveTrains, fromMs) {
  const orig = C4_AMTRAK_MAP[stCode];
  if (!orig || !Array.isArray(liveTrains)) return [];
  const out = [];
  for (const tr of liveTrains) {
    const sts = tr.stations || [];
    const idx = sts.findIndex(s => s.code === stCode);
    if (idx < 0 || idx >= sts.length - 1) continue;
    const here = sts[idx];
    const dep = Number.isFinite(here.dep) ? here.dep : here.arr;
    if (!Number.isFinite(dep) || dep < fromMs + 3 * 60000) continue;
    const nextStops = [];
    for (let k = idx + 1; k < sts.length; k++) {
      const s = sts[k], stObj = C4_AMTRAK_MAP[s.code];
      if (!stObj || s.code === 'CHI') continue;
      const arr = Number.isFinite(s.arr) ? s.arr : s.dep;
      if (!Number.isFinite(arr) || arr <= dep) continue;
      nextStops.push({
        code: s.code, name: stObj.n, st: stObj.st, ll: stObj.ll,
        arr, durMins: Math.round((arr - dep) / 60000),
        price: null // NEVER fabricate Amtrak ticket price!
      });
    }
    if (!nextStops.length) continue;
    out.push({
      id: `amtk:${tr.id}:${stCode}:${dep}`,
      num: tr.num,
      route: tr.route,
      from: stCode, fromName: orig.n, fromLL: orig.ll,
      dep, headsign: tr.dest || nextStops.at(-1).name,
      status: tr.status || '',
      nextStops,
      src: tr.src || 'Amtraker Live'
    });
  }
  out.sort((a, b) => a.dep - b.dep);
  return out;
}

// =========================================================================
// Live Traffic Driving (TomTom / Mapbox) & Pedestrian Routing + Live Uber API
// ZERO fabricated drive times, ZERO free-flow estimates, ZERO fabricated fares!
// =========================================================================
const _routeCache = new Map();
const _walkCache = new Map();

async function c4RouteDrive(fromLL, toLL) {
  const keys = c4GetApiKeys();
  const providerKey = keys.tomtomKey ? 'tt' : keys.mapboxToken ? 'mb' : 'geom';
  const k = `${providerKey}|${fromLL[0].toFixed(4)},${fromLL[1].toFixed(4)}>${toLL[0].toFixed(4)},${toLL[1].toFixed(4)}`;
  const cached = _routeCache.get(k);
  if (cached && Date.now() - cached.ts < (cached.hasTraffic ? 300000 : 600000)) return cached.data;

  let limitWarning = '';

  // 1. TomTom Routing API — Real-time live traffic drive times & road polyline!
  if (keys.tomtomKey) {
    try {
      c4CountApiReq('tomtom');
      const u = `https://api.tomtom.com/routing/1/calculateRoute/${fromLL[0].toFixed(5)},${fromLL[1].toFixed(5)}:${toLL[0].toFixed(5)},${toLL[1].toFixed(5)}/json?traffic=true&travelMode=car&key=${encodeURIComponent(keys.tomtomKey)}`;
      const r = await fetchTimeout(u, {}, 7000);
      if (r.ok) {
        const j = await r.json();
        const rt = j?.routes?.[0];
        if (rt?.summary) {
          const pts = (rt.legs || []).flatMap(l => (l.points || []).map(p => [+p.latitude.toFixed(5), +p.longitude.toFixed(5)]));
          const step = pts.length > 220 ? Math.ceil(pts.length / 200) : 1;
          const geom = step > 1 ? pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % step === 0) : pts;
          const res = {
            ok: true,
            distMi: +(rt.summary.lengthInMeters / 1609.344).toFixed(1),
            durMins: Math.max(1, Math.round(rt.summary.travelTimeInSeconds / 60)),
            trafficDelayMins: Math.max(0, Math.round((rt.summary.trafficDelayInSeconds || 0) / 60)),
            hasTraffic: true,
            geom: geom.length >= 2 ? geom : [fromLL, toLL],
            src: 'TomTom Live Traffic'
          };
          _routeCache.set(k, { ts: Date.now(), hasTraffic: true, data: res });
          return res;
        }
      } else {
        const errBody = await r.text().catch(() => '');
        if (_c4IsLimitStatus(r.status, '', errBody) || r.status === 403) {
          c4ReportApiLimit('tomtom', 'TomTom Routing API', `HTTP ${r.status}`, r.status === 429 ? 'Daily/rate request limit reached.' : (errBody.slice(0, 120) || 'Quota or key restriction.'));
          limitWarning = `TomTom limit reached (HTTP ${r.status})`;
        }
      }
    } catch {}
  }

  // 2. Mapbox Directions API — Real-time driving-traffic (if configured)
  if (keys.mapboxToken) {
    try {
      c4CountApiReq('mapbox');
      const u = `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?geometries=geojson&overview=simplified&access_token=${encodeURIComponent(keys.mapboxToken)}`;
      const r = await fetchTimeout(u, {}, 6500);
      if (r.ok) {
        const j = await r.json();
        const rt = j?.routes?.[0];
        if (rt && Number.isFinite(rt.duration)) {
          const geom = (rt.geometry?.coordinates || []).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]);
          const res = {
            ok: true,
            distMi: +(rt.distance / 1609.344).toFixed(1),
            durMins: Math.max(1, Math.round(rt.duration / 60)),
            trafficDelayMins: 0,
            hasTraffic: true,
            geom: geom.length >= 2 ? geom : [fromLL, toLL],
            src: 'Mapbox Live Traffic'
          };
          _routeCache.set(k, { ts: Date.now(), hasTraffic: true, data: res });
          return res;
        }
      } else if (_c4IsLimitStatus(r.status, '', '')) {
        c4ReportApiLimit('mapbox', 'Mapbox Directions', `HTTP ${r.status}`, 'Monthly/rate quota reached.');
      }
    } catch {}
  }

  // 3. Road geometry & distance ONLY via OSRM (NEVER exposes or suggests free-flow estimated drive time!)
  const osrmUrls = [
    `https://router.project-osrm.org/route/v1/driving/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?overview=simplified&geometries=geojson`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?overview=simplified&geometries=geojson`
  ];
  for (const u of osrmUrls) {
    try {
      const r = await fetchTimeout(u, {}, 5500);
      if (!r.ok) continue;
      const j = await r.json();
      const rt = j?.routes?.[0];
      if (!rt) continue;
      const geom = (rt.geometry?.coordinates || []).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]);
      const res = {
        ok: true,
        distMi: +(rt.distance / 1609.344).toFixed(1),
        durMins: null, // ZERO estimated free-flow drive time!
        trafficDelayMins: 0,
        hasTraffic: false,
        geom: geom.length >= 2 ? geom : [fromLL, toLL],
        src: limitWarning ? `${limitWarning} — check Google Maps for live drive time` : 'No live traffic API — check Google Maps for live drive time'
      };
      _routeCache.set(k, { ts: Date.now(), hasTraffic: false, data: res });
      return res;
    } catch {}
  }

  return {
    ok: false,
    distMi: null,
    durMins: null,
    trafficDelayMins: 0,
    hasTraffic: false,
    geom: [fromLL, toLL],
    src: limitWarning ? `${limitWarning} — check Google Maps` : 'Live traffic unavailable — check Google Maps'
  };
}

// Real Pedestrian Routing (TomTom Pedestrian -> Mapbox Walking -> OSM Footpath; never estimates from car distance)
async function c4RouteWalk(fromLL, toLL) {
  if (miles(fromLL, toLL) > 4.5) return { ok: false, distMi: null, durMins: null, geom: [fromLL, toLL], src: 'Too far to walk' };
  const k = `${fromLL[0].toFixed(4)},${fromLL[1].toFixed(4)}>${toLL[0].toFixed(4)},${toLL[1].toFixed(4)}`;
  if (_walkCache.has(k)) return _walkCache.get(k);
  const keys = c4GetApiKeys();
  if (keys.tomtomKey) {
    try {
      c4CountApiReq('tomtom');
      const u = `https://api.tomtom.com/routing/1/calculateRoute/${fromLL[0].toFixed(5)},${fromLL[1].toFixed(5)}:${toLL[0].toFixed(5)},${toLL[1].toFixed(5)}/json?travelMode=pedestrian&key=${encodeURIComponent(keys.tomtomKey)}`;
      const r = await fetchTimeout(u, {}, 6000);
      if (r.ok) {
        const rt = (await r.json())?.routes?.[0];
        if (rt?.summary) {
          const pts = (rt.legs || []).flatMap(l => (l.points || []).map(p => [+p.latitude.toFixed(5), +p.longitude.toFixed(5)]));
          const res = { ok: true, distMi: +(rt.summary.lengthInMeters / 1609.344).toFixed(2), durMins: Math.max(1, Math.round(rt.summary.travelTimeInSeconds / 60)), geom: pts.length >= 2 ? pts : [fromLL, toLL], src: 'TomTom Pedestrian' };
          _walkCache.set(k, res);
          return res;
        }
      } else if (_c4IsLimitStatus(r.status, '', '') || r.status === 403) {
        c4ReportApiLimit('tomtom', 'TomTom Routing API', `HTTP ${r.status}`, 'Pedestrian routing limit reached.');
      }
    } catch {}
  }
  if (keys.mapboxToken) {
    try {
      c4CountApiReq('mapbox');
      const u = `https://api.mapbox.com/directions/v5/mapbox/walking/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?geometries=geojson&overview=simplified&access_token=${encodeURIComponent(keys.mapboxToken)}`;
      const r = await fetchTimeout(u, {}, 5500);
      if (r.ok) {
        const rt = (await r.json())?.routes?.[0];
        if (rt && Number.isFinite(rt.duration)) {
          const geom = (rt.geometry?.coordinates || []).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]);
          const res = { ok: true, distMi: +(rt.distance / 1609.344).toFixed(2), durMins: Math.max(1, Math.round(rt.duration / 60)), geom: geom.length >= 2 ? geom : [fromLL, toLL], src: 'Mapbox Walking' };
          _walkCache.set(k, res);
          return res;
        }
      }
    } catch {}
  }
  try {
    const u = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${fromLL[1].toFixed(5)},${fromLL[0].toFixed(5)};${toLL[1].toFixed(5)},${toLL[0].toFixed(5)}?overview=simplified&geometries=geojson`;
    const r = await fetchTimeout(u, {}, 5500);
    if (r.ok) {
      const rt = (await r.json())?.routes?.[0];
      if (rt && Number.isFinite(rt.duration)) {
        const geom = (rt.geometry?.coordinates || []).map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]);
        const res = { ok: true, distMi: +(rt.distance / 1609.344).toFixed(2), durMins: Math.max(1, Math.round(rt.duration / 60)), geom: geom.length >= 2 ? geom : [fromLL, toLL], src: 'OSM Footpath Routing' };
        _walkCache.set(k, res);
        return res;
      }
    }
  } catch {}
  return { ok: false, distMi: null, durMins: null, geom: [fromLL, toLL], src: 'Walk router unavailable — verify on Google Maps' };
}

// Live Uber Price Quote via user's configured Uber API endpoint (NEVER fabricates fares!)
async function c4FetchUberQuote(fromLL, toLL) {
  const { uberUrl } = c4GetApiKeys();
  if (!uberUrl) return { ok: false, reason: 'no_api' };
  try {
    c4CountApiReq('uber');
    const sep = uberUrl.includes('?') ? '&' : '?';
    const u = `${uberUrl}${sep}start_latitude=${fromLL[0].toFixed(5)}&start_longitude=${fromLL[1].toFixed(5)}&end_latitude=${toLL[0].toFixed(5)}&end_longitude=${toLL[1].toFixed(5)}`;
    const r = await fetchTimeout(u, {}, 6500);
    if (!r.ok) {
      if (_c4IsLimitStatus(r.status, '', '')) c4ReportApiLimit('uber', 'Custom Uber API', `HTTP ${r.status}`, 'Rate/quota limit reached.');
      return { ok: false, reason: `Uber API HTTP ${r.status}` };
    }
    const j = await r.json();
    if (Array.isArray(j?.prices) && j.prices.length) {
      const pick = j.prices.find(p => /uberx/i.test(p.display_name || p.localized_display_name || '')) || j.prices[0];
      let price = Number(pick.high_estimate ?? pick.low_estimate);
      if (Number.isFinite(pick.low_estimate) && Number.isFinite(pick.high_estimate)) {
        price = Math.round((Number(pick.low_estimate) + Number(pick.high_estimate)) / 2);
      } else if (!Number.isFinite(price) && typeof pick.estimate === 'string') {
        const nums = pick.estimate.match(/\d+(?:\.\d+)?/g);
        if (nums?.length) price = Math.round(nums.map(Number).reduce((a, b) => a + b, 0) / nums.length);
      }
      if (Number.isFinite(price) && price > 0) {
        return {
          ok: true,
          price: Math.round(price),
          durMins: Number.isFinite(pick.duration) ? Math.max(1, Math.round(pick.duration / 60)) : null,
          pickupMins: Number.isFinite(pick.pickup_mins) ? Math.max(0, Math.round(pick.pickup_mins)) : null,
          product: pick.display_name || 'UberX',
          src: 'Custom Uber API (Live)'
        };
      }
    }
    const directPrice = Number(j?.price ?? j?.fare ?? j?.estimate);
    if (Number.isFinite(directPrice) && directPrice > 0) {
      return {
        ok: true,
        price: Math.round(directPrice),
        durMins: Number.isFinite(j.durationMins ?? j.durMins) ? Math.max(1, Math.round(j.durationMins ?? j.durMins)) : null,
        pickupMins: Number.isFinite(j.pickupMins) ? Math.max(0, Math.round(j.pickupMins)) : null,
        product: j.product || 'UberX',
        src: 'Custom Uber API (Live)'
      };
    }
    return { ok: false, reason: 'Unrecognized Uber API JSON format' };
  } catch (e) {
    return { ok: false, reason: e?.message || 'Uber API request failed' };
  }
}
