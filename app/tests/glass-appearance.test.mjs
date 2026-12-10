import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readStyle,wantsGlass,STYLE_KEY} from '../src/glass/adapter.js';
test('preferencia visual separada, clásico de fábrica y accesibilidad',()=>{
  assert.equal(readStyle(null),'classic');
  assert.equal(readStyle({getItem:key=>{assert.equal(key,STYLE_KEY);return 'glass'}}),'glass');
  assert.equal(readStyle({getItem:()=>{throw Error('denied')}}),'classic');
  assert.equal(readStyle({getItem:()=> 'other'}),'classic');
  assert.equal(wantsGlass('classic'),false);
  assert.equal(wantsGlass('auto',{reducedMotion:true}),false);
  assert.equal(wantsGlass('glass',{reducedMotion:true}),true);
  for(const k of ['reducedTransparency','contrast','forcedColors'])assert.equal(wantsGlass('glass',{[k]:true}),false);
});
test('recursos ópticos locales exactos y precacheados; CSP sin relajación',async()=>{
  const base=new URL('../src/glass/',import.meta.url);
  const lock=JSON.parse(await readFile(new URL('provenance.json',base),'utf8'));
  const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');
  for(const row of lock.files){
    const bytes=await readFile(new URL(row.name,base));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),row.gitBlob);
    assert.ok(sw.includes("'./src/glass/"+row.name+"'"));
  }
  for(const row of lock.sources){
    const bytes=await readFile(new URL('../../vendor/liquid-glass/'+row.name,import.meta.url));
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),row.gitBlob);
  }
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/);
  assert.doesNotMatch(html,/unsafe-inline|unsafe-eval/);
});
