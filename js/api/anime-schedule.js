import {cacheRead,cacheWrite,prefs,life,save} from '../store.js'
import {json} from '../widgets/common.js'
export const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
async function fetchDay(day,force=false){
  const key='schedule.'+day,cache=cacheRead(key)
  if(!force&&cache&&Date.now()-cache.time<21600000)return cache.data
  const url='https://api.jikan.moe/v4/'+(day==='Season'?'seasons/now?sfw=true&limit=24':'schedules?filter='+day.toLowerCase()+'&sfw=true')
  let res
  try{res=await json(url)}catch(e){
    if(e.message==='HTTP 429')throw e
    try{res=await json(prefs.proxy+encodeURIComponent(url))}catch{
      try{
        const rows=await alternate(day)
        if(rows.length){cacheWrite(key,rows);return rows}
      }catch{}
      if(cache)return cache.data.map(x=>({...x,time:x.time+' · cached'}))
      throw e
    }
  }
  const list=res.data.map(x=>({id:x.mal_id,title:x.title_english||x.title,cover:x.images?.jpg?.image_url,
    time:x.broadcast?.time?[x.broadcast.day,x.broadcast.time,x.broadcast.timezone].filter(Boolean).join(' · '):'Time pending'}))
  cacheWrite(key,list);return list
}

async function alternate(day){
  const season=day==='Season',date=new Date()
  date.setDate(date.getDate()+(days.indexOf(day)-date.getDay()+7)%7)
  date.setHours(0,0,0,0)
  const start=date.getTime()/1000
  date.setDate(date.getDate()+1)
  const fields='id idMal isAdult title{english romaji} coverImage{medium} nextAiringEpisode{airingAt episode}'
  const query=season?
    'query{Page(perPage:24){media(type:ANIME,status:RELEASING,isAdult:false,sort:POPULARITY_DESC){'+fields+'}}}':
    'query($from:Int,$to:Int){Page(perPage:50){airingSchedules(airingAt_greater:$from,airingAt_lesser:$to,sort:TIME){airingAt media{'+fields+'}}}}'
  const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},
    signal:AbortSignal.timeout(10000),body:JSON.stringify({query,variables:season?{}:{from:start-1,to:date.getTime()/1000}})})
  if(!r.ok)throw Error('HTTP '+r.status)
  const page=(await r.json()).data.Page
  const rows=season?page.media.map(media=>({media,airingAt:media.nextAiringEpisode?.airingAt})):page.airingSchedules
  return rows.filter(x=>x.media?.isAdult===false).map(({media:m,airingAt})=>({
    aniId:m.id,id:m.idMal||-m.id,title:m.title.english||m.title.romaji,cover:m.coverImage.medium,
    time:'AniList · '+(airingAt?new Date(airingAt*1000).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'Time pending')
  }))
}
const ongoing=new Map()
export function schedule(day,force=false,refresh){
 const cache=cacheRead('schedule.'+day)
 if(!force&&cache&&Date.now()-cache.time<21600000)return Promise.resolve(cache.data)
 if(!ongoing.has(day))ongoing.set(day,fetchDay(day,true).finally(()=>ongoing.delete(day)))
 const job=ongoing.get(day)
 if(cache&&!force){job.then(x=>refresh?.(x)).catch(()=>{});return Promise.resolve(cache.data)}
 return job
}
let warming=false
export function prefetch(){
 if(warming||navigator.connection?.saveData||!navigator.onLine)return
 warming=true
 let i=0
 async function step(){
  if(!document.hidden)await schedule(days[(new Date().getDay()+i++)%7]).catch(()=>{})
  if(i<7)setTimeout(step,4000);else warming=false
 }
 setTimeout(step,2500)
}
let batch
export async function nextEpisodes(){
 const pins=life.pins.filter(p=>!p.checked||Date.now()-p.checked>3600000||p.air&&p.air*1000<Date.now())
 if(!pins.length)return
 if(batch)return batch
 const query='query{'+pins.map((p,i)=>'a'+i+':Media(type:ANIME,isAdult:false,'+
  (Number.isInteger(p.aniId)?'id:'+p.aniId:p.id>0&&Number.isInteger(p.id)?'idMal:'+p.id:'search:'+JSON.stringify(p.title))+
  '){id nextAiringEpisode { episode airingAt timeUntilAiring }}').join(' ')+'}'
 batch=fetch('https://graphql.anilist.co',{method:'POST',body:JSON.stringify({query}),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(9000)})
  .then(r=>r.json()).then(({data})=>{
   pins.forEach((p,i)=>{
    const m=data?.['a'+i]
    if(m)Object.assign(p,{aniId:m.id,episode:m.nextAiringEpisode?.episode,air:m.nextAiringEpisode?.airingAt,checked:Date.now()})
   })
   save()
  }).catch(()=>{}).finally(()=>batch=null)
 return batch
}
