import {PACK_SOURCES,KEYS} from '../config.js'
import {vault as state,saveVault,earn,finish} from '../store.js'
import {$ as q,burst,shuffle,esc,toast} from '../ui.js'
import {sound} from '../audio.js'

const builtIn=['North','Quartz','Echo','Prism','Tide','Dawn','Twilight','Shore','Horizon'].map((name,i)=>({id:String(i),image:'',name}))
const persist=saveVault
if(state.custom) Object.assign(PACK_SOURCES.custom,state.custom);
let cards=[],hand=[],collection,source,revision=0,urls=[],cache=new Map();
function element(tag,text,cls){let el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el}
function action(title,fn,cls){let b=element("button",title,cls);b.onclick=fn;return b}
function address(s,base=document.baseURI){
 const u=new URL(s,base);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error("Use a public HTTP(S) address.");return u.href
}
async function json(url){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),12000)
 try{const r=await fetch(address(url),{signal:ctrl.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error("HTTP "+r.status);return {data:await r.json(),base:r.url||address(url)}}finally{clearTimeout(timeout)}
}
export function normalize(data,base,suffix){
 if(!Array.isArray(data?.cards))throw Error("Expected a cards array.");
 const map=new Map()
 for(const c of data.cards){
  if(typeof c?.image!=="string"||!c.image.trim())continue;
  let id=String(c.id??c.localId??"").trim();if(!id)continue;
  try{let image=address(c.image.trim()+(suffix||""),base);map.set(id,{id,localId:String(c.localId??id),name:String(c.name||id),image})}catch{}
 }return [...map.values()]
}
function localStore(files){
 return new Promise((resolve,reject)=>{
  let req=indexedDB.open(KEYS.images,1)
  req.onupgradeneeded=()=>req.result.createObjectStore("cards",{keyPath:"id"})
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   let db=req.result,t=db.transaction("cards",files?"readwrite":"readonly"),store=t.objectStore("cards"),read;
   if(files)for(let f of files){let id=(f.webkitRelativePath||f.name)+"-"+f.size+"-"+f.lastModified;store.put({id,name:f.name.replace(/\.[^.]+$/,""),blob:f})}
   else read=store.getAll()
   t.oncomplete=()=>{db.close();resolve(read?.result)}
   t.onabort=()=>{db.close();reject(t.error)}
  }
 })
}
function prices(p,prefix="",depth=0){
 if(p==null||depth>4)return []
 if(typeof p!=="object")return [prefix+" "+String(p)]
 let cur=p.currency||p.unit||""
 let out=[]
 for(let [k,v] of Object.entries(p)){
  if(v===null||/^(currency|unit|updated|updatedAt|id|url|timestamp)$/i.test(k))continue
  if(typeof v==="object")out.push(...prices(v,(prefix+" "+k).trim(),depth+1))
  else if(v!==""&&Number.isFinite(Number(v)))out.push((prefix+" "+k+" · "+cur+" "+Number(v).toFixed(2)).trim())
 }
 return out.sort((a,b)=>Number(/market|average|trend/i.test(b))-Number(/market|average|trend/i.test(a))).slice(0,16)
}
function meta(c){return collection.details["#"+c.id]||c}
function detail(c){
 let ep=source.cardDetailEndpoint,k="#"+c.id,rev=revision;
 if(!ep||cache.has(k))return cache.get(k)||Promise.resolve();
 let task=(async()=>{
  try{
   let endpoint=typeof ep==="function"?ep(c.id):ep.includes("{id}")?ep.replaceAll("{id}",encodeURIComponent(c.id)):ep.replace(/\/$/,"")+"/"+encodeURIComponent(c.id)
   let {data}=await json(endpoint);if(rev!==revision)return
   collection.details[k]={rarity:String(data.rarity||"Unlisted"),prices:prices(data.pricing)};persist()
  }catch{if(rev===revision&&!collection.details[k])collection.details[k]={rarity:"Details unavailable"}}
 })();cache.set(k,task);return task
}
function picture(c){
 if(!c.image)return element("strong",c.name)
 let img=element("img");img.setAttribute("loading","lazy");img.setAttribute("referrerpolicy","no-referrer");img.alt=c.name
 img.onerror=()=>img.replaceWith(element("span","Image unavailable"));img.src=c.image;return img
}

const tiers=['Classic','Silver','Prism','Aurora']
const values=[1,3,8,20]
const release=()=>{revision++;urls.forEach(u=>URL.revokeObjectURL(u));urls=[];cache.clear()}
export function packs(root,settings){
  root.innerHTML=`<div class="board studio">
    <div class="between"><button class="soft" id="openPack">Packs</button><button class="soft" id="vault">Vault</button><button class="soft" id="sources">Settings</button></div>
    <div id="desk" class="stack"></div></div>`
  const desk=q('#desk')
  let view=0,premium=false,sort='Newest'
  q('#sources').onclick=setup
  q('#openPack').onclick=()=>load(state.source)
  q('#vault').onclick=()=>cards.length&&collection?shelf():load(state.source,true)
  async function load(id,toVault=false){
    release();view++;cards=[];collection=null
    const rev=revision
    source=PACK_SOURCES[id]||PACK_SOURCES.scenery
    desk.textContent='Loading '+source.name+'…'
    try{
      let list,scope=id
      if(id==='scenery'&&!source.setEndpoint)list=builtIn
      else if(id==='local'){
        const all=await localStore()
        if(rev!==revision)return
        list=all.map(({id,name,blob})=>{
          const image=URL.createObjectURL(blob);urls.push(image);return {id,name,image}
        })
      }else{
        const ep=typeof source.setEndpoint==='function'?source.setEndpoint():source.setEndpoint
        if(!ep)throw Error('Set a custom JSON endpoint first.')
        const {data,base}=await json(ep)
        if(rev!==revision)return
        list=normalize(data,base,source.imageSuffix);scope+=':'+address(ep)
      }
      if(!list.length)throw Error(id==='local'?'Add local images in Settings.':'No cards with usable images and IDs.')
      cards=list;state.source=id
      collection=state.collections['set:'+scope]??={counts:{},packs:0,details:{}}
      collection.records??={}
      for(const [key,count] of Object.entries(collection.counts)){
        if(count>0)collection.records[key]??={count,tier:0,stamp:0}
      }
      collection.counts={}
      persist()
      if(toVault)shelf();else ready()
    }catch(e){
      if(rev!==revision)return
      desk.textContent=e.message
      desk.append(action('Retry',()=>load(id),'soft'),action('Source settings',setup,'soft'))
    }
  }
  function setup(){
    view++;release();cards=[]
    const s=PACK_SOURCES.custom
    desk.innerHTML=`<form class="stack" id="packForm">
      <label>Collection<select name="source">${Object.entries(PACK_SOURCES).map(([k,v])=>`<option value="${esc(k)}" ${k===state.source?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label>Custom JSON Endpoint<input name="setEndpoint" placeholder="./cards/set.json" value="${esc(s.setEndpoint)}"></label>
      <label>Card detail endpoint<input name="cardDetailEndpoint" placeholder="./cards/{id}.json" value="${esc(s.cardDetailEndpoint)}"></label>
      <label>Image suffix<input name="imageSuffix" placeholder="/high.webp" value="${esc(s.imageSuffix)}"></label>
      <button class="primary">Use source</button></form>
      <button id="supply" class="soft">Supply Local Images</button><input type="file" multiple accept="image/*" hidden id="files">
      <button id="folder" class="soft">Import image folder</button><input type="file" multiple accept="image/*" webkitdirectory hidden id="directory">
      <small class="muted">Files stay in this browser. Use images you have permission to use.</small>`
    const form=q('#packForm')
    form.oninput=e=>{if(e.target.tagName==='INPUT')form.elements.source.value='custom'}
    form.onsubmit=e=>{
      e.preventDefault()
      const {source:id,...custom}=Object.fromEntries(new FormData(form))
      state.custom=custom;Object.assign(s,custom);persist();load(id)
    }
    const rev=revision
    for(const [button,input] of [['#supply','#files'],['#folder','#directory']]){
      q(button).onclick=()=>q(input).click()
      q(input).onchange=async e=>{
        const files=[...e.target.files].filter(f=>f.type.startsWith('image/'))
        if(!files.length)return toast('Choose an image')
        try{await localStore(files);if(revision===rev)load('local')}
        catch{toast('Could not save files. Check available storage.')}
      }
    }
  }
  function ready(){
    if(!desk.isConnected)return
    if(collection.pending?.length){
      hand=collection.pending.map(id=>cards.find(x=>x.id===id)).filter(Boolean)
      if(hand.length)return reveal()
    }
    const token=++view
    desk.innerHTML=`<div class="between"><b>${esc(source.name)}</b><span>${cards.length} cards · ${collection.packs} opened</span></div>
      <div class="booster ${premium?'premium':''}"><button id="seam" aria-label="Rip foil across seam">‹  Swipe to rip  ›</button>
      <div>DAYBREAK</div><h2>${premium?'Aurora':'Origins'}</h2><span>${Math.min(3,cards.length)} COLLECTIBLES</span></div>
      <div class="actions"><button id="standard" class="soft" ${premium?'':'disabled'}>Free pack</button>
      <button id="premium" class="soft" ${premium?'disabled':''}>Prism+ · 20</button></div>
      <button id="rip" class="primary">Open ${premium?'premium':'free'} pack</button>
      <small class="muted">Collect a Prism or Aurora finish to win. Premium guarantees Prism or better.</small>`
    q('#standard').onclick=()=>{premium=false;ready()}
    q('#premium').onclick=()=>{premium=true;ready()}
    const seam=q('#seam'),foil=q('.booster')
    let start=null,locked=false
    function rip(){
      if(locked||token!==view)return
      if(premium&&!earn(-20))return toast('Need 20 coins')
      locked=true;sound('rip')
      hand=shuffle(cards).slice(0,3)
      let peak=0,newCards=0,chain=0,best=0
      hand.forEach((c,i)=>{
        const key='#'+c.id,roll=Math.random()
        const tier=roll<.035?3:roll<.16||(premium&&!i)?2:roll<.48?1:0
        const prev=collection.records[key]
        if(!prev)newCards++
        chain=tier?chain+1:0;best=Math.max(best,chain)
        peak=Math.max(peak,tier)
        collection.records[key]={...prev,count:(prev?.count||0)+1,tier:Math.max(prev?.tier||0,tier),pull:tier,stamp:Date.now()+i}
      })
      collection.packs++;collection.pending=hand.map(c=>c.id)
      collection.reward=newCards+peak
      persist();finish('packs',peak>=2,values[peak],best,collection.reward)
      foil.classList.add('torn')
      setTimeout(()=>{if(view===token&&desk.isConnected)reveal()},430)
    }
    seam.onpointerdown=e=>{start=e.clientX;seam.setPointerCapture(e.pointerId)}
    seam.onpointermove=e=>{
      if(start===null||locked)return
      const d=Math.abs(e.clientX-start)/seam.offsetWidth
      seam.style.setProperty('--tear',Math.min(100,d*170)+'%')
      if(d>.57)rip()
    }
    seam.onpointercancel=seam.onpointerup=()=>{start=null;if(!locked)seam.style.setProperty('--tear','0%')}
    seam.onclick=e=>{if(!e.detail)rip()}
    q('#rip').onclick=rip
  }
  function reveal(){
    const token=++view,c=hand[0],record=collection.records['#'+c.id],tier=record.pull??record.tier
    desk.innerHTML=`<b>${hand.length} left · Swipe the card to collect</b>
      <div class="deck"><div class="collectible tier${tier}"><div class="face"></div><b>${esc(c.name)}</b>
      <small>${tiers[tier]} · ×${record.count}</small></div></div><div id="price">Checking details…</div>
      <button class="primary" id="collect">Collect card</button>`
    const el=q('.collectible')
    q('.face').append(picture(c))
    sound(tier>=2?'rare':'flip')
    if(tier>=2)burst(el,44)
    detail(c).then(()=>{
      if(token!==view||!desk.isConnected)return
      const data=meta(c)
      q('#price').textContent=[data.rarity,data.prices?.[0]].filter(Boolean).join(' · ')||(state.source==='local'?'Local collection':'Collection #'+(c.localId??c.id))
    })
    let start=null,locked=false
    function take(d=1){
      if(locked)return
      locked=true;sound('pick')
      el.style.transform='translateX('+d*150+'%) rotate('+d*25+'deg)'
      setTimeout(()=>{
        if(token!==view||!desk.isConnected)return
        hand.shift();collection.pending=hand.map(x=>x.id);persist()
        if(hand.length)return reveal()
        desk.innerHTML=`<h2>Pack collected</h2><p>+${collection.reward} coins · ${Object.keys(collection.records).length} unique</p>
        <button class="primary" id="again">Another pack</button><button class="soft" id="seeVault">View vault</button>`
        q('#again').onclick=ready;q('#seeVault').onclick=shelf
      },260)
    }
    q('#collect').onclick=()=>take()
    el.onpointerdown=e=>{start=e.clientX;el.setPointerCapture(e.pointerId)}
    el.onpointermove=e=>{
      if(locked)return
      const rect=el.parentElement.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
      el.style.transform=`perspective(650px) rotateX(${(y-.5)*-30}deg) rotateY(${(x-.5)*35}deg)`
      el.style.setProperty('--glow',x*100+'% '+y*100+'%')
    }
    el.onpointerup=e=>{
      const dx=e.clientX-start;start=null
      if(Math.abs(dx)>58)take(Math.sign(dx));else el.style.transform=''
    }
    el.onpointercancel=el.onpointerleave=()=>{if(!locked)el.style.transform=''}
  }
  function shelf(){
    view++
    const records=collection.records,owned=cards.filter(c=>records['#'+c.id]),get=c=>records['#'+c.id]
    desk.innerHTML=`<div class="between"><b>${esc(source.name)} · ${owned.length}/${cards.length}</b>
      <select id="vaultSort" aria-label="Sort vault">${['Newest','Favorite','Rarity','Name','Copies'].map(x=>`<option ${x===sort?'selected':''}>${x}</option>`).join('')}</select></div><div class="vaultGrid"></div>`
    q('#vaultSort').onchange=e=>{sort=e.target.value;shelf()}
    const grid=q('.vaultGrid')
    if(!owned.length)grid.textContent='Open a pack to start your vault.'
    owned.sort((a,b)=>sort==='Name'?a.name.localeCompare(b.name):sort==='Favorite'?Number(!!get(b).fav)-Number(!!get(a).fav):
      sort==='Copies'?get(b).count-get(a).count:sort==='Rarity'?get(b).tier-get(a).tier:get(b).stamp-get(a).stamp)
    for(const c of owned){
      const r=get(c),box=element('section',null,'vaultItem tier'+r.tier)
      const pricesEl=element('small',meta(c).rarity)
      const face=action('',async()=>{
        await detail(c)
        pricesEl.textContent=[meta(c).rarity,...(meta(c).prices||[])].filter(Boolean).join(' · ')||'No market price'
      },'face')
      face.append(picture(c))
      const sell=action('Sell · '+values[r.tier],()=>{
        if(r.lock||r.fav||collection.pending?.includes(c.id))return
        if(r.count===1&&!confirm('Sell your last copy of '+c.name+'?'))return
        if(!earn(values[r.tier]))return
        if(--r.count===0)delete records['#'+c.id]
        persist();sound('coin');shelf()
      },'soft')
      sell.disabled=r.lock||r.fav||collection.pending?.includes(c.id)||false
      box.append(face,element('b',c.name),element('small',tiers[r.tier]+' ×'+r.count),pricesEl,
        action(r.lock?'Unlock':'Lock',()=>{r.lock=!r.lock;persist();shelf()},'soft'),
        action(r.fav?'★ Saved':'☆ Favorite',()=>{r.fav=!r.fav;persist();shelf()},'soft'),sell)
      grid.append(box)
    }
  }
  if(settings)setup();else load(state.source)
  return ()=>{view++;release()}
}
