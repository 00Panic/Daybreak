import {API,PAGE_SIZE} from '../../config.js'
import {prefs,getTags,cacheTags} from '../../store.js'

export const orders={Popular:'followedCount','Top Rated':'rating','Latest Updates':'latestUploadedChapter','Newly Added':'createdAt'}
export const pImg=url=>/^https:\/\//i.test(url)?prefs.proxy+encodeURIComponent(url):''
async function call(path,params={},signal){
  const url=new URL(API.manga+path)
  for(const [key,value] of Object.entries(params)){
    for(const item of [].concat(value))if(item!=null&&item!=='')url.searchParams.append(key,item)
  }
  const controller=new AbortController()
  const stop=()=>controller.abort()
  if(signal?.aborted)stop()
  signal?.addEventListener('abort',stop)
  const timeout=setTimeout(stop,24000)
  try{
    const res=await fetch(pImg(url.href),{signal:controller.signal,cache:'no-store',referrerPolicy:'no-referrer'})
    if(!res.ok){const err=await res.json().catch(()=>null);throw Error(err?.blocked?'MangaDex blocked this request · HTTP '+res.status:'HTTP '+res.status+' '+res.statusText)}
    const body=await res.json()
    if(body.blocked)throw Error('MangaDex blocked this request. Try another source.')
    if(body.result==='error')throw Error(body.errors?.[0]?.title||'MangaDex error')
    return body
  }catch(e){
    if(controller.signal.aborted)throw Error('Request timed out')
    if(e instanceof TypeError)throw Error('Proxy unreachable · no HTTP response')
    if(e instanceof SyntaxError)throw Error('Invalid proxy response')
    throw e
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',stop)}
}
function local(obj){return obj?.[prefs.lang]||obj?.en||Object.values(obj||{})[0]||''}
function series(m){
  const cov=m.relationships?.find(r=>r.type==='cover_art')?.attributes?.fileName
  return {source:'mangadex',id:m.id,title:local(m.attributes.title),description:local(m.attributes.description),
    cover:cov?`${API.covers}/${m.id}/${cov}.256.jpg`:''}
}
const filters=()=>({'includes[]':'cover_art','availableTranslatedLanguage[]':prefs.lang,'contentRating[]':['safe','suggestive']})
export async function searchSeries(query='',{sort='Popular',offset=0,tags=[],demographic='',signal}={}){
  const r=await call('/manga',{limit:PAGE_SIZE,offset,title:query,...filters(),
    ['order['+orders[sort]+']']:'desc','includedTags[]':tags,'publicationDemographic[]':demographic},signal)
  return {total:r.total,items:r.data.map(series)}
}
export async function randomSeries(signal){
  for(let i=0;i<5;i++){
    const {data}=await call('/manga/random',filters(),signal)
    const langs=data.attributes.availableTranslatedLanguages
    if(!langs||langs.includes(prefs.lang))return series(data)
  }
  throw Error('No match in this language. Try again.')
}
export async function tags(){
  const cache=getTags()
  if(cache&&Date.now()-cache.time<86400000*7)return cache.data
  try{
    const result=await call('/manga/tag')
    const list=result.data.filter(t=>['genre','theme'].includes(t.attributes.group))
      .map(t=>({id:t.id,name:t.attributes.name.en})).sort((a,b)=>a.name.localeCompare(b.name))
    cacheTags(list);return list
  }catch(e){if(cache)return cache.data;throw e}
}
export async function getChapters(id,signal){
  const groups=new Map(),seen=new Set()
  let offset=0
  while(true){
    const {data,total}=await call('/manga/'+encodeURIComponent(id)+'/feed',{
      limit:200,offset,includeEmptyPages:0,includeExternalUrl:0,'translatedLanguage[]':prefs.lang,'includes[]':'scanlation_group',
      'order[volume]':'asc','order[chapter]':'asc','contentRating[]':['safe','suggestive']
    },signal)
    for(const {id,attributes:a,relationships} of data){
      if(!(a.pages>0)||a.isUnavailable===true||a.externalUrl||seen.has(id))continue
      seen.add(id)
      const key=a.chapter==null?id:(a.volume||'')+'/'+a.chapter
      const group=relationships?.filter(x=>x.type==='scanlation_group').map(x=>x.attributes?.name).filter(Boolean).join(', ')
      const row={id,publishedAt:a.publishAt||a.readableAt,chapter:a.chapter||'Special',title:a.title||'',group:group||'Independent',pages:a.pages,volume:a.volume}
      if(!groups.has(key))groups.set(key,{...row,releases:[]})
      groups.get(key).releases.push(row)
    }
    offset+=data.length
    if(!data.length||offset>=total)break
  }
  return [...groups.values()]
}
export async function getChapterPages(id,signal){
  const {baseUrl,chapter:c}=await call('/at-home/server/'+encodeURIComponent(id),{},signal)
  const small=prefs.saver&&c.dataSaver?.length
  return (small?c.dataSaver:c.data).map(file=>pImg(`${baseUrl}/${small?'data-saver':'data'}/${c.hash}/${file}`))
}
export const READER_API={searchSeries,randomSeries,tags,getChapters,getChapterPages}
