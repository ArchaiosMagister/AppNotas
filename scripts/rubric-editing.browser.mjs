import assert from 'node:assert/strict';
export async function auditRubricEditing(browser,base,engine){
 const ctx=await browser.newContext({viewport:{width:engine==='webkit'?390:1280,height:900},hasTouch:engine==='webkit',locale:'es-ES',reducedMotion:'reduce',serviceWorkers:'block'});
 const pw='Synthetic-rubric-edit-2026';
 try{
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  const ids=await page.evaluate(async pw=>{
   const {emptyNotebook,addGroup,addStudent,addAssessment,createRubric,setRubricGrade}=await import('./src/model.js');
   const {createVault}=await import('./src/vault.js');const {openDb,writeEnvelope}=await import('./src/storage.js');
   const doc=emptyNotebook(),group=addGroup(doc,'Grupo ficticio','Latín 4.º','2026-2027','4eso'),p=doc.periods[0],cat=doc.categories[1];
   const s=addStudent(doc,group.id,'Alumno Alfa'),t=addStudent(doc,group.id,'Alumno Beta');
   const r=createRubric(doc,'Rúbrica original',[{name:'Contenido',maxScore:4,weight:1},{name:'Presentación',maxScore:4,weight:1,levels:[{score:0,label:'Inicial',description:'En proceso'},{score:2,label:'Medio',description:'Suficiente'},{score:4,label:'Completo',description:'Excelente'}]}]);
   const a=addAssessment(doc,{name:'Trabajo ficticio',groupId:group.id,periodId:p.id,categoryId:cat.id,rubricId:r.id});
   const [x,y]=r.criteria;
   setRubricGrade(doc,s.id,a.id,{[x.id]:4,[y.id]:2});setRubricGrade(doc,t.id,a.id,{[x.id]:2,[y.id]:2});
   const {envelope}=await createVault(pw,doc),db=await openDb();await writeEnvelope(db,envelope,null);db.close();
   return {rubric:r.id,activity:a.id,s:s.id,t:t.id,x:x.id,y:y.id,first:doc.grades.find(g=>g.studentId===s.id).id,second:doc.grades.find(g=>g.studentId===t.id).id};
  },pw);
  async function unlock(){await page.reload();await page.locator('#password').fill(pw);await page.getByRole('button',{name:'Desbloquear',exact:true}).click();await page.locator('.notebook-panel').waitFor();}
  async function library(){
   const summary=page.locator('.academic-disclosure > summary');
   if(await summary.isVisible()&&!await summary.evaluate(e=>e.parentElement.open))await summary.click();
   await page.locator('button[data-tab="rubricas"]').first().click();await page.locator('[data-rename-rubric="'+ids.rubric+'"]').waitFor();
  }
  const button=(s)=>page.locator(s);
  const edit=()=>button('[data-edit-rubric="'+ids.rubric+'"]').click();
  const rename=()=>button('[data-rename-rubric="'+ids.rubric+'"]').click();
  const criterion=id=>button('[data-criterion-id="'+id+'"]');
  const review=()=>button('#rubric-edit-review');
  const saveEditor=()=>button('#rubric-editor button[type="submit"]').click();
  const grade=s=>button('[data-rubric-student="'+s+'"][data-rubric-grade="'+ids.activity+'"] .grade-chip');
  const waitGrade=(s,v)=>page.waitForFunction(({s,a,v})=>document.querySelector('[data-rubric-student="'+s+'"][data-rubric-grade="'+a+'"] .grade-chip')?.dataset.gradeValue===String(v),{s,a:ids.activity,v});
  await unlock();await waitGrade(ids.s,7.5);await waitGrade(ids.t,5);
  await library();await rename();
  await button('#modal-form [name="name"]').fill('Rúbrica renombrada');await button('#modal-form [type="submit"]').click();
  await page.locator('#modal[open]').waitFor({state:'hidden'});assert.match(await page.locator('.competency-item').first().innerText(),/Rúbrica renombrada/);
  await edit();await criterion(ids.x).locator('[data-criterion-name]').fill('Contenido revisado');
  await criterion(ids.y).locator('summary').click();await criterion(ids.y).locator('[data-level-description]').nth(1).fill('Descriptor nuevo');
  await saveEditor();await review().waitFor();
  assert.equal(await button('#rubric-save-edits').isEnabled(),true);
  // A cosmetic edit can also be explicitly reevaluated, but keeping is safe.
  await button('[name="rubric-edit-mode"][value="review"]').check();assert.equal(await button('#rubric-save-edits').isEnabled(),false);
  await button('[name="rubric-edit-mode"][value="keep"]').check();assert.equal(await button('#rubric-save-edits').isEnabled(),true);
  await button('#rubric-save-edits').click();await page.locator('#modal[open]').waitFor({state:'hidden'});
  assert.match(await page.locator('.competency-item').first().innerText(),/Contenido revisado/);
  await edit();await criterion(ids.x).locator('[data-criterion-weight]').fill('2');await saveEditor();await review().waitFor();
  assert.equal(await button('#rubric-review-student').inputValue(),ids.first);assert.equal(await button('#rubric-save-edits').isEnabled(),false);assert.equal(await button('#rubric-keep-review').isEnabled(),false);
  await button('[data-review-rating="'+ids.x+'"]').fill('3');
  await button('#rubric-confirm-review').click();assert.equal(await button('#rubric-save-edits').isEnabled(),true);
  // Cancelling leaves the old rubric and grade intact.
  await button('#rubric-cancel-review').click();await page.locator('#modal[open]').waitFor({state:'hidden'});
  await edit();assert.equal(await criterion(ids.x).locator('[data-criterion-weight]').inputValue(),'1');
  await criterion(ids.x).locator('[data-criterion-weight]').fill('2');await saveEditor();await review().waitFor();
  await button('[data-review-rating="'+ids.x+'"]').fill('3');await button('#rubric-confirm-review').click();await button('#rubric-save-edits').click();
  await page.locator('#modal[open]').waitFor({state:'hidden'});await unlock();await waitGrade(ids.s,20/3);await waitGrade(ids.t,5);
  // The actual grading editor uses the new items and the retained levels.
  await button('[data-rubric-student="'+ids.s+'"][data-rubric-grade="'+ids.activity+'"]').click();
  assert.match(await page.locator('#rubric-rating-form').innerText(),/Contenido revisado/);
  assert.match(await page.locator('#rubric-rating-form').innerText(),/Descriptor nuevo/);
  await button('#cancel-rubric-grade').click();
  // Direct route from the assessment menu.
  await button('[data-edit="'+ids.activity+'"]').click();await button('#edit-assessment-rubric').click();await button('#rubric-editor').waitFor();
  await button('#add-criterion').click();const last=page.locator('[data-editor-row]').last();await last.locator('[data-criterion-name]').fill('Ítem nuevo');await last.locator('[data-criterion-max]').fill('2');
  await saveEditor();await review().waitFor();
  assert.equal(await button('#rubric-save-edits').isEnabled(),false);assert.equal(await button('#rubric-confirm-review').isEnabled(),false);
  assert.equal(await page.locator('[data-review-rating]').last().inputValue(),'');
  await button('#rubric-cancel-review').click();await page.locator('#modal[open]').waitFor({state:'hidden'});
  await waitGrade(ids.s,20/3);await waitGrade(ids.t,5);
  assert.deepEqual(errors,[]);console.log(engine+': rename, descriptive edits, keep/review, compulsory review, cancel, direct editor and encrypted reload passed');
 }finally{await ctx.close();}
}
