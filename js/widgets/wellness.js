import {logDay,life,shift,save} from '../store.js'
import {sound} from '../audio.js'
import {row,btn,field,check,controls} from './common.js'
const metrics=['Mood','Energy','Rested']
export function wellness(root){
  const d=logDay()
  const scale=k=>row(...[1,2,3,4,5].map(n=>btn(k+':'+n,n,d[k]===n,'aria-label="'+k+' '+n+'"')))
  root.innerHTML=`<h3>Check in</h3><small>1 is low · 5 is high</small>
    ${metrics.map(k=>`<b>${k}</b><div data-scale="${k}">${scale(k)}</div>`).join('')}
    ${field('thanks','Gratitude or a win',d.thanks)}
    <details><summary>14-day trends</summary><div class="trends"></div></details>`
  function trend(){
    const data=Array.from({length:14},(_,i)=>life.days[shift(i-13)])
    root.querySelector('.trends').innerHTML=metrics.map(k=>{
      const points=data.map((x,i)=>x?.[k]?[8+i*21,68-x[k]*12]:null)
      return `<small>${k}</small><svg viewBox="0 0 289 66" role="img" aria-label="${k} from oldest to today"><path stroke="currentColor" opacity=".13" d="M0 8H289 M0 32H289 M0 56H289"/>
        ${points.map((p,i)=>p?`${points[i-1]?`<line x1="${points[i-1][0]}" y1="${points[i-1][1]}" x2="${p[0]}" y2="${p[1]}" stroke="var(--accent)" stroke-width="2"/>`:''}<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--accent)"><title>${shift(i-13)} · ${data[i][k]}</title></circle>`:'').join('')}</svg>`
    }).join('')+'<small>'+shift(-13)+' → Today</small>'
  }
  controls(root,(k,v)=>{d[k]=+v;save();root.querySelector('[data-scale="'+k+'"]').innerHTML=scale(k);trend()})
  trend()
}
export function breathing(root){
  const d=logDay()
  root.innerHTML=`<h3>Take a minute</h3>
    <select aria-label="Breathing mode"><option value="box">4–4–4–4 · Box breathing</option><option value="night">4–7–8 · Wind-down</option></select>
    <div class="orbSpace"><div class="orb"></div><b>Ready</b></div><output>60 seconds</output>
    ${check('cues','Phase sounds',d.cues)+btn('start','Begin',true)}`
  const $=k=>root.querySelector(k),mode=$('select'),orb=$('.orb'),label=$('.orbSpace b'),out=$('output'),button=$('button')
  mode.value=d.mode||'box'
  mode.onchange=()=>{d.mode=mode.value;save()}
  let frame,started,last
  function stop(done=false){
    clearTimeout(frame);frame=null;mode.disabled=false
    button.textContent='Begin';orb.style.transform='';label.textContent=done?'Complete':'Ready'
    if(done){d.sessions=(d.sessions||0)+1;save()}
    out.textContent=done?'60 seconds · '+d.sessions+' today':'60 seconds'
  }
  function tick(){
    const elapsed=(performance.now()-started)/1000
    if(elapsed>=60)return stop(true)
    const times=mode.value==='box'?[4,4,4,4]:[4,7,8],period=times.reduce((a,b)=>a+b)
    let t=elapsed%period,i=0
    while(t>=times[i])t-=times[i++]
    if(last!==i&&d.cues)sound('pick',i===0 ? .88 : .55)
    last=i
    const k=i===0?t/times[i]:i===1?1:i===2?1-t/times[i]:0
    orb.style.transform=''
    label.textContent=['Inhale','Hold','Exhale','Hold'][i]+' · '+Math.ceil(times[i]-t)
    out.textContent='Cycle '+(1+Math.floor(elapsed/period))+' · '+Math.ceil(60-elapsed)+'s left'
    frame=setTimeout(tick,200)
  }
  controls(root,()=>{
    if(frame)return stop()
    mode.disabled=true;button.textContent='Stop';started=performance.now();last=-1;tick()
  })
  return ()=>clearTimeout(frame)
}
