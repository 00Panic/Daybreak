import {db,prefs,prefer,today} from '../store.js'
import {esc,ico} from '../ui.js'
import {movieLists,movies,moviePick,pinMovie,tmdbKey} from '../api/movies.js'
export function when(time,onlyDate=false){
 if(!time)return 'Date pending'
 const d=new Date(onlyDate?time+'T12:00':time)
 if(!Number.isFinite(+d))return 'Date pending'
 const left=onlyDate?(Date.parse(time)-Date.parse(today())):d-Date.now()
 const label=d.toLocaleDateString(undefined,{month:'short',day:'numeric',...(onlyDate?{}:{weekday:'short',hour:'numeric',minute:'2-digit'})})
 return label+(left<0?'':left===0?' · Today':' · in '+(left>=86400000?Math.floor(left/86400000)+'d':left>3600000?Math.floor(left/3600000)+'h':Math.ceil(left/60000)+'m'))
}
export function cover(url){
 return url?`<img src="${esc(url)}" loading="lazy" referrerpolicy="no-referrer" alt="" onerror="this.hidden=true">`:ico('play')
}
const prompt=msg=>`<small>${esc(msg)}</small><button class="soft" data-action="settings">Movie settings</button>`
function show(x,compact=false){
 const pinned=db.watchlist.some(m=>m.id===x.id)
 return `<div class="filmItem">${cover(x.poster)}<div><b>${esc(x.title)}</b><small>${when(x.release,true)} · TMDB ${x.rating||'—'}</small><p>${esc(x.summary)}</p>
 <button data-pin="${x.id}" aria-pressed="${pinned}">${pinned?'✓ Watchlist':'+ Watchlist'}</button>${compact?'<button data-next>Reroll</button>':''}</div></div>`
}
export async function movieCard(root,next=false){
 root.innerHTML='<small>Finding today’s pick…</small>'
 try{
  const x=await moviePick(next)
  root.innerHTML=show(x,true)
  root.querySelector('[data-pin]').onclick=()=>{pinMovie(x);movieCard(root)}
  root.querySelector('[data-next]').onclick=()=>movieCard(root,true)
 }catch(e){root.innerHTML=prompt(e.message)+(tmdbKey()?'<button data-retry>Retry</button>':'');root.querySelector('[data-retry]')?.addEventListener('click',()=>movieCard(root,next))}
}
export function movieShelf(root){
 let page=1,seq=0
 async function draw(){
  const version=++seq,k=prefs.movieFilter
  root.innerHTML=`<div class="chips">${Object.entries(movieLists).map(([id,v])=>`<button data-film="${id}" class="${k===id?'active':''}">${v}</button>`).join('')}</div><div class="films">Loading…</div>`
  const box=root.lastElementChild
  try{
   const rows=await movies(k,page)
   if(seq!==version)return
   box.innerHTML=rows.map(x=>show(x)).join('')||'<small>No movies here yet.</small>'
   if(k!=='watchlist')box.insertAdjacentHTML('beforeend',`<div class="between"><button data-page="-1" ${page===1?'disabled':''}>Previous</button>Page ${page}<button data-page="1" ${rows.length?'':'disabled'}>Next</button></div>`)
   box.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{pinMovie(rows.find(x=>x.id===+b.dataset.pin));draw()})
  }catch(e){box.innerHTML=prompt(e.message)}
 }
 root.onclick=e=>{
  const {film,page:step}=e.target.dataset
  if(film){prefer('movieFilter',film);page=1;draw()}
  if(step){page+=+step;draw();root.scrollIntoView({block:'start'})}
 }
 draw()
}
