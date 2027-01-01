// Japan Game Mode (Jet Lag Season 12 + Home Game Large Ruleset — 62 Questions & 100 Cards)
// Supports: Transitous / self-hosted MOTIS v2, ODPT live timetables (JR East, Tokyo Metro, Toei, private railways),
// real published Shinkansen/intercity rail fallback for closed operators (JR Central/West/Hokkaido/Shikoku/Kyushu/private),
// nationwide Japanese ferry timetables + OpenFerry + OSM route=ferry, and full Japan map shading.

const DEFAULT_JP_API='';   // Optional: self-hosted MOTIS v2 URL (e.g. 'https://motis.example.com/api/v6')
const DEFAULT_ODPT_KEY=''; // Optional: free ODPT API consumer key from developer.odpt.org

function getJpApi(){
  try{
    const s=(localStorage.getItem('hideseek_jp_api')||'').trim().replace(/\/+$/,'');
    if(/^https?:\/\/[a-z0-9.-]+/i.test(s))return s;
  }catch{}
  return DEFAULT_JP_API||'';
}
function getOdptKey(){
  try{
    const k=(localStorage.getItem('hideseek_odpt_key')||'').trim();
    if(k)return k;
  }catch{}
  return DEFAULT_ODPT_KEY||'';
}

// Major Japanese railway hubs (displayed at all zoom levels in Japan mode)
const JP_HUBS=Object.fromEntries(`TYO,Tokyo Station,35.6812,139.7671,Tokyo
SHJ,Shinjuku,35.6896,139.7006,Tokyo
SBY,Shibuya,35.6580,139.7016,Tokyo
UEN,Ueno,35.7138,139.7773,Tokyo
SHG,Shinagawa,35.6285,139.7388,Tokyo
YKH,Yokohama,35.4658,139.6223,Kanagawa
OMY,Omiya,35.9063,139.6240,Saitama
NGO,Nagoya,35.1709,136.8815,Aichi
KYO,Kyoto,34.9858,135.7588,Kyoto
SOS,Shin-Osaka,34.7335,135.5003,Osaka
OSA,Osaka,34.7025,135.4960,Osaka
SKB,Shin-Kobe,34.7065,135.1955,Hyogo
OKY,Okayama,34.6665,133.9180,Okayama
HIR,Hiroshima,34.3977,132.4754,Hiroshima
TKM,Takamatsu,34.3507,134.0465,Kagawa
MTY,Matsuyama,33.8400,132.7517,Ehime
KKR,Kokura,33.8868,130.8825,Fukuoka
HKT,Hakata,33.5902,130.4207,Fukuoka
KMT,Kumamoto,32.7902,130.6889,Kumamoto
KGC,Kagoshima-Chuo,31.5838,130.5413,Kagoshima
SDJ,Sendai,38.2601,140.8824,Miyagi
MRK,Morioka,39.7017,141.1363,Iwate
SAM,Shin-Aomori,40.8275,140.6935,Aomori
SHK,Shin-Hakodate-Hokuto,41.9046,140.6484,Hokkaido
SPR,Sapporo,43.0687,141.3508,Hokkaido
KNZ,Kanazawa,36.5781,136.6482,Ishikawa
NGN,Nagano,36.6431,138.1887,Nagano
NGT,Niigata,37.9121,139.0616,Niigata
NAH,Naha (Kencho-mae),26.2144,127.6793,Okinawa`.split('\n').map(r=>{const[c,n,a,o,k]=r.split(',');return[c,{c,n,ll:[+a,+o],k}]}));

// Comprehensive Japanese station dataset across all 47 prefectures (Shinkansen, JR, Metro, Private Railways)
const JP_STATIONS=`TYO|Tokyo|35.6812|139.7671|Tokyo
SHJ|Shinjuku|35.6896|139.7006|Tokyo
SBY|Shibuya|35.6580|139.7016|Tokyo
IKB|Ikebukuro|35.7295|139.7109|Tokyo
UEN|Ueno|35.7138|139.7773|Tokyo
SHG|Shinagawa|35.6285|139.7388|Tokyo
AKB|Akihabara|35.6984|139.7731|Tokyo
SHB|Shimbashi|35.6664|139.7583|Tokyo
HMC|Hamamatsucho|35.6556|139.7567|Tokyo
ASK|Asakusa|35.7119|139.7984|Tokyo
KTS|Kita-Senju|35.7497|139.8049|Tokyo
TCK|Tachikawa|35.6980|139.4138|Tokyo
HCJ|Hachioji|35.6556|139.3390|Tokyo
MCD|Machida|35.5422|139.4454|Tokyo
KCH|Kichijoji|35.7031|139.5798|Tokyo
HNDT|Haneda Airport Terminal 3|35.5449|139.7672|Tokyo
OTM|Otemachi|35.6848|139.7660|Tokyo
GNZ|Ginza|35.6717|139.7649|Tokyo
RPP|Roppongi|35.6628|139.7314|Tokyo
YKH|Yokohama|35.4658|139.6223|Kanagawa
SYK|Shin-Yokohama|35.5075|139.6176|Kanagawa
KWS|Kawasaki|35.5314|139.6969|Kanagawa
ODW|Odawara|35.2561|139.1558|Kanagawa
FJS|Fujisawa|35.3388|139.4875|Kanagawa
KMK|Kamakura|35.3190|139.5505|Kanagawa
YKS|Yokosuka|35.2842|139.6562|Kanagawa
OMY|Omiya|35.9063|139.6240|Saitama
URW|Urawa|35.8588|139.6572|Saitama
KMG|Kumagaya|36.1397|139.3898|Saitama
KWG|Kawagoe|35.9069|139.4830|Saitama
TKR|Tokorozawa|35.7867|139.4733|Saitama
CHB|Chiba|35.6131|140.1133|Chiba
FNB|Funabashi|35.7017|139.9852|Chiba
KSW|Kashiwa|35.8622|139.9708|Chiba
NRT1|Narita Airport Terminal 1|35.7655|140.3863|Chiba
KSR|Kisarazu|35.3814|139.9262|Chiba
TSB|Tateyama|34.9960|139.8617|Chiba
CHOS|Choshi|35.7294|140.8273|Chiba
MTO|Mito|36.3708|140.4761|Ibaraki
TSK|Tsukuba|36.0825|140.1117|Ibaraki
TCR|Tsuchiura|36.0785|140.2063|Ibaraki
HTC|Hitachi|36.5914|140.6611|Ibaraki
UTM|Utsunomiya|36.5590|139.8984|Tochigi
OYM|Oyama|36.3128|139.8065|Tochigi
NKK|Nikko|36.7473|139.6218|Tochigi
NSB|Nasushiobara|36.9317|140.0209|Tochigi
TKSK|Takasaki|36.3225|139.0128|Gunma
MBSH|Maebashi|36.3832|139.0731|Gunma
JMK|Jomo-Kogen|36.6934|138.9776|Gunma
KRY|Kiryu|36.4112|139.3328|Gunma
KOF|Kofu|35.6671|138.5689|Yamanashi
OTS|Otsuki|35.6134|138.9428|Yamanashi
KWGK|Kawaguchiko|35.4982|138.7688|Yamanashi
SZK|Shizuoka|34.9717|138.3890|Shizuoka
HMM|Hamamatsu|34.7037|137.7347|Shizuoka
ATM|Atami|35.1037|139.0777|Shizuoka
MSH|Mishima|35.1264|138.9107|Shizuoka
SFJ|Shin-Fuji|35.1420|138.6635|Shizuoka
KGW|Kakegawa|34.7692|138.0149|Shizuoka
IZK|Izukyu-Shimoda|34.6790|138.9445|Shizuoka
NGO|Nagoya|35.1709|136.8815|Aichi
KNY|Kanayama|35.1430|136.9008|Aichi
TYH|Toyohashi|34.7628|137.3818|Aichi
MKW|Mikawa-Anjo|34.9690|137.0608|Aichi
OKZ|Okazaki|34.9255|137.1574|Aichi
CNG|Chubu Centrair Airport|34.8589|136.8165|Aichi
GFU|Gifu|35.4095|136.7566|Gifu
GHM|Gifu-Hashima|35.3156|136.6856|Gifu
TKY|Takayama|36.1408|137.2512|Gifu
NKT|Nakatsugawa|35.5003|137.5030|Gifu
TSU|Tsu|34.7341|136.5103|Mie
YKC|Yokkaichi|34.9632|136.6302|Mie
ISE|Iseshi|34.4914|136.7097|Mie
TBO|Toba|34.4872|136.8432|Mie
KMN|Kumanoshi|33.8891|136.0987|Mie
NGN|Nagano|36.6431|138.1887|Nagano
MTM|Matsumoto|36.2308|137.9643|Nagano
KRZ|Karuizawa|36.3426|138.6350|Nagano
UED|Ueda|36.3963|138.2500|Nagano
IYM|Iiyama|36.8449|138.3587|Nagano
KSW2|Kiso-Fukushima|35.8432|137.6937|Nagano
NGT|Niigata|37.9121|139.0616|Niigata
NGK|Nagaoka|37.4478|138.8539|Niigata
EYZ|Echigo-Yuzawa|36.9359|138.8096|Niigata
JEM|Joetsumyoko|37.0813|138.2484|Niigata
ITG|Itoigawa|37.0434|137.8617|Niigata
MRK2|Murakami|38.2215|139.4659|Niigata
TYM|Toyama|36.7016|137.2133|Toyama
SHT|Shin-Takaoka|36.7267|137.0119|Toyama
KURO|Kurobe-Unazukionsen|36.8744|137.4813|Toyama
KNZ|Kanazawa|36.5781|136.6482|Ishikawa
KMT2|Komatsu|36.4017|136.4533|Ishikawa
KGO|Kagaonsen|36.3198|136.3502|Ishikawa
NNW|Nanao|37.0419|136.9660|Ishikawa
FKI|Fukui|36.0612|136.2235|Fukui
TSR|Tsuruga|35.6448|136.0764|Fukui
AWR|Awaraonsen|36.2144|136.2358|Fukui
OTSU|Otsu|35.0038|135.8648|Shiga
MBR|Maibara|35.3147|136.2896|Shiga
KST|Kusatsu|35.0226|135.9613|Shiga
HKN|Hikone|35.2725|136.2630|Shiga
KYO|Kyoto|34.9858|135.7588|Kyoto
FUKC|Fukuchiyama|35.2966|135.1187|Kyoto
MZR|Higashi-Maizuru|35.4692|135.3944|Kyoto
AMH|Amanohashidate|35.5582|135.1835|Kyoto
UJI|Uji|34.8903|135.8007|Kyoto
SOS|Shin-Osaka|34.7335|135.5003|Osaka
OSA|Osaka|34.7025|135.4960|Osaka
NMB|Namba|34.6655|135.5011|Osaka
TNN|Tennoji|34.6475|135.5134|Osaka
KIXS|Kansai Airport|34.4368|135.2443|Osaka
SKY|Sakai|34.5813|135.4693|Osaka
SKB|Shin-Kobe|34.7065|135.1955|Hyogo
SNM|Sannomiya|34.6946|135.1950|Hyogo
HMJ|Himeji|34.8270|134.6907|Hyogo
AKS|Nishi-Akashi|34.6667|134.9606|Hyogo
AIO|Aioi|34.8180|134.4741|Hyogo
TYK|Toyooka|35.5446|134.8136|Hyogo
KNSK|Kinosakionsen|35.6242|134.8132|Hyogo
NRA|Nara|34.6806|135.8190|Nara
KNRA|Kintetsu-Nara|34.6841|135.8275|Nara
YMT|Yamato-Yagi|34.5131|135.7915|Nara
YSH|Yoshino|34.3746|135.8548|Nara
WKY|Wakayama|34.2323|135.1917|Wakayama
SRH|Shirahama|33.6713|135.3834|Wakayama
KIIK|Kii-Katsuura|33.6289|135.9408|Wakayama
SHG2|Shingu|33.7254|135.9942|Wakayama
TTR|Tottori|35.4936|134.2259|Tottori
YNG|Yonago|35.4235|133.3371|Tottori
KRY2|Kurayoshi|35.4557|133.8482|Tottori
MTS|Matsue|35.4638|133.0637|Shimane
IZM|Izumoshi|35.3609|132.7565|Shimane
HMD|Hamada|34.9022|132.0887|Shimane
MSD|Masuda|34.6778|131.8421|Shimane
OKY|Okayama|34.6665|133.9180|Okayama
KRS|Kurashiki|34.6020|133.7658|Okayama
SKR|Shin-Kurashiki|34.5646|133.6787|Okayama
TSY|Tsuyama|35.0558|134.0018|Okayama
HIR|Hiroshima|34.3977|132.4754|Hiroshima
FKY|Fukuyama|34.4892|133.3614|Hiroshima
SON|Shin-Onomichi|34.4301|133.1897|Hiroshima
MHR|Mihara|34.4006|133.0825|Hiroshima
HHM|Higashi-Hiroshima|34.3987|132.7289|Hiroshima
MYJG|Miyajimaguchi|34.3125|132.3022|Hiroshima
SYG|Shin-Yamaguchi|34.0933|131.3976|Yamaguchi
SHM|Shimonoseki|33.9505|130.9222|Yamaguchi
SSM|Shin-Shimonoseki|34.0063|130.9482|Yamaguchi
TKYM|Tokuyama|34.0513|131.8027|Yamaguchi
SIW|Shin-Iwakuni|34.1647|132.1494|Yamaguchi
HGI|Higashi-Hagi|34.4119|131.4090|Yamaguchi
TKS|Tokushima|34.0745|134.5514|Tokushima
AIK|Awa-Ikeda|34.0279|133.8053|Tokushima
TKM|Takamatsu|34.3507|134.0465|Kagawa
SKD|Sakaide|34.3133|133.8568|Kagawa
MRG|Marugame|34.2923|133.7931|Kagawa
KTH|Kotohira|34.1912|133.8220|Kagawa
MTY|Matsuyama|33.8400|132.7517|Ehime
IMB|Imabari|34.0646|132.9935|Ehime
UWJ|Uwajima|33.2279|132.5673|Ehime
NII|Niihama|33.9461|133.2940|Ehime
KCH2|Kochi|33.5669|133.5436|Kochi
NKM|Nakamura|32.9841|132.9437|Kochi
KUB|Kubokawa|33.2111|133.1362|Kochi
HKT|Hakata|33.5902|130.4207|Fukuoka
KKR|Kokura|33.8868|130.8825|Fukuoka
KRM|Kurume|33.3198|130.5015|Fukuoka
OMT|Shin-Omuta|33.0637|130.4910|Fukuoka
TJN|Tenjin|33.5914|130.3990|Fukuoka
SGA|Saga|33.2643|130.2974|Saga
TSU2|Tosu|33.3728|130.5200|Saga
TKO|Takeo-Onsen|33.1966|130.0233|Saga
KRT|Karatsu|33.4465|129.9685|Saga
NGS|Nagasaki|32.7525|129.8705|Nagasaki
ISH|Isahaya|32.8520|130.0419|Nagasaki
SSB|Sasebo|33.1636|129.7263|Nagasaki
KMT|Kumamoto|32.7902|130.6889|Kumamoto
SYT|Shin-Yatsushiro|32.5177|130.6350|Kumamoto
ASO|Aso|32.9360|131.0804|Kumamoto
OIT|Oita|33.2328|131.6067|Oita
BPP|Beppu|33.2794|131.5002|Oita
NKT2|Nakatsu|33.5988|131.1892|Oita
YFN|Yufuin|33.2627|131.3551|Oita
MYZ|Miyazaki|31.9159|131.4320|Miyazaki
NOB|Nobeoka|32.5898|131.6725|Miyazaki
MYK|Miyakonojo|31.7357|131.0746|Miyazaki
KGC|Kagoshima-Chuo|31.5838|130.5413|Kagoshima
SND|Sendai (Kagoshima)|31.8136|130.3125|Kagoshima
IBS|Ibusuki|31.2392|130.6443|Kagoshima
SDJ|Sendai|38.2601|140.8824|Miyagi
FRK|Furukawa|38.5707|140.9679|Miyagi
SRZ|Shiroishi-Zao|37.9949|140.6331|Miyagi
ISH2|Ishinomaki|38.4352|141.3036|Miyagi
KSN|Kesennuma|38.9098|141.5594|Miyagi
FKS|Fukushima|37.7541|140.4592|Fukushima
KRYM|Koriyama|37.3982|140.3883|Fukushima
SSR|Shin-Shirakawa|37.1228|140.1886|Fukushima
IWK|Iwaki|37.0580|140.8923|Fukushima
AZW|Aizu-Wakamatsu|37.5082|139.9304|Fukushima
YMG|Yamagata|38.2487|140.3277|Yamagata
YNZ|Yonezawa|37.9094|140.1282|Yamagata
SHJ2|Shinjo|38.7629|140.3054|Yamagata
SKT|Sakata|38.9225|139.8458|Yamagata
TSR2|Tsuruoka|38.7393|139.8351|Yamagata
MRK|Morioka|39.7017|141.1363|Iwate
ICN|Ichinoseki|38.9267|141.1384|Iwate
KTK|Kitakami|39.2819|141.1225|Iwate
SHM2|Shin-Hanamaki|39.4063|141.1731|Iwate
MYK2|Miyako|39.6401|141.9462|Iwate
AKT|Akita|39.7170|140.1297|Akita
OMG|Omagari|39.4659|140.4796|Akita
KAK|Kakunodate|39.5919|140.5712|Akita
TZW|Tazawako|39.7001|140.7224|Akita
YKT|Yokote|39.3102|140.5600|Akita
AOM|Aomori|40.8291|140.7347|Aomori
SAM|Shin-Aomori|40.8275|140.6935|Aomori
HCN|Hachinohe|40.5091|141.4310|Aomori
HRS|Hirosaki|40.5993|140.4852|Aomori
SCT|Shichinohe-Towada|40.7200|141.1536|Aomori
SPR|Sapporo|43.0687|141.3508|Hokkaido
CTSA|New Chitose Airport|42.7875|141.6814|Hokkaido
OTR|Otaru|43.1977|140.9937|Hokkaido
ASK2|Asahikawa|43.7627|142.3587|Hokkaido
HKD|Hakodate|41.7737|140.7264|Hokkaido
SHK|Shin-Hakodate-Hokuto|41.9046|140.6484|Hokkaido
KIK|Kikonai|41.6782|140.4342|Hokkaido
KSR2|Kushiro|42.9906|144.3821|Hokkaido
OBH|Obihiro|42.9180|143.2021|Hokkaido
WKJ|Wakkanai|45.4168|141.6772|Hokkaido
ABS|Abashiri|44.0199|144.2540|Hokkaido
TMR|Tomakomai|42.6396|141.5966|Hokkaido
MRR|Muroran|42.3156|140.9735|Hokkaido
NAH|Naha (Kencho-mae)|26.2144|127.6793|Okinawa
NHAP|Naha Airport (Yui Rail)|26.2066|127.6522|Okinawa
SHR|Shuri|26.2192|127.7255|Okinawa
TDC|Tedako-Uranishi|26.2417|127.7422|Okinawa
ASA|Asa|34.0536|131.1586|Yamaguchi
HKMN|Hakata-Minami|33.5194|130.4367|Fukuoka
STOS|Shin-Tosu|33.3698|130.4910|Saga
CFNG|Chikugo-Funagoya|33.1778|130.4912|Fukuoka
STMN|Shin-Tamana|32.9421|130.5748|Kumamoto
SMNM|Shin-Minamata|32.2102|130.4275|Kumamoto
IZMI|Izumi|32.0921|130.3574|Kagoshima
URSH|Ureshino-Onsen|33.1003|129.9922|Saga
SOMR|Shin-Omura|32.9317|129.9562|Nagasaki
KRKM|Kurikoma-Kogen|38.7491|141.0715|Miyagi
MZES|Mizusawa-Esashi|39.1453|141.1879|Iwate
IWNM|Iwate-Numakunai|39.9606|141.2172|Iwate
NNH|Ninohe|40.2597|141.2856|Iwate
OKIM|Okutsugaru-Imabetsu|41.1450|140.5156|Aomori
HNJW|Honjo-Waseda|36.2194|139.1806|Saitama
GALA|Gala-Yuzawa|36.9508|138.7994|Niigata
URAS|Urasa|37.1684|138.9225|Niigata
TBSJ|Tsubame-Sanjo|37.6484|138.9388|Niigata
ANKH|Annaka-Haruna|36.3652|138.8492|Gunma
SKDR|Sakudaira|36.2781|138.4631|Nagano
EZTK|Echizen-Takefu|35.8998|136.2038|Fukui
TKHT|Takahata|38.0061|140.1658|Yamagata
AKYU|Akayu|38.0468|140.1489|Yamagata
KMYM|Kaminoyama-Onsen|38.1520|140.2788|Yamagata
TND|Tendo|38.3598|140.3696|Yamagata
SKHG|Sakuranbo-Higashine|38.4281|140.3806|Yamagata
MRYM|Murayama|38.4765|140.3879|Yamagata
OISD|Oishida|38.5945|140.3752|Yamagata
SZKS|Shizukuishi|39.6897|140.9756|Iwate`.split('\n').map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k}});

// Major Japanese Ferry Ports (Honshu, Hokkaido, Kyushu, Shikoku, Sado, Izu, Okinawa + Busan transit)
const JP_PORTS=`JPTK|Tokyo Takeshiba Pier|35.6549|139.7634|Tokyo
JPTA|Tokyo Ariake Ferry Terminal|35.6317|139.8058|Tokyo
JPYK|Yokosuka Ferry Terminal|35.2835|139.6730|Kanagawa
JPOA|Oarai Port (Ibaraki)|36.3088|140.5734|Ibaraki
JPSD|Sendai Ferry Terminal|38.2738|141.0180|Miyagi
JPHC|Hachinohe Ferry Terminal|40.5425|141.5245|Aomori
JPAO|Aomori Ferry Terminal|40.8404|140.7069|Aomori
JPOM|Oma Port (Aomori)|41.5318|140.9062|Aomori
JPHD|Hakodate Ferry Terminal|41.8051|140.7109|Hokkaido
JPTM|Tomakomai West Port|42.6345|141.6305|Hokkaido
JPTE|Tomakomai East Port|42.6075|141.8255|Hokkaido
JPOT|Otaru Ferry Terminal|43.1943|141.0176|Hokkaido
JPWK|Wakkanai Ferry Terminal|45.4150|141.6815|Hokkaido
JPRS|Oshidomari Port (Rishiri)|45.2435|141.2355|Hokkaido
JPRB|Kafuka Port (Rebun)|45.3036|141.0457|Hokkaido
JPNI|Niigata Port (Sado / Shin Nihonkai)|37.9344|139.0672|Niigata
JPRY|Ryotsu Port (Sado Island)|38.0815|138.4366|Niigata
JPNA|Naoetsu Port (Niigata)|37.1778|138.2500|Niigata
JPTS|Tsuruga Ferry Terminal|35.6611|136.0772|Fukui
JPMZ|Maizuru Ferry Terminal|35.4832|135.3880|Kyoto
JPNG|Nagoya Ferry Terminal|35.0510|136.8548|Aichi
JPOS|Osaka South Port (Nanko)|34.6306|135.4152|Osaka
JPIZ|Izumiotsu Port (Osaka)|34.5042|135.3905|Osaka
JPKB|Kobe Rokko Island Ferry Terminal|34.6897|135.2768|Hyogo
JPK3|Kobe Sannomiya Ferry Terminal|34.6828|135.2028|Hyogo
JPWK2|Wakayama Port|34.2129|135.1483|Wakayama
JPTU|Tokushima Port|34.0558|134.5882|Tokushima
JPTK2|Takamatsu Port|34.3547|134.0488|Kagawa
JPUN|Uno Port (Okayama)|34.4910|133.9539|Okayama
JPTO|Tonosho Port (Shodoshima)|34.4847|134.1782|Kagawa
JPMY|Matsuyama Kanko Port|33.8825|132.7042|Ehime
JPHI|Hiroshima Ujina Port|34.3522|132.4638|Hiroshima
JPMG|Miyajimaguchi Pier|34.3119|132.3036|Hiroshima
JPMI|Miyajima Pier|34.2995|132.3230|Hiroshima
JPSM|Shin-Moji Port (Kitakyushu)|33.8780|131.0128|Fukuoka
JPHK|Hakata Port (Fukuoka)|33.6042|130.4024|Fukuoka
JPBP|Beppu Port (Oita)|33.2974|131.5050|Oita
JPOZ|Oita Port|33.2498|131.6625|Oita
JPMZ2|Miyazaki Port|31.9086|131.4648|Miyazaki
JPKG|Kagoshima New Port|31.5888|130.5637|Kagoshima
JPSK|Sakurajima Port|31.5920|130.5992|Kagoshima
JPNH|Naha Tomari / Shinko Port (Okinawa)|26.2286|127.6845|Okinawa
JPIG|Izu Oshima (Motomachi Port)|34.7495|139.3547|Tokyo
JPNJ|Niijima Port|34.3712|139.2512|Tokyo
JPKZ|Kozushima Port|34.2055|139.1325|Tokyo
JPHJ|Hachijojima (Sokodo Port)|33.1249|139.8162|Tokyo
JPSN|Shimonoseki Port (International Terminal)|33.9472|130.9277|Yamaguchi
JPYK2|Yakushima (Miyanoura Port)|30.4222|130.5768|Kagoshima
JPTN|Tanegashima (Nishinoomote Port)|30.7336|130.9922|Kagoshima
JPMB|Motobu Port (Okinawa)|26.6458|127.8825|Okinawa
KRBS|Busan International Ferry Terminal (South Korea)|35.1155|129.0480|South Korea`.split('\n').map(r=>{const[c,n,a,o,k]=r.split('|');return{c,n,ll:[+a,+o],k,kind:'ferry'}});

const JP_PORT_MAP=Object.fromEntries(JP_PORTS.map(p=>[p.c,p]));

// Published Japanese domestic & regional ferry timetables (all times in JST / Asia/Tokyo, converted via UTC-9h)
const JP_FERRY_TIMETABLES=[
  // Aomori <-> Hakodate (Tsugaru Kaikyo Ferry & Seikan Ferry, ~3h40m-4h)
  {f:'JPAO',t:'JPHD',op:'Tsugaru Kaikyo Ferry',dur:220,times:['02:40','07:40','10:00','14:20','17:05','20:20']},
  {f:'JPHD',t:'JPAO',op:'Tsugaru Kaikyo Ferry',dur:220,times:['03:00','07:40','12:00','14:10','17:30','20:40']},
  {f:'JPAO',t:'JPHD',op:'Seikan Ferry',dur:230,times:['02:00','04:40','08:30','11:40','14:30','17:45','20:30','23:30']},
  {f:'JPHD',t:'JPAO',op:'Seikan Ferry',dur:230,times:['02:30','06:30','09:10','11:30','14:40','17:00','20:05','23:00']},
  // Oma <-> Hakodate (Tsugaru Kaikyo Ferry, 90m)
  {f:'JPOM',t:'JPHD',op:'Tsugaru Kaikyo Ferry',dur:90,times:['07:00','14:10']},
  {f:'JPHD',t:'JPOM',op:'Tsugaru Kaikyo Ferry',dur:90,times:['09:30','16:30']},
  // Hachinohe <-> Tomakomai (Silver Ferry, ~7h30m)
  {f:'JPHC',t:'JPTM',op:'Silver Ferry',dur:450,times:['08:45','13:00','17:30','22:00']},
  {f:'JPTM',t:'JPHC',op:'Silver Ferry',dur:450,times:['05:00','09:30','21:15','23:59']},
  // Oarai <-> Tomakomai (MOL Sunflower, ~18h)
  {f:'JPOA',t:'JPTM',op:'MOL Sunflower',dur:1080,times:['01:45','19:45'],via:[[38.3,142.2],[41.4,142.2]]},
  {f:'JPTM',t:'JPOA',op:'MOL Sunflower',dur:1080,times:['01:30','18:45'],via:[[41.4,142.2],[38.3,142.2]]},
  // Sendai <-> Tomakomai (Taiheiyo Ferry, ~15h)
  {f:'JPSD',t:'JPTM',op:'Taiheiyo Ferry',dur:910,times:['19:40'],via:[[41.2,142.1]]},
  {f:'JPTM',t:'JPSD',op:'Taiheiyo Ferry',dur:900,times:['19:00'],via:[[41.2,142.1]]},
  // Nagoya <-> Sendai (Taiheiyo Ferry, ~21h40m, alternate days)
  {f:'JPNG',t:'JPSD',op:'Taiheiyo Ferry',dur:1300,days:[0,2,4,6],times:['19:00'],via:[[34.4,137.4],[35.0,140.5]]},
  {f:'JPSD',t:'JPNG',op:'Taiheiyo Ferry',dur:1300,days:[1,3,5,0],times:['12:50'],via:[[35.0,140.5],[34.4,137.4]]},
  // Niigata <-> Ryotsu, Sado Island (Sado Kisen car ferry 2h30m + Jetfoil 67m)
  {f:'JPNI',t:'JPRY',op:'Sado Kisen Ferry',dur:150,times:['06:00','09:25','12:35','16:05','19:30']},
  {f:'JPRY',t:'JPNI',op:'Sado Kisen Ferry',dur:150,times:['05:30','09:15','12:45','16:05','19:30']},
  {f:'JPNI',t:'JPRY',op:'Sado Kisen Jetfoil',dur:67,times:['07:55','09:40','11:30','13:35','15:30']},
  {f:'JPRY',t:'JPNI',op:'Sado Kisen Jetfoil',dur:67,times:['07:20','09:40','11:15','13:45','15:30']},
  // Shin Nihonkai Ferry (Niigata <-> Otaru, Tsuruga <-> Tomakomai East, Maizuru <-> Otaru)
  {f:'JPNI',t:'JPOT',op:'Shin Nihonkai Ferry',dur:1010,days:[0,2,3,4,5,6],times:['12:00'],via:[[40.5,139.2]]},
  {f:'JPOT',t:'JPNI',op:'Shin Nihonkai Ferry',dur:980,days:[0,1,3,4,5,6],times:['17:00'],via:[[40.5,139.2]]},
  {f:'JPTS',t:'JPTE',op:'Shin Nihonkai Ferry',dur:1245,times:['23:55'],via:[[38.6,137.2],[41.4,139.9]]},
  {f:'JPTE',t:'JPTS',op:'Shin Nihonkai Ferry',dur:1260,times:['23:30'],via:[[41.4,139.9],[38.6,137.2]]},
  {f:'JPMZ',t:'JPOT',op:'Shin Nihonkai Ferry',dur:1260,times:['23:50'],via:[[39.0,137.5]]},
  {f:'JPOT',t:'JPMZ',op:'Shin Nihonkai Ferry',dur:1275,times:['23:30'],via:[[39.0,137.5]]},
  // Wakkanai <-> Rishiri & Rebun (Heart Land Ferry)
  {f:'JPWK',t:'JPRS',op:'Heart Land Ferry',dur:100,times:['07:15','11:15','16:40']},
  {f:'JPRS',t:'JPWK',op:'Heart Land Ferry',dur:100,times:['08:25','12:05','16:40']},
  {f:'JPWK',t:'JPRB',op:'Heart Land Ferry',dur:115,times:['06:30','10:30','14:50']},
  {f:'JPRB',t:'JPWK',op:'Heart Land Ferry',dur:115,times:['08:55','14:20','17:10']},
  // Tokyo Takeshiba <-> Izu Oshima / Kozushima (Tokai Kisen Jetfoil)
  {f:'JPTK',t:'JPIG',op:'Tokai Kisen Jetfoil',dur:105,times:['08:00','08:35','13:45'],via:[[35.15,139.75]]},
  {f:'JPIG',t:'JPTK',op:'Tokai Kisen Jetfoil',dur:105,times:['10:30','14:30','15:30'],via:[[35.15,139.75]]},
  {f:'JPTK',t:'JPKZ',op:'Tokai Kisen Jetfoil',dur:225,times:['08:35'],via:[[34.75,139.35]]},
  {f:'JPKZ',t:'JPTK',op:'Tokai Kisen Jetfoil',dur:225,times:['13:05'],via:[[34.75,139.35]]},
  // Tokyo / Yokosuka <-> Tokushima / Shin-Moji (Ocean Tokyu & Tokyo Kyushu Ferry)
  {f:'JPTA',t:'JPTU',op:'Ocean Tokyu Ferry',dur:1080,times:['19:30'],via:[[34.3,138.2],[33.4,135.7]]},
  {f:'JPTU',t:'JPTA',op:'Ocean Tokyu Ferry',dur:1080,times:['11:20'],via:[[33.4,135.7],[34.3,138.2]]},
  {f:'JPTU',t:'JPSM',op:'Ocean Tokyu Ferry',dur:840,times:['14:20'],via:[[32.8,133.5]]},
  {f:'JPSM',t:'JPTU',op:'Ocean Tokyu Ferry',dur:840,times:['19:00'],via:[[32.8,133.5]]},
  {f:'JPYK',t:'JPSM',op:'Tokyo Kyushu Ferry',dur:1260,days:[1,2,3,4,5,6],times:['23:45'],via:[[33.3,135.7],[32.8,133.0]]},
  {f:'JPSM',t:'JPYK',op:'Tokyo Kyushu Ferry',dur:1260,days:[1,2,3,4,5,6],times:['23:55'],via:[[32.8,133.0],[33.3,135.7]]},
  // Osaka / Kobe <-> Shin-Moji / Beppu / Oita / Miyazaki (Meimon Taiyo, Hankyu, MOL Sunflower, Miyazaki Car Ferry)
  {f:'JPOS',t:'JPSM',op:'Meimon Taiyo Ferry',dur:750,times:['17:00','19:50'],via:[[34.2,133.4]]},
  {f:'JPSM',t:'JPOS',op:'Meimon Taiyo Ferry',dur:750,times:['17:00','19:50'],via:[[34.2,133.4]]},
  {f:'JPKB',t:'JPSM',op:'Hankyu Ferry',dur:750,times:['18:30','20:00'],via:[[34.2,133.4]]},
  {f:'JPSM',t:'JPKB',op:'Hankyu Ferry',dur:750,times:['18:40','20:00'],via:[[34.2,133.4]]},
  {f:'JPIZ',t:'JPSM',op:'Hankyu Ferry',dur:750,times:['17:30'],via:[[34.2,133.4]]},
  {f:'JPSM',t:'JPIZ',op:'Hankyu Ferry',dur:750,times:['17:30'],via:[[34.2,133.4]]},
  {f:'JPOS',t:'JPBP',op:'MOL Sunflower',dur:710,times:['19:05'],via:[[34.2,133.4]]},
  {f:'JPBP',t:'JPOS',op:'MOL Sunflower',dur:710,times:['18:45'],via:[[34.2,133.4]]},
  {f:'JPKB',t:'JPOZ',op:'MOL Sunflower',dur:700,times:['19:00'],via:[[34.2,133.4]]},
  {f:'JPOZ',t:'JPKB',op:'MOL Sunflower',dur:700,times:['19:15'],via:[[34.2,133.4]]},
  {f:'JPK3',t:'JPMZ2',op:'Miyazaki Car Ferry',dur:810,times:['19:10'],via:[[33.3,134.5]]},
  {f:'JPMZ2',t:'JPK3',op:'Miyazaki Car Ferry',dur:810,times:['19:10'],via:[[33.3,134.5]]},
  // Seto Inland Sea: Wakayama <-> Tokushima, Takamatsu <-> Uno & Shodoshima, Hiroshima <-> Matsuyama, Miyajima
  {f:'JPWK2',t:'JPTU',op:'Nankai Ferry',dur:130,times:['02:45','05:30','08:25','10:35','13:40','16:35','19:10','21:45']},
  {f:'JPTU',t:'JPWK2',op:'Nankai Ferry',dur:130,times:['02:30','05:30','08:00','11:00','13:25','16:25','18:55','21:50']},
  {f:'JPTK2',t:'JPTO',op:'Shikoku Ferry',dur:60,times:['06:25','07:20','08:02','09:02','10:00','10:50','11:55','12:40','14:05','15:10','16:10','17:20','18:30','20:20']},
  {f:'JPTO',t:'JPTK2',op:'Shikoku Ferry',dur:60,times:['06:25','07:25','08:30','09:30','10:30','11:40','12:30','13:40','15:00','16:10','17:15','18:30','19:30','20:15']},
  {f:'JPHI',t:'JPMY',op:'Setonaikai Kisen SuperJet',dur:68,times:['07:05','08:35','10:05','11:35','13:05','14:35','16:05','17:35','19:05','20:35']},
  {f:'JPMY',t:'JPHI',op:'Setonaikai Kisen SuperJet',dur:68,times:['06:50','08:20','09:50','11:20','12:50','14:20','15:50','17:20','18:50','20:20']},
  {f:'JPMG',t:'JPMI',op:'JR West Miyajima Ferry',dur:10,times:['06:25','06:55','07:25','07:55','08:25','08:55','09:25','09:55','10:25','10:55','11:25','11:55','12:25','12:55','13:25','13:55','14:25','14:55','15:25','15:55','16:25','16:55','17:25','17:55','18:25','18:55','19:25','20:10','21:10','22:14']},
  {f:'JPMI',t:'JPMG',op:'JR West Miyajima Ferry',dur:10,times:['06:10','06:40','07:10','07:40','08:10','08:40','09:10','09:40','10:10','10:40','11:10','11:40','12:10','12:40','13:10','13:40','14:10','14:40','15:10','15:40','16:10','16:40','17:10','17:40','18:10','18:40','19:10','19:50','20:50','22:14']},
  // Kagoshima <-> Sakurajima (15m) & Kagoshima <-> Naha (25h)
  {f:'JPKG',t:'JPSK',op:'Sakurajima Ferry',dur:15,times:['00:30','02:00','04:00','06:00','06:30','07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00','21:00','22:00','23:00']},
  {f:'JPSK',t:'JPKG',op:'Sakurajima Ferry',dur:15,times:['00:00','01:15','03:00','05:00','06:00','06:30','07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00','21:00','22:00','23:00']},
  {f:'JPKG',t:'JPNH',op:'Marix / A-Line Ferry',dur:1500,times:['18:00'],via:[[28.4,129.5]]},
  {f:'JPNH',t:'JPKG',op:'Marix / A-Line Ferry',dur:1530,times:['07:00'],via:[[28.4,129.5]]},
  // Tokai Kisen Niijima & Hachijojima (OpenFerry popular Tokyo routes)
  {f:'JPTK',t:'JPNJ',op:'Tokai Kisen Jetfoil',dur:155,times:['08:35'],via:[[34.75,139.35]]},
  {f:'JPNJ',t:'JPTK',op:'Tokai Kisen Jetfoil',dur:155,times:['14:15'],via:[[34.75,139.35]]},
  {f:'JPTK',t:'JPHJ',op:'Tokai Kisen Overnight',dur:615,times:['22:30'],via:[[34.1,139.6]]},
  {f:'JPHJ',t:'JPTK',op:'Tokai Kisen Overnight',dur:600,times:['09:40'],via:[[34.1,139.6]]},
  // Kagoshima <-> Yakushima / Tanegashima (Tane Yaku Jetfoil) & Naha <-> Motobu (Marue Ferry)
  {f:'JPKG',t:'JPYK2',op:'Tane Yaku Jetfoil',dur:125,times:['07:45','10:20','13:20','16:00']},
  {f:'JPYK2',t:'JPKG',op:'Tane Yaku Jetfoil',dur:125,times:['07:00','10:45','13:30','16:00']},
  {f:'JPKG',t:'JPTN',op:'Tane Yaku Jetfoil',dur:95,times:['07:30','11:30','16:00']},
  {f:'JPTN',t:'JPKG',op:'Tane Yaku Jetfoil',dur:95,times:['09:30','13:30','17:50']},
  {f:'JPNH',t:'JPMB',op:'Marue Ferry',dur:120,times:['07:00']},
  {f:'JPMB',t:'JPNH',op:'Marue Ferry',dur:120,times:['16:00']},
  // International transit: Hakata / Shimonoseki / Osaka <-> Busan (Camellia / Kampu / PanStar)
  {f:'JPHK',t:'KRBS',op:'Camellia Line',dur:360,times:['12:30']},
  {f:'KRBS',t:'JPHK',op:'Camellia Line',dur:660,times:['22:30']},
  {f:'JPSN',t:'KRBS',op:'Kampu Ferry',dur:720,times:['19:45']},
  {f:'KRBS',t:'JPSN',op:'Kampu Ferry',dur:690,times:['21:00']},
  {f:'JPOS',t:'KRBS',op:'PanStar Ferry',dur:1140,days:[0,2,4],times:['15:00'],via:[[34.2,133.4],[34.0,130.7]]},
  {f:'KRBS',t:'JPOS',op:'PanStar Ferry',dur:1140,days:[1,3,5],times:['15:00'],via:[[34.0,130.7],[34.2,133.4]]}
];

// Active commercial passenger airports in Japan (and immediate border hubs)
const JP_COMMERCIAL_AIRPORTS=`HND|Tokyo Haneda|35.5494|139.7798
NRT|Tokyo Narita|35.7720|140.3929
KIX|Osaka Kansai|34.4347|135.2441
ITM|Osaka Itami|34.7855|135.4382
UKB|Kobe|34.6328|135.2239
NGO|Nagoya Chubu Centrair|34.8584|136.8054
NKM|Nagoya Komaki|35.2550|136.9244
CTS|Sapporo New Chitose|42.7752|141.6923
OKD|Sapporo Okadama|43.1161|141.3803
HKD|Hakodate|41.7700|140.8219
AKJ|Asahikawa|43.6708|142.4475
KUH|Kushiro|43.0410|144.1930
OBO|Obihiro|42.7333|143.2172
MMB|Memanbetsu|43.8806|144.1642
WKJ|Wakkanai|45.4042|141.8008
AOJ|Aomori|40.7347|140.6908
MSJ|Misawa|40.7032|141.3684
AXT|Akita|39.6156|140.2186
HNA|Hanamaki (Iwate)|39.4286|141.1353
SDJ|Sendai|38.1397|140.9169
GAJ|Yamagata|38.4119|140.3711
SYO|Shonai|38.8122|139.7872
FKS|Fukushima|37.2274|140.4281
IBR|Ibaraki|36.1811|140.4153
KIJ|Niigata|37.9558|139.1114
TOY|Toyama|36.6483|137.1875
KMQ|Komatsu|36.3946|136.4065
MMJ|Matsumoto|36.1668|137.9227
FSZ|Mt. Fuji Shizuoka|34.7961|138.1894
TTJ|Tottori|35.5301|134.1666
YGJ|Yonago|35.4922|133.2364
IZO|Izumo|35.4136|132.8900
OKJ|Okayama|34.7570|133.8553
HIJ|Hiroshima|34.4361|132.9194
IWK|Iwakuni Kintaikyo|34.1439|132.2356
UBJ|Yamaguchi Ube|33.9300|131.2786
TAK|Takamatsu|34.2142|134.0156
TKS|Tokushima|34.1328|134.6067
MYJ|Matsuyama|33.8272|132.6997
KCZ|Kochi|33.5461|133.6694
FUK|Fukuoka|33.5859|130.4511
KKJ|Kitakyushu|33.8459|131.0347
HSG|Saga|33.1497|130.3022
NGS|Nagasaki|32.9169|129.9136
OIT|Oita|33.4794|131.7372
KMJ|Kumamoto|32.8373|130.8551
KMI|Miyazaki|31.8772|131.4486
KOJ|Kagoshima|31.8034|130.7194
OKA|Naha (Okinawa)|26.1958|127.6459
ISG|Ishigaki|24.3964|124.2451
MMY|Miyako|24.7828|125.2951
ASJ|Amami|28.4306|129.7125
PUS|Busan Gimhae (South Korea)|35.1795|128.9382`.split('\n').map(r=>{const[c,n,a,o]=r.split('|');return{c,n,ll:[+a,+o]}});

function nearestJpAirport(ll){
  let best=null, bd=Infinity;
  for(let i=0;i<JP_COMMERCIAL_AIRPORTS.length;i++){
    const a=JP_COMMERCIAL_AIRPORTS[i], d=km(ll,a.ll);
    if(d<bd){bd=d;best=a}
  }
  return{ap:best,d:bd};
}

// All 10 operational Shinkansen lines in Japan (+ Hakata-Minami spur) with official JR colors, badges & complete station lists
const JP_SHINKANSEN_LINES=[
  {id:'tokaido',name:'Tokaido Shinkansen',short:'TOKAIDO',op:'JR Central',color:'#005BAC',
    codes:['TYO','SHG','SYK','ODW','ATM','MSH','SFJ','SZK','KGW','HMM','TYH','MKW','NGO','GHM','MBR','KYO','SOS']},
  {id:'sanyo',name:'Sanyo Shinkansen',short:'SANYO',op:'JR West',color:'#003E8C',
    codes:['SOS','SKB','AKS','HMJ','AIO','OKY','SKR','FKY','SON','MHR','HHM','HIR','SIW','TKYM','SYG','ASA','SSM','KKR','HKT']},
  {id:'kyushu',name:'Kyushu Shinkansen',short:'KYUSHU',op:'JR Kyushu',color:'#E60012',
    codes:['HKT','STOS','KRM','CFNG','OMT','STMN','KMT','SYT','SMNM','IZMI','SND','KGC']},
  {id:'nishikyushu',name:'Nishi-Kyushu Shinkansen',short:'NISHI-KYUSHU',op:'JR Kyushu',color:'#C8102E',
    codes:['TKO','URSH','SOMR','ISH','NGS']},
  {id:'tohoku',name:'Tohoku Shinkansen',short:'TOHOKU',op:'JR East',color:'#008B45',
    codes:['TYO','UEN','OMY','OYM','UTM','NSB','SSR','KRYM','FKS','SRZ','SDJ','FRK','KRKM','ICN','MZES','KTK','SHM2','MRK','IWNM','NNH','HCN','SCT','SAM']},
  {id:'hokkaido',name:'Hokkaido Shinkansen',short:'HOKKAIDO',op:'JR Hokkaido',color:'#5CB531',
    codes:['SAM','OKIM','KIK','SHK']},
  {id:'joetsu',name:'Joetsu Shinkansen',short:'JOETSU',op:'JR East',color:'#E85298',
    codes:['OMY','KMG','HNJW','TKSK','JMK','EYZ','URAS','NGK','TBSJ','NGT'],extraCodes:['TYO','UEN','GALA']},
  {id:'hokuriku',name:'Hokuriku Shinkansen',short:'HOKURIKU',op:'JR East / JR West',color:'#2B54A3',
    codes:['TKSK','ANKH','KRZ','SKDR','UED','NGN','IYM','JEM','ITG','KURO','TYM','SHT','KNZ','KMT2','KGO','AWR','FKI','EZTK','TSR'],extraCodes:['TYO','UEN','OMY']},
  {id:'yamagata',name:'Yamagata Shinkansen',short:'YAMAGATA',op:'JR East',color:'#F37021',
    codes:['FKS','YNZ','TKHT','AKYU','KMYM','YMG','TND','SKHG','MRYM','OISD','SHJ2'],extraCodes:['TYO','UEN','OMY','UTM','KRYM']},
  {id:'akita',name:'Akita Shinkansen',short:'AKITA',op:'JR East',color:'#C9166B',
    codes:['MRK','SZKS','TZW','KAK','OMG','AKT'],extraCodes:['TYO','UEN','OMY','SDJ']},
  {id:'hakataminami',name:'Hakata-Minami Line (Shinkansen)',short:'HAKATA-MINAMI',op:'JR West',color:'#0077B6',
    codes:['HKT','HKMN']}
];
const _JP_ST_LOOKUP=Object.fromEntries(JP_STATIONS.map(s=>[s.c,s]));
JP_SHINKANSEN_LINES.forEach(ln=>{
  ln.pts=ln.codes.map(c=>_JP_ST_LOOKUP[c]?.ll).filter(Boolean);
});
const JP_SHINKANSEN_LINE_MAP=Object.fromEntries(JP_SHINKANSEN_LINES.map(ln=>[ln.id,ln]));
// Complete set of all 120 Shinkansen stations in Japan with their serving line objects
const JP_SHINKANSEN_STATIONS=(()=>{
  const byCode=new Map();
  for(const ln of JP_SHINKANSEN_LINES){
    for(const c of [...ln.codes,...(ln.extraCodes||[])]){
      const st=_JP_ST_LOOKUP[c];
      if(!st)continue;
      if(!byCode.has(c))byCode.set(c,{...st,lines:[]});
      const rec=byCode.get(c);
      if(!rec.lines.includes(ln))rec.lines.push(ln);
    }
  }
  return [...byCode.values()];
})();
const JP_SHINKANSEN_ST_BY_CODE=Object.fromEntries(JP_SHINKANSEN_STATIONS.map(s=>[s.c,s]));
function jpShinkansenStationAt(ll){
  if(!ll)return null;
  let best=null, bd=Infinity;
  for(let i=0;i<JP_SHINKANSEN_STATIONS.length;i++){
    const st=JP_SHINKANSEN_STATIONS[i], d=km(ll,st.ll);
    if(d<=0.55&&d<bd){bd=d;best=st}
  }
  return best;
}
function jpShinkansenLinesForStation(st){
  if(!st)return[];
  if(st.c&&JP_SHINKANSEN_ST_BY_CODE[st.c])return JP_SHINKANSEN_ST_BY_CODE[st.c].lines;
  const near=st.ll?jpShinkansenStationAt(st.ll):null;
  return near?near.lines:[];
}
// =========================================================================
// Japanese -> English Transit Name & Station Translator (0-latency, 9,000+ stations)
// =========================================================================
const HAS_JP_RE=/[\u3040-\u30ff\u4e00-\u9faf]/;
const JP_KANJI_TO_EN={
  // All 120 Shinkansen stations + major national rail/metro termini
  '東京':'Tokyo','品川':'Shinagawa','新横浜':'Shin-Yokohama','小田原':'Odawara','熱海':'Atami','三島':'Mishima',
  '新富士':'Shin-Fuji','静岡':'Shizuoka','掛川':'Kakegawa','浜松':'Hamamatsu','豊橋':'Toyohashi','三河安城':'Mikawa-Anjo',
  '名古屋':'Nagoya','岐阜羽島':'Gifu-Hashima','米原':'Maibara','京都':'Kyoto','新大阪':'Shin-Osaka',
  '新神戸':'Shin-Kobe','西明石':'Nishi-Akashi','姫路':'Himeji','相生':'Aioi','岡山':'Okayama','新倉敷':'Shin-Kurashiki',
  '福山':'Fukuyama','新尾道':'Shin-Onomichi','三原':'Mihara','東広島':'Higashi-Hiroshima','広島':'Hiroshima',
  '新岩国':'Shin-Iwakuni','徳山':'Tokuyama','新山口':'Shin-Yamaguchi','厚狭':'Asa','新下関':'Shin-Shimonoseki',
  '小倉':'Kokura','博多':'Hakata','博多南':'Hakata-Minami',
  '新鳥栖':'Shin-Tosu','久留米':'Kurume','筑後船小屋':'Chikugo-Funagoya','新大牟田':'Shin-Omuta','新玉名':'Shin-Tamana',
  '熊本':'Kumamoto','新八代':'Shin-Yatsushiro','新水俣':'Shin-Minamata','出水':'Izumi','川内':'Sendai (Kagoshima)','鹿児島中央':'Kagoshima-Chuo',
  '武雄温泉':'Takeo-Onsen','嬉野温泉':'Ureshino-Onsen','新大村':'Shin-Omura','諫早':'Isahaya','長崎':'Nagasaki',
  '上野':'Ueno','大宮':'Omiya','小山':'Oyama','宇都宮':'Utsunomiya','那須塩原':'Nasushiobara','新白河':'Shin-Shirakawa',
  '郡山':'Koriyama','福島':'Fukushima','白石蔵王':'Shiroishi-Zao','仙台':'Sendai','古川':'Furukawa','くりこま高原':'Kurikoma-Kogen',
  '一ノ関':'Ichinoseki','水沢江刺':'Mizusawa-Esashi','北上':'Kitakami','新花巻':'Shin-Hanamaki','盛岡':'Morioka',
  'いわて沼宮内':'Iwate-Numakunai','二戸':'Ninohe','八戸':'Hachinohe','七戸十和田':'Shichinohe-Towada','新青森':'Shin-Aomori',
  '奥津軽いまべつ':'Okutsugaru-Imabetsu','木古内':'Kikonai','新函館北斗':'Shin-Hakodate-Hokuto',
  '熊谷':'Kumagaya','本庄早稲田':'Honjo-Waseda','高崎':'Takasaki','上毛高原':'Jomo-Kogen','越後湯沢':'Echigo-Yuzawa',
  'ガーラ湯沢':'Gala-Yuzawa','浦佐':'Urasa','長岡':'Nagaoka','燕三条':'Tsubame-Sanjo','新潟':'Niigata',
  '安中榛名':'Annaka-Haruna','軽井沢':'Karuizawa','佐久平':'Sakudaira','上田':'Ueda','長野':'Nagano','飯山':'Iiyama',
  '上越妙高':'Joetsumyoko','糸魚川':'Itoigawa','黒部宇奈月温泉':'Kurobe-Unazukionsen','富山':'Toyama','新高岡':'Shin-Takaoka',
  '金沢':'Kanazawa','小松':'Komatsu','加賀温泉':'Kagaonsen','芦原温泉':'Awaraonsen','福井':'Fukui','越前たけふ':'Echizen-Takefu','敦賀':'Tsuruga',
  '米沢':'Yonezawa','高畠':'Takahata','赤湯':'Akayu','かみのやま温泉':'Kaminoyama-Onsen','山形':'Yamagata','天童':'Tendo',
  'さくらんぼ東根':'Sakuranbo-Higashine','村山':'Murayama','大石田':'Oishida','新庄':'Shinjo',
  '雫石':'Shizukuishi','田沢湖':'Tazawako','角館':'Kakunodate','大曲':'Omagari','秋田':'Akita',
  // Major Kansai, Kanto, Chubu, Kyushu, Hokkaido & regional stations/termini
  '大阪':'Osaka','梅田':'Umeda','大阪梅田':'Osaka-Umeda','東梅田':'Higashi-Umeda','西梅田':'Nishi-Umeda',
  '難波':'Namba','なんば':'Namba','大阪難波':'Osaka-Namba','天王寺':'Tennoji','京橋':'Kyobashi','鶴橋':'Tsuruhashi',
  '網干':'Aboshi','野洲':'Yasu','高槻':'Takatsuki','新三田':'Shin-Sanda','三田':'Sanda','宝塚':'Takarazuka','尼崎':'Amagasaki',
  '西宮':'Nishinomiya','芦屋':'Ashiya','三ノ宮':'Sannomiya','三宮':'Sannomiya','神戸':'Kobe','元町':'Motomachi',
  '明石':'Akashi','加古川':'Kakogawa','草津':'Kusatsu','大津':'Otsu','彦根':'Hikone','近江今津':'Omi-Imazu','近江塩津':'Omi-Shiotsu',
  '長浜':'Nagahama','敦賀':'Tsuruga','奈良':'Nara','王寺':'Oji','加茂':'Kamo','木津':'Kizu','宇治':'Uji','和歌山':'Wakayama',
  '日根野':'Hineno','鳳':'Otori','堺市':'Sakaishi','堺':'Sakai','関西空港':'Kansai Airport','箕面萱野':'Minoh-Kayano',
  '千里中央':'Senri-Chuo','江坂':'Esaka','なかもず':'Nakamozu','中百舌鳥':'Nakamozu','あびこ':'Abiko','新金岡':'Shinkanaoka',
  '心斎橋':'Shinsaibashi','本町':'Hommachi','淀屋橋':'Yodoyabashi','動物園前':'Dobutsuen-mae','大国町':'Daikokucho',
  '西中島南方':'Nishinakajima-Minamigata','東三国':'Higashi-Mikuni','中津':'Nakatsu','昭和町':'Showacho','長居':'Nagai',
  '大日':'Dainichi','八尾南':'Yaominami','コスモスクエア':'Cosmosquare','長田':'Nagata','住之江公園':'Suminoekoen',
  '天下茶屋':'Tengachaya','北千里':'Kita-Senri','河原町':'Kawaramachi','京都河原町':'Kyoto-Kawaramachi','嵐山':'Arashiyama',
  '福知山':'Fukuchiyama','東舞鶴':'Higashi-Maizuru','城崎温泉':'Kinosakionsen','天橋立':'Amanohashidate','白浜':'Shirahama','新宮':'Shingu','紀伊勝浦':'Kii-Katsuura',
  '新宿':'Shinjuku','渋谷':'Shibuya','池袋':'Ikebukuro','秋葉原':'Akihabara','新橋':'Shimbashi','浜松町':'Hamamatsucho',
  '浅草':'Asakusa','北千住':'Kita-Senju','大手町':'Otemachi','銀座':'Ginza','六本木':'Roppongi','日暮里':'Nippori',
  '田端':'Tabata','赤羽':'Akabane','浦和':'Urawa','川口':'Kawaguchi','立川':'Tachikawa','八王子':'Hachioji','高尾':'Takao',
  '町田':'Machida','吉祥寺':'Kichijoji','中野':'Nakano','荻窪':'Ogikubo','三鷹':'Mitaka','国分寺':'Kokubunji','青梅':'Ome',
  '横浜':'Yokohama','川崎':'Kawasaki','大船':'Ofuna','藤沢':'Fujisawa','鎌倉':'Kamakura','逗子':'Zushi','横須賀':'Yokosuka',
  '平塚':'Hiratsuka','国府津':'Kozu','茅ヶ崎':'Chigasaki','千葉':'Chiba','船橋':'Funabashi','津田沼':'Tsudanuma','柏':'Kashiwa',
  '松戸':'Matsudo','取手':'Toride','土浦':'Tsuchiura','水戸':'Mito','勝田':'Katsuta','いわき':'Iwaki','成田空港':'Narita Airport',
  '羽田空港':'Haneda Airport','羽田空港第1・第2ターミナル':'Haneda Airport Terminal 1/2','羽田空港第3ターミナル':'Haneda Airport Terminal 3',
  '前橋':'Maebashi','籠原':'Kagohara','古河':'Koga','日光':'Nikko','甲府':'Kofu','大月':'Otsuki','河口湖':'Kawaguchiko',
  '松本':'Matsumoto','岐阜':'Gifu','金山':'Kanayama','大垣':'Ogaki','岡崎':'Okazaki','中部国際空港':'Chubu Centrair Airport',
  '津':'Tsu','四日市':'Yokkaichi','伊勢市':'Iseshi','鳥羽':'Toba','賢島':'Kashikojima','高山':'Takayama',
  '札幌':'Sapporo','新千歳空港':'New Chitose Airport','小樽':'Otaru','旭川':'Asahikawa','函館':'Hakodate','釧路':'Kushiro',
  '帯広':'Obihiro','稚内':'Wakkanai','網走':'Abashiri','苫小牧':'Tomakomai','室蘭':'Muroran','手稲':'Teine','千歳':'Chitose',
  '青森':'Aomori','弘前':'Hirosaki','石巻':'Ishinomaki','会津若松':'Aizu-Wakamatsu','酒田':'Sakata','鶴岡':'Tsuruoka',
  '鳥取':'Tottori','米子':'Yonago','松江':'Matsue','出雲市':'Izumoshi','倉敷':'Kurashiki','下関':'Shimonoseki','岩国':'Iwakuni','宮島口':'Miyajimaguchi',
  '高松':'Takamatsu','徳島':'Tokushima','松山':'Matsuyama','高知':'Kochi','坂出':'Sakaide','丸亀':'Marugame','今治':'Imabari','宇和島':'Uwajima',
  '天神':'Tenjin','西鉄福岡':'Nishitetsu-Fukuoka','鳥栖':'Tosu','佐賀':'Saga','佐世保':'Sasebo','大分':'Oita','別府':'Beppu','由布院':'Yufuin',
  '宮崎':'Miyazaki','延岡':'Nobeoka','鹿児島':'Kagoshima','指宿':'Ibusuki','門司港':'Mojiko','折尾':'Orio','直方':'Nogata',
  '那覇空港':'Naha Airport','県庁前':'Kencho-mae','首里':'Shuri','てだこ浦西':'Tedako-Uranishi'
};
// Hepburn Hiragana/Katakana -> Romaji fallback for any remaining Kana-only station or train names
const _JP_KANA_DIGRAPHS={
  'きゃ':'kya','きゅ':'kyu','きょ':'kyo','しゃ':'sha','しゅ':'shu','しょ':'sho','ちゃ':'cha','ちゅ':'chu','ちょ':'cho',
  'にゃ':'nya','にゅ':'nyu','にょ':'nyo','ひゃ':'hya','ひゅ':'hyu','ひょ':'hyo','みゃ':'mya','みゅ':'myu','みょ':'myo',
  'りゃ':'rya','りゅ':'ryu','りょ':'ryo','ぎゃ':'gya','ぎゅ':'gyu','ぎょ':'gyo','じゃ':'ja','じゅ':'ju','じょ':'jo',
  'びゃ':'bya','びゅ':'byu','びょ':'byo','ぴゃ':'pya','ぴゅ':'pyu','ぴょ':'pyo','ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo',
  'てぃ':'ti','でぃ':'di','しぇ':'she','ちぇ':'che','じぇ':'je','うぃ':'wi','うぇ':'we','うぉ':'wo','ゔぁ':'va','ゔぃ':'vi','ゔぇ':'ve','ゔぉ':'vo'
};
const _JP_KANA_MONO={
  'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko',
  'さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to',
  'な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho',
  'ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo',
  'ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','ゐ':'i','ゑ':'e','を':'o','ん':'n',
  'が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo',
  'だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo',
  'ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'v','ぁ':'a','ぃ':'i','ぅ':'u','ぇ':'e','ぉ':'o','ゃ':'ya','ゅ':'yu','ょ':'yo'
};
function jpKanaToRomaji(str){
  if(!str)return'';
  // Convert katakana to hiragana first
  let h='';
  for(let i=0;i<str.length;i++){
    const code=str.charCodeAt(i);
    h+=(code>=0x30A1&&code<=0x30F6)?String.fromCharCode(code-0x60):str[i];
  }
  let out='';
  for(let i=0;i<h.length;i++){
    const ch=h[i];
    if(ch==='っ'){
      const nxt=_JP_KANA_DIGRAPHS[h.slice(i+1,i+3)]||_JP_KANA_MONO[h[i+1]]||'';
      if(nxt)out+=nxt[0]==='c'?'t':nxt[0];
      continue;
    }
    if(ch==='ー'){
      const prev=out.at(-1);
      if(prev&&'aeiou'.includes(prev))out+=prev==='o'?'u':prev;
      continue;
    }
    const dg=_JP_KANA_DIGRAPHS[h.slice(i,i+2)];
    if(dg){out+=dg;i++;continue}
    const mo=_JP_KANA_MONO[ch];
    if(mo!==undefined){out+=mo;continue}
    out+=ch;
  }
  return out.replace(/\b([a-z])/g,(_,c)=>c.toUpperCase());
}
const JP_SERVICE_REPL=[
  // Shinkansen services
  ['のぞみ','Nozomi '],['ひかり','Hikari '],['こだま','Kodama '],['みずほ','Mizuho '],['さくら','Sakura '],
  ['つばめ','Tsubame '],['リレーかもめ','Relay Kamome '],['かもめ','Kamome '],['はやぶさ','Hayabusa '],['はやて','Hayate '],
  ['やまびこ','Yamabiko '],['なすの','Nasuno '],['つばさ','Tsubasa '],['こまち','Komachi '],['ときわ','Tokiwa '],
  ['とき','Toki '],['たにがわ','Tanigawa '],['かがやき','Kagayaki '],['はくたか','Hakutaka '],['あさま','Asama '],['つるぎ','Tsurugi '],
  // Major Limited Expresses & Rapid Services
  ['サンダーバード','Thunderbird '],['はるか','Haruka '],['くろしお','Kuroshio '],['こうのとり','Kounotori '],
  ['スーパーはくと','Super Hakuto '],['スーパーいなば','Super Inaba '],['スーパーまつかぜ','Super Matsukaze '],['スーパーおき','Super Oki '],
  ['やくも','Yakumo '],['しおかぜ','Shiokaze '],['いしづち','Ishizuchi '],['南風','Nanpu '],['うずしお','Uzushio '],['あしずり','Ashizuri '],
  ['ソニック','Sonic '],['みどり','Midori '],['ハウステンボス','Huis Ten Bosch '],['にちりん','Nichirin '],['ゆふいんの森','Yufuin no Mori '],
  ['ひだ','Hida '],['しなの','Shinano '],['しらさぎ','Shirasagi '],['あずさ','Azusa '],['かいじ','Kaiji '],['富士回遊','Fuji Excursion '],
  ['ひたち','Hitachi '],['サフィール踊り子','Saphir Odoriko '],['踊り子','Odoriko '],['成田エクスプレス','Narita Express '],
  ['北斗','Hokuto '],['カムイ','Kamui '],['ライラック','Lilac '],['おおぞら','Ozora '],['とかち','Tokachi '],['宗谷','Soya '],['オホーツク','Okhotsk '],
  ['いなほ','Inaho '],['しらゆき','Shirayuki '],['つがる','Tsugaru '],['ラピート','Rapi:t '],['サザン','Southern '],
  ['ひのとり','Hinotori '],['しまかぜ','Shimakaze '],['アーバンライナー','Urban Liner '],['スペーシア','Spacia '],
  ['スカイライナー','Skyliner '],['ロマンスカー','Romancecar '],['ミュースカイ','μ-SKY '],['はまかぜ','Hamakaze '],
  ['きのさき','Kinosaki '],['まいづる','Maizuru '],['はしだて','Hashidate '],['らくラクびわこ','Rakuraku Biwako '],['らくラクはりま','Rakuraku Harima '],
  ['マリンライナー','Marine Liner '],['サンライズ出雲','Sunrise Izumo '],['サンライズ瀬戸','Sunrise Seto '],
  // Service classes & train types (longest first!)
  ['大和路快速','Yamatoji Rapid '],['関空快速','Kansai Airport Rapid '],['紀州路快速','Kishuji Rapid '],
  ['みやこ路快速','Miyakoji Rapid '],['丹波路快速','Tambaji Rapid '],['区間快速','Regional Rapid '],
  ['直通快速','Direct Rapid '],['通勤快速','Commuter Rapid '],['特別快速','Special Rapid '],['新快速','Special Rapid '],
  ['通勤特快','Commuter Special Rapid '],['中央特快','Chuo Special Rapid '],['青梅特快','Ome Special Rapid '],['特快','Special Rapid '],
  ['快速急行','Rapid Express '],['区間急行','Semi-Express '],['通勤急行','Commuter Express '],['準特急','Semi-Ltd Express '],
  ['快速特急','Limited Express '],['快特','Limited Express '],['特急','Limited Express '],['準急','Semi-Express '],
  ['急行','Express '],['快速','Rapid '],['各駅停車','Local '],['各停','Local '],['普通','Local '],['ライナー','Liner '],
  // Common line & mode words
  ['東海道新幹線','Tokaido Shinkansen '],['山陽新幹線','Sanyo Shinkansen '],['九州新幹線','Kyushu Shinkansen '],
  ['西九州新幹線','Nishi-Kyushu Shinkansen '],['東北新幹線','Tohoku Shinkansen '],['北海道新幹線','Hokkaido Shinkansen '],
  ['上越新幹線','Joetsu Shinkansen '],['北陸新幹線','Hokuriku Shinkansen '],['山形新幹線','Yamagata Shinkansen '],['秋田新幹線','Akita Shinkansen '],
  ['新幹線','Shinkansen '],['御堂筋線','Midosuji Line '],['谷町線','Tanimachi Line '],['四つ橋線','Yotsubashi Line '],
  ['千日前線','Sennichimae Line '],['堺筋線','Sakaisuji Line '],['長堀鶴見緑地線','Nagahori Tsurumi-ryokuchi Line '],
  ['今里筋線','Imazatosuji Line '],['大阪環状線','Osaka Loop Line '],['山手線','Yamanote Line '],['中央線','Chuo Line '],
  ['東海道線','Tokaido Line '],['山陽線','Sanyo Line '],['京浜東北線','Keihin-Tohoku Line '],['総武線','Sobu Line '],
  ['常磐線','Joban Line '],['横須賀線','Yokosuka Line '],['湘南新宿ライン','Shonan-Shinjuku Line '],['上野東京ライン','Ueno-Tokyo Line '],
  ['京都線','Kyoto Line '],['神戸線','Kobe Line '],['宝塚線','Takarazuka Line '],['阪和線','Hanwa Line '],['東西線','Tozai Line '],
  ['銀座線','Ginza Line '],['丸ノ内線','Marunouchi Line '],['日比谷線','Hibiya Line '],['千代田線','Chiyoda Line '],
  ['有楽町線','Yurakucho Line '],['半蔵門線','Hanzomon Line '],['南北線','Namboku Line '],['副都心線','Fukutoshin Line '],
  ['浅草線','Asakusa Line '],['三田線','Mita Line '],['新宿線','Shinjuku Line '],['大江戸線','Oedo Line '],
  ['空港線','Airport Line '],['地下鉄','Subway '],['モノレール','Monorail '],['フェリー','Ferry ']
];
const JP_AGENCY_REPL=[
  ['西日本旅客鉄道','JR West'],['JR西日本','JR West'],['東海旅客鉄道','JR Central'],['JR東海','JR Central'],
  ['東日本旅客鉄道','JR East'],['JR東日本','JR East'],['九州旅客鉄道','JR Kyushu'],['JR九州','JR Kyushu'],
  ['四国旅客鉄道','JR Shikoku'],['JR四国','JR Shikoku'],['北海道旅客鉄道','JR Hokkaido'],['JR北海道','JR Hokkaido'],
  ['大阪市高速電気軌道','Osaka Metro'],['大阪メトロ','Osaka Metro'],['北大阪急行電鉄','Kita-Osaka Kyuko'],
  ['東京地下鉄','Tokyo Metro'],['東京メトロ','Tokyo Metro'],['東京都交通局','Toei'],
  ['京都市交通局','Kyoto Municipal'],['名古屋市交通局','Nagoya Municipal'],['横浜市交通局','Yokohama Municipal'],
  ['札幌市交通局','Sapporo Municipal'],['福岡市交通局','Fukuoka Subway'],['仙台市交通局','Sendai Subway'],
  ['近畿日本鉄道','Kintetsu'],['阪急電鉄','Hankyu'],['阪神電気鉄道','Hanshin'],['南海電気鉄道','Nankai'],
  ['京阪電気鉄道','Keihan'],['名古屋鉄道','Meitetsu'],['小田急電鉄','Odakyu'],['京王電鉄','Keio'],
  ['東急電鉄','Tokyu'],['東武鉄道','Tobu'],['西武鉄道','Seibu'],['京成電鉄','Keisei'],
  ['京浜急行電鉄','Keikyu'],['相模鉄道','Sotetsu'],['西日本鉄道','Nishitetsu'],['首都圏新都市鉄道','Tsukuba Express']
];
Object.assign(JP_KANJI_TO_EN,{
  '黒磯':'Kuroiso','西那須野':'Nishi-Nasuno','矢板':'Yaita','氏家':'Ujiie','宝積寺':'Hoshakuji','雀宮':'Suzumenomiya',
  '石橋':'Ishibashi','自治医大':'Jichiidai','小金井':'Koganei','間々田':'Mamada','野木':'Nogi','栗橋':'Kurihashi',
  '久喜':'Kuki','蓮田':'Hasuda','白岡':'Shiraoka','新白岡':'Shin-Shiraoka','土呂':'Toro','東大宮':'Higashi-Omiya',
  '白河':'Shirakawa','矢吹':'Yabuki','須賀川':'Sukagawa','安積永盛':'Asaka-Nagamori','二本松':'Nihonmatsu','松川':'Matsukawa',
  '白石':'Shiroishi','大河原':'Ogawara','岩沼':'Iwanuma','名取':'Natori','長町':'Nagamachi','利府':'Rifu','松島':'Matsushima',
  '小牛田':'Kogota','塩釜':'Shiogama','本塩釜':'Hon-Shiogama','多賀城':'Tagajo','気仙沼':'Kesennuma','女川':'Onagawa',
  '黒沢尻':'Kurosawajiri','花巻':'Hanamaki','水沢':'Mizusawa','平泉':'Hiraizumi','宮古':'Miyako','釜石':'Kamaishi','大船渡':'Ofunato',
  '沼津':'Numazu','富士':'Fuji','清水':'Shimizu','焼津':'Yaizu','藤枝':'Fujieda','島田':'Shimada','菊川':'Kikugawa',
  '磐田':'Iwata','袋井':'Fukuroi','豊田':'Toyota','刈谷':'Kariya','安城':'Anjo','大府':'Obu','一宮':'Ichinomiya',
  '尾張一宮':'Owari-Ichinomiya','春日井':'Kasugai','多治見':'Tajimi','中津川':'Nakatsugawa','塩尻':'Shiojiri','上諏訪':'Kami-Suwa',
  '茅野':'Chino','小淵沢':'Kobuchizawa','韮崎':'Nirasaki','韮山':'Nirayama','伊豆急下田':'Izukyu-Shimoda','伊東':'Ito',
  '小田急相模原':'Odakyu-Sagamihara','本厚木':'Hon-Atsugi','海老名':'Ebina','相模大野':'Sagami-Ono','登戸':'Noborito',
  '調布':'Chofu','府中':'Fuchu','高幡不動':'Takahatafudo','橋本':'Hashimoto','所沢':'Tokorozawa','川越':'Kawagoe',
  '飯能':'Hanno','本川越':'Hon-Kawagoe','春日部':'Kasukabe','館林':'Tatebayashi','伊勢崎':'Isesaki','太田':'Ota',
  '桐生':'Kiryu','高麗川':'Komagawa','木更津':'Kisarazu','館山':'Tateyama','銚子':'Choshi','佐倉':'Sakura (Chiba)',
  '成東':'Naruto','大原':'Ohara','安房鴨川':'Awa-Kamogawa','蘇我':'Soga','海浜幕張':'Kaihimmakuhari','舞浜':'Maihama',
  '新木場':'Shin-Kiba','西船橋':'Nishi-Funabashi','我孫子':'Abiko (Chiba)','つくば':'Tsukuba','守谷':'Moriya','流山おおたかの森':'Nagareyama-otakanomori',
  '七尾':'Nanao','和倉温泉':'Wakura-Onsen','高岡':'Takaoka','直江津':'Naoetsu','柏崎':'Kashiwazaki','新津':'Niitsu','村上':'Murakami',
  '桑名':'Kuwana','松阪':'Matsusaka','熊野市':'Kumanoshi','尾鷲':'Owase','大和八木':'Yamato-Yagi','大和西大寺':'Yamato-Saidaiji',
  '生駒':'Ikoma','近鉄奈良':'Kintetsu-Nara','吉野':'Yoshino','橿原神宮前':'Kashiharajingu-mae','京都':'Kyoto','桂':'Katsura',
  '高槻市':'Takatsuki-shi','茨木市':'Ibaraki-shi','十三':'Juso','西宮北口':'Nishinomiya-Kitaguchi','神戸三宮':'Kobe-Sannomiya',
  '新開地':'Shinkaichi','山陽姫路':'Sanyo-Himeji','和歌山市':'Wakayamashi','泉佐野':'Izumisano','岸和田':'Kishiwada',
  '中書島':'Chushojima','枚方市':'Hirakatashi','出町柳':'Demachiyanagi','三条':'Sanjo','祇園四条':'Gion-Shijo',
  '西条':'Saijo','呉':'Kure','尾道':'Onomichi','総社':'Soja','津山':'Tsuyama','新見':'Niimi','児島':'Kojima',
  '観音寺':'Kanonji','琴平':'Kotohira','阿波池田':'Awa-Ikeda','新居浜':'Niihama','伊予西条':'Iyo-Saijo','窪川':'Kubokawa','中村':'Nakamura',
  '行橋':'Yukuhashi','中津':'Nakatsu','宇佐':'Usa','佐伯':'Saiki','日向市':'Hyugashi','都城':'Miyakonojo','国分':'Kokubu',
  '隼人':'Hayato','阿蘇':'Aso','八代':'Yatsushiro','大牟田':'Omuta','荒尾':'Arao','唐津':'Karatsu','伊万里':'Imari','早岐':'Haiki',
  '江別':'Ebetsu','岩見沢':'Iwamizawa','滝川':'Takikawa','深川':'Fukagawa','富良野':'Furano','名寄':'Nayoro','北見':'Kitami',
  '遠軽':'Engaru','根室':'Nemuro','東室蘭':'Higashi-Muroran','登別':'Noboribetsu','長万部':'Oshamambe','倶知安':'Kutchan'
});
Object.assign(JP_KANJI_TO_EN,{
  '溜池山王':'Tameike-sanno','赤坂見附':'Akasaka-mitsuke','永田町':'Nagatacho','国会議事堂前':'Kokkai-gijidomae',
  '表参道':'Omotesando','青山一丁目':'Aoyama-itchome','霞ケ関':'Kasumigaseki','霞ヶ関':'Kasumigaseki','虎ノ門':'Toranomon',
  '虎ノ門ヒルズ':'Toranomon Hills','日比谷':'Hibiya','有楽町':'Yurakucho','飯田橋':'Iidabashi','四ツ谷':'Yotsuya',
  '市ケ谷':'Ichigaya','市ヶ谷':'Ichigaya','九段下':'Kudanshita','神保町':'Jimbocho','日本橋':'Nihombashi',
  '茅場町':'Kayabacho','門前仲町':'Monzen-nakacho','豊洲':'Toyosu','月島':'Tsukishima','押上':'Oshiage',
  '錦糸町':'Kinshicho','亀戸':'Kameido','目黒':'Meguro','五反田':'Gotanda','大崎':'Osaki','恵比寿':'Ebisu',
  '原宿':'Harajuku','代々木':'Yoyogi','高田馬場':'Takadanobaba','巣鴨':'Sugamo','駒込':'Komagome',
  '御茶ノ水':'Ochanomizu','神田':'Kanda','水道橋':'Suidobashi','新宿三丁目':'Shinjuku-sanchome','麻布十番':'Azabu-juban',
  '白金台':'Shirokanedai','白金高輪':'Shirokane-takanawa','中目黒':'Naka-meguro','代々木上原':'Yoyogi-uehara',
  '赤羽岩淵':'Akabane-iwabuchi','日吉':'Hiyoshi','和光市':'Wakoshi','綾瀬':'Ayase','西馬込':'Nishi-magome',
  '泉岳寺':'Sengakuji','光が丘':'Hikarigaoka','都庁前':'Tochomae','清澄白河':'Kiyosumi-shirakawa','大門':'Daimon',
  '高輪ゲートウェイ':'Takanawa Gateway','田町':'Tamachi','浅草橋':'Asakusabashi','人形町':'Ningyocho',
  '東銀座':'Higashi-ginza','築地':'Tsukiji','六本木一丁目':'Roppongi-itchome','赤坂':'Akasaka','乃木坂':'Nogizaka',
  '明治神宮前':'Meiji-jingumae','北参道':'Kita-sando','池袋':'Ikebukuro','後楽園':'Korakuen','本郷三丁目':'Hongo-sanchome',
  '淡路町':'Awajicho','小川町':'Ogawamachi','三越前':'Mitsukoshimae','水天宮前':'Suitengumae','住吉':'Sumiyoshi',
  '森下':'Morishita','両国':'Ryogoku','蔵前':'Kuramae','馬喰横山':'Bakuro-yokoyama','東日本橋':'Higashi-nihombashi',
  '新御茶ノ水':'Shin-ochanomizu','湯島':'Yushima','根津':'Nezu','千駄木':'Sendagi','西日暮里':'Nishi-nippori',
  '町屋':'Machiya','南千住':'Minami-senju','三ノ輪':'Minowa','入谷':'Iriya','稲荷町':'Inaricho','田原町':'Tawaramachi',
  '末広町':'Suehirocho','京橋':'Kyobashi','宝町':'Takaracho','新富町':'Shintomicho','勝どき':'Kachidoki',
  '築地市場':'Tsukijishijo','汐留':'Shiodome','芝公園':'Shibakoen','三田':'Mita','御成門':'Onarimon','内幸町':'Uchisaiwaicho',
  '竹橋':'Takebashi','半蔵門':'Hanzomon','麹町':'Kojimachi','桜田門':'Sakuradamon','二重橋前':'Nijubashimae',
  '小竹向原':'Kotake-mukaihara','要町':'Kanamecho','千川':'Senkawa','氷川台':'Hikawadai','平和台':'Heiwadai',
  '地下鉄赤塚':'Chikatetsu-akatsuka','地下鉄成増':'Chikatetsu-narimasu','東池袋':'Higashi-ikebukuro','護国寺':'Gokokuji',
  '江戸川橋':'Edogawabashi','茗荷谷':'Myogadani','新大塚':'Shin-otsuka','荻窪':'Ogikubo','南阿佐ケ谷':'Minami-asagaya',
  '新高円寺':'Shin-koenji','東高円寺':'Higashi-koenji','新中野':'Shin-nakano','中野坂上':'Nakano-sakaue',
  '西新宿':'Nishi-shinjuku','新宿御苑前':'Shinjuku-gyoemmae','四谷三丁目':'Yotsuya-sanchome','方南町':'Honancho'
});
function jpStripBilingualPairs(s){
  // Turns "(Local) 代々木上原 Yoyogi-uehara" -> "(Local) Yoyogi-uehara" and "日吉 Hiyoshi" -> "Hiyoshi"
  return String(s||'')
    .replace(/[\u3040-\u30ff\u4e00-\u9faf\u30fc・ー々ヶ]+[\s(（]+([A-Za-z][A-Za-z0-9\-'.,\/&]*(?:\s+[A-Za-z][A-Za-z0-9\-'.,\/&]*)*)[)）]?/g,'$1')
    .replace(/([A-Za-z][A-Za-z0-9\-'.,\/&]*(?:\s+[A-Za-z][A-Za-z0-9\-'.,\/&]*)*)[\s(（]+[\u3040-\u30ff\u4e00-\u9faf\u30fc・ー々ヶ]+[)）]?/g,'$1')
    .replace(/\s+/g,' ').trim();
}
function jpTranslateStation(name,ll){
  if(!name)return'';
  const raw=String(name).trim();
  if(!HAS_JP_RE.test(raw))return raw;
  // If Transitous already provides bilingual "漢字 English" (even after "(Local) "), strip the redundant Japanese!
  const stripped=jpStripBilingualPairs(raw);
  if(stripped&&!HAS_JP_RE.test(stripped))return stripped;
  const clean=raw.replace(/(?:鉄道|地下鉄|JR)?駅$/,'').replace(/^JR(?=[一-龥ぁ-んァ-ン])/,'').trim();
  if(JP_KANJI_TO_EN[raw])return JP_KANJI_TO_EN[raw];
  if(JP_KANJI_TO_EN[clean])return JP_KANJI_TO_EN[clean];
  // Coordinate lookup against all 9,300+ English/Romaji stations & ports
  if(ll&&Number.isFinite(ll[0])&&Number.isFinite(ll[1])){
    if(typeof jpStation==='function'){
      const st=jpStation(ll);
      if(st&&!HAS_JP_RE.test(st.n)&&km(ll,st.ll)<=0.55)return st.n;
    }
    if(typeof jpPort==='function'){
      const pt=jpPort(ll);
      if(pt&&!HAS_JP_RE.test(pt.n)&&km(ll,pt.ll)<=0.65)return pt.n;
    }
  }
  // Handle parenthetical or middot station names e.g. 福岡（天神）
  const baseOnly=clean.replace(/[（(][^）)]*[）)]/g,'').trim();
  if(baseOnly&&JP_KANJI_TO_EN[baseOnly])return JP_KANJI_TO_EN[baseOnly];
  // Pure Hiragana/Katakana fallback (e.g. なかもず -> Nakamozu)
  if(!/[\u4e00-\u9faf]/.test(clean))return jpKanaToRomaji(clean);
  return raw;
}
function jpTranslateService(name){
  if(!name)return'';
  let s=String(name).trim();
  if(!HAS_JP_RE.test(s))return s.replace(/\b(\w+)(\s+\1\b)+/gi,'$1').replace(/\(\s+/g,'(').replace(/\s+\)/g,')').trim();
  // First strip any embedded bilingual "漢字 English" station pairs (e.g. "(Local) 代々木上原 Yoyogi-uehara")
  s=jpStripBilingualPairs(s);
  if(HAS_JP_RE.test(s)){
    for(const[jp,en]of JP_SERVICE_REPL)if(s.includes(jp))s=s.split(jp).join(' '+en);
    // Strip trailing 号 after train numbers (e.g. Nozomi 59号 -> Nozomi 59)
    s=s.replace(/(\d+)\s*号/g,'$1').replace(/号$/,'');
    if(HAS_JP_RE.test(s)){
      s=s.replace(/線\b|線$/g,' Line');
      if(JP_KANJI_TO_EN[s.trim()])s=JP_KANJI_TO_EN[s.trim()];
      else if(!/[\u4e00-\u9faf]/.test(s))s=jpKanaToRomaji(s);
    }
  }
  return s
    .replace(/([A-Za-z])(\d)/g,'$1 $2')
    .replace(/\s+/g,' ')
    .replace(/\(\s+/g,'(').replace(/\s+\)/g,')')
    .replace(/\b(Local|Rapid|Express|Special Rapid|Limited Express|Semi-Express|Shinkansen)(\s+\1)+\b/gi,'$1')
    .trim();
}
function jpTranslateAgency(name){
  if(!name)return'';
  let s=String(name).trim();
  if(!HAS_JP_RE.test(s))return s;
  for(const[jp,en]of JP_AGENCY_REPL)if(s.includes(jp))return en;
  return s;
}
// Translates a Transitous/ODPT stopTime object to English in-place (preserving rawName for live refresh matching)
function jpEnglishizeTrip(t){
  if(!t||typeof t!=='object')return t;
  if(t.displayName)t.displayName=jpTranslateService(t.displayName);
  if(t.routeShortName)t.routeShortName=jpTranslateService(t.routeShortName);
  if(t.tripShortName)t.tripShortName=jpTranslateService(t.tripShortName);
  if(t.agencyName)t.agencyName=jpTranslateAgency(t.agencyName);
  if(t.place){
    t.place.rawName=t.place.rawName||t.place.name;
    t.place.name=jpTranslateStation(t.place.name,t.place.lat!=null?[t.place.lat,t.place.lon]:null);
  }
  if(Array.isArray(t.nextStops)){
    for(const st of t.nextStops){
      st.rawName=st.rawName||st.name;
      st.name=jpTranslateStation(st.name,st.lat!=null?[st.lat,st.lon]:null);
    }
  }
  if(t.headsign){
    const lastStop=t.nextStops?.at(-1);
    const sameAsLast=lastStop&&(t.headsign===lastStop.rawName||t.headsign===lastStop.name);
    const hLL=sameAsLast&&lastStop.lat!=null?[lastStop.lat,lastStop.lon]:null;
    const tr=jpTranslateStation(t.headsign,hLL);
    t.headsign=HAS_JP_RE.test(tr)?jpTranslateService(tr):tr;
  }
  return t;
}

// Universal Shinkansen detector & exact line classifier for departure boards, popups, active rides & bookings.
// 1. Unambiguous service names (Yamabiko/Nasuno=Tohoku, Tsubasa=Yamagata, Komachi=Akita, Toki/Tanigawa=Joetsu,
//    Kagayaki/Hakutaka/Asama/Tsurugi=Hokuriku, Tsubame=Kyushu, Kamome=Nishi-Kyushu, Hakata-Minami) resolve immediately.
// 2. Cross-boundary families (Nozomi/Hikari/Kodama, Mizuho/Sakura, Hayabusa/Hayate) inspect ONLY strictly-exclusive
//    interior stations (NEVER shared hubs like TYO/UEN/OMY/SOS/HKT/SAM/TKSK) so badges are 100% accurate!
const JP_SHK_DIRECT_PATTERNS=[
  [/\byamabiko\b|\bnasuno\b|やまびこ|なすの/i,'tohoku'],
  [/\btsubasa\b|つばさ|yamagata|山形新幹線/i,'yamagata'],
  [/\bkomachi\b|こまち|akita|秋田新幹線/i,'akita'],
  [/\btoki\b(?!wa)|\btanigawa\b|とき(?!わ)|たにがわ|joetsu|上越新幹線|gala|ガーラ/i,'joetsu'],
  [/\bkagayaki\b|\bhakutaka\b|\basama\b|\btsurugi\b|かがやき|はくたか|あさま|つるぎ|hokuriku|北陸新幹線/i,'hokuriku'],
  [/\btsubame\b|つばめ|kyushu\s+shinkansen|九州新幹線/i,'kyushu'],
  [/\bkamome\b|かもめ|nishi[-\s]?kyushu|西九州新幹線/i,'nishikyushu'],
  [/hakata[-\s]?minami|博多南/i,'hakataminami']
];
const JP_SHK_ANY_RE=/shinkansen|新幹線|nozomi|のぞみ|hikari|ひかり|kodama|こだま|mizuho|みずほ|sakura|さくら|tsubame|つばめ|kamome|かもめ|hayabusa|はやぶさ|hayate|はやて|yamabiko|やまびこ|nasuno|なすの|tsubasa|つばさ|komachi|こまち|\btoki\b(?!wa)|とき(?!わ)|tanigawa|たにがわ|kagayaki|かがやき|hakutaka|はくたか|asama|あさま|tsurugi|つるぎ|hakata[-\s]?minami|博多南/i;

// Strictly exclusive interior station sets — shared junction terminals (TYO, UEN, OMY, SOS, HKT, SAM, TKSK) are EXCLUDED!
const _SHK_EXCL={
  tokaido:new Set(['SHG','SYK','ODW','ATM','MSH','SFJ','SZK','KGW','HMM','TYH','MKW','NGO','GHM','MBR','KYO']),
  sanyo:new Set(['SKB','AKS','HMJ','AIO','OKY','SKR','FKY','SON','MHR','HHM','HIR','SIW','TKYM','SYG','ASA','SSM','KKR']),
  kyushu:new Set(['STOS','KRM','CFNG','OMT','STMN','KMT','SYT','SMNM','IZMI','SND','KGC']),
  nishikyushu:new Set(['TKO','URSH','SOMR','ISH','NGS']),
  tohoku:new Set(['OYM','UTM','NSB','SSR','KRYM','FKS','SRZ','SDJ','FRK','KRKM','ICN','MZES','KTK','SHM2','MRK','IWNM','NNH','HCN','SCT']),
  hokkaido:new Set(['OKIM','KIK','SHK']),
  joetsu:new Set(['KMG','HNJW','JMK','EYZ','GALA','URAS','NGK','TBSJ','NGT']),
  hokuriku:new Set(['ANKH','KRZ','SKDR','UED','NGN','IYM','JEM','ITG','KURO','TYM','SHT','KNZ','KMT2','KGO','AWR','FKI','EZTK','TSR']),
  yamagata:new Set(['YNZ','TKHT','AKYU','KMYM','YMG','TND','SKHG','MRYM','OISD','SHJ2']),
  akita:new Set(['SZKS','TZW','KAK','OMG','AKT']),
  hakataminami:new Set(['HKMN'])
};
function _shkLineObj(id){
  const ln=JP_SHINKANSEN_LINE_MAP[id];
  return ln?{line:ln.name,short:ln.short,color:ln.color,bg:ln.color,op:ln.op}:null;
}
function _shkDualObj(idA,idB){
  const a=JP_SHINKANSEN_LINE_MAP[idA], b=JP_SHINKANSEN_LINE_MAP[idB];
  if(!a||!b)return _shkLineObj(idA)||_shkLineObj(idB);
  return{
    line:`${a.name.replace(' Shinkansen','')}–${b.name}`,
    short:`${a.short}·${b.short}`,
    color:b.color,
    bg:`linear-gradient(90deg,${a.color} 0%,${a.color} 48%,${b.color} 52%,${b.color} 100%)`,
    op:a.op===b.op?a.op:`${a.op} / ${b.op}`
  };
}
function _classifyShkByStops(pts,familyHint){
  if(!pts||pts.length<2)return null;
  const hitExcl={};
  const codes=new Set();
  for(const pt of pts){
    const st=jpShinkansenStationAt(pt);
    if(!st)continue;
    codes.add(st.c);
    for(const[lid,set]of Object.entries(_SHK_EXCL)){
      if(set.has(st.c))hitExcl[lid]=(hitExcl[lid]||0)+1;
    }
  }
  // Family-constrained disambiguation first (prevents any false cross-family match!)
  if(familyHint==='tok_san'){
    if(hitExcl.tokaido&&hitExcl.sanyo)return _shkDualObj('tokaido','sanyo');
    if(hitExcl.sanyo||(codes.has('SOS')&&codes.has('HKT')))return _shkLineObj('sanyo');
    if(hitExcl.tokaido||(codes.has('TYO')&&codes.has('SOS')))return _shkLineObj('tokaido');
    return _shkLineObj(pts[0][1]<135.55&&pts.at(-1)[1]<135.55?'sanyo':'tokaido');
  }
  if(familyHint==='san_kyu'){
    if(hitExcl.sanyo&&hitExcl.kyushu)return _shkDualObj('sanyo','kyushu');
    if(hitExcl.kyushu)return _shkLineObj('kyushu');
    if(hitExcl.sanyo)return _shkLineObj('sanyo');
    return _shkLineObj(pts[0][0]<33.62&&pts.at(-1)[0]<33.62?'kyushu':'sanyo');
  }
  if(familyHint==='toh_hok'){
    if(hitExcl.tohoku&&hitExcl.hokkaido)return _shkDualObj('tohoku','hokkaido');
    if(hitExcl.hokkaido&&!codes.has('TYO')&&!codes.has('SDJ')&&!codes.has('MRK'))return _shkLineObj('hokkaido');
    if(hitExcl.hokkaido)return _shkDualObj('tohoku','hokkaido');
    return _shkLineObj('tohoku');
  }
  // General stop classification (when no service name hint exists)
  if(hitExcl.tokaido&&hitExcl.sanyo)return _shkDualObj('tokaido','sanyo');
  if(hitExcl.sanyo&&hitExcl.kyushu)return _shkDualObj('sanyo','kyushu');
  if(hitExcl.tohoku&&hitExcl.hokkaido)return _shkDualObj('tohoku','hokkaido');
  if(hitExcl.yamagata)return _shkLineObj('yamagata');
  if(hitExcl.akita)return _shkLineObj('akita');
  if(hitExcl.hokuriku)return _shkLineObj('hokuriku');
  if(hitExcl.joetsu)return _shkLineObj('joetsu');
  if(hitExcl.hakataminami)return _shkLineObj('hakataminami');
  if(hitExcl.nishikyushu)return _shkLineObj('nishikyushu');
  if(hitExcl.kyushu)return _shkLineObj('kyushu');
  if(hitExcl.sanyo)return _shkLineObj('sanyo');
  if(hitExcl.tokaido)return _shkLineObj('tokaido');
  if(hitExcl.hokkaido)return _shkLineObj('hokkaido');
  if(hitExcl.tohoku||codes.has('UEN')||codes.has('OMY'))return _shkLineObj('tohoku');
  // Fallback: midpoint of origin -> destination
  const a=pts[0], b=pts.at(-1), mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const nearLn=JP_SHINKANSEN_LINES.find(ln=>ln.name===jpNearestShinkansen(mid).name);
  return nearLn?_shkLineObj(nearLn.id):null;
}
function shinkansenMeta(tOrStr,tripId){
  if(typeof tOrStr==='string'){
    const raw=tOrStr, tid=String(tripId||'');
    if(/relay\s*kamome|リレーかもめ/i.test(raw))return null;
    if(tid.startsWith('pub:JP:')){
      const cid=tid.split(':')[2]||'';
      const cor=typeof JP_RAIL_CORRIDORS!=='undefined'&&JP_RAIL_CORRIDORS.find(x=>x.id===cid);
      if(cor?.shkLine)return _shkLineObj(cor.shkLine);
    }
    if(!JP_SHK_ANY_RE.test(raw))return null;
    for(const[re,lid]of JP_SHK_DIRECT_PATTERNS)if(re.test(raw))return _shkLineObj(lid);
    if(/sanyo|山陽|mizuho|みずほ|sakura|さくら/i.test(raw))return _shkLineObj('sanyo');
    if(/tokaido|東海道|nozomi|のぞみ|hikari|ひかり|kodama|こだま/i.test(raw))return _shkLineObj('tokaido');
    if(/hokkaido|北海道/i.test(raw))return _shkLineObj('hokkaido');
    if(/tohoku|東北|hayabusa|はやぶさ|hayate|はやて/i.test(raw))return _shkLineObj('tohoku');
    return{line:'Shinkansen',short:'SHINKANSEN',color:'#005BAC',bg:'#005BAC',op:'JR'};
  }
  if(!tOrStr||typeof tOrStr!=='object')return null;
  const svcStr=[tOrStr.displayName,tOrStr.routeShortName,tOrStr.tripShortName].filter(Boolean).join(' ');
  const combined=[svcStr,tOrStr.headsign,tOrStr.agencyName].filter(Boolean).join(' ');
  if(/relay\s*kamome|リレーかもめ/i.test(combined))return null;
  const isShk=!!tOrStr.shkLine||tOrStr.mode==='HIGHSPEED_RAIL'||tOrStr.routeType===101||JP_SHK_ANY_RE.test(svcStr);
  if(!isShk)return null;
  // 1. Unambiguous single-line Shinkansen service names ALWAYS win!
  for(const[re,lid]of JP_SHK_DIRECT_PATTERNS)if(re.test(svcStr)||re.test(combined))return _shkLineObj(lid);
  // 2. Detect cross-boundary family hint from service name
  let fam='';
  if(/nozomi|のぞみ|hikari|ひかり|kodama|こだま/i.test(svcStr))fam='tok_san';
  else if(/mizuho|みずほ|sakura|さくら/i.test(svcStr))fam='san_kyu';
  else if(/hayabusa|はやぶさ|hayate|はやて/i.test(svcStr))fam='toh_hok';
  // 3. Classify using remaining stops (excluding shared boundary hubs)
  const pts=[];
  if(tOrStr.place?.lat!=null)pts.push([tOrStr.place.lat,tOrStr.place.lon]);
  if(Array.isArray(tOrStr.nextStops))for(const st of tOrStr.nextStops)if(st?.lat!=null)pts.push([st.lat,st.lon]);
  if(!pts.length&&Array.isArray(tOrStr.anchors))for(const a of tOrStr.anchors)if(a?.ll)pts.push(a.ll);
  const byStops=_classifyShkByStops(pts,fam);
  if(byStops)return byStops;
  // 4. Fallback to corridor tag or string pattern
  if(tOrStr.shkLine)return _shkLineObj(tOrStr.shkLine);
  return shinkansenMeta(combined,tOrStr.tripId||tOrStr.id||'');
}
function shinkansenBadgeHtml(meta,compact){
  if(!meta)return'';
  const lbl=compact?`🚅 ${meta.short}`:`🚅 SHINKANSEN · ${meta.short}`;
  const bg=meta.bg||meta.color||'#005BAC';
  return`<span class="shk-badge" style="background:${bg}">${esc(lbl)}</span>`;
}
const JP_ALL_SHINKANSEN_POLYS=JP_SHINKANSEN_LINES.map(x=>x.pts);
function jpNearestShinkansen(ll){
  let best=null, bd=Infinity;
  for(let i=0;i<JP_SHINKANSEN_LINES.length;i++){
    const ln=JP_SHINKANSEN_LINES[i], d=distToLines(ll,[ln.pts]);
    if(d<bd){bd=d;best=ln}
  }
  return{name:best?best.name:'Shinkansen',d:bd};
}

// Japan island landmass polygons [lon, lat] (covers all 4 main islands + major ferry/rail islands)
const JP_ISLANDS=[
  ['Hokkaido',[[139.65,41.35],[141.10,41.35],[141.60,42.20],[143.45,41.90],[145.95,43.25],[145.50,44.45],[143.50,44.50],[141.70,45.60],[141.25,44.20],[140.15,43.45],[139.65,42.10],[139.65,41.35]]],
  ['Honshu',[[130.78,33.90],[131.60,33.82],[132.50,34.12],[133.95,34.33],[135.05,34.48],[135.00,33.40],[136.15,33.50],[136.95,34.20],[137.35,34.55],[139.00,34.50],[140.10,34.84],[141.02,35.68],[140.95,36.85],[141.35,38.15],[142.22,39.55],[141.78,40.78],[141.60,41.60],[140.15,41.38],[139.75,39.80],[139.35,38.30],[138.20,37.12],[137.45,37.60],[136.45,36.98],[135.85,35.78],[134.80,35.74],[133.00,35.66],[131.55,34.68],[130.80,34.25],[130.78,33.90]]],
  ['Shikoku',[[131.95,33.35],[132.90,32.65],[134.35,33.20],[134.90,34.28],[134.10,34.48],[133.15,34.18],[132.45,33.98],[131.95,33.35]]],
  ['Kyushu',[[129.35,32.50],[130.15,31.10],[130.72,30.90],[131.55,31.35],[132.05,32.85],[132.00,33.70],[131.02,34.04],[129.95,33.65],[129.35,33.15],[129.35,32.50]]],
  ['Okinawa',[[127.50,26.00],[128.02,26.00],[128.42,26.92],[127.78,26.95],[127.50,26.00]]],
  ['Sado',[[138.12,37.72],[138.62,37.82],[138.60,38.40],[138.18,38.28],[138.12,37.72]]],
  ['Awaji',[[134.60,34.15],[135.07,34.22],[135.07,34.65],[134.70,34.58],[134.60,34.15]]],
  ['Shodoshima',[[134.12,34.42],[134.40,34.42],[134.40,34.56],[134.12,34.56],[134.12,34.42]]],
  ['Miyajima',[[132.26,34.22],[132.36,34.22],[132.36,34.33],[132.26,34.33],[132.26,34.22]]],
  ['Rishiri',[[141.10,45.08],[141.36,45.08],[141.36,45.28],[141.10,45.28],[141.10,45.08]]],
  ['Rebun',[[140.94,45.24],[141.14,45.24],[141.14,45.50],[140.94,45.50],[140.94,45.24]]],
  ['Izu Oshima',[[139.30,34.64],[139.48,34.64],[139.48,34.83],[139.30,34.83],[139.30,34.64]]],
  ['Niijima',[[139.18,34.30],[139.34,34.30],[139.34,34.46],[139.18,34.46],[139.18,34.30]]],
  ['Kozushima',[[139.06,34.14],[139.22,34.14],[139.22,34.28],[139.06,34.28],[139.06,34.14]]],
  ['Hachijojima',[[139.70,33.02],[139.90,33.02],[139.90,33.18],[139.70,33.18],[139.70,33.02]]],
  ['Yakushima',[[130.35,30.20],[130.70,30.20],[130.70,30.50],[130.35,30.50],[130.35,30.20]]],
  ['Tanegashima',[[130.82,30.30],[131.14,30.30],[131.14,30.86],[130.82,30.86],[130.82,30.30]]],
  ['Tsushima',[[129.12,34.05],[129.52,34.05],[129.52,34.75],[129.12,34.75],[129.12,34.05]]],
  ['Goto Islands',[[128.55,32.55],[129.25,32.55],[129.25,33.35],[128.55,33.35],[128.55,32.55]]],
  ['Amami / Ryukyu',[[122.8,23.9],[130.6,23.9],[130.6,28.9],[128.8,28.9],[122.8,25.0],[122.8,23.9]]]
];
// Full Japanese archipelago territory envelope (includes all coastal stations, peninsulas & outer islands,
// while cleanly excluding South Korea / Busan, China, Taiwan, and Russia)
const JP_TERRITORY_POLYS=[
  [[128.4,30.0],[131.8,30.0],[135.8,32.8],[140.4,32.8],[142.8,38.0],[146.2,43.0],[145.6,45.65],[140.8,45.65],[139.2,41.8],[136.5,37.8],[131.8,35.6],[129.55,34.80],[129.05,34.05],[128.4,32.4],[128.4,30.0]],
  [[122.7,23.9],[131.4,23.9],[131.4,30.9],[128.0,29.0],[122.7,25.2],[122.7,23.9]]
];
const JP_COAST_LINES=JP_ISLANDS.slice(0,7).map(([,ring])=>ring.map(([lon,lat])=>[lat,lon]));
function jpLandmass(ll){
  if(!ll)return'Outside Japan';
  for(const[name,ring]of JP_ISLANDS)if(_chPip(ll,ring))return name;
  if(JP_TERRITORY_POLYS.some(ring=>_chPip(ll,ring))){
    if(ll[0]>=41.35)return'Hokkaido';
    if(ll[0]<31.0)return'Amami / Ryukyu';
    if(ll[1]<131.0&&ll[0]<33.9)return'Kyushu';
    if(ll[1]>=132.0&&ll[1]<=134.8&&ll[0]>=32.7&&ll[0]<=34.4)return'Shikoku';
    return'Honshu';
  }
  return'Outside Japan';
}
const inJP=ll=>!!ll&&JP_TERRITORY_POLYS.some(ring=>_chPip(ll,ring));

// All 47 Japanese Prefectures (name, approximate capital/center [lat,lon], island, rough population)
// Used for instant zero-network 1st Admin Division & Prefecture's Last Letter shading & Census Taker fallback!
const JP_PREFECTURES=`Hokkaido|43.22|142.86|Hokkaido|5140000
Aomori|40.82|140.74|Honshu|1200000
Iwate|39.60|141.35|Honshu|1180000
Miyagi|38.38|140.92|Honshu|2280000
Akita|39.72|140.35|Honshu|930000
Yamagata|38.45|140.10|Honshu|1040000
Fukushima|37.38|140.22|Honshu|1790000
Ibaraki|36.30|140.32|Honshu|2840000
Tochigi|36.68|139.82|Honshu|1910000
Gunma|36.50|138.98|Honshu|1910000
Saitama|36.00|139.35|Honshu|7340000
Chiba|35.52|140.20|Honshu|6270000
Tokyo|35.68|139.55|Honshu|14090000
Kanagawa|35.42|139.34|Honshu|9230000
Niigata|37.52|138.92|Honshu|2150000
Toyama|36.64|137.21|Honshu|1020000
Ishikawa|36.60|136.63|Honshu|1120000
Fukui|35.85|136.22|Honshu|750000
Yamanashi|35.61|138.61|Honshu|800000
Nagano|36.15|138.05|Honshu|2020000
Gifu|35.78|137.05|Honshu|1950000
Shizuoka|35.02|138.32|Honshu|3580000
Aichi|35.05|137.20|Honshu|7490000
Mie|34.52|136.42|Honshu|1740000
Shiga|35.22|136.12|Honshu|1410000
Kyoto|35.22|135.45|Honshu|2550000
Osaka|34.62|135.52|Honshu|8780000
Hyogo|35.02|134.82|Honshu|5400000
Nara|34.32|135.86|Honshu|1310000
Wakayama|33.92|135.50|Honshu|900000
Tottori|35.36|133.86|Honshu|540000
Shimane|35.08|132.55|Honshu|650000
Okayama|34.88|133.82|Honshu|1860000
Hiroshima|34.60|132.78|Honshu|2760000
Yamaguchi|34.20|131.56|Honshu|1310000
Tokushima|33.92|134.24|Shikoku|700000
Kagawa|34.22|133.96|Shikoku|930000
Ehime|33.62|132.85|Shikoku|1310000
Kochi|33.42|133.36|Shikoku|680000
Fukuoka|33.52|130.66|Kyushu|5110000
Saga|33.28|130.12|Kyushu|800000
Nagasaki|32.92|129.88|Kyushu|1280000
Kumamoto|32.62|130.74|Kyushu|1720000
Oita|33.20|131.42|Kyushu|1110000
Miyazaki|32.20|131.30|Kyushu|1050000
Kagoshima|31.42|130.55|Kyushu|1560000
Okinawa|26.35|127.80|Okinawa|1470000`.split('\n').map(r=>{const[n,a,o,isl,pop]=r.split('|');return{n,ll:[+a,+o],isl,pop:+pop}});

// Official 47 Japanese Prefectures Kanji/Romaji normalization (guarantees exact English name & last letter)
const JP_PREF_KANJI={
  '北海道':'Hokkaido','青森県':'Aomori','岩手県':'Iwate','宮城県':'Miyagi','秋田県':'Akita','山形県':'Yamagata','福島県':'Fukushima',
  '茨城県':'Ibaraki','栃木県':'Tochigi','群馬県':'Gunma','埼玉県':'Saitama','千葉県':'Chiba','東京都':'Tokyo','神奈川県':'Kanagawa',
  '新潟県':'Niigata','富山県':'Toyama','石川県':'Ishikawa','福井県':'Fukui','山梨県':'Yamanashi','長野県':'Nagano','岐阜県':'Gifu',
  '静岡県':'Shizuoka','愛知県':'Aichi','三重県':'Mie','滋賀県':'Shiga','京都府':'Kyoto','大阪府':'Osaka','兵庫県':'Hyogo',
  '奈良県':'Nara','和歌山県':'Wakayama','鳥取県':'Tottori','島根県':'Shimane','岡山県':'Okayama','広島県':'Hiroshima','山口県':'Yamaguchi',
  '徳島県':'Tokushima','香川県':'Kagawa','愛媛県':'Ehime','高知県':'Kochi','福岡県':'Fukuoka','佐賀県':'Saga','長崎県':'Nagasaki',
  '熊本県':'Kumamoto','大分県':'Oita','宮崎県':'Miyazaki','鹿児島県':'Kagoshima','沖縄県':'Okinawa'
};
const JP_PREF_CODE_EN=[,'Hokkaido','Aomori','Iwate','Miyagi','Akita','Yamagata','Fukushima','Ibaraki','Tochigi','Gunma','Saitama','Chiba','Tokyo','Kanagawa','Niigata','Toyama','Ishikawa','Fukui','Yamanashi','Nagano','Gifu','Shizuoka','Aichi','Mie','Shiga','Kyoto','Osaka','Hyogo','Nara','Wakayama','Tottori','Shimane','Okayama','Hiroshima','Yamaguchi','Tokushima','Kagawa','Ehime','Kochi','Fukuoka','Saga','Nagasaki','Kumamoto','Oita','Miyazaki','Kagoshima','Okinawa'];
function normalizeJpPrefName(raw){
  if(!raw)return'';
  const s=String(raw).trim();
  if(JP_PREF_KANJI[s])return JP_PREF_KANJI[s];
  for(const[kj,en]of Object.entries(JP_PREF_KANJI))if(s.includes(kj))return en;
  const clean=s.replace(/\s+(Prefecture|Metropolis|Metropolitan)$/i,'').replace(/-(to|do|fu|ken)$/i,'').replace(/[ōô]/gi,'o').replace(/[ūû]/gi,'u').trim();
  const hit=JP_PREFECTURES.find(p=>p.n.toLowerCase()===clean.toLowerCase());
  return hit?hit.n:clean;
}
// Extra sub-region anchors for elongated/dense prefectures so fast shading matches real borders tightly
const JP_PREF_EXTRA_ANCHORS=[
  ['Tokyo',[35.68,139.77]],['Tokyo',[35.70,139.41]],['Tokyo',[35.75,139.20]],
  ['Kanagawa',[35.53,139.70]],['Kanagawa',[35.46,139.62]],['Kanagawa',[35.25,139.15]],['Kanagawa',[35.28,139.66]],
  ['Saitama',[35.86,139.65]],['Saitama',[36.14,139.39]],['Saitama',[35.99,139.08]],
  ['Chiba',[35.70,139.98]],['Chiba',[35.86,139.97]],['Chiba',[35.00,139.86]],['Chiba',[35.73,140.82]],
  ['Osaka',[34.73,135.50]],['Osaka',[34.43,135.24]],['Hyogo',[34.70,135.19]],['Hyogo',[34.82,134.69]],['Hyogo',[35.54,134.81]],
  ['Kyoto',[34.99,135.76]],['Kyoto',[35.47,135.39]],['Shizuoka',[35.10,139.08]],['Shizuoka',[34.70,137.73]],
  ['Aichi',[35.17,136.88]],['Aichi',[34.76,137.38]],['Nagano',[36.64,138.19]],['Nagano',[35.52,137.82]],
  ['Niigata',[37.91,139.06]],['Niigata',[37.08,138.25]],['Yamaguchi',[33.95,130.92]],['Yamaguchi',[34.16,132.15]]
];
function jpPrefectureFast(ll){
  if(!ll||!inJP(ll))return'Outside Japan';
  const isl=jpLandmass(ll);
  if(isl==='Hokkaido'||isl==='Rishiri'||isl==='Rebun')return'Hokkaido';
  if(isl==='Okinawa')return'Okinawa';
  if(isl==='Sado')return'Niigata';
  if(isl==='Awaji')return'Hyogo';
  if(isl==='Shodoshima')return'Kagawa';
  if(isl==='Miyajima')return'Hiroshima';
  if(isl==='Tsushima'||isl==='Goto Islands')return'Nagasaki';
  if(isl==='Yakushima'||isl==='Tanegashima')return'Kagoshima';
  if(isl==='Izu Oshima'||isl==='Niijima'||isl==='Kozushima'||isl==='Hachijojima')return'Tokyo';
  if(isl==='Amami / Ryukyu')return ll[0]>=27.0?'Kagoshima':'Okinawa';
  const cosL=Math.cos(ll[0]*Math.PI/180);
  let best=null, bd=Infinity;
  for(let i=0;i<JP_PREFECTURES.length;i++){
    const pr=JP_PREFECTURES[i];
    if(isl==='Shikoku'&&pr.isl!=='Shikoku')continue;
    if(isl==='Kyushu'&&pr.isl!=='Kyushu')continue;
    if(isl==='Honshu'&&pr.isl!=='Honshu')continue;
    const d=(pr.ll[0]-ll[0])**2+((pr.ll[1]-ll[1])*cosL)**2;
    if(d<bd){bd=d;best=pr.n}
  }
  if(isl==='Honshu'){
    for(let i=0;i<JP_PREF_EXTRA_ANCHORS.length;i++){
      const[nm,pt]=JP_PREF_EXTRA_ANCHORS[i];
      const d=(pt[0]-ll[0])**2+((pt[1]-ll[1])*cosL)**2;
      if(d<bd){bd=d;best=nm}
    }
  }
  return best||'Japan';
}
// Authoritative real-border Prefecture lookup via OSM admin_level=4 (with fast fallback)
async function jpPrefectureAt(ll){
  if(!ll||!inJP(ll))return'Outside Japan';
  try{
    const ar=await areas(ll,'["boundary"="administrative"]');
    const p=ar.find(a=>a.tags?.admin_level=='4');
    const nm=normalizeJpPrefName(p?.tags?.['name:en']||p?.tags?.['int_name']||p?.tags?.name);
    if(nm)return nm;
  }catch{}
  return jpPrefectureFast(ll);
}
const jpPrefectureLastLetter=ll=>{
  const p=jpPrefectureFast(ll);
  if(!p||p==='Outside Japan')return'none';
  return p.slice(-1).toLowerCase();
};
async function jpPrefectureLastLetterAt(ll){
  const p=await jpPrefectureAt(ll);
  if(!p||p==='Outside Japan')return'none';
  return p.slice(-1).toLowerCase();
}

// Fast spatial grid for ALL ~8,500–9,300 Japanese stations + O(N) dedup + IndexedDB/localStorage 30-day cache
let jpStGrid=null, jpDedupGrid=null;
let jpStationsLoaded=false, jpStationsLoading=false, jpStationLoadSource='Built-in seed';
const JP_ST_CACHE_KEY='hideseek6_jp_stations_v3';
const JP_ST_IDB_NAME='hsgb_jp_stations_db_v3';
const JP_ST_CACHE_TTL=30*86400000;

function rebuildJpStationGrid(){
  jpStGrid=new Map();
  jpDedupGrid=new Map();
  for(let i=0;i<JP_STATIONS.length;i++){
    const s=JP_STATIONS[i];
    const k=Math.floor(s.ll[0]*4)+','+Math.floor(s.ll[1]*4);
    if(!jpStGrid.has(k))jpStGrid.set(k,[]);
    jpStGrid.get(k).push(s);
    const dk=Math.round(s.ll[0]*400)+','+Math.round(s.ll[1]*300);
    if(!jpDedupGrid.has(dk))jpDedupGrid.set(dk,[]);
    jpDedupGrid.get(dk).push(s);
  }
}
function jpStation(ll){
  if(!jpStGrid)rebuildJpStationGrid();
  const y=Math.floor(ll[0]*4), x=Math.floor(ll[1]*4), c=Math.cos(ll[0]*Math.PI/180);
  let best=null, bd=Infinity;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const b=jpStGrid.get((y+dy)+','+(x+dx));if(!b)continue;
    for(let i=0;i<b.length;i++){
      const s=b[i], d=(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
      if(d<bd){bd=d;best=s}
    }
  }
  if(best)return best;
  const dFn=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*c)**2;
  return JP_STATIONS.reduce((a,b)=>dFn(b)<dFn(a)?b:a);
}
const jpPort=ll=>{const x=Math.cos(ll[0]*Math.PI/180),d=s=>(s.ll[0]-ll[0])**2+((s.ll[1]-ll[1])*x)**2;return JP_PORTS.reduce((a,b)=>d(b)<d(a)?b:a)};

// O(N) spatial-hashed station merge — merges 9,300 stations in < 25 ms!
function mergeJpStations(list){
  if(!Array.isArray(list)||!list.length)return 0;
  if(!jpDedupGrid)rebuildJpStationGrid();
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]/g,'');
  let added=0;
  for(let i=0;i<list.length;i++){
    const it=list[i];
    if(!it||!it.n||!it.ll||!Number.isFinite(it.ll[0])||!Number.isFinite(it.ll[1]))continue;
    if(!inJP(it.ll))continue;
    const lat=+it.ll[0].toFixed(5), lon=+it.ll[1].toFixed(5), nn=norm(it.n);
    if(!nn)continue;
    const gy=Math.round(lat*400), gx=Math.round(lon*300);
    let dup=false;
    for(let dy=-1;dy<=1&&!dup;dy++){
      for(let dx=-1;dx<=1&&!dup;dx++){
        const bucket=jpDedupGrid.get((gy+dy)+','+(gx+dx));
        if(!bucket)continue;
        for(let j=0;j<bucket.length;j++){
          const e=bucket[j];
          const dLat=Math.abs(e.ll[0]-lat), dLon=Math.abs(e.ll[1]-lon);
          if(dLat<0.0005&&dLon<0.0006){dup=true;break}
          if(dLat<0.0018&&dLon<0.0022){
            const en=norm(e.n);
            if(en===nn||en.includes(nn)||nn.includes(en)){dup=true;break}
          }
        }
      }
    }
    if(dup)continue;
    const rec={
      c:String(it.c||('J'+JP_STATIONS.length)).replace(/\|/g,'').slice(0,12),
      n:String(it.n).replace(/\|/g,'').trim(),
      ll:[lat,lon],
      k:String(it.k||jpPrefectureFast([lat,lon])).replace(/\|/g,'').trim()
    };
    JP_STATIONS.push(rec);
    const dk=gy+','+gx;
    if(!jpDedupGrid.has(dk))jpDedupGrid.set(dk,[]);
    jpDedupGrid.get(dk).push(rec);
    const sk=Math.floor(lat*4)+','+Math.floor(lon*4);
    if(!jpStGrid.has(sk))jpStGrid.set(sk,[]);
    jpStGrid.get(sk).push(rec);
    added++;
  }
  if(added>0&&typeof rebuildJpStationsLayer==='function')rebuildJpStationsLayer();
  return added;
}

// IndexedDB cache (handles all ~9,300 stations effortlessly with zero localStorage quota issues)
function openJpIdb(){
  return new Promise((res,rej)=>{
    if(typeof indexedDB==='undefined')return rej(Error('no idb'));
    const req=indexedDB.open(JP_ST_IDB_NAME,1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('st'))req.result.createObjectStore('st')};
    req.onsuccess=()=>res(req.result);
    req.onerror=()=>rej(req.error);
  });
}
async function readJpIdb(){
  try{
    const db=await openJpIdb();
    return await new Promise((res,rej)=>{
      const tx=db.transaction('st','readonly'), rq=tx.objectStore('st').get('all');
      rq.onsuccess=()=>res(rq.result||null);
      rq.onerror=()=>rej(rq.error);
    });
  }catch{return null}
}
async function writeJpIdb(obj){
  try{
    const db=await openJpIdb();
    await new Promise((res,rej)=>{
      const tx=db.transaction('st','readwrite');
      tx.objectStore('st').put(obj,'all');
      tx.oncomplete=()=>res();
      tx.onerror=()=>rej(tx.error);
    });
  }catch{}
}
function serializeJpStations(){
  return JP_STATIONS.map(s=>`${s.c}|${s.n}|${s.ll[0]}|${s.ll[1]}|${s.k}`).join('\n');
}
function parseSerializedJpStations(str){
  if(typeof str!=='string')return[];
  return str.split('\n').filter(Boolean).map(r=>{
    const[c,n,a,o,k]=r.split('|');
    return{c,n,ll:[+a,+o],k:k||'Japan'};
  });
}
async function saveJpStationsCache(srcLabel){
  const obj={ts:Date.now(),count:JP_STATIONS.length,src:srcLabel||jpStationLoadSource,data:serializeJpStations(),kmap:JP_KANJI_TO_EN};
  await writeJpIdb(obj);
  try{localStorage.setItem(JP_ST_CACHE_KEY,JSON.stringify({ts:obj.ts,count:obj.count,src:obj.src,data:obj.data}))}catch{}
}
(function restoreCachedJpStationsSync(){
  try{
    const raw=localStorage.getItem(JP_ST_CACHE_KEY);
    if(!raw)return;
    const obj=JSON.parse(raw);
    if(!obj||!obj.ts||Date.now()-obj.ts>JP_ST_CACHE_TTL||typeof obj.data!=='string')return;
    if(obj.kmap&&typeof obj.kmap==='object')Object.assign(JP_KANJI_TO_EN,obj.kmap);
    const parsed=parseSerializedJpStations(obj.data);
    if(parsed.length>=5000){
      mergeJpStations(parsed);
      jpStationsLoaded=true;
      jpStationLoadSource=obj.src||'Cached';
    }
  }catch{}
})();

// Universal parser for piuccio/open-data-jp-railway-stations & antfu/mlit-json (N02 2024)
function extractStationsFromPiuccio(data){
  const out=[];
  const pushOne=(s,prefFallback)=>{
    if(!s||typeof s!=='object')return;
    const lat=Number(s.lat??s.latitude??s.y), lon=Number(s.lon??s.lng??s.longitude??s.x);
    if(!Number.isFinite(lat)||!Number.isFinite(lon))return;
    const romaji=(s.name_romaji||s.romaji||s.en||'').trim();
    const kanji=(s.name_kanji||s.kanji||s.name||'').trim();
    if(kanji&&romaji&&!JP_KANJI_TO_EN[kanji])JP_KANJI_TO_EN[kanji]=romaji;
    const name=romaji||jpTranslateStation(kanji,[lat,lon]);
    if(!name)return;
    const pCode=Number(s.prefecture??prefFallback);
    const pref=(pCode>=1&&pCode<=47&&JP_PREF_CODE_EN[pCode])?JP_PREF_CODE_EN[pCode]:normalizeJpPrefName(s.prefecture||prefFallback)||jpPrefectureFast([lat,lon]);
    out.push({c:String(s.ekidata_id||s.code||s.id||'').slice(0,12),n:name,ll:[lat,lon],k:pref});
  };
  const arr=Array.isArray(data)?data:(Array.isArray(data?.stations)?data.stations:Object.values(data||{}));
  for(const item of arr){
    if(Array.isArray(item?.stations)){
      for(const st of item.stations)pushOne(st,item.prefecture);
    }else pushOne(item,null);
  }
  return out;
}
function extractStationsFromMlit(data){
  const out=[];
  const items=Array.isArray(data)?data:(Array.isArray(data?.features)?data.features:(Array.isArray(data?.stations)?data.stations:Object.values(data||{})));
  for(const it of items){
    if(!it||typeof it!=='object')continue;
    const props=it.properties||it;
    let lat=Number(props.lat??props.latitude), lon=Number(props.lon??props.lng??props.longitude);
    const coords=it.geometry?.coordinates||props.coordinates||props.coord||props.pos||props.center;
    if(!Number.isFinite(lat)&&Array.isArray(coords)){
      const pt=Array.isArray(coords[0])?coords[0]:coords;
      if(pt.length>=2){
        if(pt[0]>100&&pt[1]<60){lon=+pt[0];lat=+pt[1]}
        else{lat=+pt[0];lon=+pt[1]}
      }
    }
    if(!Number.isFinite(lat)||!Number.isFinite(lon))continue;
    const rawN=String(props.name_en||props.romaji||props.name||props.N02_005||'').trim();
    if(!rawN)continue;
    const name=jpTranslateStation(rawN,[lat,lon]);
    out.push({c:String(props.code||props.id||props.N02_005c||'').slice(0,12),n:name,ll:[lat,lon],k:jpPrefectureFast([lat,lon])});
  }
  return out;
}
async function fetchFirstJson(urls){
  for(const u of urls){
    try{
      const r=await fetch(u);
      if(!r.ok)continue;
      return await r.json();
    }catch{}
  }
  return null;
}
async function fetchAllJpStationsFromOsmStrips(){
  if(typeof osm!=='function')return 0;
  const strips=[
    [24.0,122.8,34.0,132.2],
    [32.5,132.2,35.8,135.2],
    [33.4,135.2,36.2,136.8],
    [34.2,136.8,37.8,138.8],
    [34.5,138.8,37.2,141.1],
    [37.2,138.8,41.6,142.3],
    [41.3,139.5,45.6,146.0]
  ];
  let totalAdded=0;
  for(const[a,b,c,d]of strips){
    try{
      const els=await osm(`node["railway"~"^(station|halt)$"]["name"]["disused"!="yes"]["abandoned"!="yes"]["station"!="miniature"](${a},${b},${c},${d});out body;`);
      const list=(els||[]).filter(e=>e?.lat!=null&&e?.lon!=null).map(e=>({
        c:e.tags?.ref||('O'+e.id),
        n:e.tags?.['name:en']||e.tags?.['name:ja-Latn']||e.tags?.name,
        ll:[+e.lat,+e.lon],
        k:jpPrefectureFast([+e.lat,+e.lon])
      }));
      totalAdded+=mergeJpStations(list);
    }catch{}
  }
  return totalAdded;
}

// Loads ALL ~8,500–9,300 railway stations nationwide in Japan (called automatically in Japan mode)
async function ensureAllJpStations(){
  if(jpStationsLoaded||jpStationsLoading)return;
  jpStationsLoading=true;
  try{
    const idbObj=await readJpIdb();
    if(idbObj&&idbObj.ts&&Date.now()-idbObj.ts<=JP_ST_CACHE_TTL&&typeof idbObj.data==='string'){
      if(idbObj.kmap&&typeof idbObj.kmap==='object')Object.assign(JP_KANJI_TO_EN,idbObj.kmap);
      const parsed=parseSerializedJpStations(idbObj.data);
      if(parsed.length>=5000){
        mergeJpStations(parsed);
        jpStationsLoaded=true;
        jpStationLoadSource=idbObj.src||'Cached';
        if(typeof render==='function'&&typeof G!=='undefined'&&G)render();
        return;
      }
    }
    const piu=await fetchFirstJson([
      'https://cdn.jsdelivr.net/gh/piuccio/open-data-jp-railway-stations@master/stations.json',
      'https://raw.githubusercontent.com/piuccio/open-data-jp-railway-stations/master/stations.json'
    ]);
    if(piu){
      mergeJpStations(extractStationsFromPiuccio(piu));
      if(JP_STATIONS.length>=5000)jpStationLoadSource='Ekidata JP';
    }
    const mlit=await fetchFirstJson([
      'https://cdn.jsdelivr.net/gh/antfu/mlit-json@main/data/stations.json',
      'https://raw.githubusercontent.com/antfu/mlit-json/main/data/stations.json'
    ]);
    if(mlit){
      const mAdded=mergeJpStations(extractStationsFromMlit(mlit));
      if(mAdded>0)jpStationLoadSource=jpStationLoadSource==='Ekidata JP'?'Ekidata + MLIT N02':'MLIT N02 (2024)';
    }
    if(JP_STATIONS.length<5000){
      await fetchAllJpStationsFromOsmStrips();
      if(JP_STATIONS.length>=3000)jpStationLoadSource='OpenStreetMap JP';
    }
    if(JP_STATIONS.length>=3000){
      jpStationsLoaded=true;
      await saveJpStationsCache(jpStationLoadSource);
      if(typeof render==='function'&&typeof G!=='undefined'&&G)render();
    }
  }finally{
    jpStationsLoading=false;
  }
}
const jpHydratedCells=new Set();
async function ensureJpStationsNear(ll){
  if(jpStationsLoaded)return;
  if(!jpStationsLoading)ensureAllJpStations();
  if(!ll||!inJP(ll)||typeof osm!=='function')return;
  const ck=`${Math.round(ll[0]*2)},${Math.round(ll[1]*2)}`;
  if(jpHydratedCells.has(ck))return;
  jpHydratedCells.add(ck);
  try{
    const a=(ll[0]-0.4).toFixed(3), b=(ll[1]-0.5).toFixed(3), c=(ll[0]+0.4).toFixed(3), d=(ll[1]+0.5).toFixed(3);
    const els=await osm(`node["railway"~"^(station|halt)$"]["name"]["disused"!="yes"]["abandoned"!="yes"]["station"!="miniature"](${a},${b},${c},${d});out body;`);
    const list=(els||[]).filter(e=>e?.lat!=null&&e?.lon!=null).map(e=>({
      c:e.tags?.ref||('O'+e.id),
      n:e.tags?.['name:en']||e.tags?.['name:ja-Latn']||e.tags?.name,
      ll:[+e.lat,+e.lon],
      k:jpPrefectureFast([+e.lat,+e.lon])
    }));
    mergeJpStations(list);
  }catch{jpHydratedCells.delete(ck)}
}

// =========================================================================
// Japan Transit Pipelines:
// 1. Custom self-hosted MOTIS v2 or public Transitous (handled via activeApi())
// 2. Direct browser ODPT API v4 (JR East, Tokyo Metro, Toei, participating private lines)
// 3. Published Japanese Intercity Shinkansen & Closed-Operator Rail Timetables (JST)
//    so ALL of Japan (JR Central/West/Hokkaido/Shikoku/Kyushu/Kintetsu/Hankyu/Meitetsu/Nankai)
//    is playable immediately with zero setup!
// =========================================================================
const JP_ST_MAP=Object.fromEntries(JP_STATIONS.map(s=>[s.c,s]));
// Corridor definitions: {id, name, agency, headsignA, headsignB, intervalMins, startH, endH, stops:[[code, minsFromStart], ...]}
const JP_RAIL_CORRIDORS=[
  // ======== ALL 11 SHINKANSEN LINES & EVERY NAMED SERVICE (06:00–22:30/23:00 JST) ========
  {id:'tokaido_noz',name:'Nozomi (Tokaido–Sanyo Shinkansen)',agency:'JR Central / JR West',shkLine:'tokaido',interval:20,off:0,startH:6,endH:21,
    stops:[['TYO',0],['SHG',7],['SYK',18],['NGO',95],['KYO',129],['SOS',145],['SKB',158],['OKY',190],['HIR',226],['KKR',275],['HKT',292]]},
  {id:'tokaido_noz_s',name:'Nozomi (Tokaido Shinkansen)',agency:'JR Central',shkLine:'tokaido',interval:15,off:7,startH:6,endH:22,
    stops:[['TYO',0],['SHG',7],['SYK',18],['NGO',95],['KYO',129],['SOS',145]]},
  {id:'tokaido_hik',name:'Hikari (Tokaido Shinkansen)',agency:'JR Central',shkLine:'tokaido',interval:30,off:3,startH:6,endH:22,
    stops:[['TYO',0],['SHG',7],['SYK',18],['ODW',34],['ATM',42],['MSH',49],['SZK',62],['HMM',82],['TYH',96],['NGO',116],['GHM',126],['MBR',140],['KYO',160],['SOS',175]]},
  {id:'tokaido_kod',name:'Kodama (Tokaido Shinkansen)',agency:'JR Central',shkLine:'tokaido',interval:30,off:17,startH:6,endH:22,
    stops:[['TYO',0],['SHG',7],['SYK',18],['ODW',35],['ATM',43],['MSH',51],['SFJ',62],['SZK',74],['KGW',90],['HMM',104],['TYH',120],['MKW',137],['NGO',150],['GHM',164],['MBR',182],['KYO',204],['SOS',220]]},
  {id:'sanyo_noz',name:'Nozomi (Sanyo Shinkansen)',agency:'JR West',shkLine:'sanyo',interval:30,off:10,startH:6,endH:22,
    stops:[['SOS',0],['SKB',12],['OKY',44],['FKY',60],['HIR',80],['SYG',112],['KKR',131],['HKT',148]]},
  {id:'sanyo_miz',name:'Mizuho / Sakura (Sanyo–Kyushu Shinkansen)',agency:'JR West / JR Kyushu',shkLine:'sanyo',interval:30,off:5,startH:6,endH:21,
    stops:[['SOS',0],['SKB',12],['HMJ',31],['OKY',45],['FKY',62],['HIR',82],['SYG',114],['KKR',133],['HKT',150],['STOS',163],['KRM',168],['KMT',188],['SYT',200],['SND',222],['KGC',235]]},
  {id:'sanyo_hik',name:'Hikari Rail Star (Sanyo Shinkansen)',agency:'JR West',shkLine:'sanyo',interval:45,off:22,startH:6,endH:22,
    stops:[['SOS',0],['SKB',12],['AKS',21],['HMJ',33],['OKY',52],['FKY',69],['MHR',80],['HIR',99],['TKYM',121],['SYG',135],['SSM',153],['KKR',162],['HKT',179]]},
  {id:'sanyo_kod',name:'Kodama (Sanyo Shinkansen)',agency:'JR West',shkLine:'sanyo',interval:30,off:14,startH:6,endH:22,
    stops:[['SOS',0],['SKB',13],['AKS',23],['HMJ',36],['AIO',45],['OKY',60],['SKR',72],['FKY',83],['SON',92],['MHR',99],['HHM',111],['HIR',122],['SIW',137],['TKYM',152],['SYG',167],['ASA',180],['SSM',192],['KKR',202],['HKT',220]]},
  {id:'hakataminami',name:'Hakata-Minami Line (Shinkansen)',agency:'JR West',shkLine:'hakataminami',interval:25,off:4,startH:6,endH:23,
    stops:[['HKT',0],['HKMN',8]]},
  {id:'kyushu_sak',name:'Sakura (Kyushu Shinkansen)',agency:'JR Kyushu',shkLine:'kyushu',interval:30,off:12,startH:6,endH:22,
    stops:[['HKT',0],['STOS',12],['KRM',17],['OMT',30],['KMT',38],['SYT',49],['SND',71],['KGC',83]]},
  {id:'kyushu_shk',name:'Tsubame (Kyushu Shinkansen)',agency:'JR Kyushu',shkLine:'kyushu',interval:30,off:26,startH:6,endH:22,
    stops:[['HKT',0],['STOS',13],['KRM',19],['CFNG',26],['OMT',33],['STMN',40],['KMT',49],['SYT',61],['SMNM',74],['IZMI',82],['SND',93],['KGC',106]]},
  {id:'nishikyushu',name:'Kamome (Nishi-Kyushu Shinkansen)',agency:'JR Kyushu',shkLine:'nishikyushu',interval:30,off:8,startH:6,endH:22,
    stops:[['TKO',0],['URSH',6],['SOMR',15],['ISH',21],['NGS',30]]},
  {id:'tohoku_hay_hok',name:'Hayabusa (Tohoku–Hokkaido Shinkansen)',agency:'JR East / JR Hokkaido',shkLine:'hokkaido',interval:60,off:20,startH:6,endH:21,
    stops:[['TYO',0],['UEN',6],['OMY',25],['SDJ',92],['MRK',132],['IWNM',144],['NNH',154],['HCN',165],['SCT',178],['SAM',194],['OKIM',212],['KIK',234],['SHK',248]]},
  {id:'tohoku_hay',name:'Hayabusa (Tohoku Shinkansen)',agency:'JR East',shkLine:'tohoku',interval:30,off:5,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['SDJ',91],['MRK',131],['HCN',160],['SAM',184]]},
  {id:'hokkaido_hyt',name:'Hayate (Hokkaido Shinkansen)',agency:'JR Hokkaido',shkLine:'hokkaido',interval:90,off:35,startH:6,endH:22,
    stops:[['MRK',0],['HCN',29],['SAM',54],['OKIM',71],['KIK',92],['SHK',105]]},
  {id:'tohoku_yam',name:'Yamabiko (Tohoku Shinkansen)',agency:'JR East',shkLine:'tohoku',interval:30,off:12,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['OYM',42],['UTM',51],['NSB',69],['SSR',81],['KRYM',94],['FKS',108],['SRZ',121],['SDJ',135],['FRK',149],['KRKM',158],['ICN',168],['MZES',178],['KTK',186],['SHM2',194],['MRK',208]]},
  {id:'tohoku_nas',name:'Nasuno (Tohoku Shinkansen)',agency:'JR East',shkLine:'tohoku',interval:30,off:26,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['OYM',41],['UTM',50],['NSB',67],['SSR',79],['KRYM',91]]},
  {id:'yamagata_shk',name:'Tsubasa (Yamagata Shinkansen)',agency:'JR East',shkLine:'yamagata',interval:45,off:0,startH:6,endH:21,
    stops:[['TYO',0],['UEN',6],['OMY',25],['UTM',51],['KRYM',80],['FKS',94],['YNZ',127],['TKHT',134],['AKYU',140],['KMYM',154],['YMG',166],['TND',177],['SKHG',184],['MRYM',190],['OISD',201],['SHJ2',215]]},
  {id:'akita_shk',name:'Komachi (Akita Shinkansen)',agency:'JR East',shkLine:'akita',interval:45,off:20,startH:6,endH:21,
    stops:[['TYO',0],['UEN',6],['OMY',25],['SDJ',92],['MRK',132],['SZKS',146],['TZW',165],['KAK',180],['OMG',193],['AKT',226]]},
  {id:'joetsu_shk',name:'Toki (Joetsu Shinkansen)',agency:'JR East',shkLine:'joetsu',interval:30,off:12,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['KMG',39],['TKSK',51],['EYZ',77],['URAS',89],['NGK',100],['TBSJ',110],['NGT',122]]},
  {id:'joetsu_tan',name:'Tanigawa (Joetsu Shinkansen)',agency:'JR East',shkLine:'joetsu',interval:45,off:24,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['KMG',39],['HNJW',46],['TKSK',53],['JMK',69],['EYZ',80],['GALA',84]]},
  {id:'hokuriku_kag',name:'Kagayaki (Hokuriku Shinkansen)',agency:'JR East / JR West',shkLine:'hokuriku',interval:45,off:24,startH:6,endH:21,
    stops:[['TYO',0],['UEN',6],['OMY',25],['NGN',80],['TYM',126],['KNZ',148],['FKI',172],['TSR',190]]},
  {id:'hokuriku_shk',name:'Hakutaka (Hokuriku Shinkansen)',agency:'JR East / JR West',shkLine:'hokuriku',interval:40,off:8,startH:6,endH:21,
    stops:[['TYO',0],['UEN',6],['OMY',25],['TKSK',50],['KRZ',68],['SKDR',77],['UED',87],['NGN',99],['IYM',111],['JEM',122],['ITG',136],['KURO',150],['TYM',163],['SHT',172],['KNZ',186],['KMT2',198],['KGO',206],['AWR',215],['FKI',224],['EZTK',234],['TSR',246]]},
  {id:'hokuriku_asa',name:'Asama (Hokuriku Shinkansen)',agency:'JR East',shkLine:'hokuriku',interval:45,off:32,startH:6,endH:22,
    stops:[['TYO',0],['UEN',6],['OMY',25],['KMG',38],['HNJW',45],['TKSK',52],['ANKH',60],['KRZ',70],['SKDR',79],['UED',89],['NGN',101]]},
  {id:'hokuriku_tsu',name:'Tsurugi (Hokuriku Shinkansen)',agency:'JR West',shkLine:'hokuriku',interval:30,off:15,startH:6,endH:22,
    stops:[['TYM',0],['SHT',9],['KNZ',23],['KMT2',35],['KGO',43],['AWR',52],['FKI',61],['EZTK',71],['TSR',83]]},

  // ======== CONVENTIONAL JR LIMITED EXPRESS, RAPID & PRIVATE RAILWAYS NATIONWIDE ========
  {id:'relay_kamome',name:'Relay Kamome (Hakata–Takeo-Onsen)',agency:'JR Kyushu',interval:30,off:4,startH:6,endH:22,
    stops:[['HKT',0],['TSU2',19],['SGA',36],['TKO',55]]},
  {id:'jr_midori',name:'Limited Express Midori (Hakata–Sasebo)',agency:'JR Kyushu',interval:60,off:34,startH:6,endH:22,
    stops:[['HKT',0],['TSU2',19],['SGA',36],['TKO',55],['SSB',108]]},
  {id:'jr_tokaido_east',name:'JR Tokaido Main Line Rapid',agency:'JR East / JR Central',interval:15,off:5,startH:5,endH:23,
    stops:[['TYO',0],['SHG',8],['KWS',17],['YKH',25],['FJS',45],['ODW',76],['ATM',98],['MSH',112],['SZK',164],['HMM',235]]},
  {id:'jr_odoriko',name:'Limited Express Odoriko (Tokyo–Shimoda)',agency:'JR East / Izukyu',interval:60,off:0,startH:7,endH:20,
    stops:[['TYO',0],['SHG',7],['YKH',24],['ODW',62],['ATM',80],['IZK',162]]},
  {id:'jr_tohoku_local',name:'JR Utsunomiya / Tohoku Main Line',agency:'JR East',interval:25,off:10,startH:5,endH:23,
    stops:[['UEN',0],['OMY',25],['OYM',68],['UTM',96],['NSB',142],['KRYM',196],['FKS',242],['SDJ',320]]},
  {id:'jr_chuo_rapid',name:'JR Chuo Line Rapid',agency:'JR East',interval:12,off:3,startH:5,endH:23,
    stops:[['TYO',0],['SHJ',14],['KCH',28],['TCK',41],['HCJ',52],['OTS',92],['KOF',140]]},
  {id:'fujikyu',name:'Fuji Excursion / Fujikyuko Express',agency:'JR East / Fujikyu',interval:45,off:15,startH:7,endH:21,
    stops:[['SHJ',0],['TCK',26],['HCJ',36],['OTS',62],['KWGK',115]]},
  {id:'jr_takasaki',name:'JR Takasaki / Ryomo Line Rapid',agency:'JR East',interval:20,off:8,startH:5,endH:23,
    stops:[['UEN',0],['OMY',25],['KMG',58],['TKSK',96],['MBSH',112],['KRY',148]]},
  {id:'hokkaido_hok',name:'Limited Express Hokuto',agency:'JR Hokkaido',interval:60,off:10,startH:6,endH:21,
    stops:[['HKD',0],['SHK',18],['MRR',125],['TMR',168],['CTSA',190],['SPR',222]]},
  {id:'jr_hakodate_liner',name:'Hakodate Liner',agency:'JR Hokkaido',interval:30,off:5,startH:6,endH:23,
    stops:[['HKD',0],['SHK',18]]},
  {id:'hokkaido_kam',name:'Limited Express Kamui / Soya',agency:'JR Hokkaido',interval:60,off:0,startH:6,endH:22,
    stops:[['SPR',0],['ASK2',85],['WKJ',310]]},
  {id:'jr_okhotsk',name:'Limited Express Okhotsk',agency:'JR Hokkaido',interval:150,off:30,startH:6,endH:19,
    stops:[['SPR',0],['ASK2',85],['ABS',320]]},
  {id:'hokkaido_ozr',name:'Limited Express Ozora',agency:'JR Hokkaido',interval:90,off:15,startH:6,endH:20,
    stops:[['SPR',0],['CTSA',35],['OBH',155],['KSR2',250]]},
  {id:'hokkaido_otaru',name:'Rapid Airport (Otaru–Sapporo–Chitose)',agency:'JR Hokkaido',interval:15,off:5,startH:6,endH:23,
    stops:[['OTR',0],['SPR',34],['CTSA',72]]},
  {id:'thunderbird',name:'Limited Express Thunderbird',agency:'JR West',interval:30,off:12,startH:6,endH:22,
    stops:[['OSA',0],['SOS',5],['KYO',30],['OTSU',40],['TSR',85]]},
  {id:'jr_shirasagi',name:'Limited Express Shirasagi',agency:'JR Central / JR West',interval:60,off:48,startH:6,endH:21,
    stops:[['NGO',0],['GFU',19],['MBR',57],['TSR',92]]},
  {id:'kuroshio',name:'Limited Express Kuroshio',agency:'JR West',interval:60,off:15,startH:6,endH:21,
    stops:[['SOS',0],['TNN',18],['WKY',62],['SRH',138],['KIIK',230],['SHG2',250]]},
  {id:'haruka',name:'Limited Express Haruka (Kansai Airport)',agency:'JR West',interval:30,off:0,startH:6,endH:22,
    stops:[['KYO',0],['SOS',24],['TNN',44],['KIXS',78]]},
  {id:'jr_yamatoji',name:'JR Yamatoji Rapid (Osaka–Nara)',agency:'JR West',interval:15,off:6,startH:5,endH:23,
    stops:[['OSA',0],['TNN',16],['NRA',52]]},
  {id:'jr_kounotori',name:'Limited Express Kounotori',agency:'JR West',interval:60,off:10,startH:6,endH:21,
    stops:[['OSA',0],['SOS',5],['FUKC',98],['TYK',152],['KNSK',165]]},
  {id:'jr_hashidate',name:'Limited Express Hashidate',agency:'JR West / Kyoto Tango',interval:90,off:25,startH:7,endH:20,
    stops:[['KYO',0],['FUKC',76],['AMH',125]]},
  {id:'kintetsu_nag',name:'Kintetsu Limited Express Hinotori',agency:'Kintetsu Railway',interval:30,off:0,startH:6,endH:22,
    stops:[['NMB',0],['YMT',32],['TSU',85],['YKC',105],['NGO',128]]},
  {id:'kintetsu_ise',name:'Kintetsu Limited Express Shimakaze / Ise',agency:'Kintetsu Railway',interval:45,off:15,startH:6,endH:21,
    stops:[['KYO',0],['KNRA',34],['YMT',58],['ISE',128],['TBO',142]]},
  {id:'hankyu_kyo',name:'Hankyu Kyoto–Kobe Rapid Express',agency:'Hankyu Railway',interval:12,off:4,startH:5,endH:23,
    stops:[['SNM',0],['OSA',28],['KYO',72]]},
  {id:'keihan_exp',name:'Keihan Limited Express (Osaka–Kyoto)',agency:'Keihan Railway',interval:15,off:0,startH:5,endH:23,
    stops:[['OSA',0],['UJI',42],['KYO',54]]},
  {id:'hanshin_exp',name:'Hanshin Direct Limited Express',agency:'Hanshin / Sanyo',interval:15,off:7,startH:5,endH:23,
    stops:[['OSA',0],['SNM',32],['HMJ',92]]},
  {id:'meitetsu_air',name:'Meitetsu μ-SKY Airport Express',agency:'Meitetsu',interval:30,off:7,startH:6,endH:23,
    stops:[['GFU',0],['NGO',28],['KNY',33],['CNG',60]]},
  {id:'nankai_rapit',name:'Nankai Rapi:t Airport Express',agency:'Nankai Electric Railway',interval:30,off:5,startH:6,endH:23,
    stops:[['NMB',0],['SKY',10],['KIXS',37]]},
  {id:'shinkaisoku',name:'JR Special Rapid (Shinkaisoku)',agency:'JR West',interval:15,off:0,startH:5,endH:23,
    stops:[['HMJ',0],['AKS',23],['SNM',39],['OSA',61],['SOS',65],['KYO',90],['OTSU',100],['KST',112],['HKN',142],['MBR',148],['TSR',195]]},
  {id:'jr_seto_sanyo',name:'JR Sanyo Line Rapid',agency:'JR West',interval:30,off:12,startH:5,endH:23,
    stops:[['HMJ',0],['OKY',84],['KRS',101],['FKY',142],['MHR',175],['HIR',250],['MYJG',278],['SHM',455]]},
  {id:'chuo_azusa',name:'Limited Express Azusa (Shinjuku–Matsumoto)',agency:'JR East',interval:45,off:0,startH:6,endH:21,
    stops:[['SHJ',0],['TCK',24],['HCJ',34],['OTS',58],['KOF',90],['MTM',155]]},
  {id:'jr_shinano',name:'Limited Express Shinano (Nagoya–Nagano)',agency:'JR Central / JR East',interval:60,off:0,startH:7,endH:20,
    stops:[['NGO',0],['KNY',5],['NKT',50],['KSW2',85],['MTM',124],['NGN',178]]},
  {id:'shikoku_mar',name:'Marine Liner (Okayama–Takamatsu)',agency:'JR Shikoku / JR West',interval:30,off:12,startH:6,endH:23,
    stops:[['OKY',0],['SKD',38],['TKM',54]]},
  {id:'shikoku_mat',name:'Limited Express Shiokaze (Okayama–Matsuyama)',agency:'JR Shikoku',interval:60,off:35,startH:6,endH:21,
    stops:[['OKY',0],['MRG',42],['NII',110],['IMB',138],['MTY',168]]},
  {id:'jr_uwakai',name:'Limited Express Uwakai (Matsuyama–Uwajima)',agency:'JR Shikoku',interval:60,off:50,startH:6,endH:21,
    stops:[['MTY',0],['UWJ',84]]},
  {id:'shikoku_nan',name:'Limited Express Nanpu (Okayama–Kochi)',agency:'JR Shikoku',interval:60,off:5,startH:6,endH:21,
    stops:[['OKY',0],['MRG',42],['KTH',56],['AIK',88],['KCH2',155]]},
  {id:'jr_ashizuri',name:'Limited Express Ashizuri (Kochi–Nakamura)',agency:'JR Shikoku',interval:90,off:20,startH:6,endH:20,
    stops:[['KCH2',0],['KUB',64],['NKM',108]]},
  {id:'shikoku_uzu',name:'Limited Express Uzushio (Takamatsu–Tokushima)',agency:'JR Shikoku',interval:45,off:10,startH:6,endH:22,
    stops:[['TKM',0],['TKS',68]]},
  {id:'kyushu_son',name:'Limited Express Sonic / Nichirin',agency:'JR Kyushu',interval:30,off:20,startH:6,endH:22,
    stops:[['HKT',0],['KKR',45],['NKT2',76],['BPP',116],['OIT',128],['NOB',250],['MYZ',315]]},
  {id:'jr_yufuin',name:'Limited Express Yufuin no Mori / Yufu',agency:'JR Kyushu',interval:90,off:15,startH:7,endH:19,
    stops:[['HKT',0],['TSU2',22],['KRM',30],['YFN',132],['OIT',182]]},
  {id:'jr_aso',name:'Limited Express Kyushu Odan (Kumamoto–Oita)',agency:'JR Kyushu',interval:120,off:35,startH:7,endH:19,
    stops:[['KMT',0],['ASO',75],['OIT',185]]},
  {id:'jr_kirishima',name:'Limited Express Kirishima',agency:'JR Kyushu',interval:60,off:25,startH:6,endH:21,
    stops:[['MYZ',0],['MYK',50],['KGC',128]]},
  {id:'jr_ibusuki',name:'JR Ibusuki Makurazaki Rapid',agency:'JR Kyushu',interval:45,off:12,startH:6,endH:22,
    stops:[['KGC',0],['IBS',55]]},
  {id:'sanin_yak',name:'Limited Express Yakumo (Okayama–Izumo)',agency:'JR West',interval:60,off:5,startH:6,endH:21,
    stops:[['OKY',0],['KRS',12],['YNG',130],['MTS',155],['IZM',182]]},
  {id:'sanin_sup',name:'Limited Express Super Hakuto',agency:'JR West / Chizu Express',interval:90,off:20,startH:7,endH:20,
    stops:[['KYO',0],['OSA',28],['SNM',50],['HMJ',85],['TTR',175],['KRY2',205]]},
  {id:'jr_sanin_west',name:'Limited Express Super Oki / Matsukaze',agency:'JR West',interval:90,off:40,startH:6,endH:20,
    stops:[['TTR',0],['KRY2',28],['YNG',68],['MTS',92],['IZM',118],['HMD',195],['MSD',232],['SYG',335]]},
  {id:'tokyo_metro',name:'Yamanote / Keihin-Tohoku / Ueno-Tokyo',agency:'JR East',interval:10,off:2,startH:5,endH:23,
    stops:[['OMY',0],['URW',7],['IKB',24],['SHJ',30],['SBY',37],['SHG',50],['TYO',58],['AKB',62],['UEN',66],['KTS',76],['KSW',94]]},
  {id:'tokyo_nex',name:'Narita Express (N\'EX)',agency:'JR East',interval:30,off:3,startH:6,endH:21,
    stops:[['YKH',0],['SHG',17],['TYO',25],['CHB',52],['NRT1',82]]},
  {id:'keisei_sky',name:'Keisei Skyliner (Ueno–Narita Airport)',agency:'Keisei Electric Railway',interval:20,off:0,startH:6,endH:22,
    stops:[['UEN',0],['NRT1',41]]},
  {id:'keikyu_air',name:'Keikyu Airport Limited Express',agency:'Keikyu Corporation',interval:15,off:6,startH:5,endH:23,
    stops:[['SHG',0],['HNDT',13],['KWS',24],['YKH',34]]},
  {id:'joban_hit',name:'Limited Express Hitachi / Tokiwa',agency:'JR East',interval:30,off:0,startH:6,endH:22,
    stops:[['SHG',0],['TYO',8],['UEN',14],['KSW',38],['TCR',54],['MTO',82],['HTC',104],['IWK',145],['SDJ',275]]},
  {id:'hida_exp',name:'Limited Express Hida (Nagoya–Takayama–Toyama)',agency:'JR Central / JR West',interval:90,off:43,startH:7,endH:20,
    stops:[['NGO',0],['GFU',20],['TKY',145],['TYM',235]]},
  {id:'jr_kisei',name:'Limited Express Nanki (Nagoya–Shingu–Kii-Katsuura)',agency:'JR Central / JR West',interval:120,off:5,startH:7,endH:20,
    stops:[['NGO',0],['YKC',32],['TSU',54],['KMN',182],['SHG2',206],['KIIK',224]]},
  {id:'jr_inaho',name:'Limited Express Inaho (Niigata–Akita)',agency:'JR East',interval:90,off:22,startH:6,endH:20,
    stops:[['NGT',0],['MRK2',48],['TSR2',115],['SKT',135],['AKT',220]]},
  {id:'jr_tsugaru',name:'Limited Express Tsugaru (Akita–Aomori)',agency:'JR East',interval:120,off:15,startH:6,endH:20,
    stops:[['AKT',0],['HRS',128],['SAM',158],['AOM',166]]},
  {id:'jr_nanao',name:'Limited Express Noto Kagaribi (Kanazawa–Nanao)',agency:'JR West',interval:60,off:30,startH:6,endH:21,
    stops:[['KNZ',0],['NNW',56]]},
  {id:'jr_banetsu',name:'JR Ban-etsu West Rapid',agency:'JR East',interval:60,off:15,startH:6,endH:21,
    stops:[['KRYM',0],['AZW',65],['NGT',215]]},
  {id:'jr_senseki',name:'JR Senseki-Tohoku Line Rapid',agency:'JR East',interval:40,off:10,startH:6,endH:22,
    stops:[['SDJ',0],['ISH2',52],['KSN',165]]},
  {id:'odakyu_rom',name:'Odakyu Romancecar / Rapid Express',agency:'Odakyu Electric Railway',interval:15,off:0,startH:5,endH:23,
    stops:[['SHJ',0],['MCD',32],['ODW',72]]},
  {id:'keio_exp',name:'Keio Special Express',agency:'Keio Corporation',interval:12,off:4,startH:5,endH:23,
    stops:[['SHJ',0],['HCJ',40]]},
  {id:'tokyu_toy',name:'Tokyu Toyoko / Minatomirai Express',agency:'Tokyu Railways',interval:10,off:3,startH:5,endH:23,
    stops:[['SBY',0],['YKH',27]]},
  {id:'tx_rapid',name:'Tsukuba Express Rapid',agency:'MIR Tsukuba Express',interval:15,off:0,startH:5,endH:23,
    stops:[['AKB',0],['KTS',10],['TSK',45]]},
  {id:'tobu_spacia',name:'Tobu Spacia X (Asakusa–Nikko)',agency:'Tobu Railway',interval:60,off:0,startH:6,endH:21,
    stops:[['ASK',0],['KTS',11],['NKK',110]]},
  {id:'seibu_lav',name:'Seibu Laview / Express',agency:'Seibu Railway',interval:15,off:5,startH:5,endH:23,
    stops:[['IKB',0],['TKR',24],['KWG',45]]},
  {id:'jr_shonan',name:'JR Shonan-Shinjuku / Yokosuka Rapid',agency:'JR East',interval:15,off:7,startH:5,endH:23,
    stops:[['SHJ',0],['SBY',6],['YKH',32],['KMK',55],['YKS',67]]},
  {id:'jr_sobu',name:'JR Sobu / Uchibo Rapid',agency:'JR East',interval:20,off:6,startH:5,endH:23,
    stops:[['TYO',0],['FNB',24],['CHB',39],['KSR',75],['TSB',130]]},
  {id:'yui_rail',name:'Okinawa Yui Rail Monorail',agency:'Okinawa Urban Monorail',interval:10,off:2,startH:6,endH:23,
    stops:[['NHAP',0],['NAH',13],['SHR',27],['TDC',37]]}
];

function publishedJpRailNear(ll,fromMs){
  const nearbyCodes=new Set();
  for(const s of JP_STATIONS)if(km(ll,s.ll)<=1.8)nearbyCodes.add(s.c);
  if(!nearbyCodes.size)return[];
  const jstOff=9*3600000;
  const baseDay=new Date(fromMs+jstOff);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime()-jstOff, out=[];
  for(const cor of JP_RAIL_CORRIDORS){
    for(const dir of [1,-1]){
      const seq=dir===1?cor.stops:[...cor.stops].reverse().map(([c,m],_,arr)=>[c,arr[0][1]-m]);
      const idx=seq.findIndex(([c])=>nearbyCodes.has(c));
      if(idx<0||idx>=seq.length-1)continue;
      const [originCode, origOff]=seq[idx];
      const originSt=JP_ST_MAP[originCode];if(!originSt)continue;
      const endSt=JP_ST_MAP[seq.at(-1)[0]];if(!endSt)continue;
      // Pick up to 2 upcoming departures PER corridor PER direction so NO corridor ever starves another!
      let pickedForDir=0;
      const stepMin=Math.max(5,cor.interval||30), phase=cor.off||0;
      const endMin=(cor.endH||22)*60+30;
      for(let d=0;d<=1&&pickedForDir<2;d++){
        const dStart=day0+d*86400000;
        for(let tMin=(cor.startH||6)*60+phase;tMin<=endMin&&pickedForDir<2;tMin+=stepMin){
          const tripStart=dStart+tMin*60000;
          const depMs=tripStart+origOff*60000;
          if(depMs<fromMs+60000||depMs>fromMs+12*3600000)continue;
          const depIso=new Date(depMs).toISOString();
          const nextStops=[];
          for(let k=idx+1;k<seq.length;k++){
            const [sc, sm]=seq[k], st=JP_ST_MAP[sc];
            if(!st)continue;
            const arrMs=tripStart+sm*60000;
            const arrIso=new Date(arrMs).toISOString();
            nextStops.push({name:st.n,lat:st.ll[0],lon:st.ll[1],arrival:arrIso,scheduledArrival:arrIso,scheduledDeparture:k<seq.length-1?new Date(arrMs+60000).toISOString():''});
          }
          if(!nextStops.length)continue;
          out.push({
            tripId:`pub:JP:${cor.id}:${dir}:${depMs}`,
            displayName:cor.name,
            routeShortName:cor.name,
            tripShortName:'',
            shkLine:cor.shkLine||'',
            mode:cor.shkLine?'HIGHSPEED_RAIL':'RAIL',
            headsign:endSt.n,
            agencyName:cor.agency+' (Published JP)',
            realTime:false,
            place:{name:originSt.n,lat:originSt.ll[0],lon:originSt.ll[1],departure:depIso,scheduledDeparture:depIso},
            nextStops
          });
          pickedForDir++;
        }
      }
    }
  }
  out.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
  return out;
}

// Direct Browser ODPT API v4 live query (when user provides free ODPT key, or keyless public endpoint for Tokyo Toei)
const odptStationCache={loaded:false,loading:false,list:[]};
async function loadOdptStations(key){
  if(odptStationCache.loaded||odptStationCache.loading)return odptStationCache.list;
  odptStationCache.loading=true;
  try{
    const base=key?'https://api.odpt.org/api/v4/odpt:Station':'https://api-public.odpt.org/api/v4/odpt:Station';
    const url=key?`${base}?acl:consumerKey=${encodeURIComponent(key)}`:base;
    const r=await fetch(url);
    if(r.ok){
      const arr=await r.json();
      if(Array.isArray(arr)){
        odptStationCache.list=arr.filter(s=>Number.isFinite(s['geo:lat'])&&Number.isFinite(s['geo:long'])).map(s=>({
          id:s['owl:sameAs'],
          railway:s['odpt:railway'],
          title:s['odpt:stationTitle']?.en||s['dc:title']||s['owl:sameAs'].split('.').pop(),
          ll:[+s['geo:lat'],+s['geo:long']]
        }));
        odptStationCache.loaded=true;
      }
    }
  }catch{}finally{odptStationCache.loading=false}
  return odptStationCache.list;
}
async function fetchOdptDepartures(ll,fromMs){
  const key=getOdptKey();
  // Only query ODPT inside Greater Tokyo / Kanto where ODPT has rail coverage
  if(ll[0]<34.8||ll[0]>36.8||ll[1]<138.8||ll[1]>141.0)return[];
  try{
    const sts=await loadOdptStations(key);
    const near=sts.filter(s=>km(ll,s.ll)<=0.6).slice(0,3);
    if(!near.length)return[];
    const jstOff=9*3600000, nowJst=new Date(fromMs+jstOff), dow=nowJst.getUTCDay();
    const wantCal=(dow===0||dow===6)?'SaturdayHoliday':'Weekday';
    const baseDay=new Date(fromMs+jstOff);baseDay.setUTCHours(0,0,0,0);
    const day0=baseDay.getTime()-jstOff;
    const byId=new Map(sts.map(s=>[s.id,s]));
    const out=[];
    for(const st of near){
      const ep=key?'https://api.odpt.org/api/v4/odpt:StationTimetable':'https://api-public.odpt.org/api/v4/odpt:StationTimetable';
      const u=`${ep}?odpt:station=${encodeURIComponent(st.id)}${key?`&acl:consumerKey=${encodeURIComponent(key)}`:''}`;
      const r=await fetch(u);
      if(!r.ok)continue;
      const tables=await r.json();
      if(!Array.isArray(tables))continue;
      const picked=tables.filter(tb=>String(tb['odpt:calendar']||'').includes(wantCal));
      const use=picked.length?picked:tables.slice(0,2);
      for(const tb of use){
        const railName=(tb['odpt:railway']||'').split('.').pop()||'ODPT Rail';
        const objs=tb['odpt:stationTimetableObject']||[];
        for(const o of objs){
          const dt=o['odpt:departureTime'];if(!dt)continue;
          const[hh,mm]=dt.split(':').map(Number);if(!Number.isFinite(hh))continue;
          const depMs=day0+(hh*60+mm)*60000;
          if(depMs<fromMs+60000||depMs>fromMs+2*3600000)continue;
          const destIds=o['odpt:destinationStation']||[];
          const destObj=destIds.map(id=>byId.get(id)).find(Boolean);
          if(!destObj||destObj.id===st.id)continue;
          const estMin=Math.max(4,Math.round(km(st.ll,destObj.ll)/42*60));
          const arrIso=new Date(depMs+estMin*60000).toISOString();
          const depIso=new Date(depMs).toISOString();
          out.push({
            tripId:`pub:ODPT:${st.id}:${destObj.id}:${depMs}`,
            displayName:railName,
            routeShortName:railName,
            tripShortName:o['odpt:trainNumber']||'',
            headsign:destObj.title,
            agencyName:'ODPT Live',
            realTime:false,
            place:{name:st.title,lat:st.ll[0],lon:st.ll[1],departure:depIso,scheduledDeparture:depIso},
            nextStops:[{name:destObj.title,lat:destObj.ll[0],lon:destObj.ll[1],arrival:arrIso,scheduledArrival:arrIso}]
          });
          if(out.length>=16)break;
        }
      }
    }
    out.sort((a,b)=>Date.parse(a.place.departure)-Date.parse(b.place.departure));
    return out.slice(0,12);
  }catch{return[]}
}

// Published Japanese ferry departures (JST -> UTC epoch ms)
function publishedJpFerriesNear(ll,fromMs,exactPortCode){
  const originCodes=new Set();
  if(exactPortCode&&JP_PORT_MAP[exactPortCode]){
    originCodes.add(exactPortCode);
  }else{
    for(const pt of JP_PORTS)if(km(ll,pt.ll)<=5)originCodes.add(pt.c);
  }
  if(!originCodes.size)return[];
  const jstOff=9*3600000;
  const baseDay=new Date(fromMs+jstOff);baseDay.setUTCHours(0,0,0,0);
  const day0=baseDay.getTime()-jstOff, out=[];
  for(const row of JP_FERRY_TIMETABLES){
    if(!originCodes.has(row.f))continue;
    const fp=JP_PORT_MAP[row.f], tp=JP_PORT_MAP[row.t];
    if(!fp||!tp)continue;
    for(let d=0;d<=3;d++){
      const dStart=day0+d*86400000, dow=new Date(baseDay.getTime()+d*86400000).getUTCDay();
      if(row.days&&!row.days.includes(dow))continue;
      for(const tStr of row.times){
        const[hh,mm]=tStr.split(':').map(Number);
        const dep=dStart+(hh*60+mm)*60000;
        if(dep<fromMs+60000)continue;
        const arr=dep+row.dur*60000;
        const osmGeom=typeof findOsmGeomBetween==='function'?findOsmGeomBetween(fp.ll,tp.ll):null;
        const geom=osmGeom||[fp.ll,...(row.via||[]),tp.ll];
        out.push({
          kind:'pub',
          id:`pub:${row.f}:${row.t}:${dep}:${row.op.replace(/\s+/g,'').slice(0,8)}`,
          fromCode:row.f,toCode:row.t,
          fromLL:fp.ll,endLL:tp.ll,
          fromName:fp.n,destName:tp.n,
          operator:row.op,durMins:row.dur,
          dep,arr,geom,
          note:row.note||'',
          srcLabel:'OpenFerry / Published JP'
        });
      }
    }
  }
  out.sort((a,b)=>a.dep-b.dep||a.destName.localeCompare(b.destName));
  return out;
}

// =========================================================================
// Japan Mode: 62 Questions Total (Large Game Values from Spreadsheet + Japan Exclusives)
// Matching (17) + Measuring (13) + Thermometer (4) + Radar (10) + Tentacles (8) + Photo (10) = 62
// =========================================================================
const JP_CATS={
  Matching:['Is your nearest … the same as mine? Yes or no.',5,3,1],
  Measuring:['Compared to me, are you closer to or further from …?',5,3,1],
  Thermometer:['I just travelled (at least) … Am I hotter or colder?',5,2,1],
  Radar:['Are you within … of me? Yes or no.',5,2,1],
  Tentacle:['Of all the … within range of me, which are you closest to?',5,4,2],
  Photo:['Send me a photo of … (Large Game: 20 min)',20,1,1]
};

const JP_Q=[];
const JP_RULE={};
function initJapanQuestions(){
  if(JP_Q.length)return;
  const addJ=(cat,label,note,ans,extra)=>{
    const id='JP:'+cat+':'+label;
    const obj={id,cat,label,note,ans,japan:true,...extra};
    JP_Q.push(obj);
    JP_RULE[id]=obj;
  };
  const ACTIVE=typeof ACTIVE_OSM!=='undefined'?ACTIVE_OSM:'["disused"!="yes"]["abandoned"!="yes"]["construction"!="yes"]';
  const jpAdmin=level=>same(async ll=>(await areas(ll,'["boundary"="administrative"]')).find(a=>a.tags?.admin_level==level)?.tags?.name||'none');

  // ---- 1. MATCHING (17 questions — Draw 3, Pick 1, 5 min) ----
  addJ('Matching','Commercial airport','Active scheduled commercial passenger airports in Japan.',
    same(async ll=>nearestJpAirport(ll).ap.c),{jpInstant:'airport'});
  addJ('Matching','High-speed train line (Shinkansen)','Japan-exclusive: Is your nearest Shinkansen line the same as mine?',
    same(async ll=>jpNearestShinkansen(ll).name),{jpInstant:'shinkansen'});
  addJ('Matching','Transit line','Ask while riding. Yes only if your train, metro, or ferry stops at the hider’s station/port.',
    async({h,ride,rideStops})=>{
      const z=G?.zone, target=z?.ll||h;
      if(!ride)return'No';
      if(Array.isArray(rideStops)&&rideStops.length){
        if(rideStops.some(pt=>km(pt,target)<=0.65))return'Yes';
      }
      if(String(ride).startsWith('osm:'))return'No';
      if(String(ride).startsWith('pub:')){
        const parts=String(ride).split(':');
        if(parts[1]==='JP'){
          const cor=JP_RAIL_CORRIDORS.find(x=>x.id===parts[2]);
          if(!cor)return'No';
          const pts=cor.stops.map(([c])=>JP_ST_MAP[c]).filter(Boolean);
          return pts.some(x=>km(x.ll,target)<=0.65)?'Yes':'No';
        }
        const pts=[JP_PORT_MAP[parts[1]],JP_PORT_MAP[parts[2]]].filter(Boolean);
        return pts.some(x=>km(x.ll,target)<=0.65)?'Yes':'No';
      }
      const stops=(await trip(ride)).flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]);
      return stops.some(x=>km([x.lat,x.lon],target)<=0.65)?'Yes':'No';
    },{riding:true,isTransitLine:true});
  addJ('Matching','Station’s name length','Nearest rail station name length (characters).',
    same(async ll=>jpStation(ll).n.length),{jpInstant:'station_len'});
  addJ('Matching','Street or path','Ends when its name changes, or at an intersection if unnamed.',
    same(async ll=>{const x=closest(ll,await osm(`way(around:300,${ll})["highway"];out geom;`));return x?x.el.tags?.name||x.el.id:'none'}));
  addJ('Matching','1st administrative division (Prefecture)','47 prefectures (To / Do / Fu / Ken — exact OSM admin_level=4 boundary).',
    same(async ll=>jpPrefectureAt(ll)),{adminLevel:4});
  addJ('Matching','Prefecture’s last letter','Japan-exclusive: Does your prefecture end with the same English letter as mine? (e.g. Yamagata/Akita/Fukushima/Niigata → “a”).',
    same(async ll=>jpPrefectureLastLetterAt(ll)),{jpInstant:'pref_last'});
  addJ('Matching','2nd administrative division (Subprefecture / District)','Subprefecture or Gun / District (admin_level=6).',
    jpAdmin(6),{adminLevel:6});
  addJ('Matching','3rd administrative division (City / Town / Village / Ward)','Shi / Machi / Mura / Tokyo Special Ward (admin_level=7).',
    jpAdmin(7),{adminLevel:7});
  addJ('Matching','4th administrative division (Ward / Chōme)','Sub-municipal ward or chōme (admin_level=8).',
    jpAdmin(8),{adminLevel:8});
  addJ('Matching','Mountain','Nearest named mountain peak.',
    same(async ll=>key(await nearest(ll,'["natural"="peak"]["name"]'+ACTIVE))),{placeLabel:'Mountain'});
  addJ('Matching','Landmass','Island landmass (Honshu, Hokkaido, Kyushu, Shikoku, Okinawa, Sado, Awaji, etc.).',
    same(async ll=>{
      try{
        const ar=await areas(ll,'["place"~"^(island|islet)$"]');
        const nm=ar.map(a=>a.tags?.['name:en']||a.tags?.name).find(Boolean);
        if(nm)return nm;
      }catch{}
      return jpLandmass(ll);
    }),{jpInstant:'landmass'});
  addJ('Matching','Park','Nearest public park.',
    same(async ll=>key(await nearest(ll,'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE))),{placeLabel:'Park'});
  addJ('Matching','Amusement park','Nearest theme / amusement park.',
    same(async ll=>key(await nearest(ll,'["tourism"="theme_park"]'+ACTIVE))),{placeLabel:'Amusement park'});
  addJ('Matching','Museum','Nearest museum.',
    same(async ll=>key(await nearest(ll,'["tourism"="museum"]'+ACTIVE))),{placeLabel:'Museum'});
  addJ('Matching','Hospital','Nearest hospital.',
    same(async ll=>key(await nearest(ll,'["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE))),{placeLabel:'Hospital'});
  addJ('Matching','Library','Nearest public library.',
    same(async ll=>key(await nearest(ll,'["amenity"="library"]'+ACTIVE))),{placeLabel:'Library'});

  // ---- 2. MEASURING (13 questions — Draw 3, Pick 1, 5 min) ----
  addJ('Measuring','Commercial airport','Active scheduled commercial passenger airports in Japan.',
    closer(async ll=>nearestJpAirport(ll).d),{jpInstant:'airport_meas'});
  addJ('Measuring','High-speed train line (Shinkansen)','Distance to nearest Shinkansen track.',
    closer(async ll=>jpNearestShinkansen(ll).d),{jpInstant:'shinkansen_meas'});
  addJ('Measuring','Rail station','Nearest active railway, metro, or tram station.',
    closer(async ll=>{try{return(await nearest(ll,MEAS_LINES['Rail station'])).d}catch{return km(ll,jpStation(ll).ll)}}),{measLabel:'Rail station'});
  addJ('Measuring','1st administrative border (Prefecture)','Distance to nearest prefecture border (admin_level=4).',
    border(4),{jpAdminBorder:4});
  addJ('Measuring','2nd administrative border (District / City)','Distance to nearest subprefecture/district border (admin_level=6).',
    border(6),{jpAdminBorder:6});
  addJ('Measuring','Sea level','Compares altitude above sea level (Open-Meteo elevation).',
    async({h,s})=>{const j=await json(`https://api.open-meteo.com/v1/elevation?latitude=${h[0]},${s[0]}&longitude=${h[1]},${s[1]}`);return Math.abs(j.elevation[0])<Math.abs(j.elevation[1])?'Closer':'Further'});
  addJ('Measuring','Body of water','Any named lake, river, or canal.',
    closer(async ll=>(await nearest(ll,MEAS_LINES['Body of water'],'geom','way')).d),{measLabel:'Body of water'});
  addJ('Measuring','Coastline','Distance to Japanese ocean coastline.',
    closer(async ll=>distToLines(ll,JP_COAST_LINES)),{jpInstant:'coastline'});
  addJ('Measuring','Mountain','Distance to nearest named mountain peak.',
    closer(async ll=>(await nearest(ll,'["natural"="peak"]["name"]'+ACTIVE)).d),{measFilter:'["natural"="peak"]["name"]'+ACTIVE});
  addJ('Measuring','Park','Distance to nearest public park.',
    closer(async ll=>(await nearest(ll,'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE)).d),{measFilter:'["leisure"="park"]["access"!~"^(private|no)$"]'+ACTIVE});
  addJ('Measuring','Amusement park','Distance to nearest amusement / theme park.',
    closer(async ll=>(await nearest(ll,'["tourism"="theme_park"]'+ACTIVE)).d),{measFilter:'["tourism"="theme_park"]'+ACTIVE});
  addJ('Measuring','Zoo','Distance to nearest zoo.',
    closer(async ll=>(await nearest(ll,'["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE)).d),{measFilter:'["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE});
  addJ('Measuring','Aquarium','Distance to nearest aquarium.',
    closer(async ll=>(await nearest(ll,'["tourism"="aquarium"]'+ACTIVE)).d),{measFilter:'["tourism"="aquarium"]'+ACTIVE});

  // ---- 3. THERMOMETER (4 questions — Exact Large Game values from spreadsheet) ----
  for(const[m,lbl]of[[0.805,'0.5 mi (805 m)'],[4.828,'3 mi (4.8 km)'],[16.093,'10 mi (16 km)'],[80.467,'50 mi (80 km)']])
    addJ('Thermometer',lbl,'Travel this far in a straight line, then ask hotter or colder.',null,{m,isTherm:true});

  // ---- 4. RADAR (10 questions — Exact Large Game values from spreadsheet) ----
  for(const[r,lbl]of[[0.402,'0.25 mi (402 m)'],[0.805,'0.5 mi (805 m)'],[1.609,'1 mi (1.6 km)'],[4.828,'3 mi (4.8 km)'],[8.047,'5 mi (8 km)'],[16.093,'10 mi (16 km)'],[40.234,'25 mi (40 km)'],[80.467,'50 mi (80.5 km)'],[160.934,'100 mi (160.9 km)']])
    addJ('Radar',lbl,'Checks the hider’s exact spot.',null,{r,isRadar:true});
  addJ('Radar','Choose','Any distance you like (km).',null,{r:0,isRadar:true});

  // ---- 5. TENTACLES (8 questions — Exact Large Game values + Japan Metro Lines 15 mi) ----
  const jpTents=[
    ['Museums',1.609,'1 mi (1.6 km)','["tourism"="museum"]'+ACTIVE],
    ['Libraries',1.609,'1 mi (1.6 km)','["amenity"="library"]'+ACTIVE],
    ['Movie theatres',1.609,'1 mi (1.6 km)','["amenity"="cinema"]'+ACTIVE],
    ['Hospitals',1.609,'1 mi (1.6 km)','["amenity"="hospital"]["healthcare"!="veterinary"]'+ACTIVE],
    ['Metro lines',24.14,'15 mi (24.1 km)','["route"~"^(subway|light_rail|monorail)$"]'],
    ['Zoos',24.14,'15 mi (24.1 km)','["tourism"="zoo"]["zoo"!~"^(enclosure|aviary|birds)$"]'+ACTIVE],
    ['Aquariums',24.14,'15 mi (24.1 km)','["tourism"="aquarium"]'+ACTIVE],
    ['Amusement parks',24.14,'15 mi (24.1 km)','["tourism"="theme_park"]'+ACTIVE]
  ];
  for(const[label,range,rLbl,filter]of jpTents){
    const metro=label==='Metro lines';
    addJ('Tentacle',`${label} within ${rLbl}`,'Both players must be within range (Draw 4, Pick 2).',
      async({h,s})=>{
        if(km(h,s)>range)return'Not within range';
        let els=[];
        try{
          els=await osm(`${metro?'rel':'nwr'}(around:${Math.round(range*1000)},${s})${filter};out ${metro?'geom':'center'};`);
        }catch(e){
          if(metro)els=await osm(`way(around:${Math.round(range*1000)},${s})["railway"~"^(subway|light_rail|monorail)$"]["name"];out center;`);
          else throw e;
        }
        const x=closest(h,els);
        return x?(x.el.tags?.['name:en']||x.el.tags?.name||'an unnamed one').split(':')[0]:'None in range';
      },{isTentacle:!metro,tentRange:range,tentFilter:filter});
  }

  // ---- 6. PHOTOS (10 questions — Large Game: 20 min, Draw 1, Street View + Japan Exclusives) ----
  [
    ['A Tree','Must include the entire tree (Street View).'],
    ['Widest Street','Must include both sides of the street (Street View).'],
    ['Tallest structure in your sightline','Top and both sides, top in the upper 1/3rd of frame (Street View).'],
    ['Any building visible from station','Directly outside station entrance: roof, both sides, top in upper 1/3rd (Street View).'],
    ['Tallest building visible from station','Outside station entrance (not the station itself): roof, both sides, top in upper 1/3rd (Street View).'],
    ['Trace Nearest Street / Path','Intersection to intersection, north up (auto-generated in-game or upload).',{trace:'street'}],
    ['Two Buildings','5×5 ft section with 3 distinct elements (Street View).'],
    ['Place of Worship (Shrine / Temple / Church)','Clear exterior section with 3 distinct elements (Street View).'],
    ['1/2 Mile (800 m) of streets traced','Large Only: continuous, 5 turns, no doubling back, N–S oriented (auto-generated in-game or upload).',{trace:'800m'}],
    ['Tallest mountain visible from station','Japan-specific & Large Only: max 3× zoom, peak in top 1/3rd of frame (Street View).']
  ].forEach(([label,note,extra])=>addJ('Photo',label,note,null,{isPhoto:true,...extra}));
}

// =========================================================================
// Japan Mode: 100-Card Large Game Deck (55 Time Bonuses + 21 Power Ups + 24 Curses)
// =========================================================================
const JP_CURSES=[
  // Japan-Exclusive Season 12 Curses (2)
  ['Census Taker',{free:1,off:1},'Seekers must visit a town or city hall within 1 mi (1.6 km) and estimate that municipality’s population within 25% — missing gives Hider +30 min bonus.',{block:'ask',census:1}],
  ['Frozen Dot',{farFromHider:16},'Hider places a pin at least 1,000 ft (305 m) from Seekers. In exactly 15 min, if Seekers are within 250 ft (76 m) of that pin, they are frozen for 30 min.',{frozenDot:1}],
  // Movement & Navigation Curses (Large Game values)
  ['Jammed Door',{cards:2},'For 3 hours, roll 2 dice before boarding any train, metro, ferry, or bus; under 7 blocks boarding for 15 min.',{mins:180}],
  ['Gambler’s Feet',{die:[2,4,6]},'For 1 hour, roll 1 die before walking; caps each walk to 50 m × roll.',{mins:60}],
  ['Right Turn',{curse:1,cards:1},'For 1 hour, Seekers can only turn right at street intersections (180° allowed at dead ends).',{mins:60,rightTurn:1}],
  ['Bridge Troll',{farFromHider:48},'Seekers must ask their next question from under / within 80 m of a mapped bridge.',{block:'ask',bridge:1}],
  ['Urban Explorer',{cards:2},'For the rest of the run, Seekers cannot ask questions while on transit or within 150 m of a transit station.',{urban:1}],
  ['U-Turn',{wrongWay:1},'Seekers must disembark their current transit at the very next stop (served by transit within 1 hour).',{uturn:1}],
  // Question & Deck Interference Curses
  ['Drained Brain',{hand:1},'Permanently ban 3 seeker questions from different categories.',{ban:1}],
  ['Spotty Memory',{bonus:1},'Blocks 1 random question category after every prompt via die roll.',{spotty:1}],
  ['Ransom Note',{cards:1},'Before asking their next question, Seekers must unscramble a 6-letter Japanese transit word (3 min wait after 3 misses).',{block:'ask',jpRansom:1}],
  ['Overflowing Chalice',{cards:1},'For the next 3 questions Seekers ask, Hider draws 1 extra card (still keeps normal amount).',{chalice:3}],
  // Errand & Mini-Game Curses (all browser-enforced for online play!)
  ['Hidden Hangman',{cards:2},'Beat the Hider at 5-letter Hangman before moving/boarding or asking (7 wrong = 10 min wait; clears after 3 losses).',{block:'both',hangman:1}],
  ['Unguided Tourist',{off:1},'Hider picks a spot within 500 m and sends a Street View photo; walk within 40 m of it before boarding or asking.',{block:'both',tourist:1}],
  ['Mediocre Travel Agent',{off:1},'Hider picks a spot within 0.5 mi (800 m), further from Hider; walk within 50 m and stay 10 min before asking.',{block:'ask',mta:1}],
  ['Endless Tumble',{die:[5,6]},'Roll a die and land a 5 or 6 before asking (3 min cooldown on miss).',{block:'ask',tumble:1}],
  ['Lemon Phylactery',{power:1},'Seekers must verify within 100 m of a convenience store or supermarket before asking (or drop lemon for +60 min Hider bonus).',{block:'ask',osmCurse:{filter:'["shop"~"^(convenience|supermarket|greengrocer)$"]',rad:100,label:'convenience store or supermarket'},lemonDrop:60}],
  ['Impressionable Consumer',{free:1},'Seekers must travel ≥ 30 m (100 ft) and verify within 100 m of a mapped shop, mall, or vending machine before asking.',{block:'ask',osmCurse:{filter:'[~"^(shop|amenity)$"~"^(convenience|department_store|mall|vending_machine|supermarket)$"]',rad:100,minTravelKm:0.03,label:'shop, mall, or vending machine'}}],
  ['Distant Cuisine',{off:1},'Seekers must travel to and verify within 100 m of a mapped restaurant, café, or fast food venue before asking.',{block:'ask',osmCurse:{filter:'["amenity"~"^(restaurant|cafe|fast_food)$"]',rad:100,label:'restaurant or café'}}],
  ['Cairn',{cards:1},'Seekers must verify within 150 m of a mapped park, shrine, temple, or natural viewpoint before asking.',{block:'ask',osmCurse:{filter:'[~"^(leisure|tourism|amenity|natural)$"~"^(park|viewpoint|place_of_worship|peak|wood)$"]',rad:150,label:'park, shrine, temple, or viewpoint'}}],
  ['Luxury Car',{cards:1},'Seekers must verify within 150 m of a mapped hotel, car dealership, or parking facility before asking.',{block:'ask',osmCurse:{filter:'[~"^(tourism|shop|amenity)$"~"^(hotel|car|parking)$"]',rad:150,label:'hotel, car dealership, or parking'}}],
  ['Bird Guide',{cards:1},'Seekers must verify within 150 m of a mapped park, garden, or body of water before asking.',{block:'ask',osmCurse:{filter:'[~"^(leisure|natural|waterway)$"~"^(park|garden|water|river|stream)$"]',rad:150,label:'park, garden, or body of water'}}],
  ['Zoologist',{cards:1},'Seekers must verify within 150 m of a mapped zoo, aquarium, park, or nature reserve before asking.',{block:'ask',osmCurse:{filter:'[~"^(tourism|leisure|natural)$"~"^(zoo|aquarium|park|nature_reserve|wood|water)$"]',rad:150,label:'zoo, aquarium, park, or nature reserve'}}],
  ['Water Weight',{nearWater:300},'For the rest of the run until cleared, walking speed is 3.0 km/h; verify within 100 m of a shop/vending machine to acquire 2 L of water (or drop for +30 min bonus).',{block:'ask',slowWalk:3.0,osmCurse:{filter:'[~"^(shop|amenity)$"~"^(convenience|supermarket|vending_machine|drinking_water)$"]',rad:100,label:'konbini, supermarket, or vending machine'},lemonDrop:30}]
];

const JP_RANSOM_WORDS=['NOZOMI','HIKARI','KODAMA','MIZUHO','SAKURA','KAMOME','HOKUTO','HARUKA','TOHOKU','KANSAI','NAGOYA','SENDAI','HAKATA','NARITA','HANEDA','AOMORI','TOYAMA','NAGANO','MATSUE','SHINJO','ODAKYU','HANKYU','NANKAI','KYUSHU','HONSHU'];

function newJpDeck(){
  const d=[], add=(n,c)=>{while(n--)d.push({...c})};
  // Exact 55 Time Bonuses (Large Game values from spreadsheet: 25×5m, 15×10m, 10×15m, 3×20m, 2×30m)
  for(const[n,v]of[[25,5],[15,10],[10,15],[3,20],[2,30]])add(n,{k:'bonus',v});
  // Exact 21 Power Ups from spreadsheet
  add(4,{k:'random'});add(4,{k:'veto'});add(2,{k:'dup'});add(1,{k:'move'});
  add(4,{k:'swap',v:1});add(4,{k:'swap',v:2});add(2,{k:'expand',v:1});
  // Exact 24 Japan Curses
  JP_CURSES.forEach(c=>add(1,{k:'curse',v:c[0]}));
  return shuffle(d);
}

// =========================================================================
// Japan-Exclusive Curse Actions: Census Taker & Frozen Dot
// =========================================================================
async function verifyCensusTaker(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.census)return;
  const sp=where(G.p.S);
  try{
    const els=await osm(`nwr(around:160,${sp[0]},${sp[1]})[~"^(amenity|office|building)$"~"^(townhall|government|civic)$"];out tags center;`);
    if(!els?.length){
      window.alert('No mapped town hall / city hall / municipal office (市役所 / 区役所 / 町役場) found within 160 m of your position. Walk to the nearest town/city hall (or use Forfeit +30 min if none is nearby).');
      return;
    }
    const hall=els[0], hallName=hall.tags?.['name:en']||hall.tags?.name||'Town / City Hall';
    // Look up real municipality population from OSM administrative boundary tags (fallback to prefecture/estimated city pop)
    let pop=Number(hall.tags?.population)||0, muniName=hallName;
    try{
      const ar=await areas(sp,'["boundary"="administrative"]');
      const muni=ar.find(a=>a.tags?.admin_level==='7'&&Number(a.tags?.population)>0)
        ||ar.find(a=>a.tags?.admin_level==='8'&&Number(a.tags?.population)>0)
        ||ar.find(a=>a.tags?.admin_level==='4'&&Number(a.tags?.population)>0);
      if(muni){
        pop=Number(muni.tags.population);
        muniName=muni.tags['name:en']||muni.tags.name||muniName;
      }
    }catch{}
    if(!pop){
      const pref=JP_PREFECTURES.find(p=>p.n===jpPrefectureFast(sp));
      pop=pref?Math.round(pref.pop/12):150000;
      muniName=jpPrefectureFast(sp)+' municipality';
    }
    const raw=window.prompt(`Census Taker verified at ${hallName}!\n\nEstimate the population of ${muniName} (must be within ±25% to avoid giving the Hider +30 min bonus):`);
    if(raw===null)return;
    const guess=Number(String(raw).replace(/[,\s_]/g,''));
    if(!Number.isFinite(guess)||guess<=0){window.alert('Enter a valid positive number.');return}
    const errPct=Math.abs(guess-pop)/pop;
    const ok=errPct<=0.25;
    const cid=c.cid||c.name;
    if(ok){
      seekerCurseOp(cid,op=>{op.cleared=true;op.censusResult='hit'},
        `Census Taker (${muniName}): Seeker estimated ${guess.toLocaleString()} vs actual ${pop.toLocaleString()} (within ${(errPct*100).toFixed(1)}%) — curse cleared!`);
    }else{
      seekerCurseOp(cid,op=>{op.cleared=true;op.censusResult='miss';op.addBonusMins=30},
        `Census Taker (${muniName}): Seeker estimated ${guess.toLocaleString()} vs actual ${pop.toLocaleString()} (off by ${(errPct*100).toFixed(1)}%) — Hider gains +30 min bonus!`);
    }
  }catch(e){window.alert('Could not verify town hall right now ('+e.message+'). Try again shortly.')}
}

function confirmFrozenDotCast(){
  if(ROLE!=='H'||!G?.frozenDotPick?.spot)return;
  const pk=G.frozenDotPick, now=nowMs(), cid='fd'+utcNow().toString(36)+Math.random().toString(36).slice(2,5);
  G.curses.push({
    cid,name:'Frozen Dot',
    text:'A Frozen Dot pin was placed on your map! In 15 minutes, if you are within 250 ft (76 m) of that pin, you will be frozen in place for 30 minutes.',
    frozenDot:1,target:pk.spot,checkAt:now+15*60000,frozenUntil:0
  });
  G.frozenDotPick=null;
  log(`Hider casts the Curse of the Frozen Dot (checks at ${uk(now+15*60000)}).`);
  save();render(true);
}
function cancelFrozenDotCast(){
  if(ROLE!=='H'||!G?.frozenDotPick)return;
  returnDiscardedCurse('Frozen Dot');
  G.frozenDotPick=null;
  save();render(true);
}
function dropLemonOrWater(idx){
  if(ROLE!=='S'||G?.paused||G?.pausing)return;
  const c=G.curses[idx];if(!c?.lemonDrop&&!c?.census)return;
  const mins=c.lemonDrop||30;
  if(!window.confirm(`Clear ${c.name} immediately by granting the Hider +${mins} minutes of bonus hiding time?`))return;
  seekerCurseOp(c.cid||c.name,op=>{op.cleared=true;op.addBonusMins=mins},
    `${c.name}: Seeker forfeited — Hider gains +${mins} min bonus!`);
}
