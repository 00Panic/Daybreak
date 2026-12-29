import {stats,earn,finish,db} from '../store.js'
import {shuffle,$,toast,burst} from '../ui.js'
import {sound} from '../audio.js'
const food=['🍞','🥩','🥬','🍅','🧀','🥒','🥓','🧅']
export function grill(root){
  let timer
  function menu(){
    const level=stats('grill').wins+1
    root.innerHTML=`<div class="board diner stack"><h2>Shift ${level}</h2>
    <p>Fire the grill, then tap the ingredients in ticket order. Add meat while the grill is green. Serve before the customer leaves.</p>
    <b>Three missed orders end your shift.</b>
    <button class="primary" id="start">Open for service</button>
    <button class="soft" id="upgrade" ${db.grillMax>=4?'disabled':''}>${db.grillMax>=4?'Grill maxed':'Wider cooking window · 25 coins'}</button></div>`
    $('#start').onclick=()=>shift(level)
    $('#upgrade').onclick=()=>{
      if(!earn(-25))return toast('Need 25 coins')
      db.grillMax=(db.grillMax||0)+1;earn(0);sound('coin');menu()
    }
  }
  function shift(level){
    let serve=0,lives=3,combo=0,peak=0,score=0,ticket,plate,started,heat=0
    const goal=Math.min(10,3+level),duration=Math.max(6300,14000-level*620)
    root.innerHTML=`<div class="board diner"><div class="between"><b id="goal"></b><b id="lives"></b></div>
    <div class="order"></div><progress max="1" value="1"></progress>
    <div class="plate"></div><button class="soft" id="grill">Fire grill</button>
    <div class="tiles">${food.map(f=>`<button>${f}</button>`).join('')}</div>
    <div class="actions"><button class="soft" id="undo">Undo</button><button class="primary" id="serve">Serve</button></div>
    <p class="pad score"></p></div>`
    const grill=$('#grill'),note=$('.score'),plateEl=$('.plate')
    function order(){
      plate=[];started=Date.now();heat=0
      ticket=['🍞','🥩',...shuffle(food.slice(2)).slice(0,Math.min(4,1+Math.floor((level+serve)/3))),'🍞']
      $('.order').textContent=ticket.join('')
      $('#goal').textContent=serve+' / '+goal+' · '+score+' pts'
      $('#lives').textContent='♥ '.repeat(lives)
      plateEl.textContent='🍽️'
      grill.textContent='Fire grill';grill.classList.remove('ready')
    }
    function resolve(win){
      if(win){
        serve++;combo++;peak=Math.max(peak,combo)
        const tips=100*combo+Math.max(0,Math.floor((duration-Date.now()+started)/100))
        score+=tips;burst($('.order'),12);sound('coin')
        note.textContent='Perfect ×'+combo+' · +'+tips
      }else{
        lives--;combo=0;sound('fail');note.textContent='Order missed!'
      }
      if(lives&&serve<goal)return order()
      clearInterval(timer)
      const reward=lives?10+peak+level:0
      finish('grill',!!lives,score,peak,reward);sound(lives?'win':'fail')
      root.innerHTML=`<div class="board diner stack"><h2>${lives?'Shift complete':'Kitchen closed'}</h2><b>${score} pts · +${reward} coins · Best combo ×${peak}</b><button class="soft">${lives?'Next shift':'Try again'}</button></div>`
      $('button',root).onclick=menu
    }
    function tick(){
      const now=Date.now(),remaining=1-(now-started)/duration
      if(remaining<=0)return resolve(false)
      $('progress',root).value=remaining
      if(heat&&now-heat>4200+(db.grillMax||0)*650){
        heat=0;grill.textContent='Burnt! Fire again';grill.classList.remove('ready');sound('fail')
      }else if(heat&&now-heat>=1450&&!grill.classList.contains('ready')){
        grill.classList.add('ready');grill.textContent='Ready · Add 🥩';sound('pick')
      }
    }
    grill.onclick=()=>{if(!heat){heat=Date.now();grill.textContent='Cooking…';sound('rip')}}
    for(const b of root.querySelectorAll('.tiles button'))b.onclick=()=>{
      if(plate.length>=ticket.length)return
      if(b.textContent==='🥩'){
        if(!grill.classList.contains('ready'))return toast('Wait for a green grill')
        grill.classList.remove('ready');grill.textContent='Fire grill';heat=0
      }
      plate.push(b.textContent);plateEl.textContent=plate.join('');sound('pick',.75+plate.length/10)
    }
    $('#undo').onclick=()=>{plate.pop();plateEl.textContent=plate.join('')||'🍽️';sound('tap')}
    $('#serve').onclick=()=>resolve(plate.join('')===ticket.join('')&&Date.now()-started<duration)
    order();timer=setInterval(tick,90)
  }
  menu()
  return ()=>clearInterval(timer)
}
