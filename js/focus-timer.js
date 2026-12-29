import {db,prefs,save,protectDeepWork,logDay,dateKey} from './store.js'
import {award} from './economy.js'
import {sound} from './audio.js'
export function focusTimer(){
 let hide
 window.addEventListener('daybreak-earn',e=>{
  const node=document.getElementById('earned')||document.createElement('output')
  node.id='earned';node.textContent='+'+e.detail+' Daybreak Coins'
  ;([...document.querySelectorAll('dialog[open]')].pop()||document.body).append(node)
  clearTimeout(hide);hide=setTimeout(()=>node.remove(),2000)
 })
 const t=db.timer??={work:25,rest:5,break:false,end:0,remaining:0}
 const dock=document.createElement('aside')
 dock.id='focusDock';document.body.append(dock)
 let open=false,notice=''
 const mins=()=>t.break?t.rest:t.work
 const format=ms=>{const n=Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
 function paint(){
  dock.innerHTML=`${notice?'<button role="status" data-f="ok">'+notice+' ×</button>':''}
  <button id="countDown" data-f="expand" aria-expanded="${open}"></button>
  ${open?`<div class="tools">
   <div class="row"><button data-f="25">25 / 5</button><button data-f="50">50 / 10</button><button data-f="swap">${t.break?'Focus':'Break'}</button></div>
   <div class="row">${['work','rest'].map(k=>`<label>${k} min<input type="number" inputmode="numeric" data-len="${k}" min="1" max="180" value="${t[k]}" ${t.end||t.remaining?'disabled':''}></label>`).join('')}</div>
   <label><input type="checkbox" ${prefs.chime?'checked':''}> Chime · requires sound on</label>
   <div class="row"><button class="primary" data-f="toggle">${t.end?'Pause':t.remaining?'Resume':'Start'}</button><button data-f="reset">Reset</button></div></div>`:''}`
  tick()
 }
 function tick(){
  const left=t.end?t.end-Date.now():t.remaining||mins()*60000
  if(t.end&&left<=0){
   const finish=t.end,rest=t.break
   t.end=t.remaining=0;t.break=!rest
   if(!rest){
    const key=dateKey(new Date(finish)),d=logDay(key)
    d.focus=true;d.blocks=(d.blocks||0)+1;award('timer'+finish,40,d.bonus)
    if(key===dateKey(new Date()))protectDeepWork()
   }
   notice=rest?'Break complete':'Focus complete · +40'
   if(prefs.chime&&!document.hidden)sound('coin')
   save();paint();return
  }
  const label=(t.break?'Break':'Focus')+(t.end||open||t.remaining?' · '+format(left):' timer')
  const b=dock.querySelector('#countDown');if(b.textContent!==label)b.textContent=label
 }
 dock.onclick=e=>{
  const k=e.target.dataset.f
  if(!k)return
  if(k==='expand')open=!open
  else if(k==='ok')notice=''
  else if(k==='toggle'){
   notice=''
   if(t.end){t.remaining=Math.max(1,t.end-Date.now());t.end=0}
   else{t.end=Date.now()+(t.remaining||mins()*60000);t.remaining=0;open=false}
  }else{
   if((t.end||t.remaining)&&k!=='reset'&&!confirm('Reset countdown?'))return
   if(+k){t.work=+k;t.rest=+k/5;t.break=false}
   if(k==='swap')t.break=!t.break
   t.end=t.remaining=0;notice=''
  }
  save();paint()
 }
 dock.onchange=e=>{
  const k=e.target.dataset.len
  if(k){t[k]=Math.max(1,Math.min(180,Math.round(+e.target.value)||1));e.target.value=t[k];tick()}
  else prefs.chime=e.target.checked
  save()
 }
 document.addEventListener('pointerdown',e=>{if(open&&!dock.contains(e.target)){open=false;paint()}})
 window.addEventListener('pageshow',tick);document.addEventListener('visibilitychange',tick)
 paint();setInterval(tick,500)
}
