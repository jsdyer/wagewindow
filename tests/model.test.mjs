import test from 'node:test';import assert from 'node:assert/strict';
import {rangeScale,convert,compare,decode,occupations,validateExport,csvCell} from '../web/model.mjs';
test('hourly and annual rates convert once under explicit assumptions',()=>{assert.equal(convert(35,'hour','year',40,50),70000);assert.equal(convert(70000,'year','year',40,50),70000);assert.equal(convert(70000,'year','hour',40,50),35);assert.equal(compare({median:70000,annual:true},35,'hour',40,50).difference,0);});
test('missing estimates remain null and no percentile is invented',()=>{assert.equal(compare({median:null,annual:false},35,'hour',40,50),null);const c=compare({median:20,annual:false},30,'hour',40,50);assert.equal(c.percent,50);assert.equal(c.percentile,undefined);});
test('published source inconsistencies are preserved but excluded from derived comparisons',()=>{const e=decode([73872,530709,309016,1,0,'2024-2025','2026-11-18',0,null],{sources:['CIHI'],comments:['']});assert.equal(e.median,530709);assert.equal(e.inconsistent,true);assert.equal(compare(e,600000,'year',40,52),null);});
test('search includes arbitrary added occupations, codes and French titles',()=>{const i={occupations:{99999:{name:'New occupation',name_fr:'Nouvelle profession'}}};assert.equal(occupations(i,'99999').length,1);assert.equal(occupations(i,'Nouvelle').length,1);assert.equal(occupations(i,'unknown').length,0);});
test('invalid conversion assumptions reject',()=>{for(const x of ['',0,-3,101,Infinity])assert.throws(()=>convert(35,'hour','year',x,52));assert.throws(()=>convert(35,'hour','year',40,53));});
test('exports preserve earlier capture values and reject malformed data',()=>{const e={low:10,median:20,high:30,annual:false,period:'2021',source:'Old source'},p={name:'old',occupation:'Old job',regions:[{name:'New town',estimate:e},{name:'Old town',estimate:e}],edition:2023,hours:35,weeks:50,offer:25,unit:'hour'};assert.deepEqual(validateExport({schema:1,tool:'wagewindow',plans:[p]}),[p]);assert.throws(()=>validateExport({schema:1,tool:'other',plans:[]}));});
test('CSV quotes and spreadsheet formula injection are escaped',()=>{assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell('a"b'),'"a""b"');});

test('Wage ranges share a zero baseline and never mix units or plot incomplete records',()=>{
  const a={low:10,median:25,high:40,annual:false}, b={...a,high:50};
  assert.deepEqual(rangeScale([a,b]),{max:50,annual:false,positions:[[20,50,80],[20,50,100]]});
  assert.equal(rangeScale([a,{...b,annual:true}]),null);
  assert.equal(rangeScale([null,{...a,median:null}]),null);
  assert.deepEqual(rangeScale([a,{...b,inconsistent:true}]).positions,[[25,62.5,100],null]);
});

import {vacancyComparison} from '../web/model.mjs';
test('Same-quarter comparison requires distinct, exact and publishable geographies',()=>{
  const a=['2021S05001250','Halifax, Nova Scotia',0,'A'];
  const b=['2021S05005920','Lower Mainland-Southwest, British Columbia',2.5,'E'];
  const snapshot={period:'2026-07',rates:[b,a]};
  const compare=changes=>vacancyComparison({...snapshot,...changes},['ER1250','ER5920'],'31301');
  const result=compare();
  assert.equal(result.quarter,'2026 Q3');
  assert.deepEqual(result.pair,['Halifax, Nova Scotia · 0.0% [A]','Lower Mainland-Southwest, British Columbia · 2.5% [E]']);
  assert.equal(result.url,'https://coolcode.ca/vacancywindow/?via=wagewindow&group=quarterly&period=2026-07&region=ER1250&other=ER5920&noc=31301#output');
  for(const rates of [[a,a,b],[b],[a,['','Pooled',2,'A']],[a,[b[0],b[1],null,'F']],[a,[b[0],b[1],2,'F']]]) {
    assert.equal(compare({rates}),null);
  }
  assert.equal(compare({period:'2026-08'}),null);
  assert.equal(vacancyComparison(snapshot,['ER1250','ER1250'],'31301'),null);
  assert.equal(vacancyComparison(snapshot,['ER1250','ER5920'],'31301&offer=50'),null);
  assert.equal(compare({rates:[a,['2021A000259','British Columbia',3,'A']]}),null);
});

import {medianGap} from '../web/model.mjs';
test('median differences only combine compatible published values',()=>{
  const a={median:32.10,annual:false,period:'2024–2025'};
  const b={...a,median:28.77};
  assert.equal(medianGap(a,b),3.33);
  assert.equal(medianGap(b,a),-3.33);
  assert.equal(medianGap(a,a),0);
  for(const other of [null,{median:null},{inconsistent:true},{period:'2021'},{annual:true}])
    assert.equal(medianGap(a,other && {...b,...other}),null);
  assert.equal(medianGap({...a,period:'NA'},{...b,period:'NA'}),null);
});
