import {medianGap,vacancyComparison,rangeScale,money,decode,convert,compare,occupations,validateExport,csvCell} from './model.mjs';
const $=id=>document.getElementById(id),key='coolcode:wagewindow:plans';
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
let index,config,rows={},plans=[],cache=new Map(),sequence=0,ready=false;
const query = new URLSearchParams(location.search);
const regionName=id=>{const r=index.regions[id];return r?`${r.name} · ${r.province}`:id;};
const val=n=>n===null?'Not published':money(n);
const unit=e=>e.annual?'year':'hour';
function inputs(){return {offer:Number($('offer').value),unit:$('offer-unit').value,hours:Number($('hours').value),weeks:Number($('weeks').value)};}
function chosen(){return [$('region-a').value,$('region-b').value].map(id=>({id,name:regionName(id),estimate:decode(rows[id],index)}));}
function title(){const n=$('occupation').value;return `${index.occupations[n]?.name||'No matching occupation'} · NOC ${n}`;}
const shortcuts=[...document.querySelectorAll('#quick-jobs [data-noc]')];
function setupShortcuts(){
  for(const button of shortcuts){
    const noc=button.dataset.noc;
    if(!Object.hasOwn(index.occupations,noc)) {
      button.hidden=true;
      continue;
    }
    button.title=index.occupations[noc].name+' · NOC '+noc;
    button.disabled=false;
    button.addEventListener('click',()=>{
      $('search').value='';
      renderOccupations(noc);
      $('occupation').dispatchEvent(new Event('change',{bubbles:true}));
      $('wage-compare').scrollIntoView({block:'start'});
      $('occupation').focus({preventScroll:true});
    });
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
  $('table-caption').textContent='';
  const token=++sequence,noc=$('occupation').value;ready=false;rows={};$('save').disabled=true;$('csv').disabled=true;$('comparison').replaceChildren();$('wages').replaceChildren();$('occupation-title').textContent=title();$('offer-summary').textContent='';if(!noc){$('status').textContent='No occupation matches. Try a broader term or a five-digit NOC code.';return;}try{const shard=noc[0];if(!cache.has(shard)){const response=await fetch(new URL(`./data/${shard}.json?v=${index.data_version}`,import.meta.url));if(!response.ok)throw new Error('Wage rows could not be loaded.');const payload=await response.json();if(payload.data_version!==index.data_version)throw new Error('The public edition changed while this tab was open. Reload to use its matching index and wage rows.');cache.set(shard,payload.occupations);}if(token!==sequence)return;rows=cache.get(shard)[noc]||{};ready=true;$('status').textContent=`${index.occupation_count} occupations · ${index.region_count} regions · ${index.row_count.toLocaleString()} source rows (${index.published_median_count.toLocaleString()} published medians)`;render();table();}catch(e){if(token===sequence)$('status').textContent=e.message+' Please reload or use the official source.';}}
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
  if (scale) {
    cards.append(el('small', 'Bars run from low to high. The dot marks the median. Scale from $0 to '+money(scale.max)+' per '+(scale.annual?'year':'hour')+'.'));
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
    if(e.comment)a.append(el('p',e.comment));
  });
  const share=el('a','Link to these regions and occupation');
  share.href='./?'+new URLSearchParams({noc:$('occupation').value,region:regions[0].id,other:regions[1].id})+'#wage-compare';
  const note=el('small','');
  note.append(share,' · Excludes your offer and hours');
  cards.append(note);
  showVacancies(cards,regions,$('occupation').value);
  offer();
}
function offer(){if(!ready)return;try{const v=inputs();if($('offer').value.trim()===''||$('hours').value.trim()===''||$('weeks').value.trim()==='')throw new Error('Enter an offer, paid hours and paid weeks.');const annual=convert(v.offer,v.unit,'year',v.hours,v.weeks),hourly=convert(v.offer,v.unit,'hour',v.hours,v.weeks);const messages=[`Your assumptions: ${money(hourly)}/hour ≈ ${money(annual)}/year.`];for(const r of chosen()){const c=compare(r.estimate,v.offer,v.unit,v.hours,v.weeks);messages.push(c?`${r.name}: ${money(Math.abs(c.difference))}/${c.unit} ${c.difference<0?'below':c.difference>0?'above':'from'} the published median${c.percent===null?'':` (${Math.abs(c.percent).toFixed(1)}% difference)`}.`:`${r.name}: ${r.estimate?.inconsistent?'published values are inconsistent':'no median available'}; offer comparison unavailable.`);}$('offer-summary').textContent=messages.join('\n');$('save').disabled=chosen().some(r=>!r.estimate);$('csv').disabled=false;}catch(e){$('offer-summary').textContent=e.message;$('save').disabled=true;$('csv').disabled=true;}}
function table(){const q=$('region-filter').value.toLowerCase(),entries=Object.entries(index.regions).filter(([id])=>regionName(id).toLowerCase().includes(q));$('wages').replaceChildren();for(const [id]of entries){const e=decode(rows[id],index),tr=document.createElement('tr');for(const v of [regionName(id),e?val(e.low):'No row',e?val(e.median):'No row',e?val(e.high):'No row',e?`CAD/${unit(e)}`:'—',e?.period==='NA'?'Not available':e?.period||'—'])tr.append(el('td',v));const td=document.createElement('td'),b=el('button','Use B');b.className='secondary';b.setAttribute('aria-label',`Compare ${regionName(id)}`);b.onclick=()=>{$('region-b').value=id;render();$('region-b').focus();};td.append(b);tr.append(td);$('wages').append(tr);}$('table-caption').textContent=`${entries.length} of ${index.region_count} regions for ${title()} · ${index.edition} edition`;}
function persist(){try{localStorage.setItem(key,JSON.stringify({schema:1,tool:'wagewindow',plans}));return true;}catch{$('status').textContent='Storage unavailable. Export a copy to keep your comparisons.';return false;}}
function saved(){const out=$('saved');out.replaceChildren();if(!plans.length)out.append(el('p','No comparisons saved yet.'));plans.forEach((p,i)=>{const a=document.createElement('article');a.append(el('h3',p.name),el('p',p.occupation),el('small',`${p.edition} edition · saved ${p.saved_at?.slice(0,10)||'previously'}`),el('p',`Offer ${money(p.offer)}/${p.unit} · ${p.hours} h/week · ${p.weeks} paid weeks`));for(const r of p.regions){const e=r.estimate;if(e.inconsistent)a.append(el('p','Source quality warning: the published low, median and high are out of order. Values are shown as reported; offer comparison is unavailable.'));a.append(el('p',`${r.name}: median ${val(e.median)}${e.median===null?'':`/${unit(e)}`} · reference ${e.period||'not supplied'}`));}const b=el('button','Remove');b.className='secondary';b.onclick=()=>{plans.splice(i,1);persist();saved();};a.append(b);out.append(a);});}
function download(name,value,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('save').onclick=()=>{try{if(!ready)return;if(plans.length>=config.max_saved)throw new Error('Export or remove a saved comparison first.');const p={name:$('plan-name').value.trim()||'Wage comparison',occupation:title(),noc:$('occupation').value,regions:chosen(),edition:index.edition,checked_at:index.checked_at,source_url:index.source_url,saved_at:new Date().toISOString(),...inputs()};validateExport({schema:1,tool:'wagewindow',plans:[p]});plans.push(p);const ok=persist();saved();if(ok)$('status').textContent='Comparison saved on this device.';}catch(e){$('status').textContent=e.message;}};
$('csv').onclick=()=>{if(!ready)return;const v=inputs(),lines=[['Occupation','NOC','Region','Low CAD','Median CAD','High CAD','Unit','Source','Reference period','Revision','Edition','Checked','Offer CAD','Offer unit','Hours/week','Weeks/year','Source URL']];for(const r of chosen()){const e=r.estimate;lines.push([index.occupations[$('occupation').value].name,$('occupation').value,r.name,e?.low,e?.median,e?.high,e?unit(e):'',e?.source,e?.period,e?.revision,index.edition,index.checked_at,v.offer,v.unit,v.hours,v.weeks,index.source_url]);}download('wagewindow-comparison.csv',lines.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');};
$('export').onclick=()=>download('wagewindow-plans.json',JSON.stringify({schema:1,tool:'wagewindow',plans},null,2),'application/json');
$('import').onchange=async()=>{try{const f=$('import').files[0];if(!f)return;if(f.size>2000000)throw new Error('Choose a JSON export smaller than 2 MB.');const incoming=validateExport(JSON.parse(await f.text()));if(plans.length+incoming.length>config.max_saved)throw new Error('Import would exceed the saved-comparison limit.');plans.push(...incoming);const ok=persist();saved();if(ok)$('status').textContent=`Imported ${incoming.length} comparisons.`;}catch(e){$('status').textContent=e.message;}finally{$('import').value='';}};
$('clear').onclick=()=>{plans=[];persist();saved();$('status').textContent='Saved comparisons cleared.';};
$('search').addEventListener('input',()=>{if(index){renderOccupations();loadOccupation();}});$('occupation').addEventListener('change',loadOccupation);for(const id of ['region-a','region-b'])$(id).addEventListener('change',render);for(const id of ['offer','offer-unit','hours','weeks'])$(id).addEventListener('input',offer);$('region-filter').addEventListener('input',table);
async function initialise(){
try{[index,config]=await Promise.all([fetch('./data/index.json').then(r=>{if(!r.ok)throw new Error('Wage directory is unavailable.');return r.json();}),fetch('./config.json').then(r=>r.json())]);$('edition').textContent=`${index.edition} release · checked ${new Date(index.checked_at).toLocaleString()}`;if(index.status!=='ok'||(Date.now()-Date.parse(index.checked_at))/86400000>config.stale_days)$('edition').append(el('strong',' · Older capture: verify the official dataset.'));$('dataset').href=index.dataset_url;$('download-source').href=index.source_url;for(const id of ['region-a','region-b']){for(const [rid]of Object.entries(index.regions)){const o=el('option',regionName(rid));o.value=rid;$(id).append(o);}}const regions = document.body.dataset.useCase === 'nurse-wages-halifax-lower-mainland' ? ['ER1250','ER5920'] : config.default_regions;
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
  $('search').parentElement.insertBefore(message,$('search').previousElementSibling);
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
setupShortcuts();
if($('search').value)renderOccupations();
await loadOccupation();}catch(e){$('status').textContent=e.message+' Use the official wage dataset link below.';$('save').disabled=true;}

}
await initialise();
