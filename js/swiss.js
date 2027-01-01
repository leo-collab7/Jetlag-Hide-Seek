// Switzerland Game Mode (Jet Lag Season 9 + Home Game Fill-Ins — 100% Metric & Browser-Enforced)
// Loaded after stations.js and before questions.js.

// Major Swiss railway hubs (displayed at all zoom levels in Switzerland mode)
const CH_HUBS=Object.fromEntries(`LZ,Luzern,47.0502,8.3102,Lucerne
ZUE,Zürich HB,47.3779,8.5402,Zürich
BN,Bern,46.9488,7.4391,Bern
BS,Basel SBB,47.5474,7.5896,Basel-Stadt
GE,Genève,46.2102,6.1424,Geneva
LS,Lausanne,46.5168,6.6291,Vaud
SG,St. Gallen,47.4232,9.3699,St. Gallen
LU,Lugano,46.0055,8.9470,Ticino
CH,Chur,46.8531,9.5289,Graubünden
IO,Interlaken Ost,46.6905,7.8690,Bern
BR,Brig,46.3194,7.9881,Valais
BI,Biel/Bienne,47.1329,7.2430,Bern
W,Winterthur,47.5003,8.7238,Zürich
OL,Olten,47.3519,7.9077,Solothurn
SH,Schaffhausen,47.6982,8.6327,Schaffhausen
NE,Neuchâtel,46.9967,6.9357,Neuchâtel
FR,Fribourg/Freiburg,46.8031,7.1510,Fribourg
BEL,Bellinzona,46.1955,9.0294,Ticino
SI,Sion,46.2272,7.3592,Valais
DEL,Delémont,47.3621,7.3502,Jura`.split('\n').map(r=>{const[c,n,a,o,k]=r.split(',');return[c,{c,n,ll:[+a,+o],k}]}));

// Comprehensive Swiss railway station dataset across all 26 cantons
const CH_STATIONS=`LZ|Luzern|47.0502|8.3102|Lucerne
ZUE|Zürich HB|47.3779|8.5402|Zürich
ZST|Zürich Stadelhofen|47.3666|8.5485|Zürich
ZOE|Zürich Oerlikon|47.4115|8.5441|Zürich
ZAS|Zürich Altstetten|47.3915|8.4889|Zürich
ZFH|Zürich Flughafen|47.4504|8.5624|Zürich
ZEN|Zürich Enge|47.3641|8.5308|Zürich
W|Winterthur|47.5003|8.7238|Zürich
UST|Uster|47.3499|8.7176|Zürich
WETZ|Wetzikon|47.3189|8.7955|Zürich
THAL|Thalwil|47.2959|8.5648|Zürich
HORG|Horgen|47.2615|8.5973|Zürich
WAED|Wädenswil|47.2297|8.6751|Zürich
MEIL|Meilen|47.2700|8.6416|Zürich
BUEL|Bülach|47.5236|8.5356|Zürich
DIET|Dietikon|47.4059|8.4044|Zürich
EFF|Effretikon|47.4258|8.6862|Zürich
AFF|Affoltern am Albis|47.2762|8.4470|Zürich
ANDF|Andelfingen|47.5964|8.6776|Zürich
BN|Bern|46.9488|7.4391|Bern
BWAN|Bern Wankdorf|46.9682|7.4658|Bern
THUN|Thun|46.7549|7.6296|Bern
SPIZ|Spiez|46.6864|7.6801|Bern
IW|Interlaken West|46.6828|7.8514|Bern
IO|Interlaken Ost|46.6905|7.8690|Bern
GRIN|Grindelwald|46.6242|8.0341|Bern
LAUT|Lauterbrunnen|46.5975|7.9082|Bern
WENG|Wengen|46.6054|7.9219|Bern
MEIR|Meiringen|46.7272|8.1842|Bern
BRIE|Brienz|46.7547|8.0378|Bern
FRUT|Frutigen|46.5882|7.6512|Bern
KAND|Kandersteg|46.4981|7.6736|Bern
ZWEI|Zweisimmen|46.5542|7.3728|Bern
GSTA|Gstaad|46.4728|7.2849|Bern
BI|Biel/Bienne|47.1329|7.2430|Bern
BURG|Burgdorf|47.0609|7.6223|Bern
LANG|Langenthal|47.2165|7.7859|Bern
LANGN|Langnau i.E.|46.9438|7.7866|Bern
LYSS|Lyss|47.0748|7.3069|Bern
MOUT|Moutier|47.2775|7.3679|Bern
KONO|Konolfingen|46.8794|7.6147|Bern
SURS|Sursee|47.1714|8.0987|Lucerne
EMME|Emmenbrücke|47.0715|8.2820|Lucerne
ROTK|Rotkreuz|47.1419|8.4310|Zug
ZUG|Zug|47.1736|8.5153|Zug
BAAR|Baar|47.1955|8.5326|Zug
CHAM|Cham|47.1819|8.4648|Zug
ARTH|Arth-Goldau|47.0489|8.5494|Schwyz
SZ|Schwyz|47.0266|8.6331|Schwyz
BRUN|Brunnen|47.0010|8.6079|Schwyz
PFAF|Pfäffikon SZ|47.2020|8.7779|Schwyz
EINS|Einsiedeln|47.1286|8.7453|Schwyz
MERL|Merlischachen|47.0659|8.4046|Schwyz
KUES|Küssnacht am Rigi|47.0846|8.4454|Schwyz
ALTD|Altdorf UR|46.8749|8.6285|Uri
FLUE|Flüelen|46.9022|8.6245|Uri
ERST|Erstfeld|46.8202|8.6502|Uri
GOES|Göschenen|46.6660|8.5896|Uri
ANDE|Andermatt|46.6368|8.5936|Uri
HOSP|Hospental|46.6194|8.5675|Uri
REAL|Realp|46.5999|8.5037|Uri
SARN|Sarnen|46.8962|8.2484|Obwalden
ALPN|Alpnachstad|46.9554|8.2775|Obwalden
ENGE|Engelberg|46.8199|8.4034|Obwalden
STAN|Stans|46.9590|8.3666|Nidwalden
HERG|Hergiswil|46.9854|8.3106|Nidwalden
GLAR|Glarus|47.0402|9.0722|Glarus
ZIEG|Ziegelbrücke|47.1364|9.0604|Glarus
SCHW|Schwanden|46.9958|9.0748|Glarus
LINT|Linthal|46.9219|8.9994|Glarus
BS|Basel SBB|47.5474|7.5896|Basel-Stadt
BBAD|Basel Bad Bf|47.5673|7.6069|Basel-Stadt
LIES|Liestal|47.4844|7.7314|Basel-Landschaft
PRAT|Pratteln|47.5227|7.6904|Basel-Landschaft
SISS|Sissach|47.4650|7.8109|Basel-Landschaft
LAUF|Laufen|47.4207|7.4981|Basel-Landschaft
OL|Olten|47.3519|7.9077|Solothurn
SOL|Solothurn|47.2041|7.5426|Solothurn
GREN|Grenchen Süd|47.1889|7.3948|Solothurn
OENS|Oensingen|47.2896|7.7176|Solothurn
AAR|Aarau|47.3913|8.0512|Aargau
BADE|Baden|47.4764|8.3077|Aargau
BRUG|Brugg AG|47.4809|8.2087|Aargau
LENZ|Lenzburg|47.3905|8.1695|Aargau
WOHL|Wohlen AG|47.3484|8.2696|Aargau
ZOFI|Zofingen|47.2881|7.9430|Aargau
RHEI|Rheinfelden|47.5517|7.7897|Aargau
KOBL|Koblenz|47.6066|8.2345|Aargau
SH|Schaffhausen|47.6982|8.6327|Schaffhausen
NEUH|Neuhausen|47.6844|8.6184|Schaffhausen
STEI|Stein am Rhein|47.6562|8.8551|Schaffhausen
FRAU|Frauenfeld|47.5578|8.8968|Thurgau
WEIN|Weinfelden|47.5662|9.1066|Thurgau
KREU|Kreuzlingen|47.6448|9.1773|Thurgau
ROMA|Romanshorn|47.5656|9.3792|Thurgau
ARBO|Arbon|47.5108|9.4337|Thurgau
AMRI|Amriswil|47.5499|9.3008|Thurgau
SG|St. Gallen|47.4232|9.3699|St. Gallen
WIL|Wil SG|47.4624|9.0410|St. Gallen
GOSS|Gossau SG|47.4117|9.2582|St. Gallen
RORS|Rorschach|47.4785|9.4955|St. Gallen
STMA|St. Margrethen|47.4535|9.6383|St. Gallen
BUCH|Buchs SG|47.1684|9.4786|St. Gallen
SARG|Sargans|47.0445|9.4455|St. Gallen
RAPP|Rapperswil|47.2254|8.8165|St. Gallen
WATT|Wattwil|47.3022|9.0897|St. Gallen
UZW|Uzwil|47.4398|9.1332|St. Gallen
HERI|Herisau|47.3895|9.2797|Appenzell Ausserrhoden
TEUF|Teufen AR|47.3895|9.3896|Appenzell Ausserrhoden
APPE|Appenzell|47.3316|9.4139|Appenzell Innerrhoden
WASS|Wasserauen|47.2877|9.4272|Appenzell Innerrhoden
CH|Chur|46.8531|9.5289|Graubünden
LAND|Landquart|46.9675|9.5540|Graubünden
KLOS|Klosters Platz|46.8691|9.8810|Graubünden
DAVP|Davos Platz|46.7929|9.8211|Graubünden
DAVD|Davos Dorf|46.8096|9.8434|Graubünden
AROS|Arosa|46.7834|9.6793|Graubünden
THUS|Thusis|46.6974|9.4408|Graubünden
FILI|Filisur|46.6750|9.6879|Graubünden
STMO|St. Moritz|46.4981|9.8461|Graubünden
SAMA|Samedan|46.5335|9.8732|Graubünden
PONT|Pontresina|46.4906|9.9001|Graubünden
POSC|Poschiavo|46.3266|10.0566|Graubünden
SCUO|Scuol-Tarasp|46.7945|10.2886|Graubünden
ILAN|Ilanz|46.7746|9.2059|Graubünden
DISE|Disentis/Mustér|46.7058|8.8536|Graubünden
BEL|Bellinzona|46.1955|9.0294|Ticino
LU|Lugano|46.0055|8.9470|Ticino
LOCA|Locarno|46.1726|8.8017|Ticino
CHIA|Chiasso|45.8321|9.0315|Ticino
MEND|Mendrisio|45.8695|8.9781|Ticino
BIAS|Biasca|46.3519|8.9737|Ticino
AIRO|Airolo|46.5273|8.6095|Ticino
FAID|Faido|46.4793|8.7985|Ticino
GIUB|Giubiasco|46.1743|9.0051|Ticino
FR|Fribourg/Freiburg|46.8031|7.1510|Fribourg
BULL|Bulle|46.6184|7.0545|Fribourg
GRUY|Gruyères|46.5835|7.0815|Fribourg
ROMO|Romont|46.6929|6.9154|Fribourg
MURT|Murten/Morat|46.9293|7.1202|Fribourg
DUED|Düdingen|46.8490|7.1897|Fribourg
KERZ|Kerzers|46.9762|7.1947|Fribourg
LS|Lausanne|46.5168|6.6291|Vaud
RENE|Renens VD|46.5372|6.5784|Vaud
MORG|Morges|46.5112|6.4939|Vaud
NYON|Nyon|46.3845|6.2361|Vaud
VEVE|Vevey|46.4631|6.8434|Vaud
MONT|Montreux|46.4357|6.9107|Vaud
AIGL|Aigle|46.3168|6.9639|Vaud
BEX|Bex|46.2512|7.0011|Vaud
YVER|Yverdon-les-Bains|46.7815|6.6409|Vaud
PAYE|Payerne|46.8203|6.9428|Vaud
PALE|Palézieux|46.5425|6.8376|Vaud
ORBE|Orbe|46.7250|6.5322|Vaud
VALL|Vallorbe|46.7128|6.3724|Vaud
STCR|Ste-Croix|46.8219|6.5015|Vaud
GE|Genève|46.2102|6.1424|Geneva
GEA|Genève-Aéroport|46.2325|6.1120|Geneva
LANC|Lancy-Pont-Rouge|46.1886|6.1260|Geneva
VERS|Versoix|46.2797|6.1656|Geneva
MEYR|Meyrin|46.2249|6.0771|Geneva
NE|Neuchâtel|46.9967|6.9357|Neuchâtel
LCDF|La Chaux-de-Fonds|47.1003|6.8253|Neuchâtel
LOCL|Le Locle|47.0545|6.7463|Neuchâtel
FLEUR|Fleurier|46.9016|6.5827|Neuchâtel
BOUD|Boudry|46.9504|6.8364|Neuchâtel
DEL|Delémont|47.3621|7.3502|Jura
PORR|Porrentruy|47.4191|7.0785|Jura
SAIG|Saignelégier|47.2557|6.9964|Jura
GLOV|Glovelier|47.3358|7.2044|Jura
SI|Sion|46.2272|7.3592|Valais
BR|Brig|46.3194|7.9881|Valais
VISP|Visp|46.2940|7.8815|Valais
MART|Martigny|46.1062|7.0793|Valais
SIER|Sierre/Siders|46.2918|7.5320|Valais
STMAU|St-Maurice|46.2179|7.0033|Valais
MONH|Monthey|46.2564|6.9547|Valais
ZERM|Zermatt|46.0243|7.7481|Valais
TAES|Täsch|46.0672|7.7755|Valais
LEUK|Leuk|46.3069|7.6371|Valais
FIES|Fiesch|46.4044|8.1333|Valais
OBER|Oberwald|46.5316|8.3484|Valais
ORSI|Orsières|46.0309|7.1476|Valais
LECH|Le Châble|46.0804|7.2096|Valais
CHAMY|Champéry|46.1783|6.8712|Valais
WOLH|Wolhusen|47.0609|8.0754|Lucerne
WILL|Willisau|47.1208|7.9912|Lucerne
HOCH|Hochdorf|47.1674|8.2886|Lucerne
ENTL|Entlebuch|46.9935|8.0637|Lucerne
SCHU|Schüpfheim|46.9510|8.0177|Lucerne`.split('\n').map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k}});

// Swiss lake ferry piers
const CH_PORTS=`CHLZ|Luzern Bahnhofquai (Lake Lucerne)|47.0512|8.3114|Lucerne
CHWG|Weggis (Lake Lucerne)|47.0319|8.4316|Lucerne
CHVZ|Vitznau (Lake Lucerne)|47.0099|8.4828|Lucerne
CHBK|Beckenried (Lake Lucerne)|46.9681|8.4744|Nidwalden
CHGS|Gersau (Lake Lucerne)|46.9934|8.5261|Schwyz
CHBR|Brunnen Schiffstation (Lake Lucerne)|46.9949|8.6042|Schwyz
CHFL|Flüelen Schiffstation (Lake Lucerne)|46.9022|8.6228|Uri
CHTR|Treib (Lake Lucerne)|46.9888|8.5877|Uri
CHZH|Zürich Bürkliplatz (Lake Zurich)|47.3661|8.5414|Zürich
CHRP|Rapperswil Schiffstation (Lake Zurich)|47.2244|8.8152|St. Gallen
CHTH|Thun Schiffstation (Lake Thun)|46.7544|7.6291|Bern
CHSP|Spiez Schiffstation (Lake Thun)|46.6904|7.6902|Bern
CHIW|Interlaken West Schiff (Lake Thun)|46.6820|7.8492|Bern
CHIO|Interlaken Ost Schiff (Lake Brienz)|46.6914|7.8712|Bern
CHBZ|Brienz Schiffstation (Lake Brienz)|46.7538|8.0372|Bern
CHGE|Genève Mont-Blanc (Lake Geneva)|46.2082|6.1494|Geneva
CHNY|Nyon Embarcadère (Lake Geneva)|46.3788|6.2421|Vaud
CHMG|Morges Embarcadère (Lake Geneva)|46.5078|6.4981|Vaud
CHOU|Lausanne-Ouchy (Lake Geneva)|46.5067|6.6272|Vaud
CHVV|Vevey-Marché (Lake Geneva)|46.4586|6.8424|Vaud
CHMX|Montreux Embarcadère (Lake Geneva)|46.4316|6.9102|Vaud
CHRM|Romanshorn Hafen (Lake Constance)|47.5659|9.3822|Thurgau
CHRO|Rorschach Hafen (Lake Constance)|47.4795|9.4963|St. Gallen
CHKR|Kreuzlingen Hafen (Lake Constance)|47.6512|9.1835|Thurgau
CHLG|Lugano Centrale Pier (Lake Lugano)|46.0029|8.9532|Ticino
CHLC|Locarno Debarcadero (Lake Maggiore)|46.1674|8.8012|Ticino
CHNE|Neuchâtel Port (Lake Neuchâtel)|46.9901|6.9325|Neuchâtel
CHMU|Murten Hafen (Lake Murten)|46.9296|7.1140|Fribourg`.split('\n').map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k,kind:'ferry'}});

// Verified active scheduled commercial passenger airports serving Switzerland & its borders
const CH_COMMERCIAL_AIRPORTS=`ZRH|Zürich Airport|47.4582|8.5555
GVA|Geneva Airport|46.2381|6.1090
BSL|EuroAirport Basel-Mulhouse-Freiburg|47.5900|7.5299
BRN|Bern Airport|46.9141|7.4972
ACH|St. Gallen-Altenrhein|47.4850|9.5608
MXP|Milan Malpensa|45.6301|8.7255
LIN|Milan Linate|45.4451|9.2767
BGY|Milan Bergamo|45.6739|9.7042
LYS|Lyon-Saint Exupéry|45.7256|5.0811
FDH|Friedrichshafen|47.6713|9.5115
STR|Stuttgart|48.6899|9.2220
INN|Innsbruck|47.2602|11.3440
TRN|Turin|45.2008|7.6496`.split('\n').map(r=>{const[c,n,a,o]=r.split('|');return{c,n,ll:[+a,+o]}});

function nearestChAirport(ll){
  let best=null, bd=Infinity;
  for(let i=0;i<CH_COMMERCIAL_AIRPORTS.length;i++){
    const a=CH_COMMERCIAL_AIRPORTS[i], d=km(ll,a.ll);
    if(d<bd){bd=d;best=a}
  }
  return{ap:best,d:bd};
}

// Switzerland border polygon [lon, lat] (clockwise from Geneva)
const CH_BORDER_POLY=[
  [5.96,46.13],[5.98,46.23],[6.06,46.28],[6.15,46.30],[6.08,46.42],[6.11,46.53],
  [6.24,46.63],[6.42,46.78],[6.48,46.91],[6.66,47.04],[6.84,47.15],[6.93,47.29],
  [6.90,47.41],[7.02,47.50],[7.24,47.46],[7.42,47.45],[7.56,47.59],[7.68,47.59],
  [7.78,47.54],[7.95,47.56],[8.16,47.59],[8.31,47.61],[8.45,47.63],[8.52,47.75],
  [8.65,47.81],[8.78,47.72],[8.86,47.66],[9.05,47.67],[9.24,47.62],[9.44,47.53],
  [9.57,47.48],[9.65,47.37],[9.57,47.28],[9.52,47.22],[9.49,47.08],[9.62,47.05],
  [9.87,47.02],[10.10,46.90],[10.42,46.97],[10.49,46.88],[10.47,46.62],[10.42,46.53],
  [10.22,46.50],[10.04,46.42],[10.12,46.22],[10.00,46.21],[9.78,46.35],[9.55,46.32],
  [9.40,46.49],[9.28,46.45],[9.15,46.22],[9.08,46.08],[9.04,45.95],[9.05,45.84],
  [8.99,45.82],[8.92,45.87],[8.85,45.97],[8.75,46.12],[8.60,46.12],[8.45,46.24],
  [8.39,46.45],[8.25,46.42],[8.08,46.21],[8.00,46.00],[7.86,45.92],[7.65,45.95],
  [7.48,45.90],[7.15,45.87],[7.04,45.92],[6.93,46.03],[6.85,46.12],[6.80,46.28],
  [6.79,46.39],[6.55,46.44],[6.30,46.38],[6.24,46.30],[6.25,46.20],[6.16,46.13],
  [5.96,46.13]
];

// Swiss Geographic Regions: Jura, Swiss Plateau, Alps, Southern Alps
const CH_GEO_SOUTH=[[8.35,46.55],[8.65,46.58],[8.98,46.57],[9.26,46.50],[9.58,46.38],[9.82,46.40],[10.18,46.38],[10.22,46.10],[9.10,45.75],[8.65,45.95],[8.35,46.20],[8.35,46.55]];
const CH_GEO_JURA=[[5.95,46.40],[6.25,46.52],[6.55,46.72],[6.85,46.96],[7.18,47.14],[7.52,47.25],[7.88,47.37],[8.25,47.48],[8.48,47.58],[8.82,47.62],[8.85,47.85],[7.40,47.70],[6.75,47.55],[6.00,46.80],[5.95,46.40]];
const CH_GEO_PLATEAU=[[5.90,46.08],[6.28,46.15],[6.72,46.43],[6.94,46.48],[7.10,46.62],[7.38,46.75],[7.66,46.80],[7.95,46.92],[8.28,47.02],[8.52,47.14],[8.82,47.22],[9.12,47.30],[9.42,47.38],[9.70,47.45],[9.60,47.68],[8.82,47.62],[8.48,47.58],[8.25,47.48],[7.88,47.37],[7.52,47.25],[7.18,47.14],[6.85,46.96],[6.55,46.72],[6.25,46.52],[5.95,46.40],[5.90,46.08]];

// Swiss Language Regions: French, Italian, Romansh, German
const CH_LANG_FRENCH=[[5.90,46.08],[6.95,45.82],[7.28,45.92],[7.52,46.08],[7.57,46.28],[7.48,46.38],[7.28,46.48],[7.19,46.65],[7.18,46.82],[7.12,46.98],[7.22,47.14],[7.35,47.24],[7.44,47.38],[7.40,47.56],[6.70,47.55],[6.00,46.70],[5.90,46.08]];
const CH_LANG_ITALIAN=[[8.35,46.55],[8.65,46.58],[8.98,46.57],[9.26,46.50],[9.58,46.38],[9.74,46.41],[10.18,46.38],[10.22,46.10],[9.10,45.75],[8.65,45.95],[8.35,46.20],[8.35,46.55]];
const CH_LANG_ROMANSH=[[8.72,46.60],[8.85,46.75],[9.28,46.82],[9.45,46.72],[9.75,46.65],[10.02,46.72],[10.48,46.92],[10.49,46.58],[10.28,46.52],[9.92,46.50],[9.65,46.52],[9.35,46.56],[8.95,46.57],[8.72,46.60]];

// 2023 Swiss National Council largest party by canton polygons [lon, lat]
const CH_PARTY_SP_WEST=[[5.94,46.12],[6.26,46.16],[6.35,46.36],[6.82,46.36],[6.94,46.22],[7.15,46.28],[7.20,46.48],[7.02,46.54],[6.85,46.60],[6.84,46.78],[6.95,46.88],[7.05,47.02],[7.04,47.14],[7.15,47.20],[7.38,47.25],[7.55,47.34],[7.54,47.46],[7.24,47.48],[7.00,47.52],[6.88,47.42],[6.82,47.14],[6.45,46.90],[6.08,46.50],[5.94,46.12]];
const CH_PARTY_SP_BS=[[7.55,47.52],[7.68,47.53],[7.69,47.61],[7.55,47.60],[7.55,47.52]];
const CH_PARTY_CENTRE_VS=[[6.78,46.39],[6.88,46.22],[7.15,46.28],[7.22,46.38],[7.50,46.42],[7.85,46.50],[8.20,46.55],[8.42,46.55],[8.38,46.20],[8.00,45.95],[7.45,45.85],[6.95,45.90],[6.78,46.39]];
const CH_PARTY_CENTRE_LU=[[7.84,46.95],[7.96,47.24],[8.24,47.28],[8.44,47.14],[8.40,47.02],[8.33,46.96],[8.15,46.88],[7.95,46.82],[7.84,46.95]];
const CH_PARTY_CENTRE_UR=[[8.42,46.56],[8.52,46.82],[8.60,46.94],[8.82,46.90],[8.92,46.78],[8.78,46.62],[8.60,46.54],[8.42,46.56]];
const CH_PARTY_CENTRE_AI=[[9.32,47.27],[9.48,47.28],[9.52,47.37],[9.36,47.38],[9.32,47.27]];
const CH_PARTY_FDP_TI=[[8.38,46.54],[8.66,46.58],[8.98,46.57],[9.06,46.38],[9.15,46.20],[9.08,45.80],[8.82,45.88],[8.58,46.12],[8.40,46.26],[8.38,46.54]];

function _chPip(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const[x1,y1]=ring[i],[x2,y2]=ring[j];
    if((y1>p[0])!==(y2>p[0])&&p[1]<(x2-x1)*(p[0]-y1)/(y2-y1)+x1)hit=!hit;
  }
  return hit;
}
const inCH=ll=>!!ll&&_chPip(ll,CH_BORDER_POLY);
function chGeoRegion(ll){
  if(!inCH(ll))return'Outside Switzerland';
  if(_chPip(ll,CH_GEO_SOUTH))return'Southern Alps';
  if(_chPip(ll,CH_GEO_JURA))return'Jura';
  if(_chPip(ll,CH_GEO_PLATEAU))return'Swiss Plateau';
  return'Alps';
}
function chLangRegion(ll){
  if(!inCH(ll))return'Outside Switzerland';
  if(_chPip(ll,CH_LANG_ITALIAN))return'Italian';
  if(_chPip(ll,CH_LANG_ROMANSH))return'Romansh';
  if(_chPip(ll,CH_LANG_FRENCH))return'French';
  return'German';
}
function chPoliticalParty(ll){
  if(!inCH(ll))return'Outside Switzerland';
  if(_chPip(ll,CH_PARTY_SP_WEST)||_chPip(ll,CH_PARTY_SP_BS))return'SP / PS';
  if(_chPip(ll,CH_PARTY_CENTRE_VS)||_chPip(ll,CH_PARTY_CENTRE_LU)||_chPip(ll,CH_PARTY_CENTRE_UR)||_chPip(ll,CH_PARTY_CENTRE_AI))return'The Centre / Die Mitte';
  if(_chPip(ll,CH_PARTY_FDP_TI))return'FDP / PLR';
  return'SVP / UDC';
}
// Fast spatial grid for CH_STATIONS (supports the full ~1,600–1,800 Swiss rail network smoothly)
let chStGrid=null;
function rebuildChStationGrid(){
  chStGrid=new Map();
  for(let i=0;i<CH_STATIONS.length;i++){
    const s=CH_STATIONS[i];
    const k=Math.floor(s.ll[0]*5)+','+Math.floor(s.ll[1]*3);
    if(!chStGrid.has(k))chStGrid.set(k,[]);
    chStGrid.get(k).push(s);
  }
}
function chStation(ll){
  if(!chStGrid)rebuildChStationGrid();
  const y=Math.floor(ll[0]*5), x=Math.floor(ll[1]*3), c=Math.cos(ll[0]*Math.PI/180);
  let best=null, bd=Infinity;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const b=chStGrid.get((y+dy)+','+(x+dx));if(!b)continue;
    for(let i=0;i<b.length;i++){
      const s=b[i], d=(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
      if(d<bd){bd=d;best=s}
    }
  }
  if(best)return best;
  const dFn=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
  return CH_STATIONS.reduce((a,b)=>dFn(b)<dFn(a)?b:a);
}
const chPort=ll=>{const x=Math.cos(ll[0]*Math.PI/180),d=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*x)**2;return CH_PORTS.reduce((a,b)=>d(b)<d(a)?b:a)};

// Hydrate ALL ~1,600–1,800 Swiss railway stations & halts (SBB DiDok primary -> OSM Overpass -> Transitous fallback)
// Cached permanently in localStorage (14-day TTL) so subsequent loads have the complete Swiss network at 0 ms.
const CH_ST_CACHE_KEY='hideseek6_ch_stations_v1';
const CH_ST_CACHE_TTL=14*86400000;
let chStationsLoaded=false, chStationsLoading=false;

function mergeChStations(list){
  if(!Array.isArray(list)||!list.length)return 0;
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const existing=[];
  for(let i=0;i<CH_STATIONS.length;i++)existing.push({n:norm(CH_STATIONS[i].n),ll:CH_STATIONS[i].ll});
  let added=0;
  for(let i=0;i<list.length;i++){
    const it=list[i];
    if(!it||!it.n||!it.ll||!Number.isFinite(it.ll[0])||!Number.isFinite(it.ll[1]))continue;
    if(!inCH(it.ll))continue;
    const nn=norm(it.n);if(!nn)continue;
    let dup=false;
    for(let j=0;j<existing.length;j++){
      const e=existing[j];
      if(Math.abs(e.ll[0]-it.ll[0])<0.0025&&Math.abs(e.ll[1]-it.ll[1])<0.0035){
        if(e.n===nn||e.n.includes(nn)||nn.includes(e.n)){dup=true;break}
      }
      if(Math.abs(e.ll[0]-it.ll[0])<0.0005&&Math.abs(e.ll[1]-it.ll[1])<0.0007){dup=true;break}
    }
    if(dup)continue;
    const rec={c:String(it.c||'').slice(0,12)||('CH'+CH_STATIONS.length),n:String(it.n).trim(),ll:[+it.ll[0].toFixed(5),+it.ll[1].toFixed(5)],k:String(it.k||'Switzerland').trim()||'Switzerland'};
    CH_STATIONS.push(rec);
    existing.push({n:nn,ll:rec.ll});
    added++;
  }
  if(added>0){
    rebuildChStationGrid();
    if(typeof rebuildChStationsLayer==='function')rebuildChStationsLayer();
  }
  return added;
}

// Synchronously load cached full Swiss station list if present
(function restoreCachedChStations(){
  try{
    const raw=localStorage.getItem(CH_ST_CACHE_KEY);
    if(!raw)return;
    const obj=JSON.parse(raw);
    if(!obj||!obj.ts||Date.now()-obj.ts>CH_ST_CACHE_TTL||typeof obj.data!=='string')return;
    const parsed=obj.data.split('\n').filter(Boolean).map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k:k||'Switzerland'}});
    if(parsed.length>=500){
      mergeChStations(parsed);
      chStationsLoaded=true;
    }
  }catch{}
})();

function saveChStationsCache(){
  try{
    const data=CH_STATIONS.map(s=>`${s.c.replace(/\|/g,'')}|${s.n.replace(/\|/g,'')}|${s.ll[0]}|${s.ll[1]}|${(s.k||'Switzerland').replace(/\|/g,'')}`).join('\n');
    localStorage.setItem(CH_ST_CACHE_KEY,JSON.stringify({ts:Date.now(),count:CH_STATIONS.length,data}));
  }catch{}
}

async function fetchChStationsFromSbb(){
  const base='https://data.sbb.ch/api/explore/v2.1/catalog/datasets/dienststellen-gemass-opentransportdataswiss/exports/json';
  const where=encodeURIComponent('meansoftransport like "TRAIN" AND isocountrycode="CH"');
  const urls=[
    `${base}?where=${where}&select=number,abbreviation,designationofficial,geopos,cantonname`,
    `${base}?where=${where}&select=number,abbreviation,designationofficial,geopos`
  ];
  for(const url of urls){
    try{
      const r=await fetch(url);
      if(!r.ok)continue;
      const rows=await r.json();
      if(!Array.isArray(rows)||rows.length<400)continue;
      return rows.filter(x=>x?.geopos?.lat!=null&&x?.geopos?.lon!=null&&x?.designationofficial).map(x=>({
        c:x.abbreviation||String(x.number||''),
        n:x.designationofficial,
        ll:[+x.geopos.lat,+x.geopos.lon],
        k:x.cantonname||'Switzerland'
      }));
    }catch{}
  }
  return null;
}

async function fetchChStationsFromOsm(){
  if(typeof osm!=='function')return null;
  const q='node["railway"~"^(station|halt)$"]["name"]["disused"!="yes"]["abandoned"!="yes"]["railway:preserved"!="yes"]["station"!="miniature"](45.80,5.94,47.82,10.52);out body;';
  const els=await osm(q);
  if(!Array.isArray(els)||els.length<400)return null;
  return els.filter(e=>e?.lat!=null&&e?.lon!=null&&e?.tags?.name).map(e=>({
    c:e.tags.uic_ref||e.tags.ref||('O'+e.id),
    n:e.tags.name,
    ll:[+e.lat,+e.lon],
    k:e.tags['addr:state']||e.tags.operator||'Switzerland'
  }));
}

async function fetchChStationsFromTransitous(){
  if(typeof json!=='function'||typeof API==='undefined')return null;
  const tiles=[[45.8,5.9,46.85,8.25],[45.8,8.25,46.85,10.52],[46.85,5.9,47.82,8.25],[46.85,8.25,47.82,10.52]];
  const out=[];
  for(const[a,b,c,d]of tiles){
    try{
      const list=await json(`${API}/map/stops?min=${a},${b}&max=${c},${d}&modes=RAIL`);
      for(const s of (list||[]))if(s?.lat!=null&&s?.lon!=null&&s?.name)out.push({c:s.stopId||'',n:s.name,ll:[+s.lat,+s.lon],k:'Switzerland'});
    }catch{}
  }
  return out.length>=300?out:null;
}

async function ensureAllChStations(){
  if(chStationsLoaded||chStationsLoading)return;
  chStationsLoading=true;
  try{
    let list=await fetchChStationsFromSbb();
    if(!list)list=await fetchChStationsFromOsm().catch(()=>null);
    if(!list)list=await fetchChStationsFromTransitous().catch(()=>null);
    if(list&&list.length>=300){
      mergeChStations(list);
      chStationsLoaded=true;
      saveChStationsCache();
      if(typeof render==='function'&&typeof G!=='undefined'&&G)render();
    }
  }finally{
    chStationsLoading=false;
  }
}

// Unified GB / Switzerland / Japan / New York City mode accessors
function gameMode(){
  if(typeof G!=='undefined'&&G?.mode)return G.mode;
  if(typeof PUB!=='undefined'&&PUB?.mode)return PUB.mode;
  let m='';
  if(typeof qs!=='undefined'&&qs)m=(qs.get('mode')||'').toUpperCase();
  else if(typeof location!=='undefined')try{m=(new URLSearchParams(location.search).get('mode')||'').toUpperCase()}catch{}
  return m==='NYC'?'NYC':m==='CH'?'CH':m==='JP'?'JP':'GB';
}
const isCH=()=>gameMode()==='CH';
const isJP=()=>gameMode()==='JP';
const isNYC=()=>gameMode()==='NYC';
const activeStations=()=>isNYC()&&typeof NYC_STATIONS!=='undefined'?NYC_STATIONS:isJP()&&typeof JP_STATIONS!=='undefined'?JP_STATIONS:(isCH()?CH_STATIONS:STATIONS);
const activePorts=()=>isNYC()&&typeof NYC_PORTS!=='undefined'?NYC_PORTS:isJP()&&typeof JP_PORTS!=='undefined'?JP_PORTS:(isCH()?CH_PORTS:PORTS);
const activeHubs=()=>isNYC()&&typeof NYC_HUBS!=='undefined'?NYC_HUBS:isJP()&&typeof JP_HUBS!=='undefined'?JP_HUBS:(isCH()?CH_HUBS:S);
const startStation=()=>{
  const custom=(typeof G!=='undefined'&&G?.startSpot)||(typeof PUB!=='undefined'&&PUB?.startSpot);
  if(custom?.ll)return{c:'',n:custom.name||'Starting point',ll:custom.ll};
  if(isNYC()&&typeof NYC_HUBS!=='undefined'){
    const sc=(typeof G!=='undefined'&&G?.startCode)||(typeof PUB!=='undefined'&&PUB?.startCode)||'GCT';
    return NYC_HUBS[sc]||NYC_HUBS.GCT;
  }
  if(isJP()&&typeof JP_HUBS!=='undefined'){
    const sc=(typeof G!=='undefined'&&G?.startCode)||(typeof PUB!=='undefined'&&PUB?.startCode)||'TYO';
    return JP_HUBS[sc]||JP_HUBS.TYO;
  }
  if(isCH()){
    const sc=(typeof G!=='undefined'&&G?.startCode)||(typeof PUB!=='undefined'&&PUB?.startCode)||'LZ';
    return CH_HUBS[sc]||CH_HUBS.LZ;
  }
  return S.KGX;
};
const activeStationOf=ll=>isNYC()&&typeof nycStation==='function'?nycStation(ll):isJP()&&typeof jpStation==='function'?jpStation(ll):(isCH()?chStation(ll):station(ll));
const activePortOf=ll=>isNYC()&&typeof nycPort==='function'?nycPort(ll):isJP()&&typeof jpPort==='function'?jpPort(ll):(isCH()?chPort(ll):port(ll));
const inPlayArea=ll=>isNYC()&&typeof inNYC==='function'?inNYC(ll):isJP()&&typeof inJP==='function'?inJP(ll):(isCH()?inCH(ll):inUK(ll));
const playAreaLabel=()=>isNYC()?'New York City':isJP()?'Japan':(isCH()?'Switzerland':'the UK');
const defaultZoneR=()=>isNYC()?0.402:(isCH()?0.8:2);
const defaultHideMs=()=>isNYC()?3600000:isJP()?3.5*3600000:(isCH()?3*3600000:10*3600000);

// =========================================================================
// Switzerland Coin Shop (replaces Hider card hand in CH mode)
// =========================================================================
const CH_SHOP=[
  {id:'b5',name:'+5 Min Time Bonus',cost:25,mins:5,desc:'Adds 5 minutes to your final hiding time (unlimited purchases).'},
  {id:'b10',name:'+10 Min Time Bonus',cost:45,mins:10,desc:'Adds 10 minutes to your final hiding time.'},
  {id:'b15',name:'+15 Min Time Bonus',cost:65,mins:15,desc:'Adds 15 minutes to your final hiding time.'},
  {id:'b20',name:'+20 Min Time Bonus',cost:85,mins:20,desc:'Adds 20 minutes to your final hiding time.'},
  {id:'b30',name:'+30 Min Time Bonus',cost:120,mins:30,desc:'Adds 30 minutes to your final hiding time.'},
  {id:'random',name:'Randomize Question',cost:50,pending:1,desc:'Seekers must randomly re-roll a different question from the same category.'},
  {id:'veto',name:'Veto Question',cost:60,pending:1,desc:'Refuse the seekers’ current question; they get no answer and you earn 0 coins.'},
  {id:'double',name:'Double Next Payout',cost:75,desc:'Double the coins you earn from the very next question answered.'},
  {id:'move',name:'Relocate Hiding Zone (30 min)',cost:250,noEndgame:1,desc:'Move Card: Reveal your old location & 800 m zone, freeze seekers for 30 min, and relocate to a new Swiss station.'}
];

// =========================================================================
// Complete 30-Spot Curse Dice Table (50 Coins/Die, 1–5 Dice)
// Metric & 100% browser-enforceable — clean curse names only.
// =========================================================================
const CH_CURSE_TABLE={
  1:{name:'Free Money Curse',desc:'Hider immediately loses 40 coins and the seeker’s very next question is free (0 coins earned).',kind:'freemoney'},
  2:{name:'Dud',desc:'Nothing happens; coins are spent.',kind:'dud'},
  3:{name:'Swiss Clock Curse',desc:'Before asking their next question, seekers must hit “Clap!” at 15.0 s (±0.5 s) on a blind stopwatch (timer hides after 3 s; 10 min wait on fail).',kind:'clock',block:'ask'},
  4:{name:'Egg Partner',desc:'Fragile cargo: for 20 min, walking speed is capped at 3.0 km/h and cancelling a ride early triggers a 10 min freeze (or take a 15 min freeze to clear immediately).',kind:'egg',mins:20},
  5:{name:'Right Turn',desc:'For 20 min, seekers may only turn right at street intersections (sharp left turns blocked; 180° allowed at dead ends).',kind:'rightTurn',mins:20},
  6:{name:'Jammed Door',desc:'For 60 min, roll 2d6 before boarding any transit; under 7 blocks boarding for 5 min.',kind:'jammed',mins:60,jamMins:5},
  7:{name:'William Tell Curse',desc:'Before asking their next question, seekers must hit the bullseye on the 3 m swinging apple target (3 min wait on miss).',kind:'tell',block:'ask'},
  8:{name:'Cheese Rolling Curse',desc:'Before asking their next question, seekers must complete a single continuous walk of at least 300 m without stopping.',kind:'walkmin',walkKm:0.3,block:'ask'},
  9:{name:'Swiss Cheese Curse',desc:'Before advancing or asking, seekers must plug all 6 memory holes in the 5×5 Swiss cheese block puzzle (3 min wait on miss).',kind:'cheese',block:'both'},
  10:{name:'Knight Curse',desc:'Seekers must travel within 150 m of a mapped castle, fort, or historic tower and verify via map before asking their next question.',kind:'osm',osmFilter:'["historic"~"^(castle|fort|tower|ruins)$"]',osmRad:150,osmLabel:'castle, fort, or historic tower',block:'ask'},
  11:{name:'Lemon Phylactery',desc:'Before asking their next question, seekers must visit within 100 m of a mapped supermarket or grocery shop and verify via map.',kind:'osm',osmFilter:'["shop"~"^(supermarket|convenience|greengrocer)$"]',osmRad:100,osmLabel:'supermarket or grocery shop',block:'ask'},
  12:{name:'Drinking Penalty',desc:'For the next 2 hours, before asking each question seekers must be within 100 m of a mapped café, pub, restaurant, or drinking fountain.',kind:'osmRepeat',osmFilter:'["amenity"~"^(pub|bar|cafe|restaurant|drinking_water)$"]',osmRad:100,osmLabel:'café, pub, restaurant, or fountain',mins:120},
  13:{name:'Santa Curse',desc:'Seekers must ask their next question from within 150 m of a mapped town square, marketplace, or church.',kind:'osm',osmFilter:'[~"^(amenity|place)$"~"^(marketplace|place_of_worship|square)$"]',osmRad:150,osmLabel:'town square, marketplace, or church',block:'ask'},
  14:{name:'Three-Legged Curse',desc:'Until their next question (up to 30 min), seekers’ walking speed is halved to 2.25 km/h and each walk is capped at 500 m.',kind:'threeleg',mins:30},
  15:{name:'Slide Curse',desc:'Before asking their next question, seekers must complete a single continuous walk of at least 250 m.',kind:'walkmin',walkKm:0.25,block:'ask'},
  16:{name:'Hidden Hangman',desc:'Seekers must beat the hider at 5-letter Hangman before asking another question (7 wrong = 10 min wait; clears after 3 losses).',kind:'hangman',block:'ask'},
  17:{name:'Cairn + Bird Guide',desc:'Seekers must verify within 150 m of a mapped park, nature reserve, or viewpoint AND 1 random question category is disabled until their next question.',kind:'cairnBird',osmFilter:'[~"^(leisure|tourism)$"~"^(park|nature_reserve|viewpoint)$"]',osmRad:150,osmLabel:'park, nature reserve, or viewpoint',block:'ask'},
  18:{name:'Zoologist + Water Weight',desc:'Seekers must verify within 100 m of a mapped body of water before asking AND walk at 3.0 km/h for 20 min.',kind:'zooWater',osmFilter:'[~"^(natural|waterway|amenity)$"~"^(water|river|stream|fountain)$"]',osmRad:100,osmLabel:'body of water or fountain',mins:20,block:'ask'},
  19:{name:'Ransom Note',desc:'Before asking their next question, seekers must unscramble a 6-letter Swiss transit word (3 min wait after 3 wrong guesses).',kind:'ransom',block:'ask'},
  20:{name:'Overflowing Chalice',desc:'For the next 3 questions the seekers ask, the hider earns +50% bonus coins (rounded up) on each answer.',kind:'chaliceCoins',count:3},
  21:{name:'Blackout',desc:'For 20 minutes, seekers’ map shading, departure boards, and route planner are blacked out (walking blindly on the map still allowed).',kind:'blackout',mins:20},
  22:{name:'Change Location — 15 Min',desc:'Hider gets 15 minutes to relocate their hiding zone to a new Swiss station (old location revealed; seekers frozen 15 min).',kind:'relocate',moveMins:15},
  23:{name:'Change Location — 30 Min',desc:'Hider gets 30 minutes to relocate their hiding zone to a new Swiss station (old location revealed; seekers frozen 30 min).',kind:'relocate',moveMins:30},
  24:{name:'Change Location — 45 Min',desc:'Hider gets 45 minutes to relocate their hiding zone to a new Swiss station (old location revealed; seekers frozen 45 min).',kind:'relocate',moveMins:45},
  25:{name:'Change Location — 60 Min',desc:'Hider gets 60 minutes to relocate their hiding zone to a new Swiss station (old location revealed; seekers frozen 60 min).',kind:'relocate',moveMins:60},
  26:{name:'Unguided Tourist + Urban Explorer',desc:'Hider picks a spot within 500 m for a Street View hunt (walk within 40 m to clear) AND for 20 min seekers may only ask while off transit & >150 m from stations.',kind:'touristUrban',mins:20},
  27:{name:'U-Turn + Bridge Troll',desc:'If aboard transit, seekers must disembark at the very next stop; AND they must verify within 80 m of a mapped bridge before asking again.',kind:'uturnBridge',block:'ask'},
  28:{name:'Distant Cuisine + Luxury Car',desc:'Before asking their next question, seekers must verify within 100 m of a mapped restaurant or hotel.',kind:'osm',osmFilter:'[~"^(amenity|tourism)$"~"^(restaurant|hotel)$"]',osmRad:100,osmLabel:'restaurant or hotel',block:'ask'},
  29:{name:'Drained Brain + Spotty Memory',desc:'Hider permanently bans 3 questions from different categories AND Spotty Memory disables 1 random category (re-rolls after each question).',kind:'brainSpotty'},
  30:{name:'Gambler’s Feet + Labyrinth',desc:'For 30 min, seekers must roll 1d6 before walking (caps walk to 50 m × roll) AND roll at every street junction (Impenetrable Fog).',kind:'gambleFog',mins:30}
};

const CH_RANSOM_CLEAN=['ZURICH','LUZERN','GENEVE','LUGANO','CANTON','ALPINE','TUNNEL','SUMMIT','AARGAU','VALAIS','TICINO','GLARUS','SCHWYZ','BERNER','PASSES','TRAINS'];
function scrambleWord(w){
  const a=[...w];
  for(let tries=0;tries<10;tries++){
    for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}
    if(a.join('')!==w)return a.join('');
  }
  return a.reverse().join('');
}

// =========================================================================
// Complete Combined Switzerland Question Menu (All Metric & Browser-Enforced)
// category: [format, answerMins, coinPayout, disabledInZone]
// =========================================================================
const CH_CATS={
  Relative:['Compare your region, coordinates, altitude, canton, airport, or nearest landmark. (40 Coins)',5,40,false],
  Radar:['Fixed metric distance radius or straight-line thermometer. (30 Coins)',5,30,false],
  Photos:['Send a Street View / satellite photo. Disabled once seekers enter the 800 m hiding zone. (15 Coins)',20,15,true],
  Oddball:['Quirky clue, 800 m road trace, or tentacles. Disabled once seekers enter the 800 m hiding zone. (10 Coins)',10,10,true],
  Precision:['Exact street letter/orientation, stop letter, or local distance. (10 Coins)',5,10,false]
};

const CH_Q=[];
const CH_RULE={};
function initSwissQuestions(){
  if(CH_Q.length)return;
  const addC=(cat,label,note,ans,extra)=>{
    const id='CH:'+cat+':'+label;
    const obj={id,cat,label,note,ans,swiss:true,coins:CH_CATS[cat][2],noZone:CH_CATS[cat][3],...extra};
    CH_Q.push(obj);
    CH_RULE[id]=obj;
  };
  const chAdmin=level=>same(async ll=>(await areas(ll,'["boundary"="administrative"]')).find(a=>a.tags?.admin_level==level)?.tags?.name||'none');
  const ACTIVE=typeof ACTIVE_OSM!=='undefined'?ACTIVE_OSM:'["disused"!="yes"]["abandoned"!="yes"]["construction"!="yes"]';

  // ---- RELATIVE (40 Coins) ----
  addC('Relative','Geographic region','Are you in the same Swiss geographic region (Jura, Swiss Plateau, Alps, Southern Alps)?',
    same(async ll=>chGeoRegion(ll)),{chInstant:'geo'});
  addC('Relative','Political party (2023)','Did your canton vote for the same largest party in the 2023 federal election (SVP/UDC, SP/PS, The Centre, FDP/PLR)?',
    same(async ll=>chPoliticalParty(ll)),{chInstant:'party'});
  addC('Relative','Latitude (N/S)','Are you north or south of our current latitude?',
    async({h,s})=>h[0]>=s[0]?'North':'South',{chInstant:'lat'});
  addC('Relative','Longitude (E/W)','Are you east or west of our current longitude?',
    async({h,s})=>h[1]>=s[1]?'East':'West',{chInstant:'lon'});
  addC('Relative','Altitude (higher/lower)','Are you at a higher or lower elevation than us? (Open-Meteo elevation)',
    async({h,s})=>{
      const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);
      return j.elevation[0]>=j.elevation[1]?'Higher':'Lower';
    });
  addC('Relative','Canton','Are you in the same Swiss canton (admin_level=4)?',chAdmin(4),{adminLevel:4});
  addC('Relative','District','Are you in the same district / Bezirk (admin_level=6)?',chAdmin(6),{adminLevel:6});
  addC('Relative','Municipality','Are you in the same municipality / Gemeinde (admin_level=8)?',chAdmin(8),{adminLevel:8});
  addC('Relative','Language region','Are you in the same primary language zone (German, French, Italian, Romansh)?',
    same(async ll=>chLangRegion(ll)),{chInstant:'lang'});
  addC('Relative','Nearest airport','Do we share the same closest active commercial passenger airport?',
    same(async ll=>nearestChAirport(ll).ap.c),{chInstant:'airport'});
  addC('Relative','Transit line','Ask while riding. Yes only if your train, tram, or lake boat stops at the hider’s station/pier.',
    async({h,ride})=>{
      const z=G?.zone;
      if(!ride||String(ride).startsWith('osm:'))return'No';
      const stops=(await trip(ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
      if(z?.ll)return stops.some(x=>km([x.lat,x.lon],z.ll)<=0.5)?'Yes':'No';
      return stops.some(x=>km([x.lat,x.lon],h)<=0.5)?'Yes':'No';
    },{riding:true,isTransitLine:true});
  addC('Relative','Closer to city centre','Compared to us, are you closer to or further from a city/town centre?',
    closer(async ll=>(await nearest(ll,'["place"~"^(city|town)$"]'+ACTIVE)).d),
    {measFilter:'["place"~"^(city|town)$"]'+ACTIVE,measLabel:'City centre'});
  addC('Relative','Closer to hospital','Compared to us, are you closer to or further from a major hospital?',
    closer(async ll=>(await nearest(ll,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE)).d),
    {measFilter:'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE,measLabel:'Hospital'});
  addC('Relative','Closer to park','Compared to us, are you closer to or further from a public park?',
    closer(async ll=>(await nearest(ll,'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE)).d),
    {measFilter:'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE,measLabel:'Park'});

  // ---- RADAR (30 Coins — Metric + Thermometers) ----
  const chRadars=[
    [0.03,'30 m'],[0.15,'150 m'],[0.8,'800 m'],[1.6,'1.6 km'],
    [5,'5 km'],[8,'8 km'],[16,'16 km'],[40,'40 km'],[80,'80 km']
  ];
  for(const[r,lbl]of chRadars)addC('Radar',lbl,'Checks the hider’s exact hiding spot.',null,{r,isRadar:true});
  addC('Radar','Custom distance','Pick any exact distance in km (e.g. 0.5, 12, 35).',null,{r:0,isRadar:true});
  for(const m of[1,3,5])addC('Radar',`Thermometer: ${m} km`,'Travel this far in a straight line, then ask hotter or colder.',null,{m,isTherm:true});

  // ---- PHOTOS (15 Coins — Disabled inside 800 m hiding zone) ----
  [
    ['Tallest visible mountain','Photo of the tallest visible mountain from your sightline (Street View).'],
    ['Largest body of water','Photo of the largest body of water in your area (Street View / satellite).'],
    ['Town hall','Photo of your town hall / Gemeindehaus / Rathaus (Street View).'],
    ['Train station','Photo of the nearest train station (crop/blur station name signs).'],
    ['Church','Photo of a church in your area (Street View).'],
    ['McDonald’s (or nearest eatery)','Photo of McDonald’s, or nearest chain restaurant/café exterior if none nearby (Street View).'],
    ['5 buildings','Photo showing 5 distinct buildings in your area (Street View).'],
    ['Tallest building from street','Tallest building visible from street level (Street View).'],
    ['Widest street','Widest street showing both sides (Street View).'],
    ['Supermarket / shopfront','Street View exterior of nearest supermarket or shopfront (crop place signs).'],
    ['Tree','Entire tree visible from Street View.']
  ].forEach(([label,note])=>addC('Photos',label,note,null,{isPhoto:true}));

  // ---- ODDBALL (10 Coins — Disabled inside 800 m hiding zone) ----
  addC('Oddball','Town rhyme (5 words)','Hider sends 5 words, one of which rhymes with their hiding town/station name.',null,{isRhyme:true});
  addC('Oddball','Station departures (next 60 min)','Live count of scheduled transit departures from the hider’s station in the next 60 min.',
    async({h})=>{
      const z=G?.zone?.ll||h, now=utcNow(), end=now+3600000;
      const list=await departuresAt(z,'rail').catch(()=>[]);
      const n=list.filter(t=>Date.parse(t.place.departure)<=end).length;
      if(n>0)return`${n} train departure${n===1?'':'s'} in next 60 min`;
      const buses=await departuresAt(z,'bus').catch(()=>[]);
      const nb=buses.filter(t=>Date.parse(t.place.departure)<=end).length;
      return nb>0?`${nb} bus/tram departure${nb===1?'':'s'} in next 60 min`:'0 departures in next 60 min';
    });
  addC('Oddball','Train departure parity','Is the next train departing your hiding station on an odd or even minute?',
    async({h})=>{
      const z=G?.zone?.ll||h;
      const list=await departuresAt(z,'rail').catch(()=>[]);
      const t=list[0]||(await departuresAt(z,'tube').catch(()=>[]))[0]||(await departuresAt(z,'bus').catch(()=>[]))[0];
      if(!t)throw Error('no upcoming departures found right now');
      const min=new Date(Date.parse(t.place.departure)).getUTCMinutes();
      return(min%2===0)?'Even minute':'Odd minute';
    });
  addC('Oddball','800 m street trace','Build an 800 m continuous north-up road trace inside your hiding zone (no street names).',null,{isPhoto:true,trace:'800m'});
  addC('Oddball','Nearest peak / castle bearing','Compass direction from your spot to the nearest mapped peak, castle, or viewpoint.',
    async({h})=>{
      const x=await nearest(h,'[~"^(natural|historic|tourism)$"~"^(peak|castle|viewpoint)$"]["name"]'+ACTIVE);
      const pt=x.el.center||x.el;
      const b=bearingDeg(h,[pt.lat,pt.lon]);
      return`${compassName(b)} (${Math.round(x.d*10)/10} km away)`;
    });
  const chTents=[
    ['Libraries',1.6,'["amenity"="library"]'+ACTIVE],
    ['Museums',1.6,'["tourism"="museum"]'+ACTIVE],
    ['Cinemas',1.6,'["amenity"="cinema"]'+ACTIVE],
    ['Hospitals',1.6,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE],
    ['Libraries',4.8,'["amenity"="library"]'+ACTIVE],
    ['Museums',4.8,'["tourism"="museum"]'+ACTIVE],
    ['Cinemas',4.8,'["amenity"="cinema"]'+ACTIVE],
    ['Hospitals',4.8,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE]
  ];
  for(const[label,range,filter]of chTents){
    addC('Oddball',`${label} within ${range} km`,'Tentacle: both players must be within range; reveals nearest one.',
      async({h,s})=>{
        if(km(h,s)>range)return'Not within range';
        const x=closest(h,await osm(`nwr(around:${Math.round(range*1000)},${s})${filter};out center;`));
        return x?(x.el.tags?.name||'an unnamed one').split(':')[0]:'None in range';
      },{isTentacle:true,tentRange:range,tentFilter:filter});
  }

  // ---- PRECISION (10 Coins) ----
  addC('Precision','Street starting letter / number','What is the first letter or number of your nearest named street?',
    async({h})=>{
      const els=await osm(`way(around:400,${h})["highway"]["name"];out geom;`);
      const x=closest(h,els);
      const name=(x?.el?.tags?.name||'').trim();
      if(!name)return'Unnamed road';
      const ch=name[0].toUpperCase();
      return`Starts with “${ch}”`;
    });
  addC('Precision','Street orientation','What direction (N–S, E–W, NE–SW, NW–SE) does your nearest street run?',
    async({h})=>{
      const els=await osm(`way(around:300,${h})["highway"];out geom;`);
      const x=closest(h,els);
      const g=x?.el?.geometry;
      if(!g||g.length<2)throw Error('no road geometry found');
      let bestI=0, bestD=Infinity;
      g.forEach((p,i)=>{const d=km(h,[p.lat,p.lon]);if(d<bestD){bestD=d;bestI=i}});
      const p0=g[Math.max(0,bestI-1)], p1=g[Math.min(g.length-1,bestI+1)];
      const deg=bearingDeg([p0.lat,p0.lon],[p1.lat,p1.lon])%180;
      if(deg<22.5||deg>=157.5)return'N–S';
      if(deg<67.5)return'NE–SW';
      if(deg<112.5)return'E–W';
      return'NW–SE';
    });
  addC('Precision','Street View at hiding spot','Street View photo facing the street from your spot (crop address bar).',null,{isPhoto:true});
  addC('Precision','Satellite crop of spot','Zoomed-in label-free satellite crop directly over your spot.',null,{isPhoto:true});
  addC('Precision','Same street','Are you on the same street as us?',
    same(async ll=>{const x=closest(ll,await osm(`way(around:300,${ll})["highway"];out geom;`));return x?x.el.tags?.name||x.el.id:'none'}));
  addC('Precision','Nearest hotel distance','Distance to nearest mapped hotel (rounded to 50 m).',
    async({h})=>{
      const x=await nearest(h,'["tourism"="hotel"]'+ACTIVE);
      const m=Math.round(x.d*1000/50)*50;
      return m<1000?`~${Math.max(50,m)} m`:`~${(m/1000).toFixed(2)} km`;
    });
  addC('Precision','Distance to nearest road','How many metres away is your nearest road or street?',
    async({h})=>{
      const x=closest(h,await osm(`way(around:500,${h})["highway"];out geom;`));
      if(!x)return'>500 m';
      return`${Math.round(x.d*1000)} m`;
    });
  addC('Precision','Walk time to hiding station','Minutes to walk from your hiding spot to your hiding station (Transitous walking route).',
    async({h})=>{
      const z=G?.zone?.ll||chStation(h).ll;
      try{
        const j=await json(`${API}/plan?fromPlace=${h}&toPlace=${z}&directModes=WALK&pedestrianSpeed=1.25`);
        const it=(j.direct||[])[0];
        if(it?.duration)return`${Math.max(1,Math.round(it.duration/60))} min`;
      }catch{}
      return`${Math.max(1,Math.round(km(h,z)/4.5*60))} min`;
    });
  addC('Precision','Nearest transit stop first letter','First letter of your nearest Swiss train station or transit stop.',
    async({h})=>{
      const st=G?.zone?.name||chStation(h).n;
      const clean=st.replace(/\s+station$/i,'').trim();
      return`Starts with “${(clean[0]||'?').toUpperCase()}”`;
    });
}

// =========================================================================
// Switzerland Coin Shop & 30-Spot Curse Dice UI + Actions
// =========================================================================
let swissCurseRefOpen=false;

function buyShopItem(id){
  if(ROLE!=='H'||!isCH()||!G||G.paused||G.pausing||G.over)return;
  const item=CH_SHOP.find(x=>x.id===id);if(!item)return;
  G.msg='';
  if(G.touristPick||G.mtaPick){G.msg='Finish or cancel your active curse spot selection first.';return render(true)}
  if((G.coins||0)<item.cost){G.msg=`Need ${item.cost} coins (you have ${G.coins||0}).`;return render(true)}
  if(item.pending&&!G.pending){G.msg='There is no incoming question right now.';return render(true)}
  if(item.noEndgame&&G.locked){G.msg='Cannot relocate during the endgame (seeker is already in your 800 m zone).';return render(true)}
  if(item.id==='double'&&G.doubleNext){G.msg='Double Next Payout is already active.';return render(true)}
  G.coins-=item.cost;
  if(item.mins){
    G.shopMins=(G.shopMins||0)+item.mins;
    log(`Hider bought +${item.mins} min time bonus (${item.cost} coins).`,true);
  }else if(item.id==='veto'){
    (G.vetoed||=[]).push(G.pending.id);
    G.pending=null;
    log('Hider spent 60 coins: Question vetoed (removed, 0 coins earned).');
  }else if(item.id==='random'){
    const cur=lookupRule(G.pending.id);
    const pool=CH_Q.filter(q=>q.cat===cur.cat&&q.id!==cur.id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)&&!q.riding&&q.r!==0&&(!q.noZone||!G.locked));
    const q=pool[Math.random()*pool.length|0];
    if(!q){G.coins+=item.cost;G.msg='No other unasked question in that category; coins refunded.';return render(true)}
    Object.assign(G.pending,{id:q.id,label:'',error:'',r:q.r});
    log(`Hider spent 50 coins: Question randomized to “${q.label}”.`);
  }else if(item.id==='double'){
    G.doubleNext=true;
    log('Hider bought Double Next Payout (75 coins) — next answered question pays 2× coins.',true);
  }else if(item.id==='move'){
    triggerSwissRelocate(30,'Relocate Hiding Zone (250 coins)');
  }
  save();render(true);
}

function triggerSwissRelocate(mins,sourceLabel){
  const oldLL=roundLL(where(G.p.H)||G.hide?.ll);
  const oldName=G.hide?.name||G.zone?.name||'Old hiding spot';
  const oldZone=G.zone?{ll:roundLL(G.zone.ll),r:G.zoneR||defaultZoneR(),name:G.zone.name||oldName}:null;
  G.moveAt=utcNow();G.moveUntil=G.moveAt+mins*60000;G.pending=null;
  (G.moveReveals||(G.moveReveals=[])).push({ll:oldLL,name:oldName,zone:oldZone,at:G.moveAt});
  G.p.H.pos=oldLL;G.p.H.trip=null;G.p.H.res=[];
  if(G.hide)G.hide.ll=oldLL;
  log(`Hider triggered ${sourceLabel} — revealed old location: ${oldName} (${oldLL[0].toFixed(4)}, ${oldLL[1].toFixed(4)}). Seeker frozen for ${mins} min.`);
}

async function rollSwissCurseDice(nDice){
  if(ROLE!=='H'||!isCH()||!G||G.paused||G.pausing||G.over)return;
  nDice=Math.min(5,Math.max(1,Number(nDice)||1));
  const cost=nDice*50;
  G.msg='';
  if(G.touristPick||G.mtaPick){G.msg='Finish or cancel your active curse spot selection first.';return render(true)}
  if((G.coins||0)<cost){G.msg=`Need ${cost} coins to roll ${nDice} ${nDice===1?'die':'dice'} (you have ${G.coins||0}).`;return render(true)}
  const res=await rollDice(nDice,`Curse Dice (${nDice}d6 · ${cost} Coins)`,
    `Roll ${nDice}d6 to trigger the exact sum on the 30-Spot Curse Table (range ${nDice}–${nDice*6}).`,
    (total,rolls)=>{
      const entry=CH_CURSE_TABLE[total];
      return[`Rolled ${rolls.join(' + ')} = ${total} → ${entry?.name||'Curse'}!`,total<=2?'bad':'ok'];
    },{cancel:true});
  if(!res||!G||G.paused||G.pausing||(G.coins||0)<cost)return;
  G.coins-=cost;
  applySwissCurse(res.total,res.rolls);
  save();render(true);
}

function applySwissCurse(sum,rolls){
  const def=CH_CURSE_TABLE[sum];
  if(!def)return;
  const now=utcNow(), cid='ch'+now.toString(36)+Math.random().toString(36).slice(2,5);
  const rollStr=`Curse Dice (${rolls.join('+')}=${sum}): ${def.name}`;
  if(def.kind==='dud'){log(`${rollStr} — nothing happens!`);return}
  if(def.kind==='freemoney'){
    G.coins=Math.max(0,(G.coins||0)-40);
    G.free=true;
    log(`${rollStr} — Hider loses 40 coins & Seeker’s next question is free!`);
    return;
  }
  if(def.kind==='relocate'){
    if(G.locked){
      G.coins+=rolls.length*50;
      log(`${rollStr} — cannot relocate during endgame; coins refunded.`,true);
      return;
    }
    triggerSwissRelocate(def.moveMins,def.name);
    return;
  }
  if(def.kind==='chaliceCoins'){
    G.curses.push({cid,name:def.name,text:def.desc,chaliceCoins:def.count});
    log(`${rollStr} — Hider earns +50% coins on the next ${def.count} questions!`);
    return;
  }
  if(def.kind==='brainSpotty'){
    G.banPick=3;G.banCats=[];
    const dc=Object.keys(CH_CATS)[Math.random()*Object.keys(CH_CATS).length|0];
    G.curses.push({cid,name:'Spotty Memory',text:'One question category is disabled and re-rolls after each question.',spotty:1,disabledCat:dc});
    log(`${rollStr} — Hider bans 3 questions & Spotty Memory disables ${dc}!`);
    return;
  }
  if(def.kind==='touristUrban'){
    G.touristPick={center:roundLL(where(G.p.S)),r:0.5,spot:null,swissRoll:26};
    G.curses.push({cid:cid+'u',name:'Urban Explorer',text:'For 20 min, seekers may only ask while off transit & >150 m from stations.',urban:1,until:now+def.mins*60000});
    log(`${rollStr} — Urban Explorer active for 20 min; Hider picking Unguided Tourist spot within 500 m…`);
    return;
  }
  if(def.kind==='uturnBridge'){
    const tr=G.p.S?.trip, nxt=tr&&!tr.walk&&(tr.anchors||[]).slice(1).find(a=>a.t>now);
    if(nxt){
      const idx=tr.anchors.indexOf(nxt), anchors=tr.anchors.slice(0,idx+1);
      tr.anchors=anchors;tr.label=nxt.name;tr.path=[...tr.path.filter(pt=>pt.t<nxt.t),{ll:nxt.ll,t:nxt.t}];
      (G.patches||=[]).push({pid:'ut'+now.toString(36),type:'uturn',tripId:tr.id,anchors,label:nxt.name});
    }
    G.curses.push({cid,name:def.name,text:def.desc,block:'ask',bridge:1});
    log(`${rollStr}${nxt?` — Seeker forced off at ${nxt.name} & must verify at a bridge!`:' — Seeker must verify within 80 m of a bridge!'}`);
    return;
  }
  if(def.kind==='gambleFog'){
    G.curses.push({cid:cid+'g',name:'Gambler’s Feet',text:'For 30 min, roll 1d6 before walking (caps walk to 50 m × roll).',until:now+def.mins*60000});
    G.curses.push({cid:cid+'f',name:'Impenetrable Fog',text:'For 30 min, roll a die at every street junction to pick your direction.',fog:1,until:now+def.mins*60000});
    log(`${rollStr} — Gambler’s Feet + Labyrinth active for 30 min!`);
    return;
  }
  const cast={
    cid,name:def.name,text:def.desc,block:def.block,
    until:def.mins?now+def.mins*60000:0
  };
  if(def.kind==='clock')cast.swissClock=1;
  else if(def.kind==='tell')cast.williamTell=1;
  else if(def.kind==='cheese')cast.swissCheese=1;
  else if(def.kind==='egg')cast.egg=1;
  else if(def.kind==='rightTurn')cast.rightTurn=1;
  else if(def.kind==='jammed'){cast.name='Jammed Door';cast.jamMins=def.jamMins||5}
  else if(def.kind==='walkmin'){cast.walkMin=def.walkKm}
  else if(def.kind==='threeleg'){cast.threeLeg=1}
  else if(def.kind==='blackout'){cast.blackout=1}
  else if(def.kind==='hangman'){
    const raw=(window.prompt('Enter a secret 5-letter word for Hangman (leave blank for random):')||'').trim().toUpperCase();
    const word=/^[A-Z]{5}$/.test(raw)?raw:randomWord();
    cast.hang={word,salt:cid,hashes:[...word].map((ch,idx)=>hangHash(cid,idx,ch)),guessed:[],wrong:0,losses:0,retryAt:0};
  }else if(def.kind==='ransom'){
    const word=CH_RANSOM_CLEAN[Math.random()*CH_RANSOM_CLEAN.length|0];
    cast.ransom={scrambled:scrambleWord(word),hash:hangHash(cid,88,word),wrong:0,retryAt:0};
  }else if(def.kind==='osm'||def.kind==='osmRepeat'||def.kind==='cairnBird'||def.kind==='zooWater'){
    cast.osmCurse={filter:def.osmFilter,rad:def.osmRad,label:def.osmLabel,repeat:def.kind==='osmRepeat'};
    if(def.kind==='zooWater')cast.slowWalk=3.0;
    if(def.kind==='cairnBird'){
      const cats=Object.keys(CH_CATS);
      cast.spotty=1;cast.disabledCat=cats[Math.random()*cats.length|0];
    }
  }
  G.curses.push(cast);
  log(`${rollStr} cast!`);
}

// Generic OSM verifier for location curses (used by both Switzerland & Japan modes)
async function verifySwissOsmCurse(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.osmCurse)return;
  const sp=where(G.p.S), oc=c.osmCurse;
  if(oc.minTravelKm&&c.origin){
    const moved=km(sp,c.origin);
    if(moved<oc.minTravelKm){
      window.alert(`${c.name}: you must travel at least ${Math.round(oc.minTravelKm*1000)} m from where you were cursed (currently ${Math.round(moved*1000)} m away).`);
      return;
    }
  }
  try{
    const els=await osm(`nwr(around:${oc.rad},${sp[0]},${sp[1]})${oc.filter};out ids 1;`);
    if(els?.length){
      seekerCurseOp(c.cid||c.name,op=>{op.osmOk=true;op.osmAt=roundLL(sp)},`${c.name}: Seeker verified within ${oc.rad} m of a ${oc.label} — ready to ask!`);
    }else{
      window.alert(`No mapped ${oc.label} found within ${oc.rad} m of your current position. Travel closer and verify again.`);
    }
  }catch(e){window.alert(`Could not verify ${oc.label} right now (${e.message}). Try again shortly.`)}
}

// Egg Partner optional 15-min freeze clear
function clearEggWithFreeze(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.egg)return;
  if(!window.confirm('Drop your Egg Partner and take a 15-minute movement/question freeze instead?'))return;
  const until=utcNow()+15*60000;
  seekerCurseOp(c.cid||c.name,op=>{op.frozenUntil=until;op.eggDropped=true},`Egg Partner dropped: Seeker frozen for 15 min (until ${uk(until)}).`);
}

// Interactive Swiss Clock Curse (Roll 3): Blind 15.0s ± 0.5s Clap Stopwatch
function openSwissClock(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.swissClock)return;
  if(c.retryAt&&c.retryAt>nowMs()){window.alert(`Wait until ${uk(c.retryAt)} before retrying Swiss Clock.`);return}
  const d=$('diceDlg');if(!d||diceBusy)return;
  diceBusy=true;
  let t0=0, iv=null, done=false;
  const finish=()=>{if(iv)clearInterval(iv);diceBusy=false;d.oncancel=null;d.onclose=null;if(d.open)try{d.close()}catch{}};
  d.innerHTML=`<h2>Swiss Clock Curse</h2><p class="mut">Press <b>Start</b>, then press <b>Clap!</b> as close to <b>15.0 s</b> (±0.5 s) as possible. The clock hides after 3.0 seconds!</p>
    <div class="big mono" id="scClock" style="text-align:center;margin:16px 0">0.00 s</div>
    <p class="dice-res" id="scRes"></p>
    <div class="dice-act"><button id="scBtn" class="btn-s">Start 15s timer</button><button id="scClose">Cancel</button></div>`;
  const clk=$('scClock'), resEl=$('scRes'), btn=$('scBtn');
  btn.onclick=()=>{
    if(!t0){
      t0=performance.now();
      btn.textContent='CLAP! (Stop at 15.0 s)';btn.className='btn-h';
      $('scClose').disabled=true;
      iv=setInterval(()=>{
        const s=(performance.now()-t0)/1000;
        clk.textContent=s<=3?`${s.toFixed(2)} s`:'??.?? s (hidden!)';
      },40);
    }else if(!done){
      done=true;clearInterval(iv);
      const s=(performance.now()-t0)/1000, diff=Math.abs(s-15.0);
      clk.textContent=`${s.toFixed(2)} s`;
      const ok=diff<=0.5;
      resEl.textContent=ok?`Spot on! (${s.toFixed(2)} s, off by ${diff.toFixed(2)} s) — Curse cleared!`:`Missed! (${s.toFixed(2)} s, off by ${diff.toFixed(2)} s) — 10 min cooldown.`;
      resEl.className='dice-res '+(ok?'ok':'bad');
      const cid=c.cid||c.name;
      if(ok)seekerCurseOp(cid,op=>{op.cleared=true;op.retryAt=0},`Swiss Clock Curse: clapped at ${s.toFixed(2)} s — cleared!`);
      else seekerCurseOp(cid,op=>{op.retryAt=utcNow()+600000;op.tries=(c.tries||0)+1},`Swiss Clock Curse: clapped at ${s.toFixed(2)} s (missed ±0.5s) — 10 min wait.`);
      d.querySelector('.dice-act').innerHTML='<button id="scDone">Continue</button>';
      $('scDone').onclick=finish;
    }
  };
  $('scClose').onclick=finish;
  d.oncancel=e=>{e.preventDefault();if(!t0||done)finish()};
  d.onclose=finish;
  d.showModal();
}

// Interactive William Tell Curse (Roll 7): 3 m swinging apple target
function openWilliamTell(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.williamTell)return;
  if(c.retryAt&&c.retryAt>nowMs()){window.alert(`Wait until ${uk(c.retryAt)} before shooting again.`);return}
  const d=$('diceDlg');if(!d||diceBusy)return;
  diceBusy=true;
  let raf=0, start=performance.now(), pos=50, done=false;
  const finish=()=>{cancelAnimationFrame(raf);diceBusy=false;d.oncancel=null;d.onclose=null;if(d.open)try{d.close()}catch{}};
  d.innerHTML=`<h2>William Tell Curse</h2><p class="mut">Hit the apple inside the green 3 m centre zone (44%–56%). Miss = 3 min cooldown.</p>
    <div style="position:relative;height:36px;border:1px solid var(--ink);margin:16px 0;background:var(--bg)">
      <div style="position:absolute;left:44%;width:12%;top:0;bottom:0;background:var(--teal);opacity:.28"></div>
      <div id="wtDot" style="position:absolute;top:4px;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px">🍎</div>
    </div>
    <p class="dice-res" id="wtRes"></p>
    <div class="dice-act"><button id="wtShoot" class="btn-h">Shoot!</button><button id="wtClose">Cancel</button></div>`;
  const dotEl=$('wtDot'), resEl=$('wtRes');
  const step=now=>{
    if(done)return;
    const t=(now-start)/1000;
    pos=50+44*Math.sin(t*3.8);
    dotEl.style.left=pos+'%';
    raf=requestAnimationFrame(step);
  };
  raf=requestAnimationFrame(step);
  $('wtShoot').onclick=()=>{
    if(done)return;done=true;cancelAnimationFrame(raf);
    const ok=pos>=44&&pos<=56;
    resEl.textContent=ok?'Bullseye! Apple knocked off — curse cleared!':'Missed the apple — 3 min cooldown.';
    resEl.className='dice-res '+(ok?'ok':'bad');
    const cid=c.cid||c.name;
    if(ok)seekerCurseOp(cid,op=>{op.cleared=true;op.retryAt=0},'William Tell Curse: bullseye — cleared!');
    else seekerCurseOp(cid,op=>{op.retryAt=utcNow()+180000;op.tries=(c.tries||0)+1},'William Tell Curse: missed — 3 min cooldown.');
    d.querySelector('.dice-act').innerHTML='<button id="wtDone">Continue</button>';
    $('wtDone').onclick=finish;
  };
  $('wtClose').onclick=finish;
  d.oncancel=e=>{e.preventDefault();finish()};
  d.onclose=finish;
  d.showModal();
}

// Interactive Swiss Cheese Curse (Roll 9): 5x5 block with 6 holes to memorize & plug
function openSwissCheese(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.swissCheese)return;
  if(c.retryAt&&c.retryAt>nowMs()){window.alert(`Wait until ${uk(c.retryAt)} before retrying Swiss Cheese.`);return}
  const d=$('diceDlg');if(!d||diceBusy)return;
  diceBusy=true;
  const holes=new Set();
  while(holes.size<6)holes.add(Math.random()*25|0);
  let phase='show', picked=new Set(), tm=null;
  const finish=()=>{clearTimeout(tm);diceBusy=false;d.oncancel=null;d.onclose=null;if(d.open)try{d.close()}catch{}};
  const drawGrid=()=>{
    d.innerHTML=`<h2>Swiss Cheese Curse</h2><p class="mut">${phase==='show'?'Memorize the 6 dark cheese holes (hiding in 3 seconds)…':phase==='play'?`Tap all 6 holes to plug the Swiss cheese (${picked.size}/6 plugged).`:''}</p>
      <div id="scGrid" style="display:grid;grid-template-columns:repeat(5,44px);gap:6px;justify-content:center;margin:14px 0">
        ${Array.from({length:25},(_,i)=>{
          const isH=holes.has(i), isP=picked.has(i);
          const bg=phase==='show'?(isH?'#4a3200':'#f5c542'):isP?'#007a78':'#f5c542';
          return`<button data-cell="${i}" style="height:44px;background:${bg};border:1px solid #8a6400;border-radius:4px;font-weight:700;color:#fff" ${phase!=='play'||isP?'disabled':''}>${isP?'✓':phase==='show'&&isH?'●':''}</button>`;
        }).join('')}
      </div>
      <p class="dice-res" id="chRes"></p>
      <div class="dice-act">${phase==='done'?'<button id="chOk">Continue</button>':'<button id="chClose">Cancel</button>'}</div>`;
    if($('chClose'))$('chClose').onclick=finish;
    if($('chOk'))$('chOk').onclick=finish;
    if(phase==='play'){
      $('scGrid').onclick=e=>{
        const b=e.target.closest('[data-cell]');if(!b)return;
        const cell=+b.dataset.cell;
        const cid=c.cid||c.name;
        if(!holes.has(cell)){
          phase='done';drawGrid();
          $('chRes').textContent='Wrong spot — cheese crumbled! Wait 3 min to retry.';
          $('chRes').className='dice-res bad';
          seekerCurseOp(cid,op=>{op.retryAt=utcNow()+180000;op.tries=(c.tries||0)+1},'Swiss Cheese Curse: missed a hole — 3 min cooldown.');
        }else{
          picked.add(cell);
          if(picked.size>=6){
            phase='done';drawGrid();
            $('chRes').textContent='All 6 holes plugged solid — Swiss Cheese Curse cleared!';
            $('chRes').className='dice-res ok';
            seekerCurseOp(cid,op=>{op.cleared=true;op.retryAt=0},'Swiss Cheese Curse: all 6 holes plugged — cleared!');
          }else drawGrid();
        }
      };
    }
  };
  drawGrid();
  d.oncancel=e=>{e.preventDefault();finish()};
  d.onclose=finish;
  d.showModal();
  tm=setTimeout(()=>{if(phase==='show'){phase='play';drawGrid()}},3000);
}

// Ransom Note (Roll 19) unscramble submission
function submitRansom(idx,raw){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.ransom)return;
  if(c.ransom.retryAt&&c.ransom.retryAt>nowMs()){window.alert(`Wait until ${uk(c.ransom.retryAt)} before retrying.`);return}
  const guess=String(raw||'').trim().toUpperCase().replace(/[^A-Z]/g,'');
  if(!guess){window.alert('Type the unscrambled 6-letter word.');return}
  const cid=c.cid||c.name;
  if(hangHash(cid,88,guess)===c.ransom.hash){
    seekerCurseOp(cid,op=>{op.cleared=true},`Ransom Note solved (${guess}) — curse cleared!`);
  }else{
    const w=(c.ransom.wrong||0)+1;
    if(w>=3){
      const retryAt=utcNow()+180000;
      const pool=(typeof isNYC==='function'&&isNYC()&&typeof NYC_RANSOM_WORDS!=='undefined')?NYC_RANSOM_WORDS:(typeof isJP==='function'&&isJP()&&typeof JP_RANSOM_WORDS!=='undefined')?JP_RANSOM_WORDS:CH_RANSOM_CLEAN;
      const nw=pool[Math.random()*pool.length|0];
      seekerCurseOp(cid,op=>{op.ransom={scrambled:scrambleWord(nw),hash:hangHash(cid,88,nw),wrong:0,retryAt}},'Ransom Note: 3 wrong tries — 3 min cooldown & new word.');
    }else{
      seekerCurseOp(cid,op=>{op.ransom={...c.ransom,wrong:w}},`Ransom Note: “${guess}” is incorrect (${w}/3).`);
    }
  }
}

// Hider Coin Shop & 30-Spot Curse Dice Panel (replaces handPanel() when isCH())
function swissHiderShopPanel(){
  const coins=G.coins||0;
  let h=`<h2>Coin Shop · <span class="mono" style="color:var(--amber)">${coins} Coins</span>${G.shopMins?` <span class="mut">(+${G.shopMins} min bought)</span>`:''}</h2>`;
  if(G.doubleNext)h+='<p class="alert" style="border-color:var(--teal)"><b>Double Next Payout active</b> — your next answered question earns 2× coins!</p>';
  if(G.touristPick){
    const sp=G.touristPick.spot;
    h+=`<div class="alert"><b>Unguided Tourist — Choose location (within 500 m)</b><br>
      <span class="mut">1. Click anywhere inside the dashed 500 m circle around the Seeker on the map.</span><br>
      ${sp?`<span class="mut">Chosen spot: <b class="mono">${sp[0].toFixed(5)}, ${sp[1].toFixed(5)}</b> (${Math.round(km(sp,G.touristPick.center)*1000)} m from Seeker).</span><br>
        <a target="_blank" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${sp[0]},${sp[1]}">2. Open Street View at chosen spot ↗</a><br>
        <input type="file" accept="image/*" id="touristPhoto" style="margin:6px 0">`:'<span class="mut">Click the map inside the 500 m circle to place the target pin.</span>'}
      <div class="q" style="margin:6px 0 0"><button data-do="canceltourist">Cancel</button></div></div>`;
  }
  if(G.banPick){
    const used=G.banCats||G.banned.map(id=>lookupRule(id)?.cat);
    h+=`<p>Ban ${G.banPick} more: <select id="ban"><option value="">Choose a question</option>${CH_Q.filter(q=>!used.includes(q.cat)&&q.id!==G.pending?.id&&!G.count[q.id]&&!G.banned.includes(q.id)&&!G.vetoed?.includes(q.id)).map(q=>`<option value="${esc(q.id)}">${esc(q.cat+': '+q.label)}</option>`).join('')}</select></p>`;
  }
  if(G.msg)h+=`<p class="mut" style="color:var(--red)">${esc(G.msg)}</p>`;
  h+=`<div class="q">${CH_SHOP.map(it=>{
    const cant=G.paused||G.pausing||coins<it.cost||(it.pending&&!G.pending)||(it.noEndgame&&G.locked)||(it.id==='double'&&G.doubleNext);
    return`<button data-do="shopbuy" data-v="${it.id}" title="${esc(it.desc)}" ${cant?'disabled':''}>${esc(it.name)} <span class="mono">(${it.cost})</span></button>`;
  }).join('')}</div>`;
  h+=`<h2>Curse Dice (50 Coins / die · 1–5 dice)</h2>
    <p class="mut" style="margin:0 0 8px">Roll 1d6 to 5d6 together and trigger the exact sum on the 30-Spot Curse Table.</p>
    <div class="q">${[1,2,3,4,5].map(n=>{
      const cost=n*50;
      return`<button class="btn-h" data-do="cursedice" data-v="${n}" ${G.paused||G.pausing||coins<cost?'disabled':''}>Roll ${n}d6 <span class="mono">(${cost})</span></button>`;
    }).join('')}</div>
    <p style="margin:4px 0"><button data-do="togglechref" style="padding:3px 8px;font-size:12px">${swissCurseRefOpen?'Hide':'Show'} 30-Spot Curse Table</button></p>`;
  if(swissCurseRefOpen){
    h+=`<div class="swiss-ref-list">${Object.entries(CH_CURSE_TABLE).map(([n,c])=>`<div><b class="mono">${n}.</b> <b>${esc(c.name)}</b> — <span class="mut">${esc(c.desc)}</span></div>`).join('')}</div>`;
  }
  return h;
}
