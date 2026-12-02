import {mkdtempSync,cpSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const work=mkdtempSync(join(tmpdir(),'appnotas-fq-paridad-'));
try {
 cpSync(new URL('../dist-fq/',import.meta.url),work,{recursive:true});
 cpSync(new URL('./pruebas-heredadas/',import.meta.url),join(work,'tests'),{recursive:true});
 const tests=readdirSync(join(work,'tests')).filter(x=>x.endsWith('.test.mjs')).map(x=>join(work,'tests',x));
 const r=spawnSync(process.execPath,['--test','--test-concurrency=6',...tests],{cwd:work,stdio:'inherit'});
 process.exitCode=r.status??1;
} finally {rmSync(work,{recursive:true,force:true});}
