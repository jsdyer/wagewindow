import {compare, convert, decode, fold} from './model.mjs';

// The Job Bank file uses one economic-region row for each territory and PEI.
export function geography(code, singleRegions) {
  if(code==='ER00')return 'canada';
  return /^ER\d{2}$/.test(code)||singleRegions.includes(code)?'province':'local';
}

export function schedule({offer,unit,hours,weeks}) {
  const hourly=convert(offer,unit,'hour',hours,weeks);
  const annual=convert(offer,unit,'year',hours,weeks);
  return {hourly,week:annual/weeks,monthly:annual/12,annual};
}

// Key by the original method's time and units. A row with no reference
// period stays in the underlying table, never in a comparison group.
export function regionList(index,rows,singleRegions,{filter='',area='',order='',pay=null}={}) {
  const words=fold(filter).split(' ');
  const entries=[];
  for(const [id,region] of Object.entries(index.regions)) {
    if(area&&area!==geography(id,singleRegions))continue;
    const text=fold([region.name,region.name_fr,region.province,id].join(' '));
    if(!words.every(w=>text.includes(w)))continue;
    const e=decode(rows[id],index);
    const valid=e&&!e.inconsistent&&Number.isFinite(e.median)&&e.period&&e.period!=='NA';
    const key=valid?e.period+' / '+(e.annual?'year':'hour'):null;
    const difference=valid&&pay?compare(e,pay.offer,pay.unit,pay.hours,pay.weeks).difference:null;
    entries.push({id,e,key,difference});
  }
  const groups=new Map();
  for(const item of entries) {
    if(!item.key)continue;
    if(!groups.has(item.key))groups.set(item.key,[]);
    groups.get(item.key).push(item);
  }
  if(order==='near'&&!pay)throw new Error('Enter a valid offer and schedule first.');
  if(!order)return {entries,groups};
  const ordered=[];
  for(const key of [...groups.keys()].sort().reverse()) {
    const batch=groups.get(key);
    batch.sort((a,b)=>order==='near'?Math.abs(a.difference)-Math.abs(b.difference):
      (order==='low'?1:-1)*(a.e.median-b.e.median));
    ordered.push(...batch);
  }
  return {entries:ordered.concat(entries.filter(o=>!o.key)),groups};
}

export function offerPosition(amount,maximum) {
  if(!Number.isFinite(amount)||amount<0||!Number.isFinite(maximum)||maximum<=0)return null;
  return amount>maximum?'above':100*amount/maximum;
}
