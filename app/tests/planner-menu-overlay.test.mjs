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
