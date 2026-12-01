import assert from 'node:assert/strict';

/** Browser geometry, not just CSS string assertions. Long labels may wrap,
 * but the complete text and score must remain inside their own tracks. */
export async function assertStudentLayout(page,context){
 await page.locator('.student-summary-grid').waitFor();
 const totals=await page.locator('.student-evaluation-tile').evaluateAll(tiles=>tiles.map(tile=>{
   const r=tile.getBoundingClientRect(),label=tile.querySelector('.student-evaluation-label'),score=tile.querySelector('.student-evaluation-score');
   const a=label.getBoundingClientRect(),b=score.getBoundingClientRect();
   return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,viewport:document.documentElement.clientWidth,overflow:tile.scrollWidth-tile.clientWidth,separate:a.bottom<=b.top+1,visible:b.width>0&&b.height>0};
 }));
 assert.equal(totals.length,2,context+' dos notas globales');
 assert(totals.every(t=>t.left>=-1&&t.right<=t.viewport+1&&t.overflow<=1&&t.separate&&t.visible),context+' resumen de evaluación desbordado '+JSON.stringify(totals));
 assert(Math.abs(totals[0].width-totals[1].width)<=1&&totals[0].right<=totals[1].left+1,context+' tarjetas no alineadas');
 const disclosure=page.locator('[data-student-competencies]');
 const wasOpen=await disclosure.getAttribute('open')!==null;
 if(!wasOpen)await disclosure.locator(':scope > summary').click();
 const result=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const rows=[...document.querySelectorAll('.student-summary-row')].map(row=>{
   const label=row.querySelector('.student-grade-label'),score=row.querySelector('.student-score'),chip=score.querySelector('.grade-chip,.key-level-badge,.grade-empty');
   const range=document.createRange();range.selectNodeContents(label);
   return {label:label.textContent,row:rect(row),text:rect(label),textRects:[...range.getClientRects()].map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom})),score:rect(score),chip:chip?rect(chip):null,scroll:label.scrollWidth-label.clientWidth,scoreScroll:score.scrollWidth-score.clientWidth};
  });
  const panels=[...document.querySelectorAll('.student-summary-card')].map(p=>({rect:rect(p),overflow:p.scrollWidth-p.clientWidth}));
  return {rows,panels,viewport:document.documentElement.clientWidth,documentWidth:document.documentElement.scrollWidth};
 });
 assert.equal(result.panels.length,3,context+' solo tres apartados');
 assert(result.rows.length>=3,context+' categorías y competencias disponibles');
 assert(result.documentWidth<=result.viewport+2,context+' desbordamiento de página '+JSON.stringify(result));
 for(const p of result.panels)assert(p.overflow<=1&&p.rect.left>=-1&&p.rect.right<=result.viewport+1,context+' panel fuera de pantalla '+JSON.stringify(p));
 for(const r of result.rows){
  assert(r.scroll<=1&&r.scoreScroll<=1,context+' desbordamiento interno '+JSON.stringify(r));
  assert(r.text.right<=r.score.left+1&&r.score.right<=r.row.right+1,context+' texto y nota solapados '+JSON.stringify(r));
  assert(r.textRects.every(t=>t.right<=r.score.left+1&&t.left>=r.row.left-1&&t.bottom<=r.row.bottom+1),context+' texto cortado '+JSON.stringify(r));
  assert(r.chip&&r.chip.width>0&&r.chip.height>0&&r.chip.left>=r.score.left-1&&r.chip.right<=r.score.right+1,context+' nota fuera de pista '+JSON.stringify(r));
  assert(Math.abs((r.chip.left+r.chip.right)/2-(r.score.left+r.score.right)/2)<=1,context+' nota no centrada '+JSON.stringify(r));
 }
 if(!wasOpen)await disclosure.locator(':scope > summary').click();
 const category=page.locator('[data-student-category]').first();
 const total=category.locator(':scope > summary > .student-score');
 const categoryWasOpen=await category.getAttribute('open')!==null;
 if(categoryWasOpen)await category.locator(':scope > summary').click();
 assert(await total.isVisible(),context+' media de categoría cerrada');
 const grade=await total.innerText();
 await category.locator(':scope > summary').click();
 assert(!(await total.isVisible()),context+' media global visible en el desglose');
 const items=await category.locator('.student-element').evaluateAll(rows=>rows.map(row=>{
   const label=row.querySelector('.student-element-label'),score=row.querySelector('.student-element-score');
   const a=label.getBoundingClientRect(),b=score.getBoundingClientRect(),c=row.getBoundingClientRect();
   return {separate:a.right<=b.left+1,inside:b.right<=c.right+1,overflow:row.scrollWidth-row.clientWidth};
 }));
 assert(items.every(x=>x.separate&&x.inside&&x.overflow<=1),context+' desglose solapado '+JSON.stringify(items));
 await category.locator(':scope > summary').click();
 assert(await total.isVisible(),context+' media no recuperada');
 assert.equal(await total.innerText(),grade);
 if(categoryWasOpen)await category.locator(':scope > summary').click();
}
