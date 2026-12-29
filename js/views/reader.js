import {award} from '../economy.js'
import {db,prefs,save,today,firstTip} from '../store.js'
import {$,main,ico,esc,actions,toast,current} from '../ui.js'
import {LANGUAGES} from '../config.js'
import {orders,READER_API,pImg} from '../api/mangadex.js'
import {source,sources,api,sourceCover,shelfKey,migrate,gaps} from '../api/sources/index.js'
import {wcSort} from '../api/sources/weebcentral.js'
import {storeChapter,readOffline,removeChapter,release} from '../api/sources/offline.js'
import {theme} from '../theme-engine.js'
const offline=()=>source()==='offline'
const wc=()=>source()==='weebcentral'
const matchesSource=s=>offline()?s.downloads?.length:s.source===source()
const rrShelf=db.library,readingMode=()=>prefs.mode,rrSave=save
const rrState={request:0,matches:[],chapters:[],query:'',sort:'Popular',view:'browse',tags:[],demographic:''}
let readerRequest=new AbortController(),debounce,session=0,start=null,dirty=0
const rrProblem=e=>e.message||'Check your proxy in Settings.'
const rrHistory=()=>Object.values(rrShelf).filter(x=>x.lastChapter&&matchesSource(x)&&(!offline()||x.downloads.some(c=>c.id===x.lastChapter))).sort((a,b)=>b.updated-a.updated)
const time=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')
function tick(stop=false){
  const now=performance.now()
  if(start!==null){
    const dt=now-start
    session+=dt;dirty+=dt
    const key=today()
    db.reading[key]=(db.reading[key]||0)+dt
    if(stop||dirty>=5000){save();dirty=0}
  }
  start=!stop&&rrBook?.loaded.has(rrBook.page)&&!document.hidden?now:null
  if($('#elapsed'))$('#elapsed').textContent=time(session)
  if($('#totals')&&!rrBook)$('#totals').innerHTML=totals()
}
const visibility=()=>tick(document.hidden)
const pause=()=>tick(true)
function totals(){
  return `<div class="timeRow"><span>Today <b>${time(db.reading[today()]||0)}</b></span>
    <span>All time <b>${time(Object.values(db.reading).reduce((a,b)=>a+b,0))}</b></span></div>`
}
export function reader(){
  migrate()
  if(!rrState.origin||rrState.origin!==source())resetSource(source())
  const r=rrState
  r.reverse=prefs.reverse;r.s=null;r.loading=false
  if(r.lang!==prefs.lang||r.proxy!==prefs.proxy){r.matches=[];r.lang=prefs.lang;r.proxy=prefs.proxy;r.total=null}
  rrRender()
  const opening=rrShelf[prefs.openBook]
  if(opening){delete prefs.openBook;save();rrDetails(opening,true)}
  else if(r.view!=='library'&&!r.matches.length)rrFetch()
  const clock=setInterval(()=>{if(rrBook)tick()},500)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',pause)
  window.addEventListener('pageshow',visibility)
  return ()=>{
    clearTimeout(debounce);clearInterval(clock);rrState.s=null;rrClose()
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('pagehide',pause)
    window.removeEventListener('pageshow',visibility)
  }
}
function resetSource(id,query=''){
  readerCancel();clearTimeout(debounce);prefs.source=id;save()
  Object.assign(rrState,{origin:id,s:null,view:'browse',query,sort:query&&wc()?'Best Match':prefs.readerSort[id]||(wc()?'Popularity':'Popular'),error:'',loading:false,total:null,hasMore:false,matches:[],tags:prefs.genres||[],demographic:prefs.demographic||''})
}
function switchSource(_,id,query=''){
  resetSource(id,query);rrRender();rrFetch();scrollTo(0,0)
}
function rrRender(){
  const r=rrState
  main.innerHTML=`<section id="reader"><div class="top between"><h1>Reader</h1>
    <div class="row"><button class="soft" data-action="library">${ico('save',17)} ${r.view==='library'?'Browse':'Library ('+rrLibrary().length+')'}</button>
    <button class="circle" data-action="settings" aria-label="Reader settings">${ico('adjust')}</button></div></div>
    <div class="rrSources">${Object.entries(sources).map(([id,title])=>`<button data-action="rrSource|${id}" aria-pressed="${source()===id}">${title}</button>`).join('')}</div>
    <div id="totals">${totals()}</div>
    <form id="rrSearch" class="row"><label>${ico('search',21)}<input type="search" name="term" autocomplete="off" placeholder="Search series" aria-label="Search series" value="${esc(r.query)}"></label><button class="primary">Search</button></form>
    <div class="tabs" id="rrTabs">${(wc()?wcSort:offline()?[]:[...Object.keys(orders),'Random']).map(s=>`<button class="${r.sort===s&&r.view!=='library'?'sel':''}" data-action="sortSeries|${s}">${s}</button>`).join('')}</div>
    <div class="tabs" id="genres"></div><div id="rrContent"></div></section>`
  theme($('#reader'),'reader')
  const form=$('#rrSearch')
  const search=()=>{
    clearTimeout(debounce)
    r.query=form.elements.term.value.trim();r.view='browse'
    rrFetch()
  }
  form.onsubmit=e=>{e.preventDefault();search()}
  form.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(search,360)}
  if(!wc()&&!offline())showTags()
  results()
}
async function showTags(){
  const bar=$('#genres')
  if(!bar)return
  const r=rrState
  try{
    const tags=await READER_API.tags()
    bar.innerHTML=`<button class="${!r.demographic&&!r.tags.length?'sel':''}" data-action="genre|">All</button>`+
      [...tags,...['Seinen','Shounen','Shoujo','Josei'].map(name=>({name,id:name.toLowerCase()}))].map(t=>
      `<button class="${r.tags.includes(t.id)||r.demographic===t.id?'sel':''}" data-action="genre|${esc(t.id)}">${esc(t.name)}</button>`).join('')
  }catch{bar.innerHTML='<button data-action="tagRetry">Retry genres</button>'}
}
function results(){
  const r=rrState,history=rrHistory(),lib=r.view==='library',el=$('#rrContent')
  if(!el||!$('#rrTabs'))return
  $('#rrTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('sel',!lib&&b.textContent===r.sort))
  $('[data-action="library"]').innerHTML=ico('save',17)+(lib?' Browse':' Library ('+rrLibrary().length+')')
  el.innerHTML=`${history.length&&(!r.query||lib)?`<h2 class="section">Continue Reading</h2><div class="rrHistory">${history.map((s,i)=>`<button data-action="resume|${i}">${rrImage(s)}<div><b>${esc(s.title)}</b><small>Ch. ${esc(s.chapterLabel)} · Page ${s.lastPage} of ${s.pages}</small><div class="track"><div style="width:${100*s.lastPage/s.pages}%"></div></div></div></button>`).join('')}</div>`:''}
    <div class="between section"><h2>${lib?'Library':r.query?'Search results':offline()?'Downloaded chapters':r.sort}</h2><small>${lib?rrLibrary().length:(wc()?r.matches.length+' titles':r.total==null?sources[source()]:r.matches.length+' of '+r.total.toLocaleString())}</small></div>`+
    (lib?(rrLibrary().length?rrGrid(rrLibrary()):'<p>Bookmark a series to keep it here.</p>'):
      rrGrid(r.matches)+(r.error?`<div class="rrAlert" role="alert"><p>${esc(r.error)}</p><button class="soft" data-action="retryReader">Retry</button></div>`:
      r.loading?'<div class="rrWait" role="status">Loading manga…</div>':
      !r.matches.length?(offline()?'<p>Open a chapter online and tap Save offline to keep it here.</p>':'<p>No matches found.</p>'):
      (wc()?r.hasMore:r.matches.length<r.total)?'<button class="primary more" data-action="more">Load More</button>':''))
}
async function rrFetch(more=false,random=false){
  clearTimeout(debounce)
  const r=rrState,t=readerCancel()
  r.view='browse';r.error='';r.loading=true;r.random=random
  if(!more&&!random){r.matches=[];r.total=null;r.offset=0}
  results()
  try{
    if(offline()){
      r.matches=Object.values(rrShelf).filter(x=>matchesSource(x)&&x.title.toLowerCase().includes(r.query.toLowerCase()))
      r.total=r.matches.length;return
    }
    if(random){
      const s=await READER_API.randomSeries(readerRequest.signal)
      if(t===r.request){r.loading=false;rrDetails(s)}
      return
    }
    const data=await api(source()).searchSeries(r.query,{...r,offset:wc()?r.offset||0:r.matches.length,signal:readerRequest.signal})
    if(t!==r.request)return
    const seen=new Set(r.matches.map(x=>x.id))
    const batch=wc()?data.items.filter(x=>!seen.has(x.id)):data.items
    r.offset=(r.offset||0)+data.items.length
    r.hasMore=data.hasMore&&!!batch.length
    r.matches.push(...batch);r.total=data.items.length?data.total:r.matches.length
  }catch(e){if(t===r.request)r.error=rrProblem(e)}
  finally{if(t===r.request){r.loading=false;results()}}
}
Object.assign(actions,{
 rrSource:switchSource,
 findWC:()=>switchSource(null,'weebcentral',rrState.s.title),
 offlineChapter:async button=>{
   const b=rrBook,s=rrState.s
   if(!b?.pages.length)return
   button.disabled=true
   try{
     if(rrRecord(s).downloads?.some(x=>x.id===b.c.id)){
       if(!confirm('Remove the downloaded copy?'))return
       await removeChapter(s,b.c)
       if(offline()&&rrBook===b){rrClose();switchSource(null,'offline');return}
     }else await storeChapter(s,b.c,b.pages.map(p=>p.url),n=>button.textContent=n+'/'+b.pages.length)
   }catch(e){alert('Offline storage · '+e.message)}
   finally{button.disabled=false;button.textContent=offlineLabel(s,b.c)}
 },
 library:()=>{clearTimeout(debounce);readerCancel();const r=rrState;r.view=r.view==='library'?'browse':'library';rrRender();if(r.view==='browse'&&!r.matches.length)rrFetch()},
 more:()=>rrFetch(true),retryReader:()=>rrFetch(!!rrState.matches.length,rrState.random),
 genre:(_,id)=>{
   const r=rrState
   if(!id){r.tags=[];r.demographic=''}
   else if(id.includes('-'))r.tags=r.tags.includes(id)?r.tags.filter(x=>x!==id):[...r.tags,id]
   else r.demographic=r.demographic===id?'':id
   prefs.genres=r.tags;prefs.demographic=r.demographic;save();showTags();rrFetch()
 },
 tagRetry:showTags,
 sortSeries:(_,s)=>{if(s==='Random')return rrFetch(false,true);prefs.readerSort[source()]=rrState.sort=s;save();rrFetch()},
 pickSeries:(_,i)=>rrDetails((rrState.view==='library'?rrLibrary():rrState.matches)[i]),
 resume:(_,i)=>rrDetails(rrHistory()[i],true),
 rrBack,rrBookmark,rrSort,rrClose,rrSwitch,retryDetail:()=>rrDetails(rrState.s),
 rrRead:(_,i,p)=>rrRead(+i,+p),chapterTurn:(_,d)=>rrRead(rrBook.index+Number(d))
})

const offlineLabel=(s,c)=>rrRecord(s).downloads?.some(x=>x.id===c.id)?'Remove download':'Save offline'
function rrRecord(s){
  return rrShelf[shelfKey(s)]||{id:s.id,title:s.title,source:s.source,cover:s.cover,description:s.description,read:[],bookmarked:false}
}
function rrUpdate(s,change){
  const key=shelfKey(s),o={...rrRecord(s),description:s.description,...change}
  if(!o.bookmarked&&!o.lastChapter&&!o.downloads?.length)delete rrShelf[key];else rrShelf[key]=o
  rrSave()
}
function readerCancel(){readerRequest.abort();readerRequest=new AbortController();return ++rrState.request}
function rrCover(s){return offline()?'':sourceCover(s)}
function rrImage(s){const src=rrCover(s);return `<div class="rcover"><span>${ico('book',38)}</span>${src?`<img alt=""  loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" onerror="this.remove()">`:''}</div>`}
function rrLibrary(){return Object.values(rrShelf).filter(r=>r.bookmarked&&matchesSource(r))}
function rrGrid(items){
 return `<div class="rrGrid">${items.map((s,i)=>`<button class="rrTile" data-action="pickSeries|${i}">${rrImage(s)}<b>${esc(s.title)}</b><small>${rrRecord(s).bookmarked?'Bookmarked':'View chapters'}</small></button>`).join('')}</div>`
}
async function rrDetails(series,resume=false){
 const r=rrState,token=readerCancel()
 clearTimeout(debounce);r.loading=false;r.s=series;r.chapters=[];r.detailY=0;r.libraryY=window.scrollY
 scrollTo(0,0);rrDetailsHTML('Loading chapters…')
 try{
  const provider=api(series.source)
  let chapters
  if(offline())chapters=structuredClone(rrRecord(series).downloads||[]).sort((a,b)=>Number(a.chapter)-Number(b.chapter))
  else{
   const [list,info]=await Promise.all([provider.getChapters(series.id,readerRequest.signal),provider.getSeries?.(series.id,readerRequest.signal)])
   if(info&&token===r.request)Object.assign(series,info)
   chapters=list
  }
  if(token!==r.request)return
  r.chapters=chapters
  for(const c of chapters)Object.assign(c,c.releases.find(x=>x.id===rrRecord(series).lastChapter))
  rrDetailsHTML()
  if(resume){const o=rrRecord(series),index=r.chapters.findIndex(c=>c.id===o.lastChapter)
   if(index>=0)rrRead(index,o.lastPage);else toast('Saved chapter unavailable. Choose a chapter.')}
 }catch(e){
  if(token===r.request)rrDetailsHTML('Couldn’t load chapters. '+esc(rrProblem(e)),true)
 }
}
function rrBack(){let y=rrState.libraryY;readerCancel();rrState.s=null;rrRender();if(rrState.view!=='library'&&(!rrState.matches.length||rrState.loading))rrFetch();scrollTo(0,y)}
function rrBookmark(){let s=rrState.s;rrUpdate(s,{checkedAt:0,bookmarked:!rrRecord(s).bookmarked});rrDetailsHTML(rrState.status,rrState.retry)}
function rrSort(){rrState.reverse=!rrState.reverse;prefs.reverse=rrState.reverse;save();rrDetailsHTML()}
const stored=(s,c)=>rrRecord(s).downloads?.some(x=>x.id===c.id)
let pending=false
actions.cacheCh=async(button,index)=>{
 if(pending)return toast('A download is already in progress.')
 const r=rrState,s=r.s,o=rrRecord(s),batch=index==='batch'
 const start=Math.max(0,r.chapters.findIndex(c=>c.releases.some(x=>x.id===o.lastChapter)))
 const tasks=batch?r.chapters.slice(start).filter(c=>!c.releases.some(x=>o.read.includes(x.id)||stored(s,x))).slice(0,5):[r.chapters[+index]]
 if(!tasks.length)return toast('No more unread chapters to download.')
 pending=true;button.disabled=true
 let success=0
 try{
   for(const item of tasks){
     const c=structuredClone(item)
     if(stored(s,c)){
       if(!batch&&confirm('Remove this offline copy?'))await removeChapter(s,c)
       continue
     }
     button.textContent='Getting pages…'
     const urls=await api(s.source).getChapterPages(c.id,AbortSignal.timeout(30000))
     await storeChapter(s,c,urls,n=>button.textContent=(batch?'Chapter '+c.chapter+' · ':'')+n+'/'+urls.length)
     success++
   }
   if(success)toast(success+' saved offline')
 }catch(e){toast('Download stopped · '+rrProblem(e))}
 finally{
   pending=false
   if(button.isConnected&&s===r.s&&!rrBook){
     if(offline())rrDetails(s);else rrDetailsHTML()
   }
 }
}
function rrDetailsHTML(status='',retry=false){
 const r=rrState,s=r.s,o=rrRecord(s),list=r.chapters.map((c,i)=>({...c,i})),resume=list.findIndex(c=>c.id===o.lastChapter)
 r.status=status;r.retry=retry
 if(r.reverse)list.reverse()
 main.innerHTML=`<section id="reader"><div class="between top"><button class="link" data-action="rrBack">${ico('book',20)} Back to ${r.view==='library'?'library':r.view==='search'?'results':'browse'}</button><button class="circle" aria-label="Reader settings" data-action="settings">${ico('adjust')}</button></div>
 <div class="rrDetail panel">${rrImage(s)}<div class="rrIntro"><small>${sources[s.source]} · ${offline()?'Offline':wc()?'English':LANGUAGES[prefs.lang]} chapters</small><h1>${esc(s.title)}</h1><button class="${o.bookmarked?'soft':'btn'}" aria-pressed="${o.bookmarked}" data-action="rrBookmark">${ico('save',17,o.bookmarked)} ${o.bookmarked?'Bookmarked':'Bookmark'}</button></div>
 <div class="rrDescription">${esc(s.description||'No description available.')}</div>
 ${list.length?`<button class="primary" data-action="rrRead|${Math.max(0,resume)}|${resume>=0?o.lastPage:1}">${ico('book',19)} ${resume>=0?'Resume · Ch. '+esc(o.chapterLabel)+' · p. '+o.lastPage:'Start reading'}</button>`:''}</div>
 ${!status&&!offline()&&!wc()&&gaps(list)?'<div class="rrAlert"><p>Some chapters are missing.</p><button class="soft" data-action="findWC">Find on Weeb Central</button></div>':''}
 ${!offline()&&list.length?`<div class="stack pad"><small>Latest · Ch. ${esc(r.chapters.at(-1).chapter)} · ${esc(r.chapters.at(-1).publishedAt?.slice?.(0,10)||'Date pending')}</small><button class="soft" data-action="cacheCh|batch">Download next 5 unread</button></div>`:''}
 <div class="between section"><h2>Chapters ${list.length?'('+list.length+')':''}</h2>${list.length?`<button class="soft" data-action="rrSort">${ico('sort',18)} ${r.reverse?'Newest first':'Oldest first'}</button>`:''}</div>
 <div class="panel rrList">${status?`<p role="alert" class="rrAlert">${status}</p>${retry?'<button class="soft pad" data-action="retryDetail">Retry</button>':''}`:list.length?list.map(c=>`<div class="rrDl"><button class="rrChapter" data-action="rrRead|${c.i}|1"><div><b>Chapter ${esc(c.chapter)}</b><small>${esc(c.group)} · ${c.pages?c.pages+' pages':esc(c.publishedAt?.slice?.(0,10)||'Online')}</small>${c.title?`<small>${esc(c.title)}</small>`:''}</div>${c.releases.some(x=>o.read.includes(x.id))?`<span class="rrDone">${ico('yes',17)} Read</span>`:o.lastChapter===c.id?`<span class="pill">p. ${o.lastPage}</span>`:ico('book',19)}</button><button class="soft" aria-label="${offlineLabel(s,c)} chapter ${esc(c.chapter)}" data-action="cacheCh|${c.i}">${stored(s,c)?'✓ Offline':'↓ Save'}</button></div>${c.releases.length>1?`<select aria-label="Scanlation for chapter ${esc(c.chapter)}" data-release="${c.i}">${c.releases.map((x,i)=>`<option value="${i}" ${x.id===c.id?'selected':''}>${esc(x.group)} · ${x.pages} pages</option>`).join('')}</select>`:''}`).join(''):'No chapters with pages available.'}</div></section>`
 theme($('#reader'),'reader')
}
main.addEventListener('change',e=>{
  if(!e.target.matches('[data-release]'))return
  const c=rrState.chapters[e.target.dataset.release]
  Object.assign(c,c.releases[e.target.value]);rrDetailsHTML()
})
// The page index is zero-based in memory and one-based on the shelf.
let rrBook=null
function rrClose(){
 release(rrBook?.pages.map(p=>p.url))
 tick(true);session=0;readerCancel();rrBook=null
 if($('#rrDialog')){$('#rrDialog').close();$('#rrDialog').remove()}
 if(current()===4&&rrState.s){rrDetailsHTML();scrollTo(0,rrState.detailY||0)}
}
function rrShell(c){
 let d=$('#rrDialog')
 if(!d){
  rrState.detailY=scrollY;d=document.createElement('dialog');d.id='rrDialog';d.setAttribute('aria-label','Fullscreen reader');document.body.append(d)
  d.oncancel=e=>{e.preventDefault();rrClose()}
  d.onkeydown=e=>{
   if(e.target.tagName==='INPUT'||!rrBook?.pages.length)return
   if(e.key==='ArrowLeft'&&rrBook.mode==='rtl')rrTurn(1)
   if(e.key==='ArrowRight'&&rrBook.mode==='rtl')rrTurn(-1)
   if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();rrBars()}
  }
 }
 d.className='';theme(d,'reader')
 d.innerHTML=`<div id="rrViewport" tabindex="0"><div class="rrBusy" role="status">Loading pages…</div></div>
 <div class="rrTop"><button class="rrCtrl" aria-label="Close reader" data-action="rrClose">${ico('close',23)}</button><div><b>${esc(rrState.s.title)}</b><small>Chapter ${esc(c.chapter)}${c.title?' · '+esc(c.title):''}</small></div><time id="elapsed">${time(session)}</time><button id="rrMode" class="rrCtrl" disabled data-action="rrSwitch"></button></div>
 <div class="rrBottom" hidden><div class="row"><input type="range" min="1" value="1" step="1" aria-label="Page" id="rrScrub"><span id="rrCount"></span></div>
 <div class="between"><button id="rrPrev" class="rrCtrl" data-action="chapterTurn|-1">Prev chapter</button><button class="rrCtrl" data-action="offlineChapter">${offlineLabel(rrState.s,c)}</button><button id="rrNext" class="rrCtrl" data-action="chapterTurn|1">Next chapter</button></div></div>`
 $('#rrMode').textContent=rrBook.mode==='rtl'?'Paged RTL':'Vertical'
 if(!d.open)d.showModal()
 $('#rrViewport').focus({preventScroll:true})
}
async function rrRead(index,p=1){
 const r=rrState,c=r.chapters[index]
 if(!c)return
 const t=readerCancel()
 tick(true)
 release(rrBook?.pages.map(p=>p.url))
 const b=rrBook={index,c,mode:readingMode(),page:0,pages:[],buffer:new Map(),loaded:new Set(),nodes:[],gesture:null}
 rrShell(c)
 try{
  const pages=(offline()||stored(r.s,c))?await readOffline(r.s,c.id):await api(r.s.source).getChapterPages(c.id,readerRequest.signal)
  if(t!==r.request){release(pages);return}
  if(!Array.isArray(pages)||!pages.length)throw Error('No pages')
  b.pages=pages.map(x=>({url:String(x)}))
  b.page=Math.max(0,Math.min(p-1,b.pages.length-1))
  $('#rrMode').disabled=false
  $('.rrBottom').hidden=false
  $('#rrPrev').disabled=!index;$('#rrNext').disabled=index===r.chapters.length-1
  let scrub=$('#rrScrub');scrub.max=b.pages.length;scrub.disabled=b.pages.length===1;scrub.oninput=()=>rrGoto(+scrub.value-1)
  rrPaint()
 }catch(e){
  if(t===r.request)$('#rrViewport').innerHTML=`<div class="rrBusy"><p>Couldn’t load this chapter. ${esc(rrProblem(e))}</p><button class="rrCtrl" data-action="rrRead|${index}|${p}">Retry</button><button class="rrCtrl" data-action="rrClose">Chapter list</button></div>`
 }
}
function rrBars(show){$('#rrDialog')?.classList.toggle('quietBars',typeof show==='boolean'?!show:!$('#rrDialog').classList.contains('quietBars'))}
function rrSwitch(){const b=rrBook;b.mode=b.mode==='scroll'?'rtl':'scroll';prefs.mode=b.mode;save();rrPaint()}
function rrPreload(){
 const b=rrBook
 for(let i of b.buffer.keys())if(i<=b.page||i>b.page+3)b.buffer.delete(i)
 for(let i=b.page+1;i<=b.page+3&&i<b.pages.length;i++){
  if(b.buffer.has(i)||b.loaded.has(i))continue
  const img=new Image();if(!wc()&&!offline())img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.decoding='async';img.fetchPriority='low';img.src=b.pages[i].url;b.buffer.set(i,img)
 }
}
function rrProgress(){
 let b=rrBook;if(!b||!b.pages.length)return
 let v=$('#rrViewport'),s=rrState.s,o=rrRecord(s),read=o.read.slice()
 $('#rrCount').textContent=(b.page+1)+' / '+b.pages.length
 $('#rrScrub').value=b.page+1;rrPreload()
 const atEnd=b.page===b.pages.length-1 && b.loaded.has(b.page) && (b.mode==='rtl'||v.scrollHeight-v.scrollTop-v.clientHeight<20)
 if(atEnd&&!read.includes(b.c.id)){
   if(!b.c.releases.some(x=>read.includes(x.id)))award('chapter:'+shelfKey(s)+':'+(Number.isFinite(+b.c.chapter)?b.c.chapter:b.c.id),15,db.paidChapters??={})
   read.push(b.c.id)
 }
 if(o.lastChapter===b.c.id&&o.lastPage===b.page+1&&o.read.length===read.length&&b.recorded)return
 b.recorded=true
 rrUpdate(s,{checkedAt:0,lastChapter:b.c.id,chapterLabel:b.c.chapter,lastPage:b.page+1,pages:b.pages.length,updated:Date.now(),read})
}
function rrPage(i){
 const b=rrBook,pg=b.pages[i],frame=document.createElement('div'),img=document.createElement('img')
 frame.className='rrPage'
 frame.dataset.page=i
 if(!wc()&&!offline())img.crossOrigin='anonymous';img.alt='Page '+(i+1);img.referrerPolicy='no-referrer';img.decoding='async';img.loading=i===b.page?'eager':'lazy'
 img.onload=()=>{
  if(rrBook!==b||!frame.isConnected)return
  b.loaded.add(i);if(i===b.page)tick()
  if(b.mode==='scroll'){
    const v=$('#rrViewport'),anchor=b.nodes[b.page]
    const before=anchor.offsetTop
    frame.style.aspectRatio=img.naturalWidth+'/'+img.naturalHeight
    if(i<b.page)v.scrollTop+=anchor.offsetTop-before
  }
  if(i===b.page)rrProgress()
 }
 img.onerror=()=>{
  if(rrBook!==b||!frame.isConnected)return
  let error=document.createElement('button');error.className='rrCtrl rrAgain'
  error.textContent='Page '+(i+1)+' unavailable · Retry'
  error.onclick=e=>{e.stopPropagation();error.remove();frame.prepend(img);img.src=pg.url}
  img.replaceWith(error)
 }
 frame.prepend(img);img.src=pg.url;return frame
}
function rrGoto(next){
 const b=rrBook,v=$('#rrViewport')
 b.page=Math.max(0,Math.min(b.pages.length-1,next));tick()
 if(b.mode==='rtl')v.replaceChildren(rrPage(b.page))
 else{v.scrollTop=Math.max(0,b.nodes[b.page].offsetTop-parseFloat(getComputedStyle(v).paddingTop));b.nodes[b.page].querySelector('img')?.setAttribute('loading','eager')}
 rrProgress()
}
function rrTurn(delta){
 const b=rrBook
 if(b.page+delta<0||b.page+delta>=b.pages.length){rrBars(true);return}
 rrGoto(b.page+delta)
}
function rrPaint(){
 const b=rrBook,v=$('#rrViewport')
 const paged=b.mode==='rtl'
 $('#rrMode').textContent=paged?'Paged RTL':'Vertical'
 $('#rrMode').setAttribute('aria-label',paged?'Paged RTL · Switch to vertical scroll':'Vertical · Switch to paged RTL')
 v.className=paged?'rrPaged':'rrScroll';v.onscroll=null;v.replaceChildren();v.scrollTop=0
 if(!paged){
   b.nodes=b.pages.map((_,i)=>rrPage(i));v.append(...b.nodes)
   let scheduled=false
   v.onscroll=()=>{
    if(scheduled)return;scheduled=true
    requestAnimationFrame(()=>{
      scheduled=false;if(b!==rrBook||b.mode!=='scroll')return
      let lo=0,hi=b.nodes.length-1,y=v.scrollTop+Math.min(v.clientHeight*.2,144)
      while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(b.nodes[mid].offsetTop<=y)lo=mid;else hi=mid-1}
      if(v.scrollHeight>v.clientHeight && v.scrollTop+v.clientHeight>=v.scrollHeight-3)lo=b.nodes.length-1
      if(lo!==b.page||lo===b.nodes.length-1){b.page=lo;rrProgress()}
    })
   }
 }else b.nodes=[]
 rrGoto(b.page)
 let start=null
 v.onpointerdown=e=>{
  if(!e.isPrimary||e.target.closest('button')||e.button!==0){start=null;return}
  start={x:e.clientX,y:e.clientY,t:Date.now(),id:e.pointerId};v.setPointerCapture(e.pointerId)
 }
 v.onpointercancel=()=>start=null
 v.onpointerup=e=>{
  if(!start||start.id!==e.pointerId)return
  const dx=e.clientX-start.x,dy=e.clientY-start.y,dt=Date.now()-start.t;start=null
  if(paged&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.4){rrTurn(dx>0?1:-1);return}
  if(Math.hypot(dx,dy)>14||dt>600)return
  const x=e.clientX/v.clientWidth
  if(paged&&(x<.32||x>.68))rrTurn(x<.32?1:-1)
  else rrBars()
 }
 let note=$('#rrTip');if(note)note.remove()
 if(firstTip(b.mode)){
  let t=document.createElement('div');t.id='rrTip';t.textContent=paged?'Tap left or swipe right to advance. Tap the center for controls.':'Scroll to read. Tap the center to hide controls.'
  $('#rrDialog').append(t);setTimeout(()=>t.remove(),3600)
 }
}

