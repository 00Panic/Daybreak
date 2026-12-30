import {prefs,save} from '../store.js'
import {esc,ico} from '../ui.js'

const systems={
  nes:['NES','fceumm'],fds:['FDS','fceumm'],sfc:['SNES','snes9x'],smc:['SNES','snes9x'],
  gb:['GB','mgba'],gbc:['GBC','mgba'],gba:['GBA','mgba'],
  md:['GEN','genesis_plus_gx'],gen:['GEN','genesis_plus_gx'],bin:['GEN','genesis_plus_gx']
}
export const formats=Object.keys(systems).map(k=>'.'+k).join(',')
export function detect(name){
  const ext=name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1]
  if(!Object.hasOwn(systems,ext))throw Error('Unsupported extension')
  const [system,core]=systems[ext]
  return {system,core,ext}
}
const ROMS='daybreak_roms',STATES='daybreak_rom_states'
const opened=new Map()
function connect(name){
  if(!opened.has(name)){
    const promise=new Promise((resolve,reject)=>{
      const r=indexedDB.open(name,1)
      r.onupgradeneeded=()=>{
        for(const s of name===ROMS?['catalog','files']:['states'])r.result.createObjectStore(s)
      }
      r.onsuccess=()=>{
        r.result.onversionchange=()=>{r.result.close();opened.delete(name)}
        resolve(r.result)
      }
      r.onerror=()=>reject(r.error)
      r.onblocked=()=>reject(Error('Close other Daybreak windows and retry.'))
    })
    opened.set(name,promise)
    promise.catch(()=>opened.delete(name))
  }
  return opened.get(name)
}
async function transaction(name,stores,mode,run){
  const db=await connect(name)
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,mode)
    const req=run(...stores.map(s=>tx.objectStore(s)))
    tx.oncomplete=()=>resolve(req?.result)
    tx.onabort=()=>reject(tx.error||Error('Storage request failed'))
  })
}
const get=(table,key)=>transaction(ROMS,[table],'readonly',s=>s.get(key))
const patch=(id,delta)=>transaction(ROMS,['catalog'],'readwrite',s=>{
  const r=s.get(id)
  r.onsuccess=()=>{if(r.result)s.put({...r.result,...delta},id)}
})
const stateKey=(id,slot)=>id+':'+slot
export const getState=(id,slot)=>transaction(STATES,['states'],'readonly',s=>s.get(stateKey(id,slot)))
export function putState(id,slot,state,thumbnail){
  if(![1,2,3,'sram'].includes(slot)||!(state instanceof Blob&&state.size))throw Error('Empty or invalid save')
  const row={id,slot,state,thumbnail,time:Date.now(),size:state.size+(thumbnail?.size||0)}
  return transaction(STATES,['states'],'readwrite',s=>s.put(row,stateKey(id,slot)))
}
export const catalog=()=>transaction(ROMS,['catalog'],'readonly',s=>s.getAll())
export async function usedBytes(rows){
  let total=rows.reduce((sum,r)=>sum+r.size+(r.cover?.size||0)+(r.bios?.size||0),0)
  await transaction(STATES,['states'],'readonly',s=>{
    const q=s.openCursor()
    q.onsuccess=()=>{if(q.result){total+=q.result.value.size;q.result.continue()}}
  })
  return total
}
export const formatBytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
export async function importFile(file){
  const info=detect(file.name)
  if(!file.size)throw Error('Empty file')
  const blob=new Blob([await file.arrayBuffer()],{type:'application/octet-stream'})
  const id='rom-'+crypto.randomUUID()
  const title=file.name.replace(/\.[^.]+$/,'').replaceAll('_',' ').trim().slice(0,100)||info.system
  const item={id,title,...info,added:Date.now(),lastPlayed:0,size:blob.size}
  await transaction(ROMS,['catalog','files'],'readwrite',(a,b)=>{a.add(item,id);b.add(blob,id)})
  return item
}
export async function removeGame(id){
  await transaction(STATES,['states'],'readwrite',s=>{
    for(const slot of ['sram',1,2,3])s.delete(stateKey(id,slot))
  })
  await transaction(ROMS,['catalog','files'],'readwrite',(a,b)=>{a.delete(id);b.delete(id)})
}
export const reason=e=>e?.name==='QuotaExceededError'?'Storage full. Free some space and retry.':e?.message||'Storage unavailable.'
export const extraKeys=tag=>tag==='GBA'?['l','r']:tag==='SNES'||tag==='GEN'?['x','y','l','r']:[]
export function dpad(x,y){
  const out=[]
  if(Math.hypot(x,y)<.19)return out
  if(Math.abs(x)>.42*Math.abs(y))out.push(x>0?'right':'left')
  if(Math.abs(y)>.42*Math.abs(x))out.push(y>0?'down':'up')
  return out
}
// Each input owns its keys. Overlapping sources cannot release each other.
export function keyMixer(send){
  const sources=new Map(),turbo=new Set()
  let active=new Set(),on=true
  function update(){
    const keys=new Set()
    for(const group of sources.values())for(const key of group)if(on||!turbo.has(key))keys.add(key)
    for(const k of active)if(!keys.has(k))send(k,false)
    for(const k of keys)if(!active.has(k))send(k,true)
    active=keys
  }
  return {
    set(id,keys){if(keys.length)sources.set(id,keys);else sources.delete(id);update()},
    toggle(k){if(turbo.has(k))turbo.delete(k);else turbo.add(k);update();return turbo.has(k)},
    tick(){if(turbo.size){on=!on;update()}},
    clear(){sources.clear();on=true;update()}
  }
}
function controls(root,system,send,signal){
  const allowed=new Set(['left','up','down','right','start','select','a','b',...extraKeys(system)])
  const buttons=[...root.querySelectorAll('[data-pad]')]
  const inputs=keyMixer((key,down)=>{
    send(key,down)
    for(const b of buttons)if(b.dataset.pad===key)b.classList.toggle('held',down)
  })
  const cross=root.querySelector('.rv-cross'),pad=root.querySelector('.rv-pad')
  const touches=new Set()
  let active=false,frame,previous=''
  const clear=()=>{inputs.clear();touches.clear();previous=''}
  const release=e=>{touches.delete(e.pointerId);inputs.set(e.pointerId,[])}
  function move(e){
    if(!active||!touches.has(e.pointerId))return
    const {clientX:x,clientY:y}=e
    const r=cross.getBoundingClientRect()
    const u=2*(x-r.left)/r.width-1,v=2*(y-r.top)/r.height-1
    const key=document.elementFromPoint(x,y)?.closest('[data-pad]')?.dataset.pad
    inputs.set(e.pointerId,Math.max(Math.abs(u),Math.abs(v))<=1?dpad(u,v):allowed.has(key)?[key]:[])
  }
  pad.addEventListener('pointerdown',e=>{
    if(!active||!e.target.closest('.rv-cross,[data-pad],.rv-face'))return
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    touches.add(e.pointerId);move(e)
  },{signal})
  pad.addEventListener('pointermove',move,{signal})
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,release,{signal})
  pad.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
  for(const b of root.querySelectorAll('[data-turbo]'))b.onclick=()=>{
    b.setAttribute('aria-pressed',inputs.toggle(b.dataset.turbo))
  }
  const tick=setInterval(()=>{if(active)inputs.tick()},68)
  const map=['b','a','y','x','l','r',null,null,'select','start',null,null,'up','down','left','right']
  function poll(){
    if(!active)return
    const keys=new Set()
    try{
      for(const gp of navigator.getGamepads?.()||[]){
        if(!gp?.connected)continue
        map.forEach((k,i)=>{if(allowed.has(k)&&gp.buttons[i]?.pressed)keys.add(k)})
        const [x,y]=gp.axes
        if(Math.hypot(x,y)>.48)dpad(x,y).forEach(k=>keys.add(k))
      }
    }catch{}
    const stamp=[...keys].join(',')
    if(stamp!==previous){inputs.set('controller',[...keys]);previous=stamp}
    frame=requestAnimationFrame(poll)
  }
  window.addEventListener('blur',clear,{signal})
  function enabled(value){
    if(value===active)return
    active=value
    if(active)poll()
    else{cancelAnimationFrame(frame);clear()}
  }
  signal.addEventListener('abort',()=>{enabled(false);clearInterval(tick)})
  return enabled
}

function dialog(title,label=''){
  const d=document.createElement('dialog')
  d.className='rv-sheet'
  d.setAttribute('aria-label',title)
  d.innerHTML=`<div class="rv-line"><div><small>${esc(label)}</small><h2>${esc(title)}</h2></div><button aria-label="Close" class="rv-close">${ico('close')}</button></div>`
  d.querySelector('button').onclick=()=>d.close()
  d.addEventListener('close',()=>d.remove(),{once:true})
  document.body.append(d)
  return d
}
export async function editGame(item,hooks){
  const d=dialog('Game details',item.system+' · '+formatBytes(item.size))
  const form=document.createElement('form')
  form.innerHTML=`<label>Title<input name="title" type="text" required maxlength="100" value="${esc(item.title)}"></label>
  <label>${item.cover?'Replace cover':'Add a cover'}<input name="photo" type="file" accept="image/*"></label>
  ${item.cover?'<label><input type="checkbox" name="remove"> Remove current cover</label>':''}
  ${item.ext==='fds'?`<label>Disk System BIOS · disksys.rom ${item.bios?'(installed)':''}<input name="bios" type="file" accept=".rom,.bin"></label>`:''}
  <label><input type="checkbox" name="star" ${hooks.favorite(item.id)?'checked':''}> Favorite</label>
  <p>Last played · ${item.lastPlayed?new Date(item.lastPlayed).toLocaleString():'Never'}</p>
  <output role="status"></output><button class="rv-go">Save changes</button>
  <button type="button" class="rv-delete">Delete game and saves</button>`
  d.append(form)
  const report=e=>form.querySelector('output').textContent=reason(e)
  form.onsubmit=async e=>{
    e.preventDefault()
    const a=form.elements, title=a.namedItem('title').value.trim()
    if(!title)return report(Error('Enter a title.'))
    const change={title}
    const photo=a.photo.files[0],bios=a.bios?.files[0]
    try{
      if(a.remove?.checked)change.cover=null
      if(photo){
        if(!/^image\/(jpeg|png|webp|avif|gif|heic|heif)$/i.test(photo.type))throw Error('Choose a photo in a supported format.')
        const url=URL.createObjectURL(photo)
        try{
          const img=new Image()
          img.src=url;await img.decode()
          const c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(img.width,img.height))
          c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale))
          c.getContext('2d').drawImage(img,0,0,c.width,c.height)
          change.cover=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.88))
          if(!change.cover)throw Error('Try another photo.')
        }finally{URL.revokeObjectURL(url)}
      }
      if(bios){
        if(bios.size!==8192)throw Error('Choose your own 8 KB disksys.rom file.')
        change.bios=new Blob([await bios.arrayBuffer()])
      }
      await patch(item.id,change)
      hooks.setFavorite(item.id,a.star.checked)
      d.close()
      hooks.reload()
    }catch(e){report(e)}
  }
  form.querySelector('.rv-delete').onclick=async()=>{
    if(!confirm('Delete “'+item.title+'”, its cover, battery save and all three slots from this device?'))return
    try{await removeGame(item.id);hooks.forget(item.id);d.close();hooks.reload()}catch(e){report(e)}
  }
  d.showModal()
}
const paths={
  pause:'M8 5v14M16 5v14',resume:'M6 4v16l13-8z',restart:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  file:'M4 4h12l4 4v12H4zM8 4v6h7V4M8 20v-6h8v6',
  muted:'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
  audio:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  rotate:'M2 7h20v11H2zM9 10h6v5H9z',exit:'M10 5l-7 7 7 7M3 12h18'
}
const symbol=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2"><path d="${paths[id]}"/></svg>`
const keyButton=k=>`<button data-pad="${k}" aria-label="${k}">${k.toUpperCase()}</button>`
const tool=(id,label)=>`<button data-tool="${id}" aria-label="${label}" title="${label}">${symbol(id)}<span>${label}</span></button>`
function playerMarkup(item){
  const extra=extraKeys(item.system)
  return `<div class="rv-tools">${tool('exit','Exit')}${tool('pause','Pause')}${tool('restart','Restart')}${tool('file','Saves')}${tool('muted','Sound')}${tool('rotate','Layout')}</div>
  <div class="rv-panel"><div class="rv-glass"></div><div class="rv-note" role="status">Opening local file…</div><button class="rv-retry" hidden>Retry</button></div>
  <div class="rv-pad">
    <div class="rv-shoulders">${extra.includes('l')?keyButton('l'):''}
     <button data-turbo="b" aria-pressed="false">Turbo B</button><button data-turbo="a" aria-pressed="false">Turbo A</button>
     ${extra.includes('r')?keyButton('r'):''}</div>
    <div class="rv-cross" role="group" aria-label="Directional pad">${['up','left','right','down'].map(keyButton).join('')}<i></i></div>
    <div class="rv-face ${extra.includes('x')?'rv-four':''}">${extra.includes('x')?keyButton('x')+keyButton('y'):''}${keyButton('b')+keyButton('a')}</div>
    <div class="rv-center">${keyButton('select')+keyButton('start')}</div>
  </div>`
}
export async function openGame(item,hooks){
  if(item.ext==='fds'&&!item.bios){editGame(item,hooks);return}
  const root=document.createElement('dialog')
  root.id='retroPlay'
  root.setAttribute('aria-label',item.title)
  root.innerHTML=playerMarkup(item)
  document.body.append(root);root.showModal()
  const $=s=>root.querySelector(s),btn=k=>$('[data-tool="'+k+'"]')
  const note=$('.rv-note'),retry=$('.rv-retry'),glass=$('.rv-glass')
  const life=new AbortController(),{signal}=life
  let pipe,frame,sequence=0,ready=false,paused=false,busy=false,leaving=false,started=false
  let blob,muted=prefs.retroMuted!==false,watch,backup,pendingState
  const requests=new Map()
  const enable=controls(root,item.system,(key,down)=>pipe?.postMessage({command:'press',value:{key,down}}),signal)
  const status=t=>{note.textContent=t}
  const describe=()=>status(item.system+'  ·  '+item.title)
  const request=(command,value,ms=6000)=>new Promise((resolve,reject)=>{
    if(!pipe)return reject(Error('Player not connected.'))
    const id=++sequence
    const timer=setTimeout(()=>{requests.delete(id);reject(Error('Operation timed out.'))},ms)
    requests.set(id,{resolve,reject,timer})
    pipe.postMessage({id,command,value})
  })
  const update=()=>{
    for(const key of ['file','restart','pause'])btn(key).disabled=!ready||busy
    btn('exit').disabled=busy||leaving
    btn('muted').disabled=busy||!ready
    btn('pause').innerHTML=symbol(paused?'resume':'pause')+'<span>'+(paused?'Resume':'Pause')+'</span>'
    btn('pause').setAttribute('aria-label',btn('pause').title=paused?'Resume':'Pause')
    btn('muted').innerHTML=symbol(muted?'muted':'audio')+'<span>'+(muted?'Muted':'Sound')+'</span>'
    btn('muted').setAttribute('aria-label',btn('muted').title=muted?'Enable audio':'Mute audio')
    enable(ready&&!paused&&!busy&&!leaving)
  }
  async function pause(value){
    paused=value;update()
    await request(value?'pause':'resume')
    if(value)status('Paused · '+item.title);else describe()
  }
  async function battery(){
    if(!ready||backup)return backup
    backup=(async()=>{
      let data
      // Non-battery cartridges do not emit a .srm file.
      try{data=await request('sram',null,1200)}catch{return}
      if(data?.size)await putState(item.id,'sram',data)
    })().finally(()=>{backup=null})
    return backup
  }
  async function stop(){
    clearTimeout(watch);enable(false)
    if(ready)try{await battery()}catch{status('Could not write battery save. Check storage.')}
    ready=false
    if(pipe){
      try{await request('exit',null,1500)}catch{}
      pipe.close();pipe=null
    }
    frame?.remove()
    for(const r of requests.values()){clearTimeout(r.timer);r.reject(Error('Player closed.'))}
    requests.clear()
  }
  async function leave(){
    if(leaving||busy)return
    leaving=true;update();status('Closing game…')
    life.abort()
    await stop()
    root.close();root.remove()
    hooks.reload()
  }
  btn('exit').onclick=leave
  root.oncancel=e=>{e.preventDefault();leave()}
  function fail(text){
    clearTimeout(watch);ready=false;update()
    status(text);retry.hidden=false
    if(frame)frame.hidden=true
  }
  function receive({data:m}){
    if(m.id){
      const r=requests.get(m.id)
      if(r){clearTimeout(r.timer);requests.delete(m.id);if(m.error)r.reject(Error(m.error));else r.resolve(m.result)}
      return
    }
    if(leaving)return
    if(m.event==='failure')return fail(m.data)
    clearTimeout(watch)
    if(m.event==='ready')describe()
    if(m.event==='starting'){
      status('Loading '+item.core+'…')
      watch=setTimeout(()=>fail('The core took too long. Check your connection or file.'),60000)
    }
    if(m.event==='playing'){
      if(!retry.hidden)return
      ready=true;paused=false;pendingState=null
      describe();update()
      if(!started){
        started=true
        hooks.played(item.id)
        patch(item.id,{lastPlayed:Date.now()}).catch(e=>status(reason(e)))
      }
      if(document.hidden)pause(true).catch(e=>status(reason(e)))
    }
  }
  async function boot(){
    retry.hidden=true;update()
    status('Preparing local game…')
    try{
      blob??=await get('files',item.id)
      if(!(blob instanceof Blob))throw Error('Game file missing. Reimport it from Files.')
      const sram=(await getState(item.id,'sram'))?.state
      if(leaving)return
      const channel=new MessageChannel()
      pipe=channel.port1;pipe.onmessage=receive
      const f=frame=document.createElement('iframe')
      f.title='Retro Vault screen'
      f.setAttribute('sandbox','allow-scripts')
      f.allow='autoplay'
      f.onload=()=>{
        f.onload=null
        if(f!==frame||leaving)return
        f.contentWindow.postMessage({core:item.core,tag:item.system,fileName:'game.'+item.ext,blob,bios:item.bios,sram,muted,state:pendingState},'*',[channel.port2])
      }
      watch=setTimeout(()=>fail('Player unavailable. Connect to the internet and retry.'),35000)
      f.src='./retro.html'
      glass.replaceChildren(f)
    }catch(e){fail(reason(e))}
  }
  retry.onclick=async()=>{retry.hidden=true;await stop();await boot()}
  async function operation(fn){
    if(!ready||busy||leaving)return
    busy=true;update()
    try{await fn()}catch(e){status(reason(e))}finally{busy=false;update()}
  }
  btn('pause').onclick=()=>operation(()=>pause(!paused))
  btn('restart').onclick=()=>operation(async()=>{
    if(confirm('Restart this game? Unsaved progress will be lost.')){
      await request('restart');paused=false;describe()
    }
  })
  btn('muted').onclick=()=>operation(async()=>{
    // A genuinely muted boot has no audio driver. Switch drivers by carrying
    // the current state into a fresh instance, never running both at once.
    status('Keeping your place…')
    if(!paused)await pause(true)
    pendingState=(await request('save')).state
    if(!pendingState?.size)throw Error('Could not preserve your place. Sound unchanged.')
    await stop()
    prefs.retroMuted=muted=!muted;save()
    await boot()
  })
  const layout=()=>{
    root.classList.toggle('rv-wide',prefs.retroWide!==false)
    btn('rotate').setAttribute('aria-pressed',prefs.retroWide!==false)
  }
  btn('rotate').onclick=()=>{
    prefs.retroWide=prefs.retroWide===false;save();layout()
    status(prefs.retroWide?'Rotate phone for edge controls':'Stacked controls')
  }
  layout()
  btn('file').onclick=()=>operation(async()=>{
    const wasPaused=paused
    const rows=await Promise.all([1,2,3].map(k=>getState(item.id,k)))
    if(!paused)await pause(true)
    const d=dialog('Save states',item.title)
    const links=[]
    for(let i=0;i<3;i++){
      const row=rows[i],line=document.createElement('div')
      line.className='rv-slot'
      if(row?.thumbnail)links.push(URL.createObjectURL(row.thumbnail))
      line.innerHTML=`${row?.thumbnail?`<img src="${links.at(-1)}" alt="">`:''}<div><b>Slot ${i+1}</b><small>${row?new Date(row.time).toLocaleString():'Empty'}</small></div><button>Save</button><button ${row?'':'disabled'}>Load</button>`
      const [store,load]=line.querySelectorAll('button')
      store.onclick=()=>{
        if(row&&!confirm('Replace slot '+(i+1)+'?'))return
        choose({slot:i+1})
      }
      load.onclick=()=>choose({state:row.state})
      d.append(line)
    }
    let command
    function choose(choice){command=choice;d.close()}
    d.showModal()
    await new Promise(resolve=>d.addEventListener('close',resolve,{once:true}))
    links.forEach(url=>URL.revokeObjectURL(url))
    try{
      if(command?.state){await request('load',command.state)}
      if(command?.slot){
        status('Saving slot '+command.slot+'…')
        const {state,thumbnail}=await request('save')
        await putState(item.id,command.slot,state,thumbnail)
      }
    }finally{if(!wasPaused&&!document.hidden)await pause(false)}
    if(command)status((command.slot?'Saved · Slot '+command.slot:'State loaded')+(paused?' · Paused':''))
  })
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden||!ready||busy)return
    if(!paused)pause(true).catch(e=>status(reason(e)))
    battery().catch(e=>status(reason(e)))
  },{signal})
  window.addEventListener('open-day',leave,{signal})
  window.addEventListener('pagehide',()=>{if(ready)battery().catch(()=>{})},{signal})
  await boot()
}
