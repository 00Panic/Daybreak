import {stats,finish} from '../store.js'
import {shuffle,$,burst} from '../ui.js'
import {sound} from '../audio.js'
const symbols=[...'🍇🪐⚡🎧🎲🪼💎🛼🍭🌵🥏🦋🐙🔥🥝🌙🍉🎸🍒🥑']
export function pairs(root){
  let timer,delay
  function round(level){
    const count=Math.min(12,6+2*Math.floor((level-1)/2)),target=Math.max(22,8*count-level*2)
    const deck=shuffle(symbols).slice(0,count)
    let first=null,locked=false,matched=0,combo=0,peak=0,score=0,seconds=target
    root.innerHTML=`<div class="board match"><div class="between"><b>Round ${level}</b><b id="time">${target}s</b><b id="points">0 pts</b></div>
      <div class="tiles">${shuffle([...deck,...deck]).map((s,i)=>`<button data-face="${s}" aria-label="Tile ${i+1}">✦</button>`).join('')}</div>
      <div class="score">Match ${count} pairs. The first flip starts the clock.</div></div>`
    function end(win){
      clearInterval(timer);clearTimeout(delay);timer=null
      const coins=win?count+peak:0
      const s=finish('pairs',win,score+(win?seconds*4:0),peak,coins)
      sound(win?'win':'fail')
      root.innerHTML=`<div class="board match stack"><h2>${win?'Board cleared':'Time’s up'}</h2>
        <p>${matched} pairs · ${score+(win?seconds*4:0)} pts · +${coins} coins</p><b>Best ${s.best} · Combo ×${peak}</b>
        <button class="soft">${win?'Next round':'Try again'}</button></div>`
      if(win)burst(root.firstChild)
      $('button',root).onclick=()=>round(win?level+1:level)
    }
    for(const tile of root.querySelectorAll('[data-face]'))tile.onclick=()=>{
      if(locked||tile===first||tile.disabled)return
      if(!timer){
        const deadline=Date.now()+seconds*1000
        timer=setInterval(()=>{
          seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
          $('#time').textContent=seconds+'s'
          if(!seconds)end(false)
        },200)
      }
      tile.textContent=tile.dataset.face;tile.classList.add('shown');sound('flip')
      if(!first){first=tile;return}
      if(first.dataset.face===tile.dataset.face){
        first.disabled=tile.disabled=true;first=null;matched++;combo++;peak=Math.max(combo,peak)
        score+=combo*50;$('#points').textContent=score+' pts'
        $('.score').textContent='Combo ×'+combo+' · '+matched+' / '+count
        sound('pick',1+combo/10);burst(tile,8)
        if(matched===count)end(true)
      }else{
        combo=0;locked=true
        $('.score').textContent='Try another pair'
        delay=setTimeout(()=>{
          for(const el of [tile,first]){el.classList.remove('shown');el.textContent='✦'}
          first=null;locked=false
        },620)
      }
    }
  }
  round(1+stats('pairs').wins)
  return ()=>{clearInterval(timer);clearTimeout(delay)}
}
