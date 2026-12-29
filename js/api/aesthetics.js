import {prefs} from '../store.js'
async function get(url,image=false){
  let last
  for(const target of [url,prefs.proxy+encodeURIComponent(url)]){
    try{
      const r=await fetch(target,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
      if(!r.ok)throw Error('HTTP '+r.status)
      return image?await r.blob():await r.json()
    }catch(e){last=e}
  }
  throw last
}
const ani='https://anibg.com/api/v1/',neko='https://nekos.best/api/v2/'
export const getImage=url=>get(url,true)
export async function collections(type){
  if(type==='Scenes'){
    const x=await get(ani+'places'),a=x.places||x.results||x
    return Array.isArray(a)?a.map(v=>typeof v==='string'?v:v.name||v.place||v.slug).filter(Boolean):Object.keys(a)
  }
  if(['Art','GIF'].includes(type))return Object.entries(await get(neko+'endpoints')).filter(([,v])=>(v.format==='gif')===(type==='GIF')).map(([k])=>k)
  return []
}
export async function searchImages(type,query='',random=false,category=''){
  const q=encodeURIComponent(query)
  if(type==='Scenes'){
    const x=await get(ani+(random?'random':'search?q='+encodeURIComponent(query||category)+'&limit=20'))
    return (x.results||[x.result||x.data||x]).map(v=>{
      const times=Object.fromEntries((v.images||[]).filter(a=>['day','sunset','night'].includes(a.time)).map(a=>[a.time,a.url]))
      return {title:v.title||v.place||'Scene',times,url:v.image?.url||v.url||Object.values(times)[0]}
    })
  }
  if(type==='GIF'||type==='Art'){
    const gif=type==='GIF',x=await get(neko+(q?'search?query='+q+'&type='+(gif?2:1)+'&amount=12':encodeURIComponent(category||(gif?'wave':'neko'))+'?amount=8'))
    return x.results.map(v=>({title:v.artist_name||v.anime_name||type,url:v.url}))
  }
  const res=await get('https://api.jikan.moe/v4/'+type.toLowerCase()+'?q='+q+(type==='Characters'?'':'&sfw=true'))
  return res.data.map(v=>({title:v.title_english||v.title||v.name,url:v.images?.jpg?.large_image_url||v.images?.jpg?.image_url}))
}
