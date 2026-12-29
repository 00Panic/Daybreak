import {db,life,shift,streak} from '../store.js'
import {esc} from '../ui.js'
export function progress(root){
 const days=Array.from({length:90},(_,i)=>shift(i-89))
 const rows=days.map(date=>{
  const d=life.days[date]||{},b=d.bonus||{}
  const hits=Object.values(d.marks||{}).filter(x=>x&&x!=='freeze').length
  return [
   +(!!d.split&&d.split!=='Rest')+ +!!d.creatine+ +(db.water[date]>=db.goal)+ +((d.protein||[]).reduce((x,y)=>x+y,0)>=life.protein),
   +!!d.focus+Math.min(3,d.blocks||0),
   +!!db.reading[date]+ +!!b['daily-verse']+ +!!b['daily-word']+ +!!(d.thanks||d.lesson||d.win||db.notes[date]),
   +!!d.sleep+ +!!d.free+ +!!d.caffeine+Math.min(2,hits)
  ]
 })
 const habits=life.habits.map(h=>{
  const window=days.slice(-7).filter(k=>k>=h.start)
  const hits=window.filter(k=>['silver','gold'].includes(life.days[k]?.marks?.[h.id])).length
  return {name:h.name,run:streak(x=>x?.marks?.[h.id]),low:hits<window.length/2,hits,n:window.length}
 }).sort((a,b)=>b.run-a.run)
 root.innerHTML=`<h3>90 days of consistency</h3><div class="heat">${rows.map((r,i)=>{const n=r.reduce((a,b)=>a+b,0);return `<i title="${days[i]} · ${n} XP" style="opacity:${n?Math.min(1,.25+n*.09):.09}"></i>`}).join('')}</div>
 <div class="between"><small>${days[0]}</small><small>Today</small></div>
 <h3>2-minute Sunday review</h3><p>Best runs this week</p>
 ${habits.slice(0,3).map(h=>`<b>${esc(h.name)} · ${h.run} days</b>`).join('')||'<small>Create a habit for a weekly breakdown.</small>'}
 ${habits.filter(h=>h.low).map(h=>`<p>${esc(h.name)} · ${h.hits}/${h.n} days. Could a smaller floor help?</p>`).join('')}
 <button data-action="sheet|habits">Adjust habits</button>
 <h3>Experience · last 90 days</h3>
 ${['Body','Focus','Mind','Discipline'].map((k,i)=>{const n=rows.reduce((a,r)=>a+r[i],0);return `<label>${k} · ${n} XP<progress max="${i===3?450:360}" value="${n}"></progress></label>`}).join('')}
 <small>Each completed activity adds a point. Up to three focus blocks and two habit checks count each day.</small>`
}
