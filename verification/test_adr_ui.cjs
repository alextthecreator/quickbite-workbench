const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function setup(){
 const listeners=[];
 const ctx=vm.createContext({taskAnswerEditor:()=>'<div>other</div>',clearTaskTableSession:()=>{},QuickBiteLearning:{meaningful:s=>!!s},esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),document:{addEventListener:(type,fn)=>listeners.push(fn)}});
 vm.runInContext(fs.readFileSync(require.resolve('../web_src/adr-ui.js'),'utf8'),ctx);
 return {ctx,listeners};
}
test('ADR editor leaves other tasks unchanged and blank answers empty',()=>{
 const {ctx}=setup();
 assert.equal(ctx.taskAnswerEditor('M04.04',''),' <div>other</div>'.trim());
 const html=ctx.taskAnswerEditor('M06.06','');
 assert.match(html,/Import previous work/);
 assert.match(html,/<textarea hidden id="answer_M06_06"[^>]*><\/textarea>/);
});
test('ADR saves excerpts, preserves legacy answers and safely normalizes imported state',()=>{
 const {ctx}=setup();
 const d=ctx.adrEmpty('old answer');
 d.fields[0]='Choose single node';
 d.groups[0].rows[0].excerpt='<script>example</script>';
 d.groups[0].rows[0].status='Revised';
 d.groups[0].rows[0].revision='New objective';
 d.groups[0].rows[0].reason='Cost';
 const text=ctx.adrSerialize(d),p=ctx.adrParse(text);
 assert.equal(p.legacy,'old answer');
 assert.equal(p.groups[0].rows[0].revision,'New objective');
 assert.match(ctx.adrRender(p),/&lt;script>/);
 assert.doesNotMatch(ctx.adrRender(p),/<script>/);
});
test('ADR listener ignores ordinary table input',()=>{
 const {listeners}=setup();
 assert.doesNotThrow(()=>listeners[0]({target:{closest:()=>({})}}));
});

const L=require('../web_src/learning-state.js'),S=require('../web_src/project-store.js'),R=require('../web_src/report-sync.js'),A=require('../web_src/project-archive.js');
const course=require('../course_app/curriculum.json'),E=require('../web_src/project-export.js');
function importEditor(saved=''){
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const store=new S.ProjectStore(storage,{},'4.7.3',course),drafts=new Map(),fields={},controls=[];
 const {ctx}=setup();
 Object.assign(ctx,{QuickBiteLearning:L,COURSE:course,browserStore:store,taskDrafts:drafts,$:id=>fields[id]});
 let state=ctx.adrParse(saved)||ctx.adrEmpty(saved);
 const mount=()=>{
  fields.answer_M06_06={value:ctx.adrHasContent(state)?ctx.adrSerialize(state):'',dataset:{adrState:encodeURIComponent(ctx.adrSerialize(state))}};
  fields.task_editor_M06_06={querySelector:()=>({querySelectorAll:()=>controls}),set outerHTML(html){
   const encoded=html.match(/data-adr-state="([^"]*)"/)[1];state=ctx.adrParse(decodeURIComponent(encoded));mount();
  }};
 };
 fields.adrImportStatus={textContent:''};mount();
 return {ctx,store,drafts,fields,controls,state:()=>ctx.adrCollect()};
}
test('Import previous work retains required M06 architecture and feasibility sources as a recoverable draft without optional tasks',()=>{
 const h=importEditor();
 for(const [id,text] of [['M01.08','Conditional GO: resource and schedule risk'],['M06.02','Ordering and Payment components'],['M06.04','Application and database nodes over TLS']])h.store.saveTask(id,text);
 const before=h.store.snapshot();h.ctx.adrImport();
 const sources=h.state().groups.flatMap(g=>g.sources);
 for(const id of ['M01.08','M06.02','M06.04'])assert.equal(sources.find(s=>s.id===id)?.text,h.store.get(R.pathFor(id)));
 assert.ok(h.drafts.get('M06.06'),'source-only imports must survive draft capture');
 assert.equal(h.fields.answer_M06_06.value,h.drafts.get('M06.06'));
 assert.match(h.fields.adrImportStatus.textContent,/3 saved sources/);
 assert.deepEqual(h.store.snapshot(),before,'import must not write or replace project files');
 const drafts={taskAnswers:Object.fromEntries(h.drafts)};
 assert.equal(E.prepare(before,course,drafts).project.files[R.pathFor('M06.06')],h.drafts.get('M06.06'));
 assert.equal(E.recover({app_id:E.RECOVERY_ID,schema_version:1,saved_project:before,drafts},course).files[R.pathFor('M06.06')],h.drafts.get('M06.06'));
 h.store.saveTask('M06.06',h.drafts.get('M06.06'));
 assert.equal(R.blocks(h.store.get('workspace/reports/M06.md'),'M06').get('M06.06').text,h.drafts.get('M06.06'));
 const copyValues=new Map(),restored=new S.ProjectStore({getItem:k=>copyValues.get(k)??null,setItem:(k,v)=>copyValues.set(k,v)},{},'4.7.3',course);
 restored.import(A.parseProjectFile(A.projectZip(h.store.snapshot()),'student.zip'));
 assert.deepEqual(restored.snapshot().files,h.store.snapshot().files);
 assert.equal(h.ctx.adrParse(restored.get(R.pathFor('M06.06'))).groups.flatMap(g=>g.sources).find(s=>s.id==='M06.04').text,'Application and database nodes over TLS');
});
test('reimport preserves ADR fields, excerpts, revisions, legacy text and missing-source snapshots',()=>{
 const seed=importEditor().ctx,d=seed.adrEmpty('Original free-text ADR');d.fields[0]='Existing decision';d.status='Accepted';
 const row=d.groups[0].rows[0];Object.assign(row,{source:'M01.05',excerpt:'Original excerpt',status:'Revised',revision:'Revised objective',reason:'Budget'});
 d.groups[0].sources=[{id:'M01.05',text:'Snapshot from earlier imported project'}];
 const h=importEditor(seed.adrSerialize(d));h.store.saveTask('M01.08','Updated feasibility');
 h.controls.push({dataset:{adrPath:'fields.1'},value:'Unsaved context in visible form'});
 h.ctx.adrImport();const first=h.state();h.ctx.adrImport();
 assert.deepEqual(h.state(),first);assert.equal(first.fields[0],d.fields[0]);assert.equal(first.fields[1],'Unsaved context in visible form');assert.equal(first.status,d.status);assert.equal(first.legacy,d.legacy);
 assert.equal(JSON.stringify(first.groups[0].rows),JSON.stringify(d.groups[0].rows));assert.equal(first.groups[0].sources[0].text,d.groups[0].sources[0].text);
});
test('empty import reports missing sources without fabricating an ADR answer',()=>{
 const h=importEditor();h.ctx.adrImport();assert.equal(h.fields.answer_M06_06.value,'');assert.equal(h.drafts.size,0);
 assert.match(h.fields.adrImportStatus.textContent,/No saved source/);
});

test('pre-fix ADR form state and legacy report sections retain their original meaning',()=>{
 const h=importEditor(),old=h.ctx.adrEmpty('Original Markdown');
 old.groups.pop(); // The original six groups, before architecture sources were added.
 old.groups[5].rows[3].excerpt='Schedule feasibility';
 const parsed=h.ctx.adrParse(h.ctx.adrSerialize(old));
 assert.equal(parsed.groups[5].rows[3].excerpt,'Schedule feasibility');
 assert.equal(parsed.groups[6].name,'Architecture and deployment');
 assert.equal(parsed.legacy,'Original Markdown');
 h.store.save('workspace/reports/M01.md','## Feasibility & Risk\nLegacy feasibility conclusion');
 h.store.save('workspace/reports/M06.md','## Deployment\nLegacy deployment explanation\n## ADR01\nOriginal ADR section');
 const before=h.store.snapshot();h.ctx.adrImport();
 const sources=h.state().groups.flatMap(g=>g.sources);
 assert.equal(sources.find(s=>s.id==='M01.08').text,'Legacy feasibility conclusion');
 assert.equal(sources.find(s=>s.id==='M06.04').text,'Legacy deployment explanation');
 assert.deepEqual(h.store.snapshot(),before);
 assert.match(h.ctx.adrRender(h.state()),/data-adr-path="fields.3"[^>]*>M06.04\nLegacy deployment explanation/);
 assert.doesNotMatch(h.ctx.adrRender(h.state()),/Excerpt 1|Business objectives —|Complete all four feasibility dimensions/);
});

test('ADR-only form imports directly into empty fields and preserves edits and review choices on reimport',()=>{
 const h=importEditor();
 h.store.saveTask('M06.02','Components and alternative grouping');h.store.saveTask('M06.04','Chosen deployment');h.store.saveTask('M01.08','Conditional GO');h.store.saveTask('M02.02','Order must be confirmed');
 h.ctx.adrImport();const d=h.state();
 assert.match(d.fields[1],/M02.02\nOrder must be confirmed/);
 assert.equal(d.fields[2],'M06.02\nComponents and alternative grouping');
 assert.equal(d.fields[3],'M06.04\nChosen deployment');assert.equal(d.fields[6],'M01.08\nConditional GO');
 assert.equal(d.fields[0],'');assert.equal(d.fields[4],'');
 h.controls.push({dataset:{adrPath:'fields.3'},value:'Student narrowed the decision'},{dataset:{adrPath:'reviews.3.status'},value:'Revised'},{dataset:{adrPath:'reviews.3.revision'},value:'Add failover because of availability'});
 h.ctx.adrImport();const revised=h.state();
 assert.equal(revised.fields[3],'Student narrowed the decision');assert.equal(revised.reviews[3].status,'Revised');assert.equal(revised.reviews[3].revision,'Add failover because of availability');
 const text=h.ctx.adrSerialize(revised),parsed=h.ctx.adrParse(text);
 assert.equal(parsed.reviews[3].revision,revised.reviews[3].revision);assert.match(text,/Review: Revised/);assert.match(text,/Changes and reason: Add failover/);
 assert.match(h.ctx.adrRender(parsed),/<div data-adr-revision ><label>What changes, and why/);
 parsed.reviews[3].status='N/A';const html=h.ctx.adrRender(parsed);
 assert.doesNotMatch(html,/<div data-adr-revision >/);assert.equal(h.ctx.adrParse(h.ctx.adrSerialize(parsed)).reviews[3].revision,'Add failover because of availability');
});
test('review changes reveal only their own revision box and keep unsaved text in the backup draft',()=>{
 const h=importEditor();
 // Use the listener from this editor context, with real collection and sync.
 let listener;h.ctx.document.addEventListener=(type,fn)=>{if(type==='input')listener=fn;};
 // Read only the standalone listener; do not reinstall editor wrappers.
 const source=fs.readFileSync(require.resolve('../web_src/adr-ui.js'),'utf8');
 vm.runInContext(source.slice(source.indexOf("document.addEventListener('input'"),source.indexOf('\n\nlet adrTextMode')),h.ctx);
 const panel={hidden:true},select={value:'Revised'},field={querySelector:q=>q.includes('.status')?select:panel};
 h.controls.push({dataset:{adrPath:'reviews.1.status'},value:'Revised'},{dataset:{adrPath:'reviews.1.revision'},value:'New context'});
 const target={dataset:{adrPath:'reviews.1.status'},closest:q=>q==='fieldset'?field:{}};
 listener({target});assert.equal(panel.hidden,false);assert.equal(h.ctx.adrParse(h.drafts.get('M06.06')).reviews[1].revision,'New context');
 select.value='Unchanged';h.controls[0].value='Unchanged';listener({target});assert.equal(panel.hidden,true);
 assert.equal(h.ctx.adrParse(h.drafts.get('M06.06')).reviews[1].revision,'New context');
});
