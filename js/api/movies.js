import {db,prefs,save,today,cacheRead,cacheWrite} from '../store.js'
export const movieLists={trending:'Trending',upcoming:'Upcoming',now_playing:'Now playing',watchlist:'Watchlist'}
db.watchlist??=[]
db.seenMovieIds??=[]
const inFlight=new Map()
export function tmdbKey(){try{return localStorage.getItem('daybreak.tmdb')?.trim()||''}catch{return ''}}
export function setKey(key){
 if(key.trim()!==tmdbKey()){
  localStorage.setItem('daybreak.tmdb',key.trim())
  prefs.movieVersion=(prefs.movieVersion||0)+1;save()
 }
}
export async function movies(kind='trending',page=1){
 if(kind==='watchlist')return db.watchlist
 const key=tmdbKey()
 if(!key)throw Error('Add your TMDB key in Settings to browse movies.')
 const name=['tmdb',prefs.movieVersion||0,kind,page].join('.'),cached=cacheRead(name)
 if(cached&&Date.now()-cached.time<21600000)return cached.data
 if(inFlight.has(name))return inFlight.get(name)
 const url=new URL('https://api.themoviedb.org/3/'+(kind==='trending'?'trending/movie/day':'movie/'+kind))
 url.searchParams.set('page',page);url.searchParams.set('language','en-US')
 if(kind!=='trending')url.searchParams.set('region','US')
 const headers={}
 if(key.includes('.'))headers.Authorization='Bearer '+key
 else url.searchParams.set('api_key',key)
 const request=fetch(url,{headers,signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer'}).then(async r=>{
  if(!r.ok)throw Error('TMDB · HTTP '+r.status)
  const rows=(await r.json()).results.filter(x=>!x.adult).map(x=>({
   id:x.id,title:x.title,release:x.release_date,summary:x.overview,rating:x.vote_average?.toFixed(1),
   poster:x.poster_path?'https://image.tmdb.org/t/p/w342'+x.poster_path:''
  }))
  if(page<4)cacheWrite(name,rows)
  return rows
 }).finally(()=>inFlight.delete(name))
 inFlight.set(name,request);return request
}
export function pinMovie(x){
 const index=db.watchlist.findIndex(m=>m.id===x.id)
 if(index<0)db.watchlist.unshift(x);else db.watchlist.splice(index,1)
 save()
}
let picking
export async function moviePick(next=false){
 if(!tmdbKey())throw Error('Add a TMDB key or read token in Settings to start daily movies.')
 const date=today()
 if(!next&&db.movieToday?.date===date)return db.movieToday.movie
 if(picking)return picking
 picking=(async()=>{
  const recent=db.seenMovieIds.filter(x=>Date.parse(date)-Date.parse(x.date)<30*86400000)
  for(let page=1;page<=50;page++){
   const list=await movies('trending',page)
   if(!list.length)break
   const choices=list.filter(x=>!recent.some(y=>y.id===x.id))
   if(!choices.length)continue
   const movie=choices[Math.floor(Math.random()*choices.length)]
   db.movieToday={date,movie};db.seenMovieIds=[...recent,{id:movie.id,date}];save();return movie
  }
  throw Error('No unseen movie available. Try again later.')
 })()
 try{return await picking}finally{picking=null}
}
