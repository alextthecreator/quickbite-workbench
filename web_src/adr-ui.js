/* Task M06.06: independent editor; existing Markdown storage is unchanged. */
// Append new groups so saved ADR-FORM group indexes keep their meaning.
const ADR_GROUPS=[['Business objectives',['M01.05']],['Scope and constraints',['M01.04','M01.01']],['Requirements',['M02.02']],['External dependencies',['M01.03','M03.02','M04.01']],['Risks and security',['M01.08','M05.01','M05.04','M05.06']],['Feasibility',['M01.08']],['Architecture and deployment',['M06.02','M06.04']]];
const ADR_IMPORTS=[[],['M01.05','M01.04','M02.02'],['M06.02'],['M06.04','M06.02'],[],['M05.01','M05.06'],['M01.08']];
const ADR_FIELDS=[['Title','Name the decision'],['Context','What problem and earlier requirements matter?'],['Alternatives','Which options were considered?'],['Decision','What did you choose in Task 2 or 4?'],['Rationale','Why does it fit the project? Reference earlier IDs.'],['Consequences','At least one benefit and one drawback'],['Feasibility conclusion','GO / CONDITIONAL GO / NO-GO; explain any change']];
function adrSource(id){
 const task=QuickBiteLearning.taskMap(COURSE)[id];if(!task)return '';
 const e=QuickBiteLearning.evidence(task,browserStore.snapshot().files),s=e.structured;
 if(s){
  if(id==='M01.04'){
   if(!s.in_scope.length&&!s.out_of_scope.length&&!s.rationale.trim())return '';
   return ['In scope: '+s.in_scope.join('; '),'Out of scope: '+s.out_of_scope.join('; '),'Boundary: '+s.rationale].join('\n');
  }
  return s.rows.map(r=>r.name+' — '+r.type+' — '+r.need).join('\n');
 }
 return QuickBiteLearning.meaningful(e.report)?e.report:'';
}
function adrParse(text){const match=text.match(/<!-- ADR-FORM ([\s\S]*?) -->\s*$/);if(!match)return null;try{const raw=JSON.parse(decodeURIComponent(match[1]));const d=adrEmpty('');const str=v=>typeof v==='string'?v:'';if(!Array.isArray(raw?.fields)||!Array.isArray(raw?.groups))return null;d.fields=d.fields.map((_,i)=>str(raw.fields[i]));d.status=raw.status==='Accepted'?'Accepted':'Proposed';d.legacy=str(raw.legacy);d.reviews.forEach((r,i)=>{const prev=raw.reviews?.[i];r.status=['Unchanged','Revised','N/A'].includes(prev?.status)?prev.status:'';r.revision=str(prev?.revision);});d.groups.forEach((g,i)=>{const prev=raw.groups[i];if(prev?.name!==g.name)return;g.sources=g.ids.map(id=>({id,text:str(prev.sources?.find(s=>s?.id===id)?.text)}));g.rows.forEach((row,j)=>{const v=prev.rows?.[j];if(!v)return;row.source=g.ids.includes(v.source)?v.source:'';row.status=['Unchanged','Revised',...(row.dimension?[]:['Not applicable'])].includes(v.status)?v.status:'';for(const k of ['excerpt','revision','reason'])row[k]=str(v[k]);});});return d;}catch{return null;}}
function adrEmpty(text){return {reviews:ADR_FIELDS.map(()=>({status:'',revision:''})),fields:ADR_FIELDS.map(()=>''),status:'Proposed',groups:ADR_GROUPS.map(([name,ids])=>({name,ids,sources:[],rows:Array.from({length:name==='Feasibility'?4:2},(_,i)=>({source:'',excerpt:'',status:'',revision:'',reason:'',dimension:name==='Feasibility'?['Technical','Operational','Economic/resources','Schedule'][i]:''}))})),legacy:text||''};}
function adrField(path,value,hint){return '<textarea rows="2" data-adr-path="'+path+'" placeholder="'+esc(hint||'')+'">'+esc(value||'')+'</textarea>';}
function adrSelect(path,value,options){return '<select data-adr-path="'+path+'">'+options.map(v=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(v||'Choose…')+'</option>').join('')+'</select>';}
function adrPreviousReview(d){
 return d.groups.flatMap(g=>g.rows.filter(r=>r.excerpt||r.status||r.revision||r.reason).map(r=>[g.name,[r.dimension,r.source,r.status].filter(Boolean).join(' — '),r.excerpt,r.revision?'Changes: '+r.revision:'',r.reason?'Reason: '+r.reason:''].filter(Boolean).join('\n'))).join('\n\n');
}
function adrRender(d){
 const prior=adrPreviousReview(d);
 return '<div data-adr-editor><h3>ADR01</h3><p>Record one architecture decision. Import earlier work into the ADR fields, keep the relevant text and mark it Unchanged, Revised or N/A.</p><button type="button" class="secondary" onclick="adrImport()">Import previous work</button><p id="adrImportStatus" role="status" aria-live="polite"></p><label>ADR status'+adrSelect('status',d.status,['Proposed','Accepted'])+'</label>'+ADR_FIELDS.map(([label,hint],i)=>{
  const r=d.reviews[i];
  return '<fieldset class="adr-section"><legend>'+esc(label)+'</legend><div class="adr-field-row"><label>'+esc(i?'Earlier work / ADR text':'Decision title')+adrField('fields.'+i,d.fields[i],hint)+'</label>'+(i?'<label>Review'+adrSelect('reviews.'+i+'.status',r.status,['','Unchanged','Revised','N/A'])+'</label>':'')+'</div>'+(i?'<div data-adr-revision '+(r.status==='Revised'?'':'hidden')+'><label>What changes, and why?'+adrField('reviews.'+i+'.revision',r.revision,'Describe the revised decision or wording and the reason for the change.')+'</label></div>':'')+'</fieldset>';
 }).join('')+(prior?'<details><summary>Earlier review notes (preserved)</summary><pre class="adr-preserved">'+esc(prior)+'</pre></details>':'')+(d.legacy?'<details><summary>Previous Task 6 answer (preserved)</summary><pre class="adr-preserved">'+esc(d.legacy)+'</pre></details>':'')+'<button type="button" class="secondary" onclick="adrText()">Edit as text / Markdown</button></div>';
}
function adrCollect(){const el=$('task_editor_M06_06')?.querySelector('[data-adr-editor]');if(!el)return null;const hidden=$('answer_M06_06');const d=adrParse(hidden.dataset.adrState?decodeURIComponent(hidden.dataset.adrState):hidden.value)||adrEmpty(hidden.value);el.querySelectorAll('[data-adr-path]').forEach(x=>{const keys=x.dataset.adrPath.split('.'),last=keys.pop();let target=d;for(const k of keys)target=target[k];target[last]=x.value;});return d;}
function adrHasContent(d){return !!(d.legacy.trim()||d.fields.some(v=>v.trim())||d.reviews.some(r=>r.status||r.revision.trim())||d.groups.some(g=>g.sources.some(s=>s.text.trim())||g.rows.some(r=>r.excerpt.trim()||r.status)));}
function adrSerialize(d){
 const lines=['### ADR01','Status: '+d.status];
 ADR_FIELDS.forEach(([label],i)=>{const r=d.reviews[i];lines.push('#### '+label,d.fields[i]||'');if(r.status)lines.push('Review: '+r.status);if(r.revision)lines.push('Changes and reason'+(r.status==='Revised'?'':' (retained)')+': '+r.revision);});
 const prior=adrPreviousReview(d);if(prior)lines.push('### Earlier review notes (preserved)',prior);
 if(d.legacy)lines.push('### Previous answer',d.legacy);
 return lines.join('\n\n')+'\n\n<!-- ADR-FORM '+encodeURIComponent(JSON.stringify(d)).replace(/-/g,'%2D')+' -->';
}
function adrSync(d){const text=adrHasContent(d)?adrSerialize(d):'';const hidden=$('answer_M06_06');hidden.dataset.adrState=encodeURIComponent(adrSerialize(d));hidden.value=text;if(text)taskDrafts.set('M06.06',text);else taskDrafts.delete('M06.06');}
function adrImport(){
 const d=adrCollect();if(!d)return;
 const found=new Set();
 for(const g of d.groups)g.sources=g.ids.map(id=>{
  const text=adrSource(id);if(text)found.add(id);
  // A missing current answer must not erase a previously imported snapshot.
  return {id,text:text||g.sources.find(s=>s.id===id)?.text||''};
 });
 let filled=0;
 ADR_IMPORTS.forEach((ids,i)=>{
  // Reimport never replaces a student's text or revision, including unsaved edits.
  if(d.fields[i].trim()||d.reviews[i].status||d.reviews[i].revision.trim())return;
  let sources=ids.map(id=>({id,text:adrSource(id)})).filter(s=>s.text);
  if(i===3)sources=sources.slice(0,1); // Prefer the deployment decision, then logical architecture.
  if(sources.length){d.fields[i]=sources.map(s=>s.id+'\n'+s.text).join('\n\n');filled++;}
 });
 adrSync(d);$('task_editor_M06_06').outerHTML=taskAnswerEditor('M06.06',adrSerialize(d));
 $('adrImportStatus').textContent=found.size?found.size+' saved sources found; '+filled+' empty ADR fields filled. Review the text beside each field, then Save answer.':'No saved source text found. Save earlier task answers or reference your earlier work manually. Existing ADR content is preserved.';
}
function adrText(){const d=adrCollect();if(!d)return;adrSync(d);adrTextMode=true;$('task_editor_M06_06').outerHTML=taskAnswerEditor('M06.06',adrSerialize(d));}
function adrOpen(){const text=$('answer_M06_06').value;adrTextMode=false;$('task_editor_M06_06').outerHTML=taskAnswerEditor('M06.06',text);}
document.addEventListener('input',event=>{if(!event.target.dataset?.adrPath)return;const el=event.target.closest('[data-adr-editor]');if(!el)return;const d=adrCollect();if(!d)return;const field=event.target.closest('fieldset');if(field){const select=field.querySelector('select[data-adr-path$=".status"]');const panel=field.querySelector('[data-adr-revision]');if(panel)panel.hidden=select.value!=='Revised';}adrSync(d);});

let adrTextMode=false;
const originalTaskAnswerEditor=taskAnswerEditor;
taskAnswerEditor=function(id,saved,tableData=null){
 if(id!=='M06.06')return originalTaskAnswerEditor(id,saved,tableData);
 const text=QuickBiteLearning.meaningful(saved)?saved:'';
 if(adrTextMode)return originalTaskAnswerEditor(id,text,tableData).replace('</div>','<button type="button" class="secondary" onclick="adrOpen()">Open ADR form</button></div>');
 const d=adrParse(text)||adrEmpty(text);
 return '<div id="task_editor_M06_06">'+adrRender(d)+'<textarea hidden id="answer_M06_06" data-adr-state="'+esc(encodeURIComponent(adrSerialize(d)))+'">'+esc(adrHasContent(d)?adrSerialize(d):'')+'</textarea></div>';
};
const originalClearTaskTableSession=clearTaskTableSession;
clearTaskTableSession=function(){originalClearTaskTableSession();adrTextMode=false;};
