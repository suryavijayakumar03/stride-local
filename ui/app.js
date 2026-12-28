'use strict';
const $ = (id) => document.getElementById(id);
const token = document.querySelector('meta[name="stride-token"]').content;
const defaults = [
  {id:'draft', name:'Find the right words', icon:'✎', description:'Turn a rough idea into a friendly email.', mode:'guide', task:'Draft a short, friendly follow-up email to a customer after a meeting. Use placeholders for the name and next steps. Do not send it.'},
  {id:'plan', name:'Make a little plan', icon:'▤', description:'Break a busy day into manageable steps.', mode:'guide', task:'Help me plan a focused workday. Suggest three priorities, two breaks, and a simple end-of-day review. Keep it practical and short.'},
  {id:'settings', name:'Find your way around', icon:'⌘', description:'Get a hand with an app’s settings.', mode:'screen', task:'Help me find the appearance or dark-mode setting in the current app. Ask me if it is not visible. Do not change security or privacy settings.'},
];
function readSaved(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
let saved = readSaved('stride.recipes', []);
if (!Array.isArray(saved)) saved = [];
let mode = 'guide', latest = null, connected = false, hiddenForTask = false, pending = false, lastPreview = '';
let toastTimer;
function notify(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 6000); }
function persist(key,value) { try { localStorage.setItem(key,JSON.stringify(value)); } catch { notify('Local storage is unavailable. Export recipes to keep a copy.'); } }
async function api(path, data) {
  const response = await fetch('/api/' + path, {method:data === undefined ? 'GET':'POST', headers:{'X-Stride-Token':token,'Content-Type':'application/json'}, ...(data === undefined ? {}:{body:JSON.stringify(data)})});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not complete the request.');
  return result;
}
function showView(view) {
  if (!['workspace','recipes','setup'].includes(view)) return;
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== 'view-' + view);
  document.querySelectorAll('.nav-item').forEach(el => {el.classList.toggle('active', el.dataset.view === view); if (el.dataset.view === view) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');});
  $('pageName').textContent = {workspace:'Workspace', recipes:'Task recipes', setup:'Setup & help'}[view];
  window.scrollTo(0,0);
}
document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => showView(el.dataset.view)));
document.querySelector('.brand').addEventListener('click', () => showView('workspace'));
function setMode(value) {
  mode = value;
  $('guideMode').classList.toggle('active', mode === 'guide');
  $('screenMode').classList.toggle('active', mode === 'screen');
  $('guideMode').setAttribute('aria-pressed', String(mode === 'guide'));
  $('screenMode').setAttribute('aria-pressed', String(mode === 'screen'));
  $('modeHint').textContent = mode === 'guide' ? 'Write & plan uses your prompt only. Your screen is not captured.' : 'Captures your primary screen. You approve each action. A vision model is required.';
}
$('guideMode').onclick = () => setMode('guide');
$('screenMode').onclick = () => setMode('screen');
$('task').oninput = () => $('taskCount').textContent = `${$('task').value.length} / 4000`;
function validRecipe(r) {return r && typeof r.name === 'string' && r.name.length > 0 && r.name.length <= 60 && typeof r.task === 'string' && r.task.length > 0 && r.task.length <= 4000 && ['guide','screen'].includes(r.mode);}
saved = saved.filter(validRecipe).slice(0,50);
function useRecipe(recipe) {setMode(recipe.mode); $('task').value=recipe.task; $('task').oninput(); showView('workspace'); $('task').focus();}
function recipeElement(recipe, custom = false) {
  const outer = document.createElement(custom ? 'article':'button'); outer.className='recipe';
  if (!custom) outer.type='button';
  const icon=document.createElement('span'); icon.className='recipe-icon'; icon.textContent=recipe.icon || '✧';
  const arrow=document.createElement('span'); arrow.className='recipe-arrow'; arrow.textContent='↗'; arrow.setAttribute('aria-hidden','true');
  const title=document.createElement('strong'); title.textContent=recipe.name;
  const desc=document.createElement('p'); desc.textContent=recipe.description || recipe.task.slice(0,110);
  outer.append(icon,arrow,title,desc);
  if (custom) {
    const use=document.createElement('button'); use.className='text-button'; use.textContent='Use recipe ↗'; use.onclick=()=>useRecipe(recipe);
    const remove=document.createElement('button'); remove.className='text-button remove'; remove.textContent='Remove'; remove.setAttribute('aria-label',`Remove ${recipe.name}`);
    remove.onclick=()=>{saved=saved.filter(r=>r.id!==recipe.id); persist('stride.recipes',saved); renderRecipes();};
    outer.append(use,document.createTextNode(' · '),remove);
  } else outer.onclick=()=>useRecipe(recipe);
  return outer;
}
function renderRecipes() {$('quickRecipes').replaceChildren(...defaults.map(r=>recipeElement(r))); $('allRecipes').replaceChildren(...defaults.map(r=>recipeElement(r)),...saved.map(r=>recipeElement(r,true))); $('recipeCount').textContent=String(defaults.length+saved.length);}
renderRecipes();
$('saveRecipe').onclick=()=>{if (!$('task').value.trim()) return notify('Write a task first, then save it as a recipe.'); $('recipeName').value=''; $('recipeDialog').showModal();};
$('recipeDialog').addEventListener('close',()=>{if ($('recipeDialog').returnValue !== 'save') return; const name=$('recipeName').value.trim(); if (!name) return; if(saved.length>=50) return notify('You can save up to 50 recipes. Export or remove a few first.'); saved.push({id:crypto.randomUUID(),name,task:$('task').value.trim(),mode}); persist('stride.recipes',saved); renderRecipes(); notify('Recipe saved on this device.');});
function download(name, data) {const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})); const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('exportRecipes').onclick=()=>download('stride-recipes.json',{version:1,recipes:saved});
$('importRecipes').onclick=()=>$('recipeFile').click();
$('recipeFile').onchange=async()=>{try {const file=$('recipeFile').files[0];if(!file)return;if(file.size>250000)throw new Error('Choose a recipe file smaller than 250 KB.'); const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.recipes)||!data.recipes.every(validRecipe))throw new Error('This is not a valid Stride recipe file.');saved=[...saved,...data.recipes.map(r=>({id:crypto.randomUUID(),name:r.name,task:r.task,mode:r.mode}))].slice(0,50);persist('stride.recipes',saved);renderRecipes();notify('Recipes imported.');}catch(e){notify(e.message);}finally{$('recipeFile').value='';}};
async function copy(text) {try {if(window.strideDesktop){if(!await window.strideDesktop.copyText(text))throw new Error('Copy failed');}else await navigator.clipboard.writeText(text);notify('Copied.');}catch{notify('Clipboard access is unavailable. Select and copy the text manually.');}}
document.querySelectorAll('[data-copy]').forEach(el=>el.onclick=()=>copy(el.dataset.copy));
$('clearSaved').onclick=()=>{if(!confirm('Remove your saved recipes and model preference from this device?'))return;localStorage.removeItem('stride.recipes');localStorage.removeItem('stride.model');saved=[];renderRecipes();notify('Saved recipes and settings cleared.');};
async function refreshModels() {
  $('refreshModels').disabled=true;
  try {
    const result=await api('health');connected=result.connected;
    $('connectionDot').className='status-dot ' + (connected?'':'offline');
    $('connectionText').textContent=connected?`${result.models.length} local model${result.models.length===1?'':'s'} found. No API key needed.`:result.error;
    const preferred=$('model').value || readSaved('stride.model','');
    $('model').replaceChildren();
    result.models.forEach(m=>{const o=document.createElement('option');o.value=m.name;o.textContent=m.name;$('model').append(o);});
    if(result.models.some(m=>m.name===preferred))$('model').value=preferred;
    if(!result.models.length){const o=document.createElement('option');o.value='';o.textContent=connected?'Install a model to begin':'Open Ollama to connect';$('model').append(o);}
  } catch {connected=false;$('connectionText').textContent='Cannot reach the Stride server. Restart the app.';$('connectionDot').className='status-dot offline';}
  finally {$('refreshModels').disabled=false;updateButtons();}
}
$('refreshModels').onclick=refreshModels;
$('model').onchange=()=>{persist('stride.model',$('model').value);updateButtons();};
async function conceal() {if(window.strideDesktop){await window.strideDesktop.conceal();hiddenForTask=true;}else notify('Switch to your target app now. You have four seconds.');}
async function reveal() {if(hiddenForTask && window.strideDesktop){await window.strideDesktop.reveal();hiddenForTask=false;}}
function updateButtons(){const busy=Boolean(latest?.busy)||pending||Boolean(window.flowBusy);$('startTask').disabled=busy||!connected||!$('model').value;$('approveAction').disabled=busy;$('nextStep').disabled=busy;$('model').disabled=busy;}
async function taskRequest(route,data,hide=false){if(pending)return;pending=true;updateButtons();try{if(hide)await conceal();await api(route,data);await poll();}catch(e){await reveal();notify(e.message);}finally{pending=false;updateButtons();}}
async function begin(){if(!$('task').value.trim())return notify('Tell Stride what you would like help with.');if(mode==='screen'){$('screenConsent').showModal();return;}await taskRequest('start',{...studioPrompt($('task').value),model:$('model').value,mode});}
$('startTask').onclick=begin;
$('screenConsent').addEventListener('close',()=>{if($('screenConsent').returnValue==='allow')taskRequest('start',{...studioPrompt($('task').value),model:$('model').value,mode},true);});
$('approveAction').onclick=()=>taskRequest('approve',{approval_id:latest?.approval_id},true);
$('nextStep').onclick=()=>taskRequest('next',{},true);
$('stopTask').onclick=async()=>{try{await api('stop',{});await reveal();await poll();}catch(e){notify(e.message);}};
$('copyAnswer').onclick=()=>copy(latest?.answer||'');
$('exportLog').onclick=()=>download('stride-task-log.json',{exportedAt:new Date().toISOString(),task:latest?.task,events:latest?.events,metrics:latest?.metrics});
function renderState(state){
  latest=state;
  $('resultCard').hidden=state.phase==='idle';
  $('taskMessage').textContent=state.message;
  $('phaseDot').classList.toggle('busy',state.busy);
  $('stopTask').disabled=!state.busy&&!['review','ready','question'].includes(state.phase);
  $('answer').hidden=!state.answer;$('answer').textContent=state.answer||'';$('copyAnswer').hidden=!state.answer;
  $('reviewBox').hidden=state.phase!=='review';
  if(state.action){$('actionTitle').textContent=state.action.summary;const {summary,...detail}=state.action;$('actionDetail').textContent=JSON.stringify(detail,null,2);}
  $('nextStep').hidden=state.mode!=='screen'||!['ready','error','review','question','stopped'].includes(state.phase);
  $('metrics').textContent=state.metrics?`${state.metrics.seconds}s model time · ${state.metrics.tokens} output tokens`:'';
  $('stepCount').textContent=`${state.step} / 12 steps`;
  $('previewDetails').hidden=!state.preview;
  if(state.preview!==lastPreview){if(state.preview)$('screenPreview').src='data:image/jpeg;base64,'+state.preview;else $('screenPreview').removeAttribute('src');lastPreview=state.preview;}
  $('emptyActivity').hidden=state.events.length>0;$('exportLog').hidden=!state.events.length;
  $('activityList').replaceChildren(...state.events.slice(-6).map(event=>{const li=document.createElement('li');const time=document.createElement('time');time.textContent=event.time;const text=document.createElement('span');text.textContent=event.text;li.append(time,text);return li;}));
  updateButtons();
  if(!pending && !['checking','countdown'].includes(state.phase))reveal();
}
let polling=false;
async function poll(){if(polling)return;polling=true;try{renderState(await api('status'));}catch{await reveal();}finally{polling=false;}}
setInterval(poll,800);
refreshModels();poll();

