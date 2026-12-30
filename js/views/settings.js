import {backupUI} from '../cloud-sync.js'
import {clearCache,meter} from '../offline-cache.js'
import {tmdbKey,setKey} from '../api/movies.js'
import {feeds} from '../api/news.js'
import './studio.js'
import {teams,films} from './discover.js'
import {prefs,db,save,today} from '../store.js'
import {DEFAULT_PROXY,TRANSLATIONS,LANGUAGES} from '../config.js'
import {$,esc,actions,pop,toast,render,modal,go} from '../ui.js'
import {mute} from '../audio.js'

function options(name,values){
  return `<select name="${name}">${Object.entries(values).map(([k,v])=>`<option value="${k}" ${String(prefs[name])===k?'selected':''}>${v}</option>`).join('')}</select>`
}
export function settings(){
  pop('Settings',`<form id="options" class="stack">
    <button class="soft" type="button" data-action="studio">Studio · Widgets &amp; themes</button>
    <button type="button" class="soft" data-action="sheet|progress">Progress &amp; review</button>
    <label><input type="checkbox" name="sandbox" ${prefs.sandbox?'checked':''}> Sandbox Unlock All</label>
    <label>First name<input name="name" required maxlength="20" value="${esc(db.name)}"></label>
    <label>Water goal · oz<input type="number" name="goal" min="1" max="480" value="${db.goal*8}" required></label>
    <label class="rrSwitch"><input type="checkbox" name="muted" ${prefs.muted?'checked':''}> Mute sounds</label>
    <div class="lifePair"><label>Water · oz${options('waterOz',Object.fromEntries([8,12,16,20,24,32].map(x=>[x,x])))}</label><label>Units${options('unitWater',{oz:'oz',ml:'ml'})}</label></div>
    <div class="lifePair"><label>Protein step<input type="number" name="proteinStep" value="${prefs.proteinStep}" min="1" max="999" required></label><label>Protein goal<input type="number" name="protein" value="${prefs.protein}" min="1" max="999" required></label></div>
    <label>Temperature${options('unit',{fahrenheit:'°F',celsius:'°C'})}</label>
    <h3>Movies</h3><label>TMDB API key or read token<input type="password" id="tmdb" autocomplete="off"></label>
    <small>Get your own credential from <a target="_blank" rel="noopener" href="https://www.themoviedb.org/settings/api">TMDB API settings</a>. Stored on this device. This product uses the TMDB API but is not endorsed or certified by TMDB.</small>
    <label>News category${options('news',Object.fromEntries([...Object.keys(feeds),'Saved'].map(k=>[k,k])))}</label>
    <label>Reader source${options('source',{mangadex:'MangaDex',weebcentral:'Weeb Central',offline:'Offline'})}</label>
    <h3>Daily verse</h3>
    <label>Translation${options('translation',TRANSLATIONS)}</label>
    <label>Testament${options('testament',{'':'Both',OT:'Old Testament',NT:'New Testament'})}</label>
    <h3>News</h3><label>Custom local RSS URL<input type="url" name="localRSS" value="${esc(prefs.localRSS)}" placeholder="https://…" pattern="https://.+" autocapitalize="off"></label>
    <small>Allow the feed host on your Worker. Feed URLs go through your proxy.</small>
    <h3>Reader</h3>
    <label>Chapter language${options('lang',LANGUAGES)}</label>
    <label>Mode${options('mode',{scroll:'Vertical webtoon',rtl:'Paged · Right to left'})}</label>
    <label class="rrSwitch"><input type="checkbox" name="saver" ${prefs.saver?'checked':''}> Data saver</label>
    <label>Proxy URL · READER_PROXY<input type="url" name="proxy" value="${esc(prefs.proxy)}" autocapitalize="off" required></label>
    <small>Your proxy receives manga requests, affirmations and fallback lookups. Use a trusted HTTPS endpoint.</small>
    <button class="link" id="resetProxy" type="button">Restore default proxy</button>
    <button class="primary stickySave">Save changes</button>
    <button type="button" class="soft" data-action="widgets">Scriptable widgets</button>
    <button type="button" class="soft" id="packSettings">Pack sources and local images</button>
    <h3>Retro Vault</h3><small>Import games from Arcade. ROMs, covers and saves stay in this browser and are excluded from backups. WebAssembly performance varies by iOS version and core. A connection is needed to load the emulator. Sound starts off. Tap Layout and rotate your phone for edge controls.</small>
    <h3>Offline manga</h3><output id="space"></output><button type="button" class="soft" id="purge">Clear manga cache</button>
  </form><section id="allData" class="stack pad"></section>`)
  backupUI($('#allData'))
  const space=$('#space')
  meter(space).catch(()=>space.textContent='Storage unavailable')
  $('#purge').onclick=async()=>{if(confirm('Remove all downloaded manga pages? Reading progress will stay.'))try{await clearCache();await meter(space)}catch(e){space.textContent=e.message}}
  const f=$('#options')
  $('#tmdb').value=tmdbKey()
  f.addEventListener('change',e=>{
   const x=e.target,k=x.name
   if(!x.checkValidity())return
   if(x.id==='tmdb')setKey(x.value)
   else if(k==='muted')mute(x.checked)
   else if(['sandbox','saver'].includes(k))prefs[k]=x.checked
   else if(['waterOz','proteinStep','protein','goal'].includes(k)&&x.value)prefs[k]=+x.value/(k==='goal'?8:1)
   else if(['news','unitWater','unit','mode','lang','translation','testament','source'].includes(k))prefs[k]=x.value
   save()
  })
  $('#resetProxy').onclick=()=>f.elements.proxy.value=DEFAULT_PROXY
  $('#packSettings').onclick=()=>go(3,'sources')
  f.onsubmit=e=>{
   e.preventDefault()
   const p=new FormData(f),url=new URL(p.get('proxy'))
   if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.hash)return alert('Enter a trusted web URL without credentials or fragments.')
   db.name=p.get('name').trim()||db.name
   prefs.localRSS=p.get('localRSS');prefs.proxy=p.get('proxy')
   setKey($('#tmdb').value);save();modal.close();render();toast('Settings saved')
  }
}
actions.settings=settings
