import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSES,COLORS,adaptSources} from './adapt.mjs';
import {navigation,nextClassName} from './fq-navigation.mjs';
import {readFile} from 'node:fs/promises';
test('identificadores de materia únicos por nivel y colores completos',()=>{
 const pairs=Object.entries(COURSES).flatMap(([level,c])=>c.subjects.map(s=>[level,s]));
 assert.equal(new Set(pairs.map(x=>x[1])).size,pairs.length);
 for(const [level,s] of pairs)assert.match(COLORS[level+':'+s],/^#[0-9A-F]{6}$/i);
});
test('propone la primera letra libre en el curso',()=>{
 assert.equal(nextClassName('3eso',[{name:'3.º A'},{name:'3.º C'}],COURSES),'3.º B');
 assert.equal(nextClassName('3eso',[],COURSES),'3.º A');
});
test('cuatro grupos visibles, selección independiente y contador',()=>{
 const choices=Object.entries(COURSES).flatMap(([level,c])=>c.subjects.map(subject=>({level,stage:c.label,subject,groupNames:[]})));
 const matching=['D','B','A','C'].map(id=>({id,name:'3.º '+id}));
 const html=navigation({choices,level:'3eso',subject:'Física y Química 3.º',groupId:'C',matching,students:[{groupId:'B'},{groupId:'B'}],esc:String,progress:()=>''});
 assert.equal((html.match(/data-group-choice=/g)||[]).length,4);
 assert.match(html,/data-group-choice="C" aria-pressed="true"/);
 assert.match(html,/2 alumnos/);
 assert.ok(html.indexOf('data-group-choice="A"')<html.indexOf('data-group-choice="B"'));
 assert.match(html,/data-fq-create/);
});
test('adaptación compatible con fuentes actuales, sin compartir base ni caché',async()=>{
 const names=['src/model.js','app.js','src/storage.js','src/dropbox-config.js','src/curriculum-data.js','src/official-competencies.js','sw.js','manifest.webmanifest','index.html','styles.css'];
 const original=Object.fromEntries(await Promise.all(names.map(async p=>[p,await readFile(new URL('../../app/'+p,import.meta.url),'utf8')])));
 const out=adaptSources(original,COURSES,COLORS);
 assert.match(out['src/storage.js'],/appnotas-fq-v1/);
 assert.match(out['src/dropbox-config.js'],/dropboxConfigured=\(\)=>false/);
 assert.match(out['sw.js'],/appnotas-fq-static-v003/);
 assert.doesNotMatch(out['sw.js'],/lat4\.pdf/);
 assert.doesNotMatch(out['app.js'],/matching\.length>2\?/);
 assert.match(out['app.js'],/renderFqNavigation\(\{/);
 assert.match(original['src/storage.js'],/cuaderno-docente-v1/);
 assert.match(out['src/curriculum-data.js'],/Object\.freeze\(\{\}\)/);
});
