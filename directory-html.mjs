// Build-time HTML is useful to readers and crawlers even when scripts never run.
import { readFileSync } from 'node:fs';
const states=JSON.parse(readFileSync(new URL('./state-labels.json',import.meta.url),'utf8'));
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const website=v=>{try{const u=new URL(v.website);return ['https:','http:'].includes(u.protocol)&&v.websiteStatus==='verified'&&!v.websiteUnavailable&&v.websiteKind!=='directory'&&!/(^|\.)(xerces\.org|plantnative\.org|habitatcan\.org|landcan\.org|plantant\.com|ardsleypollinatorpathway\.org)$/.test(u.hostname)?u.href:'';}catch{return '';}};
const order=vendors=>[...vendors].sort((a,b)=>Number(!!website(b))-Number(!!website(a))||a.name.localeCompare(b.name));
function card(v){const href=website(v),date=v.sourceReview?.checkedOn||v.lastVerified||v.websiteProfile?.checkedOn;
 return '<article class="card" id="nursery-'+escape(v.id)+'"><h3 class="cardtitle">'+escape(v.name)+'</h3><p>'+escape(v.area)+' · '+escape(states[v.state]||v.state)+(v.approx?' · approximate location':'')+'</p><p>'+escape(v.nativeSummary||v.nativeBasis)+'</p><p>'+escape(v.availability||v.access)+'</p>'+(href?'<a href="'+escape(href)+'" target="_blank" rel="noreferrer">Visit nursery website</a>':'<p>Seller website not confirmed. <a href="'+escape(v.sources?.find(s=>!s.verificationPending)?.url||'/browse/')+'">View listing source</a></p>')+(date?'<p class="meta">Sources reviewed '+escape(date)+'</p>':'')+'</article>';
}
export function renderInitialCards(vendors){return '<p class="html-directory-link">Browse the first 50 nurseries below, or <a href="/browse/">open the complete text directory</a>. Interactive search adds location filters when ready.</p>'+order(vendors).slice(0,50).map(card).join('');}
function renderTextPage(title, path, description, content) {
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | NativePlantMaps</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="https://nativeplantmaps.pages.dev${path}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400..800&amp;display=swap">
<style>
body{margin:0;background:#faf8f0;color:#243e33;font:16px/1.6 Roboto,system-ui,sans-serif}
header{background:#c9e59f;border-bottom:1px solid #a6c77f}
.brand,main{max-width:900px;margin:auto;padding:0 22px}
.brand{display:flex;align-items:center;gap:10px;padding-block:12px;font-weight:750;color:#203d23;text-decoration:none}
main{margin-block:30px 50px}h1,h2,h3{line-height:1.2}a{color:#245a42;text-underline-offset:3px}
nav{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0}.card{padding:22px 0;border-top:1px solid #c5cebc}
.cardtitle{margin:0;font-size:22px}.meta{font-size:14px;color:#4d6050}
.regions{padding-left:22px;columns:2;column-gap:30px}.regions li{break-inside:avoid;margin-bottom:8px}
.plants li{margin-bottom:12px}.plants span{display:block;color:#4d6050}main>p{max-width:72ch}
:focus-visible{outline:2px solid #244d2a;outline-offset:3px}
@media(max-width:600px){.regions{columns:1}}
</style></head><body><header><a class="brand" href="/"><img src="/favicon.svg" width="40" height="40" alt="">NativePlantMaps</a></header>
<main>${content}</main></body></html>`;
}

export function renderTextDirectory(vendors, code='') {
  const places=order(vendors.filter(v=>!code||v.state===code));
  const title=code?'Native plant nurseries in '+states[code]:'U.S. native plant nursery directory';
  const path=code?'/'+code.toLowerCase()+'/':'/browse/';
  const description='Browse '+places.length+' documented native-plant sources'+(code?' in '+states[code]:' across the U.S.')+'. Find nursery websites, seasonal access and source dates.';
  const stateLinks=Object.entries(states).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>'<a href="/'+id.toLowerCase()+'/" '+(id===code?'aria-current="page"':'')+'>'+escape(name)+'</a>').join('');
  return renderTextPage(title,path,description,`
<h1>${escape(title)}</h1><p>${places.length} sources. This directory works without JavaScript.</p>
<p><a href="/">Open the nursery map</a> · <a href="/ecoregions/">Regional planting guides</a></p>
<nav aria-label="Browse states"><a href="/browse/">All states</a>${stateLinks}</nav>
${code?'<p><a href="/?state='+code+'">View '+escape(states[code])+' on the map</a></p>':''}
${places.map(card).join('')}
<footer><p>Check nursery hours, access and inventory directly before traveling.</p></footer>`);
}

function ecoregionPath(name) {
  return '/ecoregions/'+name.toLowerCase().normalize('NFD').replace(/\p{M}|ʻ/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'/';
}

export function renderEcoregionPages(guide) {
  const regions=Object.entries(guide.regions).sort(([,a],[,b])=>a.name.localeCompare(b.name));
  const regionList=regions.map(([,region])=>`<li><a href="${ecoregionPath(region.name)}">${escape(region.name)}</a></li>`).join('');
  const pages={'/ecoregions/':renderTextPage('Native plants by ecoregion','/ecoregions/',
    'Find local native plants and practical planting advice for 108 U.S. ecoregions.',
    `<h1>Native plants by ecoregion</h1><p>Choose a region to see native plants and where to grow them.</p>
<p><a href="/#flora-guide">Find your ecoregion on the map</a> · <a href="/browse/">Browse native plant nurseries</a></p>
<ul class="regions">${regionList}</ul>`)};
  for(const [key,region] of regions){
    const path=ecoregionPath(region.name);
    if(Object.hasOwn(pages,path))throw new Error('Duplicate ecoregion page: '+path);
    const plantList=region.plants.map(id=>{
      const [common,scientific,,conditions]=guide.species[id];
      return `<li><strong>${escape(common)}</strong> <i>${escape(scientific)}</i><span>${escape(conditions)}</span></li>`;
    }).join('');
    const title='Native plants for '+region.name;
    pages[path]=renderTextPage(title,path,title+'. '+region.scope,`
<nav aria-label="Plant guide"><a href="/ecoregions/">All ecoregions</a><a href="/?garden=${encodeURIComponent(key)}#flora-guide">Open the interactive planting guide</a></nav>
<h1>${escape(title)}</h1><p>${escape(region.scope)}</p>
<h2>What to plant</h2><p>${escape(region.gardenNote)}</p>
<h2>Plants in this guide</h2><ul class="plants">${plantList}</ul>
<p><a href="/browse/">Browse native plant nurseries</a></p>`);
  }
  return pages;
}
