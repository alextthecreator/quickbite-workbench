/* The hidden answer is the same Markdown captured by Save answer and backups. */
const tableAnswers=new Map(),tableTextMode=new Set(),tableUndo=new Map();
function tableInput(path,value,label){return `<textarea rows="2" data-table-path="${path}" aria-label="${esc(label)}">${esc(value)}</textarea>`;}
function tableAction(id,action,label,index=''){return `<button type="button" class="secondary" onclick="changeTaskTable('${id}','${action}'${index===''?'':','+index})">${label}</button>`;}
function renderTaskTable(id,data){
 tableAnswers.set(id,data);
 let table;
 if(id==='M04.04'){
  table=`<table class="dictionary-table"><caption>Data dictionary — repeat the structure name for each field</caption><thead><tr>${QuickBiteTaskTables.HEADERS.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}<th scope="col">Rows</th></tr></thead><tbody>${data.rows.map((r,i)=>`<tr>${r.map((v,j)=>`<td>${tableInput(`rows.${i}.${j}`,v,`Dictionary row ${i+1}: ${QuickBiteTaskTables.HEADERS[j]}`)}</td>`).join('')}<td>${tableAction(id,'remove-row','Remove row '+(i+1),i)}</td></tr>`).join('')}</tbody></table>`;
 }else{
  table=`<table class="access-table"><caption>Access matrix — roles in rows, resources in columns; select permitted actions and name denied operations explicitly</caption><thead><tr><th scope="col">Role / Resource</th>${data.resources.map((name,c)=>`<th scope="col">${tableInput('resources.'+c,name,'Resource '+(c+1)+' name')}${tableAction(id,'remove-resource','Remove resource '+(c+1),c)}</th>`).join('')}</tr></thead><tbody>${data.roles.map((role,r)=>`<tr><th scope="row">${tableInput('roles.'+r,role,'Role '+(r+1)+' name')}${tableAction(id,'remove-row','Remove role '+(r+1),r)}</th>${data.cells[r].map((cell,c)=>`<td><fieldset><legend>Role ${r+1} / resource ${c+1}</legend>${QuickBiteTaskTables.OPS.map(op=>`<label class="permission-choice"><input type="checkbox" data-table-path="cells.${r}.${c}.allowed" data-operation="${op}" ${cell.allowed.includes(op)?'checked':''}>${op}</label>`).join('')}</fieldset>${[['other','Other permitted actions'],['denied','Denied operation(s), or No access'],['reason','Denial justification — responsibility or risk']].map(([key,label])=>`<label>${label}${tableInput(`cells.${r}.${c}.${key}`,cell[key],`Role ${r+1} / resource ${c+1}: ${label}`)}</label>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 }
 const notes=id==='M04.04'?'Protection note and existing answer':'Additional notes and existing answer';
 return `<div class="task-table-editor" data-task-table="${id}"><p>Use your own project data. You can save a partial draft.${id==='M04.05'?' Empty permission cells mean unspecified; they do not mean denied.':''}</p><div class="task-table-scroll" role="region" aria-label="${id==='M04.04'?'Data dictionary':'Access matrix'} table" tabindex="0">${table}</div><div class="actions">${tableAction(id,'add-row',id==='M04.04'?'Add field row':'Add role')}${id==='M04.05'?tableAction(id,'add-resource','Add resource'):''}${tableUndo.has(id)?tableAction(id,'undo','Undo last removal'):''}</div><label>${notes}${tableInput('notes',data.notes,notes)}</label><button type="button" class="secondary" onclick="useTaskText('${id}')">Edit as text / Markdown</button></div>`;
}
function taskAnswerEditor(id,saved,tableData=null){
 const text=QuickBiteLearning.meaningful(saved)?saved:'';
 if(id==='M06.06'&&!tableTextMode.has(id)){const d=adrParse(text)||adrEmpty(text);return '<div id="task_editor_M06_06">'+adrRender(d)+'<textarea hidden id="answer_M06_06">'+esc(adrSerialize(d))+'</textarea></div>';}
 const supported=QuickBiteTaskTables.IDS.includes(id),data=supported?(tableData||QuickBiteTaskTables.parse(id,text)):null;
 const table=supported&&!tableTextMode.has(id)&&(data||!text);
 return `<div id="task_editor_${id.replace('.','_')}">${table?renderTaskTable(id,data||QuickBiteTaskTables.empty(id)):''}<label ${table?'hidden':''}>Your answer for ${id}<textarea aria-label="Your answer for ${id}" id="answer_${id.replace('.','_')}">${esc(text)}</textarea></label>${supported&&!table?`<p>Existing text is kept exactly as written. Opening the table keeps this entire answer in its notes field.</p><button type="button" class="secondary" onclick="useTaskTable('${id}')">${data?'Open table editor':'Use table and keep existing text in notes'}</button>`:''}</div>`;
}
function collectTaskTable(id){
 const data=tableAnswers.get(id),editor=$('task_editor_'+id.replace('.','_'));
 editor.querySelectorAll('[data-table-path]').forEach(el=>{
  const parts=el.dataset.tablePath.split('.'),key=parts.pop();let target=data;for(const part of parts)target=target[part];
  if(el.dataset.operation){const values=new Set(target[key]);if(el.checked)values.add(el.dataset.operation);else values.delete(el.dataset.operation);target[key]=QuickBiteTaskTables.OPS.filter(op=>values.has(op));}
  else target[key]=el.value;
 });
 return data;
}
function recordTaskTable(id,data){
 const text=QuickBiteTaskTables.hasContent(data)?QuickBiteTaskTables.serialize(id,data):'';
 $('answer_'+id.replace('.','_')).value=text;taskDrafts.set(id,text);
}
function redrawTaskTable(id,data){
 const text=QuickBiteTaskTables.hasContent(data)?QuickBiteTaskTables.serialize(id,data):'';
 $('task_editor_'+id.replace('.','_')).outerHTML=taskAnswerEditor(id,text,data);recordTaskTable(id,data);
}
function changeTaskTable(id,action,index){
 let data=collectTaskTable(id);const T=QuickBiteTaskTables;
 if(action==='undo'){data=tableUndo.get(id);if(!data)return;tableUndo.delete(id);}
 else if(action==='add-row'){
  if(id==='M04.04')data.rows.push(T.HEADERS.map(()=>''));else{data.roles.push('');data.cells.push(data.resources.map(T.cell));}
 }else if(action==='add-resource'){data.resources.push('');data.cells.forEach(row=>row.push(T.cell()));}
 else{
  const size=action==='remove-resource'?data.resources.length:id==='M04.04'?data.rows.length:data.roles.length;
  if(size<=1)return;
  tableUndo.set(id,JSON.parse(JSON.stringify(data)));
  if(action==='remove-resource'){data.resources.splice(index,1);data.cells.forEach(row=>row.splice(index,1));}
  else if(id==='M04.04')data.rows.splice(index,1);else{data.roles.splice(index,1);data.cells.splice(index,1);}
 }
 redrawTaskTable(id,data);
}
function useTaskText(id){
 const data=collectTaskTable(id);recordTaskTable(id,data);tableTextMode.add(id);
 $('task_editor_'+id.replace('.','_')).outerHTML=taskAnswerEditor(id,$('answer_'+id.replace('.','_')).value);
}
function useTaskTable(id){
 const text=$('answer_'+id.replace('.','_')).value,data=QuickBiteTaskTables.parse(id,text)||QuickBiteTaskTables.empty(id);
 if(text&&!QuickBiteTaskTables.parse(id,text))data.notes=text;
 tableTextMode.delete(id);redrawTaskTable(id,data);
}
document.addEventListener('input',event=>{
 const editor=event.target.closest('[data-task-table]');if(!editor)return;
 const id=editor.dataset.taskTable;recordTaskTable(id,collectTaskTable(id));
});

function clearTaskTableSession(){tableAnswers.clear();tableTextMode.clear();tableUndo.clear();}

const ADR_GROUPS=[['Business objectives',['M01.05']],['Scope and constraints',['M01.04','M01.01']],['Requirements',['M02.02']],['External dependencies',['M01.03','M03.02','M04.01']],['Risks and security',['M01.08','M05.01','M05.04','M05.06']],['Feasibility',['M01.08']]];
const ADR_FIELDS=[['Title','Name the decision'],['Context','What problem and earlier requirements matter?'],['Alternatives','Which options were considered?'],['Decision','What did you choose in Task 2 or 4?'],['Rationale','Why does it fit the project? Reference earlier IDs.'],['Consequences','At least one benefit and one drawback'],['Feasibility conclusion','GO / CONDITIONAL GO / NO-GO; explain any change']];
function adrSource(id){const task=QuickBiteLearning.taskMap(COURSE)[id];const e=QuickBiteLearning.evidence(task,browserStore.snapshot().files);if(e.structured)return id==='M01.04'?['In scope: '+e.structured.in_scope.join('; '),'Out of scope: '+e.structured.out_of_scope.join('; '),'Boundary: '+e.structured.rationale].join('\n'):e.structured.rows.map(r=>r.name+' — '+r.type+' — '+r.need).join('\n');return QuickBiteLearning.meaningful(e.report)?e.report:'';}
function adrParse(text){const match=text.match(/<!-- ADR-FORM ([\s\S]*?) -->\s*$/);if(!match)return null;try{const d=JSON.parse(decodeURIComponent(match[1]));return d&&Array.isArray(d.fields)&&Array.isArray(d.groups)?d:null;}catch{return null;}}
function adrEmpty(text){return {fields:ADR_FIELDS.map(()=>''),status:'Proposed',groups:ADR_GROUPS.map(([name,ids])=>({name,ids,sources:[],rows:Array.from({length:name==='Feasibility'?4:2},(_,i)=>({source:'',excerpt:'',status:'',revision:'',reason:'',dimension:name==='Feasibility'?['Technical','Operational','Economic/resources','Schedule'][i]:''}))})),legacy:text||''};}
function adrField(path,value,hint){return '<textarea rows="2" data-adr-path="'+path+'" placeholder="'+esc(hint||'')+'">'+esc(value||'')+'</textarea>';}
function adrSelect(path,value,options){return '<select data-adr-path="'+path+'">'+options.map(v=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(v||'Choose…')+'</option>').join('')+'</select>';}
function adrRender(d){return '<div data-adr-editor><p>Choose only relevant excerpts. Original answers are read-only. Complete all four feasibility dimensions.</p><button type="button" class="secondary" onclick="adrImport()">Import previous work</button>'+d.groups.map((g,i)=>'<details><summary>'+esc(g.name)+' — '+g.rows.filter(r=>r.status).length+' reviewed</summary>'+g.ids.map(id=>{const s=g.sources.find(x=>x.id===id);return '<details><summary>'+esc(id)+(s&&s.text?' — saved answer':' — missing source')+'</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto">'+esc(s?.text||'No saved text. Refer to your earlier model or enter the relevant excerpt manually.')+'</pre></details>';}).join('')+g.rows.map((r,j)=>{const p='groups.'+i+'.rows.'+j+'.';return '<fieldset><legend>'+esc(r.dimension||'Excerpt '+(j+1))+'</legend><label>Source'+adrSelect(p+'source',r.source,['',...g.ids])+'</label><label>Earlier excerpt (copy only the relevant part)'+adrField(p+'excerpt',r.excerpt,'Paste or reference earlier work')+'</label><label>Review'+adrSelect(p+'status',r.status,['','Unchanged','Revised',...(r.dimension?[]:['Not applicable'])])+'</label><div data-adr-revision '+(r.status==='Revised'?'':'hidden')+'><label>Revised wording'+adrField(p+'revision',r.revision,'What changes?')+'</label><label>Reason'+adrField(p+'reason',r.reason,'Why?')+'</label></div></fieldset>';}).join('')+'</details>').join('')+'<h3>ADR01</h3><label>Status'+adrSelect('status',d.status,['Proposed','Accepted'])+'</label>'+ADR_FIELDS.map(([label,hint],i)=>'<label>'+esc(label)+adrField('fields.'+i,d.fields[i],hint)+'</label>').join('')+(d.legacy?'<details><summary>Previous Task 6 answer (preserved)</summary><pre style="white-space:pre-wrap">'+esc(d.legacy)+'</pre></details>':'')+'<button type="button" class="secondary" onclick="adrText()">Edit as text / Markdown</button></div>';}
function adrCollect(){const el=document.querySelector('[data-adr-editor]');if(!el)return null;const hidden=$('answer_M06_06');const d=adrParse(hidden.value)||adrEmpty(hidden.value);el.querySelectorAll('[data-adr-path]').forEach(x=>{const keys=x.dataset.adrPath.split('.'),last=keys.pop();let target=d;for(const k of keys)target=target[k];target[last]=x.value;});return d;}
function adrSerialize(d){const lines=['### ADR01','Status: '+d.status,...ADR_FIELDS.flatMap(([label],i)=>['#### '+label,d.fields[i]||'']), '### Previous work review'];for(const g of d.groups){lines.push('#### '+g.name);for(const r of g.rows){if(!r.status&&!r.excerpt)continue;lines.push([r.dimension,r.source,r.status].filter(Boolean).join(' — '),r.excerpt);if(r.status==='Revised')lines.push('Revision: '+r.revision,'Reason: '+r.reason);}}if(d.legacy)lines.push('### Previous answer',d.legacy);return lines.join('\n\n')+'\n\n<!-- ADR-FORM '+encodeURIComponent(JSON.stringify(d)).replace(/-/g,'%2D')+' -->';}
function adrSync(d){const text=adrSerialize(d);$('answer_M06_06').value=text;taskDrafts.set('M06.06',text);}
function adrImport(){const d=adrCollect();if(!d)return;for(const g of d.groups)g.sources=g.ids.map(id=>({id,text:adrSource(id)}));adrSync(d);$('task_editor_M06_06').outerHTML=taskAnswerEditor('M06.06',adrSerialize(d));}
function adrText(){const d=adrCollect();if(!d)return;adrSync(d);tableTextMode.add('M06.06');$('task_editor_M06_06').outerHTML=taskAnswerEditor('M06.06',adrSerialize(d));}
document.addEventListener('input',event=>{if(!event.target.dataset?.adrPath)return;const el=event.target.closest('[data-adr-editor]');if(!el)return;const d=adrCollect();if(!d)return;const field=event.target.closest('fieldset');if(field){const select=field.querySelector('select[data-adr-path$=".status"]');const panel=field.querySelector('[data-adr-revision]');if(panel)panel.hidden=select.value!=='Revised';}adrSync(d);});
