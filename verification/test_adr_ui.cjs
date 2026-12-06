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
