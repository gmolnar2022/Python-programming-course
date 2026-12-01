(() => {
'use strict';
const $ = id => document.getElementById(id);
const key = 'python-final-practice-azure-v2';
const API = 'https://itarch-backend-fpdsf6brfpanf5d8.northeurope-01.azurewebsites.net/api/';
const QUIZ = 'final-test-practice';
let starting=false, cloudBusy=false;
async function request(route,payload){const c=new AbortController();const t=setTimeout(()=>c.abort(),50000);try{const r=await fetch(API+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({quizId:QUIZ,...payload}),signal:c.signal,cache:'no-store'});const d=await r.json().catch(()=>null);if(!r.ok||!d?.success)throw Error(d?.error||'Azure service unavailable (HTTP '+r.status+')');return d;}finally{clearTimeout(t);}}
function credentials(){return {neptun:state.neptun,attemptId:state.attemptId,sessionToken:state.sessionToken};}
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const letters = 'ABCD';
let state=null, timer=null, evaluating=false, activeWorker=null, epoch=0;
try {const saved=JSON.parse(localStorage.getItem(key));if(saved && saved.version===2 && saved.attemptId && saved.sessionToken && Array.isArray(saved.answers) && Array.isArray(saved.code) && saved.answers.length===15 && saved.code.length===4 && Number.isFinite(saved.deadline))state=saved;}catch(e){}
function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){$('fp-status').textContent='Browser storage is unavailable. Download your answers before leaving.';}}
async function start(){
 if(starting||evaluating||cloudBusy)return;
 const neptun=$('fp-neptun').value.trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(neptun)){$('fp-start-message').textContent='Enter a six-character Neptun code.';return;}
 starting=true;$('fp-start').disabled=true;$('fp-reset').disabled=true;
 $('fp-start-message').textContent='Starting Azure session…';$('fp-status').textContent='Starting Azure session…';
 try{const d=await request('startFinalPractice',{neptun});epoch++;stopWorker();clearInterval(timer);state={version:2,neptun,attemptId:d.attemptId,sessionToken:d.sessionToken,startedAt:d.startedAt,deadline:Date.parse(d.deadline),finished:false,answers:Array(15).fill(null),code:FP_TASKS.map(t=>t.starter),runs:[0,0,0,0]};save();$('fp-result').innerHTML='';$('fp-status').textContent='';$('fp-retry').hidden=true;$('fp-answer-fields').disabled=false;$('fp-finish').disabled=false;render();}
 catch(e){$('fp-start-message').textContent=e.message;$('fp-status').textContent=e.message;}
 finally{starting=false;$('fp-start').disabled=false;$('fp-reset').disabled=false;}
}
function showCloud(){
 const d=state.cloud;const box=$('fp-cloud');box.replaceChildren();
 function add(tag,msg){const e=document.createElement(tag);e.textContent=msg;box.append(e);}
 if(d){add('p','Submission saved in Azure. Server theory score: '+d.theory.score+'/15.');if(d.ai?.status==='ready'){add('h3','AI feedback (separate estimate: '+d.ai.estimatedScore+'/20)');add('pre',d.ai.feedback);}else add('p','AI feedback not available; your code was saved.');if(state.checksSaved)add('p','Browser check results saved in Azure (unverified client-side analytics).');}
 if(state.cloudError)add('p','Azure: '+state.cloudError+' — use Retry Azure save / feedback.');
 $('fp-retry-cloud').hidden=!state.finished||cloudBusy||(!state.cloudError&&!!d&&d.ai?.status==='ready'&&(!state.results||state.checksSaved));
 $('fp-retry-cloud').disabled=cloudBusy||evaluating;
}
async function submitCloud(){
 if(state.cloud?.ai?.status==='ready')return;
 const answers={},code={};state.answers.forEach((v,i)=>{if(v!==null)answers[i+1]='abcd'[v];});state.code.forEach((v,i)=>code[i+16]=v);
 try{state.cloud=await request('submitFinalPractice',{...credentials(),answers,code,runs:state.runs,finishReason:state.finishedAt>=state.deadline?'Time expired':'Student submitted'});delete state.cloudError;}
 catch(e){state.cloudError=e.message;}save();showCloud();
}
async function saveChecks(){
 if(!state.cloud||!state.results)return;
 const tasks=state.results.tasks.map(t=>({unavailable:!!t.unavailable,passed:(t.cases||[]).map(c=>!!c.passed),error:t.error||''}));
 try{await request('saveFinalPracticeChecks',{...credentials(),tasks});state.checksSaved=true;delete state.cloudError;}catch(e){state.cloudError=e.message;}save();showCloud();
}

function render(){
 $('fp-student').textContent=state.neptun;$('fp-neptun').value=state.neptun;$('fp-intro').hidden=true;$('fp-work').hidden=false;
 $('fp-questions').innerHTML=FP_QUESTIONS.map((q,i)=>`<fieldset class="fp-card"><legend>Question ${i+1} (1 point)</legend><p>${esc(q[0])}</p><pre><code>${esc(q[1])}</code></pre>${q[2].map((a,j)=>`<label><input type="radio" name="fp-q${i}" value="${j}" ${state.answers[i]===j?'checked':''}>${letters[j]}. ${esc(a)}</label>`).join('')}</fieldset>`).join('');
 $('fp-tasks').innerHTML=FP_TASKS.map((t,i)=>`<section class="fp-card"><h3>Task ${i+1} — ${esc(t.title)} (5 points)</h3><p><strong>Suggested time: ${t.time} minutes</strong></p><p>${esc(t.desc)}</p>${t.pseudo?`<h4>Pseudocode</h4><pre>${esc(t.pseudo)}</pre>`:''}<h4>Example</h4><pre>${esc(t.example)}</pre><label for="fp-code${i}"><strong>Your Python code</strong></label><textarea id="fp-code${i}" spellcheck="false">${esc(state.code[i])}</textarea><button type="button" id="fp-run${i}">Run example</button><pre id="fp-out${i}" role="status">No run yet.</pre></section>`).join('');
 $('fp-questions').querySelectorAll('input').forEach(el=>el.addEventListener('change',()=>{if(state.finished||Date.now()>=state.deadline){expire();return;}state.answers[Number(el.name.slice(4))]=Number(el.value);save();progress();}));
 FP_TASKS.forEach((t,i)=>{$('fp-code'+i).addEventListener('input',()=>{if(state.finished||Date.now()>=state.deadline){expire();return;}state.code[i]=$('fp-code'+i).value;save();progress();});$('fp-run'+i).onclick=()=>runExample(i);});
 progress();clearInterval(timer);tick();timer=setInterval(tick,250);
 if(state.finished){lock();if(state.results)showResults(state.results);else $('fp-retry').hidden=false;}showCloud();
}
function progress(){const n=state.answers.filter(a=>a!==null).length;const c=state.code.filter((v,i)=>v.trim()!==FP_TASKS[i].starter.trim()&&v.trim()).length;$('fp-progress').textContent=`Answered: ${n}/15 · Edited: ${c}/4`;}
function tick(){if(!state)return;const s=state.finished?Math.max(0,Math.ceil((state.deadline-(state.finishedAt||state.deadline))/1000)):Math.max(0,Math.ceil((state.deadline-Date.now())/1000));$('fp-timer').textContent=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;if(!state.finished&&s===0)expire();}
function stopWorker(){if(activeWorker){activeWorker.cancel();activeWorker=null;}}
function lock(){clearInterval(timer);$('fp-answer-fields').disabled=true;$('fp-finish').disabled=true;}
function expire(){if(state.finished)return;state.finished=true;state.finishedAt=state.deadline;save();lock();$('fp-status').textContent='Time is up. Your saved answers are locked. Select Evaluate again within two minutes to submit to Azure.';stopWorker();$('fp-retry').hidden=false;tick();}
function runPython(task,code,cases){
 return new Promise(resolve=>{
  let worker,timeout,done=false;
  function finish(r){if(done)return;done=true;clearTimeout(timeout);if(worker)worker.terminate();if(activeWorker&&activeWorker.worker===worker)activeWorker=null;resolve(r);}
  try{worker=new Worker('assets/final-practice-worker.js');}catch(e){finish({unavailable:true,error:String(e)});return;}
  activeWorker={worker,cancel:()=>finish({unavailable:true,error:'Run cancelled'})};
  timeout=setTimeout(()=>finish({unavailable:true,error:'Python runtime did not load within 90 seconds. Check your connection and retry.'}),90000);
  worker.onmessage=({data})=>{if(data.ready){clearTimeout(timeout);timeout=setTimeout(()=>finish({error:'Execution exceeded 8 seconds. Check for an infinite loop.'}),8000);}else finish(data);};
  worker.onerror=e=>finish({unavailable:true,error:e.message||'Python worker unavailable'});
  worker.postMessage({task,code,cases});
 });
}
function toggleRuns(disabled){FP_TASKS.forEach((_,i)=>{$('fp-run'+i).disabled=disabled||state.finished;});}
async function runExample(i){
 if(state.finished||activeWorker||evaluating||starting)return;if(Date.now()>=state.deadline){expire();return;}
 state.runs[i]++;save();const token=epoch;toggleRuns(true);$('fp-out'+i).textContent='Loading Python / running example…';
 const r=await runPython(i,state.code[i],FP_TASKS[i].cases.slice(0,1));
 if(token!==epoch||state.finished)return;
 const c=r.cases&&r.cases[0];$('fp-out'+i).textContent=r.error||(!c?'No result':(c.error||('Result: '+c.actual))+(c.output?'\nProgram output:\n'+c.output:''));toggleRuns(false);
}
function markQuestions(){return FP_QUESTIONS.map((q,i)=>({chosen:state.answers[i],correct:q[3],why:q[4]}));}
async function evaluate(){
 if(evaluating||cloudBusy||starting)return; if(!state.finished){state.finished=true;state.finishedAt=Math.min(Date.now(),state.deadline);save();}lock();tick();stopWorker();evaluating=true;const token=++epoch;$('fp-retry').hidden=true;$('fp-reset').disabled=true;$('fp-retry').disabled=true;cloudBusy=true;showCloud();const cloud=submitCloud();
 const results={theory:markQuestions(),tasks:[]};
 for(let i=0;i<FP_TASKS.length;i++){
  $('fp-status').textContent=`Evaluating programming task ${i+1}/4…`;
  let r;if(state.code[i].trim()===FP_TASKS[i].starter.trim()||!state.code[i].trim())r={cases:FP_TASKS[i].cases.map(()=>({passed:false,error:'No solution entered'}))};else r=await runPython(i,state.code[i],FP_TASKS[i].cases);
  if(token!==epoch)return;results.tasks.push(r);
 }
 state.results=results;state.checksSaved=false;save();showResults(results);$('fp-status').textContent='Local evaluation complete. Waiting for Azure…';await cloud;await saveChecks();cloudBusy=false;evaluating=false;$('fp-reset').disabled=false;$('fp-retry').disabled=false;showCloud();$('fp-status').textContent='Evaluation complete. Results are indicative and not an official grade.';
}
function showResults(r){
 const theory=r.theory.filter(x=>x.chosen===x.correct).length;
 const unavailable=r.tasks.some(t=>t.unavailable);
 const points=r.tasks.reduce((n,t)=>n+(t.cases?t.cases.filter(c=>c.passed).length:0),0);
 const knownMax=r.tasks.filter(t=>!t.unavailable).length*5+15;
 const summary=unavailable?`Partial result: ${theory+points}/${knownMax} evaluated points. Some tasks could not be evaluated; retry when the runtime is available.`:`Indicative total: ${theory+points}/35 (${Math.round((theory+points)/35*100)}%)`;
 $('fp-result').innerHTML=`<h2>Practice results</h2><p><strong>${esc(summary)}</strong></p><p>Multiple choice: ${theory}/15. Programming: ${points}/${knownMax-15} evaluated points. One point per passed test case; the instructor may assess algorithm structure separately.</p><details open><summary>Multiple-choice answers and explanations</summary>${r.theory.map((x,i)=>`<p><strong class="${x.chosen===x.correct?'fp-ok':'fp-bad'}">${i+1}. ${x.chosen===null?'Unanswered':letters[x.chosen]} → ${letters[x.correct]}</strong> — ${esc(x.why)}</p>`).join('')}</details>${r.tasks.map((t,i)=>`<details open><summary>Task ${i+1}: ${t.unavailable?'Not evaluated':(t.cases?t.cases.filter(c=>c.passed).length:0)+'/5'}</summary>${t.error?`<p>${esc(t.error)}</p>`:''}${(t.cases||[]).map((c,j)=>`<p class="${c.passed?'fp-ok':'fp-bad'}">Case ${j+1}: ${c.passed?'Passed':'Not passed'}${c.error?' — '+esc(c.error):''}</p>${c.expected?`<pre>Expected: ${esc(c.expected)}\nActual: ${esc(c.actual)}</pre>`:''}`).join('')}</details>`).join('')}`;
 $('fp-retry').hidden=!unavailable;
}
$('fp-start').onclick=start;
$('fp-retry-cloud').onclick=async()=>{if(cloudBusy||evaluating||!state.finished)return;cloudBusy=true;$('fp-reset').disabled=true;showCloud();try{await submitCloud();await saveChecks();}finally{cloudBusy=false;$('fp-reset').disabled=false;showCloud();}};
$('fp-finish').onclick=()=>{if(!state.finished&&confirm('Finish this attempt? Your answers will be locked.'))evaluate();};
$('fp-retry').onclick=()=>evaluate();
$('fp-reset').onclick=()=>{if(evaluating||cloudBusy||starting||!confirm('Discard this local attempt and start a fresh 60-minute practice test? Previously saved Azure submissions remain.'))return;start();};
$('fp-download').onclick=()=>{if(!state)return;const blob=new Blob([JSON.stringify({...state,sessionToken:undefined},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='final-practice-answers.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
if(state)render();
})();
