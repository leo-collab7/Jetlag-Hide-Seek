const map=L.map('map',{zoomSnap:.25}).setView([54.7,-4.3],5.5);
const allPorts=L.layerGroup();
let syncRasterBorder=()=>{};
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
const bold=L.layerGroup().addTo(map), boldBorders=L.layerGroup().addTo(map), bases={};
const chRasterBorder=(typeof CH_BORDER_POLY!=='undefined')?L.polyline(CH_BORDER_POLY.map(([lon,lat])=>[lat,lon]),{color:'#111418',weight:3,opacity:.9,interactive:false}):null;
// Rail lines & high-contrast country/canton borders drawn from vector base data
function highlight(m,isDark){
  const style=m.getStyle?.();
  if(!style)return;
  const source=Object.entries(style.sources||{}).find(([,v])=>v.type==='vector')?.[0];
  if(!source)return;
  const beforeSym=(style.layers||[]).find(l=>l.type==='symbol')?.id;
  if(!m.getLayer('hl')){
    m.addLayer({id:'hl',type:'line',source,'source-layer':'transportation',
      filter:['in',['get','class'],['literal',['rail','transit']]],
      paint:{'line-color':['case',['has','service'],'#555555',['==',['get','subclass'],'rail'],'#ff8100',['==',['get','subclass'],'subway'],'#0300c3',['==',['get','subclass'],'tram'],'#d33eb5','#00a814'],
        'line-width':['interpolate',['linear'],['zoom'],6,1.5,11,3,16,6]}},
      beforeSym);
  }
  if(!m.getLayer('hl-bdr-4')){
    // Darker sub-national borders (Swiss cantons, UK nations, etc.)
    m.addLayer({id:'hl-bdr-4',type:'line',source,'source-layer':'boundary',
      filter:['all',['==',['get','admin_level'],4],['!=',['get','maritime'],1]],
      layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':isDark?'#b8c4d4':'#2d3540',
        'line-opacity':0.82,
        'line-dasharray':[4,2.5],
        'line-width':['interpolate',['linear'],['zoom'],5,0.9,8,1.5,11,2.1,15,2.7]}},
      beforeSym);
    // Subtle contrast halo under international borders so Swiss borders stay crisp over lakes, relief & rail
    m.addLayer({id:'hl-bdr-2-halo',type:'line',source,'source-layer':'boundary',
      filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],
      layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':isDark?'#0d1117':'#ffffff',
        'line-opacity':0.75,
        'line-width':['interpolate',['linear'],['zoom'],4,3.4,7,4.6,10,5.8,14,7.2]}},
      beforeSym);
    // Bold dark international / national borders
    m.addLayer({id:'hl-bdr-2',type:'line',source,'source-layer':'boundary',
      filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],
      layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':isDark?'#f8fafc':'#111418',
        'line-opacity':0.96,
        'line-width':['interpolate',['linear'],['zoom'],4,1.9,7,2.8,10,3.6,14,4.6]}},
      beforeSym);
  }
  const railVis=map.hasLayer(bold)?'visible':'none';
  const bdrVis=map.hasLayer(boldBorders)?'visible':'none';
  m.setLayoutProperty('hl','visibility',railVis);
  for(const id of ['hl-bdr-4','hl-bdr-2-halo','hl-bdr-2'])if(m.getLayer(id))m.setLayoutProperty(id,'visibility',bdrVis);
}
let loaded=false;
if(window.maplibregl&&L.maplibreGL){
  for(const[label,style]of[['Light grey','positron'],['Streets','bright'],['Detailed','liberty'],['Dark','dark']]){
    const isDark=style==='dark';
    const layer=bases[label]=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/'+style,pane:'basePane'});
    layer._isDarkStyle=isDark;
    layer.on('add',()=>{
      // Guarantee the WebGL container sits inside basePane (below rail tiles & map shading)
      const glEl=layer._glContainer||layer.getContainer?.();
      if(glEl&&glEl.parentNode!==basePane)basePane.appendChild(glEl);
      const m=layer.getMaplibreMap(), go=()=>{loaded=true;warn.remove();highlight(m,isDark)};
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
syncRasterBorder=()=>{
  if(!chRasterBorder)return;
  const onOsm=bases['OpenStreetMap standard']&&map.hasLayer(bases['OpenStreetMap standard']);
  const show=!!(onOsm&&map.hasLayer(boldBorders)&&typeof isCH==='function'&&isCH());
  if(show)chRasterBorder.addTo(map);else chRasterBorder.remove();
};
const refreshVectorOverlays=()=>Object.values(bases).forEach(l=>{const m=map.hasLayer(l)&&l.getMaplibreMap?.();if(m&&m.isStyleLoaded?.())highlight(m,!!l._isDarkStyle)});
bold.on('add remove',refreshVectorOverlays);
boldBorders.on('add remove',()=>{refreshVectorOverlays();syncRasterBorder()});
map.on('baselayerchange',syncRasterBorder);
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
tagControl(L.control.layers(rails,{'Bold lines (zoom in)':bold,'Dark borders':boldBorders,'Ferry ports & abroad hubs':allPorts},{collapsed:true}).addTo(map),'Rail');
syncRasterBorder();
L.control.scale({imperial:false}).addTo(map);
}
const canvas=L.canvas();
const gbHubsLayer=L.layerGroup(Object.values(S).map(s=>L.circleMarker(s.ll,{radius:5,bubblingMouseEvents:false,color:'#1d2024',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${s.n} (${s.c})`).on('click',()=>stationMenu(STATIONS.find(x=>x.c===s.c)))));
const gbAllStations=L.layerGroup(STATIONS.map(x=>L.circleMarker(x.ll,{renderer:canvas,radius:4,bubblingMouseEvents:false,color:'#c8102e',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${x.n} (${x.c})`).on('click',()=>stationMenu(x))));
const gbPortsLayer=L.layerGroup();
if(typeof PORTS!=='undefined')PORTS.forEach(x=>{
  const ukPort=typeof inUK==='function'?inUK(x.ll):(x.k==='England'||x.k==='Scotland'||x.k==='Wales'||x.k==='Northern Ireland');
  L.circleMarker(x.ll,{radius:5,bubblingMouseEvents:false,color:ukPort?'#1d6fa5':'#62666c',weight:2,fillColor:ukPort?'#e6f4ff':'#ecebe5',fillOpacity:1})
    .bindTooltip(ukPort?`${x.n} (UK ferry port)`:`${x.n} (Transit ferry port — outside UK, cannot hide)`)
    .on('click',()=>portMenu(x)).addTo(gbPortsLayer);
});
if(typeof TRANSIT_HUBS!=='undefined')TRANSIT_HUBS.forEach(x=>L.circleMarker(x.ll,{radius:4,bubblingMouseEvents:false,color:'#62666c',weight:2,fillColor:'#fff',fillOpacity:1})
  .bindTooltip(`${x.n} (Transit rail hub — outside UK, cannot hide)`)
  .on('click',()=>stationMenu(x)).addTo(gbPortsLayer));

const chHubsLayer=L.layerGroup(typeof CH_HUBS!=='undefined'?Object.values(CH_HUBS).map(s=>L.circleMarker(s.ll,{radius:5,bubblingMouseEvents:false,color:'#1d2024',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${s.n} (${s.c})`).on('click',()=>stationMenu(CH_STATIONS.find(x=>x.c===s.c)||s))):[]);
let chAllStations=L.layerGroup();
function rebuildChStationsLayer(){
  const wasOn=map.hasLayer(chAllStations);
  chAllStations.clearLayers();
  if(typeof CH_STATIONS!=='undefined'){
    for(let i=0;i<CH_STATIONS.length;i++){
      const x=CH_STATIONS[i];
      L.circleMarker(x.ll,{renderer:canvas,radius:4,bubblingMouseEvents:false,color:'#c8102e',weight:2,fillColor:'#fff',fillOpacity:1})
        .bindTooltip(x.k&&x.k!=='Switzerland'?`${x.n} (${x.k})`:x.n)
        .on('click',()=>stationMenu(x)).addTo(chAllStations);
    }
  }
  if(wasOn||(typeof isCH==='function'&&isCH()&&map.getZoom()>=9))chAllStations.addTo(map);
}
rebuildChStationsLayer();
const chPortsLayer=L.layerGroup();
if(typeof CH_PORTS!=='undefined')CH_PORTS.forEach(x=>{
  L.circleMarker(x.ll,{radius:5,bubblingMouseEvents:false,color:'#1d6fa5',weight:2,fillColor:'#e6f4ff',fillOpacity:1})
    .bindTooltip(`${x.n} (Swiss lake ferry pier)`)
    .on('click',()=>portMenu(x)).addTo(chPortsLayer);
});

const jpShinkansenLayer=L.layerGroup();
if(typeof JP_SHINKANSEN_LINES!=='undefined'){
  JP_SHINKANSEN_LINES.forEach(ln=>{
    L.polyline(ln.pts,{color:'#ffffff',weight:7,opacity:.82,interactive:false}).addTo(jpShinkansenLayer);
    L.polyline(ln.pts,{color:ln.color||'#005BAC',weight:4,opacity:.94})
      .bindTooltip(`<span class="shk-tip"><span class="shk-sw" style="background:${ln.color||'#005BAC'}"></span><b>🚅 ${ln.name}</b> · ${ln.op}</span>`,{sticky:true})
      .addTo(jpShinkansenLayer);
  });
}
const jpShinkansenStationsLayer=L.layerGroup();
if(typeof JP_SHINKANSEN_STATIONS!=='undefined'){
  JP_SHINKANSEN_STATIONS.forEach(s=>{
    const col=s.lines[0]?.color||'#005BAC';
    const isHub=typeof JP_HUBS!=='undefined'&&!!JP_HUBS[s.c];
    const lineChips=s.lines.map(ln=>`<span class="shk-badge" style="background:${ln.color}">${ln.short}</span>`).join(' ');
    L.circleMarker(s.ll,{radius:isHub?6.5:5,bubblingMouseEvents:false,color:'#ffffff',weight:2.5,fillColor:col,fillOpacity:1})
      .bindTooltip(`<b>🚅 ${s.n}</b> <span class="mut">(${s.k})</span><br>${lineChips}`)
      .on('click',()=>stationMenu(JP_STATIONS.find(x=>x.c===s.c)||s)).addTo(jpShinkansenStationsLayer);
  });
}
const jpHubsLayer=L.layerGroup(typeof JP_HUBS!=='undefined'?Object.values(JP_HUBS).filter(s=>typeof JP_SHINKANSEN_ST_BY_CODE==='undefined'||!JP_SHINKANSEN_ST_BY_CODE[s.c]).map(s=>L.circleMarker(s.ll,{radius:5,bubblingMouseEvents:false,color:'#1d2024',weight:2,fillColor:'#fff',fillOpacity:1}).bindTooltip(`${s.n} (${s.c})`).on('click',()=>stationMenu(JP_STATIONS.find(x=>x.c===s.c)||s))):[]);

// Collapsible Shinkansen Lines Color Legend (Japan mode only)
let jpShkLegendOpen=false, jpShkLegendEl=null;
const jpShkLegendCtl=L.control({position:'bottomright'});
jpShkLegendCtl.onAdd=()=>{
  jpShkLegendEl=L.DomUtil.create('div','shk-legend');
  L.DomEvent.disableClickPropagation(jpShkLegendEl);
  L.DomEvent.disableScrollPropagation(jpShkLegendEl);
  renderJpShkLegend();
  return jpShkLegendEl;
};
function renderJpShkLegend(){
  if(!jpShkLegendEl||typeof JP_SHINKANSEN_LINES==='undefined')return;
  const rows=JP_SHINKANSEN_LINES.map(ln=>`<div class="shk-leg-row"><span class="shk-sw" style="background:${ln.color}"></span><b>${ln.name.replace(' (Shinkansen)','')}</b><span class="mut">${ln.op}</span></div>`).join('');
  jpShkLegendEl.innerHTML=`<button type="button" class="shk-leg-btn">🚅 Shinkansen (${JP_SHINKANSEN_LINES.length} lines · ${JP_SHINKANSEN_STATIONS.length} stns) ${jpShkLegendOpen?'▾':'▸'}</button>${jpShkLegendOpen?`<div class="shk-leg-body">${rows}</div>`:''}`;
  jpShkLegendEl.querySelector('.shk-leg-btn').onclick=()=>{jpShkLegendOpen=!jpShkLegendOpen;renderJpShkLegend()};
}
let jpShkLegendAdded=false;
let jpAllStations=L.layerGroup();
function renderJpViewportStations(){
  jpAllStations.clearLayers();
  if(typeof JP_STATIONS==='undefined'||!(typeof isJP==='function'&&isJP()))return;
  const z=map.getZoom();
  if(z<9){jpAllStations.remove();return}
  if(!jpStGrid&&typeof rebuildJpStationGrid==='function')rebuildJpStationGrid();
  const b=map.getBounds().pad(0.15);
  const sLat=b.getSouth(), nLat=b.getNorth(), wLon=b.getWest(), eLon=b.getEast();
  const y0=Math.floor(sLat*4), y1=Math.floor(nLat*4), x0=Math.floor(wLon*4), x1=Math.floor(eLon*4);
  const maxDraw=z>=11?1200:500;
  let drawnN=0;
  for(let y=y0;y<=y1&&drawnN<maxDraw;y++){
    for(let x=x0;x<=x1&&drawnN<maxDraw;x++){
      const cell=jpStGrid?.get(y+','+x);
      if(!cell)continue;
      for(let i=0;i<cell.length&&drawnN<maxDraw;i++){
        const st=cell[i];
        if(st.ll[0]<sLat||st.ll[0]>nLat||st.ll[1]<wLon||st.ll[1]>eLon)continue;
        L.circleMarker(st.ll,{renderer:canvas,radius:4,bubblingMouseEvents:false,color:'#c8102e',weight:2,fillColor:'#fff',fillOpacity:1})
          .bindTooltip((()=>{const dn=typeof jpTranslateStation==='function'?jpTranslateStation(st.n,st.ll):st.n;return st.k&&st.k!=='Japan'?`${dn} (${st.k})`:dn})())
          .on('click',()=>stationMenu(st)).addTo(jpAllStations);
        drawnN++;
      }
    }
  }
  jpAllStations.addTo(map);
}
function rebuildJpStationsLayer(){renderJpViewportStations()}
const jpPortsLayer=L.layerGroup();
if(typeof JP_PORTS!=='undefined')JP_PORTS.forEach(x=>{
  const inJ=typeof inJP==='function'?inJP(x.ll):x.k!=='South Korea';
  L.circleMarker(x.ll,{radius:5,bubblingMouseEvents:false,color:inJ?'#1d6fa5':'#62666c',weight:2,fillColor:inJ?'#e6f4ff':'#ecebe5',fillOpacity:1})
    .bindTooltip(inJ?`${x.n} (Japanese ferry port)`:`${x.n} (Transit ferry port — outside Japan, cannot hide)`)
    .on('click',()=>portMenu(x)).addTo(jpPortsLayer);
});

const nycBorderLayer=L.layerGroup();
if(typeof NYC_BOROUGH_POLYLINES!=='undefined'){
  NYC_BOROUGH_POLYLINES.forEach(pts=>{
    L.polyline(pts,{color:'#111418',weight:2.2,opacity:.72,dashArray:'5 4',interactive:false}).addTo(nycBorderLayer);
  });
}
const nycHubsLayer=L.layerGroup(typeof NYC_HUBS!=='undefined'?Object.values(NYC_HUBS).map(s=>{
  const st=NYC_STATIONS.find(x=>x.c===s.c)||s;
  const bHtml=st.routes&&typeof nycRoutesBulletsHtml==='function'?`<br>${nycRoutesBulletsHtml(st.routes)}`:'';
  return L.circleMarker(s.ll,{radius:5.5,bubblingMouseEvents:false,color:'#1d2024',weight:2,fillColor:'#fff',fillOpacity:1})
    .bindTooltip(`<b>${s.n}</b> (${s.k})${bHtml}`)
    .on('click',()=>stationMenu(st));
}):[]);
let nycAllStations=L.layerGroup();
function rebuildNycStationsLayer(){
  const wasOn=map.hasLayer(nycAllStations);
  nycAllStations.clearLayers();
  if(typeof NYC_STATIONS!=='undefined'){
    for(let i=0;i<NYC_STATIONS.length;i++){
      const x=NYC_STATIONS[i];
      const col=x.mode==='rail'?'#0039A6':x.mode==='tram'?'#c8102e':'#ee352e';
      const bHtml=x.routes&&typeof nycRoutesBulletsHtml==='function'?`<br>${nycRoutesBulletsHtml(x.routes)}`:'';
      L.circleMarker(x.ll,{renderer:canvas,radius:4,bubblingMouseEvents:false,color:col,weight:2,fillColor:'#fff',fillOpacity:1})
        .bindTooltip(`<b>${x.n}</b> (${x.k})${bHtml}`)
        .on('click',()=>stationMenu(x)).addTo(nycAllStations);
    }
  }
  if(wasOn||(typeof isNYC==='function'&&isNYC()&&map.getZoom()>=11.5))nycAllStations.addTo(map);
}
rebuildNycStationsLayer();
const nycPortsLayer=L.layerGroup();
if(typeof NYC_PORTS!=='undefined')NYC_PORTS.forEach(x=>{
  L.circleMarker(x.ll,{radius:5,bubblingMouseEvents:false,color:'#1d6fa5',weight:2,fillColor:'#e6f4ff',fillOpacity:1})
    .bindTooltip(`${x.n} (${x.k})`)
    .on('click',()=>portMenu(x)).addTo(nycPortsLayer);
});

let activeMapMode='';
function showStations(){
  const ch=typeof isCH==='function'&&isCH(), jp=typeof isJP==='function'&&isJP(), nyc=typeof isNYC==='function'&&isNYC();
  const z=map.getZoom();
  if(nyc){
    gbAllStations.remove();chAllStations.remove();jpAllStations.remove();jpShinkansenStationsLayer.remove();
    if(z>=11.5)nycAllStations.addTo(map);else nycAllStations.remove();
  }else if(jp){
    gbAllStations.remove();chAllStations.remove();nycAllStations.remove();
    renderJpViewportStations();
    if(z>=6.5)jpShinkansenStationsLayer.addTo(map);else jpShinkansenStationsLayer.remove();
    if(z>=10&&typeof ensureJpStationsNear==='function'){const c=map.getCenter();ensureJpStationsNear([c.lat,c.lng])}
  }else if(ch){
    gbAllStations.remove();jpAllStations.remove();jpShinkansenStationsLayer.remove();nycAllStations.remove();
    if(z>=9)chAllStations.addTo(map);else chAllStations.remove();
  }else{
    chAllStations.remove();jpAllStations.remove();jpShinkansenStationsLayer.remove();nycAllStations.remove();
    if(z>=9)gbAllStations.addTo(map);else gbAllStations.remove();
  }
}
function syncMapMode(forceCenter){
  const m=typeof gameMode==='function'?gameMode():'GB';
  const changed=m!==activeMapMode;
  activeMapMode=m;
  gbHubsLayer.remove();gbPortsLayer.remove();
  chHubsLayer.remove();chPortsLayer.remove();
  jpHubsLayer.remove();jpPortsLayer.remove();jpShinkansenLayer.remove();jpShinkansenStationsLayer.remove();
  nycBorderLayer.remove();nycHubsLayer.remove();nycPortsLayer.remove();
  if(m!=='JP'&&jpShkLegendAdded){
    jpShkLegendCtl.remove();jpShkLegendAdded=false;
  }
  if(m==='NYC'){
    nycBorderLayer.addTo(map);nycHubsLayer.addTo(map);nycPortsLayer.addTo(allPorts);
    if(typeof ensureAllNycStations==='function')ensureAllNycStations();
  }else if(m==='JP'){
    jpShinkansenLayer.addTo(map);jpShinkansenStationsLayer.addTo(map);jpHubsLayer.addTo(map);jpPortsLayer.addTo(allPorts);
    if(!jpShkLegendAdded){jpShkLegendCtl.addTo(map);jpShkLegendAdded=true}
    if(typeof ensureAllJpStations==='function')ensureAllJpStations();
  }else if(m==='CH'){
    chHubsLayer.addTo(map);chPortsLayer.addTo(allPorts);
    if(typeof ensureAllChStations==='function')ensureAllChStations();
  }else{
    gbHubsLayer.addTo(map);gbPortsLayer.addTo(allPorts);
  }
  showStations();
  if(typeof syncRasterBorder==='function')syncRasterBorder();
  if(changed||forceCenter){
    const brand=document.querySelector('header .brand');
    const titleStr=m==='NYC'?'Hide + Seek: New York City':m==='JP'?'Hide + Seek: Japan':(m==='CH'?'Hide + Seek: Switzerland':'Hide + Seek: Great Britain');
    if(brand)brand.innerHTML=`Jet-lag online <span class="mut" style="font-weight:600">· ${titleStr}</span>`;
    document.title=(window.ROLE==='H'?'Hider — ':window.ROLE==='S'?'Seeker — ':'')+titleStr+' — Jet-lag online';
    if(m==='NYC')map.setView([40.7128,-73.96],11);
    else if(m==='JP')map.setView([36.2,138.2],5.5);
    else if(m==='CH')map.setView([46.82,8.23],8);
    else map.setView([54.7,-4.3],5.5);
  }
}
allPorts.addTo(map);
syncMapMode(false);
map.on('zoomend moveend',showStations);
