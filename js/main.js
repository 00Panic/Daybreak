import {focusTimer} from './focus-timer.js'
import {db,today,visit,prefs,save,storageNotice} from './store.js'
import {$,main,modal,ico,bind} from './ui.js'
import {initAudio} from './audio.js'
import {todayView} from './views/today.js'
import {planner,resetDay} from './views/planner.js'
import {discover,feeds} from './views/discover.js'
import {reader} from './views/reader.js'
import {arcade} from './views/arcade.js'
import './views/settings.js'

let route=0,cleanup
const views=[todayView,()=>{main.innerHTML=planner()},()=>{main.innerHTML=discover();feeds()},arcade,reader]
function render(game){
  cleanup?.()
  if(modal.open)modal.close()
  document.body.classList.toggle('playing',route===3&&game!==undefined)
  main.dataset.route=route
  $('#prefs').textContent=db.name==='Friend'?'F':db.name[0].toUpperCase()
  document.querySelectorAll('nav button').forEach((el,i)=>{
    el.classList.toggle('sel',i===route)
    el.setAttribute('aria-current',i===route?'page':'false')
  })
  cleanup=undefined
  try{cleanup=views[route](game)}
  catch(error){
    console.error('Daybreak view failed',error)
    const notice=document.createElement('section')
    notice.className='panel stack'
    notice.innerHTML='<h2>This view couldn’t finish loading</h2><p></p><button class="primary" data-action="route|'+route+'">Retry</button>'
    notice.querySelector('p').textContent=error.message
    if(main.querySelector('#opening'))main.replaceChildren()
    main.prepend(notice)
  }
}
bind()
try{initAudio()}catch(error){console.warn('Audio unavailable',error)}
try{visit()}catch(error){console.warn('Daily update unavailable',error)}
if(storageNotice()){
  const note=document.createElement('p')
  note.className='panel storageWarning'
  note.setAttribute('role','status')
  note.textContent=storageNotice()
  main.before(note)
}
for(const btn of document.querySelectorAll('[data-icon]'))btn.insertAdjacentHTML('afterbegin',ico(btn.dataset.icon))
$('#saved').innerHTML=ico('save')
window.addEventListener('open-day',e=>{
  route=e.detail.route
  resetDay();render(e.detail.game);scrollTo(0,0)
})
window.addEventListener('refresh-day',()=>render())
let screenDay=today()
function midnight(){
  if(screenDay===today())return
  screenDay=today()
  visit();resetDay()
  if(route<3&&!modal.open)render();else if(route<3)modal.addEventListener('close',()=>{if(route<3)render()},{once:true})
}
window.addEventListener('pageshow',midnight)
setInterval(midnight,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)midnight()})
render()
try{focusTimer()}catch(e){console.warn(e)}
async function enableOffline(){
  if('serviceWorker' in navigator&&isSecureContext)
    await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
}
enableOffline().catch(e=>console.warn('Offline shell unavailable',e))

function widgetLink(){
  const key=location.hash
  if(!['#daybreak-today','#daybreak-arcade','#daybreak-reader'].includes(key))return
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  route=key==='#daybreak-reader'?4:key==='#daybreak-arcade'?3:0
  if(route===4){
    const book=Object.values(db.library).filter(x=>x.lastChapter).sort((a,b)=>b.updated-a.updated)[0]
    if(book){prefs.source=book.source||'mangadex';save()}
  }
  resetDay();render();scrollTo(0,0)
  if(route===4)main.querySelector('[data-action="resume|0"]')?.click()
}
window.addEventListener('hashchange',widgetLink)
widgetLink()
