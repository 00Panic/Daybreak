import {catalog,importFile,openGame,editGame,usedBytes,formatBytes,formats,reason} from '../games/retro-vault.js'
import {wordle} from '../games/wordle.js'
import {blackjack} from '../games/blackjack.js'
import {sprint} from '../games/tetris.js'
import {db,prefs,stats,save} from '../store.js'
import {main,$,actions,ico,go,esc} from '../ui.js'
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

// Small original geometric marks, sized in tile units. All artwork is inline.
const path=(d,fill='none',stroke='currentColor',w=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const letter=(x,y,t,size=15,c='#151935')=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-family="DM,system-ui" font-weight="bold" fill="${c}">${t}</text>`
const star=path('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z','var(--star,none)')
const chipIcons={
 All:path('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'),
 Retro:path('M4 5h16v15H4zM4 9h16M8 15h4M10 13v4M16 14h.1M18 16h.1'),
 Card:path('M7 3h12v16H7zM4 7v15h11M13 8l2 3-2 3-2-3z'),
 Board:path('M4 4h16v16H4zM8 8h.1M12 12h.1M16 16h.1'),
 Sports:path('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3v18M6 6q6 6 0 12M18 6q-6 6 0 12'),
 Word:path('M3 19 9 5l6 14M5 15h8M15 8h6M18 8v11'),Favorites:star
}
const svg=(shape,size=24)=>`<svg aria-hidden="true" viewBox="0 0 ${size} ${size}">${shape}</svg>`
const turn=(degrees,s)=>`<g transform="rotate(${degrees} 50 50)">${s}</g>`
const block=(x,y,c,t='')=>rect(x,y+3,21,21,5,'#10162f70')+rect(x,y,21,21,5,c)+letter(x+10,y+16,t)
const marks={
 pool:turn(-19,path('M5 68L98 4','#fff','#f8c586',7)+path('M7 67L96 5','none','white',2)+dot(54,52,33,'#090f1d')+dot(54,48,30,'#1e293e')+dot(51,45,19,'#fff')+letter(51,55,'8',31)+path('M30 35q4-9 17-12','none','#63708b',3)+dot(86,69,12,'#d3eafe')+dot(84,66,10,'white')),
 blackjack:turn(-18,rect(20,15,45,64,6,'#ff6475')+letter(30,34,'A',17,'white'))+turn(13,rect(39,11,46,66,6,'#dee5fc')+rect(39,10,46,64,6,'white')+letter(48,28,'A',16)+path('M62 27C58 33 40 43 50 51Q55 55 61 48L58 58H67L63 48Q69 55 75 50C82 42 69 35 62 27Z','#172343','none')),
 five:turn(-10,['G','U','E','S','S'].map((c,i)=>block(14+i%3*24,23+Math.floor(i/3)*24,['#c0ff79','#ffe691','#fff','#fff','#c0ff79'][i],c)).join('')+block(62,47,'#ffffff60')),
 stack:turn(9,[[18,51],[41,51],[64,51],[41,28],[18,28],[64,28],[64,5]].map(([x,y],i)=>block(x,y,i<4?'#ffdb5d':i===4?'#84e7ff':'#fd81bf')+path(`M${x+4} ${y+9}v-5h11`,'none','#ffffffa0',2)).join('')),
 words:turn(8,path('M23 55L52 19L77 56L48 73','none','#afffff',7)+[[23,55,'W'],[52,19,'O'],[77,56,'R'],[48,73,'D']].map(([x,y,t],i)=>dot(x,y,14,i===3?'#ceff81':'#fff')+letter(x,y+6,t,17)).join('')),
 packs:turn(13,rect(25,7,52,75,5,'#ffd36a')+rect(28,15,46,59,4,'#8038e5')+path('M25 10H77M25 79H77','none','#fff5a9',4)+path('M51 21Q55 39 69 43Q55 48 51 66Q48 49 32 43Q48 39 51 21Z','#ffe275','#fffab9')+dot(34,24,3,'white')+dot(66,65,3,'white')),
 grill:turn(-9,rect(16,57,70,17,9,'#ffbe51')+rect(15,47,72,14,7,'#542333')+path('M19 45L37 44L57 54 78 44','none','#ffe783',7)+rect(14,36,74,9,5,'#a8ec55')+path('M18 34C18 0 83 0 83 34Z','#ffc154','none')+path('M34 24l3-2m12-4h4m11 3 3 2','none','#fff5d8',3)),
 pairs:turn(-17,rect(16,14,46,61,9,'#ffd564')+dot(39,44,12,'white'))+turn(15,rect(38,13,46,61,9,'#fff')+path('M61 32C50 20 35 39 61 55C87 39 72 20 61 32Z','#f63277','none')),
 retro:turn(-10,rect(17,11,66,69,6,'#e7ecff')+rect(22,11,8,69,1,'#b2bada')+rect(35,16,42,36,4,'#313157')+path('M43 32H55M49 26V38','none','#fff',4)+dot(64,38,3,'#bdff7f')+dot(71,32,3,'#ff7598')+path('M42 60h23m-23 6h23','none','#8a96b9',3))
}
const signs={
 pool:['8-Ball Pool','Sports','VS','#0dae9b','#024555','billiards'],
 blackjack:['Blackjack','Card','COIN','#f96862','#861444','casino'],
 words:['Word Swipe','Word','PLAY','#25afe4','#2443b7','crossword trails'],
 five:['Five Letters','Word','DAILY','#7dbe29','#1b615f','wordle'],
 packs:['Pack Opener','Card','COIN','#bd61ff','#5914b1','studio vault cards'],
 stack:['Stack Sprint','Board','40L','#6c77ff','#242569','tetris blocks'],
 grill:['Rush Hour Grill','Board','TIME','#ff9630','#c33c13','cooking'],
 pairs:['Pairs','Board','TIME','#fa5c9e','#972568','memory'],
 retro:['Retro','Retro','ROM','#7768f9','#352177','']
}
const builtIns=['pool','blackjack','words','stack','packs','five','grill','pairs'].map(id=>{
  const [title,category,badge,from,to,tags]=signs[id]
  return {id,title,category,badge,from,to,tags,index:games.findIndex(g=>g[3]===id)}
})
const sorts=['Recent','A–Z','Most Played']
const categories=Object.keys(chipIcons)
if(!prefs.arcade||typeof prefs.arcade!=='object'||Array.isArray(prefs.arcade))prefs.arcade={}
const meta=prefs.arcade
if(!Array.isArray(meta.favorites))meta.favorites=[]
if(!Array.isArray(meta.recentlyPlayed))meta.recentlyPlayed=[]
if(!meta.launches||typeof meta.launches!=='object')meta.launches={}
if(!categories.includes(meta.category))meta.category='All'
if(!sorts.includes(meta.sort))meta.sort='Recent'
const favorite=id=>meta.favorites.includes(id)
function setFavorite(id,yes){
  meta.favorites=meta.favorites.filter(k=>k!==id)
  if(yes)meta.favorites.unshift(id)
  save()
}
function forget(id){
  meta.recentlyPlayed=meta.recentlyPlayed.filter(k=>k!==id)
  delete meta.launches[id];setFavorite(id,false)
}
function played(id){
  meta.recentlyPlayed=[id,...meta.recentlyPlayed.filter(k=>k!==id)].slice(0,150)
  meta.launches[id]=(meta.launches[id]??db.stats[id]?.plays??0)+1
  save()
}
function plays(id){return Math.max(meta.launches[id]||0,db.stats[id]?.plays||0)}
function recent(id){const i=meta.recentlyPlayed.indexOf(id);return i<0?0:151-i}
function tile(item){
  const {id,title,system,coverURL,from,to,badge}=item
  const label=esc(title),starred=favorite(id)
  return `<article class="ah-tile" style="--start:${from};--end:${to}" data-id="${id}">
    <button class="ah-play" aria-label="Play ${label}" title="${label} · ${plays(id)} plays">
      <span class="ah-pattern"></span>
      <span class="ah-art">${svg(marks[system?'retro':id],100)}</span>
      ${coverURL?`<img src="${coverURL}" alt="" loading="lazy">`:''}
      <span class="ah-badge">${esc(system||badge)}</span><strong>${label}</strong>
    </button>
    <button class="ah-star" aria-pressed="${starred}" aria-label="Favorite ${label}">${svg(star)}</button>
    ${system?`<button class="ah-edit" aria-label="Edit ${label}">•••</button>`:''}
  </article>`
}
export function tiles(n=8){return builtIns.slice(0,n).map(tile).join('')}
function hub(){
  const shell=document.createElement('section')
  shell.className='ah'
  shell.innerHTML=`<div class="ah-head"><h1>Arcade</h1><div class="ah-bank">◈ <span data-coins>${db.coins}</span></div>
    <label class="ah-sort">${ico('sort')}<b></b><select aria-label="Sort games">${sorts.map(name=>`<option>${name}</option>`).join('')}</select></label>
    <button class="ah-find" aria-label="Search games" aria-expanded="false">${ico('search')}</button>
  </div>
  <input type="search" hidden placeholder="Search games or consoles" aria-label="Search games or consoles" autocapitalize="off">
  <div class="ah-cats">${categories.map(k=>`<button data-cat="${k}">${svg(chipIcons[k])}${k}</button>`).join('')}</div>
  <button class="ah-import"><span>${svg(marks.retro,100)}</span><div><b>Import NES / Retro ROM</b><small>From Files · No ROMs or BIOS included</small></div>${ico('plus')}</button>
  <input type="file" accept="${formats}" multiple hidden aria-label="Choose ROM files">
  <div class="ah-meta"><b>Retro Vault</b><span>Checking storage…</span></div>
  <div class="ah-info" role="status"></div>
  <div class="ah-grid"></div>
  <p class="ah-tip" hidden>Tap ••• to rename, add a cover or delete. Genesis uses .bin, .md or .gen. FDS requires your own disksys.rom.</p>`
  main.replaceChildren(shell)
  document.body.classList.add('arcade-hub')
  const dock=document.getElementById('focusDock')
  if(dock)document.querySelector('header .bar>.row')?.before(dock)
  const find=q=>shell.querySelector(q)
  const grid=find('.ah-grid'),info=find('.ah-info'),files=find('input[type=file]'),search=find('input[type=search]'),sort=find('select')
  let rows=[],urls=[],generation=0
  function release(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}
  const hooks={reload,played,setFavorite,favorite,forget}
  function paint(){
    const query=search.value.trim().toLowerCase()
    for(const b of shell.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',b.dataset.cat===meta.category)
    sort.value=meta.sort
    find('.ah-sort b').textContent=meta.sort
    const list=[...rows,...builtIns].filter(x=>
      (meta.category==='All'||meta.category===x.category||(meta.category==='Favorites'&&favorite(x.id)))&&
      [x.title,x.tags,x.system,x.category].join(' ').toLowerCase().includes(query))
    list.sort((a,b)=>meta.sort==='A–Z'?a.title.localeCompare(b.title):
      (meta.sort==='Most Played'?plays(b.id)-plays(a.id):0)||recent(b.id)-recent(a.id)||(b.lastPlayed||b.added||0)-(a.lastPlayed||a.added||0))
    grid.innerHTML=list.map(tile).join('')||`<p class="ah-empty">${query?'No matches. Try a different title.':meta.category==='Favorites'?'Tap a star to keep a game here.':'Import a game from Files to start your library.'}</p>`
    find('.ah-tip').hidden=meta.category!=='Retro'&&!rows.length
  }
  function revealChip(){
    const box=find('.ah-cats'),b=find('[aria-pressed=true]')
    if(b)box.scrollLeft=b.offsetLeft-box.clientWidth/2+b.offsetWidth/2
  }
  async function reload(){
    const n=++generation
    try{
      const data=await catalog()
      if(n!==generation)return
      release()
      rows=data.map(x=>{
        const coverURL=x.cover?URL.createObjectURL(x.cover):''
        if(coverURL)urls.push(coverURL)
        return {...x,category:'Retro',coverURL,from:signs.retro[3],to:signs.retro[4],tags:x.core}
      })
      paint()
      const size=await usedBytes(data)
      if(n===generation)find('.ah-meta span').textContent=data.length+' game'+(data.length===1?'':'s')+' · '+formatBytes(size)+' on device'
    }catch(e){find('.ah-meta span').textContent='Storage unavailable';info.textContent=reason(e)}
  }
  find('.ah-import').onclick=()=>files.click()
  files.onchange=async()=>{
    const picked=[...files.files]
    files.value=''
    if(!picked.length)return
    const errors=[]
    find('.ah-import').disabled=true
    for(const [i,file] of picked.entries()){
      info.textContent=`Importing ${i+1} / ${picked.length}…`
      try{await importFile(file)}catch(e){errors.push(file.name+' · '+reason(e))}
    }
    find('.ah-import').disabled=false
    info.textContent=errors.join(' · ')
    if(errors.length!==picked.length){
      if(!['All','Retro'].includes(meta.category))meta.category='Retro'
      search.value='';save()
      await reload();revealChip()
    }
  }
  grid.onclick=e=>{
    const target=e.target.closest('button')
    if(!target)return
    const id=target.closest('article').dataset.id
    const current=[...rows,...builtIns].find(x=>x.id===id)
    if(!current)return
    if(target.classList.contains('ah-star')){
      setFavorite(id,!favorite(id));paint();return
    }
    if(target.classList.contains('ah-edit'))return editGame(current,hooks)
    if(current.system)openGame(current,hooks).catch(e=>info.textContent=reason(e))
    else go(3,current.index)
  }
  find('.ah-cats').onclick=e=>{
    const k=e.target.closest('[data-cat]')?.dataset.cat
    if(k){meta.category=k;save();paint();revealChip()}
  }
  find('.ah-find').onclick=e=>{
    search.hidden=!search.hidden
    e.currentTarget.setAttribute('aria-expanded',!search.hidden)
    if(!search.hidden)search.focus();else{search.value='';paint()}
  }
  search.oninput=paint
  sort.onchange=()=>{meta.sort=sort.value;save();paint()}
  paint();revealChip();reload()
  return ()=>{
    generation++;release()
    if(dock)document.body.append(dock)
    document.body.classList.remove('arcade-hub')
  }
}
actions.game=(_,i)=>go(3,i)
actions.mute=btn=>{mute(!prefs.muted);btn.textContent=prefs.muted?'Unmute':'Mute';sound('pick')}
export function arcade(game){
  const wallet=`<div class="row"><span class="pill">◈ <span data-coins>${db.coins}</span></span><button class="soft" data-action="mute">${prefs.muted?'Unmute':'Mute'}</button></div>`
  if(game===undefined)return hub()
  const setup=game==='sources',[name,,run,id]=games[setup?3:+game],s=stats(id)
  if(!setup)played(id)
  main.innerHTML=`<div class="screen"><div class="top between"><div class="row"><button class="circle" aria-label="Exit game" data-action="route|3">${ico('close')}</button><h2>${name}</h2></div>${wallet}</div><div id="play"></div><p class="pad muted" id="gameStats"></p></div>`
  const update=()=>$('#gameStats').textContent=`${s.plays} played · ${s.wins} wins · Best ${s.best} · Best streak ${s.longest} · Combo ×${s.combo}`
  update()
  const stop=run($('#play'),setup)
  const timer=setInterval(update,1000)
  return ()=>{clearInterval(timer);stop?.()}
}
