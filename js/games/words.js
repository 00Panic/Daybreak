import {dictionary,generate} from './crossword.js'
import {db,save,finish,earn} from '../store.js'
import {$,toast,pop,shuffle,burst} from '../ui.js'
import {sound} from '../audio.js'
let dataset
const scenes=['Alpine light','Blue hour','Wild coast','Sunset pass']
export function words(root){
  let active=true
  root.innerHTML='<div class="panel">Making your crossword…</div>'
  async function open(){
    try{
      if(!dataset){
        const res=await fetch(new URL('../../assets/data/english.txt',import.meta.url))
        if(!res.ok)throw Error('Dictionary · HTTP '+res.status)
        dataset=dictionary(await res.text())
      }
      if(active)board()
    }catch(e){root.innerHTML='<button class="soft">Retry crossword</button>';root.firstChild.onclick=open;toast(e.message)}
  }
  const fresh=(level=1,theme=0)=>({level,theme,seed:Math.floor(Math.random()*4294967296),found:[],bonus:[],hints:[],combo:0,peak:0})
  function board(){
    const p=db.trail??=fresh(),{level,theme}=p
    save()
    const {base,all,entries,grid,width,height,x0,y0}=generate(dataset,level,p.seed)
    const unlocked=Math.min(4,1+Math.floor((level-1)/3))
    root.innerHTML=`<div class="board puzzle" style="--bg:linear-gradient(145deg,${['#145068,#5e8caf','#492c85,#214477','#00505f,#00a597','#934885,#f19364'][theme]})">
      <div class="between"><button class="soft" id="theme">${scenes[theme]} ▾</button><b class="light">Level ${level}</b><button class="soft" id="skip">Skip</button></div>
      <div class="between light"><b id="progress"></b><button id="jar"></button></div>
      <div class="crossword" style="grid-template-columns:repeat(${width},min(8vw,calc(31dvh / ${height}),35px))"></div>
      <div class="guess" role="status"></div><div class="wheel"></div>
      <div class="actions"><button id="shuffle" class="soft">Shuffle</button><button id="check" class="soft">Check</button><button id="hint" class="soft">Hint · 5</button></div>
      <small class="light">Drag through letters, or tap letters and Check.</small></div>`
    const wheel=$('.wheel'),guess=$('.guess'),cells=$('.crossword')
    let path=[],letters=shuffle(base),down=null,drag=false,shown,positions
    const message=text=>{
      guess.textContent=text
      guess.animate([{transform:'scale(1.15)'},{transform:'none'}],{duration:220})
    }
    function refresh(){
      shown=new Set([...p.hints,...entries.filter(e=>p.found.includes(e.word)).flatMap(e=>e.keys)])
      cells.innerHTML=[...grid.values()].map(c=>`<div class="${shown.has(c.key)?'found':'blank'}" style="grid-area:${c.y-y0+1}/${c.x-x0+1}">${shown.has(c.key)?c.letter:''}</div>`).join('')
      $('#progress').textContent=p.found.length+' / '+entries.length+' words'
      $('#jar').textContent='Bonus jar · '+p.bonus.length
      save()
    }
    function draw(pointer){
      const line=path.map(i=>positions[i])
      if(pointer&&path.length)line.push(pointer)
      $('polyline',wheel).setAttribute('points',line.join(' '))
      wheel.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('picked',path.includes(i)))
      guess.textContent=path.map(i=>letters[i]).join('')||'· · ·'
    }
    function solve(word){
      p.found.push(word);p.combo++;p.peak=Math.max(p.peak,p.combo)
      message(word+'  ×'+p.combo);sound('coin',1+.05*p.combo);refresh()
      if(p.found.length===entries.length){
        const reward=level+10+p.peak
        finish('words',true,level,p.peak,reward)
        db.trail=fresh(level+1,(level%3===0&&unlocked<4)?unlocked:theme);save()
        root.innerHTML=`<div class="board puzzle" style="--bg:linear-gradient(145deg,${['#145068,#5e8caf','#492c85,#214477','#00505f,#00a597','#934885,#f19364'][theme]})">
          <h2>Level ${level} clear</h2><b>+${reward} coins · Best combo ×${p.peak}</b><p>${p.found.join(' · ')}</p>
          <p>${db.trail.theme!==theme?'Unlocked '+scenes[db.trail.theme]:''}</p><button class="primary">Next level</button></div>`
        sound('win');burst(root.firstChild);$('button',root).onclick=board
      }
    }
    function submit(){
      const word=path.map(i=>letters[i]).join('')
      path=[];down=null;draw()
      if(!word)return
      if(p.bonus.includes(word)||p.found.includes(word))return message('Already found')
      if(entries.some(e=>e.word===word))return solve(word)
      if(all.has(word)){
        p.bonus.push(word);earn(2);sound('coin');message(word+' +2');refresh()
      }else{p.combo=0;save();message('Try again');sound('fail')}
    }
    function add(i){
      if(i===undefined)return
      if(i===path.at(-2))path.pop()
      else if(!path.includes(i)){path.push(i);sound('pick',1+.1*path.length)}
      else return
      draw()
    }
    function spin(){
      positions=letters.map((_,i)=>{
        const a=i*2*Math.PI/letters.length
        return [104+75*Math.sin(a),104-75*Math.cos(a)]
      })
      wheel.innerHTML=`<svg viewBox="0 0 208 208" width="100%" height="100%"><polyline fill="none" stroke="#51abff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`+
        positions.map(([x,y],i)=>`<button style="left:${x}px;top:${y}px">${letters[i]}</button>`).join('')
      wheel.querySelectorAll('button').forEach((b,i)=>b.onclick=e=>{if(!e.detail)add(i)})
      path=[];draw()
    }
    function move(e){
      const rect=wheel.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
      const i=positions.findIndex(([a,b])=>Math.hypot(a-x,b-y)<23)
      if(i>=0)add(i)
      draw([x,y])
    }
    wheel.onpointerdown=e=>{
      if(!e.isPrimary)return
      wheel.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY];drag=false;move(e)
    }
    wheel.onpointermove=e=>{
      if(!down||!e.isPrimary)return
      if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>15)drag=true
      move(e)
    }
    wheel.onpointerup=e=>{if(!down||!e.isPrimary)return;down=null;if(drag)submit();else draw()}
    wheel.onpointercancel=()=>{down=null;path=[];draw()}
    $('#check').onclick=submit
    $('#shuffle').onclick=()=>{letters=shuffle(letters);spin();sound('flip')}
    $('#jar').onclick=()=>pop('Bonus jar',p.bonus.join(' · ')||'Earn 2 coins per extra dictionary word of at least three letters.')
    $('#hint').onclick=()=>{
      const left=shuffle([...grid.keys()].filter(k=>!shown.has(k)))
      if(!left.length){
        const answer=entries.find(e=>!p.found.includes(e.word))
        if(answer)solve(answer.word)
        return
      }
      if(!earn(-5))return toast('Need 5 coins')
      p.hints.push(left[0]);p.combo=0;refresh();sound('pick')
      for(const e of entries)if(!p.found.includes(e.word)&&e.keys.every(k=>shown.has(k)))solve(e.word)
    }
    $('#skip').onclick=()=>{
      if(!confirm('Give up this board and reset your streak?'))return
      finish('words',false,0,p.peak,0);db.trail=fresh(level,theme);board()
    }
    $('#theme').onclick=()=>{
      pop('Landscapes',scenes.map((s,i)=>`<button class="soft" data-scene="${i}" ${i>=unlocked?'disabled':''}>${s} · Level ${i*3+1}</button>`).join(' '))
      document.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>{p.theme=+b.dataset.scene;$('#modal').close();board()})
    }
    refresh();spin()
  }
  open()
  return ()=>{active=false}
}
