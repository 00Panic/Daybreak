// Small metadata lives with the shelf. Page bytes use IndexedDB.
import {shelfKey} from './api/sources/index.js'
import {db,save} from './store.js'
const pools={}
async function pages(op,key,blobs,name="daybreak_offline_manga"){
  const storage=await(pools[name]??=new Promise((resolve,reject)=>{
    const r=indexedDB.open(name,1)
    r.onupgradeneeded=()=>r.result.createObjectStore('chapters')
    r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
  }))
  return new Promise((resolve,reject)=>{
    const tx=storage.transaction('chapters',op==='get'?'readonly':'readwrite'),table=tx.objectStore('chapters')
    const r=op==='put'?table.put(blobs,key):table[op](key)
    tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
  })
}
const key=(s,id)=>JSON.stringify([shelfKey(s),id])
export async function storeChapter(s,c,urls,progress){
  if(!urls.length)throw Error('No pages returned')
  const blobs=[]
  for(const url of urls){
    const r=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)})
    if(!r.ok)throw Error('HTTP '+r.status)
    const blob=await r.blob()
    if(!blob.type.startsWith('image/'))throw Error('Page image unavailable')
    blobs.push(blob);progress(blobs.length)
  }
  await pages('put',key(s,c.id),blobs)
  const id=shelfKey(s),record=db.library[id]??={...s,read:[],bookmarked:false}
  record.downloads??=[]
  record.downloads=record.downloads.filter(x=>x.id!==c.id).concat([{...c,bytes:blobs.reduce((n,b)=>n+b.size,0),pages:urls.length,releases:[{...c,releases:undefined,pages:urls.length}]}])
  if(!save())throw Error('Storage full')
}
export async function removeChapter(s,c){
  await pages('delete',key(s,c.id))
  if(!c.bytes)await pages('delete',key(s,c.id),null,'daybreak.offline.reader')
  const id=shelfKey(s),record=db.library[id]
  record.downloads=record.downloads.filter(x=>x.id!==c.id)
  if(!record.downloads.length&&!record.bookmarked&&!record.lastChapter)delete db.library[id]
  save()
}
export async function readOffline(s,id){
  const k=key(s,id)
  let blobs=await pages('get',k)
  if(!blobs){
    blobs=await pages('get',k,null,'daybreak.offline.reader')
    if(blobs)try{
      await pages('put',k,blobs)
      await pages('delete',k,null,'daybreak.offline.reader')
      const c=db.library[shelfKey(s)]?.downloads?.find(x=>x.id===id)
      if(c){c.bytes=blobs.reduce((n,b)=>n+b.size,0);save()}
    }catch{}
  }
  if(!blobs?.length)throw Error('Download the chapter again while connected.')
  return blobs.map(b=>URL.createObjectURL(b))
}
export function release(pages){pages?.forEach(p=>{if(p.startsWith('blob:'))URL.revokeObjectURL(p)})}
export async function clearCache(){
  await pages('clear')
  await pages('clear',null,null,'daybreak.offline.reader')
  for(const [id,s] of Object.entries(db.library)){
    if(!s.downloads)continue
    delete s.downloads
    if(!s.lastChapter&&!s.bookmarked)delete db.library[id]
  }
  save()
}
export async function meter(el){
  const items=Object.values(db.library).flatMap(s=>s.downloads||[])
  const bytes=items.reduce((n,c)=>n+(c.bytes||0),0)
  const estimate=await navigator.storage?.estimate?.().catch(()=>null)
  el.textContent=items.length+' chapters · '+(bytes/1048576).toFixed(1)+' MB'+(items.some(c=>!c.bytes)?' + older downloads':'')
  if(estimate?.quota){
    const bar=document.createElement('progress');bar.max=estimate.quota;bar.value=estimate.usage;bar.style.width='100%'
    el.append(bar,Math.round((estimate.quota-estimate.usage)/1048576)+' MB available for this site')
  }
}
