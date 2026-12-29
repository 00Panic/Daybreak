import {logDay,save,life,shift,streak} from '../store.js'
import {esc} from '../ui.js'
import {btn,check,row,controls,choices} from './common.js'
export function focus(root){
  const d=logDay()
  root.innerHTML=`<h3>Deep work</h3>${check('focus','Protected 1 deep work block',d.focus)}
    <b>Distraction parking lot</b>
    <form><input name="idea" aria-label="Thought" maxlength="180" placeholder="Save for later…" required><button class="active">Add</button></form><div class="parked"></div>`
  const paint=()=>root.querySelector('.parked').innerHTML=d.parking.map((p,i)=>check('task'+i,p.text,p.done)).join('')+(d.parking.length?row(btn('done','Clear finished'),btn('clear','Clear all')):'')
  root.onsubmit=e=>{e.preventDefault();const input=e.target.elements.idea;if(!input.value.trim())return;d.parking.push({text:input.value.trim(),done:false});input.value='';save();paint()}
  controls(root,k=>{
    if(k==='done')d.parking=d.parking.filter(p=>!p.done)
    else if(confirm('Clear the parking lot?'))d.parking=[]
    save();paint()
  },(k,v)=>{if(k.startsWith('task')){d.parking[+k.slice(4)].done=v;return true}})
  const update=()=>root.querySelector('[data-log="focus"]').checked=d.focus
  window.addEventListener('daybreak-focus',update);paint()
  return ()=>window.removeEventListener('daybreak-focus',update)
}
const cash=cents=>(cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
export function weekTotal(){
  return Array.from({length:(new Date().getDay()+6)%7+1},(_,i)=>life.days[shift(-i)]?.spends||[]).flat().reduce((n,s)=>n+s.cents,0)
}
