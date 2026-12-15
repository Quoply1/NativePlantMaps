// Connected place-to-plant flow and progressive directory controls.
let providerMode='all',localEcoregion='',placeConnectionRequest=0,connectionStatus='',mapArea=null,manualMapPosition='',directoryView='list';
const plantFilters={light:'',moisture:'',planttype:'',wildlife:''};
const shoppingKey='nativeplantmaps-shopping-v1';
function filtered(){return baseFiltered().filter(v=>(providerMode!=='garden'||isGardenStore(v))&&(providerMode!=='seasonal'||seasonalListing(v))&&(!mapArea||v.lat!=null&&v.lng!=null&&pointWithinArea(v.lng,v.lat,mapArea)));}
function pointWithinArea(lng,lat,bounds){return lat>=bounds[1]&&lat<=bounds[3]&&(bounds[0]<=bounds[2]?lng>=bounds[0]&&lng<=bounds[2]:lng>=bounds[0]||lng<=bounds[2]);}
let pendingMapBounds=null;
function setAreaSearchVisible(visible){
  document.querySelectorAll('[data-search-map-area]').forEach(button=>{button.hidden=!visible;});
}
function clearMapArea(){
  mapArea=null;manualMapPosition='';pendingMapBounds=null;
  setAreaSearchVisible(false);
}
function clearPlaceConnection(){++placeConnectionRequest;localEcoregion='';connectionStatus='';document.getElementById('place-summary').hidden=true;}
async function connectPlaceToPlants(city){
  const request=++placeConnectionRequest;localEcoregion='';connectionStatus='Finding plants suited to this area…';renderPlaceSummary();
  try{const hawaii=city.stateCode==='HI'||city.lat<24&&city.lng< -150;const features=await loadPlantingBoundaries(hawaii?'/api/hawaii-ecoregion-boundaries':'/api/epa-ecoregion-boundaries');if(request!==placeConnectionRequest||!nearbySearch)return;
    localEcoregion=ecoregionAtPoint(city,features);connectionStatus=localEcoregion?'':'The location center is outside the available ecoregion boundaries. Choose an area on the plant map.';
    if(localEcoregion){plantingState='';plantingRegion=Object.keys(plantingRegions).find(id=>plantingRegions[id].states.includes(city.stateCode))||plantingRegion;updateEcoregionPicker('');renderPlantingProfile(localEcoregion,selectedHabitat);const toggle=document.getElementById('ecoregion-toggle');if(!localEcoregion.startsWith('OC')&&toggle.getAttribute('aria-pressed')!=='true')toggle.click();syncMapEcoregionSelection();}
  }catch{if(request!==placeConnectionRequest)return;connectionStatus='Plant boundaries could not load. Nearby nurseries are still available; try Find my ecoregion again.';}
  renderPlaceSummary();scheduleDirectoryState();
}
function renderPlaceSummary(){
  const root=document.getElementById('place-summary');if(!root)return;
  const key=nearbySearch?localEcoregion:ecoregionSearch?.key;
  root.hidden=!nearbySearch&&!ecoregionSearch;if(root.hidden)return;
  const region=guideData.regions[key],count=filtered().length;
  if(!region){root.innerHTML='<p class="section-kicker">Your local planting guide</p><p>'+html(connectionStatus||'Finding your ecoregion…')+'</p>';return;}
  root.innerHTML='<div class="place-summary-copy"><p class="section-kicker">Your ecoregion</p><h2>'+html(region.name)+'</h2><p>'+count+' '+(nearbySearch?'nearby nurseries':'nurseries in this region')+' · Plants for your local habitats.</p><div class="place-summary-actions"><a href="#flora-guide">Explore plants</a><a href="#cards" data-browse-nurseries>Browse nurseries</a></div></div>';
}
function appendConnectedState(params){
  if(providerMode!=='all')params.set('kind',providerMode);if(directoryView!=='list')params.set('view',directoryView);
  if(manualMapPosition)params.set('map',manualMapPosition);if(mapArea)params.set('area',mapArea.map(n=>n.toFixed(4)).join(','));

}
function readConnectedState(params){
  providerMode=['garden','seasonal'].includes(params.get('kind'))?params.get('kind'):'all';
  if(['garden','seasonal'].includes(activeFilter)){providerMode=activeFilter;activeFilter='all';}
  document.getElementById('provider-kind').value=providerMode;
  setDirectoryView(params.get('view')==='map'?'map':'list');
  const parts=(params.get('area')||'').split(',').map(Number);mapArea=parts.length===4&&parts.every(Number.isFinite)&&parts[0]>=-200&&parts[0]<=180&&parts[2]>=-200&&parts[2]<=180&&parts[1]>=-90&&parts[3]<=90&&parts[1]<parts[3]?parts:null;
  Object.keys(plantFilters).forEach(key=>plantFilters[key]='');
  localEcoregion='';manualMapPosition='';
}
async function restoreConnectedState(){const zip=listingSearch?.match(/,\s*[^()]+\s+\((\d{5})\)$/)?.[1];if(!nearbySearch&&zip){try{const response=await fetch('/api/city-suggestions?query='+zip);const data=await response.json();if(response.ok&&data.results?.length===1){applyNearbyCity(data.results[0]);return;}}catch{}}if(nearbySearch)await connectPlaceToPlants(nearbySearch);else renderPlaceSummary();renderSales();}
function validPlantFilter(key,value){return ({light:['sun','shade'],moisture:['dry','moist','wet'],planttype:['tree','shrub','grass','fern','vine','cactus','other'],wildlife:['pollinators','birds','host']})[key]?.includes(value);}
function setDirectoryView(view){directoryView=view==='map'?'map':'list';document.getElementById('map-workspace').dataset.mobileView=directoryView;document.querySelectorAll('[data-directory-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.directoryView===directoryView)));if(directoryView==='map')requestAnimationFrame(()=>window.accessMap?.resize());scheduleDirectoryState();}
function restoreMapPosition(value){
  const [type,...values]=(value||'').split(','),p=values.map(Number);if(p.length!==3&&p.length!==4||!p.every(Number.isFinite))return false;
  if(type==='v'&&p.length===3&&p[0]>=-200&&p[0]<=180&&p[1]>=18&&p[1]<=72&&p[2]>=1&&p[2]<=18){manualMapPosition=value;if(window.accessMap)window.accessMap.jumpTo({center:p.slice(0,2),zoom:p[2]});else return false;return true;}
  if(type==='s'&&p.length===4&&Math.abs(p[0])<=3000&&Math.abs(p[1])<=3000&&p[2]>=12&&p[2]<=2000&&Math.abs(p[3]-p[2]*.65)<1){manualMapPosition=value;sketchView={x:p[0],y:p[1],w:p[2],h:p[3]};renderSketchMap();return true;}return false;
}
function mapWasMoved(){
  ++mapFrameRequest;
  const map=window.accessMap;if(map){const c=map.getCenter();manualMapPosition=['v',c.lng.toFixed(4),c.lat.toFixed(4),map.getZoom().toFixed(2)].join(',');}
  else manualMapPosition=['s',sketchView.x.toFixed(3),sketchView.y.toFixed(3),sketchView.w.toFixed(3),sketchView.h.toFixed(3)].join(',');
  pendingMapBounds=areaFromMap();
  setAreaSearchVisible(true);scheduleDirectoryState();
}
function setupMapExperience(map){syncMapEcoregionSelection();map.addSource('directory-hover',{type:'geojson',data:{type:'FeatureCollection',features:[]}});map.addLayer({id:'directory-hover-ring',type:'circle',source:'directory-hover',paint:{'circle-color':'transparent','circle-radius':13,'circle-stroke-color':'#a34b24','circle-stroke-width':3}});map.on('moveend',event=>{if(event.originalEvent)mapWasMoved();});map.on('dragend',mapWasMoved);map.on('zoomend',event=>{if(event.originalEvent)mapWasMoved();});}
function areaFromMap(){
  if(window.accessMap){const b=window.accessMap.getBounds();return [b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];}
  // The schematic has separate Alaska and Hawaiʻi insets; never treat those as mainland coordinates.
  const cx=sketchView.x+sketchView.w/2,cy=sketchView.y+sketchView.h/2;
  if(cx<245&&cy<190)return [ -180+(sketchView.x-35)/210*55,72-(sketchView.y+sketchView.h-30)/120*22,-180+(sketchView.x+sketchView.w-35)/210*55,72-(sketchView.y-30)/120*22];
  if(cx<370&&cy>470)return [-161+(sketchView.x-255)/110*7,23-(sketchView.y+sketchView.h-485)/100*6,-161+(sketchView.x+sketchView.w-255)/110*7,23-(sketchView.y-485)/100*6];
  return [-125+(sketchView.x-350)/600*59,50-(sketchView.y+sketchView.h-65)/535*26,-125+(sketchView.x+sketchView.w-350)/600*59,50-(sketchView.y-65)/535*26];
}
function highlightNursery(id,on){
  const v=vendors.find(item=>String(item.id)===String(id));
  if(window.accessMap?.getSource('directory-hover'))window.accessMap.getSource('directory-hover').setData({type:'FeatureCollection',features:on&&v?.lat!=null&&v?.lng!=null?[{type:'Feature',geometry:{type:'Point',coordinates:[v.lng,v.lat]},properties:{}}]:[]});
  // A separate ring remains visible even when the nursery belongs to a cluster.
  const svg=document.querySelector('#fallback-svg');svg?.querySelector('.listing-hover-ring')?.remove();
  if(svg&&on&&v?.lat!=null&&v?.lng!=null){const [x,y]=sketchProject(v.lat,v.lng,v.state),scale=sketchView.w/Math.max(1,document.getElementById('map').clientWidth||800),ring=document.createElementNS('http://www.w3.org/2000/svg','circle');Object.entries({cx:x,cy:y,r:13*scale,fill:'none',stroke:'#a34b24','stroke-width':3*scale,class:'listing-hover-ring','aria-hidden':'true','pointer-events':'none'}).forEach(([key,value])=>ring.setAttribute(key,String(value)));svg.append(ring);}
}
function renderTrustDetails(v){
  const raw=v.sourceReview?.checkedOn||v.lastVerified||v.websiteProfile?.checkedOn||v.operationCheck?.checkedOn,date=/^\d{4}-\d{2}-\d{2}$/.test(raw||'')?raw:'';
  // Sourcing badges require an explicit claim with its own evidence link.
  const badges=(v.sourcingClaims||[]).filter(x=>x.label&&publicHttpUrl(x.url)).map(x=>'<a class="sourcing-badge" href="'+html(x.url)+'" target="_blank" rel="noreferrer">'+html(x.label)+'</a>').join('');
  const checked=date?'<p>Sources reviewed <time datetime="'+date+'">'+html(new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}))+'</time></p>':'';
  return checked||badges?'<div class="listing-trust">'+checked+badges+'</div>':'';
}
function openContributionChooser(suggestionDialog){
  const dialog=document.getElementById('community-dialog');
  const body=document.getElementById('community-dialog-body');
  document.getElementById('community-dialog-title').textContent='Suggest or review a place';
  document.getElementById('community-dialog-description').textContent='';
  body.innerHTML='<button type="button" class="plant-dialog-button" data-add-place>Suggest a new place</button>'+
    '<div class="contribution-review"><label for="review-place-search">Find a place to review</label>'+
    '<input id="review-place-search" type="search" placeholder="Nursery name or town" autocomplete="off">'+
    '<p class="planning-note" id="review-place-status" role="status"></p><ul class="contribution-results"></ul></div>';
  body.querySelector('[data-add-place]').addEventListener('click',()=>{
    dialog.close();
    suggestionDialog.showModal();
    document.getElementById('sub-name').focus();
  });
  const search=body.querySelector('#review-place-search'),results=body.querySelector('.contribution-results');
  const status=body.querySelector('#review-place-status');
  search.addEventListener('input',()=>{
    const query=search.value.toLowerCase().trim();
    const words=query.split(/\s+/);
    const matches=query.length<2?[]:vendors.filter(v=>{
      const text=[v.name,v.area,v.state,stateLabels[v.state]].join(' ').toLowerCase();
      return words.every(word=>text.includes(word));
    }).sort((a,b)=>Number(b.name.toLowerCase().startsWith(query))-Number(a.name.toLowerCase().startsWith(query))||a.name.localeCompare(b.name));
    status.textContent=query.length<2?'':!vendors.length?'The directory hasn’t loaded yet. Try again in a moment.':!matches.length?'No matching places. Try another name or town.':matches.length>8?'Showing the first 8 matches. Add a town or state to narrow your search.':'';
    results.innerHTML=matches.slice(0,8).map(v=>'<li><button type="button" class="plant-dialog-button" data-review-place="'+html(v.id)+'"><strong>'+html(v.name)+'</strong><span>'+html([v.area,v.state].filter(Boolean).join(', '))+'</span></button></li>').join('');
  });
  results.addEventListener('click',event=>{
    const target=event.target.closest('[data-review-place]');
    if(!target)return;
    openCommunityDialog(target.dataset.reviewPlace,'reviews');
    body.querySelector('textarea[name="comment"]')?.focus();
  });
  if(!dialog.open)dialog.showModal();
}

function bindDirectoryExtras(root){
  root.querySelectorAll('.card').forEach(card=>{card.addEventListener('pointerenter',()=>highlightNursery(card.dataset.id,true));card.addEventListener('pointerleave',()=>highlightNursery(card.dataset.id,false));card.addEventListener('focusin',()=>highlightNursery(card.dataset.id,true));card.addEventListener('focusout',()=>highlightNursery(card.dataset.id,false));});
  root.querySelectorAll('[data-quick-report]').forEach(button=>button.addEventListener('click',()=>openQuickReport(button.dataset.vendorId,button.dataset.quickReport)));
  renderSales();
}
function openQuickReport(id,type){
  const v=vendors.find(v=>String(v.id)===String(id));if(!v)return;
  const dialog=document.getElementById('community-dialog');document.getElementById('community-dialog-title').textContent=v.name;
  document.getElementById('community-dialog-description').textContent='Reports go privately to the editor. Manual review has no guaranteed turnaround; a report never immediately changes a listing.';
  document.getElementById('community-dialog-body').innerHTML='<form id="quick-report-form"><p>'+(type==='incorrect'?'Flag a closure or incorrect listing.':'Report that you saw native plants here today.')+'</p><label>Optional note<textarea name="note" maxlength="1000" placeholder="Plants seen, what changed, or a useful source link"></textarea></label>'+(type==='incorrect'?'<label>Issue<select name="issue"><option>Incorrect information</option><option>Possibly closed</option></select></label>':'')+'<div class="trap" aria-hidden="true"><input name="company" tabindex="-1" aria-hidden="true"></div><button type="submit">Send report</button><p role="status" id="quick-report-status"></p></form>';
  document.getElementById('quick-report-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,b=form.querySelector('button'),status=document.getElementById('quick-report-status'),data=Object.fromEntries(new FormData(form));b.disabled=true;status.textContent='Sending…';try{const r=await fetch('/api/vendor-reports',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({vendorId:id,type:type==='incorrect'?'stock_update':'stock_seen',plantNames:type==='incorrect'?data.issue:'Native plants observed (species not supplied)',note:data.note,company:data.company,observedOn:new Date().toISOString().slice(0,10)})});const result=await r.json();if(!r.ok)throw Error(result.error||'Could not save report');status.textContent='Saved privately for editor review. Thank you.';}catch(e){status.textContent=e.message;b.disabled=false;}});
  if(!dialog.open)dialog.showModal();dialog.querySelector('textarea').focus();
}
function plantTraits(id){
  const s=guideData.species[id],note=guideData.fieldNotes[id]||'',conditions=s[3].toLowerCase();
  const type=/\bcactus|\bcacti|opuntia|carnegiea/i.test(s[1]+' '+note)?'cactus':/\bfern\b|\bferns\b/i.test(note)?'fern':/\bvine\b|\bclimbing\b/i.test(note)?'vine':/\btree\b|\bconifer\b/i.test(note)?'tree':/\bshrub\b/i.test(note)?'shrub':/\bgrass\b|\bsedge\b|\bbunchgrass\b/i.test(note)?'grass':'other';
  return {light:conditions.split(' · ')[0],moisture:conditions.split(' · ').slice(1).join(' '),type,note:note.toLowerCase()};
}
function matchesPlantFilters(id){const t=plantTraits(id);return (!plantFilters.light||t.light.includes(plantFilters.light))&&(!plantFilters.moisture||t.moisture.includes(plantFilters.moisture))&&(!plantFilters.planttype||t.type===plantFilters.planttype)&&(!plantFilters.wildlife||({pollinators:/\bbees?\b|butterfl|hummingbird|pollinators|pollinating insects|flower flies/,birds:/\bbirds?\b|hummingbird/,host:/caterpillar|\bhost\b/})[plantFilters.wildlife].test(t.note));}
function shoppingList(){try{const ids=JSON.parse(localStorage.getItem(shoppingKey)||'[]');return Array.isArray(ids)?ids.filter(id=>guideData.species[id]):[];}catch{return [];}}
function renderPlantFilterControls(){return '<p><a href="https://nativeplantfinder.nwf.org/" target="_blank" rel="noreferrer">NWF Native Plant Finder</a> · <a href="/browse/">State nursery directories</a></p><details class="society-resources"><summary>State native plant societies</summary><ul>'+Object.entries(stateSocieties).map(([code,society])=>'<li><a href="'+html(society.url)+'" target="_blank" rel="noreferrer">'+html(stateLabels[code])+': '+html(society.name)+'</a></li>').join('')+'</ul></details>';
}
function renderPlantActions(id){
  const saved=shoppingList().includes(id);
  return '<div class="plant-actions"><button type="button" data-save-plant="'+html(id)+'" aria-pressed="'+saved+'">'+(saved?'Saved':'Save plant')+'</button><button type="button" data-find-plant="'+html(id)+'" aria-haspopup="dialog" aria-controls="community-dialog">Find growers nearby</button></div>';
}
function updateSavedPlantControls(ids=shoppingList()){
  document.querySelectorAll('[data-open-saved-plants]').forEach(button=>{
    button.textContent='Saved plants ('+ids.length+')';
  });
  document.querySelectorAll('[data-save-plant]').forEach(button=>{
    const saved=ids.includes(button.dataset.savePlant);
    button.setAttribute('aria-pressed',String(saved));
    button.textContent=saved?'Saved':'Save plant';
  });
}
function setPlantSaved(id,saved){
  const ids=new Set(shoppingList());
  if(saved)ids.add(id);else ids.delete(id);
  try{localStorage.setItem(shoppingKey,JSON.stringify([...ids]));}
  catch{return false;}
  updateSavedPlantControls([...ids]);
  return true;
}
function renderShoppingList(ids=shoppingList()){
  if(!ids.length)return '<p>No saved plants yet. Use <strong>Save plant</strong> on any plant card to add it here.</p>';
  return '<ul class="plant-dialog-list">'+ids.map(id=>{
    const [name,scientific]=guideData.species[id];
    return '<li><span><strong>'+html(name)+'</strong><br><em>'+html(scientific)+'</em></span><button class="plant-dialog-button" type="button" data-remove-plant="'+html(id)+'" aria-label="Remove '+html(name)+'">Remove</button></li>';
  }).join('')+'</ul><button class="plant-dialog-button" type="button" data-export-plan>Download shopping list</button>';
}
function openSavedPlants({restoreFocus=false}={}){
  const dialog=document.getElementById('community-dialog');
  const body=document.getElementById('community-dialog-body');
  document.getElementById('community-dialog-title').textContent='Saved plants';
  document.getElementById('community-dialog-description').textContent='Your list is saved in this browser.';
  body.innerHTML=renderShoppingList();
  body.querySelectorAll('[data-remove-plant]').forEach(button=>button.addEventListener('click',()=>{
    if(setPlantSaved(button.dataset.removePlant,false))openSavedPlants({restoreFocus:true});
    else button.textContent='Couldn’t remove';
  }));
  body.querySelector('[data-export-plan]')?.addEventListener('click',exportShoppingCsv);
  if(!dialog.open)dialog.showModal();
  if(restoreFocus)(body.querySelector('[data-remove-plant]')||document.getElementById('community-dialog-close')).focus();
}
function setupSavedPlants(){
  updateSavedPlantControls();
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-open-saved-plants]'))openSavedPlants();
  });
  window.addEventListener('storage',event=>{
    if(event.key!==null&&event.key!==shoppingKey)return;
    updateSavedPlantControls();
    if(document.getElementById('community-dialog').open&&document.getElementById('community-dialog-title').textContent==='Saved plants')openSavedPlants({restoreFocus:true});
  });
}
function bindPlantExtras(root){
  root.querySelectorAll('[data-save-plant]').forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.savePlant,saving=button.getAttribute('aria-pressed')!=='true';
    const updated=setPlantSaved(id,saving);
    if(!updated)button.textContent=saving?"Couldn’t save":"Couldn’t remove";
    document.getElementById('plant-save-status').textContent=updated
      ? (saving?guideData.species[id][0]+' added to Saved plants.':guideData.species[id][0]+' removed from Saved plants.')
      : 'Saved plants are unavailable in this browser.';
  }));
  root.querySelectorAll('[data-find-plant]').forEach(button=>button.addEventListener('click',()=>findPlantGrowers(button.dataset.findPlant)));
}
function findPlantGrowers(id){
  const [name,scientific]=guideData.species[id];
  const dialog=document.getElementById('community-dialog');
  const body=document.getElementById('community-dialog-body');
  document.getElementById('community-dialog-title').textContent='Find '+name;
  document.getElementById('community-dialog-description').textContent='Ask these growers if they carry this plant.';
  const catalog=guideData.planning[id]?.catalog,catalogUrl=publicHttpUrl(catalog?.url);
  const results=rankListings(filtered()).map(v=>({
    v,
    website:nurseryPrimaryUrl(v),
    mapped:v.lat!=null&&v.lng!=null&&Number.isFinite(Number(v.lat))&&Number.isFinite(Number(v.lng)),
    mentioned:(v.fieldReports||[]).some(r=>String(r.plantNames||'').toLowerCase().includes(scientific.toLowerCase()))
  })).filter(row=>row.website||row.mapped);
  results.sort((a,b)=>Number(b.mentioned)-Number(a.mentioned));
  body.innerHTML=(catalogUrl?'<p><a class="plant-dialog-button" href="'+html(catalogUrl)+'" target="_blank" rel="noreferrer">View plant catalog ↗</a></p>':'')+
    (results.length?'<ul class="plant-dialog-list">'+results.slice(0,10).map(({v,website,mapped,mentioned})=>
      '<li><span><strong>'+html(v.name)+'</strong><br>'+html([v.area,v.state].filter(Boolean).join(', '))+(mentioned?' · Mentioned in a past visit':'')+
      '</span><div class="plant-dialog-actions">'+
      (mapped?'<button class="plant-dialog-button" type="button" data-map-grower="'+html(v.id)+'" aria-label="View '+html(v.name)+' on map">View on map</button>':'')+
      (website?'<a class="plant-dialog-button" href="'+html(website)+'" target="_blank" rel="noreferrer" aria-label="Visit '+html(v.name)+' website">Visit website ↗</a>':'')+'</div></li>'
    ).join('')+'</ul>':'<p>No growers match your filters. Try a town search or a wider radius.</p>');
  body.querySelectorAll('[data-map-grower]').forEach(button=>button.addEventListener('click',()=>{
    dialog.close();
    const workspace=document.getElementById('map-workspace');
    workspace.focus({preventScroll:true});
    revealSearchMap();
    selectVendor(button.dataset.mapGrower,{locateOnMap:true});
  }));
  if(!dialog.open)dialog.showModal();
}
function exportShoppingCsv(){
  const keys=['record_type','name','scientific_name','state','website','ecoregion','height','spread','bloom','spacing','establishment_watering','inventory_note'];
  const rows=[...rankListings(filtered()).map(v=>['nursery',v.name,'',v.state,nurseryPrimaryUrl(v),'','','','','','','Ask the seller; no species inventory is confirmed.']),...shoppingList().map(id=>{const p=guideData.planning[id]||{};return ['plant',guideData.species[id][0],guideData.species[id][1],'',p.catalog?.url||'',guideData.regions[selectedPlantingKey]?.name||'',p.height||'',p.spread||'',p.bloom||'',p.spacing||'',p.watering||guideData.wateringGuidance[p.wateringGroup]?.text||'','Catalog reference only; stock and shipping are not confirmed.'];})];
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"',csv=[keys,...rows].map(row=>row.map(quote).join(',')).join('\r\n');const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='nativeplantmaps-shopping-plan.csv';a.click();URL.revokeObjectURL(url);
}
function saleCalendar(v,event){
  const date=event.date,end=event.endDate||date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<date||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||!Number.isFinite(Date.parse(end+'T00:00:00Z'))||new Date(end+'T00:00:00Z').toISOString().slice(0,10)!==end)return '';
  const next=new Date(end+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);const escape=x=>String(x).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NativePlantMaps//Sales//EN','BEGIN:VEVENT','UID:'+escape(v.id+'-'+date+'@nativeplantmaps.pages.dev'),'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z'),'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),'DTEND;VALUE=DATE:'+next.toISOString().slice(0,10).replaceAll('-',''),'SUMMARY:'+escape(event.title||v.name+' plant sale'),'LOCATION:'+escape(event.location||v.address||v.area),'URL:'+escape(event.source||v.website),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function renderSales(){
  const root=document.getElementById('sale-results');if(!root)return;const now=new Date(),today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10),all=filtered(),events=all.flatMap(v=>(v.saleEvents||[]).filter(e=>e.source&&saleCalendar(v,e)).map(e=>({v,e}))).sort((a,b)=>a.e.date.localeCompare(b.e.date)),upcoming=events.filter(({e})=>(e.endDate||e.date)>=today),undated=all.filter(v=>seasonalListing(v)&&!(v.saleEvents||[]).some(e=>(e.endDate||e.date)>=today));
  root.innerHTML=(upcoming.length?'<ul>'+upcoming.map(({v,e},i)=>'<li><strong>'+html(e.date)+(e.endDate&&e.endDate!==e.date?' – '+html(e.endDate):'')+'</strong> · <a href="'+html(publicHttpUrl(e.source))+'" target="_blank" rel="noreferrer">'+html(e.title||v.name)+'</a><p>'+html(e.location||v.address)+' · '+html(e.note||'Check current hours with the organizer.')+'</p> <button type="button" data-sale-calendar="'+i+'">Add to calendar</button></li>').join('')+'</ul>':'<p>No dated upcoming sales are confirmed for these filters.</p>')+'<details><summary>Seasonal growers with dates to check ('+undated.length+')</summary><ul>'+undated.map(v=>'<li>'+((nurseryPrimaryUrl(v))?'<a href="'+html(nurseryPrimaryUrl(v))+'" target="_blank" rel="noreferrer">'+html(v.name)+'</a>':html(v.name))+' · '+html(v.state)+'</li>').join('')+'</ul></details>';
  root.querySelectorAll('[data-sale-calendar]').forEach(button=>button.addEventListener('click',()=>{const {v,e}=upcoming[Number(button.dataset.saleCalendar)],url=URL.createObjectURL(new Blob([saleCalendar(v,e)],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=v.id+'-sale.ics';a.click();URL.revokeObjectURL(url);}));
}
function searchVisibleMap(){
  // In the mobile list, the hidden map can be resized after its last visible bounds.
  const mapVisible=document.getElementById('map').clientWidth>0;
  const bounds=mapVisible?areaFromMap():pendingMapBounds;
  if(!bounds)return;
  clearPlaceConnection();
  nearbySearch=null;ecoregionSearch=null;stateSearch=null;listingSearch='';
  document.getElementById('state-filter').value='';
  document.getElementById('search').value='';
  mapArea=bounds;pendingMapBounds=null;
  renderPlantingProfile('');
  selectedId=null;clusterFocusIds=null;currentPage=1;
  document.getElementById('search-status').textContent='Showing nurseries in the visible map area.';
  setAreaSearchVisible(false);
  render();refreshMapLayers();
  scheduleDirectoryState();
}

function setupConnectedExperience(){
  document.getElementById('provider-kind').addEventListener('change',event=>{providerMode=event.target.value;selectedId=null;currentPage=1;render();refreshMapLayers();scheduleDirectoryState();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderSales()});setInterval(renderSales,15*60*1000);
  document.querySelectorAll('[data-directory-view]').forEach(button=>button.addEventListener('click',()=>setDirectoryView(button.dataset.directoryView)));
  document.querySelectorAll('[data-search-map-area]').forEach(button=>button.addEventListener('click',searchVisibleMap));
  document.addEventListener('click',event=>{if(event.target.closest('[data-browse-nurseries]'))setDirectoryView('list');const link=event.target.closest('a[href^="#plant-"]');if(!link)return;const id=link.hash.slice(7);if(guideData.species[id]){Object.keys(plantFilters).forEach(key=>plantFilters[key]='');renderPlantingProfile(localEcoregion||selectedPlantingKey,'all');document.getElementById('state-info-tab').click();}});
}

function revealSearchMap(){setDirectoryView('map');document.getElementById('map-workspace').scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
function syncMapEcoregionSelection(){
 document.querySelectorAll('#fallback-svg [data-planting-key]').forEach(shape=>{const active=shape.dataset.plantingKey===selectedPlantingKey;shape.classList.toggle('search-ecoregion-selected',active);shape.setAttribute('aria-pressed',String(active));});
 const map=window.accessMap,key=selectedPlantingKey||'';
 if(map?.getLayer?.('epa-ecoregions-outline')){const raw=['get','NA_L3KEY'],code=['slice',raw,0,['index-of',' ',raw]];map.setPaintProperty('epa-ecoregions-outline','line-width',['case',['==',code,key],4,1.35]);map.setPaintProperty('epa-ecoregions-outline','line-color',['case',['==',code,key],'#162e24','#607460']);}
}
