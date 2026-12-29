import {API} from '../config.js'
import {db,prefs,today,save} from '../store.js'

// Kept self-contained so Scriptable can run the same provider logic.
export async function pickDaily(kind,date,settings,api,get,reroll=false){
  if(kind==='verse'){
    const result=await get(api.bible+'/data/'+settings.translation+'/random'+(settings.testament?'/'+settings.testament:''))
    const v=result.random_verse
    if(!v?.text)throw Error('Verse unavailable')
    return {kind,text:v.text.trim(),sub:v.book+' '+v.chapter+':'+v.verse,translation:settings.translation,
      name:result.translation?.name||settings.translation.toUpperCase(),book:v.book,chapter:v.chapter}
  }
  if(kind==='affirmation'){
    try{
      const {affirmation}=await get(settings.proxy+encodeURIComponent(api.affirmation),true)
      if(affirmation)return {kind,text:affirmation,sub:''}
    }catch{}
    const result=await get(api.quote)
    const q=result.data||result
    const row=q[0]||q
    const text=row.quote?.text||row.quote||row.content||row.text
    if(typeof text!=='string')throw Error('Quote unavailable')
    return {kind,text,sub:row.author||'Motivation'}
  }
  let error,backup=[]
  for(let i=0;i<=5;i++){
    try{
      let word
      if(!backup.length){
        try{
          const raw=await get(api.words+(reroll?'':'&seed='+(Number(date.replace(/-/g,''))+i)))
          const a=raw.data?.words||raw.words||raw.data||raw.results||raw.word||raw
          const v=Array.isArray(a)?a[0]:a
          word=v?.word||v
          if(typeof word!=='string'||!/^[a-z]{5,12}$/i.test(word))throw Error()
        }catch{
          backup=(await get(api.wordBackup)).filter(x=>/^[a-z]{5,12}$/i.test(x))
        }
      }
      if(backup.length)word=backup.shift()
      if(!word)continue
      const entries=await get(api.dictionary+encodeURIComponent(word))
      const meanings=entries.flatMap(e=>e.meanings||[]),sounds=entries.flatMap(e=>e.phonetics||[])
      const defs=meanings.flatMap(m=>m.definitions.map(d=>({...d,pos:m.partOfSpeech})))
      const def=defs.find(d=>d.example)||defs[0]
      if(!def?.definition)continue
      return {kind,text:entries[0].word||word,sub:def.definition,pos:def.pos,example:def.example,
        phonetic:entries[0].phonetic||sounds.find(s=>s.text)?.text,audio:sounds.find(s=>s.audio)?.audio,
        synonyms:[...new Set([...meanings,...defs].flatMap(m=>m.synonyms||[]))].slice(0,12)}
    }catch(e){error=e;if(e.status!==404&&e.status!==400)break}
  }
  throw error||Error('No definition found')
}
async function request(url){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),9500)
  try{
    const res=await fetch(url,{cache:'no-store',signal:c.signal,referrerPolicy:'no-referrer'})
    if(!res.ok)throw Object.assign(Error('HTTP '+res.status),{status:res.status})
    return await res.json()
  }finally{clearTimeout(timer)}
}
async function get(url,proxied=false){
  try{return await request(url)}catch(e){
    if(proxied||e.status===404||navigator.onLine===false)throw e
    return request(prefs.proxy+encodeURIComponent(url))
  }
}
const requests=new Map()
export function daily(kind,reroll=false){
  const date=today(),key=[date,kind,kind==='verse'?prefs.translation+prefs.testament:''].join('/')
  if(requests.has(key))return requests.get(key)
  if(!reroll&&db.daily[key])return Promise.resolve(db.daily[key])
  const p=pickDaily(kind,date,{...prefs},API,get,reroll).then(item=>{
    if(today()===date){db.daily[key]=item;save()}
    return item
  }).finally(()=>requests.delete(key))
  requests.set(key,p)
  return p
}
export async function fullChapter(item){
  const url=API.bible+'/'+encodeURIComponent(item.book).replaceAll('%20','+')+'+'+item.chapter+'?translation='+item.translation
  const r=await get(url)
  if(!r.text)throw Error('Chapter unavailable')
  return r.text
}
