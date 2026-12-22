export const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'')
  .toLocaleLowerCase('en-CA').replace(/[^a-z0-9]+/g,' ').trim();

export const money=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:2}).format(n);
export function finite(v,min,max){const n=typeof v==='string'&&v.trim()===''?NaN:Number(v);if(!Number.isFinite(n)||n<min||n>max)throw new Error(`Enter a number from ${min} to ${max}.`);return n;}
export function decode(row,index){if(!row)return null;return {low:row[0],median:row[1],high:row[2],annual:Boolean(row[3]),inconsistent:row.slice(0,3).filter(x=>x!==null).some((x,i,a)=>i>0&&x<a[i-1]),source:index.sources[row[4]],period:row[5],revision:row[6],comment:index.comments[row[7]],benefits:row[8]};}
export function convert(value,from,to,hours,weeks){if(value===null)return null;hours=finite(hours,1,100);weeks=finite(weeks,1,52);value=finite(value,0,100000000);if(!['hour','year'].includes(from)||!['hour','year'].includes(to))throw new Error('Unsupported wage unit.');return from===to?value:from==='hour'?value*hours*weeks:value/(hours*weeks);}
export function compare(estimate,offer,unit,hours,weeks){if(!estimate||estimate.median===null||estimate.inconsistent)return null;const amount=convert(finite(offer,0,100000000),unit,estimate.annual?'year':'hour',hours,weeks);return {amount,difference:amount-estimate.median,percent:estimate.median===0?null:(amount/estimate.median-1)*100,unit:estimate.annual?'year':'hour'};}
export function occupations(index,query) {
  const words=fold(query).replace(/^noc (\d)/,'$1').split(' ');
  return Object.entries(index.occupations).filter(([noc,x])=>{
    const terms=fold([noc,x.name,x.name_fr].join(' '));
    return words.every(word=>terms.includes(word));
  });
}
export function validateExport(data){if(!data||data.tool!=='wagewindow'||data.schema!==1||!Array.isArray(data.plans)||data.plans.length>100)throw new Error('Choose a Wage Window export with at most 100 comparisons.');for(const p of data.plans){if(typeof p.name!=='string'||p.name.length>100||typeof p.occupation!=='string'||!Array.isArray(p.regions)||p.regions.length!==2||!Number.isInteger(p.edition))throw new Error('Invalid comparison record.');finite(p.hours,1,100);finite(p.weeks,1,52);finite(p.offer,0,100000000);if(!['hour','year'].includes(p.unit))throw new Error('Invalid offer unit.');for(const r of p.regions){if(typeof r.name!=='string'||!r.estimate||typeof r.estimate.annual!=='boolean')throw new Error('Invalid saved region.');for(const k of ['low','median','high'])if(r.estimate[k]!==null)finite(r.estimate[k],0,100000000);}}return data.plans;}
export function csvCell(s){let v=String(s??'');if(/^[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';}

// Keep both strips on the same zero-based scale. Never draw an incomplete
// range, compare hourly with annual amounts, or repair a publisher anomaly.
export function rangeScale(estimates) {
  const present = estimates.filter(Boolean);
  if (new Set(present.map(e => e.annual)).size > 1) return null;
  const complete = present.filter(e => !e.inconsistent &&
    [e.low, e.median, e.high].every(n => Number.isFinite(n) && n >= 0));
  const max = Math.max(0, ...complete.map(e => e.high));
  if (!max) return null;
  return {
    max, annual: complete[0].annual,
    positions: estimates.map(e => complete.includes(e)
      ? [e.low, e.median, e.high].map(value => value / max * 100) : null)
  };
}

// Match the reviewed 2021 SGC geography level and code. No town-name guesses
// or substitution of a combined survey region for one of its components.
export function vacancyComparison(snapshot,regions,noc) {
  if(!Array.isArray(snapshot?.rates) || !/^\d{4}-(01|04|07|10)$/.test(snapshot.period) ||
      !/^\d{5}$/.test(noc) || regions.length!==2 || regions[0]===regions[1]) return null;
  const grades={A:'excellent',B:'very good',C:'good',D:'acceptable',E:'use with caution'};
  const pair=[],flags=new Set();
  for(const id of regions) {
    if(!/^ER(?:\d{2}|\d{4})$/.test(id)) return null;
    const dguid=id==='ER00'?'2021A000011124':(id.length===4?'2021A0002':'2021S0500')+id.slice(2);
    const matches=snapshot.rates.filter(row=>Array.isArray(row) && row[0]===dguid);
    if(matches.length!==1) return null;
    const [,name,rate,quality]=matches[0];
    if(typeof name!=='string' || !name.trim() || !Number.isFinite(rate) || rate<0 || rate>100 ||
       !['','A','B','C','D','E'].includes(quality)) return null;
    if(quality) flags.add(quality);
    pair.push(name+' · '+rate.toFixed(1)+'%'+(quality?' ['+quality+']':''));
  }
  const {period}=snapshot;
  const quarter=period.slice(0,4)+' Q'+(1+(Number(period.slice(-2))-1)/3);
  const query=new URLSearchParams({via:'wagewindow',group:'quarterly',period,region:regions[0],other:regions[1],noc});
  const legend=flags.size?'Estimate quality · '+[...flags].sort().map(q=>q+' = '+grades[q]).join(', ')+'.':'';
  return {quarter,pair,legend,url:'https://coolcode.ca/vacancywindow/?'+query+'#output'};
}

// A difference needs the same pay unit and the same documented period.
export function medianGap(a,b) {
  if (!a || !b || !a.period || a.period==='NA' || a.period!==b.period ||
      a.annual!==b.annual || a.inconsistent || b.inconsistent ||
      !Number.isFinite(a.median) || !Number.isFinite(b.median)) return null;
  return (Math.round(a.median*100)-Math.round(b.median*100))/100;
}
