import {wordle} from '../games/wordle.js'
import {blackjack} from '../games/blackjack.js'
import {sprint} from '../games/tetris.js'
import {db,prefs,stats} from '../store.js'
import {main,$,actions,ico,go} from '../ui.js'
import {mute,sound} from '../audio.js'
import {words} from '../games/words.js'
import {pool} from '../games/pool.js'
import {grill} from '../games/grill.js'
import {packs} from '../games/packs.js'
import {pairs} from '../games/pairs.js'
const games=[
  ['Word Trails','Swipe to solve the crossword',words,'words'],
  ['8-Ball','Practice, AI or pass & play',pool,'pool'],
  ['Rush Hour Grill','Beat the dinner rush',grill,'grill'],
  ['Pack Studio','Rip foil and build a vault',packs,'packs'],
  ['Pairs','Race the clock from memory',pairs,'pairs'],
  ['Five Letters','Daily & endless words',wordle,'five'],
  ['Blackjack','Six decks · 3:2',blackjack,'blackjack'],
  ['Stack Sprint','40 lines or endless',sprint,'stack']
]
export function tiles(n=8){
  return `<div class="grid">${games.slice(0,n).map(([title,subtitle,,id],i)=>{
    const s=stats(id)
    return `<button class="game" data-action="game|${i}"><span class="arcGlyph" style="--h:${[228,164,15,270,328,197,146,253][i]}">${['Aa','⑧','♨','✧','◈','A–Z','A♠','▟'][i]}</span><b>${title}</b><small>${subtitle}</small>
    ${n===8?`<small>${s.wins} wins · Best ${s.best} · Streak ${s.streak}</small>`:''}</button>`
  }).join('')}</div>`
}
actions.game=(_,i)=>go(3,i)
actions.mute=btn=>{mute(!prefs.muted);btn.textContent=prefs.muted?'Unmute':'Mute';sound('pick')}
export function arcade(game){
  const wallet=`<div class="row"><span class="pill">◈ <span data-coins>${db.coins}</span></span><button class="soft" data-action="mute">${prefs.muted?'Unmute':'Mute'}</button></div>`
  if(game===undefined){
    main.innerHTML=`<div class="top between"><h1>Arcade</h1>${wallet}</div>${tiles()}`
    return
  }
  const setup=game==='sources',[name,,run,id]=games[setup?3:+game],s=stats(id)
  main.innerHTML=`<div class="screen"><div class="top between"><div class="row"><button class="circle" aria-label="Exit game" data-action="route|3">${ico('close')}</button><h2>${name}</h2></div>${wallet}</div><div id="play"></div><p class="pad muted" id="gameStats"></p></div>`
  const update=()=>$('#gameStats').textContent=`${s.plays} played · ${s.wins} wins · Best ${s.best} · Best streak ${s.longest} · Combo ×${s.combo}`
  update()
  const stop=run($('#play'),setup)
  const timer=setInterval(update,1000)
  return ()=>{clearInterval(timer);stop?.()}
}
