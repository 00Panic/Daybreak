import {db,prefs,save} from '../../store.js'
import {READER_API,pImg} from './mangadex.js'
import * as wc from './weebcentral.js'
export const sources={weebcentral:'Weeb Central',mangadex:'MangaDex',offline:'Offline'}
export const source=()=>Object.hasOwn(sources,prefs.source)?prefs.source:'mangadex'
export const api=s=>s==='weebcentral'?wc:READER_API
export const sourceCover=s=>s.source==='weebcentral'?wc.media(s.cover):pImg(s.cover)
export const shelfKey=s=>'series:'+(s.source||'mangadex')+':'+s.id
export function migrate(){
  let changed=false
  for(const [old,s] of Object.entries(db.library)){
    if(!s.source){s.source='mangadex';changed=true}
    const key=shelfKey(s)
    if(old!==key){db.library[key]??=s;delete db.library[old];changed=true}
  }
  if(changed)save()
}
export function gaps(chapters){
  const nums=[...new Set(chapters.map(c=>Number(c.chapter)).filter(n=>Number.isFinite(n)&&n>=0).map(Math.floor))].sort((a,b)=>a-b)
  return !chapters.length||nums[0]>1||nums.some((n,i)=>i&&n-nums[i-1]>1)
}
