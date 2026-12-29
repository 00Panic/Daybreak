import { PACK_SOURCES } from './pack-sources.js'
import {packs as classic,normalize as convert} from './local-packs.js'
import {db,save,prefs,earn,finish} from '../store.js'
import {esc,toast,burst} from '../ui.js'
import {sound} from '../audio.js'
export function normalize(...args){return convert(...args)}
const ranks=['common','uncommon','rare','ultra','grail']
const sources=Object.values(PACK_SOURCES)
function face(c,low=false){
 const src=(low&&c.imageLow)||c.image||c.imageLow
 return `<div class="face" style="--tone:${((+c.number||1)*47)%360}">${src?`<img alt="${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" onerror="this.replaceWith('Image unavailable')">`:`<strong>${esc(c.number||'—')}</strong>`}</div>`
}
const opts=(a,k)=>a.map(x=>`<option value="${esc(x.id)}" ${x.id===k?'selected':''}>${esc(x.name)}</option>`).join('')
export function packs(root,setup){
 if(setup)return classic(root,true)
 const vault=db.vaultCards??=[]
 let generation=0,busy=false,stop,hand=[],index=0,source,sets,query=''
 const $=s=>root.querySelector(s)
 root.innerHTML='<div class="board plugin"><div class="actions"><button class="soft" data-p="open">Packs</button><button class="soft" data-p="vault">Vault</button><button class="soft" data-p="local">Local / JSON</button></div><section class="stack pad"></section></div>'
 const area=$('section')
 async function list(){
  const token=++generation
  source=sources.find(s=>s.id===prefs.packPlugin)||sources[0]
  area.innerHTML='<small>Loading sets…</small>'
  try{
   const result=await source.listSets()
   if(token!==generation)return
   if(!result.length)throw Error('No sets available.')
   sets=result;storefront()
  }catch(e){if(token===generation)area.innerHTML=esc(e.message)+'<button data-p="open" class="soft">Retry</button>'}
 }
 function storefront(){
  const set=sets.find(s=>s.id===prefs.setId)||sets[0],price=set.packCost??source.packCost
  area.innerHTML=`<div class="lifePair"><select aria-label="Source" id="plugin">${opts(sources,source.id)}</select><select aria-label="Set" id="sets">${opts(sets,set.id)}</select></div>
   <small>${esc(source.description)}</small><div class="booster"><b class="ripZone">← Swipe seam →</b><h2>${esc(set.name)}</h2><small>${esc(set.cardCount)} cards</small></div>
   <button class="primary" data-p="rip">Open pack · ${price?'◈ '+esc(price):'Free'}</button>`
  $('#plugin').onchange=e=>{prefs.packPlugin=e.target.value;delete prefs.setId;save();list()}
  $('#sets').onchange=e=>{prefs.setId=e.target.value;save();storefront()}
  const pack=$('.booster'),seam=$('.ripZone')
  if(/^#[a-f0-9]{6}$/i.test(source.accent))pack.style.setProperty('--foil',source.accent)
  let start
  seam.onpointerdown=e=>{seam.setPointerCapture(e.pointerId);start=e.clientX}
  seam.onpointermove=e=>{
   if(start==null)return
   const p=Math.min(1,Math.abs(e.clientX-start)/(seam.offsetWidth*.56))
   seam.style.clipPath='inset(0 0 0 '+(100*p)+'%)'
   if(p===1){start=null;rip()}
  }
  seam.onpointercancel=seam.onpointerup=()=>{start=null;seam.style.clipPath=''}
  async function rip(){
   if(busy)return
   if(!Number.isSafeInteger(price)||price<0||price>db.coins)return toast('Check pack price and balance')
   busy=true;pack.classList.add('torn');sound('rip')
   try{
    const [cards]=await Promise.all([source.openPack(set.id),new Promise(r=>setTimeout(r,340))])
    if(!area.isConnected)return
    if(!Array.isArray(cards)||!cards.length||cards.some(c=>!ranks.includes(c.tier)||!c.name))throw Error('Invalid pack')
    hand=cards.map(c=>({...c,source:source.id,uid:c.uid||crypto.randomUUID(),coinValue:Math.max(0,Math.floor(+c.coinValue||0)),locked:false,fav:false}))
    vault.unshift(...hand)
    if(!earn(-price)){vault.splice(0,hand.length);throw Error('Could not save this pack')}
    const high=Math.max(...hand.map(c=>ranks.indexOf(c.tier)))
    finish('packs',high>=2,high+1,hand.filter(x=>ranks.indexOf(x.tier)>=2).length,0)
    index=0;reveal()
   }catch(e){toast(e.message);storefront()}finally{busy=false}
  }
  $('[data-p=rip]').onclick=rip
 }
 function reveal(){
  const c=hand[index]
  if(!c){area.innerHTML='<h2>Saved in Vault</h2><button class="primary" data-p="open">Another pack</button><button class="soft" data-p="vault">View Vault</button>';return}
  area.innerHTML=`<small>${index+1} / ${hand.length} · Swipe to reveal</small><div class="deck"><div class="collectible" data-finish="${esc(c.holo)}">${face(c)}<b>${esc(c.name)}</b><small>${esc(c.rarity)} · ◈ ${c.coinValue}</small></div></div><button class="primary" data-p="next">Next card</button>`
  const el=$('.collectible')
  if(['ultra','grail'].includes(c.tier)){burst(el,40);sound('rare')}else sound('flip')
  let from
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);from=e.clientX}
  el.onpointermove=e=>{
   const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
   el.style.transform=`perspective(650px) rotateY(${(x-.5)*34}deg) rotateX(${(.5-y)*34}deg)`
   el.style.setProperty('--shine',x*100+'%')
  }
  el.onpointerup=e=>{if(Math.abs(e.clientX-from)>48){index++;reveal()}else el.style.transform=''}
  el.onpointercancel=el.onpointerleave=()=>el.style.transform=''
 }
 function shelf(){
  generation++
  area.innerHTML=`<input id="vq" type="search" aria-label="Vault search" placeholder="Search cards or sets" value="${esc(query)}"><div class="lifePair">${[['filter',['All','Favorites','Locked',...ranks]],['order',['Newest','Value','Rarity','Name']]].map(([key,items])=>`<select aria-label="${key}" id="${key}">${opts(items.map(x=>({id:x,name:x})),prefs['vault'+key])}</select>`).join('')}</div><div class="vaultGrid"></div>`
  function draw(){
   const f=$('#filter').value,k=$('#order').value
   const rows=vault.map((x,i)=>({...x,i})).filter(x=>(x.name+' '+x.setName).toLowerCase().includes(query.toLowerCase())&&(f==='All'||x.tier===f||f==='Favorites'&&x.fav||f==='Locked'&&x.locked))
   if(k!=='Newest')rows.sort((a,b)=>k==='Name'?a.name.localeCompare(b.name):k==='Value'?b.coinValue-a.coinValue:ranks.indexOf(b.tier)-ranks.indexOf(a.tier))
   $('.vaultGrid').innerHTML=rows.map(c=>`<div class="vaultItem">${face(c,true)}<b>${esc(c.name)}</b><small>${esc(c.setName)} · ${esc(c.tier)}${Number.isFinite(c.priceUsd)?' · $'+c.priceUsd.toFixed(2):''}</small>
    <div class="actions"><button class="soft" data-v="fav:${c.i}">${c.fav?'♥':'♡'}</button><button class="soft" data-v="locked:${c.i}">${c.locked?'Unlock':'Lock'}</button></div>
    <button class="soft" data-v="sell:${c.i}" ${c.locked?'disabled':''}>Sell · ${c.coinValue}</button></div>`).join('')||'No cards in this view.'
  }
  $('#vq').oninput=e=>{query=e.target.value;draw()}
  for(const id of ['order','filter'])$('#'+id).onchange=e=>{prefs['vault'+id]=e.target.value;save();draw()}
  $('.vaultGrid').onclick=e=>{
   if(!e.target.dataset.v)return
   const [k,i]=e.target.dataset.v.split(':'),c=vault[i]
   if(k==='sell'){
    if(c.locked||!confirm('Sell '+c.name+'?'))return
    vault.splice(i,1);if(!earn(c.coinValue))vault.splice(i,0,c)
   }else{c[k]=!c[k];save()}
   draw()
  };draw()
 }
 root.onclick=e=>{
  if(busy)return
  const k=e.target.dataset.p
  if(k==='vault')shelf()
  if(k==='open')list()
  if(k==='local'){generation++;root.onclick=null;stop=classic(root,true)}
  if(k==='next'){index++;reveal()}
 }
 list()
 return ()=>{generation++;stop?.()}
}
