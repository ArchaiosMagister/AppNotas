import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Agenda: Nuevo se superpone al calendario sin recorte del panel', async()=>{
  const [css,ui]=await Promise.all(['styles.css','src/planner-ui.js'].map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')));
  const panel=css.match(/\.planner-view \.planner-controls:has\(\.planner-create-menu\[open\]\)\{([^}]+)\}/)?.[1]||'';
  assert.match(panel,/overflow:\s*visible/);
  assert.match(panel,/position:\s*relative/);
  assert.match(panel,/z-index:\s*[1-9]\d*/);
  assert.match(css,/\.planner-create-options\{position:absolute/);
  assert.match(ui,/class="panel panel-pad planner-controls"/);
  assert.match(ui,/<details class="planner-create-menu"/);
});

test('Agenda: Vacaciones is a direct action using the existing holiday editor', async()=>{
  const [css,ui]=await Promise.all(['styles.css','src/planner-ui.js'].map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')));
  const tools=ui.slice(ui.indexOf('const tools='),ui.indexOf(" let body='';"));
  const menuEnd=tools.indexOf('</details>');
  assert(menuEnd>=0);
  assert(!tools.slice(0,menuEnd).includes('plan-add-holiday'));
  assert.match(tools.slice(menuEnd),/action\('\+ Vacaciones','id="plan-add-holiday"/);
  assert.equal((tools.match(/id="plan-add-holiday"/g)||[]).length,1);
  assert(ui.includes("$('#plan-add-holiday').onclick=()=>holidayModal();"));
  assert.match(css,/\.planner-tools-minimal\{\s*display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
