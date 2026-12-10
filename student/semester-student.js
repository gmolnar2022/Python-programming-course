(()=>{
const API_BASE="https://itarch-backend-fpdsf6brfpanf5d8.northeurope-01.azurewebsites.net/api";
const el=id=>document.getElementById(id),escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=x=>Number(x).toLocaleString('en-GB',{maximumFractionDigits:2});let generation=0,viewToken=null,viewDeadline=0,wallDeadline=0,accessTimer=null,lastCheck=0,checking=false;
function clearAccess(message=''){
 closingClear();
 generation++;viewToken=null;viewDeadline=0;wallDeadline=0;clearInterval(accessTimer);accessTimer=null;
 el('sd-password').value='';el('sd-results').hidden=true;el('sd-body').innerHTML='';el('sd-heading').textContent='';
 for(const id of ['sd-completed','sd-points','sd-warmups','sd-calculation','sd-access-time'])el(id).textContent='';
 el('sd-meter').value=0;el('sd-message').textContent=message;el('sd-open').disabled=false;
}
async function accessTick(){
 if(!viewToken)return;
 const left=Math.ceil(Math.min(viewDeadline-performance.now(),wallDeadline-Date.now())/1000);
 if(left<=0){clearAccess('Viewing time expired. Enter your password to view your progress again.');return;}
 el('sd-access-time').textContent=`Viewing time remaining: ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
 if(checking||Date.now()-lastCheck<30000)return;
 const token=viewToken,version=generation;checking=true;lastCheck=Date.now();
 try{const r=await fetch(API_BASE+'/studentProgressSession',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store'});
 if(version===generation&&(!r.ok))clearAccess('Access ended. Enter your password again.');
 }catch(e){if(version===generation)clearAccess('Access could not be verified. Please try again.');}
 finally{checking=false;}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)accessTick()});
window.addEventListener('pageshow',()=>{if(viewToken)accessTick()});
window.addEventListener('pagehide',()=>clearAccess());
el('sd-neptun').value=sessionStorage.getItem('student_dashboard_neptun')||'';
el('sd-neptun').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)});
function elapsedTime(seconds){
 if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0)return 'Not recorded';
 const n=Math.floor(seconds);return `${Math.floor(n/60)} min ${n%60} sec`;
}
function details(r){
 const d=r?.details;if(!d)return '';
 if(d.grading_source==='project'){
  const rubrics={nb_data:'Data loading and management',nb_functions:'Business functions',nb_algorithms:'Algorithms and error handling',nb_tests:'Tests and Run All',pdf_model:'Data model and approach',pdf_testing:'Testing, results and limitations',pdf_instructions:'Running instructions and contributions',ppt_problem:'Problem and solution',ppt_results:'Results and examples',ppt_structure:'Structure and readability',def_own:'Own contribution and understanding',def_trace:'Algorithm and testing explanation',def_modify:'Independent modification'};
  const maxima={nb_data:2,nb_functions:4,nb_algorithms:2,nb_tests:2,pdf_model:2,pdf_testing:2,pdf_instructions:1,ppt_problem:2,ppt_results:2,ppt_structure:1,def_own:4,def_trace:3,def_modify:3};
  const parts=[['nb','Jupyter Notebook',10],['pdf','PDF Documentation',5],['ppt','Presentation',5],['def','Individual Defence',10]].map(([prefix,label,max])=>{const entries=Object.entries(prefix==='def'?d.defence_scores:d.team_scores).filter(([k])=>k.startsWith(prefix+'_'));const total=entries.reduce((s,[,v])=>s+v,0);return `<section><strong>${escape(label)}: ${number(total)} / ${max}</strong>${entries.map(([k,v])=>`<div>${escape(rubrics[k]||k)}: ${number(v)} / ${maxima[k]}</div>`).join('')}${d.team_notes?.[prefix]?`<p style="white-space:pre-wrap" class="sd-feedback">${escape(d.team_notes[prefix])}</p>`:''}</section>`;}).join('');
  return `<details class="sd-details"><summary>View approved project breakdown and feedback</summary><p>Team: ${escape(d.team_name)} · Shared score: ${number(d.team_score)} / 20 · Defence: ${number(d.defence_score)} / 10</p><p class="sd-muted">Approved scores; shared feedback was prepared with AI assistance.</p>${parts}</details>`;
 }
 if(d.grading_source==='teacher'){
  const tasks=(d.solutions||[]).map(t=>`<section><strong>${escape(t.title||t.task_id)}</strong><p>Submitted code</p><pre><code>${escape(t.code||'No code submitted.')}</code></pre><p>Approved score: ${escape(t.teacher_score)} / ${escape(t.teacher_max_score)}</p>${t.teacher_feedback?`<p class="sd-feedback">${escape(t.teacher_feedback)}</p>`:''}</section>`).join('');
  return `<details class="sd-details"><summary>View submission and instructor feedback</summary><p>Theory: ${escape(d.theory_score)} / 15</p>${tasks}</details>`;
 }
 const tasks=(d.solutions||[]).map(t=>`<section><strong>${escape(t.title||t.task_id)}</strong>${t.text?`<p class="sd-task">${escape(t.text)}</p>`:''}${t.expected_output?`<p class="sd-task"><strong>Expected output:</strong> ${escape(t.expected_output)}</p>`:''}<p>Submitted code</p><pre><code>${escape(t.code||'No code submitted.')}</code></pre>${t.ai_score!==null&&t.ai_score!==undefined?`<p class="sd-muted">AI preliminary score: ${escape(t.ai_score)}${t.ai_max_score!==null&&t.ai_max_score!==undefined?' / '+escape(t.ai_max_score):''}</p>`:''}${t.ai_feedback?`<p class="sd-feedback">${escape(t.ai_feedback)}</p>`:''}</section>`).join('');
 return `<details class="sd-details"><summary>View submission and feedback</summary><p class="sd-ai-note">AI feedback is a preliminary assessment. The finalized score and instructor comment above are authoritative.</p>${tasks}${d.ai_feedback&&!(d.solutions||[]).some(t=>t.ai_feedback)?`<p><strong>AI overall feedback</strong></p><p class="sd-feedback">${escape(d.ai_feedback)}</p>`:!(d.solutions||[]).some(t=>t.ai_feedback)?'<p class="sd-muted">No AI feedback available.</p>':''}</details>`;
}
// semester-closing-student-js-v1
let closingView=null,closingBusy=false;
// semester-kahoot-renderer-v1
const closingLabels={warmup:'Warmup (best 3)',quiz1:'Quiz 1',quiz2:'Quiz 2',final:'Final Test',project:'Project',kahoot:'Kahoot bonus'};
function closingClear(){closingView=null;closingBusy=false;el('sd-closing').hidden=true;el('sd-closing-content').innerHTML='';el('sd-closing-message').textContent='';el('sd-closing-accept').hidden=true;el('sd-closing-makeup').hidden=true;el('sd-closing-refresh').disabled=false;}
function closingButtons(){const c=closingView;el('sd-closing-accept').hidden=!c||c.inactive||c.status==='Final'||c.missing.length>0||c.stale.length>0;el('sd-closing-makeup').hidden=!c||c.inactive||c.status==='Final';for(const id of ['sd-closing-accept','sd-closing-makeup','sd-closing-refresh'])el(id).disabled=closingBusy;}
function renderClosing(c){closingView=c||null;const panel=el('sd-closing');if(!c){panel.hidden=true;return;}panel.hidden=false;if(c.inactive){el('sd-closing-content').textContent='No published assessment results are available.';closingButtons();return;}const fmt=x=>x==null?'—':number(x);const todo=c.todo||c.missing.filter(k=>k!=='project');const missing=todo.length?`<div class="sc-s-todo">TODO: ${escape(todo.map(k=>closingLabels[k]).join(', '))}. These results are not available yet. Please check the make-up arrangements or contact your instructor.</div>`:'';const projectNote=c.projectNotSubmitted?'<p class="sc-s-muted"><strong>Project: 0/30.</strong> No submission recorded. The project cannot be made up or improved.</p>':c.projectPending?'<p class="sc-s-muted"><strong>Project:</strong> Assessment or submission verification pending. The project cannot be made up.</p>':'';const stale=c.stale.length?`<div class="sc-s-todo">Instructor review pending: ${escape(c.stale.map(k=>closingLabels[k]).join(', '))}. An underlying result has changed. Acceptance will be available after review.</div>`:'';const choice=c.choice==='accept'?'You have accepted this result.':c.choice==='makeup'?'You have selected Make up / Improve. Please follow the instructor’s arrangements.':c.choice==='teacher-final'?'Your instructor has finalized this result.':'Please review your scores before selecting an option.';const rows=Object.entries(c.parts).map(([k,p])=>`<tr><td>${escape(closingLabels[k])}${k==='kahoot'&&p.rank!=null?` (group rank ${escape(p.rank)})`:''}</td><td>${fmt(p.original)} / ${p.max}</td><td>${p.override===null?'—':fmt(p.override)+' / '+p.max}</td><td><strong>${fmt(p.effective)} / ${p.max}</strong></td></tr>`).join('');el('sd-closing-content').innerHTML=`${missing}${projectNote}${stale}<div class="sc-s-cards"><div>Semester ${c.total===null?'points earned':'total'}<strong>${fmt(c.total??c.earned)} / 100</strong>${c.total===null?'<span class="sc-s-muted">Incomplete</span>':''}</div><div>Hungarian grade<strong>${fmt(c.grade?.hungarian)}</strong></div><div>International grade<strong>${escape(c.grade?.international||'—')}</strong></div><div>Status<strong class="${c.status==='Final'?'sc-s-good':''}">${escape(c.status)}</strong></div></div><div style="overflow-x:auto"><table class="sc-s-table"><thead><tr><th>Component</th><th>Original</th><th>Adjustment</th><th>Effective</th></tr></thead><tbody>${rows}</tbody></table></div><p class="sc-s-muted">The project is not eligible for make-up or improvement. The effective scores are used to calculate your semester result. Kahoot is an optional bonus (up to 5 points); the total cannot exceed 100. The assessment details below show original published marks. A teacher adjustment may change the component total without changing the original task breakdown.</p>${!c.missing.length&&!c.stale.length&&c.feedback?`<div class="sc-s-feedback"><strong>A message about your result</strong><p>${escape(c.feedback)}</p></div>`:''}<p>${escape(choice)}</p>`;closingButtons();}
async function closingRequest(action){if(closingBusy||!viewToken||!closingView||(closingView.inactive&&action!=='get'))return;const c=closingView;const current=generation,token=viewToken;if(action==='accept'&&!confirm(`Accept ${number(c.total)}/100 (Hungarian grade ${c.grade?.hungarian}, International grade ${c.grade?.international}) as your final semester result? Contact your instructor if you need to reopen it.`))return;if(action==='makeup'&&!confirm('Select Make up / Improve? This records your intention only; it does not book an exam. The project cannot be made up or improved. Follow the instructor’s arrangements.'))return;closingBusy=true;closingButtons();el('sd-closing-message').textContent='Refreshing results…';try{if(action!=='get'){const r=await fetch(API_BASE+'/studentSemesterClosing',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({token,action,expected_revision:c.revision,fingerprint:c.fingerprint,confirm:true})});const d=await r.json();if(current!==generation)return;if(r.status===401){clearAccess(d.error||'Access expired.');return;}if(!r.ok||!d.success)throw Error(d.error||'Could not save your decision.');renderClosing(d.closing);el('sd-closing-message').textContent='Decision saved.';}
 const r=await fetch(API_BASE+'/studentProgress',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({token})});const data=await r.json();if(current!==generation)return;if(r.status===401){clearAccess(data.error||'Access expired.');return;}if(!r.ok||!data.success)throw Error(data.error||'Could not refresh results.');renderProgress(data);el('sd-closing-message').textContent=action==='get'?'Current results loaded.':'Decision saved and current results loaded.';
 }catch(e){if(current===generation)el('sd-closing-message').textContent=e.message+' Use Refresh results before trying again.';}finally{if(current===generation){closingBusy=false;closingButtons();}}}
el('sd-closing-accept').addEventListener('click',()=>closingRequest('accept'));el('sd-closing-makeup').addEventListener('click',()=>closingRequest('makeup'));el('sd-closing-refresh').addEventListener('click',()=>closingRequest('get'));

function renderProgress(data){
 const s=data.summary; const neptun=data.neptun;
 el('sd-results').classList.toggle('sc-inactive',!!data.closing?.inactive);
 renderClosing(data.closing);
  el('sd-heading').textContent='Semester progress · '+neptun;
  el('sd-completed').textContent=s.finalized_count+' / '+s.total_count;
  el('sd-points').textContent=number(s.earned_semester_points)+' / 100';el('sd-meter').value=s.earned_semester_points;
  el('sd-warmups').textContent=s.warmup_completed+' / 8';
  el('sd-calculation').textContent=`Effective warmup contribution: ${number(s.warmup_contribution)} / 15 semester points. ${s.warmup_counted} of the 3 counted places currently have results.`+(s.warmup_observed_average===null?'':` Available counted warmup average: ${number(s.warmup_observed_average)}%.`)+(s.required_results_complete?' All five required components are available. See the status above.':' Results are incomplete. See the information above.');
  el('sd-body').innerHTML=data.assessments.map(a=>{
   const r=a.result;return `<tr><td><strong>${escape(a.label)}</strong>${a.counted_in_best_three?'<br><span class="sd-badge sd-best">Best 3</span>':''}</td><td>${r?number(r.score)+' / '+number(r.max_score)+(a.kind==='quiz'?'<br><span class="sd-muted">'+number(r.score/r.max_score*10)+' / 10</span>':''):'—'}</td><td>${r?number(r.percent)+'%':'—'}${r?'<br><span class="sd-muted">Time spent: '+escape(elapsedTime(r.duration_seconds))+'</span>':''}</td><td><span class="sd-badge ${r?'sd-final':''}">${r?'Finalized':a.id==='project'&&data.closing?.projectNotSubmitted?'Not submitted (0/30; not repeatable)':'Not available yet'}</span></td><td>${r?escape(r.teacher_comment||'—')+details(r):'—'}</td><td>${r?.published_at?escape(new Date(r.published_at).toLocaleString()):'—'}</td></tr>`;
  }).join('');
  el('sd-results').hidden=false;el('sd-message').textContent=s.finalized_count?'Current published assessment results loaded.':'No finalized results are available yet. Your assessment places are shown below.';
}
async function load(){
 const password=el('sd-password').value;clearAccess();
 const current=++generation,neptun=el('sd-neptun').value.trim().toUpperCase();
 el('sd-results').hidden=true;
 if(!/^[A-Z0-9]{6}$/.test(neptun)){el('sd-message').textContent='Enter a valid 6-character Neptun code.';return}
 if(!password){el('sd-message').textContent='Enter your dashboard password.';return;}
 el('sd-open').disabled=true;el('sd-message').textContent='Loading finalized results…';
 try{
  const response=await fetch(API_BASE+'/studentProgress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({neptun,password}),cache:'no-store'});
  const data=await response.json();if(current!==generation)return;
  if(!response.ok||!data.success)throw Error(data.error||'Progress could not be loaded.');
  const remaining=Date.parse(data.access?.expires_at)-Date.parse(data.access?.server_time);
  if(!data.access?.token||!Number.isFinite(remaining)||remaining<=0)throw Error('Viewing time expired. Try again.');
  viewToken=data.access.token;viewDeadline=performance.now()+Math.min(remaining,300000);wallDeadline=Date.now()+Math.min(remaining,300000);lastCheck=Date.now();
  accessTimer=setInterval(accessTick,1000);accessTick();
  sessionStorage.setItem('student_dashboard_neptun',neptun);renderProgress(data);
 }catch(e){if(current===generation)clearAccess(e.message)}
 finally{if(current===generation)el('sd-open').disabled=false}
}
el('sd-open').addEventListener('click',load);el('sd-neptun').addEventListener('keydown',e=>{if(e.key==='Enter')load()});el('sd-password').addEventListener('keydown',e=>{if(e.key==='Enter')load()});
el('sd-clear').addEventListener('click',()=>{clearAccess();sessionStorage.removeItem('student_dashboard_neptun');el('sd-neptun').value='';});
})();
