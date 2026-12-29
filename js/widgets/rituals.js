import {prefs,save,logDay,life,shift,db,today} from '../store.js'
import {row,btn,field,check,controls} from './common.js'
export function rituals(root){
  const d=logDay(),current=()=>new Date().getHours()<16?'Morning':'Evening'
  if(d.water===undefined)d.water=!!db.water[today()]
  let manual=prefs.ritual||'',last=current()
  function draw(){
    const active=manual||current()
    root.innerHTML=`<h3>${active==='Morning'?'Morning Launch':'Evening Reset'}</h3>
    ${row(...['Morning','Evening','Auto'].map(x=>btn(x,x,x===(manual||'Auto'))))}
    ${active==='Morning'?`<small>Before you check social media</small>
      ${check('water','Drink water',d.water)+check('sun','Get sunlight',d.sun)}
      <b>Top 3 priorities</b>${d.priorities.map((v,i)=>field('p'+i,'Priority '+(i+1),v)).join('')}`:
      field('win','One win',d.win)+field('lesson','One lesson',d.lesson)+field('tomorrow','Tomorrow’s #1 task',d.tomorrow)+check('wind','30-minute screen-free wind-down',d.wind)}`
  }
  controls(root,k=>{prefs.ritual=manual=k==='Auto'?'':k;save();draw()},(k,v)=>{
    if(/^p[0-2]$/.test(k)){d.priorities[+k[1]]=v;return true}
    if(k==='tomorrow'&&life.days[shift(1)])life.days[shift(1)].priorities[0]=v
  })
  draw();const timer=setInterval(()=>{if(last!==current()){last=current();if(!manual)draw()}},1000)
  return ()=>clearInterval(timer)
}
