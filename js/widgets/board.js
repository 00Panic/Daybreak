import {current,registry,theme} from '../theme-engine.js'
import {habits} from './habits.js'
import {rituals} from './rituals.js'
import {wellness,breathing} from './wellness.js'
import {focus} from './focus-money.js'
import {money,budget,cash,billsSoon} from './money.js'
import {weather} from './live.js'
import {stories} from './news.js'
import {forecast} from '../api/weather.js'
import {progress} from '../views/progress.js'
import {releases,radar,refreshBooks,jump} from './releases.js'
import {nextEpisodes,prefetch} from '../api/anime-schedule.js'
import {cover} from './movies.js'
import {sourceCover} from '../api/sources/index.js'
import {db,life,prefs,logDay,save,today,markHabit,hydrate,portion,volume} from '../store.js'
import {actions,ico,esc,render,main} from '../ui.js'
import {checkDaily} from '../economy.js'
const names={water:'Water',protein:'Protein',quick:'Quick add',progress:'Progress',expense:'Add expense',news:'News',releases:'Releases',money:'Money',focus:'Deep work'}
const views={habits,rituals,wellness,breathing,focus,money,weather,progress,expense:el=>money(el,'expense'),news:el=>stories(el,true),anime:el=>releases(el,'Anime'),releases,quick,water:el=>counter(el,true),protein:el=>counter(el,false)}
const tool=(id,content)=>`<button data-action="sheet|${id}">${content}</button>`
function choices(k,values){
 return `<select name="${k}" data-pref="${k}">${values.map(v=>`<option ${String(v)===String(prefs[k])?'selected':''}>${esc(v)}</option>`).join('')}</select>`
}
function counter(el,water){
 const d=logDay()
 function draw(){
  el.innerHTML=water?`<h2>${volume(db.water[today()]||0)} / ${volume(db.goal)}</h2><label>Serving · fl oz${choices('waterOz',[8,12,16,20,24,32])}</label><label>Display unit${choices('unitWater',['oz','ml'])}</label><label>Daily goal · oz<input type="number" data-pref="goal" min="1" max="480" value="${db.goal*8}"></label>`:`<h2>${grams()} / ${life.protein}g</h2><label>Serving · g<input type="number" min="1" max="999" data-pref="proteinStep" value="${prefs.proteinStep}"></label><label>Goal · g<input type="number" min="1" max="999" data-pref="protein" value="${life.protein}"></label>`
  el.insertAdjacentHTML('beforeend',`<div class="chips"><button data-step="1" class="active">+${water?portion():prefs.proteinStep+'g'}</button><button data-step="-1">Undo</button></div>`)
 }
 el.onchange=e=>{const k=e.target.dataset.pref;if(!k||!e.target.value||!e.target.checkValidity())return draw();prefs[k]=k==='unitWater'?e.target.value:+e.target.value/(k==='goal'?8:1);save();draw()}
 el.onclick=e=>{const n=+e.target.dataset.step;if(!n)return
  if(water)hydrate(n);else if(n>0)d.protein.push(prefs.proteinStep);else d.protein.pop()
  save();checkDaily();draw()}
 draw()
}
function quick(el){
 el.innerHTML=`<button data-action="tick|water">Water · +${portion()}</button><button data-action="tick|protein">Protein · +${prefs.proteinStep}g</button>`+tool('expense','Log expense')+tool('wellness','Mood & energy')+tool('focus','Park a thought')+'<button data-action="addToday">Add task</button>'
}
let sheet
actions.sheet=(_,key,arg)=>{
 sheet?.close()
 const d=sheet=document.createElement('dialog')
 d.className='dbSheet lifeSkin';theme(d,key)
 d.innerHTML=`<div class="between"><h2>${names[key]||registry.get(key)?.title||'Daybreak'}</h2><button aria-label="Close sheet">${ico('close')}</button></div><div class="lifeBody"></div>`
 document.body.append(d);d.showModal()
 d.querySelector('button').onclick=()=>d.close()
 const clean=views[key](d.lastElementChild,arg)
 const close=()=>d.close()
 window.addEventListener('open-day',close)
 d.onclose=()=>{clean?.();window.removeEventListener('open-day',close);d.remove()
  if(sheet===d){sheet=null;if(main.dataset.route==='0'&&!document.querySelector('dialog[open]'))render()}
 }
}
const grams=()=>logDay().protein.reduce((a,b)=>a+b,0)
actions.tick=(_,k,id)=>{
 const d=logDay()
 if(k==='water')hydrate()
 else if(k==='protein')d.protein.push(prefs.proteinStep)
 else if(k==='habit')markHabit(life.habits[id],'silver')
 else if(k==='free'&&d.spends.length)return actions.sheet(null,'money')
 else d[k]=!(d[k]??(k==='am'?d.bonus.morning:k==='pm'?d.bonus.evening:false))
 save();checkDaily()
 if(sheet?.open)sheet.close();else render()
}
function goals(expanded,t){
 const d=logDay(),morning=new Date().getHours()<16
 const rows=[],on=k=>t.items.some(x=>x.id===k&&x.enabled)
 function add(icon,label,target,k,done,text){
  rows.push({done,html:`<div class="goalLine"><button data-action="sheet|${target}"><i>${ico(icon,17)}</i><span>${esc(label)}</span></button><button aria-label="${esc(label)} · ${text||'check'}" aria-pressed="${!!done}" data-action="tick|${k}" class="${done?'done':''}">${text||ico(done?'yes':'plus',17)}</button></div>`})
 }
 if(on('rituals'))add(morning?'star':'heart',morning?'Morning launch':'Evening reset','rituals',morning?'am':'pm',morning?d.am??d.bonus.morning:d.pm??d.bonus.evening)
 if(on('habits')){
  add('water','Water · '+volume(db.water[today()]||0),'water','water',db.water[today()]>=db.goal,'+'+portion())
  add('plus','Protein · '+grams()+'g','protein','protein',grams()>=life.protein,'+'+prefs.proteinStep+'g')
  life.habits.forEach((h,i)=>add('star',h.name,'habits','habit|'+i,d.marks[h.id],d.marks[h.id]==='gold'?'Gold':d.marks[h.id]?'Silver':'Floor'))
 }
 if(on('focus'))add('list','Deep work','focus','focus',d.focus)
 if(on('habits'))for(const [key,label] of [['creatine','Creatine'],['caffeine','No caffeine after 2'],['sleep','Sleep window']])add('yes',label,'habits',key,d[key])
 if(on('money'))add('save','No-spend day','money','free',d.free)
 const done=rows.filter(x=>x.done).length
 return `<div class="between"><h2>Today’s goals</h2><button data-action="sheet|habits">${done}/${rows.length} · Edit</button></div><progress value="${done}" max="${rows.length||1}"></progress>
 ${(expanded?rows:rows.slice(0,4)).map(x=>x.html).join('')}
 <div class="between">${rows.length>4?`<button data-action="fold|goals">${expanded?'Show less':'All '+rows.length+' goals ↓'}</button>`:''}${on('wellness')?tool('wellness','Mood check'):'<span></span>'}</div>`
}
actions.fold=(_,k)=>{const t=current(),w=t.items.find(x=>x.id===k);w.expanded=!w.expanded;life.design=t;save();render()}
const book=()=>Object.values(db.library).filter(b=>b.lastChapter).sort((x,y)=>y.updated-x.updated)[0]
actions.continue=()=>jump(book())
export function card(w,t){
 const d=logDay(),b=book(),bal=budget()
 switch(w.id){
 case 'goals':return goals(w.expanded,t)
 case 'spotlight':return '<div id="spotlight"></div>'
 case 'resume':return b?`<button class="resumeBook" data-action="continue">${cover(sourceCover(b))}<span><small>Continue reading</small><b>${esc(b.title)}</b></span><small>Ch. ${esc(b.chapterLabel)} · p. ${b.lastPage}</small></button>`:'<button class="bookLine" data-action="route|4">Continue reading · Find a series ↗</button>'
 case 'cash':return `<button class="cashLine" data-action="sheet|money"><span>Safe to spend today <b>${bal.limit?esc(cash(bal.daily)):'Set cap'}</b></span><small>${d.free?'✓ ':''}No-spend</small></button>`
 case 'radar':case 'releases':return `<div class="between"><h2>${w.id==='radar'?'Up next':'Releases'}</h2>${tool('releases',w.id==='radar'?'Watching':'See all')}</div><div class="${w.id}" data-up></div>`
 case 'headlines':return `<div class="between"><h2>Top stories</h2>${tool('news','Open News')}</div><div id="miniNews"></div>`
 case 'motto':return `<b>${esc(prefs.motto||'One small step at a time.')}</b>`
 case 'stamp':return `<small>${new Date().toLocaleDateString(undefined,{dateStyle:'long'})} · ${esc(life.place?.name||'Local time')}</small>`
 case 'strip':return Object.keys(w.images).length?'<div style="height:80px"></div>':'<button data-action="studio">Choose a photo in Studio</button>'
 }
}
export function liveBoard(root){
 let alive=true
 const weather=root.querySelector('#weatherNow')
 if(weather&&life.place)forecast(life.place,life.unit).then(x=>weather.textContent=Math.round(x.current.temperature_2m)+'°'+(life.unit==='celsius'?'C':'F')).catch(()=>{})
 function update(){
  if(!alive)return
  for(const el of root.querySelectorAll('[data-up]')){
   const all=el.className==='radar'?[...billsSoon(),...radar()]:radar().slice(0,el.closest('.expanded')?12:3)
   el.innerHTML=all.map(x=>tool(x.tab==='Bills'?'money|Bills':'releases|'+x.tab,`<b>${esc(x.title)}</b><small>${esc(x.label)}</small>`)).join('')||(el.className==='radar'?tool('releases|Anime','+ Pin a show')+tool('releases|Movies','+ Pin a movie')+tool('money|Bills','+ Add a bill'):tool('releases','Find release dates for your watchlist →'))
  }
 }
 update();nextEpisodes().then(update);refreshBooks().then(update);prefetch()
 const morning=new Date().getHours()<16
 const refresh=()=>{if(!sheet&&!document.querySelector('dialog[open]'))render()}
 window.addEventListener('daybreak-focus',refresh)
 const timer=setInterval(()=>{if(morning!==(new Date().getHours()<16))refresh();else update()},60000)
 if(root.querySelector('#miniNews'))stories(root.querySelector('#miniNews'))
 return ()=>{alive=false;clearInterval(timer);window.removeEventListener('daybreak-focus',refresh)}
}
