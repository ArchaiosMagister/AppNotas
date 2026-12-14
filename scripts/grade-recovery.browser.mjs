import assert from 'node:assert/strict';

// Independent encrypted fixture: no changes to the other browser tests.
export async function auditGradeRecovery(browser,opts,url,pw,name){
 const context=await browser.newContext(opts);
 try{
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  const ids=await page.evaluate(async pw=>{
   const {emptyNotebook,addGroup,addStudent,addAssessment,setGrade}=await import('./src/model.js');
   const {createVault}=await import('./src/vault.js');const {openDb,writeEnvelope}=await import('./src/storage.js');
   const doc=emptyNotebook(),group=addGroup(doc,'Prueba de validación','Latín 4.º','2026-2027','4eso'),p=doc.periods[0],cat=doc.categories.find(c=>c.name==='Exámenes');
   const a=addStudent(doc,group.id,'Alumno Alfa'),b=addStudent(doc,group.id,'Alumno Beta'),c=addStudent(doc,group.id,'Alumno Gamma');
   const make=(name,maxScore,convertToTen)=>addAssessment(doc,{name,groupId:group.id,periodId:p.id,categoryId:cat.id,maxScore,convertToTen,orthography:null});
   const converted=make('Sobre 4 convertida',4,true),normal=make('Sobre 10',10,true),raw=make('Sobre 4 bruta',4,false);
   setGrade(doc,a.id,converted.id,2);setGrade(doc,a.id,normal.id,6);setGrade(doc,a.id,raw.id,1);
   const {envelope}=await createVault(pw,doc),db=await openDb();await writeEnvelope(db,envelope,null);db.close();
   return {a:a.id,b:b.id,c:c.id,converted:converted.id,normal:normal.id,raw:raw.id,period:p.id};
  },pw);
  async function unlock(){await page.reload();await page.locator('#password').fill(pw);await page.getByRole('button',{name:'Desbloquear',exact:true}).click();}
  await unlock();
  const selector=(s,a)=>'input[data-student="'+s+'"][data-assessment="'+a+'"]';
  const finalSelector=s=>'input[data-finalstudent="'+s+'"][data-finalperiod="'+ids.period+'"]';
  const field=(s,a)=>page.locator(selector(s,a));
  const submitWithDraft=async(first,value,second,draft)=>{
   await page.evaluate(({first,value,second,draft})=>{
    const f=document.querySelector(first),n=document.querySelector(second);
    if(!f||!n||f===n)throw Error('Missing test fields');
    f.focus();f.value=value;f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}));f.blur();
    n.focus();n.value=draft;n.dispatchEvent(new Event('input',{bubbles:true}));window.__gradeRecoveryDraft=n;
   },{first,value,second,draft});
  };
  const draftIntact=async value=>assert(await page.evaluate(value=>window.__gradeRecoveryDraft?.isConnected&&document.activeElement===window.__gradeRecoveryDraft&&window.__gradeRecoveryDraft.value===value,value),name+' active draft preserved');
  const waitValue=async(sel,value)=>page.waitForFunction(({sel,value})=>document.querySelector(sel)?.value===value,{sel,value});
  const waitPaint=async(sel,value,converted=false)=>page.waitForFunction(({sel,value,converted})=>{
   const input=document.querySelector(sel),el=converted?input?.closest('td')?.querySelector('.converted-primary .grade-chip'):input;
   return el?.dataset.gradeValue===String(value)&&!!el.style.getPropertyValue('--grade-bg');
  },{sel,value,converted});
  const commitDraft=async()=>{await page.evaluate(()=>{const n=window.__gradeRecoveryDraft;n.dispatchEvent(new Event('change',{bubbles:true}));n.blur();delete window.__gradeRecoveryDraft;});};
  await field(ids.a,ids.converted).waitFor();
  // Reject the invalid score, while another editor already has new text.
  await submitWithDraft(selector(ids.a,ids.converted),'5',selector(ids.b,ids.converted),'3');
  await page.locator('#toast').filter({hasText:'Introduce una nota entre 0 y 4'}).waitFor();
  await waitValue(selector(ids.a,ids.converted),'2');await waitPaint(selector(ids.a,ids.converted),5,true);await draftIntact('3');
  // The next two valid scores must be painted even while focus stays in the table.
  await submitWithDraft(selector(ids.b,ids.converted),'3',selector(ids.c,ids.normal),'8,5');
  await waitPaint(selector(ids.b,ids.converted),7.5,true);await draftIntact('8,5');
  await submitWithDraft(selector(ids.a,ids.normal),'-1',selector(ids.c,ids.normal),'8,5');
  await waitValue(selector(ids.a,ids.normal),'6');await waitPaint(selector(ids.a,ids.normal),6);await draftIntact('8,5');
  await commitDraft();await waitPaint(selector(ids.c,ids.normal),8.5);
  await submitWithDraft(selector(ids.a,ids.raw),'5',selector(ids.b,ids.raw),'2,5');
  await waitValue(selector(ids.a,ids.raw),'1');await draftIntact('2,5');
  await commitDraft();await page.waitForFunction(sel=>document.querySelector(sel)?.defaultValue==='2,5',selector(ids.b,ids.raw));
  assert.equal(await field(ids.b,ids.raw).getAttribute('data-grade-value'),null);
  await field(ids.a,ids.converted).fill('3,5');await field(ids.a,ids.converted).press('Enter');
  await waitPaint(selector(ids.a,ids.converted),8.75,true);
  await page.evaluate(()=>document.activeElement?.blur());await page.waitForFunction(()=>document.querySelector('#save-status')?.textContent==='Guardado cifrado');
  await unlock();await waitPaint(selector(ids.a,ids.converted),8.75,true);await waitPaint(selector(ids.b,ids.converted),7.5,true);
  await waitPaint(selector(ids.c,ids.normal),8.5);await waitValue(selector(ids.a,ids.raw),'1');await waitValue(selector(ids.b,ids.raw),'2,5');
  await page.locator('[data-academic-quick="final"]').click();await page.locator(finalSelector(ids.a)).waitFor();
  await submitWithDraft(finalSelector(ids.a),'11',finalSelector(ids.b),'7,25');
  await waitValue(finalSelector(ids.a),'');await draftIntact('7,25');
  await commitDraft();await waitPaint(finalSelector(ids.b),7.25);
  await page.waitForFunction(()=>document.querySelector('#save-status')?.textContent==='Guardado cifrado');
  await unlock();await page.locator('[data-academic-quick="final"]').click();
  await waitPaint(finalSelector(ids.b),7.25);await waitValue(finalSelector(ids.a),'');
  assert.deepEqual(errors,[]);console.log(name+': grade validation recovery, conversion, colors, raw scale, active drafts and encrypted reload passed');
 }finally{await context.close();}
}
