import {db,prefs,save,vault,today} from './store.js'
import {KEYS} from './config.js'
import {csv} from './widgets/money.js'
const filename='daybreak-backup.json'
export function snapshot(strip=false){
 const profile=structuredClone(db)
 delete profile.settings
 delete profile.preferences.gist
 for(const book of Object.values(profile.library))delete book.downloads
 if(strip){
  delete profile.money
  for(const k of ['money','moneyTab','bucket','chart'])delete profile.preferences[k]
  for(const day of Object.values(profile.life.days)){
   delete day.spends;delete day.free
   for(const k in day.bonus)if(k.startsWith('skipped'))delete day.bonus[k]
  }
 }
 return {version:3,created:new Date().toISOString(),strip,profile,vault}
}
function restore(data){
 const p=data?.profile
 if(!p&&Array.isArray(data?.tasks)&&Array.isArray(data.teams)&&data.water&&data.notes){
  if(confirm('Restore this older planner backup?')){
   for(const k of ['name','tasks','notes','water','goal','queue','teams'])if(data[k]!=null)db[k]=data[k]
   save();location.reload()
  }
  return
 }
 if(data.version!==3||!p?.life?.days||!p.preferences||!p.library||!Array.isArray(p.tasks)||!Number.isFinite(p.coins)||!data.vault?.collections)throw Error('Invalid Daybreak backup.')
 if(!confirm('Replace your Daybreak profile with this trusted backup? Downloaded chapters stay on this device.'))return
 for(const [id,b] of Object.entries(db.library))if(b.downloads?.length)(p.library[id]??={...b,bookmarked:false}).downloads=b.downloads
 if(data.strip){
  p.money=db.money;p.preferences.money=prefs.money
  for(const [date,d] of Object.entries(db.life.days)){
   const dest=p.life.days[date]??={}
   dest.spends=d.spends;dest.free=d.free
  }
 }
 p.preferences.gist=prefs.gist
 const prev=localStorage.getItem(KEYS.pack)
 try{localStorage.setItem(KEYS.pack,JSON.stringify(data.vault));localStorage.setItem(KEYS.app,JSON.stringify(p))}
 catch(e){if(prev)localStorage.setItem(KEYS.pack,prev);else localStorage.removeItem(KEYS.pack);throw e}
 location.reload()
}
const encode=b=>{let s='';for(const v of new Uint8Array(b))s+=String.fromCharCode(v);return btoa(s)}
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
export async function secure(value,password,read=false){
 if(password.length<10)throw Error('Use a backup passphrase of at least 10 characters.')
 const utf=new TextEncoder()
 const salt=read?decode(value.salt):crypto.getRandomValues(new Uint8Array(16))
 const iv=read?decode(value.iv):crypto.getRandomValues(new Uint8Array(12))
 const material=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const opts={name:'AES-GCM',iv}
 if(read)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(opts,key,decode(value.ciphertext))))
 return {salt:encode(salt),iv:encode(iv),ciphertext:encode(await crypto.subtle.encrypt(opts,key,utf.encode(JSON.stringify(value))))}
}
// Local, binary transfer for moving between iPhone Home Screen installations.
// Kept outside Gist sync. Only the tables listed here can be read or written.
const transferStores=[
 ['daybreak_roms','catalog','files'],
 ['daybreak_rom_states','states'],
 ['daybreak.studio.images','photos'],
 ['pack-studio-files','cards'],
 ['daybreak_offline_manga','chapters'],
 ['daybreak.offline.reader','chapters']
]
const transferError=()=>{throw Error('Invalid or incomplete Daybreak file. Export a new copy on the original device.')}
function transferDB([name,...tables]){
 return new Promise((resolve,reject)=>{
   const r=indexedDB.open(name,1)
   r.onupgradeneeded=()=>{for(const t of tables)r.result.createObjectStore(t,t==='cards'?{keyPath:'id'}:undefined)}
   r.onsuccess=()=>resolve(r.result)
   r.onerror=()=>reject(r.error)
   r.onblocked=()=>reject(Error('Close other Daybreak windows first.'))
 })
}
async function transferTx(spec,mode,fn){
 const handle=await transferDB(spec)
 try{
  await new Promise((resolve,reject)=>{
   const tx=handle.transaction(spec.slice(1),mode)
   tx.oncomplete=resolve
   tx.onabort=()=>reject(tx.error||Error('Storage operation stopped.'))
   try{fn(tx)}catch(err){tx.abort();reject(err)}
  })
 }finally{handle.close()}
}
async function transferDigest(blob){
 const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function buildTransfer(data,includePages=false,report=()=>{}){
 const rows=[],parts=[],hashes=[]
 const specs=transferStores.slice(0,includePages?6:4)
 for(const [idx,spec] of specs.entries()){
  report('Collecting '+spec[1]+'…')
  await transferTx(spec,'readonly',tx=>{
   for(const name of spec.slice(1)){
    const q=tx.objectStore(name).openCursor()
    q.onsuccess=()=>{
     const c=q.result
     if(!c)return
     rows.push([idx,name,c.key,c.value])
     c.continue()
    }
   }
  })
 }
 const records=JSON.stringify(rows,(_,value)=>{
  if(!(value instanceof Blob))return value
  const i=parts.push(value)-1
  return {$daybreakBlob:i,type:value.type,size:value.size}
 })
 // Hash in bounded chunks. No base64 expansion, even for large offline chapters.
 const payload=new Blob(parts)
 for(let i=0;i<payload.size;i+=4194304){
  report('Verifying '+Math.round(100*i/payload.size)+'%')
  hashes.push(await transferDigest(payload.slice(i,i+4194304)))
 }
 const manifest=new Blob([JSON.stringify({version:1,data,records,hashes})])
 if(manifest.size>32*1024*1024)throw Error('Too much metadata. Try excluding downloaded chapters.')
 const tail='DAYBREAK1'+String(manifest.size).padStart(8,'0')+await transferDigest(manifest)
 return new Blob([payload,manifest,tail],{type:'application/octet-stream'})
}
export async function readTransfer(file,report=()=>{}){
 if(file.size<81)transferError()
 const tail=await file.slice(-81).text()
 if(!/^DAYBREAK1\d{8}[0-9a-f]{64}$/.test(tail))transferError()
 const bytes=Number(tail.slice(9,17)),end=file.size-81-bytes
 if(end<0||bytes>32*1024*1024)transferError()
 const manifest=file.slice(end,-81)
 if(await transferDigest(manifest)!==tail.slice(17))transferError()
 const {version,data,records,hashes}=JSON.parse(await manifest.text())
 if(version!==1||data?.version!==3||!data.profile?.life?.days||!data.profile.preferences||
   !data.profile.library||!Array.isArray(data.profile.tasks)||!Number.isFinite(data.profile.coins)||
   !data.vault?.collections||!Array.isArray(hashes)||hashes.length!==Math.ceil(end/4194304))transferError()
 for(let i=0;i<end;i+=4194304){
  report('Checking file · '+Math.round(i*100/end)+'%')
  if(await transferDigest(file.slice(i,Math.min(i+4194304,end)))!==hashes[i/4194304])transferError()
 }
 let offset=0,blobIndex=0
 const rows=JSON.parse(records,(key,v)=>{
  if(!v||typeof v!=='object'||!Object.hasOwn(v,'$daybreakBlob'))return v
  if(v.$daybreakBlob!==blobIndex++||!Number.isSafeInteger(v.size)||v.size<0||offset+v.size>end||typeof v.type!=='string')transferError()
  const start=offset
  offset+=v.size
  return file.slice(start,offset,v.type)
 })
 if(offset!==end||!Array.isArray(rows))transferError()
 const seen=new Set()
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==4)transferError()
  const [idx,table,key,value]=row,spec=transferStores[idx],code=JSON.stringify([idx,table,key])
  if(!Number.isInteger(idx)||!spec?.slice(1).includes(table)||typeof key!=='string'||seen.has(code)||!value)transferError()
  if(['cards','catalog'].includes(table)&&value.id!==key)transferError()
  if(table==='states'&&(!(value.state instanceof Blob)||key!==value.id+':'+value.slot))transferError()
  if(['photos','files'].includes(table)&&!(value instanceof Blob))transferError()
  if(table==='chapters'&&(!Array.isArray(value)||value.some(p=>!(p instanceof Blob))))transferError()
  seen.add(code)
 }
 return {data,rows}
}
export async function installTransfer({data,rows}){
 const completed=[],previous=new Map()
 try{
  for(const [idx,spec] of transferStores.entries()){
   const group=rows.filter(row=>row[0]===idx)
   if(!group.length)continue
   await transferTx(spec,'readwrite',tx=>{
    for(const [,name,key,v] of group){
     const store=tx.objectStore(name)
     if(store.keyPath)store.add(v)
     else store.add(v,key)
    }
   })
   completed.push([spec,group])
  }
  for(const [k,v] of [[KEYS.pack,data.vault],[KEYS.app,data.profile]]){
   previous.set(k,localStorage.getItem(k))
   localStorage.setItem(k,JSON.stringify(v))
  }
 }catch(err){
  for(const [k,v] of previous){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
  for(const [spec,group] of completed.reverse())await transferTx(spec,'readwrite',tx=>{
   for(const [,name,key] of group)tx.objectStore(name).delete(key)
  })
  if(err.name==='ConstraintError')throw Error('These files already exist. Restore into a fresh Daybreak installation to avoid overwriting local saves.')
  throw err
 }
}
function transferUI(root){
 const panel=document.createElement('details')
 panel.innerHTML=`<summary>Move Daybreak to a new address</summary><div class="stack">
 <small>Use this on the old installation first. Keep your transfer file private. It includes your profile, money logs, Retro Vault games and saves, card scans and Studio photos. It stays on this device until you choose a destination. API keys stay behind.</small>
 <label><input type="checkbox"> Include downloaded manga (larger file)</label>
 <button type="button" class="soft">Prepare transfer</button>
 <a hidden download="Daybreak-${today()}.daybreak" class="primary">Save transfer to Files</a>
 <label>Restore on the new installation<input type="file"></label>
 <output aria-live="polite"></output></div>`
 root.append(panel)
 const [pages,input]=panel.querySelectorAll('input'),button=panel.querySelector('button'),link=panel.querySelector('a'),out=panel.querySelector('output')
 const report=s=>out.textContent=s
 function clear(){if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);link.removeAttribute('href');link.hidden=true}
 root.closest('dialog').addEventListener('close',clear,{once:true})
 pages.onchange=clear
 async function run(body){
  clear()
  input.disabled=button.disabled=pages.disabled=true
  try{await body()}catch(err){report(err.message||'Transfer failed. Keep your original installation.')}
  finally{input.disabled=button.disabled=pages.disabled=false;input.value=''}
 }
 button.onclick=()=>run(async()=>{
  const data=snapshot()
  if(pages.checked)for(const [id,book] of Object.entries(data.profile.library))book.downloads=db.library[id].downloads
  const file=await buildTransfer(data,pages.checked,report)
  if(!panel.isConnected||!panel.closest('dialog[open]'))return
  link.href=URL.createObjectURL(file)
  link.hidden=false
  report('Ready · '+(file.size/1048576).toFixed(2)+' MB. Save to Files, then restore on the new installation.')
 })
 input.onchange=()=>{
  const file=input.files[0]
  if(!file)return
  run(async()=>{
   const result=await readTransfer(file,report)
   const count=name=>result.rows.filter(r=>r[1]===name).length
   if(!confirm('Restore your own file from '+new Date(result.data.created).toLocaleDateString()+'? This replaces the profile and card vault here. Includes '+count('catalog')+' games and '+count('states')+' saves. Existing local files will not be overwritten.'))return report('Cancelled.')
   report('Restoring…')
   await installTransfer(result)
   location.reload()
  })
 }
}
export function backupUI(root){
 root.innerHTML=`<h3>Backup &amp; sync</h3><small>Local JSON contains personal data. Photos, downloaded pages, API keys and tokens stay here. Import only your own exports.</small>
 <label><input type="checkbox" id="strip"> Strip Money Data</label>
 <button type="button" class="soft" id="exportAll">Export JSON</button><button type="button" class="soft" id="exportExpenses">Export expenses CSV</button>
 <label>Restore JSON<input type="file" id="importAll" accept=".json"></label>
 <details><summary>Encrypted GitHub Gist</summary><div class="stack"><small>Secret Gists are unlisted. Your full backup, including Money, is encrypted before upload. Keep your passphrase. Credentials last only until you close Settings.</small>
 <label>Fine-grained token · Gists read/write<input type="password" autocomplete="off" id="pat"></label>
 <label>Backup passphrase<input id="passphrase" type="password" autocomplete="new-password"></label>
 <label>Gist ID · blank creates a new backup<input id="gist" autocapitalize="off"></label>
 <button type="button" class="soft" data-sync="push">Back up to GitHub</button><button type="button" class="soft" data-sync="pull">Restore from GitHub</button></div></details><output></output>`
 const get=id=>root.querySelector('#'+id),note=root.querySelector('output')
 transferUI(root)
 get('gist').value=prefs.gist||''
 root.closest('dialog').addEventListener('close',()=>{get('pat').value=get('passphrase').value=''},{once:true})
 const status=()=>note.textContent=prefs.synced?'Last synced '+new Date(prefs.synced).toLocaleString():''
 status()
 get('exportExpenses').onclick=csv
 get('exportAll').onclick=()=>{
  const a=document.createElement('a');a.download='Daybreak-'+today()+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot(get('strip').checked))],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 get('importAll').onchange=async e=>{try{restore(JSON.parse(await e.target.files[0].text()))}catch(err){note.textContent=err.message}}
 const buttons=root.querySelectorAll('[data-sync]')
 buttons.forEach(b=>b.onclick=async()=>{
  buttons.forEach(x=>x.disabled=true)
  try{
   const id=get('gist').value.trim(),token=get('pat').value.trim(),pass=get('passphrase').value
   if(!token||id&&!/^[a-f0-9]+$/i.test(id))throw Error('Check your token and Gist ID.')
   note.textContent='Syncing…'
   async function request(method='GET',body){
    const r=await fetch('https://api.github.com/gists'+(id?'/'+id:''),{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(30000)})
    if(!r.ok)throw Error('GitHub HTTP '+r.status)
    return r.json()
   }
   const existing=id?await request():null
   if(existing&&(existing.public||!existing.files[filename]))throw Error('Choose a secret Daybreak Gist.')
   if(b.dataset.sync==='pull'){
    if(!existing)throw Error('Enter the Gist ID first.')
    const f=existing.files[filename]
    const content=f.truncated?await (await fetch(f.raw_url,{referrerPolicy:'no-referrer'})).text():f.content
    const data=await secure(JSON.parse(content),pass,true)
    data.profile.preferences.synced=Date.now();prefs.gist=id;restore(data);return
   }
   const content=JSON.stringify(await secure(snapshot(),pass))
   const result=await request(id?'PATCH':'POST',{...(!id?{public:false}:{}),files:{[filename]:{content}}})
   prefs.gist=get('gist').value=result.id;prefs.synced=Date.now();save();status()
  }catch(e){note.textContent=e.message||'Check your passphrase.'}finally{buttons.forEach(x=>x.disabled=false)}
 })
}
