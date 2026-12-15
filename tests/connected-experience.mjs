import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import worker from '../dist/_worker.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const guide=JSON.parse(read('ecoregion-guides.json'));
const vendors=await(await worker.fetch(new Request('https://test/api/vendors'),{})).json();
const response=await worker.fetch(new Request('https://test/'),{}),page=await response.text();
// Inspect actual HTTP HTML before any client code is executed.
assert.match(page,/<span id="resultCount"[^>]*>580 providers/);
assert.equal((page.match(/id="nursery-/g)||[]).length,50);
assert.ok(!page.includes('Loading nurseries…'));assert.ok(!page.includes('__INITIAL_'));assert.ok(!page.includes('__CONNECTED_'));
for(const match of page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){if(!/application\/(json|ld\+json)/.test(match[1]))new vm.Script(match[2]);}
const states=JSON.parse(read('state-labels.json'));
for(const code of Object.keys(states)){const r=await worker.fetch(new Request('https://test/'+code.toLowerCase()+'/'),{});assert.equal(r.status,200);const content=await r.text();assert.match(content,/works without JavaScript/);for(const v of vendors.filter(v=>v.state===code))assert.ok(content.includes('id="nursery-'+v.id+'"'),v.id);assert.ok(!/<script/.test(content));}
const full=await(await worker.fetch(new Request('https://test/browse/'),{})).text();assert.equal((full.match(/id="nursery-/g)||[]).length,580);
const sitemap=await(await worker.fetch(new Request('https://test/sitemap.xml'),{})).text();assert.match(sitemap,/\/wi\//);assert.equal((await worker.fetch(new Request('https://test/zz/'),{})).status,404);
assert.match(page,/href="\/ecoregions\/"/);
const guideUrls=[...sitemap.matchAll(/<loc>(https:\/\/nativeplantmaps\.pages\.dev\/ecoregions\/[^<]+)<\/loc>/g)].map(match=>match[1]);
assert.equal(new Set(guideUrls).size,Object.keys(guide.regions).length);
const regionIndex=await(await worker.fetch(new Request('https://test/ecoregions/'),{})).text();
assert.match(regionIndex,/<h1>Native plants by ecoregion<\/h1>/);
for(const url of guideUrls){
  assert.ok(regionIndex.includes('href="'+new URL(url).pathname+'"'));
  const response=await worker.fetch(new Request(url),{});
  assert.equal(response.status,200);
  const content=await response.text();
  assert.ok(content.includes('<link rel="canonical" href="'+url+'">'));
  assert.match(content,/<h2>What to plant<\/h2><p>.+<\/p>/);
  const key=decodeURIComponent(content.match(/href="\/\?garden=([^#]+)#flora-guide"/)[1]);
  assert.match(content,/<h1>Native plants for /);
  assert.ok(content.includes(guide.species[guide.regions[key].plants[0]][1]));
}
assert.equal((await worker.fetch(new Request('https://test/ecoregions/missing/'),{})).status,404);
let exportedBlob,downloadName='';const downloadURL={createObjectURL(blob){exportedBlob=blob;return 'blob:test'},revokeObjectURL(){}};const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},hidden:true,innerHTML:'',textContent:'',setAttribute(k,v){this[k]=v},querySelectorAll(){return []},getAttribute(){return 'true'},click(){}});return nodes.get(id)};
let base=vendors,features=[],requested=[],profiles=[],frameCount=0;
const memory=new Map(),context=vm.createContext({URL:Object.assign(URL,downloadURL),URLSearchParams,Math,Number,Date,Set,Map,JSON,Blob,TextEncoder,guideData:guide,baseFiltered:()=>base,seasonalListing:v=>v.category==='seasonal',isGardenStore:v=>/garden center/i.test(v.name),
 rankListings:rows=>rows,vendors,html:value=>String(value??''),publicHttpUrl:value=>/^https?:/.test(value||'')?value:'',nurseryPrimaryUrl:v=>v.websiteStatus==='verified'?v.website:'',
 listingSearch:'',activeFilter:'all',nearbySearch:{label:'Madison, Wisconsin',lat:43.07,lng:-89.38},ecoregionSearch:null,plantingState:'',plantingRegion:'',selectedHabitat:'all',selectedPlantingKey:'',stateLabels:states,stateSocieties:{},plantingRegions:{greatlakes:{states:['WI']}},
 updateEcoregionPicker(){},loadPlantingBoundaries:async url=>{requested.push(url);return features},ecoregionAtPoint:()=>features[0]?.key||'',renderPlantingProfile:(key)=>{profiles.push(key);context.selectedPlantingKey=key},plantOrderForRegion:key=>guide.regions[key].plants,
 document:{getElementById:node,querySelectorAll:()=>[],createElement(){return {click(){downloadName=this.download}}}},window:{accessMap:null},requestAnimationFrame:fn=>fn(),renderSketchMap:()=>frameCount++,scheduleDirectoryState(){},localStorage:{getItem:key=>memory.get(key),setItem:(k,v)=>memory.set(k,v)},sketchView:{x:0,y:0,w:1000,h:650},mapFrameRequest:0,
});
vm.runInContext(read('connected-experience.js'),context);
features=[{key:'8.2.1'}];await context.connectPlaceToPlants({label:'Madison, Wisconsin',stateCode:'WI',lat:43.07,lng:-89.38});assert.equal(context.nearbySearch.label,'Madison, Wisconsin');assert.equal(context.ecoregionSearch,null);assert.equal(profiles.at(-1),'8.2.1');assert.match(node('place-summary').innerHTML,/Explore plants/);assert.match(node('place-summary').innerHTML,/Browse nurseries/);assert.equal((node('place-summary').innerHTML.match(/href="#plant-/g)||[]).length,0);
vm.runInContext("providerMode='seasonal'",context);assert.ok(context.filtered().every(v=>v.category==='seasonal'));assert.ok(context.filtered().length>0);
vm.runInContext("providerMode='all';mapArea=[-90,42,-88,44]",context);assert.ok(context.filtered().every(v=>v.lng>=-90&&v.lng<=-88&&v.lat>=42&&v.lat<=44));
assert.equal(context.pointWithinArea(179,52,[170,50,-170,60]),true);assert.equal(context.pointWithinArea(0,52,[170,50,-170,60]),false);
const params=new URLSearchParams('kind=garden&view=map&area=-90,42,-88,44&light=shade&wildlife=host');context.readConnectedState(params);const saved=new URLSearchParams();context.appendConnectedState(saved);assert.equal(saved.get('kind'),'garden');assert.equal(saved.get('wildlife'),null);assert.equal(saved.get('light'),null);assert.equal(saved.get('view'),'map');
context.readConnectedState(new URLSearchParams('kind=unknown&area=NaN,1,2,3&wildlife=nonsense'));const clean=new URLSearchParams();context.appendConnectedState(clean);assert.equal(clean.get('kind'),null);assert.equal(clean.get('area'),null);assert.equal(clean.get('wildlife'),null);
assert.equal(context.restoreMapPosition('s,100,200,120,78'),true);assert.equal(context.sketchView.w,120);assert.equal(frameCount,1);assert.equal(context.restoreMapPosition('s,1,2,-10,6'),false);
memory.set('nativeplantmaps-shopping-v1',JSON.stringify(['swampMilkweed','fake','bluestem']));assert.deepEqual([...context.shoppingList()],['swampMilkweed','bluestem']);vm.runInContext("providerMode='all';mapArea=null",context);context.exportShoppingCsv();const csv=await exportedBlob.text();assert.match(csv,/"plant","Swamp milkweed","Asclepias incarnata"/);assert.match(csv,/"nursery"/);assert.equal(downloadName,'nativeplantmaps-shopping-plan.csv');memory.set('nativeplantmaps-shopping-v1','broken');assert.deepEqual([...context.shoppingList()],[]);
const event={date:'2026-12-17',endDate:'2026-12-20',title:'Native sale, open house',location:'Different nursery location',source:'https://example.org/sale'};
const ics=context.saleCalendar({id:'example',name:'Example',address:'Main nursery'},event);assert.match(ics,/DTEND;VALUE=DATE:20261221/);assert.match(ics,/Native sale\\, open house/);assert.match(ics,/LOCATION:Different nursery location/);assert.equal(context.saleCalendar({id:'x'},{date:'invalid'}),'');
const timed={id:'dated',name:'Dated sale',website:'https://example.org',saleEvents:[{date:'2000-01-01',source:'https://example.org'},{date:'2099-01-01',source:'https://example.org'}]};base=[timed];vm.runInContext("providerMode='all';mapArea=null",context);context.renderSales();assert.ok(!node('sale-results').innerHTML.includes('2000-01-01'));assert.match(node('sale-results').innerHTML,/2099-01-01/);
assert.match(read('index.html'),/Madison, WI or 53703/);assert.ok(!/Montclair|07042/.test(read('index.html')+read('client-experience.js')));assert.match(read('index.html'),/data-mobile-view=list/);assert.match(read('index.html'),/aria-hidden="true"[^>]*><label for="sub-company"/);assert.match(read('index.html'),/name="evidenceUrl" type="url" maxlength/);
console.log('Passed real no-JavaScript HTML for 51 state pages and all 580 sources, integrated place-to-plant connection, independent provider filters, URL state, map framing, saved plants, calendar dates and expired-sale suppression.');
assert.doesNotMatch(read('index.html'), /use-location|Use my location/);
assert.doesNotMatch(read('connected-experience.js'), /navigator\.geolocation|getCurrentPosition/);
const locationCalls=[];
context.applyNearbyCity=city=>locationCalls.push(city);
let bound;const fakeDB={prepare(){return {bind(...args){bound=args;return this},async run(){return {success:true}}}}};
const submission={name:'Example Native Nursery',category:'retail',region:'greatlakes',area:'Madison',state:'WI',address:'Public nursery pickup area',website:'https://example.org',nativeDescription:'Sells documented native perennial plants.'};
const submitted=await worker.fetch(new Request('https://test/api/submissions',{method:'POST',headers:{'content-type':'application/json',origin:'https://test'},body:JSON.stringify(submission)}),{DB:fakeDB});assert.equal(submitted.status,201);assert.equal(bound[6],submission.website);assert.equal(bound[7],submission.website);
console.log('Passed removal of device geolocation and optional supporting-source fallback in the real submission API.');

let ring;context.document.querySelector=()=>({querySelector(){return null},append(node){ring=node}});context.document.createElementNS=()=>({attributes:{},setAttribute(k,v){this.attributes[k]=v}});context.sketchProject=()=>[50,60];context.highlightNursery(vendors[0].id,true);assert.equal(ring.attributes.class,'listing-hover-ring');assert.equal(ring.attributes.cx,'50');assert.equal(ring.attributes['pointer-events'],'none');
console.log('Passed a visible list-hover ring even when an individual nursery pin is clustered.');

context.nearbySearch=null;context.listingSearch='montclair, new jersey (07042)';context.fetch=async()=>({ok:true,json:async()=>({results:[{label:'ZIP 07042',lat:40.8131,lng:-74.2165}]})});await context.restoreConnectedState();assert.equal(locationCalls.at(-1).label,'ZIP 07042');console.log('Passed recovery of geocoded town labels accidentally stored as nursery-name queries.');
const controls=context.renderPlantFilterControls();assert.ok(!controls.includes('data-plant-filter'));assert.ok(!controls.includes('Clear plant filters'));
assert.ok(!read('index.html').includes('&&matchesPlantFilters(id)'));
assert.equal((read('index.html').match(/data-open-suggestion>Suggest a place<\/button>/g)||[]).length,0,'Remove the footer suggestion shortcut');
assert.ok(read('index.html').indexOf('Find my ecoregion</button><a class="explore-ecoregions"')>0);
for(const [key,entries] of Object.entries(guide.treeSites||{})){for(const id of Object.keys(entries)){assert.ok(guide.regions[key].plants.includes(id));assert.ok(guide.photos[guide.species[id][1]]);assert.ok(guide.planning[id].sources.length);assert.ok(entries[id].length>40);}}
for(const key of ['2.2.1','2.2.2','2.2.6'])assert.equal(guide.treeSites?.[key],undefined,'Do not add trees to naturally treeless regions');
console.log('Passed habitat-only browsing, retired-filter removal, footer cleanup, action order and sourced tree recommendation coverage.');

assert.match(page, /data-open-saved-plants[^>]*>Saved plants \(0\)/);
const savedButton={textContent:''};
const saveButton={dataset:{savePlant:'swampMilkweed'},textContent:'',setAttribute(key,value){this[key]=value;}};
context.document.querySelectorAll=selector=>selector==='[data-open-saved-plants]'?[savedButton]:[saveButton];
memory.delete('nativeplantmaps-shopping-v1');
assert.equal(context.setPlantSaved('swampMilkweed',true),true);
assert.deepEqual([...context.shoppingList()],['swampMilkweed']);
assert.equal(savedButton.textContent,'Saved plants (1)');
assert.equal(saveButton['aria-pressed'],'true');
assert.match(context.renderShoppingList(),/Swamp milkweed/);
assert.equal(context.setPlantSaved('swampMilkweed',false),true);
assert.match(context.renderShoppingList(),/No saved plants yet/);
let locate;
const dialog=node('community-dialog');
dialog.showModal=()=>{dialog.open=true;};
dialog.close=()=>{dialog.open=false;};
node('map-workspace').focus=()=>{};
context.revealSearchMap=()=>{node('map-workspace').shown=true;};
context.selectVendor=(id,options)=>{locate={id,options};};
const mapButton={dataset:{mapGrower:'both'},addEventListener(_event,handler){this.activate=handler;}};
node('community-dialog-body').querySelectorAll=()=>[mapButton];
base=[
  {id:'both',name:'Map and website Nursery',area:'Example town',state:'WI',lat:43,lng:-89,website:'https://example.org/nursery',websiteStatus:'verified'},
  {id:'map-only',name:'Map-only Nursery',area:'Example town',state:'WI',lat:43,lng:-89},
  {id:'website-only',name:'Website-only Nursery',area:'Example town',state:'WI',website:'https://example.org/shop',websiteStatus:'verified'},
];
context.findPlantGrowers('swampMilkweed');
const growers=node('community-dialog-body').innerHTML;
assert.match(growers,/data-map-grower="both"/);
assert.match(growers,/data-map-grower="map-only"/);
assert.doesNotMatch(growers,/data-map-grower="website-only"/);
assert.match(growers,/class="plant-dialog-button" href="https:\/\/example.org\/nursery"/);
assert.equal(dialog.open,true);
mapButton.activate();
assert.equal(dialog.open,false);
assert.equal(node('map-workspace').shown,true);
assert.equal(locate.id,'both');
assert.equal(locate.options.locateOnMap,true);
console.log('Passed saved plant storage, count updates, and separate map and website actions for growers.');

const areaButtons=Array.from({length:2},()=>({
  hidden:true,
  addEventListener(type,handler){assert.equal(type,'click');this.activate=handler;}
}));
assert.equal((page.match(/data-search-map-area hidden>Search this area<\/button>/g)||[]).length,2);
context.document.querySelectorAll=selector=>selector==='[data-search-map-area]'?areaButtons:[];
context.document.addEventListener=()=>{};
node('provider-kind').addEventListener=()=>{};
context.setInterval=()=>{};
context.render=()=>{};
context.refreshMapLayers=()=>{};
context.setupConnectedExperience();
const visibleBounds=[-90,42,-88,44];
context.window.accessMap={
  getCenter:()=>({lng:-89,lat:43}),getZoom:()=>7,
  getBounds:()=>({getWest:()=>visibleBounds[0],getSouth:()=>visibleBounds[1],getEast:()=>visibleBounds[2],getNorth:()=>visibleBounds[3]})
};
node('map').clientWidth=600;
context.mapWasMoved();
assert.ok(areaButtons.every(button=>!button.hidden));
areaButtons[0].activate();
assert.deepEqual([...vm.runInContext('mapArea',context)],visibleBounds);
assert.ok(areaButtons.every(button=>button.hidden));
context.mapWasMoved();
node('map').clientWidth=0;
context.window.accessMap.getBounds=()=>{throw new Error('The hidden map should use its last visible bounds');};
areaButtons[1].activate();
assert.deepEqual([...vm.runInContext('mapArea',context)],visibleBounds);
assert.ok(areaButtons.every(button=>button.hidden));
console.log('Passed shared map and sidebar area search, including the mobile list with the map hidden.');
