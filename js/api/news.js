import {prefs,cacheRead,cacheWrite} from '../store.js'
const guardian='https://www.theguardian.com/',nyt='https://rss.nytimes.com/services/xml/rss/nyt/'
export const feeds={
  'Top Stories':[guardian+'us-news/rss','https://feeds.nbcnews.com/nbcnews/public/news',nyt+'HomePage.xml'],
  World:['https://feeds.bbci.co.uk/news/world/rss.xml',guardian+'world/rss'],
  Sports:['https://www.espn.com/espn/rss/news',guardian+'us/sport/rss'],
  Tech:['https://www.theverge.com/rss/index.xml',nyt+'Technology.xml'],
  Entertainment:[guardian+'us/culture/rss',nyt+'Arts.xml'],
  Local:['https://feeds.npr.org/1001/rss.xml']
}
const children=(el,key)=>[...el.children].filter(x=>x.localName===key)
const value=(el,...keys)=>keys.map(k=>children(el,k)[0]?.textContent.trim()).find(Boolean)||''
function link(url,base){
  if(!url)return ''
  try{const u=new URL(url,base);if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)return u.href.replace(/^http:/,'https:')}catch{}
  return ''
}
function plain(raw){
  const txt=document.createElement('textarea')
  txt.innerHTML=raw.replace(/<[^>]+>/g,' ')
  return txt.value.replace(/\s+/g,' ').trim()
}
export function parseFeed(xml,feed){
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('Unreadable RSS or Atom feed')
  const channel=doc.getElementsByTagNameNS('*','channel')[0]||doc.documentElement
  const publisher=plain(value(channel,'title'))||new URL(feed).hostname
  const entries=[...doc.getElementsByTagNameNS('*','item'),...doc.getElementsByTagNameNS('*','entry')]
  return entries.map(e=>{
    const url=link(children(e,'link').find(x=>!x.getAttribute('rel')||x.getAttribute('rel')==='alternate')?.getAttribute('href')||value(e,'link','guid'),feed)
    const title=plain(value(e,'title'))
    const html=['encoded','content','description','summary'].flatMap(k=>children(e,k).map(x=>x.textContent)).join(' ')
    const candidates=[]
    for(const node of e.getElementsByTagName('*')){
      const kind=node.localName,get=k=>node.getAttribute(k)
      if(!['content','thumbnail','enclosure','img'].includes(kind)&&!(kind==='link'&&get('rel')==='enclosure'))continue
      if(/video|audio/.test(get('type')||get('medium')||''))continue
      const src=link(get('url')||get('href')||get('src'),url)
      if(src)candidates.push({src,width:+get('width')||(kind==='thumbnail'?120:650)})
    }
    for(const match of html.matchAll(/<img\b[^>]*>/gi)){
      const attr=k=>new RegExp('\\b'+k+'\\s*=\\s*["\']([^"\']+)','i').exec(match[0])?.[1]
      const src=link(plain(attr('src')||''),url)
      if(src&&attr('width')!=='1')candidates.push({src,width:+attr('width')||500})
    }
    let image=candidates.sort((a,b)=>b.width-a.width)[0]?.src||''
    if(/bbc/i.test(image))image=image.replace('/240/','/800/')
    const date=Date.parse(value(e,'pubDate','published','updated','date'))||0
    return {title,url,image,publisher,author:plain(value(e,'creator','author')).slice(0,100),date,
      summary:plain(value(e,'description','summary','content','encoded')).slice(0,380)}
  }).filter(x=>x.url&&x.title)
}
async function fetchFeed(url){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),13000)
  try{
    const r=await fetch(prefs.proxy+encodeURIComponent(url),{signal:ctrl.signal,cache:'no-store',referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error('HTTP '+r.status)
    return parseFeed(await r.text(),url)
  }finally{clearTimeout(timer)}
}
export async function news(category,force=false){
  const urls=feeds[category].slice()
  if(category==='Local'&&prefs.localRSS)urls.unshift(prefs.localRSS)
  const key='rss.'+category,cache=cacheRead(key),source=JSON.stringify([prefs.proxy,urls])
  const saved=cache?.data.source===source?cache.data:null
  if(!force&&saved&&Date.now()-cache.time<900000)return saved
  const results=await Promise.allSettled(urls.map(fetchFeed)),seen=new Set()
  const rows=results.flatMap(x=>x.value||[]).filter(x=>!seen.has(x.url)&&seen.add(x.url))
  rows.sort((a,b)=>Number(!!b.image)-Number(!!a.image)||b.date-a.date)
  const errors=results.flatMap((x,i)=>x.reason?[new URL(urls[i]).hostname+' · '+x.reason.message]:[])
  if(!rows.length){
    if(saved)return {...saved,warning:'Showing cached stories · '+errors.join(', ')}
    throw Error(errors.join(', ')||'No stories available')
  }
  const data={source,rows:rows.slice(0,36),warning:errors.join(', ')}
  cacheWrite(key,data);return data
}
