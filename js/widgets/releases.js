import {db,life,prefs,today,prefer,save} from '../store.js'
import {esc,go} from '../ui.js'
import {api,shelfKey} from '../api/sources/index.js'
import {days,schedule,nextEpisodes} from '../api/anime-schedule.js'
import {when,cover,movieShelf} from './movies.js'
const books=()=>Object.values(db.library).filter(x=>x.bookmarked)
export const episode=p=>p.air*1000>Date.now()?'Ep '+p.episode+' · '+when(p.air*1000):p.time||'Broadcast pending'
export function radar(){
 return [
 ...books().filter(b=>b.nextLabel).map(b=>({title:b.title,label:b.nextLabel,tab:'Manga'})),
 ...life.pins.map(p=>({title:p.title,label:episode(p),tab:'Anime',date:p.air*1000})),
 ...db.watchlist.filter(m=>m.release>=today()).map(m=>({title:m.title,label:when(m.release,true),tab:'Movies',date:Date.parse(m.release+'T12:00')}))
 ].sort((a,b)=>(a.date||Infinity)-(b.date||Infinity))
}
let active
export function refreshBooks(force=false){
 if(active)return active
 active=(async()=>{
 for(const b of books()){
  if(!force&&Date.now()-b.checkedAt<3600000)continue
  try{
   const chapters=await api(b.source).getChapters(b.id,AbortSignal.timeout(15000))
   const start=chapters.findIndex(c=>c.releases.some(x=>x.id===b.lastChapter))
   const next=chapters.find((c,i)=>i>=start&&!c.releases.some(x=>b.read?.includes(x.id)))
   b.nextLabel=next?'Ch. '+next.chapter+' · '+(next.publishedAt?.slice(0,10)||'Unread'):''
   b.checkedAt=Date.now();save()
  }catch{}
  if(books().length>1)await new Promise(r=>setTimeout(r,800))
 }
 })().finally(()=>active=null)
 return active
}
export function jump(book){
 prefs.openBook=shelfKey(book);prefs.source=!navigator.onLine&&book.downloads?.length?'offline':book.source;save();go(4)
}
export function releases(root,start){
 let version=0,currentTab=start||prefs.releaseTab||'Anime',update
 function render(){
  const n=++version
  root.innerHTML=`<div class="chips">${['Manga','Anime','Movies'].map(x=>`<button data-tab="${x}" class="${currentTab===x?'active':''}">${x}</button>`).join('')}</div><div class="releaseBody"></div>`
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{currentTab=prefer('releaseTab',b.dataset.tab);render()})
  const box=root.lastElementChild
  if(currentTab==='Movies')return movieShelf(box)
  if(currentTab==='Manga'){
   const draw=()=>{
    box.innerHTML='<button data-r>Check for updates</button>'+books().map((b,i)=>`<button class="bookLine" data-book="${i}">${esc(b.title)}<small>${esc(b.nextLabel||(b.checkedAt?'Caught up':'Open for chapters'))}</small></button>`).join('')
    if(!books().length)box.innerHTML='<button data-action="route|4">Bookmark a series in Reader</button>'
    box.querySelector('[data-r]')?.addEventListener('click',e=>{e.target.textContent='Checking…';refreshBooks(true).then(draw)})
    box.querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>jump(books()[+b.dataset.book]))
   };draw();refreshBooks().then(draw);return
  }
  const sel=prefs.animeDay,day=sel==='Today'?days[new Date().getDay()]:sel
  box.innerHTML=`<div class="chips">${['Watching','Today',...days,'Season'].map(x=>`<button data-day="${x}" class="${x===sel?'active':''}">${x}</button>`).join('')}</div><div class="shows"><div class="skeleton"></div></div>`
  const list=box.lastElementChild
  box.querySelectorAll('[data-day]').forEach(b=>{if(b.dataset.day===sel)b.parentNode.scrollLeft=b.offsetLeft-b.parentNode.firstChild.offsetLeft;b.onclick=()=>{prefer('animeDay',b.dataset.day);render()}})
  let rows=[]
  function show(data=rows){
   if(n!==version)return
   rows=data
   const all=[...life.pins,...rows.filter(x=>!life.pins.some(p=>p.id===x.id))]
   list.innerHTML=all.map((x,i)=>`<div>${cover(x.cover)}<span><b>${esc(x.title)}</b><small>${esc(episode(x))}</small></span><button data-i="${i}">${life.pins.includes(x)?'✓ Watching':'+ Pin'}</button></div>`).join('')||'<small>Pin shows on a schedule day to see them here.</small>'
   list.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
    const x=all[b.dataset.i]
    if(life.pins.includes(x))life.pins.splice(life.pins.indexOf(x),1);else life.pins.push(x)
    save();show();nextEpisodes().then(()=>show())
   })
  }
  if(day==='Watching')show()
  else schedule(day,false,show).then(show).catch(()=>{show();list.insertAdjacentHTML('beforeend','<button>Schedule unavailable · Retry</button>');list.lastChild.onclick=render})
  nextEpisodes().then(()=>{if(life.pins.length)show()})
  update=()=>show()
 }
 render()
 const clock=setInterval(()=>{if(!document.hidden&&currentTab==='Anime')update?.()},60000)
 return ()=>{clearInterval(clock);version++}
}
