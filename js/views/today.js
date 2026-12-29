import {card,liveBoard} from '../widgets/board.js'
import {movieCard} from '../widgets/movies.js'
import {current,theme,ambient} from '../theme-engine.js'
import {award} from '../economy.js'
import {db,today,prefs,save} from '../store.js'
import {API} from '../config.js'
import {$,main,actions,esc,ico,pop,toast,copyText} from '../ui.js'
import {daily,pickDaily,fullChapter} from '../api/daily.js'
import {fmt,schedule,water} from './planner.js'
import {movieLink} from './discover.js'


const labels={word:'Word of the day',affirmation:'Daily affirmation',verse:'Bible verse'}
const kinds=Object.keys(labels)
const saved=v=>db.favorites.findIndex(x=>x.kind===v.kind&&x.text===v.text&&x.sub===v.sub)
function details(v){
  pop(labels[v.kind],`<div class="stack"><h2>${esc(v.text)}</h2>
    ${v.kind==='word'?`<b>${esc(v.phonetic)} · ${esc(v.pos)}</b><button class="soft" id="pronounce">Listen</button>`:''}
    <p>${esc(v.sub)}</p>
    ${v.kind==='word'?`<p><b>Example</b> · ${esc(v.example||'Unavailable for this word')}</p>
      <p><b>Synonyms</b> · ${esc(v.synonyms.join(', ')||'None listed')}</p>`:''}
    ${v.kind==='verse'?`<b>${esc(v.name)}</b><button class="soft" id="chapter">Read Full Chapter</button><p id="passage"></p>`:''}
    <button class="primary" id="favorite"></button></div>`)
  const b=$('#favorite')
  const refresh=()=>b.textContent=saved(v)<0?'Save to favorites':'Remove from favorites'
  refresh()
  b.onclick=()=>{toggle(v);refresh()}
  if(v.kind==='verse')$('#chapter').onclick=async e=>{
    const target=$('#passage'),btn=e.target
    btn.disabled=true;target.textContent='Loading…'
    try{target.textContent=await fullChapter(v);btn.remove()}
    catch(err){target.textContent=err.message;btn.textContent='Retry';btn.disabled=false}
  }
  if(v.kind==='word')$('#pronounce').onclick=()=>{
    const speak=()=>{
      if(!window.speechSynthesis)return toast('Pronunciation unavailable')
      const phrase=new SpeechSynthesisUtterance(v.text);phrase.lang='en-US';speechSynthesis.speak(phrase)
    }
    if(/^https:\/\//.test(v.audio))new Audio(v.audio).play().catch(speak)
    else speak()
  }
}
function toggle(v){
  const i=saved(v)
  if(i<0)db.favorites.unshift(v);else db.favorites.splice(i,1)
  save();toast(i<0?'Saved':'Removed')
  const btn=$('#'+v.kind+' .mark')
  if(btn)btn.innerHTML=ico('save',18,saved(btn.item)>=0)
}
actions.saved=()=>{
  pop('Saved',`<div class="stack">${db.favorites.map((v,i)=>`<button class="panel stack" data-fav="${i}"><small>${labels[v.kind]}</small>${esc(v.text)}</button>`).join('')||'Bookmark a daily pick to keep it here.'}
  <h3>Watchlist</h3>${db.queue.map(movieLink).join('')||'No films saved yet.'}
  <button class="soft" data-action="route|4">Open Reader</button></div>`)
  document.querySelectorAll('[data-fav]').forEach(el=>el.onclick=()=>details(db.favorites[el.dataset.fav]))
}

actions.widgets=()=>{
  pop('Scriptable widgets',`<div class="stack"><p>Copy a script into a new Scriptable script. Save it, add a Scriptable widget to your Home Screen and choose that script. Each widget keeps its own daily pick.</p>
  ${kinds.map(k=>`<button class="soft" data-widget="${k}">Copy ${labels[k]}</button>`).join('')}</div>`)
  document.querySelectorAll('[data-widget]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.widget,{translation,testament,proxy}=prefs
    copyText(b,`${pickDaily.toString()}
const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
const fm=FileManager.local(),path=fm.joinPath(fm.documentsDirectory(),'Daybreak-${k}-${translation}${testament}.json')
const w=new ListWidget()
w.addText("${labels[k]}").font=Font.boldSystemFont(13)
w.addSpacer(8)
try{
  let x=fm.fileExists(path)?JSON.parse(fm.readString(path)):{}
  if(x.date!==date){
    x=await pickDaily('${k}',date,${JSON.stringify({translation,testament,proxy})},${JSON.stringify(API)},url=>new Request(url).loadJSON())
    fm.writeString(path,JSON.stringify({...x,date}))
  }
  w.addText(x.text).font=Font.mediumSystemFont(16)
  w.addSpacer(6)
  w.addText(x.sub).font=Font.systemFont(12)
}catch{w.addText('Connect to refresh')}
w.url=${JSON.stringify(location.href)}
w.refreshAfterDate=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
Script.setWidget(w)
Script.complete()`)
  })
}
let seq=0
async function spotlight(next=false){
 const n=++seq,root=$('#spotlight'),k=prefs.spot
 if(!root)return
 root.innerHTML=`<div class="chips">${Object.entries({verse:'Verse',word:'Word',affirmation:'Affirmation',movie:'Movie'}).map(([key,v])=>`<button class="${k===key?'active':''}" data-action="spot|${key}">${v}</button>`).join('')}</div><div id="pickBody"><div class="skeleton"></div></div>`
 const el=root.lastElementChild
 if(k==='movie')return movieCard(el,next)
 try{
  const item=await daily(k,next)
  if(n!==seq||!el.isConnected)return
  el.innerHTML=`<button class="pickQuote">${esc(item.text)}<small>${esc(item.sub)}</small></button>
   <div class="between"><button data-read>Mark read · +15</button><div><button data-fav aria-label="Favorite">${ico('save',18,saved(item)>=0)}</button><button data-roll>↻ Reroll</button></div></div>`
  const read=$('[data-read]',el)
  function checked(){if(db.life.days[today()]?.bonus?.['daily-'+k]){read.textContent='✓ Read today';read.disabled=true}}
  checked();read.onclick=()=>{award('daily-'+k,15);checked()}
  $('.pickQuote',el).onclick=()=>details(item)
  $('[data-fav]',el).onclick=e=>{toggle(item);e.currentTarget.innerHTML=ico('save',18,saved(item)>=0)}
  $('[data-roll]',el).onclick=()=>spotlight(true)
 }catch(err){el.innerHTML=`<small>${esc(err.message)}</small><button data-action="spot|${k}">Retry</button>`}
}
actions.spot=(_,k)=>{prefs.spot=k;save();spotlight()}
export function todayView(){
 const h=new Date().getHours(),t=current(),enabled=id=>t.items.find(x=>x.id===id)?.enabled
 const items=t.items.filter(w=>w.enabled&&['radar','goals','spotlight','resume','cash','headlines','releases','motto','stamp','strip'].includes(w.id))
 main.innerHTML=`<div class="greeting"><div><small>${fmt(today(),{weekday:'long',month:'short',day:'numeric'})}</small><h1>Good ${h<12?'morning':h<18?'afternoon':'evening'}, ${esc(db.name)}</h1></div>
 <div class="row">${enabled('breathing')?`<button aria-label="Breathe" data-action="sheet|breathing">${ico('water')}</button>`:''}<button aria-label="Progress" data-action="sheet|progress"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="3"><path d="M5 21V12M12 21V4M19 21V8"/></svg></button></div></div>
 <div class="dayStrip">${enabled('weather')?'<button id="weatherNow" data-action="sheet|weather">Weather</button>':''}
 <button data-action="studio">◈ <span data-coins>${db.coins}</span></button><span>🔥 ${db.streak}d</span><button data-action="studio">${ico('adjust',16)} Edit</button></div>
 <div class="dash">${items.map(w=>`<section class="dbCard ${w.expanded?'expanded':''}" data-id="${w.id}">${card(w,t)}</section>`).join('')}</div>
 <button id="quickFab" aria-label="Quick add" data-action="sheet|quick">${ico('plus',24)}</button>`
 const clean=[]
 theme($('.dash'),'goals',t)
 main.querySelectorAll('.dbCard').forEach((el,i)=>{
  const w=items[i];theme(el,w.id,t)
  el.style.setProperty('--num',JSON.stringify(String(i+1).padStart(2,'0')+' / '))
  if(Object.keys(w.images).length){
   const canvas=document.createElement('canvas');canvas.className='layer';canvas.width=800;canvas.height=Math.max(200,el.offsetHeight*2)
   el.prepend(canvas);clean.push(ambient(canvas,t,w))
  }
 })
 spotlight();clean.push(liveBoard(main))
 return ()=>clean.forEach(fn=>fn())
}
