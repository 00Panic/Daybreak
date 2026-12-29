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
