import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {geography,offerPosition,regionList,schedule} from '../web/benchmark.mjs';
import {occupations} from '../web/model.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url),'utf8'));
const cfg=read('config.json'),index=read('data/index.json');
const pay={offer:78000,unit:'year',hours:37.5,weeks:52};
const area={regions:{},sources:['Example'],comments:['']};
const rows={};
function add(id,value,period='2024',annual=0,high=100) {
  area.regions[id]={name:'Example '+id,province:'AB'};
  rows[id]=[10,value,high,annual,0,period,'2026-01-01',0,null];
}
add('ER1234',40);
add('ER5678',40.5);
add('ER00',39.5);
add('ER99',20);
add('ER1010',null);
add('ER1110',50,'2024',0,35);
add('ER1235',78000,'2024',1,90000);
add('ER1236',55,'2023');
add('ER1237',30,'NA');
const places=opts=>regionList(area,rows,cfg.single_regions,opts);

test('Job Bank single-region codes remain in their prescribed group',()=>{
  assert.equal(geography('ER00',cfg.single_regions),'canada');
  assert.equal(geography('ER1250',cfg.single_regions),'local');
  assert.equal(geography('ER35',cfg.single_regions),'province');
  for(const code of ['ER1110','ER6010','ER6110','ER6210'])assert.equal(geography(code,cfg.single_regions),'province');
  const total=Object.keys(index.regions).filter(id=>geography(id,cfg.single_regions)==='province');
  assert.equal(total.length,13);
  assert.equal(geography('ER9999',[...cfg.single_regions,'ER9999']),'province');
});

test('The closest median is found separately by period and pay unit with both sides of a tie',()=>{
  const {entries,groups}=places({order:'near',pay});
  assert.equal(groups.size,3);
  const results=groups.get('2024 / hour');
  assert.deepEqual(results.map(e=>e.id),['ER1234','ER5678','ER00','ER99']);
  assert.deepEqual(results.map(e=>e.difference),[0,-0.5,0.5,20]);
  assert.equal(groups.get('2024 / year')[0].difference,0);
  assert.deepEqual(entries.filter(x=>!x.key).map(x=>x.id),['ER1010','ER1110','ER1237']);
  assert.throws(()=>places({order:'near'}));
});

test('Selection boundaries and both sort orders retain unranked records',()=>{
  assert.deepEqual(places({area:'province',order:'high'}).entries.map(e=>e.id),['ER99','ER1110']);
  assert.equal(places({filter:'AB ER12'}).entries.length,4);
  assert.equal(places({order:'low'}).groups.get('2024 / hour')[0].id,'ER99');
  assert.equal(places({order:'high'}).groups.get('2024 / hour')[0].id,'ER5678');
  assert.deepEqual(places({}).entries.map(e=>e.id),Object.keys(rows));
});

test('Offers convert once under the given paid schedule and cannot move chart endpoints',()=>{
  assert.deepEqual(schedule(pay),{hourly:40,week:1500,monthly:6500,annual:78000});
  assert.deepEqual(schedule({offer:30,unit:'hour',hours:40,weeks:50}),{hourly:30,week:1200,monthly:5000,annual:60000});
  assert.throws(()=>schedule({...pay,weeks:0}));
  assert.equal(offerPosition(40,50),80);
  assert.equal(offerPosition(0,50),0);
  assert.equal(offerPosition(40,40),100);
  assert.equal(offerPosition(41,40),'above');
  assert.equal(offerPosition(NaN,50),null);
});

test('Bilingual searches tolerate missing accents, extra spaces and NOC prefixes',()=>{
  const dictionary={occupations:{'99999':{name:'Clinical counsellors',name_fr:'Conseillers spécialisés'}}};
  for(const query of ['NOC 99999','specialises','spécialisés','counsellors   clin'])assert.equal(occupations(dictionary,query)[0][0],'99999');
  for(const code of Object.keys(cfg.shortcuts))assert.ok(index.occupations[code]);
});
