import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {formatGrade,competencyAcquisitionLevel,competencyAcquisitionLabel} from '../src/calculations.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
test('medias competenciales visibles con dos decimales, sin redondear el nivel',()=>{
 const code=app.slice(app.indexOf('const competencySourceGrade='),app.indexOf('function competencyScaleLegend('));
 const render=runInNewContext(code+';competencyLevelChip',{formatGrade,competencyAcquisitionLevel,competencyAcquisitionLabel,esc:s=>String(s)});
 for(const [n,formatted,level] of [[.59583333,'0,60',4],[0,'0,00',4],[4.9999,'5,00',4],[6.4999,'6,50',3],[7.9999,'8,00',2],[10,'10,00',1]]){
  const html=render(n);
  assert(html.includes('competency-level-'+level+'"'));assert(html.includes(formatted+' / 10'));
  assert.deepEqual([...html.matchAll(/([\d]+,\d+) \/ 10/g)].map(m=>m[1]),[formatted,formatted]);
  assert.equal((html.match(/class="competency-source-grade/g)||[]).length,1);
 }
 assert(render(null).includes('Sin evidencias'));
 const mean=render(.59583333,'Media aritmética');
 assert(mean.includes('Media aritmética:'));assert(!mean.includes('Media original'));
 assert.equal((mean.match(/class="competency-source-grade/g)||[]).length,1);
});
test('tres matrices comparten geometría fija y representación exclusivamente numérica',()=>{
 const render=app.slice(app.indexOf('function renderKeyCompetencies('),app.indexOf('function currentCurriculum(){'));
 assert.equal((render.match(/class="comp-table competency-results-table competency-grid-table"/g)||[]).length,3);
 assert.equal((render.match(/class="overflow-auto competency-results-scroll"/g)||[]).length,3);
 assert(render.includes("competencyGridValue(score,'Media aritmética','',true)"));
 assert(render.includes('specificCompetencyGridValue(student,c,'));
 const code=app.slice(app.indexOf('function keyCompetencyLevelChip('),app.indexOf('function specificCompetencyGridValue('));
 const compact=runInNewContext(code+';competencyGridValue',{competencyAcquisitionLevel,competencyAcquisitionLabel,competencySourceGrade:s=>formatGrade(s,{decimals:2,rounding:'half-up'}),esc:s=>String(s)});
 for(const [score,level] of [[9,1],[7,2],[6,3],[0,4],[null,null]]){
   const html=compact(score,'Prueba','data-key-grade="CCL"');
   assert(html.includes('competency-grid-button'));
   assert(html.includes(level===null?'—':'<strong>'+level+'</strong>'));
   assert(!html.includes('competency-grid-mean'));
   assert(!html.includes('competency-source-grade'));
   assert(!html.includes('>Adquisición'));
 }
 assert(compact(7.5,'Media','',true).includes('7,50 / 10</small>'));
 assert(css.includes('grid-template-rows:14px 44px 14px'));
 assert(css.includes('width:92px;min-width:92px;max-width:92px'));
 assert(css.includes('width:44px;min-width:44px;max-width:44px'));
});
