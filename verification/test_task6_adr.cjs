const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const L=require('../web_src/learning-state.js'),T=require('../web_src/task-tables.js'),S=require('../web_src/project-store.js'),R=require('../web_src/report-sync.js'),A=require('../web_src/project-archive.js'),course=require('../course_app/curriculum.json');
const memory=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};
function editor(){
 const ctx=vm.createContext({QuickBiteLearning:L,QuickBiteTaskTables:T,document:{addEventListener:()=>{}},esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')});
 vm.runInContext(fs.readFileSync(require.resolve('../web_src/task-table-ui.js'),'utf8'),ctx);return ctx;
}
test('M06 Task 6 uses the original single answer box with no structured ADR editor in the build',()=>{
 const ctx=editor(),answer='## Decision\nChoose one application server. <example>',html=ctx.taskAnswerEditor('M06.06',answer);
 assert.equal((html.match(/<textarea /g)||[]).length,1);assert.match(html,/id="answer_M06_06"/);assert.match(html,/Choose one application server. &lt;example&gt;/);
 assert.doesNotMatch(html,/data-adr|Import previous work|<select|<fieldset/);
 assert.doesNotMatch(fs.readFileSync(require.resolve('../tools/build_web.mjs'),'utf8'),/adr-ui\.js/);
 assert.match(ctx.taskAnswerEditor('M04.04',''),/data-task-table="M04.04"/);
});
test('existing ADR answers and other student work survive the single-box view, save, reload and ZIP round trip',()=>{
 const storage=memory(),p=new S.ProjectStore(storage,{},'4.7.3',course);
 // Both earlier plain answers and serialized form answers remain byte-identical.
 for(const answer of ['My original free-text ADR\n\nBenefits and risks.', '### ADR01\n\n#### Decision\nOriginal choice\n\n<!-- ADR-FORM %7B%22legacy%22%3A%22Earlier%20answer%22%7D -->']){
  p.saveTask('M06.04','Earlier deployment answer');p.saveTask('M06.06',answer);p.save('workspace/attachments/source.txt','Original evidence');
  const before=p.snapshot();editor().taskAnswerEditor('M06.06',answer);assert.deepEqual(p.snapshot(),before);
  assert.equal(new S.ProjectStore(storage,{},'4.7.3',course).get(R.pathFor('M06.06')),answer);
  const copy=new S.ProjectStore(memory(),{},'4.7.3',course);copy.import(A.parseProjectFile(A.projectZip(before),'student.zip'));assert.deepEqual(copy.snapshot().files,before.files);
  assert.equal(R.blocks(copy.get('workspace/reports/M06.md'),'M06').get('M06.06').text,answer);
  assert.equal(copy.get(R.pathFor('M06.04')),'Earlier deployment answer');
 }
});
test('Task 6 lists the ADR requirements without form or import instructions and keeps its prerequisites and report section',()=>{
 const m=course.modules.find(m=>m.code==='M06'),t=m.task_specs.find(t=>t.task===6);
 assert.deepEqual(t.prerequisites,['M01.08','M06.04']);assert.equal(t.report_section,'ADR01');assert.equal(t.optional,false);assert.deepEqual(t.evidence,[]);
 for(const heading of ['Title:','Context:','Alternatives:','Decision:','Rationale:','Consequences:','Feasibility:'])assert.ok(t.minimum_requirements.some(s=>s.startsWith(heading)),heading);
 assert.doesNotMatch(JSON.stringify(t),/Import previous work|Revised or N\/A|review form|ADR fields|Proposed|Accepted/);
 assert.deepEqual(m.theory,m.theory_cards.map(c=>c.body));
});
