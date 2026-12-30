const map=L.map('map',{zoomSnap:.25}).setView([54.7,-4.3],5.5);
const allPorts=L.layerGroup();
// Dedicated z-index panes: basePane (150) < tilePane/rail (200) < shadePane (350) < overlayPane/markers (400+)
const basePane=map.createPane('basePane');
basePane.style.zIndex=150;
const shadePane=map.createPane('shadePane');
shadePane.style.zIndex=350;
shadePane.style.pointerEvents='none';

const warn=L.control({position:'bottomleft'});
warn.onAdd=()=>{const d=L.DomUtil.create('div','alert warn');d.textContent=window.self!==window.top?'This preview can’t load the map. Download the file and open it in your browser.':'The base map has not loaded. Check your internet connection and use an up-to-date browser.';return d};
function mapLayers(){
const osm=()=>L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{pane:'basePane',maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© OpenStreetMap contributors'});
const bold=L.layerGroup().addTo(map), bases={};
// Rail lines drawn from the vector base data, so they show even if the rail tile server refuses us
function highlight(m){
  if(!m.getLayer('hl')){
    const source=Object.entries(m.getStyle().sources).find(([,v])=>v.type==='vector')?.[0];
    if(!source)return;
    m.addLayer({id:'hl',type:'line',source,'source-layer':'transportation',
      filter:['in',['get','class'],['literal',['rail','transit']]],
      paint:{'line-color':['case',['has','service'],'#555555',['==',['get','subclass'],'rail'],'#ff8100',['==',['get','subclass'],'subway'],'#0300c3',['==',['get','subclass'],'tram'],'#d33eb5','#00a814'],
        'line-width':['interpolate',['linear'],['zoom'],6,1.5,11,3,16,6]}},
      m.getStyle().layers.find(l=>l.type==='symbol')?.id);
  }
  m.setLayoutProperty('hl','visibility',map.hasLayer(bold)?'visible':'none');
}
let loaded=false;
if(window.maplibregl&&L.maplibreGL){
  for(const[label,style]of[['Light grey','positron'],['Streets','bright'],['Detailed','liberty'],['Dark','dark']]){
    const layer=bases[label]=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/'+style,pane:'basePane'});
    layer.on('add',()=>{
      // Guarantee the WebGL container sits inside basePane (below rail tiles & map shading)
      const glEl=layer._glContainer||layer.getContainer?.();
      if(glEl&&glEl.parentNode!==basePane)basePane.appendChild(glEl);
      const m=layer.getMaplibreMap(), go=()=>{loaded=true;warn.remove();highlight(m)};
      m.loaded()?go():m.once('load',go);
    });
  }
  map.attributionControl.addAttribution('<a href="https://openfreemap.org">OpenFreeMap</a> © OpenMapTiles, data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
  setTimeout(()=>{if(!loaded)warn.addTo(map)},10000);
}
if(location.protocol!=='file:'||!bases['Light grey'])bases['OpenStreetMap standard']=osm();
const first=bases['Light grey']||bases['OpenStreetMap standard'];
try{first.addTo(map)}catch(e){
  if(first.getEvents)map.off(first.getEvents(),first);
  delete bases['Light grey'];delete bases.Streets;delete bases.Detailed;delete bases.Dark;
  (bases['OpenStreetMap standard']=osm()).addTo(map);warn.addTo(map);
}
bold.on('add remove',()=>Object.values(bases).forEach(l=>{const m=map.hasLayer(l)&&l.getMaplibreMap?.();if(m&&m.getLayer('hl'))highlight(m)}));
const rails={};
for(const[label,id]of[['Infrastructure','standard'],['Max speeds','maxspeed'],['Signals','signals'],['Electrification','electrification'],['Track gauge','gauge']])
  rails['Rail: '+label]=L.tileLayer(`https://tiles.openrailwaymap.org/${id}/{z}/{x}/{y}.png`,{maxZoom:19,zIndex:5,referrerPolicy:'strict-origin-when-cross-origin',attribution:'<a href="https://www.openrailwaymap.org/">OpenRailwayMap</a> CC-BY-SA 2.0'});
rails['No rail tiles']=L.layerGroup();
rails['Rail: Infrastructure'].addTo(map);
const tagControl=(ctl,label)=>{
  const a=ctl.getContainer().querySelector('.leaflet-control-layers-toggle');
  if(a){a.textContent=label;a.title=label+' layers';a.setAttribute('aria-label',label+' layers')}
};
tagControl(L.control.layers(bases,{},{collapsed:true}).addTo(map),'Map');
tagControl(L.control.layers(rails,{'Bold lines (zoom in)':bold,'Ferry ports & abroad hubs':allPorts},{collapsed:true}).addTo(map),'Rail');
L.control.scale({imperial:false}).addTo(map);
}
Object.values(S).forEach(s=>L.circleMarker(s.ll,{radius:5,bubblingMouseEvents:false,color:'#1d2024',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${s.n} (${s.c})`).on('click',()=>stationMenu(STATIONS.find(x=>x.c===s.c))).addTo(map));
// every station, drawn once zoomed in
const canvas=L.canvas(), allStations=L.layerGroup(STATIONS.map(x=>L.circleMarker(x.ll,{renderer:canvas,radius:4,bubblingMouseEvents:false,color:'#c8102e',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${x.n} (${x.c})`).on('click',()=>stationMenu(x))));
if(typeof PORTS!=='undefined')PORTS.forEach(x=>{
  const ukPort=typeof inUK==='function'?inUK(x.ll):(x.k==='England'||x.k==='Scotland'||x.k==='Wales'||x.k==='Northern Ireland');
  L.circleMarker(x.ll,{radius:5,bubblingMouseEvents:false,color:ukPort?'#1d6fa5':'#62666c',weight:2,fillColor:ukPort?'#e6f4ff':'#ecebe5',fillOpacity:1})
    .bindTooltip(ukPort?`${x.n} (UK ferry port)`:`${x.n} (Transit ferry port — outside UK, cannot hide)`)
    .on('click',()=>portMenu(x)).addTo(allPorts);
});
if(typeof TRANSIT_HUBS!=='undefined')TRANSIT_HUBS.forEach(x=>L.circleMarker(x.ll,{radius:4,bubblingMouseEvents:false,color:'#62666c',weight:2,fillColor:'#fff',fillOpacity:1})
  .bindTooltip(`${x.n} (Transit rail hub — outside UK, cannot hide)`)
  .on('click',()=>stationMenu(x)).addTo(allPorts));
allPorts.addTo(map);
const showStations=()=>map.getZoom()>=9?allStations.addTo(map):allStations.remove();
map.on('zoomend',showStations);
