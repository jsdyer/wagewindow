import {drawTable} from './regions.mjs';
import {finder} from './finder.mjs';
import {schedule,offerPosition} from './benchmark.mjs';
import {medianGap,vacancyComparison,rangeScale,money,decode,compare,occupations,validateExport,csvCell} from './model.mjs';
const $=id=>document.getElementById(id),key='coolcode:wagewindow:plans';
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
let index,config,rows={},plans=[],cache=new Map(),sequence=0,ready=false;
const query = new URLSearchParams(location.search);
const regionName=id=>{const r=index.regions[id];return r?id==='ER00'?r.name:r.name+' · '+r.province:id;};
const val=n=>n===null?'Not published':money(n);
const unit=e=>e.annual?'year':'hour';
function inputs(){return {offer:Number($('offer').value),unit:$('offer-unit').value,hours:Number($('hours').value),weeks:Number($('weeks').value)};}
function chosen(){return [$('region-a').value,$('region-b').value].map(id=>({id,name:regionName(id),estimate:decode(rows[id],index)}));}
function title(){const n=$('occupation').value;return `${index.occupations[n]?.name||'No matching occupation'} · NOC ${n}`;}
const shortcuts=[];
let showOffer=false;
function pickJob(noc) {
  $('search').value='';
  renderOccupations(noc);
  $('occupation').dispatchEvent(new Event('change',{bubbles:true}));
  $('wage-compare').scrollIntoView({block:'start'});
  $('occupation').focus({preventScroll:true});
}
function setupShortcuts(){
  for(const [noc,label] of Object.entries(config.shortcuts)){
    if(!Object.hasOwn(index.occupations,noc))continue;
    const button=el('button',label);
    button.type='button';
    button.dataset.noc=noc;
    button.title=index.occupations[noc].name+' · NOC '+noc;
    button.addEventListener('click',()=>pickJob(noc));
    shortcuts.push(button);
    $('quick-jobs').append(button);
  }
  $('quick-jobs').hidden=shortcuts.every(b=>b.hidden);
  $('swap').addEventListener('click',()=>{
    const first=$('region-a').value;
    $('region-a').value=$('region-b').value;
    $('region-b').value=first;
    $('region-b').dispatchEvent(new Event('change',{bubbles:true}));
  });
  $('national').hidden=!Object.hasOwn(index.regions,'ER00');
  $('national').addEventListener('click',()=>{
    $('region-b').value='ER00';
    $('region-b').dispatchEvent(new Event('change',{bubbles:true}));
  });
}
function renderOccupations(selected=$('occupation').value) {
  const matches=occupations(index,$('search').value);
  $('occupation').replaceChildren();
  for(const [id,x] of matches){
    const o=el('option',x.name+' · '+id);
    o.value=id;
    $('occupation').append(o);
  }
  if(matches.some(([id])=>id===selected)) $('occupation').value=selected;
  $('occupation-count').textContent='('+matches.length+' of '+index.occupation_count+')';
}
async function loadOccupation(){
  for(const button of shortcuts) button.setAttribute('aria-pressed',String(button.dataset.noc===$('occupation').value));
  $('swap').disabled=$('national').disabled=true;
  const token=++sequence,noc=$('occupation').value;
  ready=false;
  rows={};
  for(const id of ['table-caption','copy-note','comparison','wages','schedule','rank-note','table-job','offer-summary'])$(id).replaceChildren();
  $('manual-link').hidden=$('rank-note').hidden=true;
  for(const id of ['save','csv','copy-link','show-marker','nearby','copy-pay'])$(id).disabled=true;
  $('occupation-title').textContent=index.occupations[noc]?.name||'No matching occupation';
  $('selected-job').textContent=noc?'Job Bank · NOC '+noc:'Job Bank estimates';
  if(!noc){
    $('status').textContent='No occupation matches. Try a broader term or a five-digit NOC code.';
    $('offer-summary').textContent='Choose an occupation to compare your offer.';
    $('occupation').disabled=true;
    return;
  }
  $('occupation').disabled=false;
  $('status').textContent='Loading wage estimates…';
  try {
    const shard=noc[0];
    if(!cache.has(shard)){
      const response=await fetch(new URL(`./data/${shard}.json?v=${index.data_version}`,import.meta.url));
      if(!response.ok)throw new Error('Wage rows could not be loaded.');
      const payload=await response.json();
      if(payload.data_version!==index.data_version)throw new Error('The public edition changed while this tab was open. Reload to use its matching index and wage rows.');
      cache.set(shard,payload.occupations);
    }
    if(token!==sequence)return;
    rows=cache.get(shard)[noc]||{};
    ready=true;
    $('status').textContent='';
    $('directory').textContent=`${index.occupation_count} occupations · ${index.region_count} places · ${index.row_count.toLocaleString('en-CA')} source rows · ${index.published_median_count.toLocaleString('en-CA')} published medians`;
    render();
    table();
  }catch(e){
    if(token===sequence)$('status').textContent=e.message+' Please reload or use the official source.';
  }
}
// Load the same small public table once, without passing selections or pay.
let vacancyData;
function showVacancies(cards,regions,noc) {
  const target=document.createElement('div');
  cards.append(target);
  vacancyData ??= fetch('/vacancywindow/data/wage-context.json',{
    credentials:'omit',referrerPolicy:'no-referrer'
  }).then(r=>r.ok?r.json():null).catch(()=>null);
  vacancyData.then(snapshot=>{
    if(!target.isConnected) return;
    const result=vacancyComparison(snapshot,regions.map(r=>r.id),noc);
    if(!result) return;
    const link=el('a','Check openings and average offers in Vacancy Window →');
    link.href=result.url;
    link.referrerPolicy='no-referrer';
    target.className='vacancies';
    target.append(el('strong','Vacancy rates across all occupations · '+result.quarter),
      ...result.pair.map(value=>el('span',value)),link,
      el('small','Statistics Canada · Share of jobs open for recruitment. '+result.legend),
      el('small','This link shares the places and occupation code. Your pay and hours stay here.'));
  });
}
function render(){
  if (!ready) return;
  const cards=$('comparison'), regions=chosen();
  $('copy-link').disabled=false;
  $('copy-note').textContent='';
  $('manual-link').hidden=true;
  const scale=rangeScale(regions.map(r=>r.estimate));
  cards.replaceChildren();
  $('swap').disabled=regions[0].id===regions[1].id;
  $('national').disabled=regions[1].id==='ER00';
  const gap=medianGap(regions[0].estimate,regions[1].estimate);
  if(regions[0].id!==regions[1].id && gap!==null){
    let names=regions.map(r=>index.regions[r.id].name);
    if(names[0]===names[1]) names=regions.map(r=>r.name);
    const [higher,lower]=gap>0 ? names : names.reverse();
    const text=gap===0 ? 'Both regions report the same median.' :
      `Median pay in ${higher} is ${money(Math.abs(gap))} per ${unit(regions[0].estimate)} higher than in ${lower}.`;
    const highlight=el('p',text);
    highlight.className='median-gap';
    cards.append(highlight);
  }
  if(regions[0].id===regions[1].id)cards.append(el('p','Both regions are the same. Choose another area for a comparison.'));
  else if(gap===null)cards.append(el('p','A gap needs two consistent medians with the same unit and reference period.'));
  if (scale) {
    const legend=el('div','');
    legend.className='legend';
    const toggle=el('button','');
    toggle.type='button';
    toggle.id='marker-toggle';
    toggle.className='secondary';
    toggle.onclick=()=>{showOffer=!showOffer;offer();};
    legend.append(el('small','Low to high · Dot = median · Scale $0 to '+money(scale.max)+' per '+(scale.annual?'year':'hour')),toggle);
    cards.append(legend);
  }
  regions.forEach((r,i)=>{
    const a=document.createElement('article'), e=r.estimate;
    const h=el('h3',r.name);
    h.prepend(el('span',i?'B':'A'));
    a.append(h);
    cards.append(a);
    if (!e) {a.append(el('p','No row in this capture.')); return;}
    if (e.inconsistent) a.append(el('p','Source quality warning. The published low, median and high are out of order. Offer comparison is unavailable.'));
    const pay=el('div','');
    pay.className='pay';
    for(const [label,amount] of [['Low',e.low],['Median',e.median],['High',e.high]]){
      const entry=el('div','');
      entry.append(el('span',label),el('strong',val(amount)));
      if (val(amount).length>8) entry.lastChild.className='wide';
      pay.append(entry);
    }
    a.append(el('small','CAD per '+unit(e)+' · '+(e.period==='NA'?'Reference period unavailable':e.period)));
    const positions=scale?.positions[i];
    if (positions) {
      const [low,median,high]=positions;
      const track=el('div','');
      track.className='track';
      track.setAttribute('aria-hidden','true');
      for (const [key,value] of Object.entries({low,median,high})) track.style.setProperty('--'+key,value+'%');
      a.append(track);
    }
    a.append(pay);
    const detail=document.createElement('details');
    detail.append(el('summary','Source and benefits'),
      el('small',(e.source||'Source unavailable')+' · Revision '+(e.revision||'not supplied')));
    if (e.benefits!==null) detail.append(el('small',e.benefits+'% of employees had non-wage benefits in source data.'));
    const link=el('a','Open the Job Bank wage download');
    link.href=index.source_url;
    detail.append(el('small','Find NOC '+$('occupation').value+' in '+r.name+' ('+r.id+').'),link);
    a.append(detail);
    if(e.comment){
      const target=e.median===null?a:detail;
      target.append(el('p',e.comment));
    }
    const badge=el('p','');
    badge.className='offer-badge';
    badge.hidden=true;
    a.append(badge);
  });
  const share=el('a','Link to these regions and occupation');
  share.id='share-selection';
  share.href='./?'+new URLSearchParams({noc:$('occupation').value,region:regions[0].id,other:regions[1].id})+'#wage-compare';
  const note=el('small','');
  note.className='public-link';
  note.append(share,' · Excludes your offer and hours');
  cards.append(note);
  showVacancies(cards,regions,$('occupation').value);
  offer();
}
function currentPay() {
  if(['offer','hours','weeks'].some(id=>!$(id).value.trim()))return null;
  const v=inputs();
  try {schedule(v);return v;}catch{return null;}
}
function updateMarkers(pay){
  const toggle=$('marker-toggle');
  const regions=chosen();
  const scale=rangeScale(regions.map(r=>r.estimate));
  if(toggle){
    toggle.textContent=showOffer?'Hide offer':'Show offer';
    toggle.setAttribute('aria-pressed',String(showOffer));
  }
  document.querySelectorAll('#comparison article').forEach((article,i)=>{
    const bar=article.querySelector('.track'),badge=article.querySelector('.offer-badge');
    if(!badge)return;
    bar?.replaceChildren();
    badge.hidden=!showOffer||!toggle;
    if(badge.hidden)return;
    if(!pay){badge.textContent='Enter valid pay and hours below.';return;}
    const c=compare(regions[i].estimate,pay.offer,pay.unit,pay.hours,pay.weeks);
    if(!c){badge.textContent='No comparable median.';return;}
    const position=bar?offerPosition(c.amount,scale.max):null;
    const marker=el('i','');
    if(typeof position==='number'){
      marker.style.left=position+'%';
      bar.append(marker);
    }
    const gap=Math.round(Math.abs(c.difference)*100)/100;
    const link=el('a','Edit offer');
    link.href='#offer-form';
    badge.replaceChildren('Offer '+money(c.amount)+'/'+c.unit+' · '+
      (gap===0?'At median':money(gap)+(c.difference>0?' above':' below')+' median')+
      (position==='above'?' (above scale)':'')+' · ',link);
  });
}
function offer() {
  if(!ready)return;
  const pay=currentPay();
  $('schedule').replaceChildren();
  $('save-state').textContent='';
  $('save').disabled=!pay||chosen().some(r=>!r.estimate);
  for(const id of ['csv','nearby','copy-pay'])$(id).disabled=!pay;
  $('show-marker').disabled=!pay||!$('marker-toggle');
  updateMarkers(pay);
  if(!pay){
    $('offer-summary').textContent='Enter an offer from $0 to $100,000,000, 1–100 hours a week and 1–52 paid weeks a year.';
    return;
  }
  const values=schedule(pay);
  for(const [label,key] of [['Per hour','hourly'],['Paid week','week'],['Monthly average','monthly'],['Per year','annual']]){
    const cell=el('div','');
    cell.append(el('span',label),el('strong',money(values[key])));
    $('schedule').append(cell);
  }
  const messages=[money(values.hourly)+'/hour ≈ '+money(values.annual)+'/year · '+title()];
  for(const r of chosen()) {
    const c=compare(r.estimate,pay.offer,pay.unit,pay.hours,pay.weeks);
    if(!c)messages.push(r.name+' · '+(r.estimate?.inconsistent?'Published values are inconsistent':'No median available')+', offer comparison unavailable.');
    else {
      const gap=Math.round(Math.abs(c.difference)*100)/100;
      messages.push(r.name+' · '+(gap===0?'At the published median':money(gap)+'/'+c.unit+(c.difference<0?' below':' above')+' the median'+
        (c.percent===null?'':' ('+Math.abs(c.percent).toFixed(1)+'%)')));
    }
  }
  $('offer-summary').textContent=messages.join('\n');
}
function table(){
  if(!ready)return;
  drawTable({index,rows,config,title:title(),regionName,pay:currentPay(),
    select:(key,id)=>{
      const select=$('region-'+key);
      select.value=id;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      $('wage-compare').scrollIntoView();
      select.focus({preventScroll:true});
    }});
}
function locate(id){
  $(id).scrollIntoView({block:'start'});
  $(id).focus({preventScroll:true});
}
$('show-marker').onclick=()=>{
  showOffer=true;
  offer();
  locate('occupation-title');
};
$('nearby').onclick=()=>{
  $('region-filter').value='';
  $('area').value='';
  $('order').value='near';
  table();
  locate('all-regions');
};
$('copy-pay').onclick=()=>{
  const {offer,unit,hours,weeks}=inputs();
  for(const [id,value] of Object.entries({pay:offer,unit,hours,weeks}))$('new-'+id).value=value;
  $('new-pay').dispatchEvent(new Event('input',{bubbles:true}));
  locate('raise-form');
};
$('copy-link').onclick=async()=>{
  const url=$('share-selection')?.href;
  if(!url)return;
  $('manual-link').hidden=true;
  try{
    await navigator.clipboard.writeText(url);
    if(url===$('share-selection')?.href)$('copy-note').textContent='Link copied. Offer and hours excluded.';
  }catch{
    if(url!==$('share-selection')?.href)return;
    $('manual-link').value=url;
    $('manual-link').hidden=false;
    $('manual-link').select();
    $('copy-note').textContent='Copy this link. It excludes your offer and hours.';
  }
};
$('reset-filter').onclick=()=>{
  for(const id of ['region-filter','order','area'])$(id).value='';
  table();
};
function persist(){try{localStorage.setItem(key,JSON.stringify({schema:1,tool:'wagewindow',plans}));return true;}catch{$('status').textContent='Storage unavailable. Export a copy to keep your comparisons.';return false;}}
function saved(){const out=$('saved');out.replaceChildren();if(!plans.length)out.append(el('p','No comparisons saved yet.'));plans.forEach((p,i)=>{const a=document.createElement('article');a.append(el('h3',p.name),el('p',p.occupation),el('small',`${p.edition} edition · saved ${p.saved_at?.slice(0,10)||'previously'}`),el('p',`Offer ${money(p.offer)}/${p.unit} · ${p.hours} h/week · ${p.weeks} paid weeks`));for(const r of p.regions){const e=r.estimate;if(e.inconsistent)a.append(el('p','Source quality warning: the published low, median and high are out of order. Values are shown as reported; offer comparison is unavailable.'));a.append(el('p',`${r.name}: median ${val(e.median)}${e.median===null?'':`/${unit(e)}`} · reference ${e.period||'not supplied'}`));}const b=el('button','Remove');b.className='secondary';b.onclick=()=>{plans.splice(i,1);persist();saved();};a.append(b);out.append(a);});}
function download(name,value,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('save').onclick=()=>{try{if(!ready)return;if(plans.length>=config.max_saved)throw new Error('Export or remove a saved comparison first.');const p={name:$('plan-name').value.trim()||'Wage comparison',occupation:title(),noc:$('occupation').value,regions:chosen(),edition:index.edition,checked_at:index.checked_at,source_url:index.source_url,saved_at:new Date().toISOString(),...inputs()};validateExport({schema:1,tool:'wagewindow',plans:[p]});plans.push(p);const ok=persist();saved();$('save-state').textContent=ok?'Comparison saved on this device.':'Storage unavailable. Export your plans to keep a copy.';}catch(e){$('save-state').textContent=e.message;}};
$('csv').onclick=()=>{if(!ready)return;const v=inputs(),lines=[['Occupation','NOC','Region','Low CAD','Median CAD','High CAD','Unit','Source','Reference period','Revision','Edition','Checked','Offer CAD','Offer unit','Hours/week','Weeks/year','Source URL']];for(const r of chosen()){const e=r.estimate;lines.push([index.occupations[$('occupation').value].name,$('occupation').value,r.name,e?.low,e?.median,e?.high,e?unit(e):'',e?.source,e?.period,e?.revision,index.edition,index.checked_at,v.offer,v.unit,v.hours,v.weeks,index.source_url]);}download('wagewindow-comparison.csv',lines.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');};
$('export').onclick=()=>download('wagewindow-plans.json',JSON.stringify({schema:1,tool:'wagewindow',plans},null,2),'application/json');
$('import').onchange=async()=>{try{const f=$('import').files[0];if(!f)return;if(f.size>2000000)throw new Error('Choose a JSON export smaller than 2 MB.');const incoming=validateExport(JSON.parse(await f.text()));if(plans.length+incoming.length>config.max_saved)throw new Error('Import would exceed the saved-comparison limit.');plans.push(...incoming);const ok=persist();saved();if(ok)$('plan-status').textContent=`Imported ${incoming.length} comparisons.`;}catch(e){$('plan-status').textContent=e.message;}finally{$('import').value='';}};
$('clear').onclick=()=>{plans=[];persist();saved();$('plan-status').textContent='Saved comparisons cleared.';};
$('occupation').addEventListener('change',loadOccupation);
for(const id of ['region-a','region-b'])$(id).addEventListener('change',()=>{render();table();});
for(const id of ['offer','offer-unit','hours','weeks'])$(id).addEventListener('input',()=>{
  offer();
  if($('order').value==='near')table();
});
for(const id of ['order','area'])$(id).addEventListener('change',table);
$('region-filter').addEventListener('input',table);
async function initialise(){
try{[index,config]=await Promise.all([fetch('./data/index.json').then(r=>{if(!r.ok)throw new Error('Wage directory is unavailable.');return r.json();}),fetch('./config.json').then(r=>r.json())]);$('edition').textContent=`${index.edition} release · checked ${index.checked_at.slice(0,10)}`;if(index.status!=='ok'||(Date.now()-Date.parse(index.checked_at))/86400000>config.stale_days)$('edition').append(el('strong',' · Older capture: verify the official dataset.'));$('raw-file').href=index.source_url;$('dataset').href=index.dataset_url;$('download-source').href=index.source_url;for(const id of ['region-a','region-b']){for(const [rid]of Object.entries(index.regions)){const o=el('option',regionName(rid));o.value=rid;$(id).append(o);}}const regions = document.body.dataset.useCase === 'nurse-wages-halifax-lower-mainland' ? ['ER1250','ER5920'] : config.default_regions;
const fromVacancies=query.get('via')==='vacancywindow';
if(fromVacancies) {
  const valid=['region','other'].every(k=>Object.hasOwn(index.regions,query.get(k))) &&
    query.get('region')!==query.get('other') && (!query.has('noc') || Object.hasOwn(index.occupations,query.get('noc')));
  if(!valid) {
    const reset=el('a','Choose a new comparison');
    reset.href='./';
    $('status').replaceChildren('The linked regions or occupation are unavailable in this edition. ',reset);
    $('wage-compare').hidden=true;
    $('offer-form').hidden=true;
    $('all-regions').hidden=true;
    return;
  }
  const message=el('p',query.has('noc')?'Back from Vacancy Window with the same occupation and selected areas.':'Areas from Vacancy Window. Choose an occupation to replace the example below.');
  message.className='hint';
  $('wage-compare').before(message);
  $('occupation').addEventListener('change',()=>message.remove(),{once:true});
  $('search').addEventListener('input',()=>message.remove(),{once:true});
  for(const key of ['region-a','region-b']) $(key).addEventListener('change',()=>message.remove(),{once:true});
}
for (const [i, key] of ['region', 'other'].entries()) {
  const value = query.get(key);
  $(i === 0 ? 'region-a' : 'region-b').value = Object.hasOwn(index.regions, value) ? value : regions[i];
}
$('hours').value=config.hours_per_week;$('weeks').value=config.weeks_per_year;try{const raw=localStorage.getItem(key);if(raw)plans=validateExport(JSON.parse(raw));}catch{$('status').textContent='Saved comparisons could not be read; public data remains available.';}for(const [noc,x]of occupations(index,'')){const o=el('option',`${x.name} · ${noc}`);o.value=noc;$('occupation').append(o);}const initialNoc = document.body.dataset.useCase === 'nurse-wages-halifax-lower-mainland' ? '31301' : config.default_noc;
if (!index.occupations[initialNoc] && document.body.dataset.useCase) throw new Error('Nursing occupation missing from this edition.');
const requestedNoc = query.get('noc');
$('occupation').value = Object.hasOwn(index.occupations, requestedNoc) ? requestedNoc
  : (index.occupations[initialNoc] ? initialNoc : Object.keys(index.occupations)[0]);$('occupation-count').textContent=`(${index.occupation_count})`;saved();
finder(index,pickJob,()=>{renderOccupations();loadOccupation();});
setupShortcuts();
if($('search').value)renderOccupations();
await loadOccupation();}catch(e){$('status').textContent=e.message+' Use the official wage dataset link below.';$('save').disabled=true;}

}
await initialise();
if(['#all-regions','#wage-compare','#raise-form','#offer-form','#occupation-title','#saved-plans','#dataset-info','#old-pay'].includes(location.hash)){
  $(location.hash.slice(1)).scrollIntoView();
}
