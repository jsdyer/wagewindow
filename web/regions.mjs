import {money} from './model.mjs';
import {regionList} from './benchmark.mjs';

const $=id=>document.getElementById(id);
function el(tag,text,cls) {
  const node=document.createElement(tag);
  node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function reason(e) {
  if(!e)return 'No row';
  if(e.inconsistent)return 'Inconsistent range';
  if(e.median===null)return 'No median';
  return 'Unknown period';
}

export function drawTable({index,rows,config,title,regionName,select,pay}) {
  const filter=$('region-filter').value,area=$('area').value,order=$('order').value;
  const out=$('wages'),note=$('rank-note');
  out.replaceChildren();
  note.replaceChildren();
  note.hidden=!order;
  $('table-job').textContent=title;
  if(order==='near'&&!pay) {
    $('table-caption').textContent='Unable to calculate distances from your offer.';
    note.textContent='Enter a valid offer, hours and weeks above or change the order.';
    return;
  }
  const {entries,groups}=regionList(index,rows,config.single_regions,{filter,area,order,pay:order==='near'?pay:null});
  const maxes=new Map([...groups].map(([key,group])=>[key,Math.max(...group.map(item=>item.e.median))]));
  const count=entries.filter(item=>item.key).length;
  if(order) {
    const intro=order==='near'?'Closest to '+money(pay.offer)+' per '+pay.unit+' at '+pay.hours+' hours × '+pay.weeks+' weeks. ':order==='low'?'Lowest median first. ':'Highest median first. ';
    note.textContent=intro+'Only medians with the same period and pay unit are sorted together. Each group’s bars run from $0 to its highest median. Unranked rows appear last.';
  }
  $('table-caption').textContent=entries.length?entries.length+' of '+index.region_count+' places · '+count+' comparable medians · '+index.edition+' Job Bank edition':'No places match. Try another region or reset the filters.';
  let previous;
  const fragment=document.createDocumentFragment();
  for(const {id,e,key,difference} of entries) {
    const name=regionName(id);
    if(order&&key!==previous) {
      const row=el('tr','','group-row');
      const heading=el('th',key?key.replace(' / ',' · CAD per ')+' · '+groups.get(key).length+' places':'Unranked · no comparable median');
      heading.colSpan=7;
      row.append(heading);fragment.append(row);
      previous=key;
    }
    const row=el('tr','','place-row');
    row.dataset.id=id;
    const heading=el('th',name);
    heading.scope='row';
    if(order&&!key)heading.append(el('small',reason(e)));
    row.append(heading);
    for(const [field,label] of [['low','Low'],['median','Median'],['high','High']]) {
      const cell=el('td',Number.isFinite(e?.[field])?money(e[field]):'Not published');
      cell.dataset.label=label;
      if(field==='median'&&key&&order) {
        const bar=el('div','','mini-bar');
        bar.setAttribute('aria-hidden','true');
        const maximum=maxes.get(key);
        bar.style.setProperty('--width',(maximum?100*e.median/maximum:0)+'%');
        cell.append(bar);
        if(difference!==null) {
          const gap=Math.round(Math.abs(difference)*100)/100;
          cell.append(el('small',gap===0?'Same as offer':money(gap)+(difference>0?' below offer':' above offer')));
        }
      }
      row.append(cell);
    }
    for(const [label,value] of [['Unit',e?'CAD/'+(e.annual?'year':'hour'):'—'],['Period',e?.period==='NA'?'Unavailable':e?.period||'—']]) {
      const cell=el('td',value);
      cell.dataset.label=label;
      row.append(cell);
    }
    const actions=el('td','','picks');
    for(const key of ['a','b']) {
      const label=key.toUpperCase(),button=el('button',label,'secondary pick-'+key);
      button.type='button';
      button.title='Set '+name+' as region '+label;
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String($('region-'+key).value===id));
      button.onclick=()=>select(key,id);
      actions.append(button);
    }
    row.append(actions);
    fragment.append(row);
  }
  out.append(fragment);
}
