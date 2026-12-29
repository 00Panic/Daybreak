import {checkDaily} from '../economy.js'
import {prefs,portion,volume,hydrate,db,life,today,save,streak,logDay,markHabit,autoProtect,protect,shift} from '../store.js'
import {esc,pop,modal,toast} from '../ui.js'
import {water} from '../views/planner.js'
import {btn,row,choices,check,field,meter,controls} from './common.js'

export function habits(root){
  autoProtect()
  const d=logDay(),y=shift(-1)
  function draw(){
    const grams=d.protein.reduce((a,b)=>a+b,0),glasses=db.water[today()]||0
    root.innerHTML=`<div class="between"><h3>Daily habits</h3>${btn('add','+ Habit',true)}</div>
    ${life.habits.map((h,i)=>{
      const a=d.marks[h.id],prev=life.days[y]?.marks?.[h.id]
      return `<div class="lifeBlock"><div class="between"><b>${esc(h.name)} · ${streak(x=>x?.marks?.[h.id])}d</b>${btn('edit:'+i,'Edit')}</div>
        <div class="lifeRow medals">${btn('silver:'+i,'Silver · '+h.floor,a==='silver')+btn('gold:'+i,'Gold · '+h.ceiling,a==='gold')}</div>
        ${prev==='freeze'?'Yesterday protected':!prev&&life.freezes&&life.days[shift(-2)]?.marks?.[h.id]?btn('freeze:'+i,'Freeze yesterday'):''}</div>`
    }).join('')||'<p>Set a small floor for tired days and a ceiling for your full goal. Both keep your streak. Silver earns 15 coins. Gold earns 40 total.</p>'}
    ${check('autoFreeze','Use streak freezes automatically · '+life.freezes+' left',life.autoFreeze)}
    <div class="lifeBlock"><div class="between"><b>Protein · ${grams} / ${life.protein}g</b>${btn('target','Edit goal')}</div>
    ${meter(grams,life.protein)}${row(...[10,25,40].map(n=>btn('protein:'+n,'+'+n+'g')),btn('undo','Undo',false,grams?'':'disabled'))}
    ${check('creatine','Creatine taken',d.creatine)}<b>Workout split</b>
    ${row(choices('split',['Arms/Chest/Shoulders','Push','Pull','Legs','Rest'],d.split||prefs.split))}</div>
    <div class="lifeBlock"><b>Water · ${volume(glasses)} / ${volume(db.goal)}</b><small>Finish by 6:00 PM</small>
    ${meter(glasses,db.goal)}${row(btn('oz','+'+portion()),btn('ml','+500 ml'))}
    ${check('caffeine','No caffeine after 2:00 PM',d.caffeine)}<small data-count></small></div>
    <div class="lifeBlock"><b>Sleep window</b><div class="lifePair">${field('bed','Bedtime',life.bed,'time')+field('wake','Wake up',life.wake,'time')}</div>
    ${check('sleep','Kept my sleep window',d.sleep)}</div>`
    count()
  }
  function count(){
    const now=new Date(),m=840-now.getHours()*60-now.getMinutes()
    root.querySelector('[data-count]').textContent=m>0?Math.floor(m/60)+'h '+m%60+'m until your cutoff':'Time for a caffeine-free drink'
  }
  function edit(i){
    const h=life.habits[i]
    pop(h?'Edit habit':'New habit',`<form class="stack" id="editHabit">${[['name','Habit'],['floor','Floor · minimum'],['ceiling','Ceiling · full goal']].map(([k,v])=>`<label>${v}<input required pattern=".*\\S.*" maxlength="54" name="${k}" value="${esc(h?.[k])}"></label>`).join('')}<button class="primary">Save habit</button>${h?btn('delete','Delete habit'):''}</form>`)
    modal.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      const result=Object.fromEntries(new FormData(e.target))
      if(h)Object.assign(h,result)
      else life.habits.push({...result,id:Date.now().toString(36),start:today()})
      modal.close();save();draw()
    }
    if(h)modal.querySelector('[data-do]').onclick=()=>{
      if(confirm('Delete this habit?')){life.habits.splice(i,1);save();modal.close();draw()}
    }
  }
  controls(root,(k,v)=>{
    if(k==='add'||k==='edit')return edit(+v)
    if(k==='target'){
      pop('Protein goal','<form class="stack"><label>Grams per day<input name="grams" required type="number" min="1" max="999" value="'+life.protein+'"></label><button class="primary">Save goal</button></form>')
      modal.querySelector('form').onsubmit=e=>{e.preventDefault();life.protein=+e.target.elements.grams.value;save();modal.close();draw()};return
    }
    if(k==='silver'||k==='gold'){markHabit(life.habits[v],k)}
    if(k==='freeze')protect(life.habits[v])
    if(k==='protein')d.protein.push(+v)
    if(k==='undo')d.protein.pop()
    if(k==='split')prefs.split=d.split=v
    if(k==='oz'||k==='ml'){
      if(k==='oz')hydrate()
      else{const inc=500/236.5882365;db.water[today()]=(db.water[today()]||0)+inc;(d.servings??=[]).push(inc)}
      const card=document.querySelector('main .water');if(card)card.outerHTML=water()
      if(!d.water){d.water=true;const box=document.querySelector('[data-log=water]');if(box)box.checked=true}
    }
    save();checkDaily();draw()
  },(key,value)=>{
    if(['bed','wake','autoFreeze'].includes(key)){life[key]=value;if(key==='autoFreeze'){autoProtect();draw()}return true}
  })
  draw();const timer=setInterval(count,15000)
  return ()=>clearInterval(timer)
}
