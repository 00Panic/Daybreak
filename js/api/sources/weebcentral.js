import {prefs} from '../../store.js'
export const wcSort=['Popularity','Latest Updates','Best Match']
export function origin(){
  const url=new URL(prefs.proxy)
  if(!['https:','http:'].includes(url.protocol))throw Error('Check your proxy URL')
  return url.origin
}
export function media(path){
  if(!path)return ''
  const url=new URL(path,origin())
  return ['https:','http:'].includes(url.protocol)?url.href:''
}
async function call(route,params,signal){
  const url=new URL('/wc/'+route,origin())
  url.search=new URLSearchParams(params)
  const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,20000)
  signal?.addEventListener('abort',abort,{once:true})
  try{
    if(signal?.aborted)throw Error('Cancelled')
    const r=await fetch(url,{signal:ctrl.signal,referrerPolicy:'no-referrer'})
    const data=await r.json().catch(()=>null)
    if(data?.blocked)throw Error('Weeb Central blocked this request. Choose another source or retry later.')
    if(!r.ok||!data||data.error)throw Error('Weeb Central · HTTP '+r.status+' · '+(data?.error||'Check /wc routes on your Worker.'))
    return data
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
const series=x=>({source:'weebcentral',id:String(x.id),title:String(x.title),description:String(x.description||''),cover:media(x.cover)})
export async function searchSeries(q,{sort,offset=0,signal}={}){
  const data=await call('search',{q,sort:wcSort.includes(sort)?sort:'Popularity',limit:24,offset},signal)
  return {items:data.items.slice(0,24).map(series),hasMore:!!data.hasMore||data.items.length>24}
}
export async function getSeries(id,signal){return series(await call('series',{id},signal))}
export async function getChapters(id,signal){
  const {chapters}=await call('chapters',{id},signal)
  return chapters.map(x=>{
    const row={...x,id:String(x.id),title:x.title||'',group:'Weeb Central',chapter:x.chapter??'Special'}
    return {...row,releases:[row]}
  }).sort((a,b)=>String(a.chapter).localeCompare(String(b.chapter),'en',{numeric:true}))
}
export async function getChapterPages(id,signal){
  const data=await call('pages',{id,...(prefs.saver?{saver:1}:{})},signal)
  return (prefs.saver&&data.dataSaver?.length?data.dataSaver:data.pages).map(media).filter(Boolean)
}
